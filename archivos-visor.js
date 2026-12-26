/* Visor de archivos de la ficha (etapa 3: revisar, renombrar, etiquetar y corregir el tipo).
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
    palomita: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 13 4 4L19 7"/></svg>',
    lapiz: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16zM13.5 6.5l4 4"/></svg>',
    lupa: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>'
  };
  const tam = (b) => (!b ? '' : b < 1048576 ? Math.max(1, Math.round(b / 1024)) + ' KB' : (b / 1048576).toFixed(1) + ' MB');
  const CHIP = { Aprobado: 'Revisado', Rechazado: 'Con problema', Pendiente: 'Sin revisar', Copiado: 'Sin revisar' };
  const llaveTr = (d) => (d.pais || 'Sin país') + '|' + (d.tramite || '');
  const tituloTr = (k) => { const [p, t] = k.split('|'); return p + (t ? ' · trámite ' + t : ''); };

  /** Ventana para revisar y editar un archivo; devuelve los cambios o null. */
  function editar(d, tipos) {
    const est = d.estado === 'Copiado' ? 'Pendiente' : d.estado;
    const opcion = (v, t, sel) => `<option value="${esc(v)}"${v === sel ? ' selected' : ''}>${esc(t)}</option>`;
    return abrirDialogo(`
      <form class="dialogo-forma" method="dialog">
        <div class="dialogo-cab"><h2>Editar archivo</h2><p>El archivo original y el Drive no cambian.${d.revisado ? ' Revisado por ' + esc(d.revisado) + '.' : ''}</p></div>
        <div class="dialogo-cuerpo rejilla">
          <label class="campo"><span>Nombre</span><input id="av-e-nombre" maxlength="150" value="${esc(d.n)}" autocomplete="off"></label>
          <label class="campo"><span>Tipo de documento</span><select id="av-e-tipo">${(tipos.includes(d.tipo) ? tipos : [d.tipo, ...tipos]).map((t) => opcion(t, t, d.tipo)).join('')}</select></label>
          <label class="campo"><span>Revisión</span><select id="av-e-estado">${['Pendiente', 'Aprobado', 'Rechazado'].map((v) => opcion(v, CHIP[v], est)).join('')}</select></label>
          <label class="campo" id="av-e-porque"><span>¿Qué problema tiene?</span><input id="av-e-motivo" maxlength="300" value="${esc(d.motivo)}" autocomplete="off"></label>
          <label class="campo"><span>Etiquetas (separadas por coma)</span><input id="av-e-etiquetas" value="${esc((d.etiquetas || []).join(', '))}" autocomplete="off"></label>
        </div>
        <div class="dialogo-pie"><button type="button" class="boton fantasma" data-cerrar>Cancelar</button><button class="boton primario">Guardar</button></div>
      </form>`,
    (dlg, cerrar) => {
      const v = (id) => dlg.querySelector(id), porque = () => { const mal = v('#av-e-estado').value === 'Rechazado'; v('#av-e-porque').hidden = !mal; v('#av-e-motivo').required = mal; };
      v('#av-e-estado').addEventListener('change', porque); porque();
      v('form').addEventListener('submit', (e) => {
        e.preventDefault();
        cerrar({ nombre: v('#av-e-nombre').value, tipo: v('#av-e-tipo').value, estado: v('#av-e-estado').value, motivo: v('#av-e-motivo').value, etiquetas: v('#av-e-etiquetas').value.split(',') });
      });
    });
  }

  /** Pinta el visor en `c` para la persona `nombre`. `docs` ya viene del servidor; `legacy` pinta lo de Drive (función opcional). */
  function pinta(c, nombre, docs, legacy, casos) {
    const faltan = (casos && casos.faltan) || [];
    const S = c._av || (c._av = { ruta: [], vista: 'carpetas', q: '' }); // si se repinta (llega lo de Drive) se queda donde estaba
    const puede = casos && casos.cambia;
    const tiposDocs = () => [...new Set(docs.map((d) => d.tipo))].sort((a, b) => a.localeCompare(b, 'es'));
    const marca = (d) => [...(d.etiquetas || []), ...(d.id && puede ? [CHIP[d.estado] || d.estado] : [])];
    const listaDe = (ruta) => docs.filter((d) => d.tipo === ruta[0]);
    const deDonde = (lista) => [...new Set(lista.map((d) => (d.alcance === 'persona' ? 'de la persona' : tituloTr(llaveTr(d)))))].join(', ');
    const carpeta = (tipo) => { const l = listaDe([tipo]); return `<button class="av-carpeta" data-ruta="${esc(JSON.stringify([tipo]))}" data-tipo="${esc(tipo)}">${IC.carpeta}<span><b>${esc(tipo)}</b><small>${l.length} archivo${l.length === 1 ? '' : 's'} · ${esc(deDonde(l))}</small></span></button>`; };
    const falta = (f, i) => `<div class="av-falta" data-tipo="${esc(f.tipo || '')}"><div class="av-carpeta">${IC.carpeta}<span><b>${esc(f.doc)}</b><small>Vacía · ${esc(f.tramite)}</small><small class="av-aviso">Falta: pídeselo al cliente</small></span></div><button class="boton chico fantasma" data-noaplica="${i}">No aplica en este caso</button></div>`;
    const archivo = (d) => {
      const u = segura(d.url), aviso = d.enCamino ? 'Subiendo a Drive…' : '';
      const nombreHtml = u ? `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(d.n)}</a>` : `<span>${esc(d.n)}</span>`;
      const i = docs.indexOf(d), edita = puede && d.id;
      const etiquetas = (d.etiquetas || []).map((t) => `<span class="av-etq">${esc(t)}</span>`).join('');
      const botones = edita ? `${d.estado === 'Aprobado' ? '' : `<button class="av-bt" data-ok="${i}" title="Marcar como revisado" aria-label="Marcar como revisado">${IC.palomita}</button>`}<button class="av-bt" data-editar="${i}" title="Editar: nombre, tipo, revisión y etiquetas" aria-label="Editar archivo">${IC.lapiz}</button>` : '';
      return `<div class="av-archivo">${IC.archivo}<span class="av-nom">${nombreHtml}<small>${esc([d.tipo, d.pais, d.f, tam(d.tam), aviso].filter(Boolean).join(' · '))}</small>${d.estado === 'Rechazado' && d.motivo ? `<small class="av-aviso">${esc(d.motivo)}</small>` : ''}${etiquetas ? `<span class="av-etqs">${etiquetas}</span>` : ''}</span><span class="av-estado av-${esc(d.estado)}" title="${esc(d.revisado || '')}">${esc(CHIP[d.estado] || d.estado)}</span>${botones}</div>`;
    };
    function cuerpo() {
      if (S.q || S.f) {
        const q = norm(S.q), hits = docs.filter((d) => (!S.f || marca(d).includes(S.f)) && norm([d.n, d.orig, d.tipo, d.pais, d.motivo, ...marca(d)].join(' ')).includes(q));
        return `<div class="av-${S.vista}">${hits.map(archivo).join('') || '<p class="tenue chico">Ningún archivo coincide.</p>'}</div>`;
      }
      if (S.vista !== 'carpetas') {
        const alcance = !S.ruta.length ? docs : listaDe(S.ruta);
        return `<div class="av-${S.vista}">${alcance.map(archivo).join('') || '<p class="tenue chico">No hay archivos aquí.</p>'}</div>`;
      }
      if (!S.ruta.length) {
        const cs = tiposDocs().map(carpeta).concat(faltan.map(falta));
        return cs.length ? `<div class="av-cuadricula">${cs.join('')}</div>` : '<p class="tenue chico">Esta persona aún no tiene archivos en la app.</p>';
      }
      return `<div class="av-lista">${listaDe(S.ruta).map(archivo).join('')}</div>`;
    }
    function migas() {
      const p = [`<button class="av-miga" data-ruta="[]">${esc(nombre)}</button>`];
      if (S.ruta[0]) p.push(`<span class="av-miga">${esc(S.ruta[0])}</span>`);
      return p.join(' <span class="tenue">›</span> ');
    }
    function filtros() {
      const marcas = [...new Set(docs.flatMap(marca))];
      if (S.f && !marcas.includes(S.f)) S.f = '';
      // Solo vale la pena si ya hay algo revisado o etiquetado.
      if (!S.f && !marcas.some((m) => m !== CHIP.Pendiente)) return '';
      return `<div class="av-filtros">${marcas.sort((a, b) => a.localeCompare(b, 'es')).map((m) => `<button class="av-filtro${S.f === m ? ' activo' : ''}" data-f="${esc(m)}">${esc(m)} <small>${docs.filter((d) => marca(d).includes(m)).length}</small></button>`).join('')}</div>`;
    }
    async function guarda(d, cambios, boton) {
      if (boton) boton.disabled = true;
      try {
        Object.assign(d, await puede(d.id, cambios));
        toast('Guardado');
        dibuja();
      } catch (err) { if (boton) boton.disabled = false; toast(err.message, 'error'); }
    }
    function dibuja() {
      const grupos = new Set(docs.filter((d) => d.alcance !== 'persona').map(llaveTr)).size, personales = docs.filter((d) => d.alcance === 'persona').length;
      if (S.ruta[0] && !listaDe(S.ruta).length) S.ruta = [];
      const barraFiltros = filtros();
      c.dataset.tipo = S.ruta[0] || '';
      c.innerHTML = `<section class="tarjeta av-caja"><p class="av-resumen"><b>${docs.length} archivo${docs.length === 1 ? '' : 's'}</b> · ${grupos} trámite${grupos === 1 ? '' : 's'} · ${personales} compartido${personales === 1 ? '' : 's'} de la persona</p>${faltan.length ? `<p class="av-faltan">Faltan documentos: ${esc([...new Set(faltan.map((f) => f.doc))].join(', '))}</p>` : ''}<div class="av-barra"><div class="av-migas">${migas()}</div>
        <label class="av-busca">${IC.lupa}<input type="search" placeholder="Buscar archivos" value="${esc(S.q)}" aria-label="Buscar archivos" autocomplete="off"></label>
        <span class="av-vistas"><button class="boton chico ${S.vista === 'carpetas' ? '' : 'fantasma'}" data-v="carpetas">Carpetas</button><button class="boton chico ${S.vista === 'lista' ? '' : 'fantasma'}" data-v="lista">Lista</button><button class="boton chico ${S.vista === 'cuad' ? '' : 'fantasma'}" data-v="cuad">Cuadrícula</button></span></div>
        ${barraFiltros}<div class="av-cuerpo">${cuerpo()}</div></section><div id="av-drive"></div>`;
      c.querySelectorAll('[data-f]').forEach((b) => b.addEventListener('click', () => { S.f = S.f === b.dataset.f ? '' : b.dataset.f; dibuja(); }));
      c.querySelector('.av-migas').addEventListener('click', (e) => { if (e.target.closest('[data-ruta]')) { S.ruta = []; S.q = S.f = ''; dibuja(); } });
      c.querySelectorAll('[data-v]').forEach((b) => b.addEventListener('click', () => { S.vista = b.dataset.v; dibuja(); }));
      // Los botones de las carpetas se repintan con la búsqueda: se escuchan en el cuerpo.
      c.querySelector('.av-cuerpo').addEventListener('click', async (e) => {
        const carp = e.target.closest('[data-ruta]');
        if (carp) { S.ruta = JSON.parse(carp.dataset.ruta); S.q = S.f = ''; dibuja(); return; }
        const ok = e.target.closest('[data-ok]');
        if (ok) { guarda(docs[+ok.dataset.ok], { estado: 'Aprobado' }, ok); return; }
        const ed = e.target.closest('[data-editar]');
        if (ed) { const d = docs[+ed.dataset.editar], cambios = await editar(d, casos.tipos || tiposDocs()); if (cambios) guarda(d, cambios); return; }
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
