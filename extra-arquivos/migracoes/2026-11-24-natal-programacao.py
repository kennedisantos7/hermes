#!/usr/bin/env python3
"""Migração única (24/11/2026): Natal Encantado ganha o template programacao-natal-1080x1350.html (cartaz da
programação no modelo do Porto Folia enviado pelo Kennidi) e a peça "programação" pronta em pedidos/.
Rodar como hermes:  cd /opt/data && python3 criativos/migracoes/2026-11-24-natal-programacao.py"""
import json, pathlib
from PIL import Image

C = pathlib.Path("/opt/data/criativos/clientes/natal-encantado")
A = C / "artistas"
PAR = C / "kit" / "03-Logomarcas-Parceiros"
(C / "colagem").mkdir(exist_ok=True); (C / "parceiros").mkdir(exist_ok=True); (C / "pedidos").mkdir(exist_ok=True)


def recorte(orig, dst, topo=0.0, lado=900):
    im = Image.open(orig).convert("RGBA"); im = im.crop(im.getchannel("A").getbbox())
    if topo:
        im = im.crop((0, int(im.height * topo), im.width, im.height)); im = im.crop(im.getchannel("A").getbbox())
    im.thumbnail((lado, lado), Image.LANCZOS); im.save(dst)


# colagem: fotos sem fundo reduzidas (Seven Quarteto sem o letreiro 7Q do topo)
for slug, nome, topo in [("juarez", "Juarez", 0), ("mestre-nona", "Mestre Nona", 0), ("doce-balanco", "Doce Balanço", 0),
                         ("pastor-paulo-henrique", "Pastor Paulo Henrique", 0), ("seven-quarteto", "Seven Quarteto", .34),
                         ("circo-kikintura", "Circo Kikintura", 0), ("coral-mulheres", "Coral CIADSETA - Mulheres", 0),
                         ("pagode-vip", "Pagode VIP", 0)]:
    recorte(A / nome / f"{nome} - foto sem fundo.png", C / "colagem" / f"{slug}.png", topo)
for f in ("Secretaria-Cultura-Turismo_texto", "Prefeitura-Porto-Nacional", "Turismo-Porto-Nacional", "SEBRAE_branco",
          "Cidade-Empreendedora_branco"):
    recorte(PAR / f"{f}.png", C / "parceiros" / f"{f}.png", lado=700)

b = json.loads((C / "brand.json").read_text(encoding="utf-8"))
b["templates"] = {"programacao": "programacao-natal-1080x1350.html", "card": "programacao-natal-1080x1350.html",
                  "carrossel": "programacao-natal-1080x1350.html"}
b["template_carrossel"] = "programacao-natal-1080x1350.html"
# logo do topo do cartaz: versão sem guirlanda (pedido do Kennidi)
lg = Image.open(C / "kit" / "01-Logomarca-Natal-Encantado" / "Natal-Encantado_sem-guirlanda_fundo-escuro.png").convert("RGBA")
lg = lg.crop(lg.getchannel("A").getbbox()); lg.thumbnail((700, 900), Image.LANCZOS); lg.save(C / "logo-sem-guirlanda.png")
b["imagens"] = {**(b.get("imagens") or {}), "logo_topo": "logo-sem-guirlanda.png"}
(C / "brand.json").write_text(json.dumps(b, ensure_ascii=False, indent=2), encoding="utf-8")

md = (C / "brand.md").read_text(encoding="utf-8")
md = md.replace("Template ainda não criado: será feito no primeiro pedido de card, seguindo este kit.\n", "")
if "## Template programação" not in md:
    md += """
## Template programação (criado pelo Claude Code em 24/11/2026)
`programacao-natal-1080x1350.html`: cartaz no modelo do Porto Folia 2026 (enviado pelo Kennidi no chat
com o Claude Code): logo no topo, datas à esquerda e "Agenda cultural" à direita, colagem de artistas sem fundo, uma coluna
dourada por semana com as atrações e faixa vinho com as logos (Realização / Parceria). Blocos (ordem do JSON):
"topo" {"esq": {"grande", "linhas"}, "dir": {...}}, "colagem" [{"foto", "x", "b", "h", "z"}] (do fundo para a frente;
fotos reduzidas em colagem/), "semanas" [{"titulo", "data", "itens"}], "logos" {"Realização": [...], "Parceria": [...]}.
Peça pronta: pedidos/2026-11-24-programacao-natal-encantado.json (+ .legenda.txt). Para um card de uma semana só,
reaproveite o JSON com 1 item em "semanas" e só os artistas daquela semana na colagem.
Programação (CSV do Kennidi, 24/11): 1ª sem. 05 e 06/12 · 2ª 11 a 13/12 · 3ª 18 a 20/12 · 4ª 26 a 31/12.
"""
(C / "brand.md").write_text(md, encoding="utf-8")

# colagem em 2 fileiras que ocupam a largura toda (ajuste aprovado pelo Kennidi: frente menor, sem vazios)
col = [("coral-mulheres", 208, 250, 255, 1), ("tom-e-louvor", 530, 245, 225, 1), ("pagode-vip", 844, 290, 190, 1),
       ("seven-quarteto", 300, 120, 235, 3), ("papai-noel", 905, 95, 290, 3), ("pastor-paulo-henrique", 146, 0, 315, 5),
       ("circo-kikintura", 879, 0, 290, 5), ("doce-balanco", 341, 0, 315, 6), ("mestre-nona", 731, 0, 315, 6),
       ("juarez", 540, 0, 315, 8)]   # 3 camadas (25/11: + Tom & Louvor e Papai Noel); Juarez no centro
semanas = [
 {"titulo": "1ª Semana", "data": "05 e 06/12", "itens": ["Banda Municipal", "Momento Institucional – Acender das Luzes de Natal",
                                                        "Turma do Batatinha", "Turma do Mickey"]},
 {"titulo": "2ª Semana", "data": "11 a 13/12", "itens": ["APAE", "Coral da CIADESETA",
   "IASD – Porto (Pastor Paulo Henrique, Grupo Tom e Louvor e Quarteto Seven)", "Saulo e Raquel"]},
 {"titulo": "3ª Semana", "data": "18 a 20/12", "itens": ["Banda Municipal", "Coral Ass. Social", "Fanfarra da Juventude",
                                                        "Doce Balanço", "Circo Kikintura"], "logos": ["colagem/logo-fanfarra.png"]},
 {"titulo": "4ª Semana", "data": "26 a 31/12", "itens": ["Juarez Falcão", "Mestre Nona", "Pagode VIP Moral", "Pingo de Ouro"], "logos": ["colagem/logo-pingo-de-ouro.png"]},
]
slide = {
 "topo": {"esq": {"grande": "05 a 31", "linhas": ["de dezembro", "Porto Nacional - TO"]},
          "dir": {"grande": "Agenda", "linhas": ["cultural", "Natal e Virada"]}},
 "colagem": [{"foto": f"colagem/{n}.png", "x": x, "b": bb, "h": h, "z": z} for n, x, bb, h, z in col],
 "semanas": semanas,
 "logos": {"Realização": ["parceiros/Secretaria-Cultura-Turismo_texto.png", "parceiros/Prefeitura-Porto-Nacional.png",
                          "parceiros/Turismo-Porto-Nacional.png"],
           "Parceria": ["parceiros/SEBRAE_branco.png", "parceiros/Cidade-Empreendedora_branco.png"]},
}
nome = "2026-11-24-programacao-natal-encantado"
(C / "pedidos" / f"{nome}.json").write_text(json.dumps({"slides": [slide]}, ensure_ascii=False, indent=1), encoding="utf-8")
leg = ("✨ Chegou a programação do Natal Encantado 2026!\n\n"
       "De 05 a 31 de dezembro, Porto Nacional se enche de luz, música e encanto. Confira as atrações de cada semana:\n\n"
       + "\n".join(f"🎄 {s['titulo']} ({s['data']}): " + ", ".join(s["itens"]) for s in semanas)
       + "\n\nTraga a sua família e venha viver o Natal na nossa cidade!\n\n📍 Porto Nacional - TO\n\n"
       "#NatalEncantado #NatalEncantado2026 #PortoNacional #PortoNacionalTO #Tocantins #Natal2026 "
       "#FestaDaVirada #AgendaCultural #NatalEmFamília\n")
(C / "pedidos" / f"{nome}.legenda.txt").write_text(leg, encoding="utf-8")
cr = (C / "cronograma.md").read_text(encoding="utf-8")
if nome not in cr:
    cr = cr.replace("Nenhum item pendente.", "Peças sob pedido abaixo.")
    cr = cr.rstrip() + f"\n| 2026-11-24 | card (1 lâmina) | Programação | Programação completa (4 semanas) | pendente | |\n"
    (C / "cronograma.md").write_text(cr, encoding="utf-8")
print("ok", sorted(p.name for p in (C / "colagem").iterdir()))
