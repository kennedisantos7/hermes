"""Pedidos ao Hermes pelo painel (área com login).

- Usuários em /opt/data/painel-usuarios.json (600): login (e-mail ou nome), nome, papel ("admin" ou "equipe"),
  senha em hash PBKDF2. O 1º admin é o "kennidi" (herda a senha antiga do painel.env). O admin cria/remove pessoas e
  gera senhas pelo painel (a senha nova aparece UMA vez para ele repassar; não fica guardada em texto).
- Sessão: cookie assinado (HMAC, segredo em /opt/data/painel.env) com a "versão" do usuário: trocar/gerar senha ou
  remover a pessoa derruba as sessões dela.
- Cada conversa vira uma sessão do Hermes: `hermes chat --query-file ... --format stream-json [--resume <sessão>]`.
  Sem --yolo: comandos perigosos continuam bloqueados (modo de pergunta única não aprova nada sozinho).
- No máximo 2 pedidos rodando ao mesmo tempo; os outros esperam na fila.
"""
import hashlib
import hmac
import json
import os
import pathlib
import re
import secrets
import subprocess
import threading
import time
from datetime import datetime

HOME = pathlib.Path(os.environ.get("HOME", "/opt/data"))
BASE = pathlib.Path(os.environ.get("CRIATIVOS_DIR", HOME / "criativos")).resolve()
HERMES = os.environ.get("PAINEL_HERMES", "/opt/hermes/.venv/bin/hermes").split("|")   # teste local: "python|falso.py"
D = BASE / "painel"
CONV = D / "conversas"
ENV = HOME / "painel.env"
USUARIOS = HOME / "painel-usuarios.json"
SENHA_TXT = HOME / "painel-senha.txt"
MAX_SIMULT = 2
SESSAO_DIAS = 30
EXT_ANEXO = {".png", ".jpg", ".jpeg", ".webp", ".pdf", ".csv", ".txt", ".md", ".json", ".xlsx", ".docx", ".zip"}
MAX_ANEXO = 30 * 1024 * 1024

trava = threading.Lock()
trava_usu = threading.Lock()
rodando = {}          # id da conversa -> Popen
fila = []             # ids esperando vaga
falhas_login = {}     # ip -> (qtd, bloqueado_ate)


# ---------------- usuários e sessão ----------------
def _ler_env():
    cfg = {}
    try:
        for l in ENV.read_text(encoding="utf-8").splitlines():
            if "=" in l and not l.startswith("#"):
                k, v = l.split("=", 1)
                cfg[k.strip()] = v.strip()
    except OSError:
        pass
    return cfg


def _gravar_privado(arq, texto):
    tmp = arq.with_name(arq.name + ".tmp")
    tmp.write_text(texto, encoding="utf-8")
    os.chmod(tmp, 0o600)
    tmp.replace(arq)


def _hash(senha, sal):
    return hashlib.pbkdf2_hmac("sha256", senha.encode(), bytes.fromhex(sal), 240000).hex()


def _senha_nova():
    return secrets.token_urlsafe(9)


def segredo():
    cfg = _ler_env()
    if not cfg.get("PAINEL_SEGREDO"):
        cfg["PAINEL_SEGREDO"] = secrets.token_hex(32)
        _gravar_privado(ENV, "".join(f"{k}={v}\n" for k, v in cfg.items()))
    return cfg["PAINEL_SEGREDO"]


def _ler_usuarios():
    try:
        return json.loads(USUARIOS.read_text(encoding="utf-8"))["usuarios"]
    except (OSError, ValueError, KeyError):
        return None


def _gravar_usuarios(lista):
    _gravar_privado(USUARIOS, json.dumps({"usuarios": lista}, ensure_ascii=False, indent=1))


def config():
    """garante o arquivo de usuários; na 1ª vez migra a senha única antiga para o admin "kennidi" """
    with trava_usu:
        if _ler_usuarios() is None:
            cfg = _ler_env()
            adm = {"id": secrets.token_hex(4), "login": "kennidi", "nome": "Kennidi", "papel": "admin", "versao": 1,
                   "criado": time.time(), "trocar": False}
            if cfg.get("PAINEL_SENHA_HASH"):
                adm.update(sal=cfg["PAINEL_SAL"], hash=cfg["PAINEL_SENHA_HASH"])
            else:
                senha = _senha_nova(); adm["sal"] = secrets.token_hex(16); adm["hash"] = _hash(senha, adm["sal"])
                adm["trocar"] = True
                _gravar_privado(SENHA_TXT, senha + "\n")
            _gravar_usuarios([adm])
    segredo()


def _publico(u):
    return {k: u.get(k) for k in ("id", "login", "nome", "papel", "criado", "trocar")}


def _token(u):
    exp = str(int(time.time() + SESSAO_DIAS * 86400))
    corpo = f"{u['id']}.{u.get('versao', 1)}.{exp}"
    return corpo + "." + hmac.new(segredo().encode(), corpo.encode(), "sha256").hexdigest()


def login(ip, usuario, senha):
    agora = time.time()
    qtd, ate = falhas_login.get(ip, (0, 0))
    if ate > agora:
        return None, f"Muitas tentativas. Tente de novo em {int((ate - agora) / 60) + 1} min."
    config()
    alvo = (usuario or "").strip().lower() or "kennidi"
    u = next((x for x in _ler_usuarios() if x["login"].lower() == alvo), None)
    if u and hmac.compare_digest(_hash(senha or "", u["sal"]), u["hash"]):
        falhas_login.pop(ip, None)
        return _token(u), None
    qtd += 1
    falhas_login[ip] = (qtd, agora + 600 if qtd >= 5 else 0)
    return None, "Login ou senha incorretos."


def sessao_usuario(token):
    """usuário da sessão (dict público) ou None"""
    partes = (token or "").split(".")
    if len(partes) != 4:
        return None
    uid, ver, exp, sig = partes
    corpo = f"{uid}.{ver}.{exp}"
    if not hmac.compare_digest(sig, hmac.new(segredo().encode(), corpo.encode(), "sha256").hexdigest()):
        return None
    if not exp.isdigit() or int(exp) < time.time():
        return None
    u = next((x for x in (_ler_usuarios() or []) if x["id"] == uid), None)
    return _publico(u) if u and str(u.get("versao", 1)) == ver else None


def sessao_valida(token):
    return sessao_usuario(token) is not None


def trocar_senha(uid, atual, nova):
    with trava_usu:
        lista = _ler_usuarios(); u = next((x for x in lista if x["id"] == uid), None)
        if not u or not hmac.compare_digest(_hash(atual or "", u["sal"]), u["hash"]):
            return "A senha atual não confere."
        if len(nova or "") < 8:
            return "A nova senha precisa ter pelo menos 8 caracteres."
        u["sal"] = secrets.token_hex(16); u["hash"] = _hash(nova, u["sal"]); u["versao"] = u.get("versao", 1) + 1
        u["trocar"] = False
        _gravar_usuarios(lista)
    if u["login"] == "kennidi":
        SENHA_TXT.unlink(missing_ok=True)
    return None


def listar_usuarios():
    return [_publico(u) for u in (_ler_usuarios() or [])]


def criar_usuario(login_, nome, papel="equipe"):
    """devolve (senha gerada, erro). A senha não é guardada em texto: o admin repassa para a pessoa."""
    login_ = (login_ or "").strip().lower()
    if not re.fullmatch(r"[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}|[a-z0-9._-]{3,30}", login_):
        return None, "Login inválido: use o e-mail da pessoa."
    nome = (nome or login_.split("@")[0]).strip()[:40]
    if papel not in ("admin", "equipe"):
        papel = "equipe"
    with trava_usu:
        lista = _ler_usuarios() or []
        if any(x["login"] == login_ for x in lista):
            return None, "Já existe alguém com esse login."
        senha = _senha_nova(); sal = secrets.token_hex(16)
        lista.append({"id": secrets.token_hex(4), "login": login_, "nome": nome, "papel": papel, "sal": sal,
                      "hash": _hash(senha, sal), "versao": 1, "criado": time.time(), "trocar": True})
        _gravar_usuarios(lista)
    return senha, None


def gerar_senha(uid):
    with trava_usu:
        lista = _ler_usuarios(); u = next((x for x in lista if x["id"] == uid), None)
        if not u:
            return None, "Pessoa não encontrada."
        senha = _senha_nova(); u["sal"] = secrets.token_hex(16); u["hash"] = _hash(senha, u["sal"])
        u["versao"] = u.get("versao", 1) + 1; u["trocar"] = True
        _gravar_usuarios(lista)
    return senha, None


def remover_usuario(uid, quem):
    with trava_usu:
        lista = _ler_usuarios()
        if uid == quem:
            return "Você não pode remover o seu próprio acesso."
        u = next((x for x in lista if x["id"] == uid), None)
        if not u:
            return "Pessoa não encontrada."
        if u["papel"] == "admin" and sum(1 for x in lista if x["papel"] == "admin") <= 1:
            return "Precisa ficar pelo menos um admin."
        _gravar_usuarios([x for x in lista if x["id"] != uid])
    return None


# ---------------- empresa nova ----------------
def pedido_empresa(dados):
    """monta o pedido de cadastro de empresa (skill cliente-novo) a partir do formulário do painel"""
    nome = (dados.get("nome") or "").strip()[:80]
    if len(nome) < 2:
        return None, "Informe o nome da empresa."
    linhas = [f'Cadastre a empresa nova "{nome}" com a skill cliente-novo (pedido feito pelo formulário "Nova empresa" do painel).']
    pasta = (dados.get("pasta_drive") or "").strip()[:200]
    if pasta:
        linhas.append(f'- Material no Google Drive: "{pasta}" (a pasta de entrada pode se chamar "Hermes - Entrada", '
                      '"Hermes - entrada" ou "Hermes - entrega"; os modelos costumam estar em "Criativos").')
    for rot, k in (("Segmento", "segmento"), ("Instagram", "instagram"), ("WhatsApp", "whatsapp"), ("Cidade", "cidade")):
        v = (dados.get(k) or "").strip()[:120]
        if v:
            linhas.append(f"- {rot}: {v}")
    fmts = []
    for f in (dados.get("formatos") or [])[:8]:
        m = re.fullmatch(r"\s*(\d{3,4})\s*[xX×]\s*(\d{3,4})\s*", str(f.get("tamanho", "")))
        n = str(f.get("nome", "")).strip()[:30]
        if m and n:
            fmts.append({"nome": n, "tamanho": f"{m.group(1)}x{m.group(2)}", "ativo": True})
    if fmts:
        linhas.append("- Formatos (grave em brand.json \"formatos\" exatamente assim): " + json.dumps(fmts, ensure_ascii=False))
    obs = (dados.get("observacoes") or "").strip()[:3000]
    if obs:
        linhas.append("- Observações:\n" + obs)
    linhas.append("- Se vier cronograma/calendário, cadastre as peças e crie a rotina; se não vier, cadastre sem rotina "
                  "(peças sob pedido) e diga isso na resposta.")
    return {"texto": "\n".join(linhas), "titulo": f"Nova empresa: {nome}"}, None


# ---------------- conversas ----------------
def _arq(cid):
    if not re.fullmatch(r"[a-z0-9-]{6,40}", cid or ""):
        raise ValueError("conversa inválida")
    return CONV / f"{cid}.json"


def ler_conversa(cid):
    try:
        return json.loads(_arq(cid).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None


def salvar(c):
    CONV.mkdir(parents=True, exist_ok=True)
    tmp = _arq(c["id"]).with_suffix(".tmp")
    tmp.write_text(json.dumps(c, ensure_ascii=False), encoding="utf-8")
    tmp.replace(_arq(c["id"]))


def listar():
    out = []
    for p in sorted(CONV.glob("*.json"), key=lambda p: p.stat().st_mtime, reverse=True)[:60] if CONV.exists() else []:
        try:
            c = json.loads(p.read_text(encoding="utf-8"))
        except ValueError:
            continue
        out.append({k: c.get(k) for k in ("id", "titulo", "cliente", "estado", "atualizado")})
    return out


def recuperar_interrompidas():
    """no boot do painel: pedidos que estavam rodando foram interrompidos pelo reinício"""
    for p in CONV.glob("*.json") if CONV.exists() else []:
        try:
            c = json.loads(p.read_text(encoding="utf-8"))
        except ValueError:
            continue
        if c.get("estado") in ("rodando", "na fila"):
            c["estado"] = "interrompido"
            c["mensagens"].append({"de": "sistema", "ts": time.time(),
                                   "texto": "O sistema reiniciou no meio deste pedido. Mande de novo se ainda precisar."})
            salvar(c)


def salvar_anexo(cliente, nome, dados):
    ext = pathlib.Path(nome).suffix.lower()
    if ext not in EXT_ANEXO:
        return None, f"Tipo de arquivo não aceito ({ext or 'sem extensão'})."
    if len(dados) > MAX_ANEXO:
        return None, "Arquivo maior que 30 MB."
    limpo = re.sub(r"[^A-Za-z0-9À-ÿ._ -]", "_", pathlib.Path(nome).name)[:90].strip() or "arquivo" + ext
    if cliente and re.fullmatch(r"[a-z0-9-]+", cliente) and (BASE / "clientes" / cliente).is_dir():
        pasta = BASE / "clientes" / cliente / "entrada" / "painel"
    else:
        pasta = D / "anexos"
    pasta.mkdir(parents=True, exist_ok=True)
    alvo = pasta / f"{datetime.now():%Y%m%d-%H%M%S}-{limpo}"
    alvo.write_bytes(dados)
    return str(alvo), None


NOME_FMT = r"[\w :+.-]{1,30}"


def salvar_formatos(cliente, formatos):
    """grava a lista de formatos do cliente em brand.json: [{"nome", "tamanho": "1920x960", "ativo"}]"""
    if not (cliente and re.fullmatch(r"[a-z0-9-]+", cliente)):
        return "Escolha um cliente."
    arq = BASE / "clientes" / cliente / "brand.json"
    if not arq.exists():
        return "Cliente não encontrado."
    lista = []
    for f in (formatos or [])[:8]:
        nome = str(f.get("nome", "")).strip()[:30]
        m = re.fullmatch(r"\s*(\d{3,4})\s*[xX×]\s*(\d{3,4})\s*", str(f.get("tamanho", "")))
        if not re.fullmatch(NOME_FMT, nome) or not m:
            return f"Formato inválido: {f.get('nome')} {f.get('tamanho')} (use um nome curto e LARGURAxALTURA, ex.: 1920x960)."
        lista.append({"nome": nome, "tamanho": f"{m.group(1)}x{m.group(2)}", "ativo": bool(f.get("ativo", True))})
    b = json.loads(arq.read_text(encoding="utf-8"))
    b["formatos"] = lista
    arq.write_text(json.dumps(b, ensure_ascii=False, indent=2), encoding="utf-8")
    return None


def enviar(cid, texto, cliente, anexos, formatos=None, autor=None, titulo=None):
    autor = autor or {"nome": "Kennidi", "papel": "admin", "login": "kennidi"}
    texto = (texto or "").strip()[:8000]
    if not texto:
        return None, "Escreva o pedido."
    def dentro(a):
        try:
            return isinstance(a, str) and pathlib.Path(a).resolve().is_relative_to(BASE) and os.path.isfile(a)
        except (OSError, ValueError):
            return False
    anexos = [a for a in (anexos or []) if dentro(a)][:20]
    with trava:
        c = ler_conversa(cid) if cid else None
        if c and c.get("estado") in ("rodando", "na fila"):
            return None, "Espere o Hermes terminar este pedido (ou cancele) antes de mandar outro nesta conversa."
        if not c:
            cid = datetime.now().strftime("%Y%m%d-%H%M%S-") + secrets.token_hex(3)
            c = {"id": cid, "titulo": (titulo or texto)[:70], "cliente": cliente or "", "sessao": None, "mensagens": [],
                 "criado": time.time(), "criado_por": autor["nome"]}
        if cliente:
            c["cliente"] = cliente
        fmts = [f for f in (formatos or []) if isinstance(f, str) and re.fullmatch(NOME_FMT + r" \(\d{3,4}x\d{3,4}\)", f)][:8]
        c["mensagens"].append({"de": "voce", "texto": texto, "anexos": anexos, "formatos": fmts, "ts": time.time(),
                               "autor": autor["nome"], "autor_login": autor.get("login"), "autor_papel": autor.get("papel")})
        c["estado"] = "na fila"; c["atualizado"] = time.time(); c["progresso"] = []
        salvar(c)
        fila.append(cid)
    _despachar()
    return c, None


def cancelar(cid):
    with trava:
        if cid in fila:
            fila.remove(cid)
            c = ler_conversa(cid)
            c["estado"] = "cancelado"; salvar(c)
            return True
        p = rodando.get(cid)
    if p:
        p.terminate()
        return True
    return False


def _despachar():
    with trava:
        while fila and len(rodando) < MAX_SIMULT:
            cid = fila.pop(0)
            rodando[cid] = None
            threading.Thread(target=_executar, args=(cid,), daemon=True).start()


def _prompt(c):
    m = c["mensagens"][-1]
    nome = m.get("autor") or "Kennidi"
    if m.get("autor_login", "kennidi") == "kennidi":
        quem = "Pedido do Kennidi pelo painel de gerenciamento. Pedido direto do Kennidi = execute agora"
    else:
        quem = (f"Pedido de {nome} ({m.get('autor_login')}), da equipe do Kennidi, pelo painel de gerenciamento. "
                "Trate como pedido direto da equipe = execute agora; o que as regras reservam ao Kennidi (liberar o "
                "disjuntor, mais de 10 peças de uma vez, apagar clientes) continua exigindo o Kennidi")
    partes = [f"[{quem}, seguindo as skills e as regras de segurança. A pessoa não está no terminal: responda em "
              "português, objetivo, dizendo o que fez, os caminhos das pastas de saída (saida/<cliente>/<pasta>) e se "
              "foi para o Drive.]"]
    if c.get("cliente"):
        partes.append(f"Cliente: {c['cliente']} (pasta ~/criativos/clientes/{c['cliente']}).")
    if m.get("anexos"):
        partes.append("Arquivos anexados no painel (já estão no servidor):\n" + "\n".join(f"- {a}" for a in m["anexos"]))
    if m.get("formatos"):
        partes.append("Formatos pedidos (renderize a peça em cada um, ver skill criativo-carrossel > Formatos): "
                      + "; ".join(m["formatos"]))
    partes.append("Pedido:\n" + m["texto"])
    return "\n\n".join(partes)


def _resumo_ferramenta(ev):
    nome = ev.get("name", "")
    inp = ev.get("input") or {}
    det = inp.get("command") or inp.get("prompt") or inp.get("path") or inp.get("query") or inp.get("name") or ""
    if isinstance(det, (dict, list)):
        det = json.dumps(det, ensure_ascii=False)
    return f"{nome}: {str(det)[:160]}" if det else nome


def _executar(cid):
    c = ler_conversa(cid)
    qf = D / "tmp" / f"{cid}.txt"
    qf.parent.mkdir(parents=True, exist_ok=True)
    qf.write_text(_prompt(c), encoding="utf-8")
    cmd = [*HERMES, "chat", "--query-file", str(qf), "--format", "stream-json"]
    if c.get("sessao"):
        cmd += ["--resume", c["sessao"]]
    c["estado"] = "rodando"; c["inicio"] = time.time(); salvar(c)
    texto, resultado, ultimo = [], None, 0
    try:
        p = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, encoding="utf-8", errors="replace", cwd=str(HOME),
                             env={**os.environ, "HOME": str(HOME), "NO_COLOR": "1"})
        with trava:
            rodando[cid] = p
        for linha in p.stdout:
            linha = linha.strip()
            if not linha.startswith("{"):
                m = re.match(r"Session:\s*(\S+)", linha)
                if m:
                    c["sessao"] = m.group(1)
                continue
            try:
                ev = json.loads(linha)
            except ValueError:
                continue
            t = ev.get("type")
            if t == "tool_use":
                c["progresso"].append({"ts": time.time(), "acao": _resumo_ferramenta(ev)})
                c["progresso"] = c["progresso"][-80:]
            elif t == "text":
                texto.append(ev.get("text", ""))
            elif t == "result":
                resultado = ev
            if time.time() - ultimo > 2:
                c["parcial"] = "".join(texto)[-3000:]; c["atualizado"] = time.time(); salvar(c); ultimo = time.time()
        p.wait()
        cod = p.returncode
    except Exception as e:  # noqa: BLE001
        cod, resultado = -1, {"error": str(e)}
    finally:
        with trava:
            rodando.pop(cid, None)
        qf.unlink(missing_ok=True)
    resp = ((resultado or {}).get("text") or "".join(texto)).strip()
    if (resultado or {}).get("session_id"):
        c["sessao"] = resultado["session_id"]
    erro = (resultado or {}).get("error")
    if cod in (-15, 143):
        c["estado"] = "cancelado"; resp = resp or "Pedido cancelado."
    elif erro or (cod and not resp):
        c["estado"] = "erro"; resp = resp or f"O Hermes não conseguiu concluir: {erro or 'código ' + str(cod)}"
    else:
        c["estado"] = "concluido"
    c["mensagens"].append({"de": "hermes", "texto": resp, "ts": time.time(),
                           "acoes": len(c.get("progresso", [])),
                           "duracao_s": int(time.time() - c.get("inicio", time.time()))})
    c.pop("parcial", None); c["atualizado"] = time.time()
    salvar(c)
    _despachar()
