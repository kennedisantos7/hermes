---
name: planejar-mes
description: Monta o cronograma do mês (roteiros, slides, legendas, CTA) de um cliente a partir da proposta/estratégia, da marca e do histórico, para a rotina diária produzir 2 dias antes de cada post. Usada pela rotina mensal (dia 20) e por pedido do Kennidi.
version: 1.0.0
platforms: [linux]
---

# Planejar o mês de um cliente

## When to Use
- Rotina mensal `planejar-mes` (dia 20, 07:30): para CADA cliente com `"planejamento_mensal": true` no brand.json,
  planeje o MÊS SEGUINTE se ele ainda não tiver nenhuma linha daquele mês no cronograma.md.
- Pedido do Kennidi/equipe: "faça o cronograma de <mês> da <cliente>" (vale também para o mês corrente).
- Se o Kennidi mandou um calendário próprio para o mês (pasta de entrada do Drive ou anexo), NÃO planeje:
  use a skill cliente-novo (atualizar cronograma) com o calendário dele.

## Regras (obrigatórias)
- Calendário/cronograma feito por esta skill vale como aprovado (regra do Kennidi de 21/11): status "pendente",
  sem pedir revisão. Ele pode mudar qualquer peça pelo painel antes da produção (D-2).
- Frequência e formatos: os da proposta/estratégia do cliente (entrada/*Proposta*, brand.md). Sem isso: 3 posts por
  semana (seg, qua, sex), alternando carrossel e post único, no formato do brand.json.
- Pilares e tom: os do brand.md. Use datas do mês que fazem sentido para o negócio (ex.: Natal, Ano Novo, Dia do
  Cliente) como tema, mas NUNCA invente preço, desconto, prazo, promoção, brinde ou condição: oferta só se estiver no
  material do cliente; senão o CTA é "peça seu orçamento no WhatsApp/link da bio".
- Não repita tema/peça dos últimos 2 meses (olhe o cronograma.md e saida/<cliente>/).
- Produtos/fotos: só o que existe no kit/material do cliente (cite o caminho da foto na seção da peça).
- Mês com feriados/recesso informados na proposta ou no brand.md: respeite (sem post nesses dias).

## Procedure
1. Leia brand.json, brand.md, a proposta/estratégia em entrada/ (PDF com pypdf, HTML/MD/TXT direto), o
   cronograma.md atual e a lista de saida/<cliente>/ dos 2 últimos meses.
2. Monte a lista de posts do mês (datas reais do calendário, dia da semana certo) e ACRESCENTE ao cronograma.md:
   - Linha na tabela: | AAAA-MM-DD | <formato> | <série/pilar> | <tema> | pendente | |
   - Seção da peça (mesmo padrão das existentes): "## AAAA-MM-DD · <tema>", Slides (uma linha por lâmina, texto
     curto, campo do template quando fizer sentido: selo, benefícios, cards, imagem com caminho da foto do kit),
     Legenda (pronta para postar, com as hashtags do brand.md) e CTA.
   - Não apague nem altere linhas existentes; não duplique datas que já existem.
3. Se o brand.json tiver "formatos", nada a fazer aqui: a produção faz cada peça em todos os formatos ativos.
4. Responda com: mês planejado, número de peças por formato, a lista (data · tema) e os pontos "(a confirmar)".

## Verification
- A tabela do cronograma.md tem as novas linhas "pendente" com datas do mês certo e sem duplicatas.
- Cada nova linha tem a seção detalhada (Slides, Legenda, CTA).
- Nenhum preço/desconto/condição que não esteja no material do cliente.
