/* ---------- agendamentos ---------- */
function faixa(d) {
  const hbIdade = d.heartbeat ? d.agora_ts - d.heartbeat : null;
  const ok = hbIdade !== null && hbIdade < 180;
  return `<div class="ag-status ${ok ? "ok" : "erro"}" title="Pedidos seus rodam a qualquer hora"><span class="ic"></span>
    <b>${ok ? "Agendador ligado" : "Agendador sem sinal — nada agendado vai rodar"}</b>
    <span><small>Rotinas</small>06:00–08:00</span>
    <span><small>Simultâneas</small>até 2</span>
    <span><small>Último sinal</small>${hbIdade !== null ? relativo(-hbIdade * 1000) : "nenhum"}</span>
    <span><small>Fuso</small>${esc(d.tz || "America/Sao_Paulo")}</span>
    ${ok ? "" : `<span class="msg-erro">O gateway do Hermes parece parado. Veja Detalhes técnicos abaixo ou peça ao Claude Code para verificar.</span>`}</div>`;
}
function horaDoJob(d, slug) {
  const j = d.jobs.find(x => x.cliente === slug && x.ativo);
  if (!j) return null;
  const c = cronPartes(j.agenda); if (!c) return null;
  return `${String(c.hora[0]).padStart(2, "0")}:${String(c.min[0]).padStart(2, "0")}`;
}
/* ---------- fluxo cronológico da agenda ---------- */
let agFiltro = "todas", agCliente = "todos";
const agAbertos = new Set();                      // itens expandidos continuam abertos na atualização automática
const ESTADOS = { concluida: "Concluída", programada: "Programada", execucao: "Em execução", atrasada: "Atrasada", falha: "Falha" };
const FILTROS = [["todas", "Todas"], ["programadas", "Programadas"], ["concluidas", "Concluídas"], ["atrasadas", "Atrasadas"]];
const isoDia = dt => `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
const ddmm = iso => { const [, m, dd] = String(iso || "").split("-"); return dd ? `${dd}/${m}` : "—"; };
const dataCurta = iso => iso ? new Date(iso + "T12:00:00").toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit" }) : "—";
const jobFalhou = j => !!j && (j.falhas_seguidas > 0 || (j.ultimo_status && j.ultimo_status !== "ok"));
const dl = campos => `<dl>${campos.map(([t, v]) => `<div><dt>${esc(t)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>`;
const passaEstado = (a, f) => f === "todas" || (f === "programadas" ? a.estado === "programada" || a.estado === "execucao"
                              : f === "concluidas" ? a.estado === "concluida" : a.estado === "atrasada");
function atividades(d) {                          // produções pendentes (próximos 7 dias) + peças concluídas (últimos 2 dias)
  const hoje = new Date(d.agora); hoje.setHours(0, 0, 0, 0);
  const hojeIso = isoDia(hoje);
  const ini = new Date(hoje); ini.setDate(hoje.getDate() - 2);
  const fim = new Date(hoje); fim.setDate(hoje.getDate() + 6);
  const fimIso = isoDia(fim);
  const nomes = Object.fromEntries(d.clientes.map(c => [c.slug, c.nome]));
  const out = [];
  (d.producoes || []).forEach(p => {
    if (p.dia_criacao > fimIso) return;
    const j = d.jobs.find(x => x.cliente === p.cliente && x.ativo), ehHoje = p.dia_criacao === hojeIso;
    const estado = j && j.rodando && ehHoje ? "execucao" : ehHoje && jobFalhou(j) ? "falha" : p.atrasada ? "atrasada" : "programada";
    out.push({ tipo: "prod", dia: p.dia_criacao, hora: horaDoJob(d, p.cliente), cliente: p.cliente, nome: p.cliente_nome,
               titulo: p.tema, post: p.data_post, estado, job: j, p, k: `p|${p.cliente}|${p.data_post}|${p.tema}` });
  });
  (d.uso || []).forEach(r => {
    const dt = new Date(r.ts); if (isNaN(dt) || dt < ini) return;
    out.push({ tipo: "uso", dia: isoDia(dt), hora: dt.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }), cliente: r.cliente,
               nome: nomes[r.cliente] || r.cliente, titulo: r.peca, estado: "concluida", r, k: `u|${r.ts}|${r.cliente}|${r.peca}` });
  });
  return { out, hoje };
}
function filtrosAgenda(d) {
  const base = atividades(d).out.filter(a => agCliente === "todos" || a.cliente === agCliente);
  return FILTROS.map(([f, rot]) => `<button data-f="${f}" class="${f === agFiltro ? "ativo" : ""}">${rot}<span>${base.filter(a => passaEstado(a, f)).length}</span></button>`).join("")
    + `<select id="ag-cli" aria-label="Filtrar por cliente"><option value="todos">Todos os clientes</option>${d.clientes.map(c =>
        `<option value="${esc(c.slug)}"${c.slug === agCliente ? " selected" : ""}>${esc(c.nome)}</option>`).join("")}</select>`;
}
function detalheProd(a, d) {
  const j = a.job, agora = new Date(d.agora).getTime();
  const pausada = j ? null : d.jobs.find(x => x.cliente === a.cliente);
  const campos = [["Cliente", a.nome], ["Peça", [a.p.serie, a.titulo].filter(Boolean).join(" — ") || "—"],
    ["Criação", dataCurta(a.dia) + (a.hora ? " às " + a.hora : "")], ["Postagem", dataCurta(a.post)],
    ["Situação", ESTADOS[a.estado] + (a.p.atrasada ? " · passou do dia de criação" : "")],
    ["Rotina", j ? cronHumano(j.agenda) : pausada ? "pausada" : "nenhuma rotina ativa"]];
  if (j) campos.push(["Próxima execução", j.proxima ? `${dataHumana(j.proxima)} (${relativo(new Date(j.proxima).getTime() - agora)})` : "—"],
    ["Última execução", j.ultima ? `${dataHumana(j.ultima)} · ${j.ultimo_status === "ok" ? "✓ concluída" : "✗ " + (j.ultimo_status || "")}` : "ainda não rodou"]);
  const rot = j || pausada;
  return dl(campos)
    + (jobFalhou(j) && j.ultimo_erro ? `<div class="aviso erro"><b>Erro da última execução:</b> ${esc(String(j.ultimo_erro).slice(0, 400))}</div>` : "")
    + (pausada?.pausado_motivo ? `<div class="aviso alerta">Rotina pausada: ${esc(pausada.pausado_motivo)}</div>` : "")
    + (!rot ? `<div class="aviso alerta">Sem rotina automática para este cliente: a peça só sai por pedido direto ao Hermes.</div>` : "")
    + (rot ? `<button class="btn chip" data-ver-rotina="${esc("j|" + rot.nome)}">Ver rotina de ${esc(a.nome)}</button>` : "");
}
function detalheUso(a) {
  const r = a.r;
  return dl([["Cliente", a.nome], ["Peça", r.peca || "—"], ["Concluída em", new Date(r.ts).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })],
    ["Imagens", r.imagens ?? "—"], ["Origem", r.auto ? "rotina automática" : "pedido"],
    ["Cota após a peça", `sessão ${r.sessao_pct ?? "—"}% · semana ${r.semanal_pct ?? "—"}%`]]);
}
function itemFluxo(a, d) {
  const extra = a.tipo === "prod" ? `post ${ddmm(a.post)}` : a.r.auto ? "rotina" : "pedido";
  return `<details class="fl-it ${a.estado}" data-k="${esc(a.k)}"${agAbertos.has(a.k) ? " open" : ""}>
    <summary><time${a.hora ? "" : ` title="sem rotina ativa"`}>${esc(a.hora || "—")}</time><span class="cl">${esc(a.nome)}</span>
      <span class="tit">${esc(a.titulo || "(sem tema)")}</span><span class="post">${esc(extra)}</span><span class="fl-st">${ESTADOS[a.estado]}</span></summary>
    <div class="fl-det">${a.tipo === "uso" ? detalheUso(a) : detalheProd(a, d)}</div></details>`;
}
function fluxo(d) {
  const { out, hoje } = atividades(d);
  const vis = out.filter(a => (agCliente === "todos" || a.cliente === agCliente) && passaEstado(a, agFiltro));
  let html = "";
  for (let i = -2; i < 7; i++) {
    const dia = new Date(hoje); dia.setDate(hoje.getDate() + i);
    const iso = isoDia(dia);
    const its = vis.filter(a => a.dia === iso).sort((a, b) => (a.hora || "99").localeCompare(b.hora || "99") || String(a.post || "").localeCompare(String(b.post || "")));
    if (i < 0 && !its.length) continue;          // dias passados só aparecem se tiverem peças concluídas
    if (i === 2) html += `<div class="fl-sep">Próximos dias</div>`;
    const sem = dia.toLocaleDateString("pt-BR", { weekday: "short" }).replace(".", "");
    const dm = dia.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
    const rot = i === -1 ? "Ontem" : i === 0 ? "Hoje" : i === 1 ? "Amanhã" : dia.toLocaleDateString("pt-BR", { weekday: "long" });
    const info = `${Math.abs(i) <= 1 ? sem + " · " : ""}${dm} · ${its.length ? `${its.length} atividade${its.length > 1 ? "s" : ""}` : "sem atividades"}`;
    html += `<div class="fl-dia ${i === 0 ? "hoje" : i < 0 ? "passado" : ""} ${its.length ? "" : "sem"}">
      <div class="fl-marco"><b>${esc(rot)}</b><small>${esc(info)}</small></div>
      ${its.length ? `<div class="fl-itens">${its.map(a => itemFluxo(a, d)).join("")}</div>` : ""}</div>`;
  }
  return html;
}
function renderAgenda() {
  if (!dados) return;
  $("#agfiltro").innerHTML = filtrosAgenda(dados);
  $("#semana").innerHTML = fluxo(dados);
}
$("#agfiltro").addEventListener("click", e => { const b = e.target.closest("button[data-f]"); if (b) { agFiltro = b.dataset.f; renderAgenda(); } });
$("#agfiltro").addEventListener("change", e => { if (e.target.id === "ag-cli") { agCliente = e.target.value; renderAgenda(); } });
$("#agenda").addEventListener("toggle", e => {
  const k = e.target.dataset && e.target.dataset.k; if (!k) return;
  e.target.open ? agAbertos.add(k) : agAbertos.delete(k);
}, true);
$("#agenda").addEventListener("click", e => {
  const b = e.target.closest("[data-ver-rotina]"); if (!b) return;
  const alvo = [...document.querySelectorAll("#jobs details.job")].find(x => x.dataset.k === b.dataset.verRotina);
  if (alvo) { alvo.open = true; alvo.scrollIntoView({ behavior: "smooth", block: "start" }); }
});
function cotaCard(d) {
  const c = d.cota || {}, lim = d.limites || {};
  if (!c.windows) return `<div class="ag-cotas"><div class="ag-nota alerta" style="border:0;padding:0"><i></i>Lendo a cota do ChatGPT… (atualiza a cada ~5 min)</div></div>`;
  const jan = Object.fromEntries((c.windows || []).map(w => [(w.label || "").toLowerCase().startsWith("sess") ? "sessao" : "semanal", w]));
  const hojeIso = new Date(d.agora).toISOString().slice(0, 10);
  const autoHoje = (d.uso || []).filter(r => (r.ts || "").startsWith(hojeIso) && r.auto).length;
  const renova = iso => iso ? new Date(iso).toLocaleString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "—";
  const bloco = (nome, w, limite, explic) => {
    if (!w) return "";
    const p = Number(w.used_percent || 0), cls = p >= limite ? "erro" : p >= limite - 15 ? "alerta" : "";
    return `<div class="ag-ind" title="Renova ${esc(dataHumana(w.resets_at))} · rotinas pausam em ${limite}% ${explic}">
      <div class="t">${nome}<b>${p.toFixed(0)}%</b></div>
      <div class="barra"><i class="${cls}" style="width:${Math.min(p, 100)}%"></i><b style="left:${limite}%" title="limite das rotinas"></b></div>
      <small>renova ${esc(renova(w.resets_at))}</small></div>`;
  };
  const s = Number(jan.sessao?.used_percent || 0), w = Number(jan.semanal?.used_percent || 0);
  const pausado = s >= lim.pausar_automatico_sessao_pct || w >= lim.pausar_automatico_semanal_pct || autoHoje >= lim.max_pecas_automaticas_por_dia;
  const maxAuto = Number(lim.max_pecas_automaticas_por_dia) || 0, pAuto = maxAuto ? Math.min(autoHoje / maxAuto * 100, 100) : 0;
  return `<div class="ag-cotas">
      ${bloco("Sessão (5 h)", jan.sessao, lim.pausar_automatico_sessao_pct, "")}
      ${bloco("Semana", jan.semanal, lim.pausar_automatico_semanal_pct, "(o resto fica para seus pedidos)")}
      <div class="ag-ind" title="plano ${esc(c.plan || "?")}${(c.details || []).length ? " · " + esc(c.details.join(" ")) : ""}">
        <div class="t">Peças automáticas hoje<b>${autoHoje} de ${esc(lim.max_pecas_automaticas_por_dia)}</b></div>
        <div class="barra"><i class="${autoHoje >= maxAuto ? "erro" : ""}" style="width:${pAuto}%"></i></div>
        <small>contagem diária · plano ${esc(c.plan || "?")}</small></div>
      <div class="ag-nota ${pausado ? "alerta" : ""}"><i></i>${pausado ? "<b>Rotinas automáticas pausadas pelo limite.</b> As peças continuam na fila e saem na próxima rotina (ainda 1 dia antes do post). Seus pedidos diretos continuam funcionando."
        : "<b>Rotinas liberadas.</b> Pedidos seus funcionam a qualquer hora; só recebem aviso se a cota passar de " + esc(lim.avisar_manual_pct) + "%."}</div>
    </div>`;
}
function disjuntorBanner(d) {
  if (!d.disjuntor) return "";
  return `<div class="faixa erro" style="margin-bottom:18px"><span class="ic"></span><div>
    <b>Disjuntor de segurança ligado desde ${esc(dataHumana(d.disjuntor.desde))}: rotinas automáticas pausadas</b>
    <span>Motivo: ${esc(d.disjuntor.motivo)}. Seus pedidos pelo Claude continuam funcionando. Depois de verificar, peça ao Hermes:
    "libera o disjuntor" (só é possível 15 min após o disparo).</span></div></div>`;
}
function segurancaCard(d) {
  const ok = d.vigia && (Date.now() - new Date(d.vigia).getTime()) < 5 * 60 * 1000;
  const cor = { DISJUNTOR: "erro", ROTINA: "alerta", LIBERADO: "ok" };
  const lista = (d.alertas || []).slice().reverse().slice(0, 10).map(a =>
    `<div class="aviso ${cor[a.nivel] || "alerta"}"><b>${esc(a.nivel)}</b> · ${esc(new Date(a.ts).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }))} — ${esc(a.motivo)} <span class="meta">→ ${esc(a.acao)}</span></div>`).join("");
  return `<div class="linhas">
      <div class="linha"><small>Vigia automático</small>${ok ? "✓ ativo" : "⚠ sem sinal"}<div class="rel">${d.vigia ? "última checagem " + relativo(new Date(d.vigia).getTime() - Date.now()) : "ainda não rodou"} · confere a cada minuto</div></div>
      <div class="linha"><small>Disjuntor geral</small>${d.disjuntor ? "LIGADO (rotinas pausadas)" : "desligado (normal)"}<div class="rel">loops, criação em massa, cota disparando</div></div>
      <div class="linha"><small>Limites por hora</small>${d.limites?.seguranca ? `${d.limites.seguranca.max_imagens_por_hora} imagens · ${d.limites.seguranca.max_pecas_por_hora} peças` : "100 imagens · 20 peças"}<div class="rel">por peça: até 8 renders/6 h · execução até 30 min</div></div>
    </div>${lista || `<div class="aviso ok">Nenhum alerta. Tudo dentro dos limites.</div>`}`;
}
function usoTabela(d) {
  const regs = (d.uso || []).slice().reverse().slice(0, 15);
  if (!regs.length) return `<div class="vazio">Nenhuma peça registrada ainda. Cada criação passa a aparecer aqui com a cota depois dela.</div>`;
  return `<div class="card"><table><thead><tr><th>Quando</th><th>Cliente</th><th>Peça</th><th>Imagens</th><th>Origem</th><th>Sessão</th><th>Semana</th></tr></thead><tbody>
    ${regs.map(r => `<tr><td>${esc(new Date(r.ts).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }))}</td><td>${esc(r.cliente)}</td>
      <td>${esc(r.peca)}</td><td>${esc(r.imagens)}</td><td>${r.auto ? "rotina" : "pedido"}</td><td>${r.sessao_pct ?? "—"}%</td><td>${r.semanal_pct ?? "—"}%</td></tr>`).join("")}
    </tbody></table></div>`;
}function cardJob(j, d) {
  const agora = new Date(d.agora).getTime();
  const falhou = j.falhas_seguidas > 0 || (j.ultimo_status && j.ultimo_status !== "ok");
  const chip = j.rodando ? `<span class="chip rodando">Produzindo agora</span>`
             : !j.ativo ? `<span class="chip pausado">Pausado</span>`
             : falhou ? `<span class="chip falha">Última execução falhou</span>`
             : `<span class="chip ativo">Ativo</span>`;
  const prox = j.proxima ? new Date(j.proxima).getTime() : null;
  const ult = j.ultima ? new Date(j.ultima).getTime() : null;
  let oQue;
  if (!j.cliente) oQue = `<div class="aviso ok">Instrução: ${esc(j.instrucao)}</div>`;
  else {
    const prods = (d.producoes || []).filter(p => p.cliente === j.cliente);
    const fmt = iso => { const [a, m, dd] = iso.split("-"); return `${dd}/${m}`; };
    oQue = prods.length
      ? `<div class="aviso ok"><b>Próximas criações (2 dias antes de cada post):</b><br>${prods.slice(0, 4).map(p =>
          `${fmt(p.dia_criacao)} → ${esc(p.serie || "")} — ${esc(p.tema)} <span class="meta">(post ${fmt(p.data_post)}${p.atrasada ? ", atrasada" : ""})</span>`).join("<br>")}
         <br><span class="meta">Cada peça vai para o Google Drive do cliente e é marcada como feita.</span></div>`
      : `<div class="aviso alerta"><b>Nenhuma peça na fila do cronograma.</b> A rotina roda todo dia, mas só produz quando houver post em 2 dias;
         sem peça, ela termina na hora sem gastar cota. Adicione peças ao cronograma (pelo menos 2 dias antes do post).</div>`;
  }  const janela = foraDaJanela(j.agenda)
    ? `<div class="aviso erro"><b>Fora da janela de criação (06:00–08:00).</b> Peça ao Hermes para mover esta rotina para uma vaga livre da manhã.</div>` : "";
  oQue += janela;
  const erro = falhou && j.ultimo_erro ? `<div class="aviso erro"><b>Erro da última execução:</b> ${esc(String(j.ultimo_erro).slice(0, 400))}</div>` : "";
  const execs = (j.execucoes || []).map(e => `<details><summary>${quando(e.data)} · resultado</summary><div class="leg" style="padding:0 14px 14px">${esc(e.resposta)}</div></details>`).join("");
  const k = "j|" + j.nome;
  return `<details class="job" data-k="${esc(k)}"${agAbertos.has(k) ? " open" : ""}>
    <summary class="topo-j"><h4>${esc(j.cliente_nome || j.nome)}</h4>${chip}<span class="meta">${esc(j.nome)}</span>
      <span class="meta prox">${j.ativo ? (prox ? "próxima " + esc(relativo(prox - agora)) : "sem próxima execução") : "pausado"}</span></summary>
    <div class="job-corpo">
    <div class="linhas">
      <div class="linha"><small>Quando roda</small>${esc(cronHumano(j.agenda))}
        <div class="rel">${j.tolerancia_min ? `se a fila atrasar, começa até ${tolAte(j.agenda, j.tolerancia_min)}` : "na fila da manhã"}</div></div>
      <div class="linha"><small>Próxima execução</small>${j.ativo ? esc(dataHumana(j.proxima)) : "pausado"}
        ${prox && j.ativo ? `<div class="rel">${relativo(prox - agora)}</div>` : ""}</div>
      <div class="linha"><small>Última execução</small>${ult ? esc(dataHumana(j.ultima)) : "ainda não rodou"}
        ${ult ? `<div class="rel">${relativo(ult - agora)} · ${j.ultimo_status === "ok" ? "✓ concluída" : "✗ " + esc(j.ultimo_status || "")}</div>` : ""}</div>
      <div class="linha"><small>Como produz</small>Skill ${esc((j.skills || []).join(", "))}<div class="rel">Modelo ${esc(j.modelo || "padrão")} (fixado)</div></div>
    </div>
    ${oQue}${erro}
    ${j.pausado_motivo ? `<div class="aviso alerta">Pausado: ${esc(j.pausado_motivo)}</div>` : ""}
    <div class="instr">Instrução da rotina: “${esc(j.instrucao)}”</div>
    ${execs ? `<h3 class="sub" style="margin-top:16px">Últimas execuções</h3>${execs}` : ""}
  </div></details>`;
}
