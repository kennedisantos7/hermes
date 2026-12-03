# Hermes Criativos

Sistema que produz criativos de redes sociais (carrosséis, posts, telão, faixas) para clientes, rodando o Hermes Agent
(+ ChatGPT para texto/imagem) num container no Coolify. Peças viram PNG por templates HTML + Playwright e vão para o Google Drive.

## Stack
- Imagem `nousresearch/hermes-agent` + pacote próprio (este repositório) embutido no Dockerfile.
- Python 3 (stdlib + Playwright/Chromium em `/opt/criativos-venv`), scripts `sh` e HTML/CSS/JS puro (sem build de front).
- Serviços s6 no container: gateway do Hermes (cron), `criativos-painel` (painel web, porta 8080), `criativos-vigia`
  (gatilhos de segurança + reenvio ao Drive), `hermes-mcp`.

## Estrutura
- `seed/criativos/` → semente do volume `~/criativos`: `skills/` (instruções do Hermes: SKILL.md + scripts),
  `templates/` (HTML das peças, tamanho no nome `-LxA.html`), `AGENDA.md` (regras de rotinas), `limites.json`.
  `NOTAS-INSTALACAO.md` = histórico de decisões: acrescente uma linha datada a cada mudança relevante.
- `painel/` → `server.py` (HTTP, leitura pública; serve `/static/*.css|.js` com `?v=<hash>`) + `pedidos.py` (login por
  pessoa, chat com o Hermes) + `index.html` (só o esqueleto: `<link>`/`<script>` na ordem certa) + `static/`.
  Mapa aba → arquivos (`painel/static/`):
  | Aba | CSS | JS |
  |---|---|---|
  | comum (estado, API do estado, utilitários, navegação, topo, visualizador) | `css/base.css`, `css/tema.css`, `css/responsivo.css` | `js/core.js`, `js/inicio.js` |
  | Pedidos (chat de produção, formatos, equipe, login; o formulário de nova empresa mora aqui mas é aberto pela aba Empresas) | `css/pedidos.css`, `css/pedidos-layout.css` | `js/pedidos.js` |
  | Empresas (seletor de empresa + subabas; define `filtroCliente`/`agCliente`) | `css/empresas.css` | `js/empresas.js` |
  | Empresas › Quadro geral (Hermes Canvas, Kanban, Timeline) | `css/clientes.css` | `js/clientes.js` |
  | Empresas › Produção | `css/producao.css` | `js/producao.js` |
  | Empresas › Agenda (+ Configurações: cota, segurança, Execuções e Notas, só HTML preenchido pelo `render` do core) | `css/agenda.css` | `js/agenda.js` |
  **Para mudar uma aba, leia só core.js/base.css e o arquivo daquela aba; não leia os outros.**
  Os scripts são clássicos (sem módulos) e compartilham variáveis globais: a ordem dos `<script>`/`<link>` no
  index.html importa (o `tema.css` fica entre `pedidos.css` e `pedidos-layout.css` de propósito). Chamadas de
  inicialização ficam no `inicio.js`, carregado por último.
- `image/` → executáveis instalados em `/usr/local/bin` (`hx`, `ops`, `criativos-cota`, `criativos-vigia`, `criativos-drive`…)
  e o cont-init `03-criativos-seed`.
- `extra-arquivos/` → arquivos copiados para o volume sem sobrescrever (ex.: migrações de uso único).

## Build e deploy
- `build-dockerfile.ps1` gera o `Dockerfile` (limite: **90 KB**; arquivos grandes vão no pacote extra) e o
  `pacote-extra.b64` (painel + notas + extra-arquivos). Ambos são gerados: não commitar.
- `deploy.ps1` (PowerShell, token em `%USERPROFILE%\.coolify-hermes.env`) envia ao app `hermes` do Coolify e faz o deploy.
  O build roda `smoke_test.py` (renderiza um post e um carrossel de teste). Não há outra suíte de testes.
- Teste local de template: `CRIATIVOS_DIR=<pasta> CHROMIUM_PATH=<chrome> python seed/criativos/skills/criativo-carrossel/scripts/render_carrossel.py --cliente <slug> --dados <json> --saida-dir <pasta> [--formato 1920x960]` e olhar o PNG.
- Teste local do painel: `HOME=<tmp> CRIATIVOS_DIR=<pasta> PAINEL_HERMES="python|falso.py" python painel/server.py`.

## Convenções
- Textos para o usuário em português do Brasil. Peças: nunca inventar preço, oferta, horário ou contato.
- Fim de linha LF (os scripts rodam em Linux).
- Não tocar em outros apps/projetos do Coolify; API do Hermes (8642) e MCP (8765) só internos; nunca `--yolo`.
- Nunca colocar segredos no repositório nem imprimir senhas/tokens; dados de clientes (fotos, kits) não entram no git.
- Mudança de layout de um template: testar nos formatos que ele aceita (feed, telão, faixa) antes do deploy.
