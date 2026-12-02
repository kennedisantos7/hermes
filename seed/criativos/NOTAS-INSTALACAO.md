# Notas de instalação — Hermes Criativos (via Coolify)

Cópia mestre: `C:\Users\kenne\OneDrive\Desktop\HERMES\coolify\seed\criativos\NOTAS-INSTALACAO.md`.
Dentro do container: `/opt/data/criativos/NOTAS-INSTALACAO.md` (semeado no primeiro boot; não é sobrescrito).

## Decisão principal (2026-11-21)
O guia previa instalação direta na VPS com usuário Linux `hermes`. A pedido do Kennidi, a instalação foi
feita **como um projeto novo no Coolify** ("Hermes Criativos"), sem tocar nos 24 projetos existentes.

## Ajustes em relação ao guia

| Guia | Como ficou | Motivo |
|---|---|---|
| Fase 0: `adduser hermes`, linger, sudo | Container da imagem oficial `nousresearch/hermes-agent:v0.23.3` (digest fixo). Processos rodam como `hermes` (UID 10000) | Isolamento do Coolify e dos sites; nada instalado no host |
| Fase 0: `timedatectl set-timezone` no host | `ENV TZ=America/Sao_Paulo` só no container | Não muda o fuso da VPS inteira |
| `~/.hermes/` | `/opt/data` (HERMES_HOME da imagem, volume persistente `hermes-criativos-data`) | Padrão da imagem oficial |
| `~/criativos/` | `/opt/data/criativos` (HOME do hermes é `/opt/data`, então `~/criativos` continua valendo) | Tudo num único volume = um backup só |
| `~/criativos/.venv` (Playwright) | `/opt/criativos-venv` dentro da imagem | Volta igual a cada redeploy |
| `playwright install chromium` + `install-deps` | Chromium do Debian (`/usr/bin/chromium`) via apt na imagem | Base é Debian trixie; mais estável que o Chromium baixado pelo Playwright |
| Fase 2: `hermes gateway install` (systemd) | `criativos-start` (processo principal) roda `hermes gateway start`, que registra o gateway no slot supervisionado do s6 (`gateway-default`). O s6 reinicia se cair e o estado volta no próximo boot | Não existe systemd no container; o `hermes doctor` da imagem pede `gateway start` (o `gateway run` em primeiro plano não ocupa o slot) |
| — | O gateway só sobe depois do login do Codex (`auth.json` contém "codex") ou se existir `/opt/data/.criativos-gateway` | Evita loop de reinício antes da Fase 1 |
| Fase 3.6: editar `config.yaml` à mão | `hermes config set skills.external_dirs '["/opt/data/criativos/skills"]'` (feito em 2026-11-21; o script de boot repete em volume novo) | O venv do Hermes não tem PyYAML; o comando oficial preserva os comentários do config |
| Comandos `hermes ...` | No terminal do container use `hx ...` (ex.: `hx doctor`, `hx cron list`) | `hx` roda o hermes como usuário `hermes` com HOME=/opt/data, mesmo quando o terminal entra como root |
| render.py | Lê `CRIATIVOS_DIR`; Chromium do sistema sem sandbox; fontes com espaço viram `+` na URL; espera `document.fonts.ready`; aceita SVG; confere 1080x1350 | Correções de robustez |
| Template | Marcadores novos `{{FONTE_TITULO_URL}}` / `{{FONTE_TEXTO_URL}}` na URL do Google Fonts | Fontes como "Playfair Display" quebravam a URL |
| Teste do render.py (Fase 3.4) | Roda automaticamente no build da imagem (`smoke_test.py`); resultado aparece no log do deploy | Verificação sem terminal |
| Verificações por comando | Scheduled Task "diagnostico" do Coolify, executada sob demanda pela API | API do Coolify não tem `exec` direto |
| Fase 6: Cloudflare Tunnel | Domínio do próprio Coolify (Traefik, HTTPS automático) — a definir | Coolify já faz proxy/HTTPS |
| Fase 1: modelo `gpt-5.5` | Modelo escolhido pelo Kennidi: **gpt 6.2 sol**, esforço de raciocínio **high** (provedor OpenAI Codex). Imagem continua no gerador de imagem do Codex | Decisão do usuário (2026-11-21) |
| Fase 3: só post único (criativo-feed) | + skill `criativo-carrossel` + template `carrossel-neon-1080x1350.html` (estilo do modelo aprovado do Bruno) + `render_carrossel.py` (lâminas por JSON, destaques `[[verde]]`/`((laranja))`, auto-ajuste de fonte) | O feed do 1º cliente (Bruno Violini) é carrossel de 7 lâminas; o guia citava carrossel como "próximo passo" |
| Imagem da IA = fundo | No carrossel, a IA gera só o ícone neon de cada lâmina (fundo preto, fundido com blend "screen") | Mantém o padrão do modelo e a regra de ouro (texto só pelo template) |
| Arquivos do cliente na imagem | Só texto + logo escuro otimizado (9 KB). Logo claro e referências ficam em `coolify\clientes-extra\` e vão ao volume pela sincronização do Drive (Fase 7) | O Coolify passa o Dockerfile num único argumento de shell: limite prático de 90 KB (o build com 462 KB falhou com exit 126) |
| Fuso do cron | `hermes config set timezone America/Sao_Paulo` (o agendador do Hermes usa `timezone:` do config.yaml, **não** a variável TZ) | Doc oficial de cron |
| Painel (não previsto no guia) | Serviço s6 `criativos-painel` (Python stdlib, porta 8080) no mesmo container, domínio aleatório do Coolify `https://hermes-<aleatório>.179.198.98.168.sslip.io`, somente leitura, sem login (pedido do Kennidi), noindex, só serve arquivos de saida/ e clientes/ | Acompanhar produção sem SSH |
| Fase 6: cloudflared + systemd | Serviço s6 `hermes-mcp` (hermes-mcp==0.4.0 em /opt/hermes-mcp-venv) no mesmo container, BIND 0.0.0.0:8765 só alcançável pelo proxy do Coolify; API do Hermes continua em 127.0.0.1:8642; credenciais OAuth em /opt/data/hermes-mcp.env (600); domínio próprio no Coolify | Coolify já faz HTTPS; API não sai do container |
| Pacote da imagem | Semente + scripts + painel num único .tar.gz em base64 no Dockerfile | Manter o Dockerfile abaixo de 90 KB |
| Limite de recursos | `limits_memory=2g` no app | Proteger os outros projetos da VPS |

## Checklist de montagem (2026-11-21)
- [x] Fase 0 — container isolado (usuário hermes UID 10000), fuso, RAM (limite 2 GB) conferidos
- [x] Fase 1 — Hermes v0.23.3, ChatGPT (Codex OAuth), modelo gpt-6.2-sol (high), imagem gpt-image-2-high testada
- [x] Fase 2 — gateway supervisionado pelo s6, volta sozinho após reinício; `hx cron status` ok
- [x] Fase 3 — skills criativo-feed, criativo-carrossel e cliente-novo; templates; render testado no build; cliente Bruno Violini
- [x] Fase 4 — 3 carrosséis do Bruno (24/11, 26/11, 28/11) sem retoque manual
- [x] Fase 5 — cronograma + job `bruno-violini-carrossel` (seg/qua/sex 7h), testado com `hx cron run`
- [x] Fase 6 — API do Hermes em 127.0.0.1; ponte hermes-mcp com OAuth; conector cadastrado no Claude e testado
- [x] Fase 7 — rclone `gdrive` conectado; carrosséis em "Clientes e Projetos/Bruno Violini/Criativos/2026-11/"

## Comandos do dia a dia (terminal do container no Coolify)
| Para | Comando |
|---|---|
| Ver jobs | `hx cron list` |
| Rodar o job agora | `hx cron run bruno-violini-carrossel` |
| Pausar / retomar | `hx cron pause bruno-violini-carrossel` / `hx cron resume bruno-violini-carrossel` |
| Agendador vivo? | `hx cron status` |
| Saúde geral | `hx doctor` |
| Reconectar o Drive | `rclone authorize "drive"` no Windows → `drive-conectar` no container |
| Credenciais do conector | `cat /opt/data/hermes-mcp.env` |

## Como adicionar um cliente novo
1. No Drive, crie `Clientes e Projetos/<Nome do Cliente>/Hermes - Entrada/` e coloque: logo (PNG transparente ou SVG,
   de preferência nas versões para fundo claro e escuro), 2–5 posts/carrosséis aprovados, o cronograma do mês
   (HTML, MD ou TXT) e, se houver, o manual da marca e um briefing.
2. No Claude (conector Hermes): "Pede ao Hermes, em async, para cadastrar o cliente <Nome> com a skill cliente-novo."
3. Revise o que ele marcar como "(a confirmar)" e o criativo de teste que vai para `Criativos/<AAAA-MM>/` no Drive.
4. Aprove a proposta de horário; ele cria o cron job do cliente.
5. Mês novo: coloque o novo cronograma na mesma pasta de entrada e peça "atualize o cronograma do <cliente>".
6. Se o visual do cliente pedir um layout novo (nenhum template serve), peça ao Claude Code um template novo.

## Pendências / a verificar
- Cron dentro do container e respeito ao `TZ` (não documentado oficialmente).
- Aprovações de comandos em execuções de cron (sem humano olhando).
- Domínio da ponte MCP (Fase 6) e leitura do README do hermes-mcp antes de instalar.

## Recursos no Coolify
- Projeto: Hermes Criativos (`a15eye5bey8i7zhcpbnnpzpe`), ambiente production
- App: hermes (`dbl5ge1qehlez8acna2tiymv`), build pack Dockerfile sem Git, sem domínio, sem portas publicadas, 2 GB RAM / 1,5 CPU
- Volume: `dbl5ge1qehlez8acna2tiymv-hermes-criativos-data` → `/opt/data`
- Scheduled Task "diagnostico" (`luvkylr496kbqaglvt25xoth`): usada para rodar verificações pela API (comando ≤ 255 caracteres; frequência 1º/jan 04:00)
- Fonte da imagem: `C:\Users\kenne\OneDrive\Desktop\HERMES\coolify\` → `deploy.ps1` regera o Dockerfile e faz o deploy

## Ambiente medido (2026-11-21)
- VPS: 8 GB RAM (≈4 GB disponíveis antes do Hermes), 2 CPUs, 62 GB livres em disco, Docker 29.6.2
- Imagem: Hermes v0.23.3, Python 3.14.9, Chromium 156 (Debian), Playwright 1.65.2, rclone 1.60.1
- O Hermes também traz um Chromium próprio em /opt/hermes/tools/chromium-1248 (usado pelo navegador do agente); o render usa o do Debian

## Avisos conhecidos
- `⚠ install out of sync (pnpm: not installed or outdated)` aparece em todo comando do hermes dentro da imagem; não aparece como problema no `hermes doctor`. Ignorado por enquanto.
- O container não tem `ps`; para ver processos e estado use `criativos-diag <fase>`.

## Log
- 2026-11-21 03:29: projeto e app criados no Coolify via API; domínio automático *.sslip.io removido antes do 1º deploy.
- 2026-11-21 03:33: 1º deploy ok; smoke test do render.py ok (PNG 1080x1350).
- 2026-11-21 03:37: Fase 0 verificada (usuário hermes UID 10000, TZ -03, limite 2 GB, pasta criativos semeada).
- 2026-11-21: skill criativo-feed reconhecida pelo Hermes (`hx skills list` → external, enabled).
- 2026-11-21: gateway passou para slot supervisionado (`hermes gateway start`).
- 2026-11-21 04:0x: Fase 1 — Kennidi fez no terminal do Coolify: `hx auth add openai-codex` (device code), `hx model` (openai-codex / gpt-6.2-sol, high), `hx tools` → Reconfigure → Image Generation → "OpenAI (Codex auth) [free]" → `image_gen.provider=openai-codex`, `image_gen.model=gpt-image-2-high`.
- 2026-11-21: correção no `criativos-start`: a checagem `grep -i running` casava com "not running"; agora procura "Gateway is running".
- 2026-11-21: Fase 2 verificada — após redeploy (reinício do container) o gateway voltou sozinho via s6; `hx cron status` → "Gateway is running — cron jobs will fire automatically"; doctor sem issues.
- 2026-11-21 04:11: teste da Fase 1 — `hx chat -q "Gere uma imagem quadrada de uma xícara..."` → PNG 1254x1254 em /opt/data/cache/generated/images/ (imagem 14,5 s; sessão 55 s).
- 2026-11-21 04:12: teste ponta a ponta com cliente-exemplo (skill criativo-feed via `hx chat -q`): copy + fundo (19,7 s) + render (6,9 s) + legenda; 71 s no total, sem bloqueio de aprovação. PNG 1080x1350 em saida/cliente-exemplo/2026-11-21-colecao-de-verao.png. Obs.: o agente salvou o JSON em /opt/data/cache/scratch em vez de /tmp (ok).
- 2026-11-21: utilitário `criativos-thumb` adicionado à imagem (miniatura JPEG para revisão pela API; cópias em `HERMES\revisao\`).
- 2026-11-21 04:3x: 1º cliente = Bruno Violini (slug `bruno-violini`). Material: logo PNG transparente, cronograma do ciclo 3 (HTML), carrossel modelo de 7 lâminas (21/11). Manual oficial (PDF): Poppins/Lato e paleta terrosa; o feed segue a versão neon do modelo (Anton + Lexend, #A8E03A / #FF8A1F / #0B0B0B) — trocável no brand.json.
- 2026-11-21: logo para fundo escuro gerado a partir do PNG (verde-escuro → verde-limão, laranja mantido).
- 2026-11-21 04:48: deploy com carrossel; smoke test do carrossel (exemplo do modelo, 7 lâminas) ok no build; `hx skills list` mostra criativo-carrossel e criativo-feed.
- 2026-11-21 04:52: 1º carrossel (COME) gerado em 4 min; lâminas com metade vazia e o agente criou cópia do template para fugir de sobreposição. Correção: ícone em linha com o título, auto-ajuste nos dois sentidos, skills/templates do volume sobrescritos a cada deploy (backup em ~/criativos/.backup/), regra de não editar template + APRENDIZADOS.md.
- 2026-11-21 05:0x: COME refeito reaproveitando os 7 ícones (4 min). Aprendizados do agente incorporados na skill (pasta de trabalho; espaço não separável; titulo2).
- 2026-11-21 05:07: painel no ar (https://hermes-bmspzfuv.179.198.98.168.sslip.io), sem login, somente leitura.
- 2026-11-21 05:14: Thanksgiving (26/11) gerado em 4 min 22 s.
- 2026-11-21 05:16: `timezone: America/Sao_Paulo` no config.yaml; `platform_toolsets.api_server = [terminal, file, vision, image_gen, skills, todo, memory, session_search, cronjob]` (sem web, browser, code_execution, computer_use, delegation, connections, tts).
- 2026-11-21 05:20: Fase 6 (servidor) — API_SERVER_ENABLED=true (env no Coolify), API em 127.0.0.1:8642 (com chave 200, sem chave 401). hermes-mcp 0.4.0 exigiu `mcp<2` (com mcp 2.x quebra: FastMCP renomeado). Ponte em https://hermes-mcp-9mtbf4sy.179.198.98.168.sslip.io (metadados OAuth ok; /mcp sem token → 401). Credenciais OAuth em /opt/data/hermes-mcp.env.
- 2026-11-21 05:22: Fase 5 — job `bruno-violini-carrossel` (id 07c2f22ea725), "0 7 * * 1,3,5", skill criativo-carrossel, --pin; próxima execução 2026-11-23 07:00 -03:00. `hx cron run` produziu o plano de dezembro (28/11) em ~5 min, sem bloqueio de aprovação; relatório em /opt/data/cron/output/07c2f22ea725/.
- Fase 4 concluída: 3 carrosséis do Bruno (24/11 COME, 26/11 Thanksgiving, 28/11 plano de dezembro) em ~/criativos/saida/bruno-violini/.
- Fase 7 (preparada): utilitário `drive-conectar` (token colado no terminal do Coolify, nunca no chat), RCLONE_CONFIG=/opt/data/.config/rclone/rclone.conf, passo de envio nas skills condicionado a remote `gdrive` + "drive_pasta" no brand.json.
- 2026-11-21 05:5x: Kennidi cadastrou o conector no Claude (log: /token 200, /mcp 200). Drive: o token foi colado no chat (não no terminal); configurado via `ops` em /opt/data/.config/rclone/rclone.conf (600) — RECOMENDADO revogar o acesso "rclone" em myaccount.google.com/permissions e refazer com `drive-conectar`.
- 2026-11-21 05:58: drive_pasta do Bruno = "Clientes e Projetos/Bruno Violini/Criativos" (padrão que o Kennidi já usa); criada "Hermes - Entrada"; 3 carrosséis enviados para Criativos/2026-11/.
- 2026-11-21: skill `cliente-novo` (cadastro a partir da pasta "Hermes - Entrada" do Drive; cron só com OK do Kennidi).
- 2026-11-21 06:4x: política de agenda (~/criativos/AGENDA.md): rotinas automáticas só na janela 06:00–08:00, produção no dia anterior ao post, início de 10 em 10 min (até 2 clientes por horário), `--grace-minutes` até 08:00, `cron.max_parallel_jobs = 2`; pedidos diretos do Kennidi a qualquer hora. Job do Bruno movido para "0 6 * * 1,3,5" com tolerância de 120 min (próxima: 2026-11-23 06:00). Painel mostra a janela e alerta rotina fora dela.
- 2026-11-21 07:0x: regra D-2 — cada cliente tem UMA rotina diária na janela; `criativos-cota fila <cliente>` (script, não a IA) lista peças com post em até 2 dias + atrasadas; sem peça → [SILENT], sem gastar cota. Política em AGENDA.md (sobrescrito a cada deploy) e horários em VAGAS.md (mantido pelo Hermes).
- 2026-11-21: controle de cota — `hermes usage --json` mostra a cota real do Codex (plano Plus: janela de sessão de 5 h e semanal; havia 3 resets guardados). `criativos-cota` pausa as rotinas com sessão ≥ 80% ou semana ≥ 75% (limites.json), teto de 20 peças automáticas/dia, registra cada peça em ~/criativos/uso/AAAA-MM.jsonl. Painel mostra a cota, o calendário D-2 e o consumo por peça.
- 2026-11-21: consumo medido — um carrossel via cron usou ~930 mil tokens de entrada (agente relendo imagens a cada passo). Economia: render gera folha.jpg (folha de contato) e a skill confere só ela; proibido reler template/scripts.
- 2026-11-21: pacote da imagem passou a .tar.xz (via Python; o tar do Windows não tem xz). Dockerfile ~74 KB (limite 90 KB). Próximos crescimentos: tirar o NOTAS do pacote ou servir o painel de outro lugar.
- 2026-11-21 07:1x: gatilhos de segurança — serviço s6 `criativos-vigia` (a cada 60 s, independente do agente): disjuntor geral (pausa todas as rotinas e cancela as execuções) por >100 imagens/h, >20 peças/h, mesma peça renderizada >8x em 6 h, salto >50 pontos na sessão em 30 min, >40 rotinas; por rotina (pausa só ela): mais de 1x/dia, fora da janela, >3 execuções/dia; cancela execução >30 min. Não usa o `hermes pause` global (bloquearia o chat). Liberar: `criativos-cota liberar` (só com pedido do Kennidi, 15 min após o disparo). `agent.max_turns` 500 → 150. Renders registrados em ~/criativos/uso/renders.jsonl. Painel mostra alerta vermelho e a seção Segurança. Testado localmente com simulação (101 imagens → disjuntor; liberar antes de 15 min recusado).
- 2026-11-21 07:16: limite do Dockerfile resolvido — painel (server.py, index.html) e este NOTAS saíram do Dockerfile e vão num "pacote extra" (.tar.xz em base64) por arquivo montado do Coolify em /opt/criativos-extra/pacote.b64 (a API não edita conteúdo: o deploy.ps1 remove e recria). O boot (03-criativos-seed) extrai. Dockerfile 80,5 KB → 56 KB.
- 2026-11-21 09:xx: 2º cliente `kennidi-web` (KENNIDI.WEB, a própria marca do Kennidi) cadastrado pelo Hermes via cliente-novo; 30 posts 23/11–22/12 (15 carrosséis + 15 memes). O Hermes travou a rotina (pedia revisão + "template não aprovado"). Regra nova (Kennidi): cronograma/calendário/copy enviados = aprovados → rotina criada na hora, sem revisão; falta de template exato não bloqueia. Pasta de entrada padrão: criativos/ (modelo a seguir), marca/, cronograma/.
- 2026-11-21: templates novos — `carrossel-kw-1080x1350.html` (padrão aprovado "O que eu faço": capa/fechamento #02040B, miolos brancos com grade azul, síntese marinho, Geist/Geist Mono/Anton, etiqueta + contador 01 / 08, @handle, assinatura na capa, botão verde AGENDAR UMA CONVERSA + LINK NA BIO, ilustração da IA com o mascote) e `meme-papel-1080x1350.html` (meme só de texto). render_carrossel ganhou: tema por lâmina (escuro/claro/marinho), etiqueta, numero, imagem (ilustração), linhas (meme), marcador ~~cinza~~, placeholders de assinatura/instagram. Rotina `kennidi-web-feed` às 06:10 (tolerância 110 min).
- 2026-11-21 10:xx: roteiros extras escritos pelo Claude Code e gravados no cronograma da kennidi-web: 21/11 "O que o GTA VI ensina sobre a sua operação" (8) e 22/11 "Sua empresa aguenta a Black Friday no WhatsApp?" (7). Produzidos pelo Hermes em ~10 min (pedido direto), com mascote consistente. O envio ao Drive falhou por limite de requisições da API do Google; refeito com `--tpslimit 2` e ok. Skills passaram a usar --tpslimit 2 + 1 nova tentativa. Template kw: lâmina só de texto cresce até 1,45 (antes sobrava espaço). Aprendizado do agente incorporado: grupo fechado de hashtags do roteiro é preservado.
- 2026-11-22: KENNIDI.WEB sem contador de lâminas (brand.json "contador": false → classe sem-contador) e sem card com parte em branco (template kw cresce até 1,75 em lâmina só de texto e centraliza o bloco; render avisa "muito espaço vazio" > 350 px e a skill trata isso como erro). render salva `.render.json` (template + dados) em cada pasta de saída para remontagens. Peças de 22/11 e 23/11 refeitas e reenviadas ao Drive.
- 2026-11-23: painel no celular — no iPhone o link de download mandava para o app Arquivos. Em telas de toque com Web Share de arquivos, os botões viram "Salvar nas Fotos": o painel baixa os PNGs e abre a folha de compartilhar (opção "Salvar imagens" → Fotos, todas as lâminas de uma vez). Se o preparo demorar, o iOS bloqueia a janela e o painel pede mais um toque (imagens já em memória). Computador continua com download normal.
- 2026-11-24: 3º cliente `cleci` (Cleci Personaliza) cadastrado pelo Hermes a partir do Drive (calendário Black Cleci em PDF lido com pypdf; 5 peças 24–27/11; rotina `cleci-carrossel-feed` 06:00, tolerância 120). Template dedicado `carrossel-cleci-1080x1350.html` (Claude Code), fiel aos 4 modelos do Drive: curvas azul/vermelho, monograma CP, logo no topo, foto real do kit com corte automático da margem branca (canvas + object-view-box, sem Pillow), benefícios com ícone, cartões, selo, barra do WhatsApp. Tema "black" para Black Friday (pedido do Kennidi: preto, faixa BLACK FRIDAY, "BLACK" vazado). render_carrossel: blocos selo/beneficios/cards e placeholders {{LOGO_CLARO}}/{{ICONE_MARCA}}. Migração `criativos/migracoes/2026-11-24-cleci.py` grava brand/cronograma e as lâminas em clientes/cleci/pedidos/. Foto do wind banner do kit tem marcas de terceiros → imagem gerada sem marcas.
- 2026-11-24 (tarde): 4º cliente `a7-bar` (A7 Bar e Petiscaria, Porto Nacional - TO), cadastrado pelo Claude Code: Drive "Bar e petiscaria A7" (4 modelos em Criativos/, logo em "Hermes - entrega"); cronograma da semana 25–29/11 vindo de uma nota (imagem) do Kennidi; 27/11 "Rosi a confirmar" fica "aguardando confirmação". Template `post-a7-1080x1350.html` (cartaz de bar: fundo de bar gerado pela IA, faixas rasgadas vermelha/verde-limão/amarela, painel do jogo com estádio e escudos, horário, preço com foto, atração com fotos). render_carrossel: blocos data/chamada/faixa/jogo/horario/preco/atracao, `data-ordem="json"` no template mantém a ordem do JSON, `brand.json "imagens"` → placeholders {{IMG_<NOME>}}, caminhos de imagem relativos à pasta do cliente, folha de contato respeita a proporção. Escudos baixados da Wikipédia (nunca IA). Migração `migracoes/2026-11-24-a7-bar.py`.
- 2026-11-24 (noite): 5º cliente `natal-encantado` (Natal Encantado e Festa da Virada 2026, Prefeitura de Porto Nacional), cadastrado pelo Claude Code a partir do Drive "Natal encantado/Hermes - entrada" (kit de marca vinho/ouro, Cinzel/Montserrat/Cormorant, parceiros). Biblioteca de artistas em clientes/natal-encantado/artistas/<Nome>/ ("<Nome> - foto com fundo.jpg / foto sem fundo.png / logo ...") + artistas.json + artistas/FOLHA-ARTISTAS.jpg; espelho no Drive em "Natal encantado/Artistas". Os PNGs sem fundo "Imagem do ChatGPT..." foram identificados por comparação visual. Pagode VIP veio em PDF: recortes reais extraídos com pypdf e grupo montado. A ferramenta de imagem do Hermes NÃO entrega PNG transparente e altera rostos: não usar para tirar fundo. Sem rotina diária (cards sob pedido); template a criar no 1º pedido.
- 2026-11-24 (noite): template `programacao-natal-1080x1350.html` (cartaz da programação no modelo do Porto Folia enviado pelo Kennidi: logo no topo, datas/"Agenda cultural" nas laterais, colagem de artistas sem fundo, colunas por semana, faixa de logos). render_carrossel: blocos topo/colagem/semanas/logos. Migração `migracoes/2026-11-24-natal-programacao.py` (fotos da colagem reduzidas em colagem/, logos de parceiros recortadas em parceiros/, peça + legenda em pedidos/). Peça enviada ao Drive "Natal encantado/Criativos/2026-11". Ajuste do Kennidi: logo do topo sem guirlanda (brand.json imagens.logo_topo → {{IMG_LOGO_TOPO}}) e colagem em 2 fileiras que ocupam a largura toda (frente menor, base das fotos esfumada). Atenção: o deploy NÃO sobrescreve arquivos que já existem em criativos/migracoes do volume (cp --update=none); migração editada deve ser rodada a partir de /opt/criativos-seed/criativos/migracoes/.
- 2026-11-25: Natal Encantado — + Grupo Tom & Louvor e Papai Noel (nova foto no Drive) com fundo removido no PC do Kennidi (rembg BiRefNet-lite, já instalado lá; a ferramenta de imagem do Hermes altera rostos). Recortes chegam ao volume pelo pacote extra: pasta `coolify/extra-arquivos/` → /tmp/extra/arquivos → copiada para ~/criativos sem sobrescrever (03-criativos-seed). Cartaz: colagem em 3 camadas e logos da Fanfarra/Pingo de Ouro no pé das colunas (semanas[].logos).
- 2026-11-25: painel ganhou a aba **Pedidos** (com senha): o Kennidi conversa com o Hermes direto no painel, sem o Claude. painel/pedidos.py: senha PBKDF2 em /opt/data/painel.env (600); senha inicial em /opt/data/painel-senha.txt (600, apagado ao trocar a senha no painel); cookie HttpOnly/Secure/SameSite=Strict + cabeçalho X-Painel em todo POST; 5 erros de senha = 10 min bloqueado. Cada conversa = uma sessão do Hermes (`hermes chat --query-file … --format stream-json [--resume]`,), máx. 2 pedidos simultâneos (fila). Sem --yolo: no modo de pergunta única o Hermes bloqueia comandos perigosos sozinho. Anexos (até 30 MB: imagens, pdf, csv, txt, md, json, xlsx, docx, zip) vão para clientes/<slug>/entrada/painel/ (ou criativos/painel/anexos/). Conversas em criativos/painel/conversas/. A parte de leitura do painel continua pública. Claude Code passa a ser só ambiente de desenvolvimento.
- 2026-11-25: **formatos por cliente**. brand.json "formatos" [{nome, tamanho LxA, ativo}], editável no painel (aba Pedidos > Formatos: botões para marcar quais formatos vão em cada pedido + ✎ Editar formatos → POST /api/formatos). render_carrossel ganhou `--formato LxA` (só em templates com data-formatos="livre"; classes f-retrato/f-paisagem/f-faixa; arquivos slide-NN-LxA.png, folha-LxA.jpg, .render-LxA.json). post-a7 virou livre: deitado = coluna da esquerda (logo, faixas, horário, preço) + jogo/atração grande à direita; faixa (proporção >= 2,6) = uma linha (logo | faixas | jogo | preço). A7 com Feed 1080x1350, Telão 4:2 1920x960 e Faixa 1176x330. Skill criativo-carrossel > Formatos.
- 2026-11-25: Dockerfile chegou a 91 KB → as migrações (scripts de uso único) saíram da semente e foram para `coolify/extra-arquivos/migracoes/` (pacote extra, copiadas para ~/criativos/migracoes sem sobrescrever). Dockerfile voltou a 81 KB.
- 2026-11-26: painel com **login por pessoa** (pedidos.py): usuários em /opt/data/painel-usuarios.json (600, hash PBKDF2), papéis admin/equipe; o admin "kennidi" herdou a senha antiga. Tela "Equipe" (só admin): criar acesso pelo e-mail, gerar nova senha (aparece UMA vez para o admin repassar; não fica guardada), remover; 1º acesso obriga a trocar a senha; trocar/gerar senha derruba as sessões antigas da pessoa. Cada mensagem guarda o autor e o Hermes sabe quem pediu (ações reservadas ao Kennidi continuam com ele). Formulário **Nova empresa** (POST /api/empresa) → pedido para a skill cliente-novo com nome, pasta do Drive, segmento, cidade, Instagram, WhatsApp, formatos, observações e anexos. Acesso criado para Luiz Felipe (equipe).
- 2026-11-26: painel redesenhado (visual moderno): menu lateral com ícones (computador) e barra de abas embaixo (celular), tema escuro com destaque em degradê, aba Pedidos como página inicial, chat estilo mensageiro (caixa de texto fixa, avatar do Hermes), tela de login centralizada, cartões de cliente, galeria de produção. Só HTML/CSS; a lógica e as rotas continuam iguais.
- 2026-11-26: **envio ao Drive automático e resistente** — o Google às vezes bloqueia (403/429, limite de requisições) e a peça do Luiz não subiu. Novo `criativos-drive`: `enviar` (tpslimit 1, várias tentativas, confere com rclone check; se falhar entra em ~/criativos/uso/drive-pendente.json), `reenviar` (o vigia chama a cada 15 min, por até 6 h; depois gera alerta DRIVE), `sincronizar` (rede de segurança: o vigia chama a cada 30 min e manda ao Drive toda pasta de saída com arquivo alterado nos últimos 3 dias, no mês onde a peça já estiver no Drive). Skills criativo-carrossel/criativo-feed usam só criativos-drive e reenviam toda alteração sem pedido.
- 2026-12-01: skill **planejar-mes** + rotina mensal `planejar-mes` (dia 20, 07:30): monta o cronograma do mês seguinte dos clientes com `"planejamento_mensal": true` (a partir da proposta, marca e histórico; sem inventar oferta/preço). Cleci marcada. Quem produz continua sendo a rotina diária D-2.
- 2026-12-01: post-a7 aceita 2 jogos na mesma arte (`jogo2` + `local` "Telão de fora/de dentro"): feed lado a lado, telão empilhados, faixa em linha.
- 2026-12-02: painel mais colorido: degradê roxo→rosa→laranja, cada aba com sua cor (ícone, título, marcadores), cartões de cliente com faixa colorida e números coloridos (feitas/fila/produzidas), dias da semana com cores, peças com barra lateral colorida, chat com bolhas em degradê. Só CSS; lógica e rotas iguais.
- 2026-12-02: aba Agenda reorganizada como linha do tempo (Ontem/Hoje → Amanhã → Próximos dias): status do agendador em uma linha, cota em indicadores horizontais, atividades como nós expansíveis com estado (concluída/programada/em execução/atrasada/falha), filtros por estado e cliente, rotinas recolhíveis. Só front (index.html); dados e rotas iguais.
- 2026-12-02: aba Pedidos em 3 colunas (histórico Hoje/Ontem/Anteriores com busca e filtros · conversa com ações Gerar peça/Ajustar criativo/Criar variação e galeria de criativos com Visualizar/Baixar · painel da empresa com abas Empresa/Formatos/Arquivos). Menu do painel vira só ícones nessa aba. `/api/estado` passou a mandar, por cliente, `fontes`, `descricao` (1º parágrafo do brand.md), `cidade`, `instagram` e `arquivos` (até 30 imagens da pasta do cliente), só leitura.
- 2026-12-02: aba Clientes virou o **Hermes Canvas** (estilo Miro): canvas com zoom/pan, quadros por cliente (reais, de `dados.clientes`; indicadores e cronograma só leitura), quadros livres, notas adesivas em 4 etapas (Ideias/Na fila/Em produção/Publicado), textos, comentários, conectores, grupos, alinhamento, minimapa, desfazer/refazer + visões Kanban e Timeline com os mesmos dados. JS puro (sem biblioteca: o painel não tem build). Organização salva em `~/criativos/painel/canvas.json` por `GET/POST /api/canvas` (POST exige login; controle de versão → 409 em conflito; rascunho no navegador se cair ou sem login).
- Fase 6: Kennidi prefere, por enquanto, um subdomínio gerado pelo Coolify começando com "hermes".
