/* ---------- produção + downloads ---------- */
// Galeria: cada produção (pasta de saída) vira um card agrupado por dia; o card abre o visualizador (#prVer).
// Só muda a apresentação: imagens, legendas e downloads continuam os mesmos arquivos de sempre.
const prLS = (k, p) => { try { return localStorage.getItem(k) || p; } catch (e) { return p; } };
let prFiltro = prLS("pr-filtro", "todas"), prOrdem = prLS("pr-ordem", "recentes");
const prAbertos = new Set();                      // cards com detalhes expandidos (sobrevive ao recarregar a cada 60 s)
let prVer = null;                                 // { c, s, i } da produção aberta no visualizador
const PR_FILTROS = [["todas", "Todas"], ["carrossel", "Carrosséis"], ["unica", "Imagem única"], ["legenda", "Com legenda"]];
const PR_ORDENS = [["recentes", "Mais recentes"], ["antigos", "Mais antigos"], ["nome", "Nome (A–Z)"], ["imagens", "Mais imagens"]];
const PR_SETA = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>`;
const PR_PILHA = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="8" width="13" height="13" rx="2"/><path d="M4 16V5a1 1 0 0 1 1-1h11"/></svg>`;
const prId = (c, s) => c.slug + "/" + s.nome;
if (!PR_FILTROS.some(([f]) => f === prFiltro)) prFiltro = "todas";
if (!PR_ORDENS.some(([o]) => o === prOrdem)) prOrdem = "recentes";
const prPassa = (s, f = prFiltro) => f === "carrossel" ? s.imagens.length > 1 : f === "unica" ? s.imagens.length === 1
  : f === "legenda" ? !!s.legenda : true;
function prDia(t) {
  const d = new Date(t * 1000), h = new Date(); h.setHours(0, 0, 0, 0);
  const dif = Math.round((h - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 86400000);
  if (dif === 0) return "Hoje";
  if (dif === 1) return "Ontem";
  return d.toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "2-digit", year: "numeric" });
}

function pecas(d) {
  const cls = d.clientes.filter(c => filtroCliente === "todos" || c.slug === filtroCliente);
  const todos = [];
  cls.forEach(c => c.saidas.forEach(s => todos.push({ c, s })));
  todos.sort((a, b) => b.s.data - a.s.data);
  const blocos = todos.filter(b => prPassa(b.s));
  if (prOrdem === "antigos") blocos.sort((a, b) => a.s.data - b.s.data);
  if (prOrdem === "nome") blocos.sort((a, b) => a.s.nome.localeCompare(b.s.nome, "pt-BR", { numeric: true }));
  if (prOrdem === "imagens") blocos.sort((a, b) => b.s.imagens.length - a.s.imagens.length || b.s.data - a.s.data);
  pecasAtuais = blocos;
  if (prVer) {                                    // visualizador aberto: acompanha a versão nova dos dados
    const novo = todos.find(b => prId(b.c, b.s) === prId(prVer.c, prVer.s));
    if (novo) { prVer.c = novo.c; prVer.s = novo.s; prVer.i = Math.min(prVer.i, novo.s.imagens.length - 1); }
  }
  if (!todos.length) return `<div class="vazio">Nenhuma peça produzida ainda.</div>`;

  const c0 = cls.length === 1 ? cls[0] : null, nImg = todos.reduce((n, b) => n + b.s.imagens.length, 0);
  const contagens = PR_FILTROS.map(([f]) => todos.filter(b => prPassa(b.s, f)).length);
  const cab = `<div class="pr-cab">
      ${c0 ? (c0.logo ? `<img class="pr-logo" src="${arq(c0.logo)}" alt="">` : `<div class="pr-logo">${esc((c0.nome || "?")[0])}</div>`) : ""}
      <div class="pr-cab-txt"><h3>${c0 ? esc(c0.nome) : "Todas as empresas"}</h3>
        <small>${todos.length} produç${todos.length > 1 ? "ões" : "ão"} · ${nImg} imagem(ns) · última em ${quando(todos[0].s.data)}</small></div>
      <div class="pr-ferr">
        <div class="filtro pr-filtros">${PR_FILTROS.map(([f, r], i) =>
          `<button data-pr-filtro="${f}" class="${f === prFiltro ? "ativo" : ""}">${r}<small>${contagens[i]}</small></button>`).join("")}</div>
        <label class="pr-ordem" title="Ordenar">${PR_SETA}<select data-pr-ordem aria-label="Ordenar">${PR_ORDENS.map(([o, r]) =>
          `<option value="${o}"${o === prOrdem ? " selected" : ""}>${r}</option>`).join("")}</select></label>
      </div></div>`;
  if (!blocos.length) return cab + `<div class="vazio">Nenhuma produção neste filtro.</div>`;

  const grupos = [];                              // por dia quando a ordem é por data; senão, um grupo só
  blocos.forEach((b, k) => {
    const g = prOrdem === "recentes" || prOrdem === "antigos" ? prDia(b.s.data) : "";
    if (!grupos.length || grupos[grupos.length - 1].g !== g) grupos.push({ g, itens: [] });
    grupos[grupos.length - 1].itens.push(prCard(b, k));
  });
  return cab + grupos.map(({ g, itens }) => `<div class="pr-grupo">
      ${g ? `<div class="pr-gtit">${esc(g)}<span>${itens.length}</span></div>` : ""}
      <div class="pr-grade">${itens.join("")}</div></div>`).join("");
}
function prCard({ c, s }, k) {
  const n = s.imagens.length, aberto = prAbertos.has(prId(c, s));
  const tit = `${CELULAR ? "Salvar nas Fotos" : "Baixar"} lâmina`;
  return `<article class="pr-card${aberto ? " aberto" : ""}" data-id="${esc(prId(c, s))}">
      <div class="pr-capa">
        <img loading="lazy" src="${arq(s.imagens[0])}" data-p="${k}" data-i="0" alt="${esc(s.nome)}">
        ${n > 1 ? `<span class="pr-qtd">${PR_PILHA}${n}</span>` : ""}
        <a class="baixa1" href="${arqBaixar(s.imagens[0])}" download data-k="${k}" data-i="0" title="${tit} 1">${ICONE_BAIXAR}</a>
      </div>
      <div class="pr-info">
        <div class="pr-txt"><b title="${esc(s.nome)}">${esc(s.nome)}</b><small>${esc(c.nome)} · ${quando(s.data)}</small></div>
        <button class="pr-ic" data-baixar-todas="${k}" title="${rotuloBaixar(n)}" aria-label="${rotuloBaixar(n)}">${ICONE_BAIXAR}</button>
        <button class="pr-ic pr-exp" data-expandir="${k}" title="Detalhes" aria-expanded="${aberto}">${PR_SETA}</button>
      </div>
      <div class="pr-det">
        ${n > 1 ? `<div class="pr-tira">${s.imagens.map((im, i) => `<div class="pr-mini">
            <img loading="lazy" src="${arq(im)}" data-p="${k}" data-i="${i}" alt="lâmina ${i + 1}">
            <a class="baixa1" href="${arqBaixar(im)}" download data-k="${k}" data-i="${i}" title="${tit} ${i + 1}">${ICONE_BAIXAR}</a></div>`).join("")}</div>` : ""}
        ${s.legenda ? `<div class="pr-leg">${esc(s.legenda)}</div>` : `<div class="pr-semleg">Sem legenda</div>`}
        <div class="pr-acoes">
          <button class="btn chip primario" data-baixar-todas="${k}">${ICONE_BAIXAR} ${rotuloBaixar(n)}</button>
          ${s.legenda ? `<button class="btn chip" data-copiar="${k}">Copiar legenda</button>` : ""}
        </div>
      </div>
    </article>`;
}
const rotuloBaixar = n => CELULAR ? `Salvar nas Fotos${n > 1 ? ` (${n})` : ""}` : `Baixar ${n > 1 ? n + " imagens" : "imagem"}`;
function baixar(url) { const a = document.createElement("a"); a.href = url; a.download = ""; document.body.appendChild(a); a.click(); a.remove(); }
async function baixarLista(imgs, botao) {
  if (CELULAR) return salvarNoCelular(imgs, botao);
  if (botao.disabled) return;
  const so = botao.classList.contains("pr-ic");  // botão só com ícone: mostra o progresso na dica
  const txt = botao.innerHTML, dica = botao.title; botao.disabled = true;
  for (let i = 0; i < imgs.length; i++) {
    if (so) botao.title = `Baixando ${i + 1}/${imgs.length}…`; else botao.textContent = `Baixando ${i + 1}/${imgs.length}…`;
    baixar(arqBaixar(imgs[i]));
    await new Promise(r => setTimeout(r, 700));   // intervalo para o navegador aceitar vários downloads
  }
  botao.innerHTML = txt; botao.title = dica; botao.disabled = false;
}
const baixarTodas = (k, botao) => baixarLista(pecasAtuais[k].s.imagens, botao);
async function copiarLegenda(texto, botao) {
  const rot = botao.textContent;
  try { await navigator.clipboard.writeText(texto); botao.textContent = "Legenda copiada ✓"; }
  catch (err) { botao.textContent = "Não foi possível copiar"; }
  setTimeout(() => botao.textContent = rot, 2000);
}

$("#pecas").addEventListener("click", async e => {
  const f = e.target.closest("[data-pr-filtro]");
  if (f) { prFiltro = f.dataset.prFiltro; try { localStorage.setItem("pr-filtro", prFiltro); } catch (er) {} return dados && ($("#pecas").innerHTML = pecas(dados)); }
  const todas = e.target.closest("[data-baixar-todas]");
  if (todas) return baixarTodas(+todas.dataset.baixarTodas, todas);
  const um = e.target.closest("a.baixa1");
  if (um) { e.stopPropagation(); if (CELULAR) { e.preventDefault(); salvarNoCelular([pecasAtuais[+um.dataset.k].s.imagens[+um.dataset.i]], um); } return; }
  const cop = e.target.closest("[data-copiar]");
  if (cop) return copiarLegenda(pecasAtuais[+cop.dataset.copiar].s.legenda, cop);
  const exp = e.target.closest("[data-expandir]");
  if (exp) {
    const el = exp.closest(".pr-card"), id = el.dataset.id, ab = !prAbertos.has(id);
    ab ? prAbertos.add(id) : prAbertos.delete(id);
    el.classList.toggle("aberto", ab); exp.setAttribute("aria-expanded", ab);
    return;
  }
  const im = e.target.closest("img[data-p]"); if (!im) return;
  const { c, s } = pecasAtuais[+im.dataset.p];
  prAbrir(c, s, +im.dataset.i);
});
$("#pecas").addEventListener("change", e => {
  const o = e.target.closest("[data-pr-ordem]"); if (!o) return;
  prOrdem = o.value; try { localStorage.setItem("pr-ordem", prOrdem); } catch (er) {}
  if (dados) $("#pecas").innerHTML = pecas(dados);
});

/* ---------- visualizador ampliado: imagem grande + lâminas + legenda + ações ---------- */
const prVerEl = document.createElement("div");
prVerEl.id = "prVer"; prVerEl.className = "pr-ver";
prVerEl.innerHTML = `<div class="pr-ver-caixa" role="dialog" aria-modal="true" aria-label="Produção">
    <div class="pr-ver-palco"><button class="pr-nav esq" aria-label="anterior">‹</button><img alt=""><button class="pr-nav dir" aria-label="próxima">›</button><span class="pr-ver-cont"></span></div>
    <aside class="pr-ver-lado">
      <div class="pr-ver-cab"><div class="pr-txt"><b></b><small></small></div><button class="pr-ic pr-fechar" aria-label="Fechar" title="Fechar (Esc)">✕</button></div>
      <div class="pr-ver-tira"></div>
      <div class="pr-ver-sec">Legenda</div><div class="pr-leg"></div>
      <div class="pr-ver-acoes">
        <a class="btn pr-b1" href="#" download>${ICONE_BAIXAR} <span></span></a>
        <button class="btn primario pr-bt">${ICONE_BAIXAR} <span></span></button>
        <button class="btn pr-cp">Copiar legenda</button>
      </div>
    </aside></div>`;
document.body.appendChild(prVerEl);
const prV = s => prVerEl.querySelector(s);
function prAbrir(c, s, i) {
  prVer = { c, s, i: i || 0 };
  prV(".pr-ver-cab b").textContent = s.nome;
  prV(".pr-ver-cab small").textContent = `${c.nome} · ${quando(s.data)} · ${s.imagens.length} imagem(ns)`;
  prV(".pr-ver-tira").innerHTML = s.imagens.length > 1
    ? s.imagens.map((im, j) => `<img loading="lazy" src="${arq(im)}" data-j="${j}" alt="lâmina ${j + 1}">`).join("") : "";
  prV(".pr-leg").textContent = s.legenda || "Sem legenda.";
  prV(".pr-leg").classList.toggle("vaz", !s.legenda);
  prV(".pr-cp").hidden = !s.legenda;
  prV(".pr-bt span").textContent = rotuloBaixar(s.imagens.length);
  prV(".pr-bt").hidden = s.imagens.length < 2;
  prV(".pr-b1 span").textContent = CELULAR ? "Salvar nas Fotos" : "Baixar esta imagem";
  prVerEl.classList.add("aberta"); document.body.classList.add("pr-trava");
  prMostrar();
}
function prMostrar() {
  const { s, i } = prVer, n = s.imagens.length;
  prV(".pr-ver-palco img").src = arq(s.imagens[i]);
  prV(".pr-b1").href = arqBaixar(s.imagens[i]);
  prV(".pr-ver-cont").textContent = `${i + 1} / ${n}`;
  prVerEl.querySelectorAll(".pr-nav").forEach(b => b.hidden = n < 2);
  prVerEl.querySelectorAll(".pr-ver-tira img").forEach(m => m.classList.toggle("on", +m.dataset.j === i));
}
function prFechar() { prVer = null; prVerEl.classList.remove("aberta"); document.body.classList.remove("pr-trava"); }
const prPassar = d => { if (!prVer) return; const n = prVer.s.imagens.length; prVer.i = (prVer.i + d + n) % n; prMostrar(); };
prVerEl.addEventListener("click", e => {
  if (!prVer) return;
  if (e.target === prVerEl || e.target.closest(".pr-fechar")) return prFechar();
  if (e.target.closest(".pr-nav.esq")) return prPassar(-1);
  if (e.target.closest(".pr-nav.dir")) return prPassar(1);
  const m = e.target.closest(".pr-ver-tira img[data-j]"); if (m) { prVer.i = +m.dataset.j; return prMostrar(); }
  const b1 = e.target.closest(".pr-b1");
  if (b1 && CELULAR) { e.preventDefault(); return salvarNoCelular([prVer.s.imagens[prVer.i]], b1); }
  const bt = e.target.closest(".pr-bt"); if (bt) return baixarLista(prVer.s.imagens, bt);
  const cp = e.target.closest(".pr-cp"); if (cp) return copiarLegenda(prVer.s.legenda, cp);
});
document.addEventListener("keydown", e => {
  if (!prVer) return;
  if (e.key === "Escape") prFechar();
  if (e.key === "ArrowRight") prPassar(1);
  if (e.key === "ArrowLeft") prPassar(-1);
});
