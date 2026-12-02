#!/usr/bin/env python3
"""Painel Hermes Criativos.

Parte pública (somente leitura): estado do gateway/cron, clientes, cronogramas, peças produzidas e execuções.
Parte com senha (aba Pedidos): conversa com o Hermes para pedir peças e mudanças (ver pedidos.py).
Só serve arquivos de ~/criativos/saida e ~/criativos/clientes (imagens e .txt).
"""
import hashlib
import json
import os
import pathlib
import re
import subprocess
import threading
import time
from datetime import datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from http.cookies import SimpleCookie
from urllib.parse import parse_qs, unquote, urlparse

import pedidos

HOME = pathlib.Path(os.environ.get("HOME", "/opt/data"))
BASE = pathlib.Path(os.environ.get("CRIATIVOS_DIR", HOME / "criativos")).resolve()
HERMES_HOME = pathlib.Path(os.environ.get("HERMES_HOME", "/opt/data"))
AQUI = pathlib.Path(__file__).resolve().parent
STATIC = (AQUI / "static").resolve()
TIPOS_STATIC = {".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8"}


def versao_static():
    """hash do conteúdo de painel/static: entra no ?v= dos <link>/<script> para o navegador não usar versão velha"""
    h = hashlib.sha256()
    for f in sorted(STATIC.rglob("*")) if STATIC.is_dir() else []:
        if f.is_file():
            h.update(str(f.relative_to(STATIC)).encode()); h.update(f.read_bytes())
    return h.hexdigest()[:12]


VERSAO_STATIC = versao_static()
PORTA = int(os.environ.get("PAINEL_PORTA", "8080"))
HERMES = "/opt/hermes/.venv/bin/hermes"
TIPOS = {".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp",
         ".svg": "image/svg+xml", ".txt": "text/plain; charset=utf-8"}

cache = {"cli": {}, "atualizado": 0}
trava = threading.Lock()
CANVAS = BASE / "painel" / "canvas.json"      # organização da aba Clientes (Hermes Canvas)
CANVAS_MAX = 3 * 1024 * 1024
trava_canvas = threading.Lock()


def canvas_ler():
    try:
        c = json.loads(CANVAS.read_text(encoding="utf-8"))
        return c if isinstance(c, dict) else {}
    except (OSError, ValueError):
        return {}


def canvas_salvar(base, dados, autor):
    """grava o canvas se ninguém salvou depois de `base` -> (resposta, código http)"""
    if not isinstance(dados, dict):
        return {"erro": "dados inválidos"}, 400
    with trava_canvas:
        atual = canvas_ler()
        versao = int(atual.get("versao") or 0)
        if base is not None and int(base) != versao:
            return {"erro": "conflito", "versao": versao, "por": atual.get("por"), "dados": atual.get("dados")}, 409
        novo = {"versao": versao + 1, "atualizado": time.time(), "por": autor, "dados": dados}
        CANVAS.parent.mkdir(parents=True, exist_ok=True)
        tmp = CANVAS.with_suffix(".tmp")
        tmp.write_text(json.dumps(novo, ensure_ascii=False), encoding="utf-8")
        tmp.replace(CANVAS)
        return {"ok": True, "versao": novo["versao"], "atualizado": novo["atualizado"]}, 200


def cli(*args, timeout=40):
    try:
        r = subprocess.run([HERMES, *args], capture_output=True, text=True, timeout=timeout,
                           cwd=str(HOME), env={**os.environ, "HOME": str(HOME), "NO_COLOR": "1"})
        saida = (r.stdout + r.stderr)
    except Exception as e:  # noqa: BLE001
        saida = f"(erro ao consultar: {e})"
    linhas = [l for l in saida.splitlines() if "out of sync" not in l]
    return re.sub(r"\x1b\[[0-9;]*m", "", "\n".join(linhas)).strip()


def atualizar_cli():
    volta = 0
    while True:
        dados = {
            "gateway": cli("gateway", "status"),
            "cron_status": cli("cron", "status"),
            "cron_list": cli("cron", "list"),
        }
        if volta % 5 == 0:   # cota do ChatGPT a cada ~5 min
            bruto = cli("usage", "--json")
            try:
                cache["cota"] = json.loads(bruto[bruto.index("{"):bruto.rindex("}") + 1])
            except ValueError:
                cache.setdefault("cota", {"erro": bruto[:300]})
        volta += 1
        with trava:
            cache["cli"] = dados
            cache["atualizado"] = time.time()
        time.sleep(60)


def limites():
    padrao = {"dias_antes": 2, "pausar_automatico_sessao_pct": 80, "pausar_automatico_semanal_pct": 75,
              "avisar_manual_pct": 95, "max_pecas_automaticas_por_dia": 20}
    try:
        return {**padrao, **json.loads(ler(BASE / "limites.json") or "{}")}
    except Exception:  # noqa: BLE001
        return padrao


def uso_recente():
    regs = []
    pasta = BASE / "uso"
    for arq in sorted(pasta.glob("2*.jsonl"))[-2:] if pasta.exists() else []:   # só AAAA-MM.jsonl (peças)
        for l in ler(arq, 500000).splitlines():
            try:
                regs.append(json.loads(l))
            except ValueError:
                pass
    return regs[-40:]


def producoes(lista_clientes, dias_antes):
    from datetime import date, timedelta
    out = []
    hoje = date.today()
    for c in lista_clientes:
        for r in c["cronograma"]:
            if not (r.get("Status") or "").lower().startswith("pend") or "reel" in (r.get("Formato") or "").lower():
                continue
            try:
                post = date.fromisoformat((r.get("Data") or "")[:10])
            except ValueError:
                continue
            criacao = post - timedelta(days=dias_antes)
            out.append({"cliente": c["slug"], "cliente_nome": c["nome"], "data_post": post.isoformat(),
                        "dia_criacao": max(criacao, hoje).isoformat(), "atrasada": criacao < hoje,
                        "tema": r.get("Tema"), "serie": r.get("Série") or r.get("Formato")})
    return sorted(out, key=lambda x: (x["dia_criacao"], x["data_post"]))


def ler(p, limite=20000):
    try:
        return p.read_text(encoding="utf-8", errors="replace")[:limite]
    except Exception:  # noqa: BLE001
        return ""


def tabela_md(texto):
    """primeira tabela markdown do texto -> lista de dicts"""
    linhas = [l.strip() for l in texto.splitlines()]
    cab, rows = None, []
    for l in linhas:
        if not l.startswith("|"):
            if cab and rows:
                break
            continue
        cels = [c.strip() for c in l.strip("|").split("|")]
        if cab is None:
            cab = cels
        elif set("".join(cels)) <= set("-: "):
            continue
        else:
            rows.append(dict(zip(cab, cels)))
    return rows


def rel(p):
    return str(p.resolve().relative_to(BASE))


def clientes():
    out = []
    pasta = BASE / "clientes"
    for c in sorted(pasta.iterdir() if pasta.exists() else []):
        if not c.is_dir() or c.name == "cliente-exemplo":
            continue
        try:
            brand = json.loads(ler(c / "brand.json") or "{}")
        except Exception:  # noqa: BLE001
            brand = {}
        logo = brand.get("logo_fundo_escuro") or brand.get("logo")
        saidas = []
        s = BASE / "saida" / c.name
        if s.exists():
            itens = sorted(s.iterdir(), key=lambda p: p.stat().st_mtime, reverse=True)
            for it in itens:
                if it.is_dir():
                    pngs = sorted(it.glob("*.png"))
                    if pngs:
                        saidas.append({"nome": it.name, "data": it.stat().st_mtime,
                                       "imagens": [rel(p) for p in pngs],
                                       "legenda": ler(it / "legenda.txt", 5000)})
                elif it.suffix.lower() == ".png":
                    saidas.append({"nome": it.stem, "data": it.stat().st_mtime, "imagens": [rel(it)],
                                   "legenda": ler(it.with_suffix(".txt"), 5000)})
        # identidade (só leitura, para o painel lateral da aba Pedidos)
        descricao = ""
        for bloco in ler(c / "brand.md", 4000).split("\n\n"):
            bloco = bloco.strip()
            if bloco and not bloco.startswith(("#", "|", "-", "`")):
                descricao = " ".join(bloco.split())[:400]
                break
        arquivos = []
        try:
            for p in sorted(c.rglob("*")):
                if len(arquivos) >= 30:
                    break
                if p.is_file() and p.suffix.lower() in TIPOS and p.suffix.lower() != ".txt" \
                        and len(p.relative_to(c).parts) <= 3:
                    arquivos.append({"nome": str(p.relative_to(c)).replace(os.sep, "/"), "caminho": rel(p)})
        except Exception:  # noqa: BLE001
            pass
        out.append({
            "slug": c.name,
            "nome": brand.get("nome", c.name),
            "fontes": [f for f in (brand.get("fonte_titulo"), brand.get("fonte_texto")) if f],
            "descricao": descricao,
            "cidade": brand.get("cidade") or "",
            "instagram": brand.get("instagram") or "",
            "arquivos": arquivos,
            "formato": brand.get("formato_feed", "feed"),
            "cores": [brand.get(k) for k in ("cor_destaque_1", "cor_destaque_2", "cor_primaria", "cor_secundaria",
                                             "cor_fundo") if brand.get(k)][:4],
            "logo": rel(c / logo) if logo and (c / logo).exists() else None,
            "cronograma": tabela_md(ler(c / "cronograma.md")),
            "formatos": brand.get("formatos") or [],
            "saidas": saidas[:12],
        })
    return out


def execucoes():
    pasta = HERMES_HOME / "cron" / "output"
    arqs = sorted((p for p in pasta.rglob("*") if p.is_file()), key=lambda p: p.stat().st_mtime,
                  reverse=True)[:15] if pasta.exists() else []
    return [{"arquivo": str(p.relative_to(pasta)), "data": p.stat().st_mtime, "texto": ler(p, 6000)} for p in arqs]


def resposta_md(texto):
    """extrai a parte '## Response' do relatório do cron"""
    m = re.search(r"##\s*Response\s*\n(.*)", texto, re.S)
    return (m.group(1) if m else texto).strip()[:4000]


def jobs(lista_clientes):
    cron = HERMES_HOME / "cron"
    try:
        dados = json.loads(ler(cron / "jobs.json", 200000) or "{}")
    except Exception:  # noqa: BLE001
        dados = {}
    slugs = {c["slug"]: c for c in lista_clientes}
    out = []
    for j in dados.get("jobs", []):
        texto = f'{j.get("name", "")} {j.get("prompt", "")}'
        cli = next((s for s in slugs if s in texto), None)
        prox = None
        if cli:
            pend = [r for r in slugs[cli]["cronograma"] if (r.get("Status") or "").lower().startswith("pend")]
            prox = pend[0] if pend else None
        execs = []
        pasta = cron / "output" / str(j.get("id", ""))
        if pasta.exists():
            for p in sorted(pasta.glob("*.md"), key=lambda p: p.stat().st_mtime, reverse=True)[:5]:
                execs.append({"data": p.stat().st_mtime, "resposta": resposta_md(ler(p, 60000))})
        out.append({
            "id": j.get("id"), "nome": j.get("name"), "instrucao": j.get("prompt"),
            "skills": j.get("skills") or ([j["skill"]] if j.get("skill") else []),
            "modelo": j.get("model"), "agenda": (j.get("schedule") or {}).get("expr") or j.get("schedule_display"),
            "fuso": j.get("timezone"), "ativo": bool(j.get("enabled", True)), "estado": j.get("state"),
            "pausado_motivo": j.get("paused_reason"), "proxima": j.get("next_run_at"),
            "ultima": j.get("last_run_at"), "ultimo_status": j.get("last_status"),
            "ultimo_erro": j.get("last_error") or j.get("last_delivery_error"),
            "falhas_seguidas": j.get("failure_streak") or 0,
            "tolerancia_min": j.get("grace_minutes") if j.get("grace_minutes") is not None else (j.get("grace") or None),
            "rodando": bool(j.get("fire_claim")),
            "cliente": cli, "cliente_nome": slugs[cli]["nome"] if cli else None,
            "proxima_peca": prox, "execucoes": execs,
        })
    hb = ler(cron / "ticker_heartbeat", 200).strip()
    try:
        hb_ts = float(hb)
    except ValueError:
        try:
            hb_ts = datetime.fromisoformat(hb).timestamp()
        except ValueError:
            hb_ts = None
    if hb_ts is None and (cron / "ticker_heartbeat").exists():
        hb_ts = (cron / "ticker_heartbeat").stat().st_mtime
    return out, hb_ts


def estado():
    with trava:
        cli_dados = dict(cache["cli"])
        atualizado = cache["atualizado"]
    lista = clientes()
    lista_jobs, heartbeat = jobs(lista)
    lim = limites()
    return {
        "disjuntor": json.loads(ler(BASE / "uso" / "disjuntor.json") or "null"),
        "alertas": [json.loads(l) for l in ler(BASE / "uso" / "alertas.jsonl", 200000).splitlines()[-20:] if l.strip()],
        "vigia": json.loads(ler(BASE / "uso" / "vigia-estado.json") or "{}").get("ultimo_ciclo"),
        "cota": cache.get("cota"),
        "limites": lim,
        "uso": uso_recente(),
        "producoes": producoes(lista, int(lim.get("dias_antes", 2))),
        "agora": datetime.now().astimezone().isoformat(timespec="seconds"),
        "agora_ts": time.time(),
        "tz": os.environ.get("TZ", ""),
        "cli": cli_dados,
        "cli_atualizado": atualizado,
        "clientes": lista,
        "jobs": lista_jobs,
        "heartbeat": heartbeat,
        "execucoes": execucoes(),
        "aprendizados": ler(BASE / "APRENDIZADOS.md"),
        "notas": ler(BASE / "NOTAS-INSTALACAO.md", 40000),
    }


class Handler(BaseHTTPRequestHandler):
    server_version = "painel"

    def log_message(self, *a):
        pass

    def enviar(self, codigo, corpo, tipo, cache_seg=0, baixar=None):
        self.send_response(codigo)
        self.send_header("Content-Type", tipo)
        if baixar:
            self.send_header("Content-Disposition", f'attachment; filename="{baixar}"')
        self.send_header("Content-Length", str(len(corpo)))
        self.send_header("X-Robots-Tag", "noindex, nofollow")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("Cache-Control", f"max-age={cache_seg}" if cache_seg else "no-store")
        self.end_headers()
        self.wfile.write(corpo)

    # ---------- área com senha (pedidos ao Hermes) ----------
    def ip(self):
        return (self.headers.get("X-Forwarded-For") or self.client_address[0]).split(",")[0].strip()

    def logado(self):
        """usuário da sessão (dict) ou None"""
        c = SimpleCookie(self.headers.get("Cookie") or "")
        return pedidos.sessao_usuario(c["painel"].value if "painel" in c else "")

    def json_resp(self, codigo, obj, cookie=None):
        corpo = json.dumps(obj, ensure_ascii=False).encode()
        self.send_response(codigo)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(corpo)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        if cookie is not None:
            self.send_header("Set-Cookie", f"painel={cookie}; Path=/; HttpOnly; Secure; SameSite=Strict; "
                                           f"Max-Age={pedidos.SESSAO_DIAS * 86400 if cookie else 0}")
        self.end_headers()
        self.wfile.write(corpo)

    def corpo(self, limite):
        n = int(self.headers.get("Content-Length") or 0)
        if n > limite:
            raise ValueError("pedido grande demais")
        return self.rfile.read(n) if n else b""

    def do_POST(self):
        u = urlparse(self.path)
        if self.headers.get("X-Painel") != "1":      # só o próprio painel (bloqueia formulários de outros sites)
            return self.json_resp(403, {"erro": "origem não permitida"})
        try:
            if u.path == "/api/login":
                dados = json.loads(self.corpo(4096) or b"{}")
                token, erro = pedidos.login(self.ip(), dados.get("usuario", ""), dados.get("senha", ""))
                return self.json_resp(401, {"erro": erro}) if erro else self.json_resp(200, {"ok": True}, cookie=token)
            eu = self.logado()
            if not eu:
                return self.json_resp(401, {"erro": "faça login"})
            if u.path.startswith("/api/usuarios/"):
                if eu["papel"] != "admin":
                    return self.json_resp(403, {"erro": "só o admin gerencia a equipe"})
                dados = json.loads(self.corpo(4096) or b"{}")
                if u.path == "/api/usuarios/criar":
                    senha, erro = pedidos.criar_usuario(dados.get("login"), dados.get("nome"), dados.get("papel", "equipe"))
                    return self.json_resp(400, {"erro": erro}) if erro else self.json_resp(200, {"senha": senha})
                if u.path == "/api/usuarios/senha":
                    senha, erro = pedidos.gerar_senha(dados.get("id"))
                    return self.json_resp(400, {"erro": erro}) if erro else self.json_resp(200, {"senha": senha})
                if u.path == "/api/usuarios/remover":
                    erro = pedidos.remover_usuario(dados.get("id"), eu["id"])
                    return self.json_resp(400, {"erro": erro}) if erro else self.json_resp(200, {"ok": True})
            if u.path == "/api/empresa":
                dados = json.loads(self.corpo(65536) or b"{}")
                ped, erro = pedidos.pedido_empresa(dados)
                if erro:
                    return self.json_resp(400, {"erro": erro})
                c, erro = pedidos.enviar(None, ped["texto"], "", dados.get("anexos"), autor=eu, titulo=ped["titulo"])
                return self.json_resp(400, {"erro": erro}) if erro else self.json_resp(200, c)
            if u.path == "/api/sair":
                return self.json_resp(200, {"ok": True}, cookie="")
            if u.path == "/api/senha":
                dados = json.loads(self.corpo(4096) or b"{}")
                erro = pedidos.trocar_senha(eu["id"], dados.get("atual", ""), dados.get("nova", ""))
                return self.json_resp(400, {"erro": erro}) if erro else self.json_resp(200, {"ok": True}, cookie="")
            if u.path == "/api/anexo":
                q = parse_qs(u.query)
                caminho, erro = pedidos.salvar_anexo(q.get("cliente", [""])[0], unquote(self.headers.get("X-Nome") or ""),
                                                     self.corpo(pedidos.MAX_ANEXO))
                return self.json_resp(400, {"erro": erro}) if erro else self.json_resp(200, {"caminho": caminho})
            if u.path == "/api/enviar":
                dados = json.loads(self.corpo(65536) or b"{}")
                c, erro = pedidos.enviar(dados.get("conversa"), dados.get("texto"), dados.get("cliente"), dados.get("anexos"),
                                         dados.get("formatos"), autor=eu)
                return self.json_resp(400, {"erro": erro}) if erro else self.json_resp(200, c)
            if u.path == "/api/formatos":
                dados = json.loads(self.corpo(8192) or b"{}")
                erro = pedidos.salvar_formatos(dados.get("cliente"), dados.get("formatos"))
                return self.json_resp(400, {"erro": erro}) if erro else self.json_resp(200, {"ok": True})
            if u.path == "/api/canvas":
                dados = json.loads(self.corpo(CANVAS_MAX) or b"{}")
                resp, codigo = canvas_salvar(dados.get("base"), dados.get("dados"), eu.get("nome") or eu.get("login"))
                return self.json_resp(codigo, resp)
            if u.path == "/api/cancelar":
                dados = json.loads(self.corpo(4096) or b"{}")
                return self.json_resp(200, {"ok": pedidos.cancelar(dados.get("conversa"))})
        except ValueError as e:
            return self.json_resp(400, {"erro": str(e)})
        return self.json_resp(404, {"erro": "não encontrado"})

    def do_GET(self):
        u = urlparse(self.path)
        if u.path == "/api/eu":
            eu = self.logado()
            return self.json_resp(200, {"logado": bool(eu), **(eu or {})})
        if u.path == "/api/usuarios":
            eu = self.logado()
            if not eu or eu["papel"] != "admin":
                return self.json_resp(403, {"erro": "só o admin gerencia a equipe"})
            return self.json_resp(200, {"usuarios": pedidos.listar_usuarios()})
        if u.path in ("/api/conversas", "/api/conversa"):
            if not self.logado():
                return self.json_resp(401, {"erro": "faça login"})
            if u.path == "/api/conversas":
                return self.json_resp(200, {"conversas": pedidos.listar()})
            try:
                c = pedidos.ler_conversa(parse_qs(u.query).get("id", [""])[0])
            except ValueError:
                c = None
            return self.json_resp(200, c) if c else self.json_resp(404, {"erro": "conversa não encontrada"})
        if u.path == "/api/canvas":
            c = canvas_ler()
            return self.json_resp(200, {"versao": int(c.get("versao") or 0), "atualizado": c.get("atualizado"),
                                        "por": c.get("por"), "dados": c.get("dados")})
        if u.path in ("/", "/index.html"):
            html = (AQUI / "index.html").read_bytes().replace(b"__V__", VERSAO_STATIC.encode())
            return self.enviar(200, html, "text/html; charset=utf-8")
        if u.path.startswith("/static/"):
            # só .css/.js de dentro de painel/static (o caminho resolvido tem de continuar lá dentro)
            alvo = (STATIC / unquote(u.path[len("/static/"):])).resolve()
            if (STATIC not in alvo.parents or alvo.suffix.lower() not in TIPOS_STATIC or not alvo.is_file()):
                return self.enviar(404, b"nao encontrado", "text/plain")
            return self.enviar(200, alvo.read_bytes(), TIPOS_STATIC[alvo.suffix.lower()], cache_seg=31536000)
        if u.path == "/robots.txt":
            return self.enviar(200, b"User-agent: *\nDisallow: /\n", "text/plain")
        if u.path == "/saude":
            return self.enviar(200, b"ok", "text/plain")
        if u.path == "/api/estado":
            return self.enviar(200, json.dumps(estado(), ensure_ascii=False).encode(), "application/json")
        if u.path == "/arquivo":
            p = parse_qs(u.query).get("p", [""])[0]
            alvo = (BASE / p).resolve()
            permitido = any(str(alvo).startswith(str((BASE / d).resolve()) + os.sep) for d in ("saida", "clientes"))
            if not permitido or alvo.suffix.lower() not in TIPOS or not alvo.is_file():
                return self.enviar(404, b"nao encontrado", "text/plain")
            nome = None
            if parse_qs(u.query).get("baixar"):
                # nome amigável: <cliente>_<peça>_<nn>.png  (ex.: bruno-violini_2026-11-28-plano-de-dezembro_01.png)
                partes = alvo.relative_to(BASE).parts          # ('saida', cliente, [peça,] arquivo)
                m = re.fullmatch(r"slide-(\d+)", alvo.stem)
                if len(partes) >= 4 and m:                     # lâmina de carrossel
                    nome = f"{partes[1]}_{partes[2]}_{m.group(1).zfill(2)}{alvo.suffix.lower()}"
                else:                                          # post único ou outro arquivo
                    nome = f"{'_'.join(partes[1:-1])}_{alvo.name}" if len(partes) > 2 else alvo.name
                nome = re.sub(r"[^A-Za-z0-9._-]", "-", nome)
            return self.enviar(200, alvo.read_bytes(), TIPOS[alvo.suffix.lower()], cache_seg=300, baixar=nome)
        return self.enviar(404, b"nao encontrado", "text/plain")


if __name__ == "__main__":
    threading.Thread(target=atualizar_cli, daemon=True).start()
    pedidos.config()                    # gera a senha inicial na 1ª vez (texto em /opt/data/painel-senha.txt, 600)
    pedidos.recuperar_interrompidas()
    print(f"[painel] ouvindo em 0.0.0.0:{PORTA}, base {BASE}", flush=True)
    ThreadingHTTPServer(("0.0.0.0", PORTA), Handler).serve_forever()
