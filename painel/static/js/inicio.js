// inicialização (roda depois de todos os scripts estarem carregados)
carregar(); setInterval(carregar, 60000);
(async () => { await pedEu(); if (P.logado) await pedLista(); pedRender(); })();
