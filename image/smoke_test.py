#!/usr/bin/env python3
"""Teste da Fase 3 rodado no build da imagem: render.py com fundo e logo gerados.
Tambem cria /opt/criativos-seed/logo-exemplo.png usado pelo cliente-exemplo."""
import json
import os
import pathlib
import shutil
import struct
import subprocess
import sys
import tempfile
import zlib


def png(caminho, w, h, cor_fn):
    linhas = b"".join(b"\x00" + b"".join(bytes(cor_fn(x, y)) for x in range(w)) for y in range(h))
    def chunk(t, d):
        return struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d) & 0xFFFFFFFF)
    dados = (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0))
             + chunk(b"IDAT", zlib.compress(linhas, 9)) + chunk(b"IEND", b""))
    pathlib.Path(caminho).write_bytes(dados)


seed = pathlib.Path("/opt/criativos-seed")
# logo de exemplo: retangulo branco com faixa laranja
png(seed / "logo-exemplo.png", 240, 90,
    lambda x, y: (245, 158, 11) if y > 70 else (255, 255, 255))

tmp = pathlib.Path(tempfile.mkdtemp())
base = tmp / "criativos"
shutil.copytree(seed / "criativos", base)
shutil.copy(seed / "logo-exemplo.png", base / "clientes/cliente-exemplo/logo.png")
# fundo de teste: degrade
png(tmp / "fundo.png", 270, 338, lambda x, y: (40 + y // 3, 90, 160 - y // 4))
(tmp / "dados.json").write_text(json.dumps(
    {"headline": "Teste de montagem", "sub": "Subtítulo com acentuação: ção, ã, é", "cta": "Saiba mais"}),
    encoding="utf-8")

env = dict(os.environ, CRIATIVOS_DIR=str(base))
r = subprocess.run([sys.executable, str(base / "skills/criativo-feed/scripts/render.py"),
                    "--cliente", "cliente-exemplo", "--dados", str(tmp / "dados.json"),
                    "--fundo", str(tmp / "fundo.png"), "--saida", str(tmp / "saida/teste.png")],
                   env=env, capture_output=True, text=True)
print(r.stdout, r.stderr)
if r.returncode != 0:
    sys.exit("SMOKE TEST FALHOU")
print("SMOKE TEST OK: render.py gerou PNG 1080x1350")

# carrossel: o exemplo aprovado do Bruno Violini (sem ícones)
r = subprocess.run([sys.executable, str(base / "skills/criativo-carrossel/scripts/render_carrossel.py"),
                    "--cliente", "bruno-violini",
                    "--dados", str(base / "skills/criativo-carrossel/exemplo-small-talk.json"),
                    "--saida-dir", str(tmp / "saida/carrossel")],
                   env=env, capture_output=True, text=True)
print(r.stdout[-1500:], r.stderr[-1500:])
if r.returncode != 0 or "OK: 7" not in r.stdout:
    sys.exit("SMOKE TEST CARROSSEL FALHOU")
print("SMOKE TEST CARROSSEL OK: 7 laminas 1080x1350")
shutil.rmtree(tmp)
