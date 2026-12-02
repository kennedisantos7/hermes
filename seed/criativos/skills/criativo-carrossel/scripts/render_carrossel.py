#!/usr/bin/env python3
"""Monta um carrossel: JSON de lâminas + template HTML do cliente -> slide-01.png ... slide-NN.png

Uso:
  render_carrossel.py --cliente bruno-violini --dados /tmp/carrossel.json --saida-dir ~/criativos/saida/bruno-violini/2026-11-24-come

Formato do JSON (campos opcionais podem faltar):
{
  "slides": [
    {
      "tag": "+ INGLÊS",                       # pílula acima do título
      "titulo": "PARE DE IMPROVISAR O [[SMALL TALK.]]",
      "titulo2": "PREPARE ((CINCO TEMAS.))",   # segundo título, menor
      "texto": "Com ((5 temas)) prontos, você cobre quase toda conversa inicial.",
      "citacao": "I finally tried that new place downtown. [[Have you been?]]",
      "lista": ["Fale da cidade, do clima ou do estilo de vida.", "Prepare duas frases curtas."],
      "passos": ["escreva", "leia em voz alta três vezes", "use na próxima call"],
      "nota": "Tema simples, natural e fácil de puxar.",
      "icone": "/caminho/do/icone.png",        # imagem gerada pela IA (fundo preto)
      "cta": "SALVE ESTE MÉTODO"               # só na última lâmina: troca o "Deslize"
    }
  ]
}
Destaques no texto: [[assim]] = cor de destaque 1 (verde), ((assim)) = cor de destaque 2 (laranja).
A ordem dos blocos na lâmina segue a ordem das chaves no JSON.
"""
import argparse
import base64
import json
import os
import pathlib
import re
import struct
import sys
from html import escape
from urllib.parse import quote_plus

from playwright.sync_api import sync_playwright

ap = argparse.ArgumentParser()
ap.add_argument("--cliente", required=True)
ap.add_argument("--dados", required=True)
ap.add_argument("--saida-dir", required=True)
ap.add_argument("--template", default=None)
ap.add_argument("--formato", default=None, help="LARGURAxALTURA (ex.: 1920x960); só em templates com data-formatos=\"livre\"")
a = ap.parse_args()

base = pathlib.Path(os.environ.get("CRIATIVOS_DIR", pathlib.Path.home() / "criativos"))
pasta = base / "clientes" / a.cliente
brand = json.loads((pasta / "brand.json").read_text(encoding="utf-8"))
dados = json.loads(pathlib.Path(a.dados).read_text(encoding="utf-8"))
slides = dados["slides"]
template = (a.template or (brand.get("templates") or {}).get("carrossel")
            or brand.get("template_carrossel", "carrossel-neon-1080x1350.html"))
html_base = (base / "templates" / template).read_text(encoding="utf-8")
largura, altura = map(int, template.rsplit("-", 1)[1].split(".")[0].split("x"))
sufixo = ""
if a.formato:
    m_f = re.fullmatch(r"\s*(\d{3,4})\s*[x×]\s*(\d{3,4})\s*", a.formato)
    if not m_f:
        sys.exit(f"ERRO: formato inválido '{a.formato}' (use LARGURAxALTURA, ex.: 1920x960)")
    if (int(m_f.group(1)), int(m_f.group(2))) != (largura, altura):
        if 'data-formatos="livre"' not in html_base:
            sys.exit(f"ERRO: o template {template} só faz {largura}x{altura}; outros formatos precisam de um template "
                     "adaptado (peça ao Kennidi/Claude Code).")
        largura, altura = int(m_f.group(1)), int(m_f.group(2))
        sufixo = f"-{largura}x{altura}"
proporcao = largura / altura
classe_formato = "f-faixa" if proporcao >= 2.6 else "f-paisagem" if proporcao >= 1.25 else "f-retrato"

TIPOS = {".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
         ".webp": "image/webp", ".svg": "image/svg+xml"}


def data_uri(caminho):
    caminho = pathlib.Path(os.path.expanduser(str(caminho)))
    if not caminho.is_absolute() and not caminho.exists():   # caminho relativo à pasta do cliente
        caminho = pasta / caminho
    tipo = TIPOS.get(caminho.suffix.lower(), "image/png")
    return f"data:{tipo};base64," + base64.b64encode(caminho.read_bytes()).decode()


def img_ou_vazio(caminho):
    try:
        return data_uri(caminho) if caminho else ""
    except OSError:
        return ""


def sigla(nome):
    p = [x for x in re.split(r"[\s\-]+", nome) if x]
    return (p[0][:3] if len(p) == 1 else "".join(x[0] for x in p[:3])).upper()


def marcar(txt):
    """escapa HTML e converte [[..]] (destaque 1) / ((..)) (destaque 2) / ~~..~~ (cinza de apoio)"""
    t = escape(txt)
    t = re.sub(r"\[\[(.+?)\]\]", r'<span class="v">\1</span>', t)
    t = re.sub(r"\(\((.+?)\)\)", r'<span class="l">\1</span>', t)
    t = re.sub(r"~~(.+?)~~", r'<span class="c">\1</span>', t)
    return t


def bloco(chave, valor):
    if chave == "tag":
        return f'<div class="tag">{marcar(valor)}</div>'
    if chave == "titulo":
        return f"<h1>{marcar(valor)}</h1>"
    if chave == "titulo2":
        return f"<h2>{marcar(valor)}</h2>"
    if chave == "texto":
        return f'<p class="texto">{marcar(valor)}</p>'
    if chave == "nota":
        return f'<p class="nota verde">{marcar(valor)}</p>'
    if chave == "citacao":
        return f'<div class="citacao">{marcar(valor)}</div>'
    if chave == "lista":
        itens = "".join(f'<li><span class="check"></span><span>{marcar(i)}</span></li>' for i in valor)
        return f'<ul class="lista">{itens}</ul>'
    if chave == "passos":
        itens = "".join(f'<li><span class="num">{n}</span><span>{marcar(i)}</span></li>'
                        for n, i in enumerate(valor, 1))
        return f'<ol class="passos">{itens}</ol>'
    if chave == "etiqueta":
        return f'<div class="etiqueta">{marcar(valor)}</div>'
    if chave == "numero":
        return f'<div class="numero">{marcar(str(valor))}</div>'
    if chave == "linhas":   # meme: uma fala por linha
        return "".join(f'<p class="fala">{marcar(l)}</p>' for l in valor)
    if chave == "imagem":   # ilustração da IA (mascote/isométrico) ou foto do produto, em fluxo
        return f'<img class="ilustracao" src="{data_uri(valor)}">'
    if chave == "selo":     # selo de oferta (ex.: "15% OFF")
        return f'<div class="selo">{marcar(valor)}</div>'
    if chave == "beneficios":   # até 3 itens: "icone|texto" ou só "texto" (ícone escolhido pelo texto)
        itens = []
        for n, item in enumerate(valor[:3]):
            nome, _, txt = item.partition("|") if "|" in item else ("", "", item)
            svg = ICONES.get(nome.strip().lower()) or icone_por_texto(txt, n)
            itens.append(f'<div class="ben">{svg}<b>{marcar(txt.strip())}</b></div>')
        return f'<div class="beneficios">{"".join(itens)}</div>'
    if chave == "cards":    # cartões lado a lado: [{"titulo","texto","imagem","selo"}]
        cs = []
        for c in valor[:4]:
            img = f'<img src="{data_uri(c["imagem"])}">' if c.get("imagem") else ""
            selo = f'<span class="selo-c">{marcar(c["selo"])}</span>' if c.get("selo") else ""
            txt = f'<p>{marcar(c["texto"])}</p>' if c.get("texto") else ""
            cs.append(f'<div class="card">{selo}<h3>{marcar(c.get("titulo", ""))}</h3>{txt}{img}</div>')
        cols = 2 if len(cs) in (2, 4) else min(len(cs), 3)
        return f'<div class="cards" style="--cols:{cols}">{"".join(cs)}</div>'
    # --- blocos de cartaz (template post-a7): faixas rasgadas, jogo, horário, preço, atração ---
    if chave in ("data", "chamada", "faixa"):   # vermelha / verde-limão / amarela
        cor = {"data": "vermelha", "chamada": "verde", "faixa": "amarela"}[chave]
        return f'<div class="faixa {cor}"><span>{marcar(valor)}</span></div>'
    if chave in ("jogo", "jogo2"):   # {"casa","fora","escudo_casa","escudo_fora","campeonato","local"}; jogo2 = 2º jogo
        def time(lado):
            nome = valor.get(lado, "")
            src = img_ou_vazio(valor.get(f"escudo_{lado}"))
            esc = f'<img src="{src}">' if src else f'<span class="sem-escudo">{escape(sigla(nome))}</span>'
            return f'<div class="time">{esc}<b>{marcar(nome)}</b></div>'
        camp = f'<div class="camp">{marcar(valor["campeonato"])}</div>' if valor.get("campeonato") else ""
        x = ('<svg class="x" viewBox="0 0 100 100"><path d="M20 20 80 80M80 20 20 80" stroke="currentColor" '
             'stroke-width="20"/></svg>')
        local = f'<div class="local">{marcar(valor["local"])}</div>' if valor.get("local") else ""
        return f'<div class="jogo">{local}<div class="placar">{time("casa")}{x}{time("fora")}</div>{camp}</div>'
    if chave == "horario":  # "20h" / "19h30" -> "ÀS 20H"; outro texto sai como está
        v = str(valor).strip()
        pre = '<span>ÀS</span>' if re.fullmatch(r"\d{1,2}h(\d{2})?", v, re.I) else ""
        cal = _SVG.format('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>'
                          '<path d="M7 14h2M11 14h2M15 14h2M7 17.5h2M11 17.5h2"/>')
        return f'<div class="horario">{cal}<i></i>{pre}<b>{marcar(v)}</b></div>'
    if chave == "preco":    # {"produto","valor","imagem"}
        src = img_ou_vazio(valor.get("imagem"))
        img = f'<img src="{src}">' if src else ""
        prod = f'<div class="faixa amarela"><span>{marcar(valor["produto"])}</span></div>' if valor.get("produto") else ""
        return (f'<div class="preco"><div class="pc">{prod}<div class="valor">{marcar(valor.get("valor", ""))}</div>'
                f'</div>{img}</div>')
    if chave == "atracao":  # {"titulo","artistas":[{"nome","foto"}]}
        arts = "".join(f'<div class="artista"><img src="{img_ou_vazio(a.get("foto"))}"><b>{marcar(a.get("nome", ""))}</b></div>'
                       for a in valor.get("artistas", [])[:3])
        rot = f'<div class="faixa verde rot"><span>{marcar(valor["titulo"])}</span></div>' if valor.get("titulo") else ""
        return f'<div class="atracao">{rot}<div class="artistas">{arts}</div></div>'
    # --- cartaz de programação (template programacao-*): topo, colagem de artistas, colunas, logos ---
    if chave == "topo":     # {"esq": {"grande", "linhas": []}, "dir": {...}}
        def lado(c, d):
            if not d:
                return ""
            ls = "".join(f"<span>{marcar(x)}</span>" for x in d.get("linhas", []))
            return f'<div class="topo-{c}"><b>{marcar(d.get("grande", ""))}</b>{ls}</div>'
        return lado("esq", valor.get("esq")) + lado("dir", valor.get("dir"))
    if chave == "colagem":  # [{"foto", "x" (centro, px), "b" (base, px), "h" (altura, px), "z"}] do fundo para a frente
        fs = "".join(f'<img src="{img_ou_vazio(f["foto"])}" style="left:{f.get("x", 540)}px;bottom:{f.get("b", 0)}px;'
                     f'height:{f.get("h", 400)}px;z-index:{f.get("z", n)}">' for n, f in enumerate(valor, 1))
        return f'<div class="colagem">{fs}</div>'
    if chave == "semanas":  # [{"titulo", "data", "itens": [], "logos": [arquivos no pé da coluna]}]
        def pe(s):
            ls = "".join(f'<img src="{img_ou_vazio(a)}">' for a in s.get("logos", []))
            return f'<div class="sem-logos">{ls}</div>' if ls else ""
        cols = "".join(f'<div class="semana"><div class="sem-cab"><b>{marcar(s.get("titulo", ""))}</b>'
                       f'<span>{marcar(s.get("data", ""))}</span></div><ul>'
                       + "".join(f"<li>{marcar(i)}</li>" for i in s.get("itens", [])) + f"</ul>{pe(s)}</div>"
                       for s in valor)
        return f'<div class="semanas" style="--n:{len(valor)}">{cols}</div>'
    if chave == "logos":    # {"Realização": [arquivos], "Parceria": [arquivos]}
        gs = "".join(f'<div class="grupo"><small>{escape(k)}</small><div>'
                     + "".join(f'<img src="{img_ou_vazio(a)}">' for a in v) + "</div></div>" for k, v in valor.items())
        return f'<div class="logos">{gs}</div>'
    return ""


# ícones lineares (benefícios): traço na cor do template (currentColor)
_SVG = ('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" '
        'stroke-linecap="round" stroke-linejoin="round">{}</svg>')
ICONES = {k: _SVG.format(v) for k, v in {
    "estrela": '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
    "check": '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
    "casa": '<path d="M3 11 12 4l9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
    "brilho": '<path d="M12 3v4M12 17v4M3 12h4M17 12h4"/><path d="m6 6 2 2M16 16l2 2M6 18l2-2M16 8l2-2"/>',
    "sacola": '<path d="M5 8h14l-1 13H6z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
    "loja": '<path d="M4 9 5.5 4h13L20 9"/><path d="M4 9a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0 2.7 2.7 0 0 0 5.3 0"/><path d="M5 11v9h14v-9"/><path d="M10 20v-5h4v5"/>',
    "diamante": '<path d="M6 4h12l3 5-9 11L3 9z"/><path d="M3 9h18M9 4l3 16M15 4l-3 16"/>',
    "grafico": '<path d="M4 20h16"/><path d="M6 16v-3M10 16v-6M14 16V8M18 16V5"/>',
    "relogio": '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    "etiqueta": '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8" r="1.4"/>',
    "caminhao": '<path d="M2 6h12v10H2zM14 10h4l3 3v3h-7"/><circle cx="6" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/>',
    "escudo": '<path d="M12 3 5 6v6c0 4.5 3 7.5 7 9 4-1.5 7-4.5 7-9V6z"/><path d="m9 12 2 2 4-4"/>',
    "carro": '<path d="M4 16v-4l2-5h12l2 5v4z"/><circle cx="8" cy="16.5" r="1.6"/><circle cx="16" cy="16.5" r="1.6"/>',
    "folha": '<path d="M5 19c0-9 6-14 15-14 0 9-5 15-14 15"/><path d="M5 19 13 11"/>',
    "megafone": '<path d="M4 10v4h3l8 5V5L7 10z"/><path d="M18 9a4 4 0 0 1 0 6"/>',
    "paleta": '<path d="M12 3a9 9 0 1 0 0 18c1.5 0 2-1 2-2s-1-1.5-1-2.5 1-1.5 2-1.5h2a4 4 0 0 0 4-4c0-4.4-4-8-9-8z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10" cy="7" r="1"/><circle cx="15" cy="7" r="1"/>',
    "presente": '<path d="M4 10h16v10H4zM3 7h18v3H3zM12 7v13"/><path d="M12 7c-2-3-6-3-6 0M12 7c2-3 6-3 6 0"/>',
}.items()}
_PALAVRAS = [("limp", "brilho"), ("entrada", "casa"), ("ambiente", "casa"), ("profission", "check"),
             ("marca", "megafone"), ("visual", "estrela"), ("destaque", "estrela"), ("resist", "escudo"),
             ("durab", "escudo"), ("segur", "escudo"), ("cor", "paleta"), ("personal", "paleta"),
             ("acabamento", "diamante"), ("eleg", "diamante"), ("presen", "grafico"), ("vend", "grafico"),
             ("rápid", "relogio"), ("prazo", "relogio"), ("entreg", "caminhao"), ("veícul", "carro"),
             ("sacola", "sacola"), ("loja", "loja"), ("embalag", "sacola"), ("verde", "folha"),
             ("manuten", "folha"), ("desconto", "etiqueta"), ("off", "etiqueta"), ("preço", "etiqueta"),
             ("orçamento", "etiqueta"), ("presente", "presente")]


def icone_por_texto(txt, n):
    t = txt.lower()
    for chave, nome in _PALAVRAS:
        if chave in t:
            return ICONES[nome]
    return ICONES[["check", "estrela", "casa"][n % 3]]


cores = {
    "{{COR_FUNDO}}": brand.get("cor_fundo", "#0B0B0B"),
    "{{COR_DESTAQUE_1}}": brand.get("cor_destaque_1", brand.get("cor_primaria", "#A8E03A")),
    "{{COR_DESTAQUE_2}}": brand.get("cor_destaque_2", brand.get("cor_secundaria", "#FF8A1F")),
    "{{COR_TEXTO}}": brand.get("cor_texto", "#FFFFFF"),
    "{{COR_SECUNDARIA}}": brand.get("cor_secundaria", "#8CF542"),
    "{{COR_PAPEL}}": brand.get("cor_papel", "#F1F5FC"),
    "{{COR_TINTA}}": brand.get("cor_tinta", "#02040B"),
    "{{COR_CINZA}}": brand.get("cor_cinza", "#46506B"),
}
ft, fx = brand["fonte_titulo"], brand["fonte_texto"]
fontes_url = ("https://fonts.googleapis.com/css2?family=" + quote_plus(ft)
              + "&family=" + quote_plus(fx) + ":wght@400;700;800&display=swap")
logo = data_uri(pasta / brand.get("logo_fundo_escuro", brand["logo"]))
logo_claro = data_uri(pasta / brand.get("logo_fundo_claro", brand["logo"]))
icone_marca = data_uri(pasta / brand["icone"]) if brand.get("icone") and (pasta / brand["icone"]).exists() else ""
# imagens fixas da marca (fundo, estádio...): "imagens": {"fundo": "referencias/fundo.jpg"} -> {{IMG_FUNDO}}
imagens = {"{{IMG_" + k.upper() + "}}": img_ou_vazio(v) for k, v in (brand.get("imagens") or {}).items()}
ordem_json = 'data-ordem="json"' in html_base   # template pede os blocos exatamente na ordem do JSON

saida = pathlib.Path(os.path.expanduser(a.saida_dir))
saida.mkdir(parents=True, exist_ok=True)
total = len(slides)
avisos = []

with sync_playwright() as pw:
    nav = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH", "/usr/bin/chromium"),
                             chromium_sandbox=False, args=["--disable-dev-shm-usage", "--no-sandbox"])
    pag = nav.new_page(viewport={"width": largura, "height": altura})
    for i, s in enumerate(slides, 1):
        # ordem: [tag] -> linha1 (1º título + ícone) -> demais blocos
        antes, depois, titulo1 = [], [], None
        for chave, valor in s.items():
            if chave in ("icone", "cta", "tema", "fundo") or chave.startswith("_"):
                continue
            if ordem_json:
                depois.append(bloco(chave, valor))
            elif chave == "titulo" and titulo1 is None:
                titulo1 = bloco(chave, valor)
            elif chave in ("tag", "etiqueta") and titulo1 is None and not depois:
                antes.append(bloco(chave, valor))
            else:
                depois.append(bloco(chave, valor))
        icone = f'<img class="icone" src="{data_uri(s["icone"])}">' if s.get("icone") else ""
        linha1 = f'<div class="linha1"><div class="cabeca">{titulo1 or ""}</div>{icone}</div>' if (titulo1 or icone) else ""
        conteudo = "".join(antes) + linha1 + "".join(depois)
        # tema da lâmina (templates que usam): capa/fim escuros, miolo claro, a não ser que o JSON diga outro
        tema = s.get("tema") or ("escuro" if i == 1 or (i == total and total > 1) else "claro")
        classes = [classe_formato] + (["capa"] if i == 1 else []) + (["fim"] if i == total and total > 1 else []) + [tema]
        if brand.get("contador") is False:   # marca pediu sem "01 / 08"
            classes.append("sem-contador")
        icone_html = ""
        if s.get("fundo"):   # imagem em tela cheia atrás do conteúdo (templates que suportam .fundo-img)
            icone_html = f'<div class="fundo-img" style="background-image:url(\'{data_uri(s["fundo"])}\')"></div>'
        if s.get("cta"):
            rodape = f'<div class="cta" data-texto="{escape(s["cta"])}"><span class="ok"></span>{marcar(s["cta"])}</div>'
            limite = altura - 170
        elif i < total:
            rodape = '<div class="deslize">Deslize<b>&#x27F6;</b></div>'
            limite = altura - 150
        else:
            rodape = ""
            limite = altura - 80
        html = html_base
        for k, v in {**cores, **imagens, "{{FONTES_URL}}": fontes_url, "{{FONTE_TITULO}}": ft, "{{FONTE_TEXTO}}": fx,
                     "{{LOGO}}": logo, "{{LOGO_CLARO}}": logo_claro, "{{ICONE_MARCA}}": icone_marca, "{{PAGINA}}": str(i), "{{TOTAL}}": str(total),
                     "{{PAGINA2}}": f"{i:02d}", "{{TOTAL2}}": f"{total:02d}",
                     "{{INSTAGRAM}}": escape(brand.get("instagram", "")),
                     "{{WHATSAPP}}": escape(brand.get("whatsapp", "")),
                     "{{ASSINATURA_NOME}}": escape((brand.get("assinatura") or {}).get("nome", brand.get("nome", ""))),
                     "{{ASSINATURA_CARGO}}": escape((brand.get("assinatura") or {}).get("cargo", "")),
                     "{{CLASSES}}": " ".join(classes), "{{LARGURA}}": str(largura), "{{ALTURA}}": str(altura), "{{ICONE_HTML}}": icone_html,
                     "{{CONTEUDO}}": conteudo, "{{RODAPE_HTML}}": rodape}.items():
            html = html.replace(k, v)
        pag.set_content(html, wait_until="networkidle", timeout=60000)
        pag.evaluate("document.fonts.ready")
        if s.get("cta"):   # o texto não pode encostar no botão (posição real no template)
            topo_cta = pag.evaluate("(() => { const c = document.querySelector('.cta'); return c ? c.getBoundingClientRect().top - 40 : null })()")
            if topo_cta:
                limite = min(limite, int(topo_cta))
        r = pag.evaluate(f"window.__ajustar({limite})")
        arq = saida / f"slide-{i:02d}{sufixo}.png"
        pag.screenshot(path=str(arq))
        with open(arq, "rb") as f:
            w, h = struct.unpack(">II", f.read(24)[16:24])
        if (w, h) != (largura, altura):
            print(f"ERRO: {arq} saiu {w}x{h}", file=sys.stderr)
            sys.exit(1)
        msg = f"{arq} ({w}x{h}) escala={r['escala']}"
        if r["escala"] < 0.85:
            avisos.append(f"lâmina {i}: texto reduzido para {int(r['escala']*100)}% — encurte o texto")
        if r["base"] > limite:
            avisos.append(f"lâmina {i}: conteúdo ainda passa do limite — corte texto")
        if r.get("largo"):
            avisos.append(f"lâmina {i}: palavra larga demais para a linha — troque por uma mais curta")
        if (r.get("vazio") or 0) > 350:
            avisos.append(f"lâmina {i}: muito espaço vazio ({r['vazio']}px) — acrescente texto de apoio do roteiro, "
                          "uma lista, um número ou uma ilustração")
        print(msg)
    # folha de contato: todas as lâminas numa imagem só (para conferir com UMA chamada de visão)
    miniaturas = "".join(
        f'<img src="{data_uri(saida / f"slide-{i:02d}{sufixo}.png")}" style="width:270px;height:{round(270 * altura / largura)}px;display:block">'
        for i in range(1, total + 1))
    folha_html = ('<body style="margin:0;background:#222;display:grid;grid-template-columns:repeat(4,270px);'
                  f'gap:6px;padding:6px;width:{4 * 270 + 5 * 6}px">{miniaturas}</body>')
    pag.set_viewport_size({"width": 4 * 270 + 5 * 6, "height": 400})
    pag.set_content(folha_html)
    pag.screenshot(path=str(saida / f"folha{sufixo}.jpg"), type="jpeg", quality=70, full_page=True)
    print(f"folha de contato: {saida / f'folha{sufixo}.jpg'}")
    nav.close()

# guarda o JSON e o template usados: qualquer remontagem futura usa exatamente esta versão
try:
    (saida / f".render{sufixo}.json").write_text(json.dumps({"template": template, "formato": f"{largura}x{altura}", "dados": dados}, ensure_ascii=False, indent=1),
                                        encoding="utf-8")
except Exception:  # noqa: BLE001
    pass

# registro para o vigia de segurança (detecta a mesma peça renderizada em loop)
try:
    from datetime import datetime as _dt
    (base / "uso").mkdir(parents=True, exist_ok=True)
    with open(base / "uso" / "renders.jsonl", "a", encoding="utf-8") as _f:
        _f.write(json.dumps({"ts": _dt.now().astimezone().isoformat(timespec="seconds"), "saida": str(saida)}) + "\n")
except Exception:  # noqa: BLE001
    pass

for av in avisos:
    print("AVISO:", av)
print(f"OK: {total} lâminas em {saida}")
