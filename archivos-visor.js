/* Visor de archivos de la ficha (etapa 3: revisar, renombrar, etiquetar y corregir el tipo).
   Muestra los documentos ya ligados a la persona (tabla documentos): lo compartido de la persona (pasaporte, INE…) y, por trámite, lo propio de cada uno.
   Las carpetas son por tipo de documento; lo que un caso abierto pide y aún no está sale en amarillo punteado. */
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

  const plano = (t) => norm(t).replace(/[^a-z0-9]+/g, ' ').trim();
  /** Título de cada trámite: país y fecha; si dos quedan iguales, se numeran. */
  function titulos(tramites) {
    const vistos = {}, t = {};
    [...tramites].sort((a, b) => Number(a.fila) - Number(b.fila)).forEach((x) => {
      const base = `${x.pais || 'Sin país'}${x.fecha ? ' · ' + x.fecha : ''}`;
      vistos[base] = (vistos[base] || 0) + 1;
      t[x.fila] = vistos[base] > 1 ? `${base} (${vistos[base]})` : base;
    });
    return t;
  }

  /** Ventana para revisar y editar un archivo; devuelve los cambios o null. */
  function editar(d, tipos, tramites) {
    const nombres = titulos(tramites);
    const est = d.estado === 'Copiado' ? 'Pendiente' : d.estado;
    const opcion = (v, t, sel) => `<option value="${esc(v)}"${v === sel ? ' selected' : ''}>${esc(t)}</option>`;
    return abrirDialogo(`
      <form class="dialogo-forma" method="dialog">
        <div class="dialogo-cab"><h2>Editar archivo</h2><p>El archivo original no cambia.${d.revisado ? ' Revisado por ' + esc(d.revisado) + '.' : ''}</p></div>
        <div class="dialogo-cuerpo rejilla">
          <label class="campo"><span>Nombre</span><input id="av-e-nombre" maxlength="150" value="${esc(d.n)}" autocomplete="off"></label>
          <label class="campo"><span>Tipo de documento</span><select id="av-e-tipo">${(tipos.includes(d.tipo) ? tipos : [d.tipo, ...tipos]).map((t) => opcion(t, t, d.tipo)).join('')}</select></label>
          ${d.alcance !== 'persona' && tramites.length ? `<label class="campo"><span>Trámite</span><select id="av-e-tramite">${opcion('', 'Automático (por país y fecha)', d.fija || '')}${tramites.map((t) => opcion(t.fila, nombres[t.fila] + (t.estatus ? ' · ' + t.estatus : ''), d.fija || '')).join('')}</select></label>` : ''}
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
        const tr = v('#av-e-tramite');
        cerrar({ ...(tr && tr.value !== (d.fija || '') ? { tramite: tr.value } : {}), nombre: v('#av-e-nombre').value, tipo: v('#av-e-tipo').value, estado: v('#av-e-estado').value, motivo: v('#av-e-motivo').value, etiquetas: v('#av-e-etiquetas').value.split(',') });
      });
    });
  }

  /** Pinta el visor en `c` para la persona `nombre`. `docs` ya viene del servidor; `legacy` pinta lo de Drive (función opcional). */
  function pinta(c, nombre, docs, legacy, casos) {
    let faltan = (casos && casos.faltan) || [];
    c._casos = casos; c._docs = docs;
    // Mover y eliminar: se cuelgan de la fila al pedir su menú (clic derecho o ⋯). El contenedor oye antes que el documento.
    if (!c._menuPuesto) {
      c._menuPuesto = true;
      c._prepara = (el) => {
        const f = el.closest('.av-archivo[data-i]'), d = f && c._docs[+f.dataset.i];
        if (!f) return;
        const propias = c._casos && c._casos.acciones && d && d.id ? c._casos.acciones : null;
        f._menu = d && d.id && c._casos && c._casos.cambia ? () => [...c._falta(d), ...(propias ? ['-', ...propias(d)] : [])] : null;
      };
      c.addEventListener('contextmenu', (e) => c._prepara(e.target));
      c.addEventListener('click', (e) => {
        const b = e.target.closest('.av-mas'); if (!b) return;
        const r = b.getBoundingClientRect();
        b.closest('.av-archivo').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: r.left, clientY: r.bottom }));
      });
    }
    const vistos = (window.avEstados = window.avEstados || {});
    const S = c._av || (c._av = vistos[nombre] || (vistos[nombre] = { ruta: [], vista: 'carpetas', q: '' })); // si se repinta (llega lo de Drive) se queda donde estaba
    const puede = casos && casos.cambia;
    const tiposDocs = () => [...new Set(docs.map((d) => d.tipo))].sort((a, b) => a.localeCompare(b, 'es'));
    const marca = (d) => [...(d.etiquetas || []), ...(d.id && puede ? [CHIP[d.estado] || d.estado] : [])];
    const tramites = (casos && casos.tramites) || [], nombres = titulos(tramites);
    /* En qué sección va un archivo: lo de la persona, su trámite, o el país cuando no se sabe de cuál es. */
    function seccion(d) {
      if (d.alcance === 'persona') return 'persona';
      if (!tramites.length) return 't:' + llaveTr(d);
      if (d.tramite && nombres[d.tramite]) return 'f:' + d.tramite;
      const mios = tramites.filter((t) => plano(t.pais) === plano(d.pais));
      return mios.length === 1 ? 'f:' + mios[0].fila : 'p:' + (d.pais || 'Sin país');
    }
    function secciones(lista) {
      const hay = {};
      lista.forEach((d) => { (hay[seccion(d)] = hay[seccion(d)] || []).push(d); });
      const orden = [];
      if (hay.persona) orden.push({ k: 'persona', titulo: 'Documentos personales', nota: 'Sirven para todos sus trámites' });
      // Los trámites salen aunque no tengan archivos; del más reciente al más viejo.
      [...tramites].sort((a, b) => Number(b.fila) - Number(a.fila)).forEach((t) => orden.push({ k: 'f:' + t.fila, titulo: nombres[t.fila], nota: t.estatus }));
      Object.keys(hay).filter((k) => k.startsWith('p:')).forEach((k) => orden.push({ k, titulo: k.slice(2) + ' · sin trámite asignado', nota: '' }));
      Object.keys(hay).filter((k) => k.startsWith('t:')).forEach((k) => orden.push({ k, titulo: tituloTr(k.slice(2)), nota: '' }));
      return orden.map((x) => ({ ...x, docs: hay[x.k] || [] }));
    }
    const tituloSec = (k) => (secciones(docs).find((x) => x.k === k) || { titulo: k }).titulo;
    const listaDe = (ruta) => docs.filter((d) => seccion(d) === ruta[0] && d.tipo === ruta[1]);
    const carpeta = (sec, tipo) => { const l = listaDe([sec, tipo]); return `<button class="av-carpeta" data-ruta="${esc(JSON.stringify([sec, tipo]))}" data-tipo="${esc(tipo)}">${IC.carpeta}<span><b>${esc(tipo)}</b><small>${l.length} archivo${l.length === 1 ? '' : 's'}</small></span></button>`; };
    const cabecera = (x) => `<h4 class="av-sec">${esc(x.titulo)}${x.nota ? ` <small>${esc(x.nota)}</small>` : ''}</h4>`;
    const falta = (f, i) => `<div class="av-falta" data-tipo="${esc(f.tipo || '')}"><div class="av-carpeta">${IC.carpeta}<span><b>${esc(f.doc)}</b><small>Vacía · ${esc(f.tramite)}</small><small class="av-aviso">Falta: pídeselo al cliente</small></span></div><button class="boton chico fantasma" data-noaplica="${i}">No aplica en este caso</button></div>`;
    const archivo = (d) => {
      const u = segura(d.url), aviso = d.enCamino ? 'Subiendo…' : d.porFecha ? 'acomodado por fecha' : '';
      const nombreHtml = u ? `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(d.n)}</a>` : `<span>${esc(d.n)}</span>`;
      const i = docs.indexOf(d), edita = puede && d.id;
      const etiquetas = (d.nuevo ? '<span class="av-etq av-nuevo">Nuevo</span>' : '') + (d.etiquetas || []).map((t) => `<span class="av-etq">${esc(t)}</span>`).join('');
      const botones = edita ? `${d.estado === 'Aprobado' ? '' : `<button class="av-bt" data-ok="${i}" title="Marcar como revisado" aria-label="Marcar como revisado">${IC.palomita}</button>`}<button class="av-bt" data-editar="${i}" title="Editar: nombre, tipo, revisión y etiquetas" aria-label="Editar archivo">${IC.lapiz}</button>` : '';
      const mini = `<span class="av-mini" data-giro="${Number(d.giro) || 0}" data-de="doc" data-id="${esc(d.id || '')}" data-n="${esc(d.n)}" data-tam="${esc(d.tam || 0)}" data-mini="${esc(segura(d.mini))}" data-url="${d.copia ? esc(u) : ''}">${IC.archivo}</span>`;
      return `<div class="av-archivo${S.sel && S.sel === d.id ? ' av-abierto' : ''}" data-i="${i}">${mini}<span class="av-nom">${nombreHtml}<small>${esc([d.tipo, d.pais, d.f, tam(d.tam), aviso].filter(Boolean).join(' · '))}</small>${d.estado === 'Rechazado' && d.motivo ? `<small class="av-aviso">${esc(d.motivo)}</small>` : ''}${etiquetas ? `<span class="av-etqs">${etiquetas}</span>` : ''}</span><span class="av-estado av-${esc(d.estado)}" title="${esc(d.revisado || '')}">${esc(CHIP[d.estado] || d.estado)}</span>${botones}${casos && casos.acciones && d.id ? '<button type="button" class="av-bt av-mas" title="Mover o eliminar" aria-label="Más acciones">⋯</button>' : ''}</div>`;
    };
    function cuerpo() {
      if (S.q || S.f) {
        const q = consultaBusca(S.q), hits = docs.filter((d) => (!S.f || marca(d).includes(S.f)) && coincide([d.n, d.orig, d.tipo, d.pais, d.motivo, ...marca(d)].join(' '), q));
        return `<div class="av-${S.vista}">${hits.map(archivo).join('') || '<p class="tenue chico">Ningún archivo coincide.</p>'}</div>`;
      }
      if (S.ruta.length) return `<div class="av-${S.vista === 'lista' ? 'lista' : 'cuad'}">${listaDe(S.ruta).map(archivo).join('')}</div>`;
      const partes = secciones(docs).map((x) => {
        const tipos = [...new Set(x.docs.map((d) => d.tipo))].sort((a, b) => a.localeCompare(b, 'es'));
        const dentro = !x.docs.length ? '<p class="tenue chico">Sin archivos en este trámite.</p>'
          : S.vista === 'carpetas' ? `<div class="av-cuadricula">${tipos.map((t) => carpeta(x.k, t)).join('')}</div>` : `<div class="av-${S.vista}">${x.docs.map(archivo).join('')}</div>`;
        return `<section class="av-bloque">${cabecera(x)}${dentro}</section>`;
      });
      if (S.vista === 'carpetas' && faltan.length) partes.push(`<section class="av-bloque">${cabecera({ titulo: 'Falta pedir' })}<div class="av-cuadricula">${faltan.map(falta).join('')}</div></section>`);
      return partes.join('') || '<p class="tenue chico">Esta persona aún no tiene archivos en la app.</p>';
    }
    function migas() {
      const p = [`<button class="av-miga" data-ruta="[]">${esc(nombre)}</button>`];
      if (S.ruta[1]) p.push(`<span class="av-miga">${esc(tituloSec(S.ruta[0]))}</span>`, `<span class="av-miga">${esc(S.ruta[1])}</span>`);
      return p.join(' <span class="tenue">›</span> ');
    }
    function filtros() {
      const marcas = [...new Set(docs.flatMap(marca))];
      if (S.f && !marcas.includes(S.f)) S.f = '';
      // Solo vale la pena si ya hay algo revisado o etiquetado.
      if (!S.f && !marcas.some((m) => m !== CHIP.Pendiente)) return '';
      return `<div class="av-filtros">${marcas.sort((a, b) => a.localeCompare(b, 'es')).map((m) => `<button class="av-filtro${S.f === m ? ' activo' : ''}" data-f="${esc(m)}">${esc(m)} <small>${docs.filter((d) => marca(d).includes(m)).length}</small></button>`).join('')}</div>`;
    }
    /* Panel del archivo seleccionado: vista previa, revisión, tipo, nombre, etiquetas, mover y borrar. */
    const elegidoDoc = () => (S.sel ? docs.find((d) => d.id === S.sel) : null);
    function abrePanel(d) {
      if (!d) return;
      S.sel = d.id;
      c.querySelectorAll('.av-archivo').forEach((f) => f.classList.toggle('av-abierto', docs[+f.dataset.i] === d));
      pintaPanel(true);
    }
    function pintaPanel(nuevo) {
      const p = c.querySelector('.av-panel'), d = elegidoDoc(), arriba = nuevo ? 0 : c._panelArriba || 0;
      // Sin barra propia: el panel se mueve con la página y empieza a la altura de lo que se está viendo.
      if (nuevo) c._panelBaja = Math.max(0, Math.round(84 - p.parentNode.getBoundingClientRect().top));
      p.style.setProperty('--av-baja', (c._panelBaja || 0) + 'px');
      p.parentNode.classList.toggle('abierto', !!d); p.hidden = !d;
      if (!d) { S.sel = null; p.replaceChildren(); return; }
      const u = segura(d.url), edita = puede && d.id, acc = edita && casos.acciones ? casos.acciones(d).filter((x) => Array.isArray(x)) : [];
      const accion = (t) => (acc.find((x) => x[0].startsWith(t)) || [])[1], mover = accion('Mover a otra persona'), borrar = accion('Eliminar');
      const tipos = edita ? (casos.tipos || tiposDocs()) : [];
      const escrito = c._escrito && c._escrito.id === d.id ? c._escrito.campos : [];
      c._escrito = null; c._campoUsado = ''; p.dataset.id = d.id;
      p.innerHTML = `<div class="av-p-cab"><b>${esc(d.n)}</b><button type="button" class="boton chico" data-p="cerrar">Cerrar</button></div>
        <div class="av-p-doc"></div>
        <div class="av-p-fila"><button type="button" class="boton chico" data-p="mas">Acercar</button><button type="button" class="boton chico" data-p="menos">Alejar</button><button type="button" class="boton chico" data-p="girar">Girar</button><button type="button" class="boton chico" data-p="ant">‹ Anterior</button><button type="button" class="boton chico" data-p="sig">Siguiente ›</button>${u ? '<button type="button" class="boton chico" data-p="bajar">Descargar</button>' : ''}</div>
        ${u ? `<a class="boton primario bloque" href="${esc(u)}" target="_blank" rel="noopener">Abrir en pestaña nueva</a>` : ''}
        <p class="tenue chico">${esc([d.tipo, d.pais, tam(d.tam), d.f ? 'subido el ' + d.f : ''].filter(Boolean).join(' · '))}</p>
        <p class="av-p-est"><span class="av-estado av-${esc(d.estado)}">${esc(CHIP[d.estado] || d.estado)}</span>${d.revisado ? ` <small class="tenue">por ${esc(d.revisado)}</small>` : ''}${d.estado === 'Rechazado' && d.motivo ? `<br><small class="av-aviso">${esc(d.motivo)}</small>` : ''}</p>
        ${edita ? `<h5>Revisión</h5><input data-c="nota" maxlength="280" placeholder="Qué problema tiene, por ejemplo: foto borrosa" aria-label="Nota del problema" value="${esc(d.estado === 'Rechazado' ? String(d.motivo || '').replace(/^Pedir de nuevo(: )?/, '') : '')}" autocomplete="off">
        <div class="av-p-fila"><button type="button" class="boton chico av-p-ok" data-est="ok">Revisado</button><button type="button" class="boton chico av-p-mal" data-est="mal">Con problema</button><button type="button" class="boton chico av-p-otra" data-est="otra">Pedir de nuevo</button>${d.estado === 'Aprobado' || d.estado === 'Rechazado' ? '<button type="button" class="boton chico fantasma" data-est="sin">Quitar revisión</button>' : ''}</div>
        <h5>Tipo de documento</h5><div class="av-p-tipos">${(tipos.includes(d.tipo) ? tipos : [d.tipo, ...tipos]).map((t) => `<button type="button" class="av-filtro${t === d.tipo ? ' elegido' : ''}" data-tp="${esc(t)}" aria-pressed="${t === d.tipo}">${esc(t)}</button>`).join('')}</div>
        <form data-g="nombre"><h5>Nombre</h5><div class="con-boton"><input data-c="nombre" maxlength="150" aria-label="Nombre" value="${esc(d.n)}" autocomplete="off"><button class="boton chico">Guardar</button></div></form>
        <form data-g="etiquetas"><h5>Etiquetas</h5>${(d.etiquetas || []).length ? `<div class="av-etqs">${d.etiquetas.map((t, i) => `<button type="button" class="av-etq" data-qe="${i}" title="Quitar etiqueta">${esc(t)} ×</button>`).join('')}</div>` : ''}<div class="con-boton"><input data-c="etiqueta" maxlength="30" aria-label="Nueva etiqueta" placeholder="Escribe una etiqueta" autocomplete="off"><button class="boton chico">Agregar</button></div></form>
        ${d.alcance !== 'persona' && tramites.length ? `<h5>Trámite</h5><select data-c="tramite" aria-label="Trámite"><option value="">Automático (por país y fecha)</option>${tramites.map((t) => `<option value="${esc(t.fila)}"${String(t.fila) === String(d.fija || '') ? ' selected' : ''}>${esc(nombres[t.fila] + (t.estatus ? ' · ' + t.estatus : ''))}</option>`).join('')}</select>` : ''}
        ${mover ? '<h5>Mover a otra persona</h5><button type="button" class="boton bloque" data-p="mover">Elegir persona…</button>' : ''}
        ${casos.historial ? '<button type="button" class="boton chico fantasma av-p-hist" data-p="historial">Ver historial</button>' : ''}
        ${borrar ? '<button type="button" class="boton peligro bloque" data-p="borrar">Borrar (va a la papelera)</button><p class="tenue chico">Queda en el historial quién lo hizo y se puede restaurar desde la papelera de Archivos.</p>' : ''}` : ''}`;
      previa(p, d, u);
      if (ampliable(d, u)) { const h = p.querySelector('.av-p-doc'); h.title = 'Doble clic para ampliar'; h.classList.add('av-p-ampliable'); h.ondblclick = () => amplia(d, u); }
      p.scrollTop = arriba;
      p.onscroll = () => { c._panelArriba = p.scrollTop; };
      const campo = (n) => p.querySelector(`[data-c="${n}"]`);
      escrito.forEach(([n, v]) => { if (campo(n)) campo(n).value = v; });
      const vecino = (paso) => {
        const l = [...c.querySelectorAll('.av-cuerpo .av-archivo[data-i]')].map((f) => docs[+f.dataset.i]).filter((x) => x.id), i = l.indexOf(d);
        if (l.length) abrePanel(i < 0 ? l[0] : l[(i + paso + l.length) % l.length]);
      };
      const hace = {
        cerrar: () => { S.sel = null; pintaPanel(); c.querySelectorAll('.av-abierto').forEach((f) => f.classList.remove('av-abierto')); },
        mas: () => c._previa.acerca(1.35), menos: () => c._previa.acerca(1 / 1.35),
        girar: () => { c._previa.gira(); if (edita) { c._previa.giro = c._previa.r % 360; guarda(d, { giro: c._previa.giro }); } },
        ant: () => vecino(-1), sig: () => vecino(1), bajar: () => window.VisorArchivos.baja(u, d.n), mover, borrar, historial: () => casos.historial(d),
      };
      p.onclick = (e) => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.p) { hace[b.dataset.p](); return; }
        if (b.dataset.tp) { if (b.dataset.tp !== d.tipo) guarda(d, { tipo: b.dataset.tp }, b); return; }
        if (b.dataset.qe) { guarda(d, { etiquetas: d.etiquetas.filter((x, i) => i !== +b.dataset.qe) }, b); return; }
        if (!b.dataset.est) return;
        const nota = campo('nota').value.trim(); c._campoUsado = 'nota';
        guarda(d, { ok: { estado: 'Aprobado' }, sin: { estado: 'Pendiente' }, mal: { estado: 'Rechazado', motivo: nota || 'Con problema' }, otra: { estado: 'Rechazado', motivo: 'Pedir de nuevo' + (nota ? ': ' + nota : '') } }[b.dataset.est], b);
      };
      p.onsubmit = (e) => {
        e.preventDefault();
        const b = e.target.querySelector('button.boton'), v = e.target.querySelector('input').value.trim();
        c._campoUsado = e.target.querySelector('input').dataset.c;
        if (v) guarda(d, e.target.dataset.g === 'nombre' ? { nombre: v } : { etiquetas: [...(d.etiquetas || []), v] }, b);
      };
      const tr = campo('tramite'); if (tr) tr.onchange = () => guarda(d, { tramite: tr.value }, tr);
    }
    /* Vista previa: primero la miniatura (pesa poco); el archivo completo solo se baja al acercar o si no hay miniatura. */
    function previa(p, d, u) {
      const hueco = p.querySelector('.av-p-doc');
      const giro = Number(d.giro) || 0;
      if (c._previa && c._previa.id === d.id && c._previa.u === u && c._previa.giro === giro) { hueco.replaceWith(c._previa.nodo); return; }
      const v = c._previa = { id: d.id, u, giro, nodo: hueco, z: 1, r: giro, x: 0, y: 0 }, pdf = /\.pdf$/i.test(d.orig || d.n) || d.mime === 'application/pdf', img = /\.(jpe?g|png|webp|gif|bmp)$/i.test(d.orig || d.n) || /^image\/(jpeg|png|webp|gif|bmp)$/.test(d.mime || '');
      let hoja = null, completa = !d.copia || !u || !(pdf || img) || (d.tam || 0) > 30e6;   // completa: ya no hay nada mejor que bajar
      // Girada de lado, la hoja se encoge lo necesario para caber en el recuadro.
      const cabe = () => (v.r % 180 && hoja.offsetWidth ? Math.min(1, hueco.clientWidth / hoja.offsetHeight, hueco.clientHeight / hoja.offsetWidth) : 1);
      const mueve = () => { if (v.z <= 1) v.x = v.y = 0; if (hoja) hoja.style.transform = `translate(${v.x}px, ${v.y}px) scale(${v.z * cabe()}) rotate(${v.r}deg)`; hueco.classList.toggle('acercado', v.z > 1); };
      const pon = (el) => { hoja = el; hoja.classList.add('av-p-hoja'); hueco.replaceChildren(hoja); mueve(); };
      const nada = () => { if (!hoja) hueco.innerHTML = `${IC.archivo}<small>${d.enCamino ? 'Subiendo…' : 'Sin vista previa'}</small>`; };
      const imagen = (src) => new Promise((ok, mal) => { const i = new Image(); i.alt = 'Vista previa de ' + d.n; i.draggable = false; i.onload = () => ok(i); i.onerror = mal; i.src = src; });
      const llena = async () => {
        if (completa) return nada();
        completa = true;
        try { pon(img ? await imagen(u) : await window.VisorArchivos.primeraHoja(u)); } catch (e) { nada(); }
      };
      v.acerca = (f) => { v.z = Math.min(6, Math.max(0.5, v.z * f)); if (Math.abs(v.z - 1) < 0.05) v.z = 1; mueve(); if (v.z > 1 && !completa) llena(); };
      v.gira = () => { v.r += 90; mueve(); };
      hueco.innerHTML = `${IC.archivo}<small>Cargando…</small>`;
      const mini = segura(d.mini);
      if (mini) imagen(mini).then((i) => { if (!hoja) pon(i); }, llena); else llena();
      hueco.onpointerdown = (e) => { if (v.z <= 1) return; const x = e.clientX - v.x, y = e.clientY - v.y; hueco.setPointerCapture(e.pointerId); hueco.onpointermove = (m) => { v.x = m.clientX - x; v.y = m.clientY - y; mueve(); }; };
      hueco.onpointerup = hueco.onpointercancel = () => { hueco.onpointermove = null; };
    }
    function amplia(d, u) {
      // Se busca otra vez por su id: la lista puede haberse refrescado mientras la ventana está abierta.
      ampliado(d, u, puede && d.id ? (giro) => guarda(docs.find((x) => x.id === d.id) || d, { giro }) : null);
    }
    // «Falta algo» y el historial: salen en el clic derecho de cada archivo.
    c._falta = (d) => {
      const marcado = d.estado === 'Rechazado';
      return [
        [marcado ? 'Cambiar lo que falta…' : 'Marcar que falta algo…', async () => {
          const v = await pedirValor({ titulo: 'Falta algo', texto: d.n, etiqueta: '¿Qué falta o qué hay que pedir?', valor: marcado ? String(d.motivo || '').replace(/^Falta: /, '') : '' });
          if (v) guarda(d, { estado: 'Rechazado', motivo: 'Falta: ' + v });
        }],
        marcado && ['Ya está completo', () => guarda(d, { estado: 'Pendiente' })],
        casos.historial && ['Ver historial', () => casos.historial(d)],
      ].filter(Boolean);
    };
    async function guarda(d, cambios, boton) {
      if (boton) boton.disabled = true;
      try {
        const nuevo = await puede(d.id, cambios);
        Object.assign(d, nuevo);
        // Un servidor sin la columna «giro» (app anterior a v103) no lo devuelve: se ve girado, pero hay que decir que no quedó guardado.
        if (cambios.giro !== undefined && nuevo.giro === undefined) { if (boton) boton.disabled = false; toast('El giro todavía no se puede guardar.', 'error'); return; }
        if (cambios.tramite !== undefined) { d.fija = cambios.tramite; d.tramite = cambios.tramite; d.porFecha = false; if (!cambios.tramite && casos.recarga) { casos.recarga(); return; } }
        toast('Guardado');
        dibuja();
      } catch (err) { if (boton) boton.disabled = false; toast(err.message, 'error'); }
    }
    function dibuja() {
      c._deCarpeta = listaDe; // para marcar varias carpetas de una vez
      if (casos && casos.recalcula) faltan = casos.recalcula(); // al cambiar el tipo de un archivo, «Falta pedir» se actualiza
      const grupos = tramites.length || new Set(docs.filter((d) => d.alcance !== 'persona').map(llaveTr)).size, personales = docs.filter((d) => d.alcance === 'persona').length;
      if (S.ruta[0] && !listaDe(S.ruta).length) S.ruta = [];
      const barraFiltros = filtros();
      c.dataset.tipo = S.ruta[1] || '';
      // Lo escrito a medias en el panel sobrevive cuando se guarda otro dato del mismo archivo.
      const panel = c.querySelector('.av-panel');
      if (panel && panel.dataset.id) c._escrito = { id: panel.dataset.id, campos: [...panel.querySelectorAll('input[data-c]')].filter((x) => x.value !== x.defaultValue && x.dataset.c !== c._campoUsado).map((x) => [x.dataset.c, x.value]) };
      c.innerHTML = `<div class="av-con-panel"><section class="tarjeta av-caja"><p class="av-resumen"><b>${docs.length} archivo${docs.length === 1 ? '' : 's'}</b> · ${grupos} trámite${grupos === 1 ? '' : 's'} · ${personales} documento${personales === 1 ? '' : 's'} personal${personales === 1 ? '' : 'es'}</p>${faltan.length ? `<p class="av-faltan">Faltan documentos: ${esc([...new Set(faltan.map((f) => f.doc))].join(', '))}</p>` : ''}<div class="av-barra"><div class="av-migas">${migas()}</div>
        <label class="av-busca">${IC.lupa}<input type="search" placeholder="Buscar archivos" value="${esc(S.q)}" aria-label="Buscar archivos" autocomplete="off"></label>
        <span class="av-vistas"><button class="boton chico ${S.vista === 'carpetas' ? '' : 'fantasma'}" data-v="carpetas">Carpetas</button><button class="boton chico ${S.vista === 'lista' ? '' : 'fantasma'}" data-v="lista">Lista</button><button class="boton chico ${S.vista === 'cuad' ? '' : 'fantasma'}" data-v="cuad">Cuadrícula</button></span></div>
        ${barraFiltros}<div class="av-cuerpo">${cuerpo()}</div></section><aside class="tarjeta av-panel" aria-label="Archivo seleccionado" hidden></aside></div><div id="av-drive"></div>`;
      pintaPanel();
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
        if (ed) { const d = docs[+ed.dataset.editar], cambios = await editar(d, casos.tipos || tiposDocs(), tramites); if (cambios) guarda(d, cambios); return; }
        const b = e.target.closest('[data-noaplica]');
        if (b) { b.disabled = true; try { await casos.noAplica(faltan[+b.dataset.noaplica]); } catch (err) { b.disabled = false; toast(err.message, 'error'); } return; }
        // Un clic en el archivo abre el panel. «Abrir» del menú (clic simulado) y Ctrl+clic siguen abriendo el archivo.
        const fila = e.target.closest('.av-archivo[data-i]');
        if (!fila || e.target.closest('button') || !e.isTrusted || e.ctrlKey || e.metaKey || e.shiftKey) return;
        e.preventDefault(); e.stopPropagation();
        abrePanel(docs[+fila.dataset.i]);
      });
      c.querySelector('.av-cuerpo').addEventListener('dblclick', (e) => {
        const fila = e.target.closest('.av-archivo[data-i]'), u = fila && !e.target.closest('button') && segura(docs[+fila.dataset.i].url);
        if (u && e.target.closest('.av-mini') && ampliable(docs[+fila.dataset.i], u)) { amplia(docs[+fila.dataset.i], u); return; }
        if (u) window.open(u, '_blank', 'noopener');
      });
      const inp = c.querySelector('.av-busca input');
      inp.addEventListener('input', () => { S.q = inp.value; const pos = inp.selectionStart; c.querySelector('.av-cuerpo').innerHTML = cuerpo(); }); // solo repinta la lista: el cuadro conserva el foco
      if (legacy) legacy(c.querySelector('#av-drive'));
    }
    dibuja();
  }

  const esPdf = (d) => /\.pdf$/i.test(d.orig || d.n) || d.mime === 'application/pdf';
  const esImagen = (d) => /\.(jpe?g|png|webp|gif|bmp)$/i.test(d.orig || d.n) || /^image\/(jpeg|png|webp|gif|bmp)$/.test(d.mime || '');
  const ampliable = (d, u) => !!(d.copia && u && (esPdf(d) || esImagen(d)));

  /** Las hojas del archivo, cada una en un lienzo (una imagen es una sola hoja). */
  async function hojasDe(d, url) {
    const lienzo = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) });
    if (!esPdf(d)) {
      const i = new Image(); i.src = url; await i.decode();
      const e = Math.min(1, 4000 / Math.max(i.naturalWidth, i.naturalHeight)), c = lienzo(i.naturalWidth * e, i.naturalHeight * e);
      c.getContext('2d').drawImage(i, 0, 0, c.width, c.height);
      return [c];
    }
    const m = await import('./pdf.min.mjs'); m.GlobalWorkerOptions.workerSrc = './pdf.worker.min.mjs';
    const r = await fetch(url); if (!r.ok) throw new Error('sin archivo');
    const tarea = m.getDocument({ data: await r.arrayBuffer(), isEvalSupported: false }), hojas = [];
    try {
      const pdf = await tarea.promise;
      for (let n = 1; n <= Math.min(pdf.numPages, 15); n++) {
        const p = await pdf.getPage(n), v = p.getViewport({ scale: 1 }), w = p.getViewport({ scale: Math.min(4, 2200 / Math.max(v.width, v.height)) });
        const c = lienzo(w.width, w.height);
        await p.render({ canvasContext: c.getContext('2d'), viewport: w }).promise;
        hojas.push(c);
      }
    } finally { tarea.destroy(); }
    return hojas;
  }

  function girada(c, giro) {
    if (!giro) return c;
    const lado = giro % 180, n = Object.assign(document.createElement('canvas'), { width: lado ? c.height : c.width, height: lado ? c.width : c.height }), x = n.getContext('2d');
    x.translate(n.width / 2, n.height / 2); x.rotate(giro * Math.PI / 180); x.drawImage(c, -c.width / 2, -c.height / 2);
    return n;
  }

  /** Ventana grande para ver el archivo: acercar (rueda, botones o doble clic), arrastrar y girar. Solo el giro se guarda; el original no cambia. */
  function ampliado(d, url, guardaGiro) {
    const dlg = document.createElement('dialog');
    dlg.className = 'av-amp';
    dlg.innerHTML = `<div class="av-amp-cab"><b>${esc(d.n)}</b><span class="av-amp-botones">
      <button type="button" class="boton chico" data-a="izq">↺ Girar</button><button type="button" class="boton chico" data-a="der">↻ Girar</button>
      <button type="button" class="boton chico" data-a="menos" aria-label="Alejar">−</button><button type="button" class="boton chico" data-a="ajustar" title="Ajustar a la ventana">100%</button><button type="button" class="boton chico" data-a="mas" aria-label="Acercar">+</button>
      <button type="button" class="boton chico primario" data-a="cerrar">Cerrar</button></span></div>
      <div class="av-amp-lienzo"><p class="tenue">Cargando…</p></div>`;
    document.body.append(dlg);
    const caja = dlg.querySelector('.av-amp-lienzo'), pct = dlg.querySelector('[data-a="ajustar"]');
    let hojas = [], giro = Number(d.giro) || 0, z = 1, espera = 0, porGuardar = false;
    const guarda = () => { clearTimeout(espera); if (porGuardar) { porGuardar = false; guardaGiro(giro); } };
    const tamano = () => {
      const vistas = [...caja.querySelectorAll('canvas')]; if (!vistas.length) return;
      const base = Math.min((caja.clientWidth - 24) / vistas[0].width, (caja.clientHeight - 24) / vistas[0].height);
      vistas.forEach((c) => { c.style.width = c.width * base * z + 'px'; });
      pct.textContent = Math.round(z * 100) + '%';
    };
    const pinta = () => {
      const marco = document.createElement('div'); marco.className = 'av-amp-hojas';
      marco.append(...hojas.map((c) => girada(c, giro)));
      caja.replaceChildren(marco); tamano();
    };
    /* Acerca sin que se mueva el punto señalado (o el centro). */
    const acerca = (nuevo, x, y) => {
      const r = caja.getBoundingClientRect(), px = x == null ? r.width / 2 : x - r.left, py = y == null ? r.height / 2 : y - r.top;
      const antes = caja.firstElementChild.getBoundingClientRect(), fx = (r.left + px - antes.left) / antes.width, fy = (r.top + py - antes.top) / antes.height;
      z = Math.min(8, Math.max(1, nuevo)); tamano();
      const ya = caja.firstElementChild.getBoundingClientRect();
      caja.scrollLeft += ya.left + fx * ya.width - (r.left + px); caja.scrollTop += ya.top + fy * ya.height - (r.top + py);
    };
    const gira = (g) => {
      if (!hojas.length) return;
      giro = (giro + g + 360) % 360; z = 1; pinta();
      if (guardaGiro) { porGuardar = true; clearTimeout(espera); espera = setTimeout(guarda, 900); } // varios giros seguidos se guardan una vez
    };
    const hace = { izq: () => gira(-90), der: () => gira(90), menos: () => hojas.length && acerca(z / 1.4), mas: () => hojas.length && acerca(z * 1.4), ajustar: () => hojas.length && acerca(1), cerrar: () => dlg.close() };
    dlg.onclick = (e) => { const b = e.target.closest('[data-a]'); if (b) hace[b.dataset.a](); else if (e.target === dlg) dlg.close(); };
    dlg.onkeydown = (e) => { if (e.key === '+') hace.mas(); else if (e.key === '-') hace.menos(); };
    caja.addEventListener('wheel', (e) => { if (!hojas.length) return; e.preventDefault(); acerca(z * (e.deltaY < 0 ? 1.2 : 1 / 1.2), e.clientX, e.clientY); }, { passive: false });
    caja.ondblclick = (e) => { if (hojas.length) acerca(z > 1 ? 1 : 2.5, e.clientX, e.clientY); };
    caja.onpointerdown = (e) => {
      if (e.pointerType !== 'mouse' || e.button) return;
      const x = e.clientX + caja.scrollLeft, y = e.clientY + caja.scrollTop;
      e.preventDefault(); caja.setPointerCapture(e.pointerId);
      caja.onpointermove = (m) => { caja.scrollLeft = x - m.clientX; caja.scrollTop = y - m.clientY; };
    };
    caja.onpointerup = caja.onpointercancel = () => { caja.onpointermove = null; };
    const ajusta = () => tamano();
    window.addEventListener('resize', ajusta);
    dlg.addEventListener('close', () => { window.removeEventListener('resize', ajusta); guarda(); dlg.remove(); });
    dlg.showModal();
    hojasDe(d, url).then((h) => { if (dlg.isConnected) { hojas = h; pinta(); } }, () => { caja.innerHTML = '<p class="tenue">No se pudo mostrar. Usa «Abrir en pestaña nueva».</p>'; });
  }

  /** Primera hoja de un PDF, en un lienzo. */
  async function primeraHoja(url) {
    const m = await import('./pdf.min.mjs'); m.GlobalWorkerOptions.workerSrc = './pdf.worker.min.mjs';
    const r = await fetch(url); if (!r.ok) throw new Error('sin archivo');
    const tarea = m.getDocument({ data: await r.arrayBuffer(), isEvalSupported: false }), c = document.createElement('canvas');
    try {
      const p = await (await tarea.promise).getPage(1), v = p.getViewport({ scale: 1 }), w = p.getViewport({ scale: Math.min(4, 1600 / Math.max(v.width, v.height)) });
      c.width = Math.ceil(w.width); c.height = Math.ceil(w.height);
      await p.render({ canvasContext: c.getContext('2d'), viewport: w }).promise;
    } finally { tarea.destroy(); }
    return c;
  }

  window.VisorArchivos = { pinta, primeraHoja };
})();

/* Clic derecho: un menú como el de Windows, con las acciones que ya existen en la pantalla.
   Sobre carpetas y archivos, las suyas; en espacio vacío de cualquier pantalla, las generales.
   En campos de texto, texto seleccionado, enlaces y con Mayús sigue el menú del navegador. */
(function () {
  let menu = null;
  const cierra = () => { if (menu) { menu.remove(); menu = null; } };
  const nombreDe = (el) => (el ? el.textContent.trim() : '');
  const copia = async (t, aviso = 'Nombre copiado') => { try { await navigator.clipboard.writeText(t); toast(aviso); } catch (e) { toast('No se pudo copiar', 'error'); } };
  const pulsa = (el) => () => el.click();
  function baja(url, nombre) {
    const a = document.createElement('a');
    a.href = url.includes('/object/sign/') && !/[?&]download=/.test(url) ? url + '&download=' + encodeURIComponent(nombre) : url;
    a.rel = 'noopener'; a.target = '_blank'; document.body.appendChild(a); a.click(); a.remove();
  }
  window.VisorArchivos.baja = baja;
  window.VisorArchivos.menu = (x, y, opciones) => abre(x, y, opciones);
  function deArchivo(fila) {
    const nom = fila.querySelector('.av-nom > a, .av-nom > span'), liga = fila.querySelector('.av-nom > a'), boton = fila.querySelector(':scope > a.boton');
    const ok = fila.querySelector('[data-ok]'), editar = fila.querySelector('[data-editar]'), n = nombreDe(nom);
    return [liga && ['Abrir', pulsa(liga)], liga && ['Descargar', boton ? pulsa(boton) : () => baja(liga.href, n)], ['Copiar nombre', () => copia(n)],
      (ok || editar) && '-', ok && ['Marcar como revisado', pulsa(ok)], editar && ['Editar: nombre, tipo y revisión…', pulsa(editar)]];
  }
  function deCarpeta(el) {
    const n = nombreDe(el.querySelector('b')), href = el.getAttribute('href') || '', persona = href.startsWith('#archivos/n:');
    return [['Abrir', pulsa(el)], href && ['Abrir en pestaña nueva', () => window.open(el.href, '_blank', 'noopener')],
      persona && typeof hrefPersona === 'function' && ['Ver ficha', () => { location.hash = hrefPersona(n); }], '-', ['Copiar nombre', () => copia(n)]];
  }
  function deFondo(zona) {
    const raiz = zona.closest('main') || document, subir = raiz.querySelector('#av-arch'), zip = raiz.querySelector('#av-zip');
    const vistas = [...raiz.querySelectorAll('.av-vistas [data-v]')];
    return [subir && ['Subir archivo…', pulsa(subir)], zip && !zip.disabled && ['Descargar todo (ZIP)', pulsa(zip)], (subir || zip) && vistas.length && '-',
      ...vistas.map((b) => ['Ver como ' + b.textContent.trim().toLowerCase(), pulsa(b)])];
  }
  // Espacio vacío: las acciones de la pantalla (subir, nueva carpeta, vistas) y las de navegar.
  function deVacio() {
    const raiz = document.querySelector('main'), negocio = raiz && raiz.querySelector('#ng-lista, #ar-lista, #ar-persona');
    const propias = [...(raiz ? deFondo(raiz) : []), ...(negocio && negocio._menu ? negocio._menu() : [])];
    const ir = (h) => () => { location.hash = h; };
    return [...propias, '-', ['Atrás', () => history.back()], ['Adelante', () => history.forward()], ['Actualizar', () => location.reload()],
      '-', ['Ir a Inicio', ir('#inicio')], ['Ir a Archivos', ir('#archivos')], '-', ['Copiar enlace de esta pantalla', () => copia(location.href, 'Enlace copiado')]];
  }
  function abre(x, y, opciones) {
    cierra();
    const lista = opciones.filter(Boolean).filter((o, i, t) => o !== '-' || (i > 0 && i < t.length - 1 && t[i - 1] !== '-'));
    if (lista[0] === '-') lista.shift();
    if (!lista.length) return false;
    menu = document.createElement('div'); menu.className = 'menu-ctx'; menu.setAttribute('role', 'menu');
    lista.forEach((o) => {
      if (o === '-') { menu.appendChild(document.createElement('hr')); return; }
      const b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'menuitem'); b.textContent = o[0];
      b.addEventListener('click', () => { cierra(); o[1](); });
      menu.appendChild(b);
    });
    document.body.appendChild(menu);
    menu.style.left = Math.max(4, Math.min(x, window.innerWidth - menu.offsetWidth - 4)) + 'px';
    menu.style.top = Math.max(4, Math.min(y, window.innerHeight - menu.offsetHeight - 4)) + 'px';
    menu.querySelector('button').focus({ preventScroll: true });
    return true;
  }
  document.addEventListener('contextmenu', (e) => {
    if (menu && menu.contains(e.target)) { e.preventDefault(); return; }
    cierra();
    const t = e.target;
    if (e.shiftKey || !t.closest || t.closest('input, textarea, select, dialog, [contenteditable]')) return;
    const archivo = t.closest('.av-archivo'), carpeta = t.closest('a.av-carpeta, button.av-carpeta');
    const fila = !archivo && !carpeta && t.closest('tr[data-ir]');   // fila de una tabla con opciones propias (Casos)
    const sel = window.getSelection();
    if (!archivo && !carpeta && (t.closest('a[href]') || (sel && !sel.isCollapsed && sel.containsNode(t, true)))) return;
    if (document.getElementById('acceso')?.hidden === false) return;   // pantalla de entrar: menú normal
    const el = archivo || carpeta, extra = el && el._menu ? ['-', ...el._menu()] : [];   // _menu: acciones propias de la pantalla
    const opciones = archivo ? [...deArchivo(archivo), ...extra] : carpeta ? [...deCarpeta(carpeta), ...extra] : fila && fila._menu ? [...fila._menu(), '-', ...deVacio()] : deVacio();
    if (opciones && abre(e.clientX, e.clientY, opciones)) e.preventDefault();
  });
  document.addEventListener('pointerdown', (e) => { if (menu && !menu.contains(e.target)) cierra(); }, true);
  // Selección (un clic o clic derecho) y atajos como en Windows: Ctrl+C, Ctrl+X y Ctrl+V.
  let elegido = null;
  const elige = (el) => {
    if (elegido) elegido.classList.remove('av-sel');
    elegido = el; if (el) el.classList.add('av-sel');
  };
  ['click', 'contextmenu'].forEach((n) => document.addEventListener(n, (e) => {
    if (!e.target.closest || e.target.closest('.menu-ctx, dialog')) return;
    elige(e.target.closest('.av-archivo, a.av-carpeta, button.av-carpeta'));
  }, true));
  document.addEventListener('keydown', (e) => {
    const k = String(e.key || '').toLowerCase();
    if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey || !['c', 'x', 'v'].includes(k)) return;
    if (e.target.closest && e.target.closest('input, textarea, select, dialog, [contenteditable]')) return;
    if (String(window.getSelection() || '')) return;   // hay texto seleccionado: copia normal
    let opciones = [];
    if (k === 'v') {
      const zona = document.querySelector('main #ng-lista, main #ar-lista, main #ar-persona');
      opciones = zona && zona._menu ? zona._menu() : [];
    } else if (elegido && elegido.isConnected) {
      // El menú de la fila se arma al pedirlo.
      const caja = elegido.closest('#av-visor');
      if (caja && caja._prepara) caja._prepara(elegido);
      opciones = elegido._menu ? elegido._menu() : [];
    }
    const texto = { c: 'Copiar', x: 'Cortar', v: 'Pegar' }[k];
    const o = opciones.find((x) => x && x !== '-' && (x[0] === texto || (k === 'v' && x[0].startsWith('Pegar'))));
    if (o) { e.preventDefault(); o[1](); }
  });
  document.addEventListener('keydown', (e) => {
    if (!menu) return;
    if (e.key === 'Escape' || e.key === 'Tab') { cierra(); return; }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const b = [...menu.querySelectorAll('button')], i = b.indexOf(document.activeElement);
    b[(i + (e.key === 'ArrowDown' ? 1 : b.length - 1)) % b.length].focus();
  });
  ['hashchange', 'resize', 'blur'].forEach((n) => window.addEventListener(n, cierra));
  window.addEventListener('scroll', cierra, true);
})();
