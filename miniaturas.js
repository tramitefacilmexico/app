/* Miniaturas de los archivos, como en el explorador de Windows. La pantalla solo pone
   <span class="av-mini" data-de="doc|neg" data-id data-n data-mini data-url data-tam>icono</span>;
   aquí se muestra la imagen cuando la fila se ve. Si un archivo todavía no tiene miniatura
   (recién subido), se crea en este navegador y se guarda para la próxima vez. */
(() => {
  const clase = (n) => /\.pdf$/i.test(n) ? 'pdf' : /\.(jpe?g|png|webp|gif|bmp)$/i.test(n) ? 'img' : '';
  const hechas = new Map(), cola = [];
  let activas = 0, pdfjs = null;

  function pon(el, src, siFalla) {
    const i = new Image();
    i.alt = ''; i.draggable = false;
    i.onload = () => el.replaceChildren(i);
    i.onerror = () => siFalla && siFalla();
    i.src = src;
  }

  async function lienzo(el) {
    const r = await fetch(el.dataset.url);
    if (!r.ok) throw new Error('sin archivo');
    const blob = await r.blob(), c = document.createElement('canvas'), x = c.getContext('2d');
    if (clase(el.dataset.n) === 'pdf') {
      pdfjs = pdfjs || import('./pdf.min.mjs').then((m) => { m.GlobalWorkerOptions.workerSrc = './pdf.worker.min.mjs'; return m; });
      const m = await pdfjs, tarea = m.getDocument({ data: await blob.arrayBuffer(), isEvalSupported: false });
      try {
        const p = await (await tarea.promise).getPage(1), v = p.getViewport({ scale: 1 }), w = p.getViewport({ scale: Math.min(2, 320 / Math.max(v.width, v.height)) });
        c.width = Math.ceil(w.width); c.height = Math.ceil(w.height);
        await p.render({ canvasContext: x, viewport: w }).promise;
      } finally { tarea.destroy(); }
    } else {
      const im = await createImageBitmap(blob), e = Math.min(1, 320 / Math.max(im.width, im.height));
      c.width = Math.max(1, Math.round(im.width * e)); c.height = Math.max(1, Math.round(im.height * e));
      x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
      x.drawImage(im, 0, 0, c.width, c.height); im.close();
    }
    return new Promise((ok, mal) => c.toBlob((b) => (b ? ok(b) : mal(new Error('sin imagen'))), 'image/jpeg', 0.7));
  }

  // Una sola creación por archivo, aunque la pantalla se vuelva a pintar mientras tanto. Si falla, no se reintenta hasta recargar la app.
  async function crea(el) {
    const de = el.dataset.de, id = Number(el.dataset.id), llave = de + ':' + id;
    if (!hechas.has(llave)) hechas.set(llave, lienzo(el).then((b) => {
      guarda(de, id, b).catch(() => {});
      return URL.createObjectURL(b);
    }).catch(() => ''));
    const src = await hechas.get(llave);
    if (src) pon(el, src);
  }

  async function guarda(de, id, b) {
    const p = await Datos.operacion('opMiniatura', de, id);
    if (p && p.url) await fetch(p.url, { method: 'PUT', headers: { 'Content-Type': 'image/jpeg' }, body: b });
  }

  function sigue() {
    while (activas < 2 && cola.length) {
      const el = cola.shift();
      if (!el.isConnected) continue;
      activas++;
      crea(el).catch(() => {}).finally(() => { activas--; sigue(); });
    }
  }

  const pide = (el) => { if (el.dataset.url && el.dataset.id && clase(el.dataset.n) && Number(el.dataset.tam || 0) < 30e6) { cola.push(el); sigue(); } };
  const vista = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    const el = e.target;
    vista.unobserve(el);
    if (el.dataset.mini) pon(el, el.dataset.mini, () => pide(el)); else pide(el);
  }), { rootMargin: '300px' });

  const busca = (nodo) => {
    if (nodo.nodeType !== 1) return;
    if (nodo.matches('.av-mini')) vista.observe(nodo);
    nodo.querySelectorAll('.av-mini').forEach((el) => vista.observe(el));
  };
  new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach(busca))).observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener('click', (e) => {
    const m = e.target.closest && e.target.closest('.av-mini');
    if (m) m.closest('.av-archivo')?.querySelector('.av-nom a')?.click();
  });
})();
