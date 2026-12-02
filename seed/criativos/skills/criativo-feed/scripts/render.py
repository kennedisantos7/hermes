#!/usr/bin/env python3
"""Monta o criativo: template HTML + textos + fundo -> PNG.

Ajustes em relacao ao guia (ver NOTAS-INSTALACAO.md):
- pasta base vem de CRIATIVOS_DIR (padrao ~/criativos);
- usa o Chromium do sistema (CHROMIUM_PATH), sem sandbox, por rodar em container;
- nomes de fonte com espaco viram '+' na URL do Google Fonts;
- espera as fontes carregarem antes do print;
- aceita logo em SVG;
- confere e imprime o tamanho final do PNG.
"""
import argparse
import base64
import json
import os
import pathlib
import struct
import sys
from html import escape
from urllib.parse import quote_plus

from playwright.sync_api import sync_playwright

ap = argparse.ArgumentParser()
ap.add_argument("--cliente", required=True)   # pasta em ~/criativos/clientes
ap.add_argument("--dados", required=True)     # JSON com headline, sub, cta
ap.add_argument("--fundo", required=True)     # imagem gerada pela IA
ap.add_argument("--saida", required=True)     # caminho do PNG final
ap.add_argument("--template", default="post-1080x1350.html")
a = ap.parse_args()

base = pathlib.Path(os.environ.get("CRIATIVOS_DIR", pathlib.Path.home() / "criativos"))
pasta = base / "clientes" / a.cliente
brand = json.loads((pasta / "brand.json").read_text(encoding="utf-8"))
dados = json.loads(pathlib.Path(a.dados).read_text(encoding="utf-8"))

TIPOS = {".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
         ".webp": "image/webp", ".svg": "image/svg+xml"}


def data_uri(caminho):
    caminho = pathlib.Path(caminho)
    tipo = TIPOS.get(caminho.suffix.lower(), "image/png")
    return f"data:{tipo};base64," + base64.b64encode(caminho.read_bytes()).decode()


trocas = {
    "{{HEADLINE}}": escape(dados["headline"]),
    "{{SUB}}": escape(dados.get("sub", "")),
    "{{CTA}}": escape(dados.get("cta", "")),
    "{{FUNDO}}": data_uri(a.fundo),
    "{{LOGO}}": data_uri(pasta / brand["logo"]),
    "{{COR_PRIMARIA}}": brand["cor_primaria"],
    "{{COR_SECUNDARIA}}": brand["cor_secundaria"],
    "{{COR_TEXTO}}": brand["cor_texto"],
    "{{FONTE_TITULO_URL}}": quote_plus(brand["fonte_titulo"]),
    "{{FONTE_TEXTO_URL}}": quote_plus(brand["fonte_texto"]),
    "{{FONTE_TITULO}}": brand["fonte_titulo"],
    "{{FONTE_TEXTO}}": brand["fonte_texto"],
}
html = (base / "templates" / a.template).read_text(encoding="utf-8")
for marcador, valor in trocas.items():
    html = html.replace(marcador, valor)

# tamanho vem do nome do template: post-1080x1350.html
largura, altura = map(int, a.template.rsplit("-", 1)[1].split(".")[0].split("x"))
saida = pathlib.Path(a.saida)
saida.parent.mkdir(parents=True, exist_ok=True)

with sync_playwright() as pw:
    nav = pw.chromium.launch(
        executable_path=os.environ.get("CHROMIUM_PATH", "/usr/bin/chromium"),
        chromium_sandbox=False,
        args=["--disable-dev-shm-usage", "--no-sandbox"],
    )
    pag = nav.new_page(viewport={"width": largura, "height": altura})
    pag.set_content(html, wait_until="networkidle", timeout=60000)
    pag.evaluate("document.fonts.ready")
    pag.screenshot(path=str(saida))
    nav.close()

# confere o tamanho lendo o cabecalho IHDR do PNG
with open(saida, "rb") as f:
    cab = f.read(24)
w, h = struct.unpack(">II", cab[16:24])
if (w, h) != (largura, altura):
    print(f"ERRO: PNG saiu {w}x{h}, esperado {largura}x{altura}", file=sys.stderr)
    sys.exit(1)
try:  # registro para o vigia de segurança
    from datetime import datetime as _dt
    (base / "uso").mkdir(parents=True, exist_ok=True)
    with open(base / "uso" / "renders.jsonl", "a", encoding="utf-8") as _f:
        _f.write(json.dumps({"ts": _dt.now().astimezone().isoformat(timespec="seconds"), "saida": str(saida)}) + "\n")
except Exception:  # noqa: BLE001
    pass
print(f"{saida} ({w}x{h})")
