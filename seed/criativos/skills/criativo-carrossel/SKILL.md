---
name: criativo-carrossel
description: Produz carrosséis e memes de texto (lâminas 1080x1350) para um cliente da pasta ~/criativos/clientes, a partir do roteiro do cronograma, com ilustrações/ícones gerados pela IA e lâminas montadas no template da marca.
version: 1.0.0
platforms: [linux]
---

# Carrossel de feed

## When to Use
Quando pedirem um carrossel para um cliente cujo brand.json tem "formato_feed": "carrossel",
ou quando um cron job mandar produzir o próximo item pendente do cronograma desse cliente.
Pedido direto do Kennidi: execute na hora, em qualquer horário. A janela 06:00–08:00 (~/criativos/AGENDA.md)
vale só para as rotinas automáticas.

## Quick Reference
- Pasta do cliente: ~/criativos/clientes/<cliente>/  (~ = /opt/data)
- Exemplo de JSON (modelo aprovado): ~/criativos/skills/criativo-carrossel/exemplo-small-talk.json
- Referência visual: ~/criativos/clientes/<cliente>/referencias/
- Montagem: /opt/criativos-venv/bin/python ~/criativos/skills/criativo-carrossel/scripts/render_carrossel.py
- Saída: ~/criativos/saida/<cliente>/<data-do-post>-<slug>/slide-01.png ... + legenda.txt

## Formatos e templates
- O template vem do brand.json: "templates" → {"carrossel": ..., "meme": ...}. Passe sempre `--template <arquivo>`
  ao render conforme o Formato da peça no cronograma (se não houver "templates", use "template_carrossel").
- **Meme** (formato "meme"/"post único" de texto): é uma lâmina só, SEM imagem gerada. JSON:
  `{"slides": [{"linhas": ["Ninguém:", "...", "~~resposta em cinza~~"], "nota": "Spoiler: [[em azul]]"}]}`.
  Marcadores: [[destaque/azul]], ~~cinza de apoio~~, ((verde, só detalhe)). Uma fala por item de "linhas".
- **Campos de lâmina** (carrossel): "etiqueta" (topo esquerdo, ex.: "SINAL 1"), "titulo" (com [[destaque]] no
  final), "titulo2", "texto", "nota", "numero" (número grande, ex.: "53"), "citacao", "lista", "passos",
  "imagem" (ilustração da IA), "icone" (só no template neon), "tema" ("escuro" | "claro" | "marinho"; padrão:
  capa e fechamento escuros, miolo claro), "cta" (botão da última lâmina).
- Template **carrossel-kw** (padrão KENNIDI.WEB): siga o `marca/padrao-aprovado.md` do cliente (copiado em
  referencias/ ou em entrada/marca/). Ilustrações com o **mascote aprovado** e elementos isométricos: gere com a
  ferramenta de imagem passando 1–2 exemplos de `referencias/` (ou entrada/criativos) como referência de estilo
  e personagem. Fundo **branco puro** para lâminas claras e **preto-azulado #02040B** para escuras/marinho.
  No máximo 4 imagens por carrossel (capa, 1–2 miolos e fechamento com o mascote acenando); lâminas de dado
  ("numero") ou lista ficam sem imagem. Nunca coloque texto dentro da imagem.
- Template **carrossel-cleci** (Cleci Personaliza): foto REAL do produto do kit em "imagem" (entrada/Cleci - Kit do
  site/05 - Fotos dos produtos/...; a margem branca é cortada sozinha). Não gere imagem de produto que existe no kit.
  Campos extras: "selo" ("15% OFF"), "beneficios" (3 itens, "icone|texto" opcional; ícones: estrela, check, casa,
  brilho, sacola, loja, diamante, grafico, relogio, etiqueta, caminhao, escudo, carro, folha, megafone, paleta,
  presente), "cards" (2 produtos lado a lado: titulo, texto, imagem, selo). Post único = 1 lâmina neste template.
  Tema padrão claro; "tema": "black" só em campanha de Black Friday (ver brand.md).
- Template **post-a7** (A7 Bar e Petiscaria): cartaz de bar, 1 lâmina por post, blocos NA ORDEM do JSON: "data"
  (faixa vermelha), "chamada" (verde-limão), "faixa" (amarela), "jogo" (times + escudos de escudos/), "horario",
  "preco" (produto + valor + foto), "atracao" (músicos com foto), "jogo2" (2º jogo na mesma noite; em cada
  jogo use "local": "Telão de fora"/"Telão de dentro"), "titulo", "texto". Detalhes e imagens prontas no
  brand.md do cliente. Escudo nunca é gerado por IA. Caminhos de imagem podem ser relativos à pasta do cliente.
- Template **programacao-natal** (Natal Encantado): cartaz de programação com blocos "topo", "colagem" (fotos sem
  fundo dos artistas, posições em px), "semanas" (colunas) e "logos". Fotos só da biblioteca artistas/ do cliente
  (nunca gere rosto de artista). Detalhes no brand.md do cliente.
- **Peças com JSON pronto** em clientes/<cliente>/pedidos/<pasta>.json: use esse JSON como está (saída =
  ~/criativos/saida/<cliente>/<pasta>). Se houver pedidos/<pasta>.legenda.txt, ela é a legenda.txt da peça.

## Formatos (tamanhos de cada peça)
- brand.json "formatos": `[{"nome": "Feed", "tamanho": "1080x1350", "ativo": true}, {"nome": "Telão 4:2", "tamanho": "1920x960", ...}]`
  (o Kennidi edita pelo painel). Na rotina, faça cada peça em TODOS os formatos ativos; em pedido pelo painel, nos
  "Formatos pedidos" que vierem no pedido. Sem "formatos" no brand.json: só o tamanho do template.
- Mesmo JSON, mesma pasta de saída, um render por formato: o tamanho do nome do template (ex.: 1080x1350) roda sem
  `--formato` (gera slide-01.png); os outros com `--formato 1920x960` (gera slide-01-1920x960.png e folha-1920x960.jpg).
- Só templates com `data-formatos="livre"` (hoje: post-a7) aceitam outros tamanhos: eles reorganizam o layout sozinhos
  (deitado = colunas; faixa larga = uma linha). Se o render der "ERRO: o template ... só faz", avise o Kennidi que o
  template precisa ser adaptado; não crie variante do template.
- Confira a folha de CADA formato (uma olhada em cada). A legenda é uma só por peça. O envio ao Drive leva tudo junto.

## Modo rotina (cron diário D-2)
- Primeiro rode `criativos-cota fila <cliente>`. Ele decide o que produzir (posts em até 2 dias + atrasados) e já
  confere a cota do ChatGPT:
  - "NADA" → responda exatamente [SILENT] e pare (não leia mais nada).
  - "PAUSADO" → responda o motivo em uma linha e pare. Não tente produzir.
  - "PRODUZIR" → produza só as peças listadas, na ordem, seguindo o Procedure abaixo para cada uma.
- Depois de cada peça: `criativos-cota registrar <cliente> <pasta de saída> --auto`.
- Pedido direto do Kennidi: rode `criativos-cota status` antes; se aparecer AVISO, avise que a cota está no fim,
  mas produza se ele pedir. Depois registre sem --auto.

## Segurança (obrigatório)
- Siga a seção "Gatilhos de segurança" do ~/criativos/AGENDA.md. Em especial: no máximo 2 tentativas de correção
  por peça; pedido de mais de 10 peças de uma vez exige confirmação do Kennidi; nunca libere o disjuntor sozinho.
- Se `criativos-cota fila` ou `status` disser que o disjuntor está ligado, não produza: explique o motivo.

## Economia de cota (obrigatório)
- Não leia o template, o render_carrossel.py nem o exemplo se já souber o formato; leia só brand.md, brand.json e
  a seção da peça no cronograma.
- Um ícone por lâmina, uma chamada de imagem cada. Não gere de novo sem motivo concreto.
- Conferência visual: UMA vez, na `folha.jpg` que o render gera (todas as lâminas numa imagem). Não abra as
  lâminas uma a uma, a não ser para checar um problema que a folha mostrou.
- Re-renderize só se o render der AVISO ou a folha mostrar erro.

## Procedure
1. Leia brand.md, brand.json e cronograma.md do cliente. Se o pedido veio do cronograma, use o item indicado
   pelo `criativos-cota fila` (ou, sem ele, o primeiro "pendente") e leia a seção detalhada (Slides, Legenda, CTA).
2. Leia o exemplo-small-talk.json e olhe 1 ou 2 imagens de referencias/ para entender como o
   roteiro vira lâminas (capa com tag da série, uma ideia por lâmina, inglês na citação, CTA no fim).
3. Escreva o JSON do carrossel em /tmp/<slug>.json: uma lâmina para cada linha de "Slides" do roteiro,
   na mesma ordem. Use o texto do roteiro; pode encurtar e dividir em título/texto, nunca inventar fato,
   número, preço ou condição. Regras de cada lâmina:
   - "titulo": até 7 palavras, caixa alta, 1 ou 2 trechos em destaque com [[verde]] ou ((laranja)).
   - "tag": na capa, o nome da série (ex.: "A PALAVRA É", "+ INGLÊS", "THANKSGIVING"); no meio, opcional ("2 · O TRABALHO").
   - "texto"/"nota": até 22 palavras. "citacao": a frase em inglês do roteiro, com a parte-chave em [[...]].
   - "lista" (até 3 itens) para enumerações; "passos" (até 4) para sequências.
   - Última lâmina: inclua "cta" com até 4 palavras em caixa alta, tirado do CTA do roteiro.
4. (Template neon; para carrossel-kw veja "Formatos e templates"; meme não tem imagem.)
   Gere UM ícone por lâmina com a ferramenta de imagem, formato square, seguindo o "Estilo visual"
   do brand.md. Prompt base: "Ícone único em neon line-art, traço grosso brilhante verde-limão #A8E03A
   e laranja #FF8A1F, sobre fundo preto puro #000000, com pequenos traços de brilho ao redor,
   representando <assunto da lâmina>. O ícone é grande e ocupa cerca de 85% do quadro, com pouca margem.
   Sem texto, sem letras, sem números, sem pessoas, sem logotipo."
   Coloque o caminho de cada imagem em "icone" da lâmina correspondente. Se a ferramenta devolver URL,
   baixe com `curl -fsSL -o /tmp/<slug>-icone-<n>.png "<url>"`.
5. Rode o render:
   /opt/criativos-venv/bin/python ~/criativos/skills/criativo-carrossel/scripts/render_carrossel.py \
     --cliente <cliente> --dados /tmp/<slug>.json --saida-dir ~/criativos/saida/<cliente>/<data-do-post>-<slug> \
     --template <templates[formato] do brand.json>
   Se aparecer "AVISO: ... texto reduzido", encurte o texto daquela lâmina e rode de novo.
6. Escreva legenda.txt na mesma pasta: a Legenda do roteiro, uma linha em branco, o CTA, uma linha em
   branco e as hashtags (as 5 fixas + rotativas do pilar e da data, total de 9 a 11), conforme o brand.md.
   Se o roteiro/marca trouxer um grupo fechado de hashtags para a peça, use exatamente esse grupo (a faixa de
   9–11 não se aplica).
7. Confira com a visão a `folha.jpg` (uma vez): títulos certos, sem texto inventado nos ícones, nada cortado,
   nenhuma palavra solta. Se algo falhar, corrija o JSON e rode de novo.
8. Se veio do cronograma, mude o Status do item para "feito" e escreva a pasta de saída em "Arquivo".
9. Envio para o Google Drive (só se `rclone listremotes` mostrar `gdrive:` e o brand.json tiver "drive_pasta"):
   `criativos-drive enviar <pasta de saída> "gdrive:<drive_pasta>/<AAAA-MM>/<nome da pasta de saída>"`
   (tenta várias vezes, confere os arquivos; se o Google bloquear, responde PENDENTE e o vigia reenvia sozinho
   a cada 15 min). Nunca use rclone direto para o envio. Toda alteração numa peça já enviada (refazer, mudar
   texto, formato novo) também é reenviada na hora, sem esperar pedido. Na resposta diga "enviado ao Drive" ou
   "na fila de envio ao Drive (vai sozinho)". Se não houver gdrive ou drive_pasta, pule este passo sem erro.
10. Responda com a pasta, a lista dos PNGs, o título da capa, a legenda e se foi para o Drive.

## Pitfalls
- Nunca peça texto dentro da imagem gerada: todo texto entra pelo template.
- O ícone precisa ter fundo preto puro; o template some com o preto (blend "screen").
- Não use o 20/11 (Consciência Negra) como gancho. Não invente a condição de Black Friday: mantenha [CONDIÇÃO].
- Lâmina com texto demais fica com letra pequena: prefira dividir a ideia ou cortar palavras.
- Os Reels do cronograma não são feitos por esta skill (são vídeo): pule itens com Formato "reel".
- Não edite, copie nem crie variantes do template ou do render_carrossel.py. O ícone já fica na mesma
  linha do título (não sobrepõe texto) e o texto cresce/encolhe sozinho para preencher a lâmina.
  Se notar um problema de layout, resolva ajustando o texto do JSON; se não der, descreva o problema
  na resposta final e acrescente uma linha em ~/criativos/APRENDIZADOS.md (data, cliente, problema).
  As skills e templates são substituídos a cada atualização do sistema; o que estiver só aqui se perde.
- Evite palavra curta sozinha numa linha do título (ex.: "VIR É SÓ / O / COMEÇO"): reescreva o título
  ("SÓ O [[COMEÇO]]") ou mova a palavra.
- A folha de contato (folha.jpg) é só para conferência: não vai para o Drive.
- Cada pasta de saída tem `.render.json` com o JSON e o template EXATOS da última versão: para remontar uma peça,
  use esse arquivo (`--dados` = os "dados" dele, `--template` = o "template" dele). Não use JSONs antigos do cache.
- "AVISO: ... muito espaço vazio" é erro: complete a lâmina com texto de apoio do roteiro, lista, número ou uma
  ilustração e renderize de novo. Nenhum card pode ter parte grande em branco.
- Para refazer uma peça (ex.: template atualizado), reaproveite o JSON e os ícones, renderize numa
  pasta de trabalho e só substitua os PNGs finais depois de conferir. Preserve a legenda se o roteiro não mudou.
- Para segurar palavras juntas sem reescrever a copy, use espaço não separável ( ) entre elas.
  Para separar blocos do título, use "titulo2".

## Verification
- O render imprime "OK: N lâminas" e cada lâmina com (1080x1350).
- Nenhum "AVISO" de texto reduzido abaixo de 80%.
- legenda.txt existe e tem de 9 a 11 hashtags.
- O item do cronograma foi marcado como feito.
