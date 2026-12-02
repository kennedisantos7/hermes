---
name: cliente-novo
description: Cadastra um cliente novo (ou atualiza o cronograma de um existente) a partir da pasta "Hermes - Entrada" do cliente no Google Drive, criando brand.json, brand.md e cronograma.md no padrão do sistema de criativos.
version: 1.0.0
platforms: [linux]
---

# Cadastrar ou atualizar cliente

## When to Use
- "Cadastre o cliente <Nome>" / "novo cliente <Nome>".
- "Atualize o cronograma do <cliente>" (mês novo colocado na pasta de entrada).

## Regra de aprovação (definida pelo Kennidi em 21/11/2026)
Cronograma, calendário ou copy enviados pelo Kennidi **já estão aprovados**. Não peça revisão nem confirmação:
cadastre, coloque as peças como "pendente" e **crie a rotina diária na hora**. Pontos sem informação viram
"(a confirmar)" no brand.md e são listados na resposta, mas **não bloqueiam** nada.

## Pedido pelo formulário "Nova empresa" do painel
Pode vir do Kennidi ou de alguém da equipe (o pedido diz quem). Vale igual a um pedido do Kennidi.
- O material pode estar no Drive (pasta informada; a entrada pode se chamar "Hermes - Entrada", "Hermes - entrada"
  ou "Hermes - entrega", e os modelos às vezes estão em "Criativos/" no nível de cima) e/ou nos arquivos anexados
  no painel (caminhos em ~/criativos/painel/anexos/): copie os anexos para ~/criativos/clientes/<slug>/entrada/painel/.
- Se vier "Formatos", grave exatamente essa lista em brand.json "formatos".
- Segmento, cidade, Instagram e WhatsApp informados no formulário entram no brand.json/brand.md.
- Sem cronograma/calendário: cadastre a empresa sem rotina (peças sob pedido) e diga isso na resposta.
- Faltou material para entender o visual (sem logo e sem modelos)? Cadastre o que der, marque "(a confirmar)" e
  diga na resposta o que falta enviar (pela pasta do Drive ou anexando no painel).

## Quick Reference
- Padrão do Drive: "gdrive:Clientes e Projetos/<Nome>/Hermes - Entrada", sempre com 3 pastas:
  - `criativos/` → exemplos aprovados: o MODELO VISUAL que as peças devem seguir (composição, cores, mascote, tipografia)
  - `marca/` → logos, manual/padrão da marca, guias (ex.: padrao-aprovado.md)
  - `cronograma/` → calendário do período com os roteiros/copies (HTML, MD, TXT ou PDF)
- Saída no Drive: "Clientes e Projetos/<Nome>/Criativos/<AAAA-MM>/<peça>"
- Pasta local: ~/criativos/clientes/<slug>/  (slug = nome em minúsculas, sem acento, com hífen)
- Modelos de referência: ~/criativos/clientes/bruno-violini/ (carrossel) e ~/criativos/clientes/cliente-exemplo/ (post único)
- Templates disponíveis: ls ~/criativos/templates/

## Procedure — cliente novo
1. Defina o slug. Se ~/criativos/clientes/<slug>/ já existir, pare e pergunte ao Kennidi.
2. Copie a entrada: `rclone copy "gdrive:Clientes e Projetos/<Nome>/Hermes - Entrada" ~/criativos/clientes/<slug>/entrada/`
   e liste o que chegou. Se a pasta não existir ou estiver vazia, peça ao Kennidi para criá-la/preenchê-la.
3. Leia tudo: cronograma (HTML/MD/TXT; se vier em formato que você não consegue ler, peça em .md, .txt ou HTML),
   manual da marca, briefing. Olhe os modelos com a visão para entender o formato (post único ou carrossel),
   cores, fontes aparentes, tom e estrutura.
4. Crie, seguindo os modelos de referência (mesmos campos e seções):
   - brand.json: nome, logo, cores (hex), fontes do Google Fonts, "formato_feed" ("feed" ou "carrossel"),
     template ("template_carrossel" ou template de post), "drive_pasta" = "Clientes e Projetos/<Nome>/Criativos",
     "drive_entrada" = "Clientes e Projetos/<Nome>/Hermes - Entrada".
   - brand.md: Negócio, Público, Tom de voz, Formato do feed, Estilo visual das imagens, Hashtags, Nunca fazer.
     Use só o que está no material; o que faltar, marque como "(a confirmar com o Kennidi)".
   - cronograma.md: tabela (Data | Formato | Série | Tema | Status | Arquivo) com Status "pendente" e uma seção
     detalhada por peça (roteiro/slides, legenda, CTA). Reels/vídeos ficam de fora (anote isso no topo).
   - Copie o logo para a pasta do cliente com nome simples (logo.png / logo.svg) e modelos para referencias/.
5. Template: escolha o template existente mais próximo dos exemplos de `criativos/` e coloque em brand.json
   "templates": {"carrossel": "...", "meme": "...", "feed": "..."} (só os formatos do cronograma).
   Disponíveis: carrossel-neon (escuro neon), carrossel-kw (capa/fechamento escuros, miolo branco, mascote),
   meme-papel (meme só de texto, fundo papel), post (foto de fundo). NÃO crie nem edite templates e NÃO bloqueie
   a produção por falta de template exato: use o mais próximo com as cores/fontes do cliente e acrescente uma
   linha em ~/criativos/APRENDIZADOS.md ("template dedicado para <cliente>/<formato>") para o Claude Code fazer.
   Copie 2–4 exemplos de `criativos/` para referencias/ (são usados como referência de estilo/mascote nas imagens).
6. Teste: produza o primeiro item pendente com a skill do formato (criativo-carrossel ou criativo-feed),
   incluindo o envio ao Drive.
7. Crie a rotina AGORA (sem pedir confirmação), seguindo ~/criativos/AGENDA.md: uma rotina DIÁRIA por cliente
   (regra D-2 via `criativos-cota fila`), na janela 06:00–08:00, no primeiro horário com vaga em
   ~/criativos/VAGAS.md (de 10 em 10 min, até 2 clientes por horário), com --grace-minutes até 08:00 e
   --skill criativo-carrossel (faz carrossel e meme) e/ou --skill criativo-feed. Use o "Modelo de rotina" do
   AGENDA.md e atualize ~/criativos/VAGAS.md.
8. Responda com: arquivos criados, rotina criada (horário), pontos "(a confirmar)" e o resultado do teste.

## Procedure — atualizar cronograma
1. `rclone copy` da pasta de entrada para ~/criativos/clientes/<slug>/entrada/ (sobrescreve a cópia local da entrada).
2. Leia o cronograma novo e ACRESCENTE as peças novas ao cronograma.md (não apague linhas "feito";
   não duplique datas que já existem).
3. Responda com as peças acrescentadas e a próxima a ser produzida.

## Pitfalls
- Nunca invente cor, fonte, preço, oferta ou dado de contato: marque "(a confirmar)".
- Uma rotina por cliente (nunca duplicar). Dentro de uma execução de cron não é possível criar jobs.
- Não coloque arquivos grandes fora de ~/criativos/clientes/<slug>/.
- Se o logo for escuro e o template for de fundo escuro (ou o contrário), avise: é preciso uma versão do logo
  para aquele fundo (peça ao Kennidi na pasta de entrada).

## Verification
- brand.json válido (abra com python -m json.tool) e com drive_pasta.
- cronograma.md tem a tabela com pelo menos um item pendente.
- O teste gerou as imagens e elas chegaram ao Drive.
