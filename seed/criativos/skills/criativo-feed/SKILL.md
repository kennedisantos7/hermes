---
name: criativo-feed
description: Produz um criativo de feed (1080x1350) para um cliente da pasta ~/criativos/clientes, com copy, imagem de fundo gerada e arte final montada no template da marca.
version: 1.0.0
platforms: [linux]
---

# Criativo de feed

## When to Use
Quando pedirem um criativo, post ou peça de feed para um cliente,
ou quando um cron job mandar produzir o próximo item do cronograma.
Pedido direto do Kennidi: execute na hora, em qualquer horário. A janela 06:00–08:00 (~/criativos/AGENDA.md)
vale só para as rotinas automáticas.

## Quick Reference
- Pasta do cliente: ~/criativos/clientes/<cliente>/   (~ = /opt/data)
- Montagem: /opt/criativos-venv/bin/python ~/criativos/skills/criativo-feed/scripts/render.py
- Saída: ~/criativos/saida/<cliente>/<AAAA-MM-DD>-<slug>.png

## Modo rotina (cron diário D-2) e cota
- Rotina: rode `criativos-cota fila <cliente>` primeiro. "NADA" → responda exatamente [SILENT]; "PAUSADO" →
  responda o motivo e pare; "PRODUZIR" → produza só as peças listadas. Após cada peça:
  `criativos-cota registrar <cliente> <png> --auto`.
- Pedido direto do Kennidi: `criativos-cota status` antes; se houver AVISO, avise e produza se ele pedir.
- Economia: uma imagem de fundo por peça; confira o PNG com a visão uma vez; não releia scripts/templates.
- Segurança: siga "Gatilhos de segurança" do ~/criativos/AGENDA.md (máx. 2 correções por peça; mais de 10 peças
  de uma vez exige confirmação; nunca libere o disjuntor sozinho).

## Procedure
1. Leia brand.md e brand.json do cliente. Se o pedido veio do cronograma,
   leia cronograma.md e pegue o primeiro item com status "pendente".
2. Escreva a copy em português do Brasil, no tom do brand.md:
   headline (máx. 8 palavras), sub (máx. 18 palavras), cta (máx. 3 palavras)
   e a legenda do post. Salve headline/sub/cta em /tmp/<slug>.json.
3. Gere UMA imagem de fundo em formato portrait seguindo o "Estilo visual"
   do brand.md. O prompt deve dizer: sem texto, sem letras, sem logotipos,
   espaço livre na metade de baixo. Se a ferramenta devolver uma URL em vez
   de um arquivo, baixe com `curl -fsSL -o /tmp/<slug>-fundo.png "<url>"`.
4. Rode o render.py:
   /opt/criativos-venv/bin/python ~/criativos/skills/criativo-feed/scripts/render.py \
     --cliente <cliente> --dados /tmp/<slug>.json --fundo <arquivo do fundo> \
     --saida ~/criativos/saida/<cliente>/<AAAA-MM-DD>-<slug>.png
5. Salve a legenda num .txt ao lado do PNG, com o mesmo nome.
6. Se veio do cronograma, mude o status do item para "feito" e anote o arquivo.
7. Envio para o Google Drive (só se `rclone listremotes` mostrar `gdrive:` e o brand.json tiver "drive_pasta"):
   `criativos-drive enviar <pasta da peça> "gdrive:<drive_pasta>/<AAAA-MM>/<nome da pasta>"` (se o Google
   bloquear, a peça entra na fila e o vigia reenvia sozinho). Nunca use rclone direto. Se não houver, pule.
8. Responda com o caminho do PNG, a headline, a legenda e se foi para o Drive.

## Pitfalls
- Nunca peça texto dentro da imagem gerada: o texto entra só pelo template.
- O tamanho da imagem gerada pode vir diferente do pedido; o template corta e
  encaixa, não tente redimensionar.
- Headline longa estoura a arte: respeite os limites de palavras.
- Nunca invente preço, promoção ou dado que não esteja no brand.md ou no pedido.
- Se o render.py falhar com erro de fonte, confira se a fonte do brand.json
  existe no Google Fonts com peso 800 (título) e 400/600 (texto).

## Verification
- O render.py imprime "(1080x1350)" no fim; se imprimir ERRO, refaça.
- A headline no PNG é exatamente a do JSON.
- O item do cronograma foi marcado como feito.
