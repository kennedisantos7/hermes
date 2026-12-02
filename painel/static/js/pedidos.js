// ---------- Pedidos ao Hermes (área com senha) ----------
const P = { logado: false, conversas: [], atual: null, conv: null, anexos: [], timer: 0, enviando: false };
const api = async (url, corpo) => {
  const r = await fetch(url, corpo === undefined ? { cache: "no-store" } :
    { method: "POST", headers: { "Content-Type": "application/json", "X-Painel": "1" }, body: JSON.stringify(corpo) });
  const j = await r.json().catch(() => ({}));
  if (r.status === 401 && url !== "/api/login") { P.logado = false; pedRender(); }
  if (!r.ok) throw new Error(j.erro || "HTTP " + r.status);
  return j;
};
const ROTULO = { "rodando": "trabalhando", "na fila": "na fila", "concluido": "concluído", "erro": "erro", "cancelado": "cancelado", "interrompido": "interrompido" };
const ATALHOS = [
  ["Produzir próxima peça", c => `Produza agora a próxima peça pendente do cronograma${c ? "" : " (diga de qual cliente)"} e mande para o Drive.`],
  ["Refazer peça", () => "Refaça a peça <nome da pasta ou data> com esta mudança: "],
  ["Mudar algo na peça", () => "Na peça <nome/data>, mude: "],
  ["Cliente novo", () => "Cadastre o cliente novo <Nome> a partir da pasta do Drive \"Clientes e Projetos/<pasta>\" e crie a rotina."],
  ["Cronograma", () => "Atualize o cronograma com isto: "],
  ["Cota do ChatGPT", () => "Como está a cota do ChatGPT e o disjuntor de segurança?"],
];
function pedClientes() { return (dados?.clientes || []).map(c => [c.slug, c.nome]); }
const fmtRotulo = f => `${f.nome} (${f.tamanho})`;
function fmtDoCliente(slug) { return (dados?.clientes || []).find(c => c.slug === slug)?.formatos || []; }
function fmtSel(slug) {                       // formatos marcados para o próximo pedido (padrão: os ativos)
  P.fmtSel = P.fmtSel || {};
  if (!P.fmtSel[slug]) P.fmtSel[slug] = new Set(fmtDoCliente(slug).filter(f => f.ativo !== false).map(fmtRotulo));
  return P.fmtSel[slug];
}
function fmtLinha(slug) {
  if (!slug) return "";
  const fs = fmtDoCliente(slug), sel = fmtSel(slug);
  return `<div class="linha"><span class="fmt-rot">Formatos:</span>
    ${fs.map(f => `<button class="btn chip fmt ${sel.has(fmtRotulo(f)) ? "on" : ""}" data-fmt="${esc(fmtRotulo(f))}">${esc(f.nome)}<small>${esc(f.tamanho)}</small></button>`).join("")
      || '<span class="fmt-rot">nenhum cadastrado (sai no tamanho do template)</span>'}
    <button class="btn chip" id="pedFmtEd">✎ Editar formatos</button></div>`;
}
function imagensDoTexto(txt) {      // pastas de saída citadas na resposta -> miniaturas
  const out = [], vistos = new Set();
  for (const m of (txt || "").matchAll(/saida\/([a-z0-9-]+)\/([A-Za-z0-9._-]+)/g)) {
    const c = (dados?.clientes || []).find(x => x.slug === m[1]); const s = c?.saidas.find(x => x.nome === m[2].replace(/\/$/, ""));
    if (s && !vistos.has(s.nome)) { vistos.add(s.nome); out.push(...s.imagens); }
  }
  return out.slice(0, 16);
}
/* ---------- Pedidos: peças do layout em 3 colunas ---------- */
const ICO = {
  busca: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  filtro: '<path d="M4 6h16M7 12h10M10 18h4"/>',
  mais: '<path d="M12 5v14M5 12h14"/>',
  loja: '<path d="M3 9l1.5-5h15L21 9"/><path d="M3 9h18v1.5a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0z"/><path d="M5 13v8h14v-8"/><path d="M10 21v-5h4v5"/>',
  seta: '<path d="m6 9 6 6 6-6"/>',
  raio: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  sino: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
  brilho: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
  ajuste: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
  variar: '<path d="M17 2l4 4-4 4"/><path d="M3 11V9a3 3 0 0 1 3-3h15"/><path d="M7 22l-4-4 4-4"/><path d="M21 13v2a3 3 0 0 1-3 3H3"/>',
  clipe: '<path d="m21.4 11-9.2 9.2a6 6 0 0 1-8.5-8.5l9.2-9.2a4 4 0 0 1 5.7 5.7l-9.2 9.2a2 2 0 0 1-2.8-2.8l8.5-8.5"/>',
  enviar: '<path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4z"/>',
  olho: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  baixar: '<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/>',
  check2: '<path d="m2 13 4 4L16 7"/><path d="m11 16 1 1L22 7"/>',
  okc: '<circle cx="12" cy="12" r="10"/><path d="m8 12 3 3 5-6"/>',
  grade: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  pasta: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  imagem: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5L5 20"/>',
  tela: '<rect x="2" y="4" width="20" height="13" rx="2"/><path d="M8 21h8M12 17v4"/>',
  faixa: '<rect x="2" y="8" width="20" height="8" rx="2"/><path d="M6 12h12"/>',
  painelE: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/>',
  painelD: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M15 4v16"/>',
  verif: '<path d="M12 2l2.4 2.1 3.2-.3.9 3.1 2.8 1.6-1.2 3 1.2 3-2.8 1.6-.9 3.1-3.2-.3L12 22l-2.4-2.1-3.2.3-.9-3.1-2.8-1.6 1.2-3-1.2-3 2.8-1.6.9-3.1 3.2.3z"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
  ck: '<path d="m5 12 5 5 9-10"/>',
};
const ic = (k, w = 1.8) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${ICO[k]}</svg>`;
const ACOES = [["Gerar peça", "brilho", 0], ["Ajustar criativo", "ajuste", 2], ["Criar variação", "variar", -1]];   // índice em ATALHOS (-1 = variação)
const VARIACAO = c => `Crie uma variação da peça <nome da pasta ou data>${c ? "" : " (diga de qual cliente)"} mudando: `;
const PED_GRUPOS = ["Hoje", "Ontem", "Anteriores"];
const pedCli = slug => (dados?.clientes || []).find(c => c.slug === slug) || null;
const pedCliAtual = () => P.cliente ?? (P.conv?.cliente || "");
const pedGwOk = () => !dados || /Gateway is running/i.test(dados.cli?.gateway || "");
const pedHora = ts => ts ? new Date(ts * 1000).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : "";
const pedHoraMsg = ts => !ts ? "" : new Date(ts * 1000).toDateString() === new Date().toDateString() ? pedHora(ts) : quando(ts);
function pedIni(n) {
  const p = String(n || "?").trim().split(/\s+/).filter(w => /[\p{L}\p{N}]/u.test(w));
  return ((p[0]?.[0] || "?") + (p.length > 1 ? p[1][0] : (p[0]?.[1] || ""))).toUpperCase();
}
function pedAv(slug, nome, cls = "") {
  const c = pedCli(slug);
  if (!c && !slug) return `<span class="av hermes ${cls}">H</span>`;
  if (c?.logo) return `<span class="av ${cls}"><img src="${arq(c.logo)}" alt=""></span>`;
  return `<span class="av ${cls}" ${c?.cores?.[0] ? `style="--av:${esc(c.cores[0])}"` : ""}>${esc(pedIni(c?.nome || nome))}</span>`;
}
function pedGrupo(ts) { const h = new Date(); h.setHours(0, 0, 0, 0); const t = (ts || 0) * 1000; return t >= +h ? 0 : t >= +h - 864e5 ? 1 : 2; }
function pedFiltra(x) {
  const b = (P.busca || "").trim().toLowerCase(), cn = pedCli(x.cliente)?.nome || x.cliente || "", e = x.estado || "", f = P.filtro || "todos";
  if (b && !`${x.titulo || ""} ${cn}`.toLowerCase().includes(b)) return false;
  return f === "todos" || (f === "andamento" && (e === "rodando" || e === "na fila")) || (f === "concluido" && e === "concluido")
    || (f === "erro" && ["erro", "interrompido", "cancelado"].includes(e)) || (f === "empresa" && (x.cliente || "") === pedCliAtual());
}
function pedListaHTML() {
  const g = [[], [], []]; P.gFechado = P.gFechado || {};
  P.conversas.filter(pedFiltra).forEach(x => g[pedGrupo(x.atualizado)].push(x));
  const html = g.map((xs, i) => !xs.length ? "" : `<div class="pl-gr ${P.gFechado[i] ? "fechado" : ""}">
    <button class="pl-gt" data-grupo="${i}"><i></i>${PED_GRUPOS[i]}${ic("seta", 2)}</button><div class="pl-itens">${xs.map(x => {
      const cn = pedCli(x.cliente)?.nome;
      const hora = i === 2 ? (x.atualizado ? new Date(x.atualizado * 1000).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }) : "") : pedHora(x.atualizado);
      return `<button class="conv pl-conv ${x.id === P.atual ? "ativo" : ""}" data-id="${esc(x.id)}">${pedAv(x.cliente, cn || x.titulo)}
        <b>${esc(cn || x.titulo)}</b><time>${hora}</time>
        <small title="${esc(ROTULO[x.estado] || x.estado || "")}"><span class="bolinha ${esc((x.estado || "").replace(" ", "-"))}"></span>${esc(cn ? x.titulo : "geral")}</small></button>`;
    }).join("")}</div></div>`).join("");
  return html || `<div class="pd-vazio">${P.conversas.length ? "Nenhuma conversa encontrada." : "Nenhuma conversa ainda."}</div>`;
}
function pedAtualizaLista() { const l = $("#pedConvs"); if (l) { l.innerHTML = pedListaHTML(); pedLigarConvs(); } }
function pedLigarConvs() { document.querySelectorAll("#ped .conv").forEach(b => b.onclick = () => { P.modo = ""; P.mob = "chat"; pedAbrir(b.dataset.id); }); }
function pedFmtNome(slug, w, h) {
  const f = (pedCli(slug)?.formatos || []).find(f => String(f.tamanho || "").replace(/\s/g, "").replace("×", "x").toLowerCase() === `${w}x${h}`);
  return f ? f.nome : "";
}
function pedCard(p, g, i) {                    // um criativo da galeria: prévia + formato + dimensões + ações
  const slug = p.split("/")[1] || "", m = p.split("/").pop().match(/(\d{3,4})x(\d{3,4})/);
  return `<div class="pg-card"><button class="pg-img" data-ver="${g}" data-i="${i}" title="Visualizar"><img loading="lazy" src="${arq(p)}" alt="" data-cli="${esc(slug)}" onload="pedDim(this)"></button>
    <div class="pg-info"><span class="pg-tag">${esc(m ? pedFmtNome(slug, m[1], m[2]) : "")}</span><span class="pg-dim">${m ? `${m[1]}×${m[2]}` : ""}</span></div>
    <div class="pg-acoes"><button class="pg-btn" data-ver="${g}" data-i="${i}">${ic("olho")}Visualizar</button>
      <a class="pg-btn" href="${arqBaixar(p)}" download data-baixar="${g}" data-i="${i}">${ic("baixar")}${CELULAR ? "Salvar" : "Baixar"}</a></div></div>`;
}
function pedDim(img) {                         // dimensões reais da imagem (e o nome do formato, se cadastrado)
  const card = img.closest(".pg-card"); if (!card || !img.naturalWidth) return;
  const w = img.naturalWidth, h = img.naturalHeight, tag = card.querySelector(".pg-tag");
  card.querySelector(".pg-dim").textContent = `${w}×${h}`;
  if (!tag.textContent) tag.textContent = pedFmtNome(img.dataset.cli, w, h);
}
function pedTopo() {
  const ativos = P.conversas.filter(x => x.estado === "rodando" || x.estado === "na fila");
  const nome = P.eu?.nome || "";
  return `<div class="ph">
    <div class="pl-mob">${[["lista", "Conversas"], ["chat", "Chat"], ["info", "Empresa"]].map(([k, n]) =>
      `<button data-mob="${k}" class="${(P.mob || "chat") === k ? "on" : ""}">${n}</button>`).join("")}</div>
    <span class="ph-logo">H</span><b>Hermes</b>
    <div class="ph-dir">
      <button class="ph-ic" data-pop="popSino" title="Notificações">${ic("sino")}${ativos.length || !pedGwOk() ? '<i class="pt"></i>' : ""}</button>
      <button class="ph-av" data-pop="popEu" title="${esc(nome)}">${esc((nome || "?").trim().charAt(0).toUpperCase())}</button>
      <div class="pop" id="popSino"><small>${ativos.length ? "Pedidos em andamento" : "Nenhum pedido em andamento"}</small>
        ${ativos.map(x => `<button class="it" data-abrir="${esc(x.id)}"><span class="bolinha ${esc(x.estado.replace(" ", "-"))}"></span>${esc(x.titulo)}</button>`).join("")}
        ${dados ? `<small>Sistema</small><div class="pilulas">${pilulas(dados)}</div>` : ""}</div>
      <div class="pop" id="popEu"><small>${esc(nome)}${P.eu?.papel === "admin" ? " · admin" : ""}</small>
        ${P.eu?.papel === "admin" ? '<button class="it" id="pedEquipe">Equipe</button>' : ""}
        <button class="it" id="pedSenhaBtn">Trocar senha</button><button class="it" id="pedSair">Sair</button></div>
    </div></div>`;
}
function pedPainelDir(cli) {
  const c = pedCli(cli), ab = P.painel || "empresa";
  const aba = (k, n, i) => `<button class="pd-aba ${ab === k ? "on" : ""}" data-painel="${k}">${ic(i)}${n}</button>`;
  const fmtIc = f => { const [w, h] = String(f.tamanho || "").split(/\s*[x×]\s*/i).map(Number); const r = w / h; return r >= 2.6 ? "faixa" : r >= 1.25 ? "tela" : "imagem"; };
  const fmtTam = f => esc(String(f.tamanho || "").replace(/\s*[x×]\s*/i, " × "));
  const semFmt = '<div class="pd-vazio">Nenhum formato cadastrado (sai no tamanho do template).</div>';
  let emp, fmts, arqs;
  if (!c) emp = fmts = arqs = `<div class="pd-vazio">Selecione uma empresa à esquerda para ver a identidade visual, os formatos e os arquivos dela.</div>`;
  else {
    const fs = c.formatos || [], sel = fmtSel(cli), as = c.arquivos || [], ss = (c.saidas || []).slice(0, 6);
    emp = `<div class="pd-card">
      <div class="pd-emp"><div class="pd-logo">${c.logo ? `<img src="${arq(c.logo)}" alt="">` : esc(pedIni(c.nome))}</div>
        <div><b>${esc(c.nome)}${c.logo && (c.cores || []).length ? `<span title="Identidade visual cadastrada">${ic("verif", 1.6)}</span>` : ""}</b>
          ${c.cidade || c.instagram ? `<small>${esc([c.cidade, c.instagram].filter(Boolean).join(" · "))}</small>` : ""}
          <div class="pd-cores">${(c.cores || []).map(k => `<span style="background:${esc(k)}" title="${esc(k)}"></span>`).join("") || "<small>Sem paleta cadastrada</small>"}</div></div></div>
      <div class="pd-sec"><small>Tipografia</small><b>${esc((c.fontes || []).join(" · ") || "Não cadastrada")}</b></div>
      <div class="pd-sep"></div>
      <div class="pd-id"><b>Identidade da marca</b><p>${esc(c.descricao || "Sem descrição cadastrada.")}</p></div></div>
      <div class="pd-card"><div class="pd-h">Formatos disponíveis</div>${fs.map(f =>
        `<div class="pd-fmt">${ic(fmtIc(f))}<b>${esc(f.nome)}</b><span>${fmtTam(f)}</span></div>`).join("") || semFmt}</div>`;
    fmts = `<div class="pd-card"><div class="pd-h">Formatos do próximo pedido</div><small class="pd-nota">Marque os tamanhos que o Hermes deve produzir.</small>
      ${fs.map(f => `<button class="pd-fmt ${sel.has(fmtRotulo(f)) ? "on" : ""}" data-fmt="${esc(fmtRotulo(f))}">${ic(fmtIc(f))}<b>${esc(f.nome)}</b><span>${fmtTam(f)}</span><i class="ck">${ic("ck", 3)}</i></button>`).join("") || semFmt}
      <button class="btn chip" id="pedFmtEd" style="margin-top:12px">✎ Editar formatos</button></div>`;
    arqs = `<div class="pd-card"><div class="pd-h">Identidade e referências</div>${as.length ? `<div class="pd-arqs">${as.map((a, i) =>
        `<button class="pd-arq" data-arq="${i}" title="${esc(a.nome)}"><img loading="lazy" src="${arq(a.caminho)}" alt=""><span>${esc(a.nome)}</span></button>`).join("")}</div>`
        : '<div class="pd-vazio">Nenhuma imagem cadastrada na pasta da empresa.</div>'}</div>
      ${ss.length ? `<div class="pd-card"><div class="pd-h">Criativos recentes</div><div class="pd-arqs">${ss.map((s, i) =>
        `<button class="pd-arq" data-saida="${i}" title="${esc(s.nome)}"><img loading="lazy" src="${arq(s.imagens[0])}" alt=""><span>${esc(s.nome)}</span></button>`).join("")}</div></div>` : ""}`;
  }
  return `<div class="pl-col pl-dir"><div class="pd-abas">${aba("empresa", "Empresa", "loja")}${aba("formatos", "Formatos", "grade")}${aba("arquivos", "Arquivos", "pasta")}
      <button class="pc-tg pd-fechar" data-tg="dir" title="Recolher painel">${ic("seta", 2)}</button></div>
    <div class="pd-corpo">${["empresa", "formatos", "arquivos"].map((k, i) => `<div class="pd-pn ${ab === k ? "on" : ""}" data-pn="${k}">${[emp, fmts, arqs][i]}</div>`).join("")}</div></div>`;
}
const pedCls = () => `ped3${P.esq === "off" ? " esq-off" : ""}${P.dir ? " dir-" + P.dir : ""} mob-${P.mob || "chat"}`;
function pedAplicarCls() {
  const g = $("#ped .ped3"); if (g) g.className = pedCls();
  document.querySelectorAll("#ped [data-mob]").forEach(b => b.classList.toggle("on", b.dataset.mob === (P.mob || "chat")));
}
const pedMedio = () => matchMedia("(min-width: 901px) and (max-width: 1240px)").matches;
const pedCelular = () => matchMedia("(max-width: 900px)").matches;
function pedPainelVisivel() {                  // garante que o painel da empresa apareça
  if (pedCelular()) P.mob = "info"; else if (pedMedio()) P.dir = "on"; else if (P.dir === "off") P.dir = "";
  pedAplicarCls();
}
function pedRefrescaFmt() {                    // depois de mudar formatos/empresa
  if (P.modo) { const d = $("#ped .pl-dir"); if (d) d.outerHTML = pedPainelDir(pedCliAtual()); pedLigarFmt(); }
  else { P.rascunho = $("#pedTxt")?.value ?? P.rascunho; pedRender(); }
}
function pedLigarFmt() {
  const cli = pedCliAtual();
  document.querySelectorAll("#ped [data-fmt]").forEach(b => b.onclick = () => {
    const s = fmtSel(cli); s.has(b.dataset.fmt) ? s.delete(b.dataset.fmt) : s.add(b.dataset.fmt); pedRefrescaFmt(); });
  $("#pedFmtEd") && ($("#pedFmtEd").onclick = async () => {
    const atual = fmtDoCliente(cli).map(f => `${f.nome}=${f.tamanho}`).join("; ");
    const txt = prompt("Formatos deste cliente, separados por ponto e vírgula (Nome=LARGURAxALTURA).\nEx.: Feed=1080x1350; Telão 4:2=1920x960; Faixa=1176x330", atual || "Feed=1080x1350");
    if (txt === null) return;
    const formatos = txt.split(";").map(x => x.trim()).filter(Boolean).map(x => { const [n, tm] = x.split("="); return { nome: (n || "").trim(), tamanho: (tm || "").trim(), ativo: true }; });
    try { await api("/api/formatos", { cliente: cli, formatos }); delete (P.fmtSel || {})[cli]; await carregar(); toast("Formatos salvos."); }
    catch (e) { toast(e.message, 7000); }
    pedRefrescaFmt();
  });
}
// cliques do workspace (um único ouvinte; o conteúdo de #ped é redesenhado a cada render)
document.addEventListener("click", e => {
  if (!e.target.closest("#ped .pop, #ped [data-pop]")) document.querySelectorAll("#ped .pop.on").forEach(p => p.classList.remove("on"));
});
$("#ped").addEventListener("click", e => {
  const t = e.target.closest("[data-pop],[data-filtro],[data-grupo],[data-tg],[data-mob],[data-painel],[data-ver],[data-baixar],[data-arq],[data-saida],[data-abrir],[data-ac]");
  if (!t) return;
  const d = t.dataset, cli = pedCliAtual();
  if (d.pop) {
    const p = $("#" + d.pop), on = !p.classList.contains("on");
    document.querySelectorAll("#ped .pop.on").forEach(x => x.classList.remove("on")); p.classList.toggle("on", on); return;
  }
  if (d.filtro) {
    P.filtro = d.filtro; t.closest(".pop").classList.remove("on"); pedAtualizaLista();
    document.querySelectorAll("#popFiltro .it").forEach(b => b.classList.toggle("on", b.dataset.filtro === P.filtro));
    $('#ped [data-pop="popFiltro"]').classList.toggle("on", P.filtro !== "todos"); return;
  }
  if (d.grupo) { P.gFechado[d.grupo] = !P.gFechado[d.grupo]; t.parentElement.classList.toggle("fechado"); return; }
  if (d.tg === "mais") { P.mais = !P.mais; t.classList.toggle("on", P.mais); $("#ped .pc-mais")?.classList.toggle("on", P.mais); return; }
  if (d.tg === "esq") { P.esq = P.esq === "off" ? "" : "off"; return pedAplicarCls(); }
  if (d.tg === "dir") { P.dir = pedMedio() ? (P.dir === "on" ? "" : "on") : (P.dir === "off" ? "" : "off"); return pedAplicarCls(); }
  if (d.mob) { P.mob = d.mob; return pedAplicarCls(); }
  if (d.painel) {
    P.painel = d.painel;
    document.querySelectorAll("#ped .pd-aba").forEach(b => b.classList.toggle("on", b.dataset.painel === P.painel));
    document.querySelectorAll("#ped .pd-pn").forEach(b => b.classList.toggle("on", b.dataset.pn === P.painel));
    if (!t.closest(".pl-dir")) pedPainelVisivel(); return;
  }
  if (d.ver) { lupaLista = P.galerias[+d.ver]; lupaI = +d.i; return abrir(); }
  if (d.baixar) { if (CELULAR) { e.preventDefault(); salvarNoCelular([P.galerias[+d.baixar][+d.i]], t); } return; }
  if (d.arq) { lupaLista = (pedCli(cli)?.arquivos || []).map(a => a.caminho); lupaI = +d.arq; return lupaLista.length && abrir(); }
  if (d.saida) { lupaLista = pedCli(cli)?.saidas?.[+d.saida]?.imagens || []; lupaI = 0; return lupaLista.length && abrir(); }
  if (d.abrir) { t.closest(".pop").classList.remove("on"); P.modo = ""; P.mob = "chat"; return pedAbrir(d.abrir); }
  if (d.ac) {
    const k = +d.ac, txt = k < 0 ? VARIACAO($("#pedCli").value) : ATALHOS[k][1]($("#pedCli").value), ta = $("#pedTxt");
    if (!ta) return;
    P.rascunho = txt; ta.value = txt; ta.dispatchEvent(new Event("input")); ta.focus();
  }
});
function pedLogin() {
  return `<div class="login"><h3>Entrar no Hermes</h3>
    <p>Esta área manda pedidos ao Hermes, por isso cada pessoa da equipe tem o seu login. Quem cria os acessos é o
    admin, na tela “Equipe”.</p>
    <input id="pedUsuario" placeholder="E-mail ou usuário" autocomplete="username" >
    <input type="password" id="pedSenha" placeholder="Senha" autocomplete="current-password">
    <button class="btn prim" id="pedEntrar">Entrar</button><small id="pedErro" style="color:var(--erro)"></small></div>`;
}
async function pedEu() { try { const r = await api("/api/eu"); P.logado = r.logado; P.eu = r.logado ? r : null; } catch (e) {} }
async function pedTrocarSenha(primeira) {
  const atual = prompt(primeira ? "Primeiro acesso: troque a senha que você recebeu.\nSenha atual:" : "Senha atual:"); if (atual === null) return;
  const nova = prompt("Nova senha (mínimo 8 caracteres):"); if (!nova) return;
  try { await api("/api/senha", { atual, nova }); toast("Senha trocada. Entre de novo com a nova senha.", 6000); P.logado = false; pedRender(); }
  catch (e) { toast(e.message, 6000); }
}
function telaEmpresa() {
  return `<div class="form"><h3>Nova empresa</h3>
    <small>O Hermes cadastra a empresa com a skill de cliente novo: lê o material, cria marca, cronograma e (se houver calendário) a rotina diária.</small>
    <div class="duas2"><label>Nome da empresa *<input id="emNome" placeholder="Ex.: Padaria Bom Dia"></label>
      <label>Pasta no Google Drive<input id="emPasta" placeholder="Clientes e Projetos/Padaria Bom Dia"></label></div>
    <div class="duas2"><label>Segmento<input id="emSeg" placeholder="Ex.: padaria e confeitaria"></label>
      <label>Cidade<input id="emCidade" placeholder="Ex.: Porto Nacional - TO"></label></div>
    <div class="duas2"><label>Instagram<input id="emInsta" placeholder="@perfil"></label>
      <label>WhatsApp<input id="emZap" placeholder="(63) 9...."></label></div>
    <label>Formatos (Nome=LARGURAxALTURA, separados por ;)<input id="emFmt" value="Feed=1080x1350"></label>
    <label>Observações (tom, ofertas, o que evitar, calendário colado aqui…)<textarea id="emObs"></textarea></label>
    <div class="linha" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
      <label class="btn" style="cursor:pointer;display:inline-flex"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="m21.4 11-9.2 9.2a6 6 0 0 1-8.5-8.5l9.2-9.2a4 4 0 0 1 5.7 5.7l-9.2 9.2a2 2 0 0 1-2.8-2.8l8.5-8.5"/></svg> Anexar logo, modelos, calendário<input type="file" id="emArq" multiple hidden accept="image/*,.pdf,.csv,.txt,.md,.json,.xlsx,.docx,.zip"></label>
      <span class="anexos-sel">${P.anexos.map(a => `<span>📎 ${esc(a.nome)}</span>`).join("")}</span></div>
    <div style="display:flex;gap:8px"><button class="btn" id="emVoltar">Voltar</button><button class="btn prim" id="emCriar" style="margin-left:auto">Cadastrar empresa</button></div>
  </div>`;
}
function telaEquipe() {
  const us = P.usuarios || [];
  return `<div class="form equipe"><h3>Equipe</h3>
    ${P.senhaNova ? `<div class="senha-box">Senha de <b>${esc(P.senhaNova.login)}</b>: <code>${esc(P.senhaNova.senha)}</code><br>
      <small>Copie e mande para a pessoa agora: ela não aparece de novo. No primeiro acesso o painel pede para trocar.</small></div>` : ""}
    <table><tr><th>Nome</th><th>Login</th><th>Papel</th><th></th></tr>
    ${us.map(u => `<tr><td>${esc(u.nome)}</td><td>${esc(u.login)}</td><td>${u.papel === "admin" ? "admin" : "equipe"}${u.trocar ? " · <small>senha provisória</small>" : ""}</td>
      <td style="text-align:right;white-space:nowrap"><button class="btn chip" data-us="${esc(u.id)}" data-acao="senha">Gerar nova senha</button>
      ${u.id !== P.eu?.id ? `<button class="btn chip perigo" data-us="${esc(u.id)}" data-acao="remover">Remover</button>` : ""}</td></tr>`).join("")}</table>
    <h3 style="margin-top:8px">Adicionar pessoa</h3>
    <div class="duas2"><label>E-mail (vira o login)<input id="usLogin" placeholder="nome@gmail.com"></label>
      <label>Nome<input id="usNome" placeholder="Nome da pessoa"></label></div>
    <label>Papel<select id="usPapel"><option value="equipe">Equipe (faz pedidos e cadastra empresas)</option><option value="admin">Admin (também gerencia a equipe)</option></select></label>
    <div style="display:flex;gap:8px"><button class="btn" id="usVoltar">Voltar</button><button class="btn prim" id="usCriar" style="margin-left:auto">Criar acesso</button></div>
  </div>`;
}
function pedRender() {
  const el = $("#ped"); if (!el) return;
  if (!P.logado) {
    el.innerHTML = pedLogin();
    const ir = async () => { try { await api("/api/login", { usuario: $("#pedUsuario").value, senha: $("#pedSenha").value });
                               await pedEu(); await pedLista(); pedRender(); if (P.eu?.trocar) pedTrocarSenha(true); }
                             catch (e) { $("#pedErro").textContent = e.message; } };
    $("#pedEntrar").onclick = ir; $("#pedSenha").onkeydown = e => { if (e.key === "Enter") ir(); };
    return;
  }
  const c = P.conv;
  P.galerias = [];
  const msgs = (c?.mensagens || []).map(m => {
    if (m.de !== "voce" && m.de !== "hermes") return `<div class="msg ${esc(m.de)}"><div class="tx">${esc(m.texto)}</div></div>`;
    const eu = m.de === "voce", mini = eu ? [] : imagensDoTexto(m.texto);
    const g = mini.length ? P.galerias.push(mini) - 1 : -1;
    const autor = m.autor || P.eu?.nome || "?", outro = eu && m.autor && m.autor_login !== P.eu?.login;
    const av = eu ? `<span class="av eu" title="${esc(autor)}">${esc(autor.trim().charAt(0).toUpperCase())}</span>` : `<span class="av hermes">H</span>`;
    return `<div class="pm ${m.de}${mini.length ? " gal" : ""}">${av}<div class="pm-b"><div class="tx">${esc(m.texto)}</div>
      ${(m.formatos || []).length ? `<div class="pm-anx">${m.formatos.map(f => `<span>🖼 ${esc(f)}</span>`).join("")}</div>` : ""}
      ${(m.anexos || []).length ? `<div class="pm-anx">${m.anexos.map(a => `<span>📎 ${esc(a.split(/[\/]/).pop().replace(/^\d{8}-\d{6}-/, ""))}</span>`).join("")}</div>` : ""}
      ${mini.length ? `<div class="pm-ok">${ic("okc", 2)}${mini.length} criativo${mini.length > 1 ? "s produzidos" : " produzido"}</div>
        <div class="pg">${mini.map((p, i) => pedCard(p, g, i)).join("")}</div>` : ""}
      <div class="pm-meta">${outro ? esc(m.autor) + " · " : ""}${pedHoraMsg(m.ts)}${m.duracao_s ? ` · ${Math.round(m.duracao_s / 60) || "<1"} min, ${m.acoes} ações` : ""}${eu ? ic("check2", 2) : ""}</div></div></div>`;
  }).join("");
  const ativo = c && (c.estado === "rodando" || c.estado === "na fila");
  const prog = ativo ? `<div class="trab"><span class="girando"></span>${c.estado === "na fila" ? "Na fila: o Hermes já está com 2 pedidos." :
      `Hermes trabalhando… ${c.inicio ? Math.max(1, Math.round((Date.now() / 1000 - c.inicio) / 60)) + " min" : ""}`}
      ${(c.progresso || []).length ? `<ol>${c.progresso.slice(-12).map(p => `<li>${esc(p.acao)}</li>`).join("")}</ol>` : ""}
      ${c.parcial ? `<div style="margin-top:6px;white-space:pre-wrap">${esc(c.parcial.slice(-600))}</div>` : ""}</div>` : "";
  const cli = P.cliente ?? (c?.cliente || "");
  const cn = pedCli(cli), gOk = pedGwOk(), selF = cli && dados ? [...fmtSel(cli)] : [];
  const est = ativo ? ["alerta", c.estado === "na fila" ? "Na fila do Hermes" : "Hermes trabalhando…"] : gOk ? ["", "Hermes conectado"] : ["erro", "Gateway do Hermes parado"];
  const esq = `<div class="pl-col pl-esq">
      <div class="pl-tit"><b>Pedidos</b><p>Converse com o Hermes: produzir peças, ajustar, cadastrar empresas.</p></div>
      <div class="pl-busca"><label class="pl-campo">${ic("busca")}<input id="pedBusca" placeholder="Buscar conversas..." value="${esc(P.busca || "")}" autocomplete="off"></label>
        <button class="pl-ic ${P.filtro && P.filtro !== "todos" ? "on" : ""}" data-pop="popFiltro" title="Filtrar conversas">${ic("filtro", 2)}</button>
        <div class="pop" id="popFiltro">${[["todos", "Todas as conversas"], ["andamento", "Em andamento"], ["concluido", "Concluídas"], ["erro", "Com erro ou canceladas"], ["empresa", "Só da empresa selecionada"]]
          .map(([k, n]) => `<button class="it ${(P.filtro || "todos") === k ? "on" : ""}" data-filtro="${k}">${n}</button>`).join("")}</div></div>
      <button class="pl-novo" id="pedNova">${ic("mais", 2.2)}Novo pedido</button>
      <div class="pl-emp"><label class="pl-sel" title="Empresa do pedido">${ic("loja")}<span>${esc(cn?.nome || "Geral (sem empresa)")}</span>${ic("seta", 2)}
          <select id="pedCli" aria-label="Empresa"><option value="">Geral (sem empresa)</option>${pedClientes().map(([s, n]) => `<option value="${esc(s)}" ${s === cli ? "selected" : ""}>${esc(n)}</option>`).join("")}</select></label>
        <button class="pl-ic" id="pedEmpresa" title="Cadastrar nova empresa">${ic("mais", 2)}</button></div>
      <div class="pl-convs" id="pedConvs">${pedListaHTML()}</div>
      <div class="pl-rod ${gOk ? "" : "erro"}">${ic("raio")}${gOk ? "Sistema ativo" : "Sistema com alerta"}<i></i></div></div>`;
  const centro = `<div class="pl-col ped-chat">
      <div class="pc-cab">${pedAv(cli, cn?.nome || "", "g")}<div class="pc-nome"><b>${esc(cn?.nome || (c ? c.titulo : "Novo pedido"))}</b><small class="${est[0]}"><i></i>${esc(est[1])}</small></div>
        <div class="pc-bts"><button class="pc-tg tg-esq" data-tg="esq" title="Mostrar/ocultar conversas">${ic("painelE")}</button>
          <button class="pc-tg tg-dir" data-tg="dir" title="Mostrar/ocultar painel da empresa">${ic("painelD")}</button>
          <button class="pc-tg tg-mais ${P.mais ? "on" : ""}" data-tg="mais" title="Mais atalhos">${ic("seta", 2)}</button></div></div>
      <div class="pc-acoes">${ACOES.map(([n, i, k], j) => `${j ? '<span class="sep"></span>' : ""}<button class="pc-ac ${j ? "" : "prim"}" data-ac="${k}">${ic(i)}${n}</button>`).join("")}</div>
      <div class="pc-mais ${P.mais ? "on" : ""}">${ATALHOS.map((a, i) => i === 0 || i === 2 ? "" : `<button class="btn chip" data-at="${i}">${esc(a[0])}</button>`).join("")}</div>
      <div class="msgs" id="pedMsgs">${msgs || `<div class="msg sistema"><b>O que o Hermes pode fazer agora?</b><br>Produzir peças, refazer e ajustar textos, cadastrar empresas, atualizar cronogramas.<br>Escolha a empresa, use uma ação ou escreva. Fotos, PDFs e calendários você anexa pelo clipe.</div>`}${prog}</div>
      <div class="compor">
        <div class="anexos-sel">${P.anexos.map(a => `<span>📎 ${esc(a.nome)}</span>`).join("")}</div>
        ${cli ? `<div class="pc-fmt">Formatos:${selF.length ? selF.map(f => `<span>${esc(f)}</span>`).join("") : "<span>nenhum marcado</span>"}<button class="pc-link" data-painel="formatos">alterar</button></div>` : ""}
        <div class="caixa">
          <label class="pc-anexo" title="Anexar arquivos">${ic("clipe", 1.9)}<input type="file" id="pedArq" multiple hidden accept="image/*,.pdf,.csv,.txt,.md,.json,.xlsx,.docx,.zip"></label>
          <textarea id="pedTxt" rows="1" placeholder="Descreva o próximo criativo..." title="Ctrl+Enter envia">${esc(P.rascunho || "")}</textarea>
          ${ativo ? `<button class="btn perigo" id="pedCancelar">Cancelar</button>` : ""}
          <button class="pc-env" id="pedEnviar" ${ativo || P.enviando ? "disabled" : ""}>${ic("enviar", 2)}<span>${P.enviando ? "Enviando…" : "Enviar"}</span></button>
        </div>
      </div></div>`;
  el.innerHTML = `${pedTopo()}<div class="${pedCls()}">${esq}${centro}${pedPainelDir(cli)}</div>`;
  pedLigarFmt();
  if (P.modo === "empresa" || P.modo === "equipe") {
    el.querySelector(".ped-chat").innerHTML = P.modo === "empresa" ? telaEmpresa() : telaEquipe();
    pedLigarLateral(); P.modo === "empresa" ? pedLigarEmpresa() : pedLigarEquipe(); return;
  }
  const box = $("#pedMsgs"); box.scrollTop = box.scrollHeight;
  const ta = $("#pedTxt"), ajusta = () => { ta.style.height = "auto"; ta.style.height = Math.min(ta.scrollHeight, 160) + "px"; };
  ta.oninput = e => { P.rascunho = e.target.value; ajusta(); }; ajusta();
  $("#pedTxt").onkeydown = e => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) $("#pedEnviar")?.click(); };
  document.querySelectorAll("#ped [data-at]").forEach(b => b.onclick = () => {
    const t = ATALHOS[+b.dataset.at][1]($("#pedCli").value); P.rascunho = t; $("#pedTxt").value = t; ajusta(); $("#pedTxt").focus(); });
  pedLigarLateral();

  $("#pedArq").onchange = async e => {
    for (const f of e.target.files) {
      try {
        toast(`Enviando ${f.name}…`, 0);
        const r = await fetch(`/api/anexo?cliente=${encodeURIComponent($("#pedCli").value)}`,
          { method: "POST", headers: { "X-Painel": "1", "X-Nome": encodeURIComponent(f.name) }, body: f });
        const j = await r.json(); if (!r.ok) throw new Error(j.erro || "falhou");
        P.anexos.push({ nome: f.name, caminho: j.caminho }); toast(`${f.name} anexado.`);
      } catch (err) { toast(`${f.name}: ${err.message}`, 6000); }
    }
    P.rascunho = $("#pedTxt").value; pedRender();
  };
  $("#pedCancelar") && ($("#pedCancelar").onclick = async () => { await api("/api/cancelar", { conversa: P.atual }); pedAbrir(P.atual); });
  $("#pedEnviar").onclick = async () => {
    const texto = $("#pedTxt").value.trim(); if (!texto) return toast("Escreva o pedido.");
    P.enviando = true; pedRender();
    try {
      const slug = $("#pedCli").value;
      const c2 = await api("/api/enviar", { conversa: P.atual, texto, cliente: slug, anexos: P.anexos.map(a => a.caminho),
                                            formatos: slug ? [...fmtSel(slug)] : [] });
      P.atual = c2.id; P.conv = c2; P.anexos = []; P.rascunho = "";
    } catch (e) { toast(e.message, 6000); }
    P.enviando = false; await pedLista(); pedRender(); pedAcompanhar();
  };
}
function pedLigarLateral() {
  pedLigarConvs();
  $("#pedBusca").oninput = e => { P.busca = e.target.value; pedAtualizaLista(); };
  $("#pedCli").onchange = e => {
    P.cliente = e.target.value;
    if (!P.modo) { P.rascunho = $("#pedTxt")?.value ?? P.rascunho; return pedRender(); }
    $("#ped .pl-sel span").textContent = pedCli(P.cliente)?.nome || "Geral (sem empresa)"; pedRefrescaFmt();
  };
  $("#pedNova").onclick = () => { P.modo = ""; P.mob = "chat"; P.atual = null; P.conv = null; P.anexos = []; P.rascunho = ""; P.cliente = ""; pedRender(); };
  $("#pedEmpresa").onclick = () => { P.modo = "empresa"; P.mob = "chat"; P.anexos = []; pedRender(); };
  $("#pedEquipe") && ($("#pedEquipe").onclick = async () => { P.modo = "equipe"; P.mob = "chat"; P.senhaNova = null; await pedUsuarios(); pedRender(); });
  $("#pedSair").onclick = async () => { await api("/api/sair", {}); P.logado = false; P.eu = null; pedRender(); };
  $("#pedSenhaBtn").onclick = () => pedTrocarSenha(false);
}
async function pedUsuarios() { try { P.usuarios = (await api("/api/usuarios")).usuarios; } catch (e) { toast(e.message); } }
function pedLigarEquipe() {
  $("#usVoltar").onclick = () => { P.modo = ""; P.senhaNova = null; pedRender(); };
  $("#usCriar").onclick = async () => {
    const login = $("#usLogin").value.trim();
    try { const r = await api("/api/usuarios/criar", { login, nome: $("#usNome").value.trim(), papel: $("#usPapel").value });
          P.senhaNova = { login, senha: r.senha }; await pedUsuarios(); pedRender(); }
    catch (e) { toast(e.message, 6000); }
  };
  document.querySelectorAll("#ped [data-acao]").forEach(b => b.onclick = async () => {
    const u = (P.usuarios || []).find(x => x.id === b.dataset.us); if (!u) return;
    if (b.dataset.acao === "remover") {
      if (!confirm(`Remover o acesso de ${u.nome} (${u.login})?`)) return;
      try { await api("/api/usuarios/remover", { id: u.id }); toast("Acesso removido."); } catch (e) { toast(e.message, 6000); }
      P.senhaNova = null;
    } else {
      if (!confirm(`Gerar uma senha nova para ${u.nome}? A atual deixa de funcionar.`)) return;
      try { const r = await api("/api/usuarios/senha", { id: u.id }); P.senhaNova = { login: u.login, senha: r.senha }; } catch (e) { toast(e.message, 6000); }
    }
    await pedUsuarios(); pedRender();
  });
}
function pedLigarEmpresa() {
  const guardar = () => { P.emp = { nome: $("#emNome").value, pasta: $("#emPasta").value, seg: $("#emSeg").value, cidade: $("#emCidade").value,
                                    insta: $("#emInsta").value, zap: $("#emZap").value, fmt: $("#emFmt").value, obs: $("#emObs").value }; };
  const e = P.emp || {};
  [["emNome", "nome"], ["emPasta", "pasta"], ["emSeg", "seg"], ["emCidade", "cidade"], ["emInsta", "insta"], ["emZap", "zap"], ["emFmt", "fmt"], ["emObs", "obs"]]
    .forEach(([id, k]) => { if (e[k] !== undefined) $("#" + id).value = e[k]; });
  $("#emNome").oninput = () => { if (!$("#emPasta").dataset.mexeu) $("#emPasta").value = $("#emNome").value ? "Clientes e Projetos/" + $("#emNome").value : ""; };
  $("#emPasta").oninput = () => { $("#emPasta").dataset.mexeu = 1; };
  $("#emVoltar").onclick = () => { P.modo = ""; pedRender(); };
  $("#emArq").onchange = async ev => {
    guardar();
    for (const f of ev.target.files) {
      try { toast(`Enviando ${f.name}…`, 0);
        const r = await fetch(`/api/anexo?cliente=`, { method: "POST", headers: { "X-Painel": "1", "X-Nome": encodeURIComponent(f.name) }, body: f });
        const j = await r.json(); if (!r.ok) throw new Error(j.erro || "falhou"); P.anexos.push({ nome: f.name, caminho: j.caminho }); toast(`${f.name} anexado.`); }
      catch (err) { toast(`${f.name}: ${err.message}`, 6000); }
    }
    pedRender();
  };
  $("#emCriar").onclick = async () => {
    guardar(); const d = P.emp;
    const formatos = d.fmt.split(";").map(x => x.trim()).filter(Boolean).map(x => { const [n, tm] = x.split("="); return { nome: (n || "").trim(), tamanho: (tm || "").trim() }; });
    try {
      const c = await api("/api/empresa", { nome: d.nome, pasta_drive: d.pasta, segmento: d.seg, cidade: d.cidade, instagram: d.insta,
                                            whatsapp: d.zap, observacoes: d.obs, formatos, anexos: P.anexos.map(a => a.caminho) });
      P.modo = ""; P.emp = null; P.anexos = []; P.atual = c.id; P.conv = c; await pedLista(); pedRender(); pedAcompanhar();
      toast("Pedido de cadastro enviado ao Hermes.");
    } catch (err) { toast(err.message, 6000); }
  };
}
async function pedLista() { try { P.conversas = (await api("/api/conversas")).conversas; } catch (e) {} }
async function pedAbrir(id) {
  P.atual = id; try { P.conv = await api("/api/conversa?id=" + encodeURIComponent(id)); } catch (e) { P.conv = null; }
  P.cliente = P.conv?.cliente || "";
  P.anexos = []; pedRender(); pedAcompanhar();
}
function pedAcompanhar() {
  clearTimeout(P.timer);
  if (!P.conv || !["rodando", "na fila"].includes(P.conv.estado)) return;
  P.timer = setTimeout(async () => {
    const antes = P.conv.estado;
    try { P.conv = await api("/api/conversa?id=" + encodeURIComponent(P.atual)); } catch (e) {}
    if (P.conv && P.conv.estado !== antes) { await pedLista(); if (!["rodando", "na fila"].includes(P.conv.estado)) carregar(); }
    if ($("#pedidos").classList.contains("ativo") && !P.modo && !["pedTxt", "pedBusca"].includes(document.activeElement?.id)) pedRender();
    pedAcompanhar();
  }, 2500);
}
