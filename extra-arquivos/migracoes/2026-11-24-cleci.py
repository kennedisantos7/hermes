#!/usr/bin/env python3
"""Migração única (24/11/2026): Cleci passa a usar o template dedicado carrossel-cleci e recebe as lâminas
da campanha Black Cleci (24–27/11) prontas em pedidos/. Rodar como hermes:
  cd /opt/data && python3 criativos/migracoes/2026-11-24-cleci.py"""
import json, pathlib, re, shutil

C = pathlib.Path("/opt/data/criativos/clientes/cleci")
KIT = C / "entrada" / "Cleci - Kit do site"
F = KIT / "05 - Fotos dos produtos"
p = lambda *a: str(F.joinpath(*a))

# 1) ícone (monograma CP em marca-d'água)
ic = KIT / "01 - Logomarca" / "cleci - icone - colorido (transparente).png"
if ic.exists():
    shutil.copyfile(ic, C / "icone.png")

# 2) brand.json
b = json.loads((C / "brand.json").read_text(encoding="utf-8"))
b["icone"] = "icone.png"
b["template_carrossel"] = "carrossel-cleci-1080x1350.html"
b["templates"] = {"carrossel": "carrossel-cleci-1080x1350.html", "feed": "carrossel-cleci-1080x1350.html"}
b["campanha_black"] = {"de": "2026-11-24", "ate": "2026-11-27", "tema": "black"}
(C / "brand.json").write_text(json.dumps(b, ensure_ascii=False, indent=2), encoding="utf-8")

# 3) brand.md: troca o parágrafo dos templates provisórios
md = (C / "brand.md").read_text(encoding="utf-8")
novo = """## Template (definitivo, criado pelo Claude Code em 24/11/2026)
`carrossel-cleci-1080x1350.html`, feito a partir dos 4 modelos do Drive: fundo claro com curvas azul/vermelho nos cantos,
monograma CP em marca-d'água, logo centralizada no topo, título Outfit com destaque azul ([[...]]) e filete vermelho,
foto REAL do produto do kit (a margem branca é cortada sozinha), benefícios com ícone e barra azul do WhatsApp com "02".
Post único (formato feed) = o mesmo template com 1 lâmina, pela skill criativo-carrossel. Não usar post-1080x1350.
Campos: tag, titulo, selo ("15% OFF"), texto, nota, imagem (foto do kit), beneficios (3 itens, "icone|texto" opcional),
cards (2 produtos lado a lado: titulo, texto, imagem, selo), lista (pílulas), numero, cta (última lâmina, botão verde).
Campanha Black Cleci (24–27/11/2026): TODAS as lâminas com "tema": "black" (fundo preto, faixa BLACK FRIDAY,
selo de oferta) e "tag": "Black Cleci". Fora da campanha: tema claro (padrão), sem "tema".
Wind banner: a foto do kit mostra marcas de terceiros (Subway, Amazon, Coca-Cola): nunca usar; usar
referencias/wind-banner-ia.png (gerada sem marcas)."""
if "## Template (definitivo" not in md:
    md2 = re.sub(r"Templates provisórios:.*?(?=\n## |\Z)", novo + "\n\n", md, flags=re.S)
    if md2 == md:
        md2 = md.rstrip() + "\n\n" + novo + "\n"
    (C / "brand.md").write_text(md2, encoding="utf-8")

# 4) cronograma: posts únicos de 27/11 viram carrossel de 1 lâmina no template da Cleci
cr = (C / "cronograma.md").read_text(encoding="utf-8")
cr = re.sub(r"\| 2026-11-27 \| feed \|", "| 2026-11-27 | post único (1 lâmina) |", cr)
(C / "cronograma.md").write_text(cr, encoding="utf-8")

# 5) lâminas prontas da campanha
WIND = str(C / "referencias" / "wind-banner-ia.png")
T = "Black Cleci"
pecas = {
 "2026-11-24-lancamento-black-cleci": [
  {"tag": T, "titulo": "Chegou a [[Black Cleci]]", "selo": "ATÉ 15% OFF",
   "texto": "Personalizar a sua marca ficou mais barato. De hoje até sexta, 27/11.",
   "imagem": p("Tapetes", "GOLD - PERSONALIZADO C- JATO DE TINTA", "01 - principal.png")},
  {"tag": T, "titulo": "Tapetes [[personalizados]]", "selo": "15% OFF",
   "imagem": p("Tapetes", "GOLD - PERSONALIZADO C- JATO DE TINTA", "01 - principal.png"),
   "beneficios": ["Sua logo nas cores da marca", "Vários modelos e tamanhos", "Também para veículos"]},
  {"tag": T, "titulo": "Sacolas [[de plástico]]", "selo": "10% OFF",
   "imagem": p("Sacolas", "ALÇA BOCA DE PALHAÇO - SACOLAS ALÇA BOCA DE PALHAÇO", "capa do produto.png"),
   "beneficios": ["loja|Sua marca pela rua", "Vários modelos e tamanhos", "Estoque do fim de ano"]},
  {"tag": T, "titulo": "Sacolas [[de papel]]", "selo": "10% OFF",
   "imagem": p("Sacolas", "PAPEL - SACOLAS DE PAPEL", "capa do produto.png")},
  {"tag": T, "titulo": "[[Wind]] banner", "selo": "10% OFF",
   "texto": "Pra sua marca chamar atenção na calçada.", "imagem": WIND},
  {"tag": T, "titulo": "Grama [[sintética]]", "selo": "10% OFF",
   "texto": "Pra ter área verde sem manutenção.",
   "imagem": p("Playground", "GRAMA SINTÉTICA - GRAMA SINTÉTICA", "01 - principal.jpg")},
  {"titulo": "O desconto já vem [[no orçamento]]",
   "lista": ["Chame no WhatsApp", "Conte o que você precisa", "Receba o orçamento com desconto"],
   "texto": "Válido até sexta, 27/11.", "cta": "CHAMAR NO WHATSAPP"},
 ],
 "2026-11-25-tapetes-15-off": [
  {"tag": T, "titulo": "Tapetes [[personalizados]]", "selo": "15% OFF",
   "texto": "O maior desconto da Black Cleci.",
   "imagem": p("Tapetes", "GOLD - PERSONALIZADO C- JATO DE TINTA", "01 - principal.png")},
  {"tag": T, "titulo": "Sua logo [[no tapete]]",
   "cards": [{"titulo": "Na [[entrada]]", "imagem": p("Tapetes", "NAYCLECI - PERSONALIZADO C- JATO DE TINTA", "01 - principal.png")},
             {"titulo": "No [[veículo]]", "imagem": p("Tapetes", "VEÍCULOS - GOLD", "01 - principal.png")}],
   "beneficios": ["paleta|Sua logo nas cores da marca", "Vários modelos e tamanhos", "relogio|Orçamento rápido"]},
  {"titulo": "Mande a sua logo [[no WhatsApp]]",
   "lista": ["Chame pelo link da bio", "Mande a sua logo", "Receba o orçamento com 15% OFF"],
   "texto": "Válido até sexta, 27/11.", "cta": "CHAMAR NO WHATSAPP"},
 ],
 "2026-11-26-sacolas-10-off": [
  {"tag": T, "titulo": "Sacolas [[personalizadas]]", "selo": "10% OFF",
   "texto": "Cliente que sai com a sacola da sua marca leva a sua propaganda pela rua.",
   "imagem": p("Sacolas", "ALÇA BOCA DE PALHAÇO - SACOLAS ALÇA BOCA DE PALHAÇO", "capa da linha - COLORIDA.png")},
  {"tag": T, "titulo": "Sacolas [[de plástico]]", "selo": "10% OFF",
   "imagem": p("Sacolas", "ALÇA CAMISETA - SACOLAS ALÇA CAMISETA", "capa do produto.png"),
   "beneficios": ["Vários modelos e tamanhos", "loja|Sua marca pela rua", "Estoque do fim de ano"]},
  {"tag": T, "titulo": "Sacolas [[de papel]]", "selo": "10% OFF",
   "imagem": p("Sacolas", "PAPEL - SACOLAS DE PAPEL", "capa do produto.png"),
   "beneficios": ["Vários modelos e tamanhos", "loja|Sua marca pela rua", "Estoque do fim de ano"]},
  {"titulo": "Amanhã é o [[último dia]]", "texto": "Peça o seu orçamento no WhatsApp pelo link da bio.",
   "lista": ["Sacolas de plástico: 10% OFF", "Sacolas de papel: 10% OFF"], "cta": "PEDIR ORÇAMENTO"},
 ],
 "2026-11-27-e-hoje-black-friday": [
  {"tag": "Black Friday", "titulo": "É [[hoje!]]", "selo": "ATÉ 15% OFF",
   "lista": ["15% OFF em tapetes personalizados", "10% OFF em sacolas de plástico e de papel",
             "10% OFF em wind banner e grama sintética"],
   "texto": "Último dia da Black Cleci.", "cta": "CHAMAR NO WHATSAPP"},
 ],
 "2026-11-27-ultimas-horas": [
  {"tag": "Black Friday", "titulo": "Últimas [[horas]]", "selo": "ATÉ 15% OFF",
   "texto": "A Black Cleci acaba hoje. Ainda dá tempo de personalizar a sua marca com desconto.",
   "nota": "WhatsApp (63) 99234-9085 ou link da bio", "cta": "CHAMAR AGORA"},
 ],
}
d = C / "pedidos"
d.mkdir(exist_ok=True)
faltam = []
for nome, slides in pecas.items():
    for s in slides:
        s["tema"] = "black"
        for img in [s.get("imagem")] + [c.get("imagem") for c in s.get("cards", [])]:
            if img and img != WIND and not pathlib.Path(img).exists():
                faltam.append(img)
    (d / f"{nome}.json").write_text(json.dumps({"slides": slides}, ensure_ascii=False, indent=1), encoding="utf-8")

ap = pathlib.Path("/opt/data/criativos/APRENDIZADOS.md")
if ap.exists() and "carrossel-cleci" not in ap.read_text(encoding="utf-8"):
    with open(ap, "a", encoding="utf-8") as f:
        f.write("\n- 2026-11-24 · cleci: template dedicado `carrossel-cleci-1080x1350.html` criado pelo Claude Code (resolve o pedido de template próprio). Campanha Black: tema \"black\".\n")
print("pedidos:", sorted(x.name for x in d.glob("*.json")))
print("fotos faltando:", faltam or "nenhuma")
print("brand.json templates:", b["templates"])
