/* Selección de varios archivos, como en Windows: casilla en cada uno, Ctrl+clic, Mayús+clic, arrastrar un recuadro, Ctrl+A, Supr y Esc.
   Cada pantalla dice qué se puede hacer con lo marcado en `zona._varios(llaves, elementos)` → [[texto, función, 'peligro'?]]. */
(function () {
  const ZONAS = 'main #av-visor, main #ng-lista, main .av-papelera';
  const COSAS = '.av-archivo, a.av-carpeta, button.av-carpeta';
  const marcados = new Set();
  let zona = null, barra = null, ancla = null, ocupado = '', recuadro = null, tragaClic = false;

  function llave(el) {
    if (el.matches('.av-archivo')) {
      const rest = el.querySelector('[data-rest]');
      if (rest) return 'rest:' + rest.dataset.rest;
      if (el.dataset.id) return 'neg:' + el.dataset.id;
      const d = el.dataset.i != null && zona._docs && zona._docs[+el.dataset.i];
      return d && d.id ? 'doc:' + d.id : null;
    }
    if (el.dataset.ruta) return 'tipo:' + el.dataset.ruta;
    const href = el.getAttribute('href') || '';
    return href.startsWith('#archivos/neg:') ? 'dir:' + decodeURIComponent(href.slice(14)) : null;
  }
  const visibles = () => (zona ? [...zona.querySelectorAll(COSAS)].filter((el) => llave(el)) : []);
  const marcadas = () => visibles().filter((el) => marcados.has(llave(el)));
  const acciones = () => (zona && zona._varios ? zona._varios([...marcados], marcadas()).filter(Boolean) : []);

  function pinta() {
    const nueva = document.querySelector(ZONAS);
    if (nueva !== zona) { zona = nueva; marcados.clear(); ancla = null; ocupado = ''; }
    const hay = zona && zona._varios ? visibles() : [];
    const llaves = new Set(hay.map(llave));
    // Lo que deja de verse (búsqueda, otra carpeta) se desmarca: nunca se actúa sobre algo que no está a la vista.
    [...marcados].forEach((k) => { if (!llaves.has(k)) marcados.delete(k); });
    hay.forEach((el) => {
      const si = marcados.has(llave(el));
      let c = el.querySelector(':scope > .av-check');
      if (!c) {
        c = document.createElement('span'); c.className = 'av-check'; c.setAttribute('role', 'checkbox'); c.tabIndex = 0;
        c.setAttribute('aria-label', 'Seleccionar ' + ((el.querySelector('b, .av-nom a, .av-nom span') || {}).textContent || ''));
        el.prepend(c); el.classList.add('av-elegible');
        el.querySelectorAll('a, img').forEach((x) => { x.draggable = false; });
        if (el.tagName === 'A') el.draggable = false;
      }
      if (c.getAttribute('aria-checked') !== String(si)) c.setAttribute('aria-checked', String(si));
      el.classList.toggle('av-marcado', si);
    });
    if (zona) zona.classList.toggle('av-hay-seleccion', marcados.size > 0);
    pintaBarra(hay.length);
  }

  function pintaBarra(total) {
    if (!marcados.size) { if (barra) { barra.remove(); barra = null; } return; }
    if (!barra) { barra = document.createElement('div'); barra.className = 'av-varios'; barra.setAttribute('role', 'toolbar'); document.body.appendChild(barra); }
    const n = marcados.size, lista = acciones();
    const firma = [n, total, ocupado, ...lista.map((a) => a[0])].join('|');
    if (barra.dataset.firma === firma) return;
    barra.dataset.firma = firma;
    barra.replaceChildren();
    const b = (texto, hace, clase = '') => {
      const x = document.createElement('button'); x.type = 'button'; x.className = 'boton chico ' + clase; x.textContent = texto; x.disabled = !!ocupado;
      x.addEventListener('click', hace); barra.appendChild(x);
    };
    const t = document.createElement('b'); t.textContent = ocupado || `${n} seleccionado${n === 1 ? '' : 's'}`; barra.appendChild(t);
    if (n < total) b('Seleccionar todo', todos, 'fantasma');
    lista.forEach((a) => b(a[0], a[1], a[2] || ''));
    b('Cancelar', limpia, 'fantasma');
  }

  function limpia() { marcados.clear(); ancla = null; pinta(); }
  function todos() { visibles().forEach((el) => marcados.add(llave(el))); pinta(); }
  function alterna(el, rango) {
    const k = llave(el), l = visibles().map(llave), a = l.indexOf(ancla), b = l.indexOf(k);
    if (rango && a >= 0 && b >= 0) l.slice(Math.min(a, b), Math.max(a, b) + 1).forEach((x) => marcados.add(x));
    else { if (marcados.has(k)) marcados.delete(k); else marcados.add(k); ancla = k; }
    pinta();
  }
  /** Corre una tarea sobre cada elemento, mostrando el avance; devuelve los que fallaron. */
  async function cadaUno(lista, verbo, tarea) {
    const fallan = [], mia = zona;
    for (const [i, x] of lista.entries()) {
      if (zona === mia) { ocupado = `${verbo} ${i + 1} de ${lista.length}…`; pinta(); }
      try { await tarea(x); } catch (e) { fallan.push({ x, e }); }
    }
    ocupado = ''; pinta();
    return fallan;
  }

  const enZona = (t) => zona && zona._varios && t && t.closest && zona.contains(t);
  window.addEventListener('click', (e) => {
    if (tragaClic) { tragaClic = false; e.preventDefault(); e.stopImmediatePropagation(); return; }
    if (!e.isTrusted || !enZona(e.target)) return;
    const el = e.target.closest(COSAS), check = e.target.closest('.av-check');
    if (!el || !llave(el)) return;
    // Sin nada marcado, el clic sigue haciendo lo de siempre (abrir); con algo marcado, marca y desmarca.
    if (!check) {
      if (e.target.closest('.av-bt, .boton')) return;
      if (!(e.ctrlKey || e.metaKey || e.shiftKey || marcados.size)) return;
    }
    e.preventDefault(); e.stopImmediatePropagation();
    if (!ocupado) alterna(el, e.shiftKey);
  }, true);
  window.addEventListener('dblclick', (e) => { if (enZona(e.target) && (marcados.size || e.target.closest('.av-check'))) e.stopImmediatePropagation(); }, true);

  // Recuadro de selección con el mouse.
  window.addEventListener('pointerdown', (e) => {
    tragaClic = false;
    const t = e.target;
    if (e.pointerType !== 'mouse' || e.button || ocupado || !zona || !zona._varios || !t.closest) return;
    if (!t.closest('main') || t.closest('input, textarea, select, label, dialog, summary, .boton, .av-bt, .av-check, .av-filtro, .av-miga, .av-panel, .av-acc, .menu-ctx')) return;
    if (!visibles().length) return;
    const x0 = e.pageX, y0 = e.pageY, suma = e.ctrlKey || e.metaKey || e.shiftKey, antes = new Set(suma ? marcados : []);
    let x = e.clientX, y = e.clientY, rueda = 0;
    const traza = () => {
      const px = x + window.scrollX, py = y + window.scrollY;
      const izq = Math.min(x0, px), arr = Math.min(y0, py), der = Math.max(x0, px), aba = Math.max(y0, py);
      Object.assign(recuadro.style, { left: izq + 'px', top: arr + 'px', width: der - izq + 'px', height: aba - arr + 'px' });
      marcados.clear(); antes.forEach((k) => marcados.add(k));
      visibles().forEach((el) => {
        const r = el.getBoundingClientRect(), l = r.left + window.scrollX, a = r.top + window.scrollY;
        if (l < der && l + r.width > izq && a < aba && a + r.height > arr) marcados.add(llave(el));
      });
      pinta();
    };
    const mueve = (m) => {
      x = m.clientX; y = m.clientY;
      if (!recuadro) {
        if (Math.hypot(m.pageX - x0, m.pageY - y0) < 6) return;
        recuadro = document.createElement('div'); recuadro.className = 'av-recuadro'; document.body.appendChild(recuadro);
        document.body.classList.add('av-arrastrando'); window.getSelection().removeAllRanges();
        // Cerca del borde de la ventana, la página se desplaza sola.
        rueda = setInterval(() => { const paso = y < 60 ? -18 : y > window.innerHeight - 60 ? 18 : 0; if (paso) { window.scrollBy(0, paso); traza(); } }, 30);
      }
      traza();
    };
    const suelta = () => {
      window.removeEventListener('pointermove', mueve); window.removeEventListener('pointerup', suelta); window.removeEventListener('pointercancel', suelta);
      window.removeEventListener('scroll', alRodar);
      clearInterval(rueda); document.body.classList.remove('av-arrastrando');
      if (recuadro) { recuadro.remove(); recuadro = null; tragaClic = true; setTimeout(() => { tragaClic = false; }, 0); }
    };
    const alRodar = () => { if (recuadro) traza(); };
    window.addEventListener('pointermove', mueve); window.addEventListener('pointerup', suelta); window.addEventListener('pointercancel', suelta);
    window.addEventListener('scroll', alRodar);
  }, true);
  window.addEventListener('selectstart', (e) => { if (recuadro) e.preventDefault(); }, true);
  window.addEventListener('dragstart', (e) => { const t = e.target.nodeType === 1 ? e.target : e.target.parentElement; if (enZona(t)) e.preventDefault(); }, true);

  // Clic derecho sobre algo marcado: las acciones de todo lo marcado.
  window.addEventListener('contextmenu', (e) => {
    if (!marcados.size || e.shiftKey || !enZona(e.target)) return;
    const el = e.target.closest(COSAS);
    if (!el || !marcados.has(llave(el))) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (ocupado) return;
    window.VisorArchivos.menu(e.clientX, e.clientY, [...acciones().map((a) => [a[0], a[1]]), '-', ['Quitar selección', limpia]]);
  }, true);

  window.addEventListener('keydown', (e) => {
    if (!zona || !zona._varios || (e.target.closest && e.target.closest('input, textarea, select, dialog, [contenteditable]'))) return;
    const k = String(e.key || '').toLowerCase(), ctrl = e.ctrlKey || e.metaKey;
    const para = () => { e.preventDefault(); e.stopImmediatePropagation(); };
    if (k === ' ' && e.target.matches && e.target.matches('.av-check')) { para(); alterna(e.target.parentElement, e.shiftKey); return; }
    if (ctrl && k === 'a' && visibles().length) { para(); todos(); return; }
    if (!marcados.size || ocupado) return;
    if (k === 'escape' && !document.querySelector('.menu-ctx')) { para(); limpia(); return; }
    const texto = k === 'delete' ? 'Eliminar' : ctrl && k === 'c' ? 'Copiar' : ctrl && k === 'x' ? 'Cortar' : '';
    if (!texto) return;
    const a = acciones().find((x) => x[0] === texto);
    para(); if (a) a[1]();
  }, true);

  let pendiente = false;
  const programa = () => { if (!pendiente) { pendiente = true; requestAnimationFrame(() => { pendiente = false; pinta(); }); } };
  new MutationObserver(programa).observe(document.body, { childList: true, subtree: true });
  window.addEventListener('hashchange', () => { marcados.clear(); programa(); });
  window.SeleccionTFM = { cadaUno, limpia };
})();
