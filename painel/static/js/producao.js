/* ---------- produção + downloads ---------- */
function pecas(d) {
  const cls = d.clientes.filter(c => filtroCliente === "todos" || c.slug === filtroCliente);
  const blocos = [];
  cls.forEach(c => c.saidas.forEach(s => blocos.push({ c, s })));
  blocos.sort((a, b) => b.s.data - a.s.data);
  pecasAtuais = blocos;
  if (!blocos.length) return `<div class="vazio">Nenhuma peça produzida ainda.</div>`;
  return blocos.map(({ c, s }, k) => `<div class="peca">
      <div class="titulo"><h3>${esc(c.nome)} · ${esc(s.nome)}</h3><span>${s.imagens.length} imagem(ns) · ${quando(s.data)}</span>
        <div class="acoes">
          <button class="btn primario" data-baixar-todas="${k}">${ICONE_BAIXAR} ${rotuloBaixar(s.imagens.length)}</button>
          ${s.legenda ? `<button class="btn" data-copiar="${k}">Copiar legenda</button>` : ""}
        </div></div>
      <div class="tira">${s.imagens.map((im, i) => `<div class="mini">
          <img loading="lazy" src="${arq(im)}" data-p="${k}" data-i="${i}" alt="lâmina ${i + 1}">
          <a class="baixa1" href="${arqBaixar(im)}" download data-k="${k}" data-i="${i}" title="${CELULAR ? "Salvar nas Fotos" : "Baixar"} lâmina ${i + 1}">${ICONE_BAIXAR}</a></div>`).join("")}</div>
      ${s.legenda ? `<details><summary>Legenda</summary><div class="leg">${esc(s.legenda)}</div></details>` : ""}
    </div>`).join("");
}
const rotuloBaixar = n => CELULAR ? `Salvar nas Fotos${n > 1 ? ` (${n})` : ""}` : `Baixar ${n > 1 ? n + " imagens" : "imagem"}`;
function baixar(url) { const a = document.createElement("a"); a.href = url; a.download = ""; document.body.appendChild(a); a.click(); a.remove(); }
async function baixarTodas(k, botao) {
  const imgs = pecasAtuais[k].s.imagens;
  if (CELULAR) return salvarNoCelular(imgs, botao);
  const txt = botao.innerHTML; botao.disabled = true;
  for (let i = 0; i < imgs.length; i++) {
    botao.textContent = `Baixando ${i + 1}/${imgs.length}…`;
    baixar(arqBaixar(imgs[i]));
    await new Promise(r => setTimeout(r, 700));   // intervalo para o navegador aceitar vários downloads
  }
  botao.innerHTML = txt; botao.disabled = false;
}

$("#pecas").addEventListener("click", async e => {
  const todas = e.target.closest("[data-baixar-todas]");
  if (todas) return baixarTodas(+todas.dataset.baixarTodas, todas);
  const um = e.target.closest("a.baixa1");
  if (um && CELULAR) { e.preventDefault(); return salvarNoCelular([pecasAtuais[+um.dataset.k].s.imagens[+um.dataset.i]], um); }
  const cop = e.target.closest("[data-copiar]");
  if (cop) {
    try { await navigator.clipboard.writeText(pecasAtuais[+cop.dataset.copiar].s.legenda); cop.textContent = "Legenda copiada ✓"; }
    catch (err) { cop.textContent = "Não foi possível copiar"; }
    return setTimeout(() => cop.textContent = "Copiar legenda", 2000);
  }
  const im = e.target.closest("img[data-p]"); if (!im) return;
  const k = +im.dataset.p;
  lupaLista = pecasAtuais[k].s.imagens; lupaI = +im.dataset.i; abrir();
});
