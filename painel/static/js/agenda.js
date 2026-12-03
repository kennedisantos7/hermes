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
/* ---------- agenda de conteúdo: Lista · Semana · Mês ---------- */
const agLS = (k, padrao) => { try { return localStorage.getItem(k) || padrao; } catch (e) { return padrao; } };
let agFiltro = "todas", agCliente = "todos", agTipo = "todos", agData = "criacao";
let agModo = agLS("ag-modo", "semana"); if (!["lista", "semana", "mes"].includes(agModo)) agModo = "semana";
let agRef = null, agSel = null, agMenu = false, agArea = "agenda";   // agRef: dia âncora (ISO) da navegação; null = hoje
const agAbertos = new Set();                      // itens expandidos continuam abertos na atualização automática
const ESTADOS = { concluida: "Concluída", programada: "Programada", execucao: "Em execução", atrasada: "Atrasada", falha: "Falha" };
const FILTROS = [["todas", "Todas"], ["programadas", "Programadas"], ["concluidas", "Concluídas"], ["atrasadas", "Atrasadas"]];
const TIPOS = [["todos", "Todos"], ["prod", "Criação programada"], ["rotina", "Peça feita por rotina"], ["pedido", "Peça feita por pedido"]];
const DATAS = [["criacao", "Dia da criação"], ["post", "Dia do post"]];
const MODOS = [["lista", "Lista"], ["semana", "Semana"], ["mes", "Mês"]];
const passaTipo = (a, t) => t === "todos" || (t === "prod" ? a.tipo === "prod" : a.tipo === "uso" && (t === "rotina") === !!a.r.auto);
const agFiltrosAtivos = () => (agFiltro !== "todas") + (agTipo !== "todos") + (agData !== "criacao");
const isoDia = dt => `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
const ddmm = iso => { const [, m, dd] = String(iso || "").split("-"); return dd ? `${dd}/${m}` : "—"; };
const dataCurta = iso => iso ? new Date(iso + "T12:00:00").toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit" }) : "—";
const jobFalhou = j => !!j && (j.falhas_seguidas > 0 || (j.ultimo_status && j.ultimo_status !== "ok"));
const dl = campos => `<dl>${campos.map(([t, v]) => `<div><dt>${esc(t)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>`;
const passaEstado = (a, f) => f === "todas" || (f === "programadas" ? a.estado === "programada" || a.estado === "execucao"
                              : f === "concluidas" ? a.estado === "concluida" : a.estado === "atrasada");
function atividades(d) {                          // produções pendentes + peças concluídas (cada visão recorta o seu período)
  const hoje = new Date(d.agora); hoje.setHours(0, 0, 0, 0);
  const hojeIso = isoDia(hoje);
  const nomes = Object.fromEntries(d.clientes.map(c => [c.slug, c.nome]));
  const out = [];
  (d.producoes || []).forEach(p => {
    const j = d.jobs.find(x => x.cliente === p.cliente && x.ativo), ehHoje = p.dia_criacao === hojeIso;
    const estado = j && j.rodando && ehHoje ? "execucao" : ehHoje && jobFalhou(j) ? "falha" : p.atrasada ? "atrasada" : "programada";
    const hc = horaDoJob(d, p.cliente), porPost = agData === "post";   // filtro Data: posiciona pelo dia da criação ou do post
    out.push({ tipo: "prod", dia: porPost ? p.data_post : p.dia_criacao, hora: porPost ? null : hc, hc, cliente: p.cliente, nome: p.cliente_nome,
               titulo: p.tema, post: p.data_post, estado, job: j, p, k: `p|${p.cliente}|${p.data_post}|${p.tema}` });
  });
  (d.uso || []).forEach(r => {
    const dt = new Date(r.ts); if (isNaN(dt)) return;
    out.push({ tipo: "uso", dia: isoDia(dt), hora: dt.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }), cliente: r.cliente,
               nome: nomes[r.cliente] || r.cliente, titulo: r.peca, estado: "concluida", r, k: `u|${r.ts}|${r.cliente}|${r.peca}` });
  });
  return { out, hoje };
}
const somaDias = (dt, n) => { const x = new Date(dt); x.setDate(x.getDate() + n); return x; };
const iniSemana = dt => somaDias(dt, -((dt.getDay() + 6) % 7));          // semana de segunda a domingo
const agOrdem = (a, b) => (a.hora || "99").localeCompare(b.hora || "99") || String(a.post || "").localeCompare(String(b.post || ""));
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
function agPeriodo(hoje) {
  const ref = agRef ? new Date(agRef + "T00:00:00") : new Date(hoje);
  if (agModo === "semana") { const ini = iniSemana(ref); return { ini, fim: somaDias(ini, 6), ref }; }
  if (agModo === "mes") {
    const ini = iniSemana(new Date(ref.getFullYear(), ref.getMonth(), 1));
    const fim = somaDias(iniSemana(new Date(ref.getFullYear(), ref.getMonth() + 1, 0)), 6);
    return { ini, fim, ref, mes: ref.getMonth() };
  }
  return { ini: somaDias(hoje, -2), fim: null, ref };                   // lista: concluídas recentes + tudo que vem pela frente
}
function agTitulo(per) {
  if (agModo === "lista") return "Próximas publicações";
  if (agModo === "mes") return cap(per.ref.toLocaleDateString("pt-BR", { month: "long", year: "numeric" }));
  const m = dt => dt.toLocaleDateString("pt-BR", { month: "short" }).replace(".", "");
  const { ini, fim } = per;
  return `${ini.getDate()}${ini.getMonth() !== fim.getMonth() ? " " + m(ini) : ""} – ${fim.getDate()} ${m(fim)} ${fim.getFullYear()}`;
}
function rotuloDia(iso, hoje) {
  const dia = new Date(iso + "T12:00:00"), dif = Math.round((new Date(iso + "T00:00:00") - hoje) / 864e5);
  const dm = dia.toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit" }).replace(".", "");
  return (dif === 0 ? "Hoje · " : dif === 1 ? "Amanhã · " : dif === -1 ? "Ontem · " : "") + dm;
}
function agBarra(per, cont, nJobs) {
  const nf = agFiltrosAtivos();
  const nav = agModo === "lista" ? "" : `<div class="ag-setas"><button type="button" class="ag-ic" data-ag-nav="-1" aria-label="Período anterior">‹</button>
    <button type="button" class="ag-bt" data-ag-nav="0">Hoje</button><button type="button" class="ag-ic" data-ag-nav="1" aria-label="Próximo período">›</button></div>`;
  return `<div class="ag-nav">${nav}<h3 class="ag-per">${esc(agTitulo(per))}</h3></div>
    <div class="ag-acoes">
      <div class="ag-filtro-w"><button type="button" class="ag-bt${nf ? " on" : ""}" data-ag-menu aria-expanded="${agMenu}">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h16M7 12h10M10 18h4"/></svg>Filtros${nf ? `<span>${nf}</span>` : ""}</button>
        ${agMenu ? agMenuHtml(cont, nf) : ""}</div>
      <div class="ag-seg" role="tablist">${MODOS.map(([m, r]) => `<button type="button" data-ag-modo="${m}" class="${m === agModo ? "on" : ""}">${r}</button>`).join("")}</div>
      <button type="button" class="ag-bt" data-ag-area="rotinas" title="Rotinas automáticas desta empresa">Rotinas<span>${nJobs}</span></button>
    </div>`;
}
function agMenuHtml(cont, nf) {
  const grupo = (tit, chave, ops, atual, num) => `<div class="ag-mg"><small>${tit}</small>${ops.map(([v, r]) =>
    `<button type="button" data-ag-f="${chave}" data-v="${v}" class="${v === atual ? "on" : ""}"><i></i>${r}${num ? `<span>${num[v]}</span>` : ""}</button>`).join("")}</div>`;
  return `<div class="ag-menu">${grupo("Status", "status", FILTROS, agFiltro, cont)}${grupo("Tipo", "tipo", TIPOS, agTipo)}${grupo("Data", "data", DATAS, agData)}
    <p class="ag-mnota">A criação acontece 2 dias antes de cada post.</p>
    ${nf ? `<button type="button" class="ag-limpar" data-ag-limpar>Limpar filtros</button>` : ""}</div>`;
}
function detalheProd(a, d) {
  const j = a.job, agora = new Date(d.agora).getTime();
  const pausada = j ? null : d.jobs.find(x => x.cliente === a.cliente);
  const campos = [["Cliente", a.nome], ["Peça", [a.p.serie, a.titulo].filter(Boolean).join(" — ") || "—"],
    ["Criação", dataCurta(a.p.dia_criacao) + (a.hc ? " às " + a.hc : "")], ["Postagem", dataCurta(a.post)],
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
/* itens compactos: horário, título e status; o resto aparece no painel de detalhes ao clicar */
const agHora = a => esc(a.hora || (a.tipo === "prod" && agData === "post" ? "post" : "—"));
const agDica = a => esc(`${a.titulo || "(sem tema)"} · ${ESTADOS[a.estado]}${a.tipo === "prod" ? " · post " + ddmm(a.post) : ""}`);
function agEv(a) {
  return `<button type="button" class="ag-ev ${a.estado}${agSel === a.k ? " sel" : ""}" data-ag-ev="${esc(a.k)}" title="${agDica(a)}">
    <span class="ev-l"><time>${agHora(a)}</time><span class="ev-st"><i></i>${ESTADOS[a.estado]}</span></span>
    <span class="ev-tit">${esc(a.titulo || "(sem tema)")}</span></button>`;
}
function agEvMini(a) {
  return `<button type="button" class="ag-ev mini ${a.estado}${agSel === a.k ? " sel" : ""}" data-ag-ev="${esc(a.k)}" title="${agDica(a)}">
    <i></i><time>${agHora(a)}</time><span class="ev-tit">${esc(a.titulo || "(sem tema)")}</span></button>`;
}
function agLinha(a) {
  const extra = a.tipo === "prod" ? (agData === "post" ? `criação ${ddmm(a.p.dia_criacao)}` : `post ${ddmm(a.post)}`) : a.r.auto ? "rotina" : "pedido";
  return `<button type="button" class="ag-ln ${a.estado}${agSel === a.k ? " sel" : ""}" data-ag-ev="${esc(a.k)}">
    <time>${agHora(a)}</time><span class="ev-tit">${esc(a.titulo || "(sem tema)")}</span><span class="ln-x">${esc(extra)}</span>
    <span class="ev-st"><i></i>${ESTADOS[a.estado]}</span></button>`;
}
function agSemana(vis, per, hoje) {
  const hojeIso = isoDia(hoje);
  let h = "";
  for (let i = 0; i < 7; i++) {
    const dia = somaDias(per.ini, i), iso = isoDia(dia);
    const its = vis.filter(a => a.dia === iso).sort(agOrdem);
    const sem = dia.toLocaleDateString("pt-BR", { weekday: "short" }).replace(".", "");
    h += `<div class="ag-col${iso === hojeIso ? " hoje" : iso < hojeIso ? " passado" : ""}${its.length ? "" : " livre"}">
      <div class="ag-col-cab"><span>${esc(sem)}</span><b>${dia.getDate()}</b>${its.length ? `<small>${its.length}</small>` : ""}</div>
      <div class="ag-col-its">${its.map(agEv).join("") || `<span class="ag-livre">Sem publicações</span>`}</div></div>`;
  }
  return `<div class="ag-semana">${h}</div>`;
}
function agMes(vis, per, hoje) {
  const hojeIso = isoDia(hoje);
  let h = "";
  for (let dia = new Date(per.ini); dia <= per.fim; dia = somaDias(dia, 1)) {
    const iso = isoDia(dia), its = vis.filter(a => a.dia === iso).sort(agOrdem);
    h += `<div class="ag-cel${dia.getMonth() !== per.mes ? " fora" : ""}${iso === hojeIso ? " hoje" : ""}${its.length ? "" : " livre"}">
      <button type="button" class="ag-cel-n" data-ag-dia="${iso}" title="Ver a semana">${dia.getDate()}</button>
      ${its.slice(0, 3).map(agEvMini).join("")}
      ${its.length > 3 ? `<button type="button" class="ag-mais" data-ag-dia="${iso}">+${its.length - 3} mais</button>` : ""}</div>`;
  }
  const nomes = ["seg", "ter", "qua", "qui", "sex", "sáb", "dom"];
  return `<div class="ag-mes"><div class="ag-mes-cab">${nomes.map(n => `<span>${n}</span>`).join("")}</div><div class="ag-mes-grade">${h}</div></div>`;
}
function agLista(vis, hoje) {
  const its = vis.slice().sort((a, b) => a.dia.localeCompare(b.dia) || agOrdem(a, b));
  if (!its.length) return "";
  const hojeIso = isoDia(hoje), dias = [...new Set(its.map(a => a.dia))];
  return `<div class="ag-lista">${dias.map(iso => { const g = its.filter(a => a.dia === iso);
    return `<div class="ag-grupo${iso === hojeIso ? " hoje" : ""}"><div class="ag-grupo-cab"><b>${esc(rotuloDia(iso, hoje))}</b><small>${g.length}</small></div>
      ${g.map(agLinha).join("")}</div>`; }).join("")}</div>`;
}
function agDetalhe(todos, d) {
  const a = agSel && todos.find(x => x.k === agSel);
  if (!a) { agSel = null; return ""; }
  const origem = a.tipo === "prod" ? "Criação programada" : a.r.auto ? "Peça feita por rotina" : "Peça feita por pedido";
  return `<div class="ag-det-cab"><span class="ev-st ${a.estado}"><i></i>${ESTADOS[a.estado]}</span>
      <button type="button" class="ag-ic" data-ag-fechar aria-label="Fechar detalhes">×</button></div>
    <h3>${esc(a.titulo || "(sem tema)")}</h3><p class="ag-det-sub">${esc(a.nome)} · ${origem}</p>
    <div class="fl-det">${a.tipo === "uso" ? detalheUso(a) : detalheProd(a, d)}</div>`;
}
function renderAgenda() {
  if (!dados) return;
  const d = dados, { out, hoje } = atividades(d);
  // a empresa é escolhida no topo da aba Empresas (empresas.js define agCliente)
  const daEmp = out.filter(a => agCliente === "todos" || a.cliente === agCliente);
  const per = agPeriodo(hoje), iniIso = isoDia(per.ini), fimIso = per.fim ? isoDia(per.fim) : "9999-12-31";
  const noPer = daEmp.filter(a => passaTipo(a, agTipo) && a.dia && a.dia >= iniIso && a.dia <= fimIso);
  const cont = Object.fromEntries(FILTROS.map(([f]) => [f, noPer.filter(a => passaEstado(a, f)).length]));
  const vis = noPer.filter(a => passaEstado(a, agFiltro));
  const nJobs = d.jobs.filter(j => j.cliente && j.cliente === agCliente).length;
  const rot = agArea === "rotinas";
  $("#agenda").classList.toggle("rot", rot);
  $("#agbarra").innerHTML = rot
    ? `<div class="ag-nav"><button type="button" class="ag-bt" data-ag-area="agenda">‹ Agenda</button><h3 class="ag-per">Rotinas automáticas</h3></div>`
    : agBarra(per, cont, nJobs);
  const vazio = vis.length ? "" : `<div class="ag-vazio">Nenhuma publicação ${agFiltrosAtivos() ? "com esses filtros " : ""}${agModo === "lista" ? "programada" : "neste período"}.</div>`;
  $("#semana").innerHTML = (agModo === "semana" ? agSemana(vis, per, hoje) : agModo === "mes" ? agMes(vis, per, hoje) : agLista(vis, hoje)) + vazio;
  const det = rot ? "" : agDetalhe(daEmp, d);
  $("#agDet").innerHTML = det;
  $("#agDet").classList.toggle("aberto", !!det);
}
$("#agenda").addEventListener("toggle", e => {
  const k = e.target.dataset && e.target.dataset.k; if (!k) return;
  e.target.open ? agAbertos.add(k) : agAbertos.delete(k);
}, true);
$("#agenda").addEventListener("click", e => {
  const b = e.target.closest("[data-ver-rotina],[data-ag-nav],[data-ag-modo],[data-ag-menu],[data-ag-f],[data-ag-limpar],[data-ag-ev],[data-ag-fechar],[data-ag-area],[data-ag-dia]");
  if (!b) return;
  const ds = b.dataset;
  if (ds.verRotina !== undefined) {                // abre a área de Rotinas já na rotina da empresa
    agArea = "rotinas"; agSel = null; agMenu = false; renderAgenda();
    const alvo = [...document.querySelectorAll("#jobs details.job")].find(x => x.dataset.k === ds.verRotina);
    if (alvo) { alvo.open = true; alvo.scrollIntoView({ behavior: "smooth", block: "start" }); }
    return;
  }
  if ("agNav" in ds) {
    const n = Number(ds.agNav);
    if (!n) agRef = null;
    else {
      const ref = agRef ? new Date(agRef + "T00:00:00") : (() => { const h = new Date(dados.agora); h.setHours(0, 0, 0, 0); return h; })();
      if (agModo === "mes") ref.setMonth(ref.getMonth() + n, 1); else ref.setDate(ref.getDate() + 7 * n);
      agRef = isoDia(ref);
    }
  } else if ("agModo" in ds) { agModo = ds.agModo; agMenu = false; try { localStorage.setItem("ag-modo", agModo); } catch (err) {} }
  else if ("agMenu" in ds) agMenu = !agMenu;
  else if ("agF" in ds) { if (ds.agF === "status") agFiltro = ds.v; else if (ds.agF === "tipo") agTipo = ds.v; else agData = ds.v; }
  else if ("agLimpar" in ds) { agFiltro = "todas"; agTipo = "todos"; agData = "criacao"; }
  else if ("agEv" in ds) agSel = agSel === ds.agEv ? null : ds.agEv;
  else if ("agFechar" in ds) agSel = null;
  else if ("agArea" in ds) { agArea = ds.agArea; agMenu = false; agSel = null; window.scrollTo({ top: 0 }); }
  else if ("agDia" in ds) { agRef = ds.agDia; agModo = "semana"; try { localStorage.setItem("ag-modo", agModo); } catch (err) {} }
  renderAgenda();
});
document.addEventListener("click", e => {          // fecha o menu de filtros ao clicar fora dele
  if (agMenu && !e.target.closest(".ag-filtro-w")) { agMenu = false; renderAgenda(); }
});
document.addEventListener("keydown", e => {
  if (e.key !== "Escape" || (!agMenu && !agSel)) return;
  if (agMenu) agMenu = false; else agSel = null;
  renderAgenda();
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
