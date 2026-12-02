#!/usr/bin/env python3
"""Migração única (24/11/2026): cadastra a A7 Bar e Petiscaria (Porto Nacional - TO) com o template dedicado
post-a7-1080x1350.html, imagens fixas, escudos, fotos recortadas dos modelos do cliente, cronograma da semana
25–29/11 e as peças prontas em pedidos/. Rodar como hermes:
  cd /opt/data && python3 criativos/migracoes/2026-11-24-a7-bar.py"""
import json, pathlib, shutil, time, urllib.request
from PIL import Image

C = pathlib.Path("/opt/data/criativos/clientes/a7-bar")
E = C / "entrada"
for d in ("referencias", "escudos", "fotos", "pedidos"):
    (C / d).mkdir(parents=True, exist_ok=True)

# 1) logo e modelos
shutil.copyfile(E / "Hermes - entrega" / "A7_Bar_Petiscaria_logomarca_transparente.png", C / "logo.png")
modelos = sorted((E / "Criativos").glob("*.png"))
for n, m in enumerate(modelos, 1):
    shutil.copyfile(m, C / "referencias" / f"modelo-{n:02d}.png")

# 2) imagens fixas geradas pela IA (fundo do bar, estádio, caipirinha + batata) -> jpg leve
R = C / "referencias"
Image.open(R / "fundo-bar.png").convert("RGB").save(R / "fundo-bar.jpg", quality=88)
Image.open(R / "estadio.png").convert("RGB").save(R / "estadio.jpg", quality=86)
Image.open(R / "caipirinha-batata.png").convert("RGB").save(C / "fotos" / "caipirinha-batata.jpg", quality=90)

# 3) fotos recortadas dos modelos do próprio cliente
resenha = next((E / "Criativos").glob("A7_Sexta_Resenha*"))
hoje = next((E / "Criativos").glob("Faixa amarela*"))
Image.open(resenha).convert("RGB").crop((845, 870, 1065, 1280)).save(C / "fotos" / "chopp-amstel.png")
h = Image.open(hoje).convert("RGB")
h.crop((55, 1215, 485, 1560)).save(C / "fotos" / "faustho-feliz.jpg", quality=92)
h.crop((545, 1215, 890, 1560)).save(C / "fotos" / "lekinha-brito.jpg", quality=92)

# 4) escudos (Wikipedia/Wikimedia, 500 px)
W = "https://upload.wikimedia.org/wikipedia/"
T = "https://thumb.wikimedia.org/wikipedia/"
escudos = {
    "corinthians": W + "pt/b/b4/Corinthians_simbolo.png",
    "vasco": T + "pt/thumb/8/8b/EscudoDoVascoDaGama.svg/500px-EscudoDoVascoDaGama.svg.png",
    "atletico-mg": T + "commons/thumb/2/27/Clube_Atl%C3%A9tico_Mineiro_logo.svg/500px-Clube_Atl%C3%A9tico_Mineiro_logo.svg.png",
    "palmeiras": T + "commons/thumb/1/10/Palmeiras_logo.svg/500px-Palmeiras_logo.svg.png",
    "estudiantes": T + "commons/thumb/b/b2/Estudiantes_de_la_Plata_crest_%282025%29.svg/500px-Estudiantes_de_la_Plata_crest_%282025%29.svg.png",
}
falhas = []
for nome, url in escudos.items():
    dst = C / "escudos" / f"{nome}.png"
    if dst.exists():
        continue
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "criativos-bot/1.0 (escudos)"})
        dst.write_bytes(urllib.request.urlopen(req, timeout=60).read())
        Image.open(dst).verify()
    except Exception as e:  # noqa: BLE001
        falhas.append(f"{nome}: {e}")
        dst.unlink(missing_ok=True)
    time.sleep(2)

# 5) brand.json
brand = {
    "nome": "A7 Bar e Petiscaria",
    "cidade": "Porto Nacional - TO",
    "logo": "logo.png",
    "formato_feed": "carrossel",
    "formatos_do_cronograma": ["post único"],
    "template_carrossel": "post-a7-1080x1350.html",
    "templates": {"carrossel": "post-a7-1080x1350.html", "feed": "post-a7-1080x1350.html"},
    "imagens": {"fundo": "referencias/fundo-bar.jpg", "estadio": "referencias/estadio.jpg"},
    "contador": False,
    "cor_fundo": "#040704",
    "cor_primaria": "#B9F53C",
    "cor_secundaria": "#E3130F",
    "cor_destaque_1": "#B9F53C",
    "cor_destaque_2": "#FFE24A",
    "cor_texto": "#FFFFFF",
    "fonte_titulo": "Barlow Condensed",
    "fonte_texto": "Barlow",
    "drive_pasta": "Clientes e Projetos/Bar e petiscaria A7/Criativos",
    "drive_entrada": "Clientes e Projetos/Bar e petiscaria A7/Hermes - entrega",
}
(C / "brand.json").write_text(json.dumps(brand, ensure_ascii=False, indent=2), encoding="utf-8")

# 6) brand.md
(C / "brand.md").write_text("""# A7 Bar e Petiscaria — Porto Nacional - TO

Bar e petiscaria com transmissão de jogos ao vivo, música ao vivo e promoções de chopp e porções.
Público local de Porto Nacional. Tom: animado, direto, de convite ("vem pro A7", "chama a galera"). Sem gírias forçadas.

## Template (definitivo, criado pelo Claude Code em 24/11/2026)
`post-a7-1080x1350.html`, feito a partir dos 4 modelos do Drive (referencias/modelo-*.png): fundo de bar escuro com
lâmpadas e luz verde (referencias/fundo-bar.jpg, fixo), logo no topo, faixas de papel rasgado (vermelha com a data,
verde-limão com a chamada, amarela com o produto), painéis com borda neon verde-limão.
Post único = 1 lâmina, pela skill criativo-carrossel. Os blocos saem NA ORDEM do JSON. Campos:
- "data": faixa vermelha. Ex.: "Quarta-feira, [[25/11]]" ([[...]] sai amarelo). Use "É hoje, [[25/11]]" no dia.
- "chamada": faixa verde-limão. Ex.: "Transmissão ao vivo", "Encontro de Quinta", "Música ao vivo".
- "faixa": faixa amarela solta (aviso curto).
- "jogo": {"casa", "fora", "escudo_casa": "escudos/<time>.png", "escudo_fora": ..., "campeonato"} (estádio ao fundo).
- "horario": "20h" / "19h30" (sai "ÀS 20H" com ícone de calendário).
- "preco": {"produto", "valor": "R$ 9,99", "imagem": "fotos/..."} (faixa amarela + caixa vermelha + foto ao lado).
- "atracao": {"titulo": "Música ao vivo", "artistas": [{"nome", "foto": "fotos/..."}]} (até 3).
- "titulo" (nome grande do evento, ex.: RESENHA), "texto", "nota", "imagem".
Ordem padrão de jogo: data, chamada, jogo, horario, (texto), preco. Evento com música: data, chamada, atracao, preco.

## Imagens prontas (não gere de novo)
- fotos/chopp-amstel.png (copo de chopp Amstel, recortado do modelo do cliente) — para promoções de chopp.
- fotos/caipirinha-batata.jpg (dobradinha de caipirinha + porção de batata).
- fotos/faustho-feliz.jpg, fotos/lekinha-brito.jpg (músicos do Encontro de Quinta).
- escudos/<time>.png: corinthians, atletico-mg, palmeiras, estudiantes, vasco.
Time novo: baixe o escudo da Wikipédia em português (infobox do clube) com
`curl -fsSL -A "criativos-bot/1.0" -o escudos/<time>.png "https://pt.wikipedia.org/wiki/Special:FilePath/<arquivo>?width=500"`
e confira com a visão. Nunca gere escudo com IA. Sem escudo, o template mostra a sigla do time num círculo.
Artista sem foto no kit: peça a foto ao Kennidi; não gere rosto de pessoa real com IA.

## Regras
- Nunca invente horário, preço, atração ou jogo. Item "a confirmar" no cronograma não é produzido.
- Legenda: 3 a 6 linhas curtas com emoji no início das linhas principais, termina com "📍 A7 Bar e Petiscaria · Porto Nacional - TO".
- Hashtags: as 5 fixas #A7Bar #A7BarEPetiscaria #PortoNacional #PortoNacionalTO #Tocantins + 4 a 6 do evento
  (campeonato, times, atração, produto). Total 9 a 11.
""", encoding="utf-8")

# 7) cronograma da semana (nota do Kennidi "Semana A7 Bar", 24/11/2026)
pecas = {
 "2026-11-25-corinthians-x-atletico-mg": ("2026-11-25", "Brasileirão", "Corinthians x Atlético-MG 20h + Chopp Amstel 9,99"),
 "2026-11-26-encontro-de-quinta": ("2026-11-26", "Encontro de Quinta", "Faustho e Lekinha + dobradinha de caipirinha e porção de batata R$ 30"),
 "2026-11-28-palmeiras-x-estudiantes": ("2026-11-28", "Libertadores", "Palmeiras x Estudiantes 17h + Chopp Amstel 9,99 + DJ"),
 "2026-11-29-vasco-x-atletico-mg": ("2026-11-29", "Brasileirão", "Vasco x Atlético-MG 19h30 + Chopp Amstel 9,99"),
}
linhas = [f"| {d} | post único (1 lâmina) | {s} | {t} | pendente | |" for _, (d, s, t) in pecas.items()]
linhas.insert(2, "| 2026-11-27 | post único (1 lâmina) | Sexta | Rosi (a confirmar) | aguardando confirmação | |")
(C / "cronograma.md").write_text("""# Cronograma — Semana A7 Bar · 25 a 29 de novembro de 2026

Fonte: nota "Semana A7 Bar" enviada pelo Kennidi em 24/11/2026. Um post de feed por dia, 1080x1350, template post-a7.
As peças com JSON pronto estão em pedidos/<pasta>.json (use como está; legenda em pedidos/<pasta>.legenda.txt).
27/11 (Rosi) só entra na fila quando o Kennidi confirmar: aí mude o Status para "pendente" e monte o JSON
(data, chamada "Música ao vivo", atracao com a foto da Rosi enviada por ele).

| Data | Formato | Série | Tema | Status | Arquivo |
|------|---------|-------|------|--------|---------|
""" + "\n".join(linhas) + """

## Texto original da nota
- Quarta-feira 25/11 - Brasileiro série A Corinthians x Atlético-MG 20:00 Chopp Amstel 9,99
- Quinta-feira 26/11 - Encontro de Quinta com Fausto e Lekinha, Dobradinha de Caipirinha e Porção de Batata à R$ 30,00
- Sexta-feira 27/11 - Rosi a confirmar
- Sábado 28/11 - Jogo Libertadores Palmeiras x Estudiantes 17:00 Chopp Amstel 9,99, DJ Durante e Após o Jogo
- Domingo 29/11 - Brasileiro série A Vasco x Atlético-MG 19:30 Chopp Amstel 9,99
""", encoding="utf-8")

# 8) peças prontas + legendas
chopp = {"produto": "Chopp Amstel", "valor": "R$ 9,99", "imagem": "fotos/chopp-amstel.png"}
def jogo(c, f, ec, ef, camp):
    return {"casa": c, "fora": f, "escudo_casa": f"escudos/{ec}.png", "escudo_fora": f"escudos/{ef}.png", "campeonato": camp}
FIX = "#A7Bar #A7BarEPetiscaria #PortoNacional #PortoNacionalTO #Tocantins"
LOC = "📍 A7 Bar e Petiscaria · Porto Nacional - TO"
dados = {
 "2026-11-25-corinthians-x-atletico-mg": (
  {"data": "Quarta-feira, [[25/11]]", "chamada": "Transmissão ao vivo",
   "jogo": jogo("Corinthians", "Atlético-MG", "corinthians", "atletico-mg", "Brasileirão Série A"),
   "horario": "20h", "preco": chopp},
  f"⚽ Quarta tem Brasileirão no A7!\nCorinthians x Atlético-MG, às 20h, com transmissão ao vivo.\n"
  f"🍺 Chopp Amstel a R$ 9,99 pra acompanhar o jogo.\nChama a galera e vem pro A7!\n\n{LOC}\n\n"
  f"{FIX} #Brasileirão #Corinthians #AtléticoMG #FutebolNoBar #ChoppAmstel"),
 "2026-11-26-encontro-de-quinta": (
  {"data": "Quinta-feira, [[26/11]]", "chamada": "Encontro de Quinta",
   "atracao": {"titulo": "Música ao vivo", "artistas": [{"nome": "Faustho Feliz", "foto": "fotos/faustho-feliz.jpg"},
                                                       {"nome": "Lekinha Brito", "foto": "fotos/lekinha-brito.jpg"}]},
   "preco": {"produto": "Dobradinha de caipirinha + porção de batata", "valor": "R$ 30,00",
             "imagem": "fotos/caipirinha-batata.jpg"}},
  f"🎶 Quinta é dia de Encontro no A7!\nMúsica ao vivo com Faustho Feliz e Lekinha Brito.\n"
  f"🍹 Dobradinha de caipirinha + porção de batata por R$ 30,00.\nVem curtir com a gente!\n\n{LOC}\n\n"
  f"{FIX} #EncontroDeQuinta #MúsicaAoVivo #Caipirinha #Petiscaria #BarComMúsica"),
 "2026-11-28-palmeiras-x-estudiantes": (
  {"data": "Sábado, [[28/11]]", "chamada": "Transmissão ao vivo",
   "jogo": jogo("Palmeiras", "Estudiantes", "palmeiras", "estudiantes", "Libertadores"),
   "horario": "17h", "texto": "[[DJ]] durante e após o jogo", "preco": chopp},
  f"🏆 Sábado tem Libertadores no A7!\nPalmeiras x Estudiantes, às 17h, com transmissão ao vivo.\n"
  f"🎧 DJ durante e após o jogo.\n🍺 Chopp Amstel a R$ 9,99.\n\n{LOC}\n\n"
  f"{FIX} #Libertadores #Palmeiras #Estudiantes #FutebolNoBar #ChoppAmstel"),
 "2026-11-29-vasco-x-atletico-mg": (
  {"data": "Domingo, [[29/11]]", "chamada": "Transmissão ao vivo",
   "jogo": jogo("Vasco", "Atlético-MG", "vasco", "atletico-mg", "Brasileirão Série A"),
   "horario": "19h30", "preco": chopp},
  f"⚽ Domingo tem Brasileirão no A7!\nVasco x Atlético-MG, às 19h30, com transmissão ao vivo.\n"
  f"🍺 Chopp Amstel a R$ 9,99.\nFecha o fim de semana com a gente!\n\n{LOC}\n\n"
  f"{FIX} #Brasileirão #Vasco #AtléticoMG #FutebolNoBar #ChoppAmstel"),
}
for nome, (slide, legenda) in dados.items():
    (C / "pedidos" / f"{nome}.json").write_text(json.dumps({"slides": [slide]}, ensure_ascii=False, indent=1), encoding="utf-8")
    (C / "pedidos" / f"{nome}.legenda.txt").write_text(legenda + "\n", encoding="utf-8")

ap = pathlib.Path("/opt/data/criativos/APRENDIZADOS.md")
if ap.exists() and "post-a7" not in ap.read_text(encoding="utf-8"):
    with open(ap, "a", encoding="utf-8") as f:
        f.write("\n- 2026-11-24 · a7-bar: cliente novo com template dedicado `post-a7-1080x1350.html` (cartaz de bar; "
                "blocos data/chamada/jogo/horario/preco/atracao na ordem do JSON). Escudos: Wikipédia, nunca IA.\n")
faltam = [str(p) for p in [C / "fotos" / x for x in ("chopp-amstel.png", "caipirinha-batata.jpg", "faustho-feliz.jpg", "lekinha-brito.jpg")]
          + [C / "escudos" / f"{e}.png" for e in escudos] if not p.exists()]
print("modelos:", len(modelos), "| pedidos:", sorted(x.name for x in (C / "pedidos").glob("*.json")))
print("faltando:", faltam or "nada", "| falhas escudos:", falhas or "nenhuma")
