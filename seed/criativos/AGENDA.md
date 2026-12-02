# Política de agendamento das criações

Definida pelo Kennidi em 2026-11-21. Este arquivo é mantido pelo Claude Code (é substituído a cada atualização).
A tabela de horários ocupados fica em ~/criativos/VAGAS.md (mantida pelo Hermes).

## Aprovação
Cronograma, calendário ou copy enviados pelo Kennidi **já estão aprovados**: as peças entram como "pendente" e a
rotina do cliente é criada/ativada sem pedir revisão. Falta de template exato não bloqueia a produção (usa o mais
próximo e registra em APRENDIZADOS.md).

## Rotinas automáticas (cron)
1. **Criação 2 dias antes do post (D-2).** O Kennidi coloca as demandas no cronograma pelo menos 2 dias antes.
   Cada cliente tem UMA rotina diária; ela roda `criativos-cota fila <cliente>`, que lista só as peças com post
   em até 2 dias (e as atrasadas). Nos dias sem peça, a rotina termina na hora ([SILENT]) e não gasta cota.
2. **Janela de criação: 06:00 às 08:00** (America/Sao_Paulo). Nenhuma rotina automática começa fora dela.
   As peças ficam prontas cedo para o Kennidi enviar aos clientes em horário comercial.
3. **Até 2 jobs ao mesmo tempo** (`cron.max_parallel_jobs = 2`). As 2 horas são o fôlego da fila.
4. **Horários de início de 10 em 10 minutos** a partir das 06:00 (06:00 … 07:50), **até 2 clientes por horário**.
   Prefira os horários mais cedo.
5. **Tolerância até as 08:00:** `--grace-minutes` = minutos entre o início e 08:00 (06:00 → 120, 07:00 → 60).

## Controle da cota do ChatGPT (plano Plus)
- `criativos-cota status` lê a cota real (sessão de 5 h e semanal) via `hermes usage`.
- Limites em ~/criativos/limites.json. Padrão: rotinas pausam com a sessão em 80% ou a semana em 75%
  (os ~25% restantes da semana ficam para pedidos e ajustes do Kennidi); teto de 20 peças automáticas por dia.
- Peça que não sai por limite continua pendente e entra como "atrasada" na rotina do dia seguinte
  (ainda 1 dia antes do post).
- Cada peça produzida é registrada em ~/criativos/uso/AAAA-MM.jsonl (com a cota depois dela), visível no painel.
- Nunca use os "resets banked" da conta automaticamente: isso é decisão do Kennidi.

## Gatilhos de segurança (vigia automático, a cada minuto)
O serviço `criativos-vigia` observa o sistema e age sozinho (não depende do agente):
- **Disjuntor geral** — pausa TODAS as rotinas e cancela o que estiver rodando quando houver: mais de 100 imagens
  geradas/hora, mais de 20 peças/hora, a mesma peça renderizada mais de 8 vezes em 6 h (loop de correção),
  salto de mais de 50 pontos na cota da sessão em 30 min, ou mais de 40 rotinas cadastradas (criação em massa).
- **Por rotina** — pausa só a rotina que rodar mais de 1x/dia, estiver fora da janela 06:00–08:00, passar de 3
  execuções no dia; cancela execução com mais de 30 min.
- Limite de passos por tarefa: `agent.max_turns = 150` (um carrossel usa ~60).
- Estado: `criativos-cota seguranca`. Alertas aparecem no painel.

Regras para o agente:
- **Nunca** rode `criativos-cota liberar`, `hermes resume`, `hermes cron resume` de rotina pausada pelo vigia,
  nem use resets da cota, sem pedido explícito do Kennidi naquela conversa.
- **Criação em massa:** pedido direto que gere mais de 10 peças (ou mais de 70 imagens) de uma vez → antes de
  começar, mostre a quantidade, a estimativa de cota (`criativos-cota status`) e peça confirmação.
- Nunca crie rotina que rode mais de uma vez por dia, fora da janela, ou mais de uma rotina por cliente/formato.
- Se uma correção não resolver depois de 2 tentativas na mesma peça, pare e descreva o problema ao Kennidi
  (não fique re-renderizando).

## Pedidos do Kennidi (chat, Claude, conector)
**Valem a qualquer hora, imediatamente.** Nunca adie, reagende ou recuse um pedido direto do Kennidi por causa
da janela ou dos limites das rotinas. Só avise se `criativos-cota status` mostrar AVISO (cota quase no fim).

## Modelo de rotina de um cliente
hermes cron create "<min> <hora> * * *" "Rotina diária D-2 do cliente <slug>: rode criativos-cota fila <slug> e produza só o que ele listar, seguindo ~/criativos/AGENDA.md. Se for NADA, responda [SILENT]." --skill <criativo-carrossel|criativo-feed> --name <slug>-<formato> --pin --grace-minutes <minutos até 08:00>
Depois atualize ~/criativos/VAGAS.md.

## Planejamento mensal (rotina única para todos os clientes)
Uma rotina só, `planejar-mes`, no dia 20 de cada mês às 07:30 (dentro da janela): para cada cliente com
`"planejamento_mensal": true` no brand.json, monta o cronograma do mês seguinte com a skill planejar-mes (se o mês
ainda não tiver peças). Não produz peças: quem produz é a rotina diária D-2 de cada cliente. Só gasta texto (sem imagens).
hermes cron create "30 7 20 * *" "Planejamento mensal: para cada cliente com planejamento_mensal true no brand.json, planeje o mês seguinte com a skill planejar-mes (só se o mês ainda não tiver peças no cronograma). Não produza peças." --skill planejar-mes --name planejar-mes --pin --grace-minutes 30
