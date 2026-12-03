/* ---------- aba Empresas: cada empresa com a sua Produção e a sua Agenda ---------- */
// A empresa escolhida no topo define filtroCliente (producao.js) e agCliente (agenda.js); o render do core.js chama empSincronizar.
const empLS = (k, padrao) => { try { return localStorage.getItem(k) || padrao; } catch (e) { return padrao; } };
let empAtual = empLS("empresa", ""), empPainel = empLS("emp-painel", "producao");
if (!["producao", "agenda", "quadro"].includes(empPainel)) empPainel = "producao";

function empSincronizar(d) {
  const slugs = d.clientes.map(c => c.slug);
  if (!slugs.includes(empAtual)) empAtual = slugs[0] || "";
  filtroCliente = empAtual; agCliente = empAtual;
  const sel = $("#empSel");
  if (document.activeElement === sel) return;      // não fecha a lista enquanto a pessoa escolhe
  sel.innerHTML = d.clientes.length
    ? d.clientes.map(c => `<option value="${esc(c.slug)}"${c.slug === empAtual ? " selected" : ""}>${esc(c.nome)}</option>`).join("")
    : `<option value="">Nenhuma empresa cadastrada</option>`;
}

function empMostrar(pn) {
  if (pn !== "nova") { empPainel = pn; try { localStorage.setItem("emp-painel", pn); } catch (e) {} }
  $("#visao").dataset.pn = pn;
  document.querySelectorAll("#visao .emp-pn").forEach(x => x.classList.toggle("on", x.dataset.pn === pn));
  document.querySelectorAll("#empAbas button").forEach(b => b.classList.toggle("on", b.dataset.emp === pn));
  if (pn === "quadro") requestAnimationFrame(() => { hcRender(); hcAoMostrar(); });
  if (pn === "nova") empNovaRender();
}

function empNova() {                              // abre o cadastro de empresa (também chamado pelo Quadro geral)
  if (typeof hcFecharModal === "function") hcFecharModal();
  $('#abas button[data-aba="visao"]').click();
  P.anexos = []; empMostrar("nova");
}
function empNovaRender() {
  const el = $("#empNova");
  if (!P.logado) {
    el.innerHTML = `<div class="vazio">Para cadastrar uma empresa, entre primeiro na aba <b>Pedidos</b>.
      <div style="margin-top:12px;display:flex;gap:8px;justify-content:center"><button class="btn" id="empVoltar">Voltar</button>
      <button class="btn primario" id="empEntrar">Ir para Pedidos</button></div></div>`;
    $("#empVoltar").onclick = () => empMostrar(empPainel);
    $("#empEntrar").onclick = () => $('#abas button[data-aba="pedidos"]').click();
    return;
  }
  el.innerHTML = telaEmpresa();
  pedLigarEmpresa(empNovaRender, () => empMostrar(empPainel));
}

$("#empSel").onchange = e => {
  empAtual = e.target.value; try { localStorage.setItem("empresa", empAtual); } catch (err) {}
  e.target.blur();
  if (dados) render(dados);
};
$("#empAbas").addEventListener("click", e => { const b = e.target.closest("button[data-emp]"); if (b) empMostrar(b.dataset.emp); });
$("#empNovaBt").onclick = empNova;
empMostrar(empPainel);
