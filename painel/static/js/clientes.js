/* ---------- visão geral ---------- */
function cardCliente(c) {
  const feitos = c.cronograma.filter(r => statusClasse(r.Status) === "feito").length;
  const pend = c.cronograma.filter(r => statusClasse(r.Status) === "pendente");
  const prox = pend[0];
  const linhas = c.cronograma.map(r => `<tr><td>${esc(r.Data)}</td><td>${esc(r["Série"] || r.Formato)}</td>
      <td>${esc(r.Tema)}</td><td><span class="st ${statusClasse(r.Status)}">${esc(r.Status)}</span></td></tr>`).join("");
  return `<div class="card">
    <div class="cab">${c.logo ? `<img src="${arq(c.logo)}" alt="">` : ""}
      <div><div class="nome">${esc(c.nome)}</div><div class="meta">${esc(c.slug)} · ${esc(c.formato)}</div></div>
      <div class="cores">${c.cores.map(x => `<span style="background:${esc(x)}"></span>`).join("")}</div></div>
    <div class="num"><div><b>${feitos}</b>feitas</div><div><b>${pend.length}</b>na fila</div><div><b>${c.saidas.length}</b>produzidas</div></div>
    ${prox ? `<div class="meta" style="margin-bottom:10px">Próxima: <b>${esc(prox.Data)}</b> — ${esc(prox.Tema)}</div>`
           : `<div class="meta" style="margin-bottom:10px;color:var(--alerta)">Nada na fila: adicione peças ao cronograma.</div>`}
    ${linhas ? `<div class="tab-wrap"><table><thead><tr><th>Data</th><th>Série</th><th>Tema</th><th>Status</th></tr></thead><tbody>${linhas}</tbody></table></div>`
             : `<div class="vazio">Sem cronograma</div>`}
  </div>`;
}

/* ================= Hermes Canvas — aba Clientes =================
   Canvas próprio em JS puro (o painel não tem build/npm, então nada de React Flow/tldraw/Konva).
   Quadros de cliente = empresas reais (dados.clientes; indicadores e cronograma só leitura, vindos do Hermes).
   Notas, textos, comentários, conexões, grupos, posições e cores ficam em ~/criativos/painel/canvas.json (/api/canvas). */
const HC_CATS = [["ideias", "Ideias", "lampada"], ["fila", "Na fila", "lista"], ["producao", "Em produção", "lapis"], ["publicado", "Publicado", "ok"]];
const HC_CAT_NOME = Object.fromEntries(HC_CATS.map(c => [c[0], c[1]]));
const HC_NOTA_CORES = { menta: "#8fe3b8", ambar: "#f4cf7c", azul: "#a5cdfb", lilas: "#cdbcfc", rosa: "#f7b6d4", cinza: "#d3d9e1" };
const HC_CAT_COR = { ideias: "menta", fila: "ambar", producao: "azul", publicado: "menta" };
const HC_Q_CORES = ["#22c55e", "#22d3ee", "#a78bfa", "#facc15", "#a3e635", "#f472b6", "#fb923c", "#94a3b8"];
const HC_TXT_CORES = { claro: "#eef0f5", verde: "#4ade80", amarelo: "#facc15", ciano: "#22d3ee", rosa: "#f472b6" };
const HC_GR_CORES = ["#f472b6", "#60a5fa", "#fbbf24", "#a78bfa", "#34d399", "#fb923c"];
const HC_CON = [["seta", "Seta (sequência)"], ["linha", "Linha simples"], ["tracejada", "Relacionado"], ["dupla", "Mão dupla"], ["dependencia", "Dependência"]];
const HC_TIPOS = ["Post", "Carrossel", "Imagem", "Reels", "Story", "Campanha", "Telão", "Outro"];
const HC_FERR = [["sel", "Selecionar", "cursor", "V"], ["nota", "Nota adesiva", "nota", "N"], ["texto", "Texto", "texto", "T"], ["con", "Conector", "con", "C"],
                 ["quadro", "Quadro", "quadro", "F"], ["coment", "Comentário", "coment", "M"]];
const HCI = {
  cursor: '<path d="M5 3l14 8-6.2 1.6L10 19z"/>',
  nota: '<path d="M4 4h16v10l-6 6H4z"/><path d="M14 20v-6h6"/>',
  texto: '<path d="M5 7V4h14v3"/><path d="M12 4v16"/><path d="M9 20h6"/>',
  con: '<circle cx="6" cy="18" r="2.2"/><circle cx="18" cy="6" r="2.2"/><path d="M7.6 16.4 16.4 7.6"/>',
  quadro: '<rect x="3" y="3" width="18" height="18" rx="2.5"/><path d="M3 12h18M12 3v18"/>',
  coment: '<path d="M21 12a8 8 0 0 1-11.5 7.2L4 21l1.8-5.5A8 8 0 1 1 21 12z"/>',
  mais: '<path d="M12 5v14M5 12h14"/>', menos: '<path d="M5 12h14"/>',
  ajustar: '<path d="M4 9V5a1 1 0 0 1 1-1h4M15 4h4a1 1 0 0 1 1 1v4M20 15v4a1 1 0 0 1-1 1h-4M9 20H5a1 1 0 0 1-1-1v-4"/>',
  mapa: '<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2z"/><path d="M9 4v14M15 6v14"/>',
  desfazer: '<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>',
  refazer: '<path d="m15 14 5-5-5-5"/><path d="M20 9H9a5 5 0 0 0 0 10h3"/>',
  pessoaMais: '<circle cx="9" cy="8" r="4"/><path d="M2 21a7 7 0 0 1 14 0"/><path d="M19 8v6M16 11h6"/>',
  busca: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  sino: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
  ok: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
  relogio: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  play: '<circle cx="12" cy="12" r="9"/><path d="m10 8 6 4-6 4z"/>',
  lampada: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>',
  lista: '<path d="M9 6h12M9 12h12M9 18h12"/><path d="M4 6h.01M4 12h.01M4 18h.01"/>',
  lapis: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  chev: '<path d="m6 9 6 6 6-6"/>', chevUp: '<path d="m18 15-6-6-6 6"/>',
  tres: '<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',
  lixo: '<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/>',
  copiar: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>',
  grupo: '<rect x="3" y="3" width="8" height="8" rx="1"/><rect x="13" y="13" width="8" height="8" rx="1"/><path d="M11 7h4a2 2 0 0 1 2 2v4"/>',
  desagrupar: '<rect x="3" y="3" width="8" height="8" rx="1" stroke-dasharray="2 2"/><rect x="13" y="13" width="8" height="8" rx="1" stroke-dasharray="2 2"/>',
  alEsq: '<path d="M4 3v18"/><rect x="8" y="6" width="12" height="4" rx="1"/><rect x="8" y="14" width="7" height="4" rx="1"/>',
  alTopo: '<path d="M3 4h18"/><rect x="6" y="8" width="4" height="12" rx="1"/><rect x="14" y="8" width="4" height="7" rx="1"/>',
  alCentro: '<path d="M12 3v18"/><rect x="5" y="6" width="14" height="4" rx="1"/><rect x="8" y="14" width="8" height="4" rx="1"/>',
  alMeio: '<path d="M3 12h18"/><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="8" width="4" height="8" rx="1"/>',
  distH: '<path d="M3 4v16M21 4v16"/><rect x="9" y="7" width="6" height="10" rx="1"/>',
  distV: '<path d="M4 3h16M4 21h16"/><rect x="7" y="9" width="10" height="6" rx="1"/>',
  grade: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  seta: '<path d="M4 12h15"/><path d="m14 7 5 5-5 5"/>', linha: '<path d="M4 12h16"/>',
  tracejada: '<path d="M3 12h3M9 12h3M15 12h3"/><path d="m17 8 4 4-4 4"/>',
  dupla: '<path d="M4 12h16"/><path d="m8 8-4 4 4 4M16 8l4 4-4 4"/>',
  dependencia: '<path d="M4 12h14" stroke-dasharray="3 3"/><path d="m14 7 5 5-5 5"/>',
  inverter: '<path d="M7 7h13l-3-3M17 17H4l3 3"/>',
  check: '<path d="m5 12 5 5 9-10"/>', alerta: '<path d="M12 7v6M12 17v.01"/>',
};
const hci = (k, w = 1.8) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${HCI[k] || ""}</svg>`;
const hcLS = k => { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } };
const hcLSset = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
const HC_CEL = matchMedia("(max-width: 900px)").matches;
const HC = {
  S: { quadros: [], notas: [], textos: [], comentarios: [], conexoes: [] }, versao: 0, carregado: false,
  vp: { x: 110, y: 40, z: .8 }, vpSalvo: false, ajustado: false,
  ferr: "sel", vista: hcLS("hc-vista") || (HC_CEL ? "kanban" : "canvas"), mini: hcLS("hc-mini") ?? !HC_CEL,
  sel: new Set(), conSel: null, conDe: null, conPt: null, arrasto: null, editando: false, renderPend: false,
  undo: [], redo: [], sujo: false, salvando: false, falhas: 0, timer: 0, status: "", salvoEm: 0, por: "",
  busca: "", buscaI: 0, kbCli: "todos", kbCron: true, tlIni: null, espaco: false, cronCache: null,
};
(() => { const v = hcLS("hc-vp"); if (v && [v.x, v.y, v.z].every(Number.isFinite) && v.z > .1 && v.z < 3) { HC.vp = v; HC.vpSalvo = true; } })();
if (!["canvas", "kanban", "timeline"].includes(HC.vista)) HC.vista = "canvas";

/* ---------- utilidades ---------- */
const hcNum = v => Number.isFinite(+v) ? +v : 0;
const hcId = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const hcClientes = () => dados?.clientes || [];
const hcCli = slug => (slug && hcClientes().find(c => c.slug === slug)) || null;
const hcQ = id => HC.S.quadros.find(q => q.id === id) || null;
const hcNota = id => HC.S.notas.find(n => n.id === id) || null;
const HC_LISTAS = [["quadros", "quadro"], ["notas", "nota"], ["textos", "texto"], ["comentarios", "coment"]];
function hcAchar(id) { for (const [k, t] of HC_LISTAS) { const o = HC.S[k].find(x => x.id === id); if (o) return { tipo: t, o, k }; } return null; }
const hcLivre = a => !!a && (a.tipo !== "nota" || !a.o.quadro);          // elemento solto no canvas (tem x/y próprios)
const hcQVisivel = q => !!q && (q.tipo === "livre" || !!hcCli(q.slug));   // quadro de empresa removida fica guardado, mas oculto
const hcSnap = () => JSON.stringify(HC.S);
const hcGrid = v => Math.round(v / 10) * 10;
const hcHoje = () => new Date().toLocaleDateString("sv-SE");
const hcDia = (iso, k) => { const [y, m, d] = iso.split("-").map(Number); return new Date(y, m - 1, d + k).toLocaleDateString("sv-SE"); };
const hcISO = s => /^\d{4}-\d{2}-\d{2}$/.test(String(s || "")) ? String(s) : "";
const hcDM = s => /^\d{4}-\d{2}-\d{2}/.test(String(s || "")) ? `${s.slice(8, 10)}/${s.slice(5, 7)}` : String(s || "");
const hcCatOk = c => HC_CAT_NOME[c] ? c : "ideias";
const hcCorQ = q => HC_Q_CORES.includes(q?.cor) ? q.cor : HC_Q_CORES[0];
const hcCorNota = n => HC_NOTA_CORES[n.cor] || HC_NOTA_CORES[HC_CAT_COR[hcCatOk(n.cat)]];
const hcGrCor = g => HC_GR_CORES[[...String(g)].reduce((s, c) => s + c.charCodeAt(0), 0) % HC_GR_CORES.length];
const hcNotaCli = n => { const q = n.quadro && hcQ(n.quadro); return q?.tipo === "cliente" ? q.slug : (n.cliente || ""); };
const hcEl = id => $("#hcItens")?.querySelector(`[data-id="${CSS.escape(id)}"]`) || null;
function hcRel(ms) {
  const s = (Date.now() - ms) / 1000;
  return s < 50 ? "agora" : s < 3600 ? `há ${Math.round(s / 60)} min` : s < 43200 ? "às " + new Date(ms).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : "em " + quando(ms / 1000);
}
function hcNormalizar(d) {
  const S = { quadros: [], notas: [], textos: [], comentarios: [], conexoes: [] };
  for (const k of Object.keys(S)) if (Array.isArray(d?.[k])) S[k] = d[k].filter(x => x && typeof x === "object" && typeof x.id === "string");
  S.notas.forEach(n => { n.cat = hcCatOk(n.cat); if (n.quadro && !S.quadros.some(q => q.id === n.quadro)) n.quadro = null; });
  return S;
}
function hcCron() {   // itens reais do cronograma (só leitura): pendente → Na fila, feito → Publicado, outro → Em produção
  if (HC.cronCache) return HC.cronCache;
  const out = [];
  hcClientes().forEach(c => (c.cronograma || []).forEach((r, i) => {
    const s = statusClasse(r.Status), data = hcISO((r.Data || "").slice(0, 10));
    out.push({ cron: true, slug: c.slug, i, titulo: r.Tema || "(sem tema)", tipo: r["Série"] || r.Formato || "", data, dataTxt: r.Data || "", status: r.Status || "",
               cat: s === "feito" ? "publicado" : s === "pendente" ? "fila" : "producao" });
  }));
  return HC.cronCache = out;
}
function hcAtividade(c) {
  const em7 = hcDia(hcHoje(), 7), ha7 = Date.now() / 1000 - 7 * 86400;
  const pend = (c.cronograma || []).filter(r => statusClasse(r.Status) === "pendente");
  if ((c.saidas || []).some(s => s.data >= ha7)) return ["on", "Ativo: peça produzida nos últimos 7 dias"];
  if (pend.some(r => { const d = hcISO((r.Data || "").slice(0, 10)); return d && d <= em7; })) return ["on", "Ativo: post previsto nos próximos 7 dias"];
  return pend.length ? ["fila", "Com peças na fila do cronograma"] : ["", "Sem atividade recente"];
}
function hcGarantir() {   // todo cliente cadastrado ganha um quadro (sem apagar nada do que já existe)
  const S = HC.S, cls = hcClientes(); if (!cls.length) return;
  const vazio = !S.quadros.length;
  const fundo = vazio ? 0 : Math.max(...S.quadros.map(q => hcNum(q.y) + (q.recolhido ? 130 : hcNum(q.h) || 330))) + 90;
  let k = 0;
  cls.forEach((c, i) => {
    if (S.quadros.some(q => q.tipo === "cliente" && q.slug === c.slug)) return;
    const j = vazio ? i : k++, lin = Math.floor(j / 2), col = j % 2;
    S.quadros.push({ id: "q-" + c.slug, tipo: "cliente", slug: c.slug, x: col * 800 + (lin % 2 ? 50 : 0), y: fundo + lin * 410, w: 720, h: 330,
                     cor: HC_Q_CORES[S.quadros.length % 6], recolhido: false });
  });
}

/* ---------- alterações, desfazer/refazer e salvamento automático ---------- */
function hcConfirmar(antes) {
  if (hcSnap() === antes) return false;
  HC.undo.push(antes); if (HC.undo.length > 80) HC.undo.shift(); HC.redo = []; hcSujo(); return true;
}
function hcMudar(fn, render = true) { const antes = hcSnap(); fn(); hcConfirmar(antes); if (render) hcRender(); }
function hcDesfazer(refazer) {
  const de = refazer ? HC.redo : HC.undo, para = refazer ? HC.undo : HC.redo; if (!de.length) return;
  para.push(hcSnap()); HC.S = JSON.parse(de.pop()); HC.sel.clear(); HC.conSel = null; hcSujo(); hcRender();
}
function hcRascunho() { hcLSset("hc-rascunho", { base: HC.versao, ts: Date.now(), dados: HC.S }); }
function hcSujo() {
  HC.sujo = true; if (HC.status === "ok") HC.status = "";
  hcRascunho();
  if (!HC.salvando) { clearTimeout(HC.timer); HC.timer = setTimeout(hcSalvar, HC.status === "erro" ? 4000 : 1200); }
  hcStatus();
}
async function hcSalvar() {
  clearTimeout(HC.timer);
  if (!HC.sujo || HC.salvando) return;
  if (!P.logado) { HC.status = "local"; return hcStatus(); }           // fica no navegador até alguém entrar
  HC.salvando = true; hcStatus();
  const enviado = hcSnap(); let proxima = 0;
  try {
    const r = await fetch("/api/canvas", { method: "POST", headers: { "Content-Type": "application/json", "X-Painel": "1" },
                                           body: `{"base":${HC.versao},"dados":${enviado}}` });
    const j = await r.json().catch(() => ({}));
    if (r.status === 401) { P.logado = false; HC.status = "local"; }
    else if (r.status === 409) { HC.salvando = false; return hcConflito(j); }
    else if (!r.ok) throw new Error(j.erro || "HTTP " + r.status);
    else {
      HC.versao = j.versao; HC.salvoEm = Date.now(); HC.por = P.eu?.nome || ""; HC.falhas = 0; HC.status = "ok";
      if (hcSnap() === enviado) { HC.sujo = false; hcLSset("hc-rascunho", null); } else { hcRascunho(); proxima = 800; }
    }
  } catch (e) { HC.falhas++; HC.status = "erro"; proxima = Math.min(60000, 3000 * 2 ** Math.min(HC.falhas - 1, 5)); }
  HC.salvando = false; hcStatus();
  if (proxima) HC.timer = setTimeout(hcSalvar, proxima);
}
function hcConflito(j) {   // outra pessoa salvou antes: carrega a versão dela e guarda a sua para recuperar
  hcLSset("hc-conflito", { ts: Date.now(), dados: HC.S }); hcLSset("hc-rascunho", null);
  HC.versao = j.versao || 0; HC.por = j.por || ""; HC.salvoEm = Date.now(); HC.S = hcNormalizar(j.dados); HC.sujo = false; HC.status = "ok";
  HC.undo = []; HC.redo = []; HC.sel.clear(); hcGarantir(); hcRender();
  toast(`${j.por || "Outra pessoa"} salvou o canvas antes. Carreguei a versão mais recente; a sua ficou guardada em “Recuperar minha versão”.`, 9000);
}
function hcRecuperar() {
  const c = hcLS("hc-conflito"); if (!c?.dados) return;
  if (!confirm("Substituir o canvas atual pela sua versão guardada? (dá para desfazer com Ctrl+Z)")) return;
  hcMudar(() => { HC.S = hcNormalizar(c.dados); hcGarantir(); }); hcLSset("hc-conflito", null); hcStatus();
}
async function hcCarregar() {
  let srv = null;
  try { const r = await fetch("/api/canvas", { cache: "no-store" }); if (r.ok) srv = await r.json(); } catch (e) {}
  const ras = hcLS("hc-rascunho");
  if (srv) { HC.versao = srv.versao || 0; HC.por = srv.por || ""; HC.salvoEm = srv.atualizado ? srv.atualizado * 1000 : 0; HC.S = hcNormalizar(srv.dados); }
  if (ras?.dados) {
    if (!srv || (ras.base || 0) === HC.versao) {       // alteração que não chegou ao servidor (queda, sem login): retoma
      if (!srv) HC.versao = ras.base || 0;
      HC.S = hcNormalizar(ras.dados); HC.sujo = true; clearTimeout(HC.timer); HC.timer = setTimeout(hcSalvar, 1500);
    } else { hcLSset("hc-conflito", { ts: ras.ts, dados: ras.dados }); hcLSset("hc-rascunho", null); }
  }
  HC.carregado = true; hcGarantir(); hcRender(); requestAnimationFrame(hcAoMostrar);
  if (!srv) toast("Não consegui carregar o canvas do servidor; usando a cópia deste navegador.", 5000);
}
function hcAtualizarDados() { HC.cronCache = null; if (!HC.carregado) return; hcGarantir(); hcRender(); requestAnimationFrame(hcAoMostrar); }

/* ---------- HTML dos elementos ---------- */
function hcHtmlNota(n) {
  const livre = !n.quadro, cli = livre ? hcCli(hcNotaCli(n)) : null, data = hcISO(n.data);
  const atr = data && data < hcHoje() && n.cat !== "publicado";
  return `<div class="hc-nota${livre ? " livre" : ""}" data-id="${esc(n.id)}" data-tipo="nota" style="--nc:${hcCorNota(n)};${livre ? `left:${hcNum(n.x)}px;top:${hcNum(n.y)}px;width:${Math.max(140, hcNum(n.w) || 200)}px` : ""}">
    ${n.grupo ? `<i class="hc-gr" style="--gc:${hcGrCor(n.grupo)}"></i>` : ""}${cli ? `<div class="hc-nota-cli">${esc(cli.nome)}</div>` : ""}
    <b>${esc(n.titulo || "Sem título")}</b>${n.desc ? `<p>${esc(n.desc)}</p>` : ""}
    <div class="hc-nota-pe">${livre ? `<span class="hc-tag">${HC_CAT_NOME[hcCatOk(n.cat)]}</span>` : ""}${n.tipo ? `<span class="hc-tag">${esc(n.tipo)}</span>` : ""}${data ? `<span class="hc-dt">${hci("cal", 2)}${hcDM(data)}</span>` : ""}${atr ? `<span class="hc-atr">atrasada</span>` : ""}</div></div>`;
}
function hcHtmlCron(x) {
  return `<div class="hc-nota cron" data-cron="${esc(x.slug)}|${x.i}" style="--nc:${HC_NOTA_CORES[HC_CAT_COR[x.cat]]}" title="Do cronograma (${esc(x.status)}): o status muda pelo Hermes. Dois cliques para ver o cronograma.">
    <span class="hc-cron-b">${hci("cal", 2)}cronograma</span><b>${esc(x.titulo)}</b>
    <div class="hc-nota-pe">${x.tipo ? `<span class="hc-tag">${esc(x.tipo)}</span>` : ""}${x.dataTxt ? `<span class="hc-dt">${hci("cal", 2)}${esc(hcDM(x.dataTxt))}</span>` : ""}</div></div>`;
}
function hcHtmlQuadro(q) {
  const c = q.tipo === "cliente" ? hcCli(q.slug) : null, notas = HC.S.notas.filter(n => n.quadro === q.id);
  const cron = c ? hcCron().filter(x => x.slug === c.slug) : [];
  let logo, nome, ident, nums, ativ = "";
  if (c) {
    const feitas = cron.filter(x => x.cat === "publicado").length, fila = cron.filter(x => x.cat === "fila").length;
    logo = c.logo ? `<img src="${arq(c.logo)}" alt="" draggable="false">` : esc(pedIni(c.nome));
    nome = c.nome; ident = [c.slug, c.cidade].filter(Boolean).join(" · ");
    nums = [["ok", feitas, feitas === 1 ? "feita" : "feitas"], ["relogio", fila, "na fila"], ["play", (c.saidas || []).length, "produzidas"]];
    const [ac, at] = hcAtividade(c); ativ = `<span class="hc-ativ ${ac}" title="${esc(at)}"></span>`;
  } else {
    const n = cat => notas.filter(x => x.cat === cat).length;
    logo = hci("quadro"); nome = q.titulo || "Quadro"; ident = `Quadro livre · ${notas.length} tarefa${notas.length === 1 ? "" : "s"}`;
    nums = [["lampada", n("ideias"), "ideias"], ["relogio", n("fila") + n("producao"), "em andamento"], ["ok", n("publicado"), "publicadas"]];
  }
  const cols = q.recolhido ? "" : `<div class="hc-q-cols">${HC_CATS.map(([cat, rot, icn]) => {
    const ns = notas.filter(n => n.cat === cat).sort((a, b) => hcNum(a.ordem) - hcNum(b.ordem));
    const cr = cron.filter(x => x.cat === cat).sort((a, b) => (a.data || "9").localeCompare(b.data || "9"));
    const vis = cat === "publicado" ? cr.slice(-3).reverse() : cr.slice(0, 4);
    return `<div class="hc-col" data-q="${esc(q.id)}" data-cat="${cat}">
      <div class="hc-col-cab c-${cat}">${hci(icn, 2)}<span>${rot}</span><small>${ns.length + cr.length}</small>
        <button class="hc-col-add" data-acao="add-nota" data-q="${esc(q.id)}" data-cat="${cat}" title="Nova nota em ${rot}">${hci("mais", 2.2)}</button></div>
      <div class="hc-col-lista">${ns.map(hcHtmlNota).join("")}${vis.map(hcHtmlCron).join("")}${cr.length > vis.length ? `<button class="hc-mais" data-acao="cron" data-slug="${esc(c.slug)}">+${cr.length - vis.length} no cronograma</button>` : ""}${!ns.length && !cr.length ? `<button class="hc-add" data-acao="add-nota" data-q="${esc(q.id)}" data-cat="${cat}">${hci("mais", 2)}Adicionar tarefa</button>` : ""}</div></div>`;
  }).join("")}</div><div class="hc-redim" data-acao="redim" title="Arraste para redimensionar"></div>`;
  return `<div class="hc-q${q.recolhido ? " recolhido" : ""}" data-id="${esc(q.id)}" data-tipo="quadro" style="left:${hcNum(q.x)}px;top:${hcNum(q.y)}px;width:${Math.max(560, hcNum(q.w) || 720)}px;${q.recolhido ? "" : `height:${Math.max(200, hcNum(q.h) || 330)}px;`}--k:${hcCorQ(q)}">
    ${q.grupo ? `<i class="hc-gr" style="--gc:${hcGrCor(q.grupo)}"></i>` : ""}
    <div class="hc-q-cab"><div class="hc-logo">${logo}</div><div class="hc-q-tit"><b>${esc(nome)}</b><small>${esc(ident)}</small></div>${ativ}
      <button class="hc-q-bt" data-acao="recolher" title="${q.recolhido ? "Expandir" : "Recolher"}">${hci(q.recolhido ? "chev" : "chevUp", 2)}</button>
      <button class="hc-q-bt" data-acao="menu" title="Configurações do quadro">${hci("tres", 2.6)}</button></div>
    <div class="hc-q-num">${nums.map(([i, v, r]) => `<div class="n-${i}">${hci(i, 2)}<b>${v}</b><small>${r}</small></div>`).join("")}</div>${cols}</div>`;
}
const hcHtmlTexto = t => `<div class="hc-txt t-${["p", "m", "g"].includes(t.tam) ? t.tam : "m"}" data-id="${esc(t.id)}" data-tipo="texto" style="left:${hcNum(t.x)}px;top:${hcNum(t.y)}px;color:${HC_TXT_CORES[t.cor] || HC_TXT_CORES.claro}">${t.grupo ? `<i class="hc-gr" style="--gc:${hcGrCor(t.grupo)}"></i>` : ""}${esc(t.texto || "Texto")}</div>`;
const hcHtmlComent = m => `<div class="hc-com" data-id="${esc(m.id)}" data-tipo="coment" style="left:${hcNum(m.x)}px;top:${hcNum(m.y)}px"><span class="hc-com-pin">${hci("coment", 2)}</span>
  <div class="hc-com-bal"><b>${esc(m.autor || "Equipe")}</b><small>${m.ts ? quando(m.ts) : ""}</small><p>${esc(m.texto)}</p></div></div>`;

/* ---------- renderização ---------- */
function hcRender() {
  hcTopo();
  if (HC.vista === "canvas") hcRenderCanvas(); else if (HC.vista === "kanban") hcRenderKanban(); else hcRenderTimeline();
  hcStatus();
}
function hcRenderCanvas() {
  const itens = $("#hcItens"); if (!itens) return;
  if (!HC.carregado || !dados) { itens.innerHTML = ""; return; }
  if (HC.arrasto || HC.editando) { HC.renderPend = true; return; }
  const rol = {};
  itens.querySelectorAll(".hc-col-lista").forEach(l => { if (l.scrollTop) rol[l.parentNode.dataset.q + "|" + l.parentNode.dataset.cat] = l.scrollTop; });
  itens.innerHTML = HC.S.quadros.filter(hcQVisivel).map(hcHtmlQuadro).join("") + HC.S.notas.filter(n => !n.quadro).map(hcHtmlNota).join("")
    + HC.S.textos.map(hcHtmlTexto).join("") + HC.S.comentarios.map(hcHtmlComent).join("");
  itens.querySelectorAll(".hc-col-lista").forEach(l => { const v = rol[l.parentNode.dataset.q + "|" + l.parentNode.dataset.cat]; if (v) l.scrollTop = v; });
  hcPintarSel(); hcBuscaMarcar(); hcDesenharFios(); hcAgendarMini();
}
function hcPintarSel() {
  document.querySelectorAll("#hcItens [data-id]").forEach(el => el.classList.toggle("sel", HC.sel.has(el.dataset.id)));
  hcSelbar();
}
function hcRectEl(el, pr) {
  pr = pr || $("#hcPalco").getBoundingClientRect();
  const r = el.getBoundingClientRect(), z = HC.vp.z;
  return { x: (r.left - pr.left - HC.vp.x) / z, y: (r.top - pr.top - HC.vp.y) / z, w: r.width / z, h: r.height / z };
}
function hcRectMundo(id, pr) {   // posição real (em coordenadas do canvas) de qualquer elemento, para os conectores
  const itens = $("#hcItens");
  let el = itens.querySelector(`[data-fantasma="${CSS.escape(id)}"]`) || itens.querySelector(`[data-id="${CSS.escape(id)}"]`);
  if (!el) { const n = hcNota(id); if (n?.quadro) el = itens.querySelector(`[data-id="${CSS.escape(n.quadro)}"]`); }   // quadro recolhido
  if (!el) return null;
  const r = hcRectEl(el, pr), L = el.closest(".hc-col-lista");
  if (L) {        // nota rolada para fora da coluna: a linha sai da borda visível
    const l = hcRectEl(L, pr), y0 = Math.min(Math.max(r.y, l.y), l.y + l.h - 10), y1 = Math.max(Math.min(r.y + r.h, l.y + l.h), l.y + 10);
    r.y = y0; r.h = Math.max(10, y1 - y0);
  }
  return r;
}
function hcCurva(a, b) {
  const ax = a.x + a.w / 2, ay = a.y + a.h / 2, bx = b.x + b.w / 2, by = b.y + b.h / 2, dx = bx - ax, dy = by - ay;
  let p1, p2, n1, n2;
  if (Math.abs(dx) / (a.w + b.w + 1) >= Math.abs(dy) / (a.h + b.h + 1)) {
    const s = Math.sign(dx) || 1; p1 = [ax + s * a.w / 2, ay]; p2 = [bx - s * b.w / 2, by]; n1 = [s, 0]; n2 = [-s, 0];
  } else { const s = Math.sign(dy) || 1; p1 = [ax, ay + s * a.h / 2]; p2 = [bx, by - s * b.h / 2]; n1 = [0, s]; n2 = [0, -s]; }
  const k = Math.max(40, Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) * .4), f = v => v.toFixed(1);
  return `M${f(p1[0])},${f(p1[1])} C${f(p1[0] + n1[0] * k)},${f(p1[1] + n1[1] * k)} ${f(p2[0] + n2[0] * k)},${f(p2[1] + n2[1] * k)} ${f(p2[0])},${f(p2[1])}`;
}
function hcDesenharFios() {
  const svg = $("#hcFios"), palco = $("#hcPalco"); if (!svg || HC.vista !== "canvas" || !palco.offsetParent) return;
  const pr = palco.getBoundingClientRect(), cache = {}, R = id => id in cache ? cache[id] : (cache[id] = hcRectMundo(id, pr));
  let h = `<defs>${[["n", "#aab4c3"], ["d", "#fbbf24"], ["s", "#22e584"]].map(([k, c]) =>
    `<marker id="hcM-${k}" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0L10,5L0,10z" fill="${c}"/></marker>`).join("")}</defs>`;
  HC.S.conexoes.forEach(c => {
    const a = R(c.de), b = R(c.para); if (!a || !b) return;
    const t = HC_CON.some(x => x[0] === c.tipo) ? c.tipo : "seta", sel = HC.conSel === c.id, m = sel ? "s" : t === "dependencia" ? "d" : "n", d = hcCurva(a, b);
    h += `<path class="hc-fio f-${t}${sel ? " sel" : ""}" d="${d}"${t !== "linha" ? ` marker-end="url(#hcM-${m})"` : ""}${t === "dupla" ? ` marker-start="url(#hcM-${m})"` : ""}/>`
       + `<path class="hc-hit" data-con="${esc(c.id)}" d="${d}"><title>${(HC_CON.find(x => x[0] === t) || HC_CON[0])[1]} · clique para editar</title></path>`;
  });
  if (HC.ferr === "con" && HC.conDe && HC.conPt) { const a = R(HC.conDe); if (a) h += `<path class="hc-fio prev" d="${hcCurva(a, { x: HC.conPt.x, y: HC.conPt.y, w: 1, h: 1 })}" marker-end="url(#hcM-s)"/>`; }
  svg.innerHTML = h;
}
function hcAgendarFios() { if (HC.fiosRaf) return; HC.fiosRaf = requestAnimationFrame(() => { HC.fiosRaf = 0; hcDesenharFios(); }); }
function hcAgendarMini() { if (HC.miniRaf) return; HC.miniRaf = requestAnimationFrame(() => { HC.miniRaf = 0; hcMini(); }); }
function hcMini() {
  const cv = $("#hcMini"), palco = $("#hcPalco"); if (!cv) return;
  cv.classList.toggle("on", !!HC.mini);
  const bt = $('#hcCtl [data-c="mapa"]'); if (bt) bt.classList.toggle("on", !!HC.mini);
  if (!HC.mini || !palco.offsetParent || !cv.offsetParent) return;
  const W = 220, H = 140, dpr = devicePixelRatio || 1;
  if (cv.width !== W * dpr) { cv.width = W * dpr; cv.height = H * dpr; }
  const ctx = cv.getContext("2d"); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
  const z = HC.vp.z, vis = { x: -HC.vp.x / z, y: -HC.vp.y / z, w: palco.clientWidth / z, h: palco.clientHeight / z }, els = [];
  HC.S.quadros.filter(hcQVisivel).forEach(q => els.push({ x: hcNum(q.x), y: hcNum(q.y), w: Math.max(560, hcNum(q.w) || 720), h: q.recolhido ? 130 : Math.max(200, hcNum(q.h) || 330), c: hcCorQ(q), q: 1 }));
  HC.S.notas.filter(n => !n.quadro).forEach(n => els.push({ x: hcNum(n.x), y: hcNum(n.y), w: hcNum(n.w) || 200, h: 90, c: hcCorNota(n) }));
  HC.S.textos.forEach(t => els.push({ x: hcNum(t.x), y: hcNum(t.y), w: 140, h: 30, c: "#cbd5e1" }));
  HC.S.comentarios.forEach(m => els.push({ x: hcNum(m.x), y: hcNum(m.y), w: 36, h: 36, c: "#22e584" }));
  let t = HC.miniT;
  if (!HC.miniArr || !t) {
    const todos = [...els, vis], x0 = Math.min(...todos.map(e => e.x)), y0 = Math.min(...todos.map(e => e.y));
    const x1 = Math.max(...todos.map(e => e.x + e.w)), y1 = Math.max(...todos.map(e => e.y + e.h));
    const s = Math.min((W - 16) / (x1 - x0 || 1), (H - 16) / (y1 - y0 || 1));
    t = HC.miniT = { s, ox: (W - (x1 - x0) * s) / 2 - x0 * s, oy: (H - (y1 - y0) * s) / 2 - y0 * s };
  }
  els.forEach(e => {
    const x = e.x * t.s + t.ox, y = e.y * t.s + t.oy, w = Math.max(2, e.w * t.s), h = Math.max(2, e.h * t.s);
    ctx.globalAlpha = e.q ? .4 : .95; ctx.fillStyle = e.c; ctx.fillRect(x, y, w, h);
    if (e.q) { ctx.globalAlpha = 1; ctx.strokeStyle = e.c; ctx.lineWidth = 1; ctx.strokeRect(x + .5, y + .5, w - 1, h - 1); }
  });
  ctx.globalAlpha = 1; ctx.strokeStyle = "rgba(255,255,255,.85)"; ctx.lineWidth = 1.5;
  ctx.strokeRect(vis.x * t.s + t.ox, vis.y * t.s + t.oy, vis.w * t.s, vis.h * t.s);
}

/* ---------- viewport: zoom, pan, ajustar ---------- */
function hcAplicarVp() {
  const m = $("#hcMundo"), p = $("#hcPalco"); if (!m) return;
  const { x, y, z } = HC.vp, g = 24 * z;
  m.style.transform = `translate(${x}px,${y}px) scale(${z})`;
  p.style.backgroundSize = `${g}px ${g}px`; p.style.backgroundPosition = `${x}px ${y}px`;
  const l = $("#hcZoomV"); if (l) l.textContent = Math.round(z * 100) + "%";
  hcAgendarMini(); clearTimeout(HC.vpT); HC.vpT = setTimeout(() => hcLSset("hc-vp", HC.vp), 500);
}
function hcZoom(z, sx, sy) {
  const p = $("#hcPalco"); if (sx === undefined) { sx = p.clientWidth / 2; sy = p.clientHeight / 2; }
  z = Math.min(2.5, Math.max(.15, z));
  const wx = (sx - HC.vp.x) / HC.vp.z, wy = (sy - HC.vp.y) / HC.vp.z;
  HC.vp = { x: sx - wx * z, y: sy - wy * z, z }; hcAplicarVp();
}
function hcAjustar() {
  const p = $("#hcPalco"), itens = $("#hcItens"); if (!p?.offsetParent) return;
  const els = [...itens.children].filter(e => e.dataset.id);
  if (!els.length) { HC.vp = { x: 110, y: 40, z: 1 }; return hcAplicarVp(); }
  const x0 = Math.min(...els.map(e => e.offsetLeft)), y0 = Math.min(...els.map(e => e.offsetTop));
  const x1 = Math.max(...els.map(e => e.offsetLeft + e.offsetWidth)), y1 = Math.max(...els.map(e => e.offsetTop + e.offsetHeight));
  const esq = HC_CEL ? 16 : 100, W = p.clientWidth - esq - 24, H = p.clientHeight - (HC_CEL ? 170 : 90);
  const z = Math.min(1.1, Math.max(.15, Math.min(W / (x1 - x0 || 1), H / (y1 - y0 || 1))));
  HC.vp = { x: esq + (W - (x1 - x0) * z) / 2 - x0 * z, y: (HC_CEL ? 50 : 24) + (H - (y1 - y0) * z) / 2 - y0 * z, z }; hcAplicarVp();
}
function hcPt(e) { const r = $("#hcPalco").getBoundingClientRect(); return { x: (e.clientX - r.left - HC.vp.x) / HC.vp.z, y: (e.clientY - r.top - HC.vp.y) / HC.vp.z }; }
function hcCentro() { const p = $("#hcPalco"); return { x: (p.clientWidth / 2 - HC.vp.x) / HC.vp.z, y: (p.clientHeight / 2 - HC.vp.y) / HC.vp.z }; }
function hcAoMostrar() {
  if (HC.vista !== "canvas" || !$("#hcPalco")?.offsetParent || !HC.carregado || !dados) return;
  if (!HC.vpSalvo && !HC.ajustado) { HC.ajustado = true; hcAjustar(); } else hcAplicarVp();
  hcDesenharFios(); hcMini();
}

/* ---------- ferramentas e arrastos ---------- */
function hcFerramenta(f) {
  HC.ferr = f; if (f !== "con") { HC.conDe = null; HC.conPt = null; }
  document.querySelectorAll("#hcFerr button").forEach(b => b.classList.toggle("on", b.dataset.f === f));
  const p = $("#hcPalco"); if (p) p.className = "hc-palco f-" + f;
  hcDesenharFios();
}
function hcArrastar(e, a) {
  Object.assign(a, { sx: e.clientX, sy: e.clientY, movido: false, antes: hcSnap(), vp0: { ...HC.vp }, pid: e.pointerId });
  if (a.tipo === "mover") {
    a.ini = {};
    [...HC.sel].forEach(id => { const x = hcAchar(id); if (hcLivre(x)) a.ini[id] = { o: x.o, x: hcNum(x.o.x), y: hcNum(x.o.y), el: hcEl(id) }; });
  }
  HC.arrasto = a;
  window.addEventListener("pointermove", hcMove); window.addEventListener("pointerup", hcSolta); window.addEventListener("pointercancel", hcSolta);
}
function hcComecou(a) {
  if (a.tipo === "pan") $("#hcPalco").classList.add("arrastando");
  if (a.tipo === "nota") {
    const d = a.dom, n = a.nota, r = hcRectEl(d);
    if (n.quadro) {       // nota dentro de quadro: arrasta uma cópia flutuante e deixa a original esmaecida
      const g = d.cloneNode(true); g.removeAttribute("data-id"); g.dataset.fantasma = n.id;
      g.classList.add("livre", "fantasma"); g.classList.remove("sel", "achado");
      Object.assign(g.style, { width: d.offsetWidth + "px", left: r.x + "px", top: r.y + "px" });
      $("#hcItens").appendChild(g); d.classList.add("origem"); a.fant = g;
    } else { a.fant = d; d.classList.add("fantasma"); }
    a.ox = a.p0.x - r.x; a.oy = a.p0.y - r.y;
  }
}
function hcColSob(e) { for (const el of document.elementsFromPoint(e.clientX, e.clientY)) { const c = el.closest?.(".hc-col"); if (c) return c; } return null; }
function hcElSob(e, fora) {
  for (const el of document.elementsFromPoint(e.clientX, e.clientY)) { const d = el.closest?.("#hcItens [data-id]"); if (d && d.dataset.id !== fora) return d.dataset.id; }
  return null;
}
function hcMove(e) {
  const a = HC.arrasto; if (!a || e.pointerId !== a.pid) return;
  const dx = e.clientX - a.sx, dy = e.clientY - a.sy, z = HC.vp.z;
  if (!a.movido) { if (Math.hypot(dx, dy) < 4) return; a.movido = true; hcComecou(a); }
  if (a.tipo === "pan") { HC.vp.x = a.vp0.x + dx; HC.vp.y = a.vp0.y + dy; return hcAplicarVp(); }
  if (a.tipo === "mover") {
    for (const k in a.ini) { const i = a.ini[k]; i.o.x = hcGrid(i.x + dx / z); i.o.y = hcGrid(i.y + dy / z); if (i.el) { i.el.style.left = i.o.x + "px"; i.el.style.top = i.o.y + "px"; } }
    hcAgendarFios(); return hcAgendarMini();
  }
  if (a.tipo === "redim") {
    a.q.w = Math.max(560, hcGrid(a.w0 + dx / z)); a.q.h = Math.max(200, hcGrid(a.h0 + dy / z));
    a.el.style.width = a.q.w + "px"; a.el.style.height = a.q.h + "px"; return hcAgendarFios();
  }
  if (a.tipo === "nota") {
    const p = hcPt(e); a.fant.style.left = (p.x - a.ox) + "px"; a.fant.style.top = (p.y - a.oy) + "px";
    const col = hcColSob(e); if (col !== a.col) { a.col?.classList.remove("alvo"); col?.classList.add("alvo"); a.col = col; }
    return hcAgendarFios();
  }
  if (a.tipo === "laco") {
    const r = $("#hcPalco").getBoundingClientRect();
    return Object.assign($("#hcLaco").style, { display: "block", left: Math.min(a.sx, e.clientX) - r.left + "px", top: Math.min(a.sy, e.clientY) - r.top + "px",
                                              width: Math.abs(dx) + "px", height: Math.abs(dy) + "px" });
  }
  if (a.tipo === "conectar") { HC.conPt = hcPt(e); hcAgendarFios(); }
}
function hcSoltarNota(a, e) {
  const n = a.nota, col = a.col; col?.classList.remove("alvo");
  if (col) {            // soltou numa coluna: muda de quadro/etapa e entra na posição certa
    const qid = col.dataset.q, cat = hcCatOk(col.dataset.cat), q = hcQ(qid);
    const cards = [...col.querySelectorAll(".hc-col-lista > .hc-nota[data-id]")].filter(d => d.dataset.id !== n.id);
    let idx = cards.findIndex(d => { const r = d.getBoundingClientRect(); return e.clientY < r.top + r.height / 2; });
    if (idx < 0) idx = cards.length;
    const ordem = cards.map(d => hcNota(d.dataset.id)).filter(Boolean); ordem.splice(idx, 0, n);
    n.quadro = qid; n.cat = cat; if (q?.tipo === "cliente") n.cliente = q.slug;
    ordem.forEach((x, i) => x.ordem = i);
  } else { n.quadro = null; n.x = hcGrid(parseFloat(a.fant.style.left) || 0); n.y = hcGrid(parseFloat(a.fant.style.top) || 0); n.w = n.w || 200; }
  if (a.fant !== a.dom) a.fant.remove();
  hcConfirmar(a.antes); hcRenderCanvas();
}
function hcSolta(e) {
  const a = HC.arrasto; if (!a || e.pointerId !== a.pid) return;
  HC.arrasto = null;
  window.removeEventListener("pointermove", hcMove); window.removeEventListener("pointerup", hcSolta); window.removeEventListener("pointercancel", hcSolta);
  $("#hcPalco").classList.remove("arrastando");
  if (a.tipo === "pan") { if (!a.movido && a.limpar) { HC.sel.clear(); HC.conSel = null; hcPintarSel(); hcDesenharFios(); } }
  else if (a.tipo === "mover" || a.tipo === "redim") { if (a.movido) { hcConfirmar(a.antes); hcAgendarMini(); hcDesenharFios(); } }
  else if (a.tipo === "nota") { if (a.movido) { HC.renderPend = false; hcSoltarNota(a, e); } }
  else if (a.tipo === "laco") {
    $("#hcLaco").style.display = "none";
    if (a.movido) {
      const x0 = Math.min(a.sx, e.clientX), x1 = Math.max(a.sx, e.clientX), y0 = Math.min(a.sy, e.clientY), y1 = Math.max(a.sy, e.clientY), ids = [];
      $("#hcItens").querySelectorAll("[data-id]").forEach(el => { const r = el.getBoundingClientRect(); if (r.left < x1 && r.right > x0 && r.top < y1 && r.bottom > y0) ids.push(el.dataset.id); });
      HC.sel = new Set(hcComGrupo([...HC.sel, ...ids])); hcPintarSel();
    }
  } else if (a.tipo === "conectar" && a.movido) {
    const alvo = hcElSob(e, HC.conDe);
    if (alvo) hcConectar(HC.conDe, alvo); else { HC.conDe = null; HC.conPt = null; hcDesenharFios(); }
  }
  if (HC.renderPend) { HC.renderPend = false; hcRender(); }
}
function hcPointerDown(e) {
  if (e.button === 2) return;
  const t = e.target;
  if (t.closest("[contenteditable=true], input, textarea, select")) return;
  if (e.button === 1 || HC.espaco) { e.preventDefault(); return hcArrastar(e, { tipo: "pan" }); }
  const ac = t.closest("[data-acao]");
  if (ac) {
    if (ac.dataset.acao !== "redim") return;                     // botões: tratados no clique
    const el = ac.closest("[data-id]"), q = hcQ(el?.dataset.id); if (!q) return;
    return hcArrastar(e, { tipo: "redim", q, el, w0: el.offsetWidth, h0: el.offsetHeight });
  }
  const hit = t.closest(".hc-hit");
  if (hit && HC.ferr !== "con") {
    HC.conSel = hit.dataset.con; HC.sel.clear(); hcPintarSel(); hcDesenharFios();
    return hcMenuConexao(HC.conSel, e.clientX + 8, e.clientY + 8);
  }
  const dom = t.closest("[data-id]"), id = dom?.dataset.id, f = HC.ferr, pt = hcPt(e);
  if (f === "con") {
    if (!id) { HC.conDe = null; HC.conPt = null; hcDesenharFios(); return hcArrastar(e, { tipo: "pan" }); }
    if (HC.conDe && HC.conDe !== id) return hcConectar(HC.conDe, id);
    HC.conDe = id; HC.conPt = pt; hcDesenharFios(); return hcArrastar(e, { tipo: "conectar" });
  }
  if (f === "nota") {
    const col = t.closest(".hc-col"); hcFerramenta("sel");
    return col ? hcEditarNota({ quadro: col.dataset.q, cat: hcCatOk(col.dataset.cat) }, true) : hcEditarNota({ x: hcGrid(pt.x - 100), y: hcGrid(pt.y - 40) }, true);
  }
  if (f === "texto" || f === "quadro" || f === "coment") return hcCriarEm(f, pt);
  if (!id) return hcArrastar(e, e.shiftKey ? { tipo: "laco" } : { tipo: "pan", limpar: true });
  const lista = t.closest(".hc-col-lista"); if (lista && t === lista && e.offsetX > lista.clientWidth) return;   // barra de rolagem da coluna
  if (e.shiftKey) {
    const g = hcComGrupo([id]), tem = HC.sel.has(id); g.forEach(x => tem ? HC.sel.delete(x) : HC.sel.add(x));
    HC.conSel = null; hcPintarSel(); return hcDesenharFios();
  }
  if (!HC.sel.has(id)) { HC.sel = new Set(hcComGrupo([id])); HC.conSel = null; hcPintarSel(); hcDesenharFios(); }
  const a = hcAchar(id); if (!a) return;
  if (a.tipo === "nota" && (a.o.quadro || HC.sel.size === 1)) return hcArrastar(e, { tipo: "nota", nota: a.o, dom, p0: pt });
  hcArrastar(e, { tipo: "mover" });
}

/* ---------- criação, edição e organização ---------- */
function hcComGrupo(ids) {
  const out = new Set(ids), gs = new Set(ids.map(id => hcAchar(id)?.o.grupo).filter(Boolean));
  if (gs.size) HC_LISTAS.forEach(([k]) => HC.S[k].forEach(o => { if (o.grupo && gs.has(o.grupo)) out.add(o.id); }));
  return [...out];
}
const hcProxOrdem = (q, cat) => Math.max(-1, ...HC.S.notas.filter(x => x.quadro === q && x.cat === cat).map(x => hcNum(x.ordem))) + 1;
function hcMoverCat(n, cat) { cat = hcCatOk(cat); if (n.cat === cat) return; n.cat = cat; if (n.quadro) n.ordem = hcProxOrdem(n.quadro, cat); }
function hcRenumerar(q, cat) { HC.S.notas.filter(n => n.quadro === q && n.cat === cat).sort((a, b) => hcNum(a.ordem) - hcNum(b.ordem)).forEach((n, i) => n.ordem = i); }
function hcLimparConexoes() {
  const ids = new Set(); HC_LISTAS.forEach(([k]) => HC.S[k].forEach(o => ids.add(o.id)));
  HC.S.conexoes = HC.S.conexoes.filter(c => ids.has(c.de) && ids.has(c.para));
}
function hcConectar(de, para) {
  HC.conDe = null; HC.conPt = null;
  if (!de || !para || de === para) return hcDesenharFios();
  if (HC.S.conexoes.some(c => (c.de === de && c.para === para) || (c.de === para && c.para === de))) { toast("Esses elementos já estão conectados.", 2200); return hcDesenharFios(); }
  const id = hcId("c"); hcMudar(() => HC.S.conexoes.push({ id, de, para, tipo: "seta" }));
  HC.conSel = id; hcDesenharFios();
}
function hcCriarEm(f, pt) {
  hcFerramenta("sel");
  if (f === "quadro") return hcModalQuadro(null, pt);
  if (f === "coment") return hcEditarComent({ x: hcGrid(pt.x - 18), y: hcGrid(pt.y - 18) }, true);
  const t = { id: hcId("t"), x: hcGrid(pt.x), y: hcGrid(pt.y - 16), texto: "Texto", tam: "m", cor: "" };
  hcMudar(() => HC.S.textos.push(t)); HC.sel = new Set([t.id]); hcPintarSel();
  setTimeout(() => { const el = hcEl(t.id); if (el) hcEditarTexto(el); }, 30);   // depois do clique, para o foco não se perder
}
function hcNovaTarefa(cat) {     // pelo Kanban/Timeline: entra no quadro do cliente filtrado (ou fica solta no canvas)
  const slug = HC.kbCli !== "todos" ? HC.kbCli : "", q = slug && HC.S.quadros.find(q => q.tipo === "cliente" && q.slug === slug);
  if (q) return hcEditarNota({ quadro: q.id, cat: hcCatOk(cat) }, true);
  const c = hcCentro(); hcEditarNota({ cat: hcCatOk(cat), cliente: slug, x: hcGrid(c.x - 100), y: hcGrid(c.y - 40), auto: true }, true);
}
function hcExcluir(ids) {
  const bloq = ids.filter(id => { const a = hcAchar(id); return a?.tipo === "quadro" && a.o.tipo === "cliente"; });
  const livres = ids.map(hcAchar).filter(a => a?.tipo === "quadro" && a.o.tipo === "livre");
  const dentro = livres.reduce((s, a) => s + HC.S.notas.filter(n => n.quadro === a.o.id).length, 0);
  if (dentro && !confirm(`Excluir ${livres.length > 1 ? "os quadros" : "o quadro"} e ${dentro} tarefa(s) dentro?`)) return;
  const del = new Set(ids.filter(id => !bloq.includes(id)));
  livres.forEach(a => HC.S.notas.forEach(n => { if (n.quadro === a.o.id) del.add(n.id); }));
  if (del.size) hcMudar(() => { HC_LISTAS.forEach(([k]) => HC.S[k] = HC.S[k].filter(x => !del.has(x.id))); hcLimparConexoes(); HC.sel.clear(); });
  if (bloq.length) toast("Quadros de clientes ficam sempre no canvas: estão ligados ao cadastro da empresa. Use “Recolher” para economizar espaço.", 5000);
}
function hcDuplicar(ids) {
  const novos = [];
  hcMudar(() => ids.forEach(id => {
    const a = hcAchar(id); if (!a) return;
    const c = JSON.parse(JSON.stringify(a.o)); delete c.grupo;
    if (a.tipo === "quadro") {
      if (a.o.tipo !== "livre") return;
      c.id = hcId("q"); c.x = hcNum(c.x) + 40; c.y = hcNum(c.y) + 40; c.titulo = (c.titulo || "Quadro") + " (cópia)"; HC.S.quadros.push(c);
      HC.S.notas.filter(n => n.quadro === a.o.id).forEach(n => { const d = JSON.parse(JSON.stringify(n)); delete d.grupo; HC.S.notas.push({ ...d, id: hcId("n"), quadro: c.id }); });
    } else if (a.tipo === "nota") {
      if (ids.includes(a.o.quadro) && hcQ(a.o.quadro)?.tipo === "livre") return;   // já vai junto com o quadro duplicado
      c.id = hcId("n");
      if (c.quadro) c.ordem = hcNum(c.ordem) + .5; else { c.x = hcNum(c.x) + 24; c.y = hcNum(c.y) + 24; }
      HC.S.notas.push(c); if (c.quadro) hcRenumerar(c.quadro, c.cat);
    } else { c.id = hcId(a.tipo === "texto" ? "t" : "m"); c.x = hcNum(c.x) + 24; c.y = hcNum(c.y) + 24; HC.S[a.k].push(c); }
    novos.push(c.id);
  }));
  if (novos.length) { HC.sel = new Set(novos); hcPintarSel(); }
}
function hcAgrupar(sim) {
  const ids = [...HC.sel];
  if (sim && ids.length < 2) return toast("Selecione 2 ou mais elementos para agrupar (Shift + clique ou Shift + arrastar).", 3500);
  const g = hcId("g");
  hcMudar(() => ids.forEach(id => { const a = hcAchar(id); if (a) { if (sim) a.o.grupo = g; else delete a.o.grupo; } }));
}
function hcCaixas(ids) {
  return ids.map(id => ({ a: hcAchar(id), el: hcEl(id) })).filter(x => hcLivre(x.a) && x.el)
            .map(x => ({ o: x.a.o, x: x.el.offsetLeft, y: x.el.offsetTop, w: x.el.offsetWidth, h: x.el.offsetHeight }));
}
function hcGrade(L, x0, y0, cols) {
  L.sort((a, b) => a.y - b.y || a.x - b.x);
  const cw = Math.max(...L.map(e => e.w)) + 60; let y = y0;
  for (let i = 0; i < L.length; i += cols) {
    const lin = L.slice(i, i + cols); lin.forEach((e, j) => { e.o.x = hcGrid(x0 + j * cw); e.o.y = hcGrid(y); });
    y += Math.max(...lin.map(e => e.h)) + 60;
  }
}
function hcAlinhar(modo) {
  const L = hcCaixas([...HC.sel]);
  if (L.length < 2) return toast("Selecione ao menos 2 elementos soltos (quadros, notas fora de quadros, textos).", 3500);
  const minX = Math.min(...L.map(e => e.x)), minY = Math.min(...L.map(e => e.y));
  const cx = L.reduce((s, e) => s + e.x + e.w / 2, 0) / L.length, cy = L.reduce((s, e) => s + e.y + e.h / 2, 0) / L.length;
  hcMudar(() => {
    if (modo === "esq") L.forEach(e => e.o.x = minX);
    if (modo === "topo") L.forEach(e => e.o.y = minY);
    if (modo === "cx") L.forEach(e => e.o.x = Math.round(cx - e.w / 2));
    if (modo === "cy") L.forEach(e => e.o.y = Math.round(cy - e.h / 2));
    if (modo === "dh" || modo === "dv") {
      const [p, t] = modo === "dh" ? ["x", "w"] : ["y", "h"]; L.sort((a, b) => a[p] - b[p]);
      const ini = L[0][p], fim = Math.max(...L.map(e => e[p] + e[t])), gap = Math.max(20, (fim - ini - L.reduce((s, e) => s + e[t], 0)) / (L.length - 1));
      let pos = ini; L.forEach(e => { e.o[p] = Math.round(pos); pos += e[t] + gap; });
    }
    if (modo === "grade") hcGrade(L, minX, minY, Math.ceil(Math.sqrt(L.length)));
  });
}
function hcOrganizar() {
  const L = hcCaixas(HC.S.quadros.filter(hcQVisivel).map(q => q.id)); if (!L.length) return;
  hcMudar(() => hcGrade(L, Math.min(...L.map(e => e.x)), Math.min(...L.map(e => e.y)), HC_CEL ? 1 : 2));
  requestAnimationFrame(hcAjustar);
}
function hcAbrirPedidos(slug, empresa) {
  hcFecharModal(); $('#abas button[data-aba="pedidos"]').click();
  if (empresa) { P.modo = "empresa"; P.mob = "chat"; P.anexos = []; }
  else if (slug !== undefined) { P.modo = ""; P.mob = "chat"; P.atual = null; P.conv = null; P.anexos = []; P.rascunho = ""; P.cliente = slug || ""; }
  pedRender();
}

/* ---------- janelas (modais) ---------- */
function hcModal(html, largo) {
  const m = $("#hcModal");
  m.innerHTML = `<div class="hc-dlg${largo ? " largo" : ""}" role="dialog" aria-modal="true">${html}</div>`; m.classList.add("on");
  const f = m.querySelector("input:not([type=date]), textarea"); if (f) setTimeout(() => f.focus(), 30);
  m.querySelectorAll('[data-m="x"]').forEach(b => b.onclick = hcFecharModal);
  return m;
}
function hcFecharModal() { const m = $("#hcModal"); if (m) { m.classList.remove("on"); m.innerHTML = ""; } }
const hcCores = (cores, atual, attr) => `<div class="hc-cores">${Object.entries(cores).map(([k, v]) =>
  `<button type="button" class="${k === atual ? "on" : ""}" data-${attr}="${esc(k)}" style="--sw:${v}" title="${esc(k)}"></button>`).join("")}</div>`;
const HC_Q_PALETA = Object.fromEntries(HC_Q_CORES.map(c => [c, c]));
function hcLigarCores(m, cb) {
  m.querySelectorAll("[data-cor]").forEach(b => b.onclick = () => { cb(b.dataset.cor); m.querySelectorAll("[data-cor]").forEach(x => x.classList.toggle("on", x === b)); });
}
function hcEditarNota(base, novo) {
  if (!base) return;
  const n = novo ? { id: hcId("n"), titulo: "", desc: "", cliente: "", data: "", tipo: "", cor: "", cat: "ideias", quadro: null, ...base } : base;
  const q = n.quadro ? hcQ(n.quadro) : null, fixo = q?.tipo === "cliente" ? q.slug : null, cli = fixo ?? (n.cliente || "");
  let cor = HC_NOTA_CORES[n.cor] ? n.cor : "";
  const m = hcModal(`<div class="hc-dlg-cab"><h3>${novo ? "Nova tarefa" : "Editar tarefa"}</h3>${q ? `<small class="meta">${esc(q.tipo === "cliente" ? hcCli(q.slug)?.nome || "" : q.titulo || "Quadro")}</small>` : ""}</div>
    <label>Título<input id="hcNT" maxlength="120" value="${esc(n.titulo)}" placeholder="Ex.: Carrossel de petiscos"></label>
    <label>Descrição curta<textarea id="hcND" maxlength="400" rows="3" placeholder="Detalhes, referência, observação…">${esc(n.desc)}</textarea></label>
    <div class="hc-duas"><label>Cliente responsável<select id="hcNC" ${fixo ? "disabled" : ""}><option value="">— Sem cliente</option>${hcClientes().map(c =>
        `<option value="${esc(c.slug)}" ${c.slug === cli ? "selected" : ""}>${esc(c.nome)}</option>`).join("")}</select></label>
      <label>Data prevista<input type="date" id="hcNDt" value="${esc(hcISO(n.data))}"></label></div>
    <div class="hc-duas"><label>Status (etapa)<select id="hcNS">${HC_CATS.map(([k, r]) => `<option value="${k}" ${k === hcCatOk(n.cat) ? "selected" : ""}>${r}</option>`).join("")}</select></label>
      <label>Categoria da peça<select id="hcNTp"><option value="">—</option>${HC_TIPOS.map(t => `<option ${t === n.tipo ? "selected" : ""}>${t}</option>`).join("")}</select></label></div>
    <div class="hc-rot">Cor da nota</div>${hcCores(HC_NOTA_CORES, cor || HC_CAT_COR[hcCatOk(n.cat)], "cor")}
    <div class="hc-dlg-acoes">${novo ? "" : `<button class="hc-bt perigo" data-m="del">${hci("lixo")}Excluir</button><button class="hc-bt" data-m="dup">${hci("copiar")}Duplicar</button>`}
      <span></span><button class="hc-bt" data-m="x">Cancelar</button><button class="hc-bt prim" data-m="ok">Salvar</button></div>`);
  hcLigarCores(m, c => cor = c);
  const salvar = () => {
    const v = { titulo: $("#hcNT").value.trim().slice(0, 120) || "Sem título", desc: $("#hcND").value.trim().slice(0, 400), data: hcISO($("#hcNDt").value),
                tipo: HC_TIPOS.includes($("#hcNTp").value) ? $("#hcNTp").value : "", cliente: fixo ?? $("#hcNC").value, cat: hcCatOk($("#hcNS").value) };
    hcFecharModal();
    hcMudar(() => {
      const alvo = novo ? n : hcNota(n.id); if (!alvo) return;
      Object.assign(alvo, { titulo: v.titulo, desc: v.desc, data: v.data, tipo: v.tipo, cliente: v.cliente, cor });
      if (!novo) return hcMoverCat(alvo, v.cat);
      alvo.cat = v.cat;
      const qc = alvo.auto && alvo.cliente && HC.S.quadros.find(x => x.tipo === "cliente" && x.slug === alvo.cliente);
      if (qc) alvo.quadro = qc.id;
      delete alvo.auto;
      if (alvo.quadro) alvo.ordem = hcProxOrdem(alvo.quadro, alvo.cat); else { alvo.x = hcNum(alvo.x); alvo.y = hcNum(alvo.y); alvo.w = 200; }
      HC.S.notas.push(alvo);
    });
  };
  m.querySelector('[data-m="ok"]').onclick = salvar;
  m.querySelector("#hcNT").onkeydown = e => { if (e.key === "Enter") salvar(); };
  if (!novo) {
    m.querySelector('[data-m="del"]').onclick = () => { hcFecharModal(); hcExcluir([n.id]); };
    m.querySelector('[data-m="dup"]').onclick = () => { hcFecharModal(); hcDuplicar([n.id]); };
  }
}
function hcEditarComent(base, novo) {
  const c = novo ? { id: hcId("m"), texto: "", autor: P.eu?.nome || "Equipe", ts: Math.floor(Date.now() / 1000), ...base } : base;
  const m = hcModal(`<h3>${novo ? "Novo comentário" : "Comentário"}</h3>${novo ? "" : `<small class="meta">${esc(c.autor || "Equipe")}${c.ts ? " · " + quando(c.ts) : ""}</small>`}
    <label>Comentário<textarea id="hcCT" rows="4" maxlength="1000" placeholder="Escreva um recado para a equipe…">${esc(c.texto)}</textarea></label>
    <div class="hc-dlg-acoes">${novo ? "" : `<button class="hc-bt perigo" data-m="del">${hci("lixo")}Excluir</button>`}<span></span>
      <button class="hc-bt" data-m="x">Cancelar</button><button class="hc-bt prim" data-m="ok">Salvar</button></div>`);
  m.querySelector('[data-m="ok"]').onclick = () => {
    const v = $("#hcCT").value.trim().slice(0, 1000); hcFecharModal();
    if (!v) return novo ? null : hcExcluir([c.id]);
    hcMudar(() => { if (novo) { c.texto = v; HC.S.comentarios.push(c); } else { const o = hcAchar(c.id)?.o; if (o) o.texto = v; } });
  };
  if (!novo) m.querySelector('[data-m="del"]').onclick = () => { hcFecharModal(); hcExcluir([c.id]); };
}
function hcModalQuadro(q, pt) {
  const novo = !q; let cor = q ? hcCorQ(q) : HC_Q_CORES[HC.S.quadros.length % HC_Q_CORES.length];
  const m = hcModal(`<h3>${novo ? "Novo quadro" : "Editar quadro"}</h3>
    <label>Nome do quadro<input id="hcQT" maxlength="80" value="${esc(q?.titulo || "")}" placeholder="Ex.: Campanha de Natal, Ideias de janeiro…"></label>
    <div class="hc-rot">Cor da borda</div>${hcCores(HC_Q_PALETA, cor, "cor")}
    ${novo ? `<p class="hc-dica">Quadros livres servem para campanhas, ideias e sequências de produção. Os quadros de clientes são criados automaticamente a partir das empresas cadastradas.</p>` : ""}
    <div class="hc-dlg-acoes"><span></span><button class="hc-bt" data-m="x">Cancelar</button><button class="hc-bt prim" data-m="ok">${novo ? "Criar quadro" : "Salvar"}</button></div>`);
  hcLigarCores(m, c => cor = c);
  const ok = () => {
    const titulo = $("#hcQT").value.trim().slice(0, 80) || "Novo quadro"; hcFecharModal();
    if (!novo) return hcMudar(() => { const o = hcQ(q.id); if (o) { o.titulo = titulo; o.cor = cor; } });
    const c = pt || hcCentro(), nq = { id: hcId("q"), tipo: "livre", titulo, x: hcGrid(c.x - 360), y: hcGrid(c.y - 165), w: 720, h: 330, cor, recolhido: false };
    hcMudar(() => HC.S.quadros.push(nq)); HC.sel = new Set([nq.id]); hcPintarSel();
  };
  m.querySelector('[data-m="ok"]').onclick = ok; m.querySelector("#hcQT").onkeydown = e => { if (e.key === "Enter") ok(); };
}
function hcModalCron(slug) {
  const c = hcCli(slug); if (!c) return;
  const m = hcModal(`<div class="hc-dlg-cab"><h3>Cronograma · ${esc(c.nome)}</h3><button class="hc-q-bt" data-m="x" title="Fechar">✕</button></div>
    <p class="hc-dica">Itens do cronograma são do Hermes (cronograma.md): o status muda quando a peça é produzida. Para alterar, peça ao Hermes.</p>
    ${cardCliente(c)}<div class="hc-dlg-acoes"><span></span><button class="hc-bt" data-m="x">Fechar</button><button class="hc-bt prim" data-m="ped">Pedir ao Hermes</button></div>`, true);
  m.querySelector('[data-m="ped"]').onclick = () => hcAbrirPedidos(slug);
}
function hcEditarTexto(el) {
  const id = el?.dataset.id; if (!HC.S.textos.some(x => x.id === id)) return;
  HC.editando = true; el.querySelector(".hc-gr")?.remove(); el.contentEditable = "true"; el.focus();
  const r = document.createRange(); r.selectNodeContents(el); const s = getSelection(); s.removeAllRanges(); s.addRange(r);
  el.addEventListener("keydown", e => { e.stopPropagation(); if (e.key === "Escape" || (e.key === "Enter" && (e.ctrlKey || e.metaKey))) el.blur(); });
  el.addEventListener("blur", () => {
    el.contentEditable = "false"; HC.editando = false; const v = el.innerText.trim().slice(0, 2000);
    hcMudar(() => { const o = HC.S.textos.find(x => x.id === id); if (!o) return; if (v) o.texto = v; else { HC.S.textos = HC.S.textos.filter(x => x.id !== id); hcLimparConexoes(); } });
  }, { once: true });
}

/* ---------- menus de contexto e barra de seleção ---------- */
const hcMI = (k, i, t, cls = "") => `<button class="hc-mi ${cls}" data-mi="${k}">${hci(i)}${t}</button>`;
function hcMenu(html, x, y) {
  const m = $("#hcMenu"); m.innerHTML = html; m.classList.add("on");
  const r = m.getBoundingClientRect();
  m.style.left = Math.max(8, Math.min(x, innerWidth - r.width - 8)) + "px"; m.style.top = Math.max(8, Math.min(y, innerHeight - r.height - 8)) + "px";
}
function hcFecharMenu() { $("#hcMenu")?.classList.remove("on"); }
function hcMenuElemento(id, x, y) {
  const a = hcAchar(id); if (!a) return; HC.menuAlvo = id;
  if (!HC.sel.has(id)) { HC.sel = new Set(hcComGrupo([id])); HC.conSel = null; hcPintarSel(); hcDesenharFios(); }
  const multi = HC.sel.size > 1, grupo = (multi ? hcMI("agrupar", "grupo", "Agrupar seleção") : "") + (a.o.grupo ? hcMI("desagrupar", "desagrupar", "Desagrupar") : "");
  let h;
  if (a.tipo === "quadro") {
    const q = a.o, cli = q.tipo === "cliente";
    h = `<small>${cli ? "Quadro do cliente" : "Quadro livre"}</small><div class="hc-rot">Cor da borda</div>${hcCores(HC_Q_PALETA, hcCorQ(q), "mcor")}`
      + hcMI("nota", "nota", "Nova nota em Ideias") + hcMI("recolher", q.recolhido ? "chev" : "chevUp", q.recolhido ? "Expandir" : "Recolher") + hcMI("tam", "ajustar", "Tamanho padrão")
      + (cli ? hcMI("cron", "cal", "Ver cronograma completo") + hcMI("ped", "coment", "Pedir ao Hermes") : hcMI("renomear", "lapis", "Renomear") + hcMI("dup", "copiar", "Duplicar"))
      + hcMI("con", "con", "Conectar a…") + grupo + (cli ? "" : hcMI("del", "lixo", "Excluir quadro", "perigo"));
  } else if (a.tipo === "nota") {
    h = `<small>Tarefa</small>` + hcMI("editar", "lapis", "Editar")
      + `<div class="hc-rot">Mover para</div><div class="hc-mcats">${HC_CATS.map(([k, r]) => `<button data-mcat="${k}" class="${a.o.cat === k ? "on" : ""}">${r}</button>`).join("")}</div>`
      + `<div class="hc-rot">Cor</div>${hcCores(HC_NOTA_CORES, HC_NOTA_CORES[a.o.cor] ? a.o.cor : HC_CAT_COR[hcCatOk(a.o.cat)], "mcor")}`
      + hcMI("dup", "copiar", "Duplicar") + hcMI("con", "con", "Conectar a…") + grupo + hcMI("del", "lixo", "Excluir", "perigo");
  } else if (a.tipo === "texto") {
    h = `<small>Texto</small>` + hcMI("editar", "lapis", "Editar texto")
      + `<div class="hc-rot">Tamanho</div><div class="hc-mcats">${[["p", "Pequeno"], ["m", "Médio"], ["g", "Grande"]].map(([k, r]) => `<button data-mtam="${k}" class="${(a.o.tam || "m") === k ? "on" : ""}">${r}</button>`).join("")}</div>`
      + `<div class="hc-rot">Cor</div>${hcCores(HC_TXT_CORES, HC_TXT_CORES[a.o.cor] ? a.o.cor : "claro", "mcor")}`
      + hcMI("dup", "copiar", "Duplicar") + hcMI("con", "con", "Conectar a…") + grupo + hcMI("del", "lixo", "Excluir", "perigo");
  } else h = `<small>Comentário</small>` + hcMI("editar", "lapis", "Ver / editar") + hcMI("con", "con", "Conectar a…") + grupo + hcMI("del", "lixo", "Excluir", "perigo");
  hcMenu(h, x, y);
}
function hcMenuConexao(id, x, y) {
  const c = HC.S.conexoes.find(c => c.id === id); if (!c) return; HC.menuAlvo = id;
  hcMenu(`<small>Conexão</small>${HC_CON.map(([k, r]) => `<button class="hc-mi ${(c.tipo || "seta") === k ? "on" : ""}" data-mcon="${k}">${hci(k)}${r}</button>`).join("")}`
    + hcMI("inverter", "inverter", "Inverter direção") + hcMI("delcon", "lixo", "Remover conexão", "perigo"), x, y);
}
function hcMenuVazio(pt, x, y) {
  HC.menuPt = pt; HC.menuAlvo = null;
  hcMenu(`<small>Canvas</small>${hcMI("vnota", "nota", "Nota adesiva aqui")}${hcMI("vtexto", "texto", "Texto aqui")}${hcMI("vquadro", "quadro", "Novo quadro aqui")}`
    + `${hcMI("vcoment", "coment", "Comentário aqui")}${hcMI("ajustar", "ajustar", "Ajustar à tela")}${hcMI("organizar", "grade", "Organizar quadros")}`, x, y);
}
function hcSelDoTipo(tipo, a) {
  const ids = HC.sel.has(a.o.id) ? [...HC.sel] : [a.o.id];
  return ids.map(hcAchar).filter(x => x?.tipo === tipo).map(x => x.o);
}
function hcMenuClique(e) {
  const b = e.target.closest("button"); if (!b) return;
  const id = HC.menuAlvo, a = id && hcAchar(id), d = b.dataset, pt = HC.menuPt;
  hcFecharMenu();
  if (d.mcon || d.mi === "inverter" || d.mi === "delcon") {
    const c = HC.S.conexoes.find(c => c.id === id); if (!c) return;
    if (d.mcon) return hcMudar(() => c.tipo = d.mcon);
    if (d.mi === "inverter") return hcMudar(() => { [c.de, c.para] = [c.para, c.de]; });
    return hcMudar(() => { HC.S.conexoes = HC.S.conexoes.filter(x => x.id !== id); HC.conSel = null; });
  }
  if (d.mcor && a) return hcMudar(() => hcSelDoTipo(a.tipo, a).forEach(o => o.cor = d.mcor));
  if (d.mcat && a) return hcMudar(() => hcSelDoTipo("nota", a).forEach(n => hcMoverCat(n, d.mcat)));
  if (d.mtam && a) return hcMudar(() => hcSelDoTipo("texto", a).forEach(t => t.tam = d.mtam));
  switch (d.mi) {
    case "editar": return a.tipo === "nota" ? hcEditarNota(a.o) : a.tipo === "texto" ? hcEditarTexto(hcEl(id)) : hcEditarComent(a.o);
    case "dup": return hcDuplicar([...HC.sel]);
    case "del": return hcExcluir([...HC.sel]);
    case "con": hcFerramenta("con"); HC.conDe = id; return toast("Agora clique no elemento de destino (Esc cancela).", 2500);
    case "agrupar": return hcAgrupar(true);
    case "desagrupar": return hcAgrupar(false);
    case "nota": return hcEditarNota({ quadro: id, cat: "ideias" }, true);
    case "recolher": return hcMudar(() => a.o.recolhido = !a.o.recolhido);
    case "tam": return hcMudar(() => { a.o.w = 720; a.o.h = 330; a.o.recolhido = false; });
    case "cron": return hcModalCron(a.o.slug);
    case "ped": return hcAbrirPedidos(a.o.slug);
    case "renomear": return hcModalQuadro(a.o);
    case "vnota": return hcEditarNota({ x: hcGrid(pt.x - 100), y: hcGrid(pt.y - 40) }, true);
    case "vtexto": return hcCriarEm("texto", pt);
    case "vquadro": return hcModalQuadro(null, pt);
    case "vcoment": return hcCriarEm("coment", pt);
    case "ajustar": return hcAjustar();
    case "organizar": return hcOrganizar();
  }
}
function hcSelbar() {
  const b = $("#hcSelbar"); if (!b) return; const n = HC.sel.size;
  b.classList.toggle("on", n > 1 && HC.vista === "canvas"); if (n < 2) return;
  const bt = (k, i, t) => `<button data-sb="${k}" title="${t}">${hci(i)}</button>`;
  const agrupado = [...HC.sel].some(id => hcAchar(id)?.o.grupo);
  b.innerHTML = `<span>${n} selecionados</span>${bt("agrupar", "grupo", "Agrupar (Ctrl+G)")}${agrupado ? bt("desagrupar", "desagrupar", "Desagrupar (Ctrl+Shift+G)") : ""}<i></i>`
    + bt("esq", "alEsq", "Alinhar à esquerda") + bt("topo", "alTopo", "Alinhar ao topo") + bt("cx", "alCentro", "Centralizar na vertical") + bt("cy", "alMeio", "Centralizar na horizontal")
    + bt("dh", "distH", "Distribuir na horizontal") + bt("dv", "distV", "Distribuir na vertical") + bt("grade", "grade", "Organizar em grade")
    + `<i></i>${bt("dup", "copiar", "Duplicar (Ctrl+D)")}${bt("del", "lixo", "Excluir (Delete)")}`;
}

/* ---------- Kanban e Timeline (mesmos dados do canvas) ---------- */
function hcTarefas() {
  const b = HC.busca.trim().toLowerCase(), f = HC.kbCli;
  const L = HC.S.notas.filter(n => !n.quadro || hcQVisivel(hcQ(n.quadro)))
    .map(n => ({ n, cli: hcNotaCli(n), titulo: n.titulo, desc: n.desc, tipo: n.tipo, data: hcISO(n.data), cat: hcCatOk(n.cat) }));
  if (HC.kbCron) hcCron().forEach(x => L.push({ ...x, cli: x.slug }));
  return L.filter(x => (f === "todos" || (f === "" ? !hcCli(x.cli) : x.cli === f))
    && (!b || `${x.titulo} ${x.desc || ""} ${x.tipo || ""} ${hcCli(x.cli)?.nome || ""}`.toLowerCase().includes(b)));
}
function hcFiltrosHtml() {
  return `<div class="hc-fil"><select id="hcFCli" aria-label="Filtrar por cliente"><option value="todos">Todos os clientes</option>${hcClientes().map(c =>
      `<option value="${esc(c.slug)}" ${HC.kbCli === c.slug ? "selected" : ""}>${esc(c.nome)}</option>`).join("")}<option value="" ${HC.kbCli === "" ? "selected" : ""}>Sem cliente</option></select>
    <label class="hc-chk"><input type="checkbox" id="hcFCron" ${HC.kbCron ? "checked" : ""}> Mostrar itens do cronograma</label>
    <button class="hc-bt peq prim" data-kb-nova="ideias">${hci("mais", 2.2)}Nova tarefa</button></div>`;
}
function hcCardKb(x) {
  const c = hcCli(x.cli), q = c ? HC.S.quadros.find(q => q.tipo === "cliente" && q.slug === c.slug) : null;
  const cor = x.cron ? HC_NOTA_CORES[HC_CAT_COR[x.cat]] : hcCorNota(x.n), atr = x.data && x.data < hcHoje() && x.cat !== "publicado";
  return `<div class="hc-nota hc-kc${x.cron ? " cron" : ""}" ${x.cron ? `data-cron="${esc(x.slug)}|${x.i}"` : `data-nid="${esc(x.n.id)}" draggable="true"`} style="--nc:${cor}">
    <div class="hc-nota-cli"><i style="background:${q ? hcCorQ(q) : "#64748b"}"></i>${esc(c?.nome || "Sem cliente")}${x.cron ? `<span class="hc-cron-b">${hci("cal", 2)}cronograma</span>` : ""}</div>
    <b>${esc(x.titulo || "Sem título")}</b>${x.desc ? `<p>${esc(x.desc)}</p>` : ""}
    <div class="hc-nota-pe">${x.tipo ? `<span class="hc-tag">${esc(x.tipo)}</span>` : ""}${x.data || x.dataTxt ? `<span class="hc-dt">${hci("cal", 2)}${esc(hcDM(x.data || x.dataTxt))}</span>` : ""}${atr ? `<span class="hc-atr">atrasada</span>` : ""}</div></div>`;
}
function hcRenderKanban() {
  const el = $("#hcKanban"); if (!el) return;
  if (!HC.carregado || !dados) { el.innerHTML = `<div class="vazio">Carregando…</div>`; return; }
  const L = hcTarefas();
  el.innerHTML = hcFiltrosHtml() + `<div class="hc-kb">${HC_CATS.map(([cat, rot, icn]) => {
    const xs = L.filter(x => x.cat === cat).sort((a, b) => (a.data || "9999").localeCompare(b.data || "9999") || hcNum(a.n?.ordem) - hcNum(b.n?.ordem));
    return `<div class="hc-kb-col" data-cat="${cat}"><div class="hc-kb-cab c-${cat}">${hci(icn, 2)}<span>${rot}</span><small>${xs.length}</small>
        <button class="hc-col-add" data-kb-nova="${cat}" title="Nova tarefa em ${rot}">${hci("mais", 2.2)}</button></div>
      <div class="hc-kb-lista">${xs.map(hcCardKb).join("") || `<div class="hc-kb-vazio">Arraste tarefas para cá</div>`}</div></div>`;
  }).join("")}</div>`;
}
function hcRenderTimeline() {
  const el = $("#hcTimeline"); if (!el) return;
  if (!HC.carregado || !dados) { el.innerHTML = `<div class="vazio">Carregando…</div>`; return; }
  const hoje = hcHoje(), ini = HC.tlIni || hcDia(hoje, -7), N = 35, dias = Array.from({ length: N }, (_, k) => hcDia(ini, k)), fim = dias[N - 1];
  const MES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  const L = hcTarefas(), porCel = {};
  L.forEach(x => { if (x.data && x.data >= ini && x.data <= fim) { const k = (hcCli(x.cli) ? x.cli : "") + "|" + x.data; (porCel[k] = porCel[k] || []).push(x); } });
  const linhas = hcClientes().filter(c => HC.kbCli === "todos" || HC.kbCli === c.slug).map(c => [c.slug, c.nome, c]);
  if (HC.kbCli === "todos" || HC.kbCli === "") linhas.push(["", "Sem cliente", null]);
  const semData = L.filter(x => !x.data && !x.cron);
  const fds = d => { const w = new Date(d + "T12:00").getDay(); return w === 0 || w === 6; };
  const chip = x => `<div class="hc-tl-chip${x.cron ? " cron" : ""}" ${x.cron ? `data-cron="${esc(x.slug)}|${x.i}"` : `data-nid="${esc(x.n.id)}" draggable="true"`}
    style="--nc:${x.cron ? HC_NOTA_CORES[HC_CAT_COR[x.cat]] : hcCorNota(x.n)}" title="${esc(`${x.titulo} · ${HC_CAT_NOME[x.cat]}${x.tipo ? " · " + x.tipo : ""}${x.cron ? " · cronograma" : ""}`)}">${x.cat === "publicado" ? "✓ " : ""}${esc(x.titulo || "Sem título")}</div>`;
  const cab = dias.map((d, k) => { const dt = new Date(d + "T12:00");
    return `<div class="hc-tl-h${d === hoje ? " hoje" : ""}${fds(d) ? " fds" : ""}">${k === 0 || d.endsWith("-01") ? `<em>${MES[dt.getMonth()]}</em>` : ""}<small>${DIAS[dt.getDay()]}</small><b>${d.slice(8)}</b></div>`; }).join("");
  const corpo = linhas.map(([slug, nome, c]) => `<div class="hc-tl-n">${c?.logo ? `<img src="${arq(c.logo)}" alt="">` : `<span>${esc(pedIni(nome))}</span>`}<b>${esc(nome)}</b></div>`
    + dias.map(d => `<div class="hc-tl-c${d === hoje ? " hoje" : ""}${fds(d) ? " fds" : ""}" data-dia="${d}">${(porCel[slug + "|" + d] || []).map(chip).join("")}</div>`).join("")).join("");
  el.innerHTML = hcFiltrosHtml() + `<div class="hc-tl-nav"><button class="hc-bt peq" data-tl="-7">‹ Semana anterior</button><button class="hc-bt peq" data-tl="0">Hoje</button>
      <button class="hc-bt peq" data-tl="7">Próxima semana ›</button><span>${hcDM(ini)} – ${hcDM(fim)} · arraste uma tarefa para outro dia para mudar a data</span></div>
    <div class="hc-tl-wrap"><div class="hc-tl" style="grid-template-columns:190px repeat(${N}, 92px)"><div class="hc-tl-h hc-tl-canto">Cliente</div>${cab}${corpo}</div></div>
    ${semData.length ? `<h4 class="hc-tl-sub">Sem data definida</h4><div class="hc-tl-sem">${semData.map(chip).join("")}</div>` : ""}`;
}

/* ---------- topo, status, busca ---------- */
function hcTopo() {
  const eu = $("#hcEu"); if (!eu) return;
  eu.textContent = P.logado && P.eu?.nome ? P.eu.nome.trim().charAt(0).toUpperCase() : "?";
  eu.title = P.logado ? P.eu?.nome || "" : "Entrar";
  const gw = dados?.cli?.gateway, alerta = (dados?.producoes || []).some(p => p.atrasada) || (gw && !/Gateway is running/i.test(gw));
  $("#hcSino").classList.toggle("ponto", !!alerta);
  document.querySelectorAll("#hcVistas button").forEach(b => b.classList.toggle("on", b.dataset.vista === HC.vista));
}
function hcStatus() {
  const el = $("#hcStatus"); if (!el) return;
  const nCli = hcClientes().length, nT = HC.S.notas.length + hcCron().length;
  let cls = "", txt;
  if (!HC.carregado) { cls = "neutro"; txt = "Carregando canvas…"; }
  else if (HC.salvando) { cls = "neutro"; txt = "Salvando…"; }
  else if (HC.status === "erro") { cls = "erro"; txt = "Falha ao salvar — tentando de novo"; }
  else if (HC.sujo && !P.logado) { cls = "alerta"; txt = "Alterações só neste navegador"; }
  else if (HC.sujo) { cls = "neutro"; txt = "Salvando em instantes…"; }
  else txt = HC.salvoEm ? `Salvo ${hcRel(HC.salvoEm)}${HC.por && HC.por !== P.eu?.nome ? " por " + HC.por : ""}` : "Pronto para organizar";
  const conflito = !!hcLS("hc-conflito");
  el.className = "hc-status " + cls;
  el.innerHTML = `<i>${hci(cls === "erro" || cls === "alerta" ? "alerta" : "check", 2.8)}</i><span>${nCli} cliente${nCli === 1 ? "" : "s"} • ${nT} tarefa${nT === 1 ? "" : "s"} no quadro • ${esc(txt)}</span>`
    + (HC.sujo && !P.logado && HC.carregado ? `<button data-st="entrar">Entrar para salvar</button>` : "")
    + (conflito ? `<button data-st="recuperar">Recuperar minha versão</button><button data-st="descartar" title="Descartar a versão guardada">✕</button>` : "");
  const u = $('#hcCtl [data-c="desfazer"]'); if (u) { u.disabled = !HC.undo.length; $('#hcCtl [data-c="refazer"]').disabled = !HC.redo.length; }
}
function hcBuscaMarcar() {
  const itens = $("#hcItens"); if (!itens) return; const b = HC.busca.trim().toLowerCase();
  itens.classList.toggle("buscando", !!b);
  itens.querySelectorAll("[data-id], [data-cron]").forEach(el => el.classList.toggle("achado", !!b && el.textContent.toLowerCase().includes(b)));
}
function hcBuscaProx() {
  if (HC.vista !== "canvas" || !HC.busca.trim()) return;
  const L = [...$("#hcItens").querySelectorAll(".achado")].filter(el => !el.querySelector(".achado"));
  if (!L.length) return toast("Nada encontrado no quadro.", 2000);
  const el = L[HC.buscaI++ % L.length], r = hcRectEl(el), p = $("#hcPalco"), z = Math.max(HC.vp.z, .8);
  HC.vp = { z, x: p.clientWidth / 2 - (r.x + r.w / 2) * z, y: p.clientHeight / 2 - (r.y + r.h / 2) * z }; hcAplicarVp();
  el.classList.remove("piscar"); void el.offsetWidth; el.classList.add("piscar");
}
function hcPop(tipo) {
  const p = $("#hcPop"); if (p.classList.contains("on") && p.dataset.t === tipo) return p.classList.remove("on");
  p.dataset.t = tipo;
  if (tipo === "sino") {
    const ps = (dados?.producoes || []).slice(0, 6);
    p.innerHTML = `<small>Próximas criações</small>${ps.map(x => `<div class="hc-pop-it"><b>${esc(hcDM(x.dia_criacao))}</b><span>${esc(x.cliente_nome)} — ${esc(x.tema || "")}</span>${x.atrasada ? "<em>atrasada</em>" : ""}</div>`).join("")
      || `<div class="hc-pop-it"><span>Nada pendente no cronograma.</span></div>`}${dados ? `<small>Sistema</small><div class="pilulas">${pilulas(dados)}</div>` : ""}`;
  } else {
    p.innerHTML = P.logado
      ? `<small>${esc(P.eu?.nome || "")}${P.eu?.papel === "admin" ? " · admin" : ""}</small><div class="hc-pop-it"><span>As mudanças no canvas são salvas automaticamente para toda a equipe.</span></div>${hcMI("pedidos", "coment", "Abrir Pedidos")}`
      : `<small>Você não entrou</small><div class="hc-pop-it"><span>Entre para salvar o canvas no servidor. Até lá, as mudanças ficam só neste navegador.</span></div>${hcMI("pedidos", "pessoaMais", "Entrar")}`;
  }
  p.classList.add("on");
}
function hcVista(v) {
  HC.vista = v; hcLSset("hc-vista", v);
  document.querySelectorAll("#hc .hc-vista").forEach(x => x.classList.toggle("on", x.dataset.v === v));
  if (v !== "kanban") $("#hcKanban").innerHTML = "";
  if (v !== "timeline") $("#hcTimeline").innerHTML = "";
  hcFecharMenu(); hcSelbar(); hcRender();
  if (v === "canvas") requestAnimationFrame(hcAoMostrar);
}

/* ---------- montagem e eventos ---------- */
(function hcMontar() {
  const raiz = $("#hc"); if (!raiz) return;
  raiz.innerHTML = `<header class="hc-topo">
      <div class="hc-marca"><span>H</span><b>Hermes</b></div>
      <div class="hc-tit"><h2>Quadro geral</h2><p>Organize cronogramas, ideias e produção em um só canvas</p></div>
      <div class="hc-acoes">
        <button class="hc-bt prim" id="hcNovoQ" title="Novo quadro">${hci("mais", 2.2)}<span>Novo quadro</span></button>
        <button class="hc-bt" id="hcAddCli" title="Nova empresa">${hci("pessoaMais")}<span>Nova empresa</span></button>
        <div class="hc-seg" id="hcVistas">${[["canvas", "Canvas"], ["kanban", "Kanban"], ["timeline", "Timeline"]].map(([k, r]) => `<button data-vista="${k}">${r}</button>`).join("")}</div>
        <label class="hc-busca">${hci("busca")}<input id="hcBusca" type="search" placeholder="Buscar no quadro…" autocomplete="off" aria-label="Buscar no quadro"></label>
        <div class="hc-dir"><button class="hc-ic" id="hcSino" title="Notificações">${hci("sino")}</button><button class="hc-av" id="hcEu" title="Perfil">?</button><div class="hc-pop" id="hcPop"></div></div>
      </div></header>
    <div class="hc-corpo">
      <div class="hc-vista" data-v="canvas">
        <div class="hc-palco f-sel" id="hcPalco"><div class="hc-mundo" id="hcMundo"><div id="hcItens"></div><svg class="hc-fios" id="hcFios" aria-hidden="true"></svg></div><div class="hc-laco" id="hcLaco"></div></div>
        <nav class="hc-ferr" id="hcFerr" aria-label="Ferramentas">${HC_FERR.map(([k, r, i, t]) => `<button data-f="${k}" title="${r} (${t})">${hci(i)}<span>${r}</span></button>`).join("")}</nav>
        <div class="hc-selbar" id="hcSelbar"></div>
        <canvas class="hc-mini" id="hcMini" title="Minimapa: clique ou arraste para navegar"></canvas>
        <div class="hc-ctl" id="hcCtl">
          <div class="hc-ctl-g"><button data-c="desfazer" title="Desfazer (Ctrl+Z)">${hci("desfazer")}</button><button data-c="refazer" title="Refazer (Ctrl+Y)">${hci("refazer")}</button></div>
          <div class="hc-ctl-g"><button data-c="menos" title="Afastar (−)">${hci("menos", 2.2)}</button><button data-c="cem" id="hcZoomV" title="Voltar para 100%">100%</button><button data-c="mais" title="Aproximar (+)">${hci("mais", 2.2)}</button></div>
          <div class="hc-ctl-g"><button data-c="mapa" title="Exibir minimapa">${hci("mapa")}</button><button data-c="organizar" title="Organizar quadros em grade">${hci("grade")}</button>
            <button data-c="ajustar" title="Ajustar à tela (0)">${hci("ajustar")}<span>Ajustar à tela</span></button></div>
        </div>
      </div>
      <div class="hc-vista hc-lista" data-v="kanban" id="hcKanban"></div>
      <div class="hc-vista hc-lista" data-v="timeline" id="hcTimeline"></div>
      <div class="hc-status" id="hcStatus"></div>
    </div>
    <div class="hc-menu" id="hcMenu"></div>
    <div class="hc-modal" id="hcModal"></div>`;

  const palco = $("#hcPalco");
  palco.addEventListener("pointerdown", hcPointerDown);
  palco.addEventListener("pointermove", e => { if (!HC.arrasto && HC.ferr === "con" && HC.conDe) { HC.conPt = hcPt(e); hcAgendarFios(); } });
  palco.addEventListener("wheel", e => {
    const l = e.target.closest(".hc-col-lista");
    if (l && !e.ctrlKey && l.scrollHeight > l.clientHeight) return;          // rola a coluna do quadro
    e.preventDefault();
    const r = palco.getBoundingClientRect();
    if (!e.ctrlKey && Math.abs(e.deltaX) > Math.abs(e.deltaY)) { HC.vp.x -= e.deltaX; return hcAplicarVp(); }
    hcZoom(HC.vp.z * Math.exp(-e.deltaY * (e.deltaMode === 1 ? .05 : .0015)), e.clientX - r.left, e.clientY - r.top);
  }, { passive: false });
  palco.addEventListener("click", e => {
    const b = e.target.closest("[data-acao]"); if (!b || b.dataset.acao === "redim") return;
    const id = b.closest("[data-id]")?.dataset.id;
    if (b.dataset.acao === "menu") { const r = b.getBoundingClientRect(); return hcMenuElemento(id, r.right - 220, r.bottom + 6); }
    if (b.dataset.acao === "recolher") return hcMudar(() => { const q = hcQ(id); if (q) q.recolhido = !q.recolhido; });
    if (b.dataset.acao === "add-nota") return hcEditarNota({ quadro: b.dataset.q, cat: hcCatOk(b.dataset.cat) }, true);
    if (b.dataset.acao === "cron") return hcModalCron(b.dataset.slug);
  });
  palco.addEventListener("dblclick", e => {
    if (e.target.closest("[data-acao], [contenteditable=true]") || HC.ferr !== "sel") return;
    const cr = e.target.closest("[data-cron]"); if (cr) return hcModalCron(cr.dataset.cron.split("|")[0]);
    const el = e.target.closest("[data-id]");
    if (!el) { const pt = hcPt(e); return hcEditarNota({ x: hcGrid(pt.x - 100), y: hcGrid(pt.y - 40) }, true); }
    const a = hcAchar(el.dataset.id); if (!a) return;
    if (a.tipo === "nota") hcEditarNota(a.o);
    else if (a.tipo === "texto") hcEditarTexto(el);
    else if (a.tipo === "coment") hcEditarComent(a.o);
    else if (a.o.tipo === "cliente") hcModalCron(a.o.slug); else hcModalQuadro(a.o);
  });
  palco.addEventListener("contextmenu", e => {
    e.preventDefault();
    const hit = e.target.closest(".hc-hit");
    if (hit) { HC.conSel = hit.dataset.con; hcDesenharFios(); return hcMenuConexao(HC.conSel, e.clientX, e.clientY); }
    const el = e.target.closest("[data-id]");
    if (el) return hcMenuElemento(el.dataset.id, e.clientX, e.clientY);
    hcMenuVazio(hcPt(e), e.clientX, e.clientY);
  });
  $("#hcMenu").addEventListener("click", hcMenuClique);
  $("#hcFerr").addEventListener("click", e => { const b = e.target.closest("[data-f]"); if (b) hcFerramenta(b.dataset.f); });
  $("#hcSelbar").addEventListener("click", e => {
    const k = e.target.closest("[data-sb]")?.dataset.sb; if (!k) return;
    if (k === "agrupar" || k === "desagrupar") return hcAgrupar(k === "agrupar");
    if (k === "dup") return hcDuplicar([...HC.sel]);
    if (k === "del") return hcExcluir([...HC.sel]);
    hcAlinhar(k);
  });
  $("#hcCtl").addEventListener("click", e => {
    const b = e.target.closest("[data-c]"); if (!b) return;
    ({ desfazer: () => hcDesfazer(false), refazer: () => hcDesfazer(true), menos: () => hcZoom(HC.vp.z / 1.2), mais: () => hcZoom(HC.vp.z * 1.2), cem: () => hcZoom(1),
       ajustar: hcAjustar, organizar: hcOrganizar, mapa: () => { HC.mini = !HC.mini; hcLSset("hc-mini", HC.mini); hcMini(); } })[b.dataset.c]?.();
  });
  const mini = $("#hcMini");
  const irMini = e => {
    const t = HC.miniT; if (!t) return; const r = mini.getBoundingClientRect();
    const wx = (e.clientX - r.left - t.ox) / t.s, wy = (e.clientY - r.top - t.oy) / t.s;
    HC.vp.x = palco.clientWidth / 2 - wx * HC.vp.z; HC.vp.y = palco.clientHeight / 2 - wy * HC.vp.z; hcAplicarVp();
  };
  mini.addEventListener("pointerdown", e => { mini.setPointerCapture(e.pointerId); HC.miniArr = true; irMini(e); });
  mini.addEventListener("pointermove", e => { if (HC.miniArr) irMini(e); });
  mini.addEventListener("pointerup", () => { HC.miniArr = false; hcMini(); });

  // topo
  $("#hcNovoQ").onclick = () => { if (HC.vista !== "canvas") hcVista("canvas"); hcModalQuadro(null); };
  $("#hcAddCli").onclick = () => empNova();             // cadastro de empresa fica na aba Empresas (empresas.js)
  $("#hcVistas").addEventListener("click", e => { const b = e.target.closest("[data-vista]"); if (b) hcVista(b.dataset.vista); });
  $("#hcBusca").addEventListener("input", e => { HC.busca = e.target.value; HC.buscaI = 0; HC.vista === "canvas" ? hcBuscaMarcar() : hcRender(); });
  $("#hcBusca").addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); hcBuscaProx(); } });
  $("#hcSino").onclick = () => hcPop("sino");
  $("#hcEu").onclick = () => hcPop("eu");
  $("#hcPop").addEventListener("click", e => { if (e.target.closest('[data-mi="pedidos"]')) { $("#hcPop").classList.remove("on"); $('#abas button[data-aba="pedidos"]').click(); } });
  $("#hcStatus").addEventListener("click", e => {
    const k = e.target.closest("[data-st]")?.dataset.st;
    if (k === "entrar") $('#abas button[data-aba="pedidos"]').click();
    if (k === "recuperar") hcRecuperar();
    if (k === "descartar" && confirm("Descartar a sua versão guardada do canvas?")) { hcLSset("hc-conflito", null); hcStatus(); }
  });
  $("#hcModal").addEventListener("pointerdown", e => { if (e.target.id === "hcModal") hcFecharModal(); });

  // Kanban e Timeline: clique, filtros e arrastar-e-soltar (HTML5)
  for (const el of [$("#hcKanban"), $("#hcTimeline")]) {
    el.addEventListener("click", e => {
      const nova = e.target.closest("[data-kb-nova]"); if (nova) return hcNovaTarefa(nova.dataset.kbNova);
      const tl = e.target.closest("[data-tl]");
      if (tl) { const k = +tl.dataset.tl; HC.tlIni = k ? hcDia(HC.tlIni || hcDia(hcHoje(), -7), k) : null; return hcRender(); }
      const cr = e.target.closest("[data-cron]"); if (cr) return hcModalCron(cr.dataset.cron.split("|")[0]);
      const c = e.target.closest("[data-nid]"); if (c) return hcEditarNota(hcNota(c.dataset.nid));
    });
    el.addEventListener("change", e => {
      if (e.target.id === "hcFCli") { HC.kbCli = e.target.value; hcRender(); }
      if (e.target.id === "hcFCron") { HC.kbCron = e.target.checked; hcRender(); }
    });
    el.addEventListener("dragstart", e => { const c = e.target.closest?.("[data-nid]"); if (!c) return; HC.dnd = c.dataset.nid; e.dataTransfer.setData("text/plain", c.dataset.nid); e.dataTransfer.effectAllowed = "move"; });
    el.addEventListener("dragend", () => { HC.dnd = null; el.querySelectorAll(".alvo").forEach(x => x.classList.remove("alvo")); });
    el.addEventListener("dragover", e => {
      const alvo = e.target.closest?.(".hc-kb-col, .hc-tl-c"); if (!alvo || !HC.dnd) return;
      e.preventDefault(); el.querySelectorAll(".alvo").forEach(x => x !== alvo && x.classList.remove("alvo")); alvo.classList.add("alvo");
    });
    el.addEventListener("drop", e => {
      const alvo = e.target.closest?.(".hc-kb-col, .hc-tl-c"), n = hcNota(HC.dnd || e.dataTransfer.getData("text/plain")); HC.dnd = null;
      if (!alvo || !n) return; e.preventDefault();
      hcMudar(() => { if (alvo.dataset.cat) hcMoverCat(n, alvo.dataset.cat); else if (alvo.dataset.dia) n.data = hcISO(alvo.dataset.dia); });
    });
  }

  // teclado
  document.addEventListener("keydown", e => {
    if (!$("#visao")?.classList.contains("ativo") || $("#visao").dataset.pn !== "quadro") return;
    if ($("#hcModal").classList.contains("on")) { if (e.key === "Escape") hcFecharModal(); return; }
    if (e.target.closest?.("input, textarea, select, [contenteditable=true]") || $("#lupa")?.classList.contains("aberta")) return;
    const k = e.key.toLowerCase(), ctrl = e.ctrlKey || e.metaKey;
    if (ctrl && k === "z") { e.preventDefault(); return hcDesfazer(e.shiftKey); }
    if (ctrl && k === "y") { e.preventDefault(); return hcDesfazer(true); }
    if (k === "escape") {
      hcFecharMenu(); $("#hcPop").classList.remove("on");
      if (HC.ferr !== "sel") return hcFerramenta("sel");
      HC.sel.clear(); HC.conSel = null; hcPintarSel(); return hcDesenharFios();
    }
    if (HC.vista !== "canvas") return;
    if (k === "delete" || k === "backspace") {
      e.preventDefault();
      if (HC.conSel) { const id = HC.conSel; return hcMudar(() => { HC.S.conexoes = HC.S.conexoes.filter(c => c.id !== id); HC.conSel = null; }); }
      return HC.sel.size && hcExcluir([...HC.sel]);
    }
    if (ctrl && k === "d") { e.preventDefault(); return HC.sel.size && hcDuplicar([...HC.sel]); }
    if (ctrl && k === "g") { e.preventDefault(); return hcAgrupar(!e.shiftKey); }
    if (ctrl && k === "a") { e.preventDefault(); HC.sel = new Set([...$("#hcItens").querySelectorAll(":scope > [data-id]")].map(x => x.dataset.id)); return hcPintarSel(); }
    if (ctrl || e.altKey) return;
    if (k === " ") { e.preventDefault(); HC.espaco = true; palco.classList.add("pan-pronto"); return; }
    if (k === "+" || k === "=") return hcZoom(HC.vp.z * 1.2);
    if (k === "-") return hcZoom(HC.vp.z / 1.2);
    if (k === "0") return hcAjustar();
    const f = HC_FERR.find(x => x[3].toLowerCase() === k); if (f) hcFerramenta(f[0]);
  });
  document.addEventListener("keyup", e => { if (e.key === " ") { HC.espaco = false; palco.classList.remove("pan-pronto"); } });
  document.addEventListener("pointerdown", e => {
    if (!e.target.closest?.("#hcMenu")) hcFecharMenu();
    if (!e.target.closest?.(".hc-dir")) $("#hcPop")?.classList.remove("on");
  }, true);
  document.querySelectorAll("#abas button").forEach(b => b.addEventListener("click", () => {
    if (b.dataset.aba === "visao" && $("#visao").dataset.pn === "quadro") requestAnimationFrame(() => { hcRender(); hcAoMostrar(); });
  }));
  window.addEventListener("beforeunload", e => { if (HC.sujo && P.logado) { e.preventDefault(); e.returnValue = ""; } });
  new ResizeObserver(() => { hcDesenharFios(); hcAgendarMini(); }).observe(palco);
  document.fonts?.ready.then(() => hcDesenharFios());

  // salvar quando alguém entrar; buscar mudanças feitas por outras pessoas
  setInterval(() => { if (HC.sujo && !HC.salvando && P.logado && HC.status === "local") hcSalvar(); else hcStatus(); }, 15000);
  setInterval(async () => {
    if (!HC.carregado || HC.sujo || HC.salvando || HC.arrasto || HC.editando || $("#hcModal").classList.contains("on") || document.hidden) return;
    try {
      const j = await (await fetch("/api/canvas", { cache: "no-store" })).json();
      if ((j.versao || 0) > HC.versao && !HC.sujo && !HC.arrasto && !HC.editando) {
        HC.versao = j.versao; HC.por = j.por || ""; HC.salvoEm = (j.atualizado || 0) * 1000; HC.S = hcNormalizar(j.dados);
        HC.undo = []; HC.redo = []; HC.sel.clear(); hcGarantir(); hcRender();
      }
    } catch (e) {}
  }, 45000);

  hcFerramenta("sel"); hcAplicarVp(); hcVista(HC.vista); hcCarregar();
})();
