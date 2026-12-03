const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const arq = p => "/arquivo?p=" + encodeURIComponent(p);
const arqBaixar = p => arq(p) + "&baixar=1";
const quando = t => new Date(t * 1000).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
const ICONE_BAIXAR = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/></svg>`;
const DIAS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
let dados = null, filtroCliente = "todos", lupaLista = [], lupaI = 0, pecasAtuais = [];

/* ---------- celular (iPhone/Android): salvar direto nas Fotos pela folha de compartilhar ---------- */
// No iPhone, link de download vai para o app Arquivos. Com navigator.share({files}) aparece "Salvar imagens" → Fotos.
const CELULAR = (() => {
  try {
    return matchMedia("(pointer: coarse)").matches && !!navigator.canShare &&
           navigator.canShare({ files: [new File([new Blob(["x"])], "t.png", { type: "image/png" })] });
  } catch (e) { return false; }
})();
if (CELULAR) document.body.classList.add("celular");
const cacheArq = new Map();                       // caminho → File (já baixado)
let toastT = 0;
function toast(msg, ms = 3500) {
  const t = $("#toast"); t.textContent = msg; t.classList.add("on");
  clearTimeout(toastT); if (ms) toastT = setTimeout(() => t.classList.remove("on"), ms);
}
function nomeAmigavel(p) {                        // mesmo padrão do servidor: <cliente>_<peça>_<nn>.png
  const partes = p.split("/"), arqv = partes[partes.length - 1], m = arqv.match(/^slide-(\d+)\.(\w+)$/i);
  const n = partes.length >= 4 && m ? `${partes[1]}_${partes[2]}_${m[1].padStart(2, "0")}.${m[2].toLowerCase()}`
          : partes.length > 2 ? `${partes.slice(1, -1).join("_")}_${arqv}` : arqv;
  return n.replace(/[^A-Za-z0-9._-]/g, "-");
}
async function arquivoDe(p) {
  if (cacheArq.has(p)) return cacheArq.get(p);
  const r = await fetch(arq(p)); if (!r.ok) throw new Error("HTTP " + r.status);
  const b = await r.blob();
  const f = new File([b], nomeAmigavel(p), { type: b.type || "image/png" });
  cacheArq.set(p, f); return f;
}
async function salvarNoCelular(caminhos, el) {
  if (el.dataset.ocupado) return;
  const prontos = caminhos.every(p => cacheArq.has(p));
  if (!prontos && cacheArq.size > 24) cacheArq.clear();   // não acumula memória no celular
  let files;
  try {
    if (!prontos) { el.dataset.ocupado = 1; el.classList.add("ocupado"); toast(`Preparando ${caminhos.length > 1 ? caminhos.length + " imagens" : "imagem"}…`, 0); }
    files = await Promise.all(caminhos.map(arquivoDe));
  } catch (e) {
    toast("Não consegui preparar as imagens. Tente de novo."); return;
  } finally { delete el.dataset.ocupado; el.classList.remove("ocupado"); }
  try {
    $("#toast").classList.remove("on");
    await navigator.share({ files });
  } catch (e) {
    // o iPhone só abre a janela logo após o toque; se o preparo demorou, ela é bloqueada → pedir mais um toque
    if (e.name === "NotAllowedError") toast("Imagens prontas: toque de novo em Salvar.", 6000);
    else if (e.name !== "AbortError") toast("Não foi possível abrir a janela de salvar.");
  }
}

document.querySelectorAll("#abas button").forEach(b => b.onclick = () => {
  document.querySelectorAll("#abas button").forEach(x => x.classList.toggle("ativo", x === b));
  document.querySelectorAll("main section").forEach(s => s.classList.toggle("ativo", s.id === b.dataset.aba));
  try { localStorage.setItem("aba", b.dataset.aba); } catch (e) {}
});
try { const a = localStorage.getItem("aba"); if (a) document.querySelector(`#abas button[data-aba="${a}"]`)?.click(); } catch (e) {}

function statusClasse(s) { s = (s || "").toLowerCase(); return s.startsWith("feito") ? "feito" : s.startsWith("pend") ? "pendente" : "outro"; }

/* ---------- tempo e cron ---------- */
function relativo(ms) {
  const fut = ms > 0; let s = Math.abs(ms) / 1000;
  const d = Math.floor(s / 86400); s -= d * 86400; const h = Math.floor(s / 3600); s -= h * 3600; const m = Math.round(s / 60);
  const txt = d ? `${d} dia${d > 1 ? "s" : ""}${h ? ` e ${h} h` : ""}` : h ? `${h} h${m ? ` e ${m} min` : ""}` : m ? `${m} min` : "menos de 1 min";
  return fut ? `em ${txt}` : `há ${txt}`;
}
function dataHumana(iso) {
  if (!iso) return "—";
  const dt = new Date(iso);
  return dt.toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "2-digit" }) + " às " +
         dt.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}
function expandir(campo, min, max) {
  const out = new Set();
  for (const parte of String(campo).split(",")) {
    let [faixa, passo] = parte.split("/"); passo = +passo || 1;
    let [a, b] = faixa === "*" ? [min, max] : faixa.split("-").map(Number);
    if (b === undefined) b = faixa.includes("-") ? max : (parte.includes("/") ? max : a);
    for (let v = a; v <= b; v += passo) out.add(v === 7 && max === 6 ? 0 : v);
  }
  return [...out].sort((x, y) => x - y);
}
function cronPartes(expr) {
  const p = String(expr || "").trim().split(/\s+/);
  if (p.length !== 5) return null;
  try {
    return { min: expandir(p[0], 0, 59), hora: expandir(p[1], 0, 23), dia: p[2] === "*" ? null : expandir(p[2], 1, 31),
             mes: p[3] === "*" ? null : expandir(p[3], 1, 12), sem: p[4] === "*" ? null : expandir(p[4], 0, 6) };
  } catch (e) { return null; }
}
function cronHumano(expr) {
  const c = cronPartes(expr); if (!c) return expr || "—";
  let dias = "Todos os dias";
  if (c.sem) {
    const s = c.sem;
    const seguido = s.length > 2 && s.every((v, i) => i === 0 || v === s[i - 1] + 1);
    dias = seguido ? `${DIAS[s[0]]} a ${DIAS[s[s.length - 1]]}` :
           s.length === 1 ? `Toda ${DIAS[s[0]].toLowerCase()}` : s.slice(0, -1).map(v => DIAS[v]).join(", ") + " e " + DIAS[s[s.length - 1]];
  } else if (c.dia) dias = `Dia ${c.dia.join(", ")} de cada mês`;
  const horas = [];
  if (c.hora.length * c.min.length <= 6) c.hora.forEach(h => c.min.forEach(m => horas.push(`${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`)));
  return `${dias} ${horas.length ? "às " + horas.join(", ") : "(várias vezes ao dia)"}`;
}
function tolAte(expr, minutos) {   // horário limite para começar, considerando a tolerância
  const c = cronPartes(expr); if (!c || !c.hora.length) return "—";
  const t = c.hora[0] * 60 + c.min[0] + Number(minutos);
  return `${String(Math.floor(t / 60) % 24).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
}
function foraDaJanela(expr) {   // janela de criação: início entre 06:00 e 07:59
  const c = cronPartes(expr); if (!c) return false;
  return c.hora.some(h => h < 6 || h >= 8);
}
function execucoesNoDia(expr, dia) {
  const c = cronPartes(expr); if (!c) return [];
  if (c.sem && !c.sem.includes(dia.getDay())) return [];
  if (c.dia && !c.dia.includes(dia.getDate())) return [];
  if (c.mes && !c.mes.includes(dia.getMonth() + 1)) return [];
  const out = []; c.hora.forEach(h => c.min.forEach(m => out.push(`${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`)));
  return out.slice(0, 6);
}

/* ---------- topo ---------- */
function pilulas(d) {
  const g = d.cli.gateway || "";
  const gOk = /Gateway is running/i.test(g);
  const hbIdade = d.heartbeat ? d.agora_ts - d.heartbeat : null;
  const cOk = hbIdade !== null && hbIdade < 180;
  const ativos = d.jobs.filter(j => j.ativo).length;
  const pend = d.clientes.reduce((n, cl) => n + cl.cronograma.filter(r => statusClasse(r.Status) === "pendente").length, 0);
  return [
    `<span class="pil ${gOk ? "ok" : "erro"}"><i></i>Gateway ${gOk ? "ativo" : "parado"}</span>`,
    `<span class="pil ${cOk ? "ok" : "erro"}"><i></i>Agendador ${cOk ? "ativo" : "sem sinal"}</span>`,
    `<span class="pil ${ativos ? "ok" : "alerta"}"><i></i>${ativos} rotina(s) ativa(s)</span>`,
    `<span class="pil ${pend ? "ok" : "alerta"}"><i></i>${pend} peça(s) na fila</span>`,
  ].join("");
}

/* ---------- render ---------- */
function render(d) {
  dados = d;
  $("#hora").textContent = "atualizado " + new Date(d.agora).toLocaleTimeString("pt-BR") + (d.tz ? " · " + d.tz : "");
  $("#pilulas").innerHTML = pilulas(d);
  $("#stcel").innerHTML = [...$("#pilulas").children].map(p => `<i class="${p.classList[1] || ""}" title="${esc(p.textContent)}"></i>`).join("");
  if (window.empSincronizar) empSincronizar(d);         // aba Empresas: define a empresa de Produção e Agenda (filtroCliente/agCliente)
  if (window.hcAtualizarDados) hcAtualizarDados(d);     // Quadro geral (Hermes Canvas, dentro da aba Empresas)
  $("#pecas").innerHTML = pecas(d);
  $("#faixa").innerHTML = faixa(d);
  renderAgenda();
  $("#cota").innerHTML = cotaCard(d);
  $("#disjuntor").innerHTML = disjuntorBanner(d);
  $("#seguranca").innerHTML = segurancaCard(d);
  $("#uso").innerHTML = usoTabela(d);
  const slugs = new Set(d.clientes.map(c => c.slug));
  const jobsEmp = d.jobs.filter(j => j.cliente && j.cliente === agCliente), jobsGerais = d.jobs.filter(j => !j.cliente || !slugs.has(j.cliente));
  $("#jobs").innerHTML = jobsEmp.length ? jobsEmp.map(j => cardJob(j, d)).join("")
    : `<div class="vazio">Nenhuma rotina automática para esta empresa. Peça ao Hermes para programar a empresa.</div>`;
  $("#jobsGerais").innerHTML = jobsGerais.length ? jobsGerais.map(j => cardJob(j, d)).join("")
    : `<div class="vazio">Nenhuma rotina geral.</div>`;
  $("#cronlist").textContent = d.cli.cron_list || "(consultando…)";
  $("#cronstatus").textContent = d.cli.cron_status || "(consultando…)";
  $("#gateway").textContent = d.cli.gateway || "";
  $("#exec").innerHTML = d.execucoes.length ? d.execucoes.map(e =>
    `<details><summary>${quando(e.data)} · ${esc(e.arquivo)}</summary><pre>${esc(e.texto)}</pre></details>`).join("")
    : `<div class="vazio">Nenhuma execução de cron registrada ainda.</div>`;
  $("#aprend").textContent = d.aprendizados || "(vazio)";
  $("#notastxt").textContent = d.notas || "(vazio)";
}

function abrir() {
  $("#lupa img").src = arq(lupaLista[lupaI]);
  $("#lupa .baixar-l").href = arqBaixar(lupaLista[lupaI]);
  $("#lupa .info").textContent = `${lupaI + 1} / ${lupaLista.length}`;
  $("#lupa").classList.add("aberta");
}
$("#lupa .esq").onclick = e => { e.stopPropagation(); lupaI = (lupaI - 1 + lupaLista.length) % lupaLista.length; abrir(); };
$("#lupa .dir").onclick = e => { e.stopPropagation(); lupaI = (lupaI + 1) % lupaLista.length; abrir(); };
$("#lupa .baixar-l").onclick = e => {
  e.stopPropagation();
  if (CELULAR) { e.preventDefault(); salvarNoCelular([lupaLista[lupaI]], e.currentTarget); }
};
if (CELULAR) $("#lupa .baixar-l").textContent = "⬇ Salvar nas Fotos";
$("#lupa").onclick = () => $("#lupa").classList.remove("aberta");
document.addEventListener("keydown", e => {
  if (!$("#lupa").classList.contains("aberta")) return;
  if (e.key === "Escape") $("#lupa").classList.remove("aberta");
  if (e.key === "ArrowRight") $("#lupa .dir").click();
  if (e.key === "ArrowLeft") $("#lupa .esq").click();
});

async function carregar() {
  try { const primeira = !dados; const r = await fetch("/api/estado", { cache: "no-store" }); render(await r.json());
        if (primeira && P.logado && !P.modo) pedRender(); }      // painel da empresa depende destes dados
  catch (e) { $("#hora").textContent = "sem conexão — tentando de novo"; }
}
