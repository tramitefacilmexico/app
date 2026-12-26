/* Visor de archivos de la ficha (etapa 2: solo lectura).
   Muestra los documentos ya ligados a la persona (tabla documentos): lo compartido de la persona (pasaporte, INE…) y, por trámite, lo propio de cada uno.
   Las carpetas son por tipo de documento; lo que un caso abierto pide y aún no está sale en amarillo punteado.
   Debajo sigue la lista en vivo de las carpetas de Drive, para lo anterior a la migración. */
(function () {
  const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const segura = (u) => (/^https:\/\/[^\s"'<>]+$/i.test(String(u || '').trim()) ? String(u).trim() : '');
  const IC = {
    carpeta: '<svg viewBox="0 0 24 24" aria-hidden="true" class="av-fold"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>',
    archivo: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h8l5 5v13H6zM14 3v5h5"/></svg>',
    lupa: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>'
  };
  const tam = (b) => (!b ? '' : b < 1048576 ? Math.max(1, Math.round(b / 1024)) + ' KB' : (b / 1048576).toFixed(1) + ' MB');
  const CHIP = { Aprobado: 'Revisado', Rechazado: 'Con problema', Pendiente: 'Sin revisar' };
  const llaveTr = (d) => (d.pais || 'Sin país') + '|' + (d.tramite || '');
  const tituloTr = (k) => { const [p, t] = k.split('|'); return p + (t ? ' · trámite ' + t : ''); };

  /** Pinta el visor en `c` para la persona `nombre`. `docs` ya viene del servidor; `legacy` pinta lo de Drive (función opcional). */
  function pinta(c, nombre, docs, legacy, casos) {
    const faltan = (casos && casos.faltan) || [];
    const S = c._av || (c._av = { ruta: [], vista: 'carpetas', q: '' }); // si se repinta (llega lo de Drive) se queda donde estaba
    const personales = docs.filter((d) => d.alcance === 'persona');
    const grupos = {};
    docs.filter((d) => d.alcance !== 'persona').forEach((d) => { (grupos[llaveTr(d)] = grupos[llaveTr(d)] || []).push(d); });
    const tipos = [...new Set(docs.map((d) => d.tipo))].sort((a, b) => a.localeCompare(b, 'es'));
    const listaDe = (ruta) => docs.filter((d) => d.tipo === ruta[0]);
    const deDonde = (lista) => [...new Set(lista.map((d) => (d.alcance === 'persona' ? 'de la persona' : tituloTr(llaveTr(d)))))].join(', ');
    const carpeta = (tipo) => { const l = listaDe([tipo]); return `<button class="av-carpeta" data-ruta="${esc(JSON.stringify([tipo]))}" data-tipo="${esc(tipo)}">${IC.carpeta}<span><b>${esc(tipo)}</b><small>${l.length} archivo${l.length === 1 ? '' : 's'} · ${esc(deDonde(l))}</small></span></button>`; };
    const falta = (f, i) => `<div class="av-falta" data-tipo="${esc(f.tipo || '')}"><div class="av-carpeta">${IC.carpeta}<span><b>${esc(f.doc)}</b><small>Vacía · ${esc(f.tramite)}</small><small class="av-aviso">Falta: pídeselo al cliente</small></span></div><button class="boton chico fantasma" data-noaplica="${i}">No aplica en este caso</button></div>`;
    const archivo = (d) => {
      const u = segura(d.url), aviso = d.enCamino ? 'Subiendo a Drive…' : '';
      const nombreHtml = u ? `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(d.n)}</a>` : `<span>${esc(d.n)}</span>`;
      return `<div class="av-archivo">${IC.archivo}<span class="av-nom">${nombreHtml}<small>${esc([d.tipo, d.pais, d.f, tam(d.tam), aviso].filter(Boolean).join(' · '))}</small></span><span class="av-estado av-${esc(d.estado)}" title="${esc(d.motivo || '')}">${esc(CHIP[d.estado] || d.estado)}</span></div>`;
    };
    function cuerpo() {
      if (S.q) {
        const q = norm(S.q), hits = docs.filter((d) => norm([d.n, d.tipo, d.pais].join(' ')).includes(q));
        return `<div class="av-${S.vista}">${hits.map(archivo).join('') || '<p class="tenue chico">Ningún archivo coincide.</p>'}</div>`;
      }
      if (S.vista !== 'carpetas') {
        const alcance = !S.ruta.length ? docs : listaDe(S.ruta);
        return `<div class="av-${S.vista}">${alcance.map(archivo).join('') || '<p class="tenue chico">No hay archivos aquí.</p>'}</div>`;
      }
      if (!S.ruta.length) {
        const cs = tipos.map(carpeta).concat(faltan.map(falta));
        return cs.length ? `<div class="av-cuadricula">${cs.join('')}</div>` : '<p class="tenue chico">Esta persona aún no tiene archivos en la app.</p>';
      }
      return `<div class="av-lista">${listaDe(S.ruta).map(archivo).join('')}</div>`;
    }
    function migas() {
      const p = [`<button class="av-miga" data-ruta="[]">${esc(nombre)}</button>`];
      if (S.ruta[0]) p.push(`<span class="av-miga">${esc(S.ruta[0])}</span>`);
      return p.join(' <span class="tenue">›</span> ');
    }
    function dibuja() {
      c.dataset.tipo = S.ruta[0] || '';
      c.innerHTML = `<section class="tarjeta av-caja"><p class="av-resumen"><b>${docs.length} archivo${docs.length === 1 ? '' : 's'}</b> · ${Object.keys(grupos).length} trámite${Object.keys(grupos).length === 1 ? '' : 's'} · ${personales.length} compartido${personales.length === 1 ? '' : 's'} de la persona</p>${faltan.length ? `<p class="av-faltan">Faltan documentos: ${esc([...new Set(faltan.map((f) => f.doc))].join(', '))}</p>` : ''}<div class="av-barra"><div class="av-migas">${migas()}</div>
        <label class="av-busca">${IC.lupa}<input type="search" placeholder="Buscar archivos" value="${esc(S.q)}" aria-label="Buscar archivos" autocomplete="off"></label>
        <span class="av-vistas"><button class="boton chico ${S.vista === 'carpetas' ? '' : 'fantasma'}" data-v="carpetas">Carpetas</button><button class="boton chico ${S.vista === 'lista' ? '' : 'fantasma'}" data-v="lista">Lista</button><button class="boton chico ${S.vista === 'cuad' ? '' : 'fantasma'}" data-v="cuad">Cuadrícula</button></span></div>
        <div class="av-cuerpo">${cuerpo()}</div></section><div id="av-drive"></div>`;
      c.querySelectorAll('[data-ruta]').forEach((b) => b.addEventListener('click', () => { S.ruta = JSON.parse(b.dataset.ruta); S.q = ''; dibuja(); }));
      c.querySelectorAll('[data-v]').forEach((b) => b.addEventListener('click', () => { S.vista = b.dataset.v; dibuja(); }));
      // Los botones de las carpetas se repintan con la búsqueda: se escuchan en el cuerpo.
      c.querySelector('.av-cuerpo').addEventListener('click', async (e) => {
        const b = e.target.closest('[data-noaplica]');
        if (b) { b.disabled = true; try { await casos.noAplica(faltan[+b.dataset.noaplica]); } catch (err) { b.disabled = false; toast(err.message, 'error'); } }
      });
      const inp = c.querySelector('.av-busca input');
      inp.addEventListener('input', () => { S.q = inp.value; const pos = inp.selectionStart; c.querySelector('.av-cuerpo').innerHTML = cuerpo(); }); // solo repinta la lista: el cuadro conserva el foco
      if (legacy) legacy(c.querySelector('#av-drive'));
    }
    dibuja();
  }

  window.VisorArchivos = { pinta };
})();
