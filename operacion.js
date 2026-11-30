// Fase 1 de «traer Operación a la app»: Links y Trámites.
// No copia la lógica de Operación: llama a sus mismas funciones (opCrear, opEnlaces, opTramites…) con un permiso firmado
// (Datos.operacion). Así los permisos por rol, los mensajes, las carpetas de Drive y la hoja son exactamente los de Operación.

MENU.splice(MENU.findIndex((m) => m[0] === 'casos') + 1, 0, ['links', 'Links', 'enviar'], ['tramites', 'Trámites', 'lista']);
const uiOp = { linkTexto: '', linkEstado: 'Activos', tramQ: '', tramPais: '', tramEstatus: '', tramPagina: 1, tramitesLink: null };
const ESTATUS_OP = ['Nuevo', 'Falta información', 'En revisión', 'Listo para capturar', 'En captura', 'Pago y cita', 'Cita agendada', 'Envío de documentos', 'En espera del gobierno', 'Aprobado', 'Por entregar', 'Terminado', 'Negada', 'Cancelada'];

async function copiarTexto(texto, aviso = 'Copiado') {
  try { await navigator.clipboard.writeText(texto); toast(aviso); } catch { toast('No se pudo copiar; selecciónalo a mano.', 'error'); }
}
function errorOp(e) { toast(e.message || String(e), 'error'); }
/** Diálogo con un campo (texto o lista). Devuelve el valor o null. */
function pedirValor({ titulo, texto = '', etiqueta, valor = '', opciones = null, boton = 'Guardar' }) {
  return abrirDialogo(`
    <form id="dlg-f"><div class="dialogo-cab"><h2>${h(titulo)}</h2>${texto ? `<p>${h(texto)}</p>` : ''}</div>
    <div class="dialogo-cuerpo" style="padding:0 1.2rem"><label class="campo"><span>${h(etiqueta)}</span>${opciones
      ? `<select name="v" required><option value="">Elige…</option>${opciones.map((o) => `<option value="${h(o.v)}">${h(o.t)}</option>`).join('')}</select>`
      : `<input name="v" required value="${h(valor)}">`}</label></div>
    <div class="dialogo-pie"><button type="button" class="boton fantasma" data-cerrar>Cancelar</button><button class="boton primario">${h(boton)}</button></div></form>`,
  (d, cerrar) => { const f = $('#dlg-f', d); f.v.focus(); f.addEventListener('submit', (e) => { e.preventDefault(); cerrar(f.v.value.trim()); }); });
}
/** Confirmación con lista de lo que va a pasar (texto con saltos de línea). */
function confirmarLista({ titulo, lineas = [], nota = '', boton = 'Aceptar', peligro = false }) {
  return abrirDialogo(`
    <div class="dialogo-cab"><h2>${h(titulo)}</h2></div>
    <div class="dialogo-cuerpo" style="padding:0 1.2rem">${lineas.length ? `<ul class="chico" style="margin:0 0 .6rem;padding-left:1.1rem">${lineas.map((l) => `<li>${h(l)}</li>`).join('')}</ul>` : ''}${nota ? `<p class="chico" style="white-space:pre-wrap;margin:0">${h(nota)}</p>` : ''}</div>
    <div class="dialogo-pie"><button class="boton fantasma" data-cerrar>Cancelar</button><button class="boton ${peligro ? 'peligro lleno' : 'primario'}" id="dlg-ok">${h(boton)}</button></div>`,
  (d, cerrar) => { const b = $('#dlg-ok', d); b.focus(); b.addEventListener('click', () => cerrar(true)); }).then(Boolean);
}
/** Patrón de Operación: primero pregunta (vista previa con «texto»), luego hace. */
async function conVistaPrevia(fn, args, titulo, boton, peligro) {
  const pre = await Datos.operacion(fn, ...args, false);
  if (pre && pre.preview) {
    if (!(await confirmarLista({ titulo, nota: pre.texto || '', boton, peligro }))) return null;
    return Datos.operacion(fn, ...args, true);
  }
  return pre;
}
function mostrarMensajes(titulo, msgs) {
  return abrirDialogo(`
    <div class="dialogo-cab"><h2>${h(titulo)}</h2></div>
    <div class="dialogo-cuerpo pila" style="padding:0 1.2rem;gap:.5rem">${msgs.map((p, i) => `<div class="tarjeta" style="padding:.7rem .9rem"><b>${h(p.nombre || '')}</b><p class="chico" style="white-space:pre-wrap;margin:.3rem 0">${h(p.msg || p.link || '')}</p>
      <button class="boton chico" data-m="${i}">${ic('copiar')} Copiar</button></div>`).join('')}</div>
    <div class="dialogo-pie"><button class="boton primario" data-cerrar>Listo</button></div>`,
  (d) => $$('[data-m]', d).forEach((b) => b.addEventListener('click', () => copiarTexto(msgs[b.dataset.m].msg || msgs[b.dataset.m].link, 'Copiado'))));
}
const pildoraEstadoLink = (e) => `<span class="pildora ${e === 'Activo' ? 'mio' : e === 'Cancelado' || e === 'Vencido' ? 'rojo' : ''}">${h(e)}</span>`;

// ---------- Links ----------
async function vistaLinks(_, ajustes) {
  titulo(['Links']);
  main().innerHTML = `
    <div class="pagina-cab"><div><h1>Links</h1><p>Los mismos links de Operación: se crean con su carpeta en Drive y su fila en Trámites.</p></div></div>
    <div class="columnas" style="margin-bottom:1.2rem">
      <section class="tarjeta">
        <div class="tarjeta-cab"><h2>Crear links</h2></div>
        <form class="tarjeta-cuerpo pila" id="f-crear" style="gap:.7rem">
          <label class="campo"><span>Trámite</span><select name="tramite" required><option value="">Cargando…</option></select></label>
          <label class="campo"><span>Nombres (uno por renglón, como en el pasaporte)</span><textarea name="nombres" rows="4" required placeholder="Ana López Pérez&#10;Luis López Pérez"></textarea></label>
          <div class="acciones"><button class="boton primario" id="crear">${ic('mas')} Crear</button></div>
          <div id="creados"></div>
        </form>
      </section>
      <section class="tarjeta">
        <div class="tarjeta-cab"><h2>Links creados</h2><span class="sub">Los últimos 150</span></div>
        <div class="tarjeta-cuerpo pila" style="gap:.6rem">
          <div class="herramientas" style="margin:0">
            <div class="campo-busqueda">${ic('buscar')}<input id="l-buscar" type="search" placeholder="Nombre o país" value="${h(uiOp.linkTexto)}"></div>
            <div class="segmentos" id="l-estado">${['Activos', 'Todos'].map((e) => `<button data-e="${e}">${e}</button>`).join('')}</div>
          </div>
          <div id="lista-links"><div class="vacio">Cargando links de Operación…</div></div>
        </div>
      </section>
    </div>`;

  // Trámites que se pueden crear (los mismos de Operación)
  Datos.operacion('opLogin').then((r) => {
    tramitesCrear = r.tramites || [];
    $('#f-crear select').innerHTML = '<option value="">Elige…</option>' + tramitesCrear.map((t) => `<option>${h(t)}</option>`).join('');
  }).catch(errorOp);

  let links = [];
  const admin = esAdmin(ajustes.rol);
  const marcados = new Set();
  let tramitesCrear = [];
  /** Acciones de un link (las mismas de Operación; el servidor de Operación vuelve a revisar el rol). */
  const masAcciones = async (l) => {
    const acc = [['nombre', 'Corregir el nombre']];
    if (admin && l.estado !== 'Usado') acc.push(['tramite', 'Cambiar de trámite']);
    if (l.avance && (l.avance.destinos || []).length) acc.push(['avance', `Pasar el avance de ${l.avance.nombre} a su link`]);
    if (admin) (l.dup || []).filter((o) => !o.usado).forEach((o) => acc.push(['unifica:' + o.t, `Quedarme con este link y quitar el …${o.ult}`]));
    if (admin) acc.push(['borrar', 'Borrar a la persona (link, respuestas, carpeta y Trámites)']);
    const que = await pedirValor({ titulo: l.nombre || 'Link', texto: `${l.pais} · termina en …${l.token.slice(-4)}`, etiqueta: '¿Qué quieres hacer?', opciones: acc.map(([v, t]) => ({ v, t })), boton: 'Seguir' });
    if (!que) return;
    try {
      let r = null;
      if (que === 'nombre') {
        const nuevo = await pedirValor({ titulo: 'Corregir el nombre', texto: 'Como aparece en el pasaporte.', etiqueta: 'Nombre completo', valor: l.nombre });
        if (!nuevo) return;
        r = await Datos.operacion('opCambiaNombre', l.token, nuevo);
      } else if (que === 'tramite') {
        const t = await pedirValor({ titulo: 'Cambiar de trámite', texto: 'Se crea un link nuevo del trámite correcto y se borra el equivocado.', etiqueta: 'Trámite correcto', opciones: tramitesCrear.map((x) => ({ v: x, t: x })), boton: 'Revisar' });
        if (!t) return;
        r = await conVistaPrevia('opCambiaTramite', [l.token, t], '¿Cambiar de trámite?', 'Cambiar', false);
        if (r && r.personas) mostrarMensajes('Link nuevo', r.personas);
      } else if (que === 'avance') {
        const d = l.avance.destinos;
        const destino = d.length === 1 ? d[0].t : await pedirValor({ titulo: 'Pasar el avance', etiqueta: 'A qué link', opciones: d.map((x) => ({ v: x.t, t: `${x.nombre} · …${x.ult}` })), boton: 'Revisar' });
        if (!destino) return;
        r = await conVistaPrevia('opAvanceMueve', [l.token, destino], '¿Pasar el avance?', 'Pasar', false);
      } else if (que.startsWith('unifica:')) {
        r = await conVistaPrevia('opUnificaLinks', [l.token, que.slice(8)], '¿Unificar los links?', 'Unificar', true);
      } else if (que === 'borrar') {
        const p = await Datos.operacion('opBorraPersona', l.token, false);
        const lineas = ['su link, sus respuestas del formulario y su borrador',
          p.carpeta ? `su carpeta de Drive con ${p.archivos} archivo(s) (va a la papelera de Drive; se recupera durante 30 días)` : '(no tiene carpeta de Drive)'];
        if (p.filaTramites) lineas.push('su fila en Trámites' + (p.tramitesConDatos ? ', CON sus pagos y notas' : ''));
        if (p.avance) lineas.push(`un formulario A MEDIAS${p.avance.nombre ? ` (con datos de «${p.avance.nombre}»)` : ''}: se pierde lo que ya escribieron`);
        if (p.casoPanel) lineas.push(`su caso del panel de China integral (${p.pedido}), con su historial y sus eventos del calendario`);
        if (p.casosTableros && p.casosTableros.length) lineas.push(`sus casos de tableros: ${p.casosTableros.join(', ')}, con su historial`);
        const nota = (p.panelCompartido ? `El caso del panel ${p.pedido} se queda porque otras personas del mismo pedido siguen en el sistema.\n` : '')
          + (p.esPrueba ? '' : '⚠ NO parece una prueba: el nombre no empieza con «Prueba». Verifica que sea la persona correcta.\n') + 'Lo de las hojas NO se puede deshacer; solo la carpeta de Drive se recupera.';
        if (!(await confirmarLista({ titulo: `Borrar definitivamente a ${p.nombre} (${p.pais}${p.pedido ? ', ' + p.pedido : ''})`, lineas, nota, boton: 'Borrar', peligro: true }))) return;
        r = await Datos.operacion('opBorraPersona', l.token, true);
        r.msg = `Borrado: ${r.nombre}${r.drive ? ' · carpeta a la papelera' : ''}${r.tramites ? ' · Trámites' : ''}${r.casos ? ` · ${r.casos} caso(s) de tableros` : ''}` + (r.fallos && r.fallos.length ? `. No se pudo: ${r.fallos.join('; ')}` : '');
      }
      if (!r) return;
      if (r.ok === false) throw new Error(r.error || 'No se pudo.');
      toast(r.msg || 'Listo'); await cargar();
    } catch (e) { errorOp(e); }
  };
  const pinta = () => {
    $$('#l-estado button').forEach((b) => b.classList.toggle('activo', b.dataset.e === uiOp.linkEstado));
    const q = normal(uiOp.linkTexto);
    const lista = links.filter((l) => uiOp.linkEstado === 'Todos' || l.estado === 'Activo').filter((l) => !q || normal(`${l.nombre} ${l.pais} ${l.grupo}`).includes(q));
    $('#lista-links').innerHTML = (admin ? `<div class="acciones" style="margin-bottom:.5rem"><button class="boton chico" id="juntar" disabled>${ic('personas')} Juntar en un grupo <small id="n-marcados"></small></button><span class="tenue chico">Marca 2 o más personas del mismo trámite.</span></div>` : '') +
      (lista.length ? `<div class="tabla-envoltura"><table class="tabla-movil"><thead><tr><th>Persona</th><th>Estado</th><th></th></tr></thead><tbody>
      ${lista.map((l, i) => `<tr>
        <td>${admin && l.estado === 'Activo' ? `<input type="checkbox" class="marca-link" data-t="${h(l.token)}" ${marcados.has(l.token) ? 'checked' : ''} style="width:auto;margin-right:.4rem">` : ''}<b>${h(l.nombre || 'sin nombre')}</b><br><small class="tenue">${h(l.pais)}${l.tipo && l.tipo !== 'Nuevo' ? ' · ' + h(l.tipo) : ''}${l.grupo ? ' · grupo ' + h(l.grupo) : ''}${l.vence ? ' · vence ' + h(l.vence) : ''}</small>
          ${l.dup && l.dup.length ? `<br><small class="pildora ambar">Tiene otro link del mismo trámite (…${h(l.dup.map((o) => o.ult).join(', …'))})</small>` : ''}${l.avance ? `<br><small class="pildora ambar">Avance de ${h(l.avance.nombre)}</small>` : ''}${l.aut ? `<br><small class="tenue">${h(l.aut)}</small>` : ''}</td>
        <td>${pildoraEstadoLink(l.estado)}</td>
        <td><div class="acciones" style="justify-content:flex-end;flex-wrap:wrap">
          <button class="boton chico" data-copiar="${i}" title="Copiar link">${ic('copiar')}</button>
          ${l.gl ? `<button class="boton chico" data-grupo="${i}" title="Copiar link del grupo">${ic('personas')}</button>` : ''}
          ${l.estado === 'Activo' ? `<button class="boton chico" data-acc="cancelar" data-i="${i}">Cancelar</button>` : ''}
          ${l.estado === 'Cancelado' ? `<button class="boton chico" data-acc="reactivar" data-i="${i}">Reactivar</button>` : ''}
          ${l.borrable ? `<button class="boton chico peligro" data-acc="eliminar" data-i="${i}" title="Eliminar link">${ic('basura')}</button>` : ''}
          <button class="boton chico fantasma" data-mas="${i}" title="Más acciones">Más</button>
        </div></td></tr>`).join('')}</tbody></table></div>` : `<div class="vacio">${ic('check')}<div>${links.length ? 'Nada con este filtro.' : 'No hay links.'}</div></div>`);
    const nMarcados = () => { const n = marcados.size; if ($('#juntar')) { $('#juntar').disabled = n < 2; $('#n-marcados').textContent = n ? `(${n})` : ''; } };
    $$('#lista-links .marca-link').forEach((c) => c.addEventListener('change', () => { c.checked ? marcados.add(c.dataset.t) : marcados.delete(c.dataset.t); nMarcados(); }));
    nMarcados();
    $('#juntar')?.addEventListener('click', async (e) => {
      const elegidos = links.filter((l) => marcados.has(l.token));
      if (!(await confirmarLista({ titulo: `¿Juntar a ${elegidos.length} personas en un grupo?`, lineas: elegidos.map((l) => `${l.nombre} · ${l.pais}`), nota: 'Quedan con un link de grupo para ver la lista y llenar cada quien su formulario.', boton: 'Juntar' }))) return;
      e.target.disabled = true;
      try {
        const r = await Datos.operacion('opJuntaGrupo', [...marcados]);
        if (!r || r.ok === false) throw new Error((r && r.error) || 'No se pudo juntar.');
        marcados.clear(); await cargar();
        mostrarMensajes(`Grupo ${r.codigo} (${r.total} personas)`, [{ nombre: 'Mensaje del grupo', msg: r.msg || r.link }]);
      } catch (err) { errorOp(err); e.target.disabled = false; }
    });
    $$('#lista-links [data-mas]').forEach((b) => b.addEventListener('click', () => masAcciones(lista[b.dataset.mas])));
    $$('#lista-links [data-copiar]').forEach((b) => b.addEventListener('click', () => copiarTexto(lista[b.dataset.copiar].link, 'Link copiado')));
    $$('#lista-links [data-grupo]').forEach((b) => b.addEventListener('click', () => copiarTexto(lista[b.dataset.grupo].gl, 'Link del grupo copiado')));
    $$('#lista-links [data-acc]').forEach((b) => b.addEventListener('click', async () => {
      const l = lista[b.dataset.i]; const acc = b.dataset.acc;
      const textos = { cancelar: ['¿Cancelar este link?', 'La persona ya no podrá entrar con él. Se puede reactivar.'], reactivar: ['¿Reactivar este link?', ''], eliminar: ['¿Eliminar este link?', 'No tiene carpeta ni fila en Trámites. No se puede deshacer.'] }[acc];
      if (!(await confirmar({ titulo: textos[0], texto: `${l.nombre} · ${l.pais}. ${textos[1]}`, boton: acc[0].toUpperCase() + acc.slice(1), peligro: acc !== 'reactivar' }))) return;
      b.disabled = true;
      try { const r = await Datos.operacion('opEnlaceAccion', l.token, acc); toast(r.msg || 'Listo'); await cargar(); } catch (e) { errorOp(e); b.disabled = false; }
    }));
  };
  const cargar = async () => { try { links = await Datos.operacion('opEnlaces'); pinta(); } catch (e) { $('#lista-links').innerHTML = `<div class="vacio">${h(e.message)}</div>`; } };
  $('#l-buscar').addEventListener('input', (e) => { uiOp.linkTexto = e.target.value; pinta(); });
  $$('#l-estado button').forEach((b) => b.addEventListener('click', () => { uiOp.linkEstado = b.dataset.e; pinta(); }));
  cargar();

  // Crear (con el mismo aviso de repetidos que Operación; el id evita crear dos veces si se reintenta)
  let idOp = crypto.randomUUID();
  $('#f-crear').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target; const boton = $('#crear');
    if (!f.tramite.value) return toast('Elige el trámite', 'error');
    boton.disabled = true;
    try {
      let r = await Datos.operacion('opCrear', f.tramite.value, f.nombres.value, idOp, false);
      if (r && r.repetido) {
        if (!(await confirmar({ titulo: '¿Crear de todos modos?', texto: r.error, boton: 'Crear otro' }))) return;
        r = await Datos.operacion('opCrear', f.tramite.value, f.nombres.value, idOp, true);
      }
      if (!r || !r.ok) throw new Error((r && r.error) || 'No se pudo crear.');
      idOp = crypto.randomUUID(); f.nombres.value = '';
      const msgs = [...(r.grupo ? [{ nombre: `Grupo ${r.codigo} (${r.personas.length} personas)`, link: r.grupo.link, msg: r.grupo.msg }] : []), ...r.personas];
      $('#creados').innerHTML = `<div class="pila" style="gap:.5rem">${msgs.map((p, i) => `<div class="tarjeta" style="padding:.7rem .9rem">
          <b>${h(p.nombre)}</b><p class="chico" style="white-space:pre-wrap;margin:.3rem 0">${h(p.msg)}</p>
          <div class="acciones"><button type="button" class="boton chico" data-m="${i}">${ic('copiar')} Copiar mensaje</button><button type="button" class="boton chico fantasma" data-l="${i}">Copiar link</button></div></div>`).join('')}
        ${r.sinCarpeta && r.sinCarpeta.length ? `<p class="pildora ambar">Sin carpeta de Drive: ${h(r.sinCarpeta.join(', '))}</p>` : ''}</div>`;
      $$('#creados [data-m]').forEach((b) => b.addEventListener('click', () => copiarTexto(msgs[b.dataset.m].msg, 'Mensaje copiado')));
      $$('#creados [data-l]').forEach((b) => b.addEventListener('click', () => copiarTexto(msgs[b.dataset.l].link, 'Link copiado')));
      toast(`${r.personas.length} link(s) creado(s)`);
      cargar();
    } catch (err) { errorOp(err); } finally { boton.disabled = false; }
  });
}

// ---------- Trámites (pestaña «Trámites» de Operación) ----------
async function vistaTramites(_, ajustes) {
  titulo(['Trámites']);
  const casos = await Datos.listar('casos');
  const casoDe = (idOp) => casos.find((k) => k.operacionId === idOp);
  main().innerHTML = `
    <div class="pagina-cab"><div><h1>Trámites</h1><p>Cada persona con su estatus, notas y carpeta, como en la pestaña «Trámites» de Operación.</p></div>
      ${esAdmin(ajustes.rol) ? `<div class="acciones"><button class="boton" id="ver-borrados">${ic('renovar')} Borrados</button></div>` : ''}</div>
    <div class="herramientas">
      <div class="campo-busqueda">${ic('buscar')}<input id="t-buscar" type="search" placeholder="Nombre" value="${h(uiOp.tramQ)}"></div>
      <select id="t-pais" style="width:auto"><option value="">Todos los países</option></select>
      <select id="t-estatus" style="width:auto"><option value="">Todos los estatus</option></select>
    </div>
    <section class="tarjeta" id="tabla-tram"><div class="vacio">Cargando Trámites de Operación…</div></section>`;
  let r = null;
  const cargar = async () => {
    try { r = await Datos.operacion('opTramites', { q: uiOp.tramQ, pais: uiOp.tramPais, estatus: uiOp.tramEstatus, pagina: uiOp.tramPagina }); } catch (e) { $('#tabla-tram').innerHTML = `<div class="vacio">${h(e.message)}</div>`; return; }
    const opciones = (lista, sel, todos) => `<option value="">${todos}</option>` + lista.map((x) => `<option value="${h(x.v)}" ${x.v === sel ? 'selected' : ''}>${h(x.v)} (${x.n})</option>`).join('');
    $('#t-pais').innerHTML = opciones(r.paises || [], uiOp.tramPais, 'Todos los países');
    $('#t-estatus').innerHTML = opciones(r.estatus || [], uiOp.tramEstatus, 'Todos los estatus');
    pinta();
  };
  const pinta = () => {
    const filas = r.filas || [];
    $('#tabla-tram').innerHTML = filas.length ? `<div class="tabla-envoltura"><table class="tabla-movil"><thead><tr><th>Persona</th><th>Estatus</th><th>Notas</th><th>Caso</th></tr></thead><tbody>
      ${filas.map((t, i) => { const k = t.caso && casoDe(t.caso.id); return `<tr>
        <td><b>${h(t.nombre)}</b><br><small class="tenue">${h(t.pais)}${t.grupo ? ' · grupo ' + h(t.grupo) : ''}</small>
          <div class="acciones" style="margin-top:.3rem;flex-wrap:wrap">${r.admin ? `<button class="boton chico peligro" data-borra="${i}" title="Borrar de Trámites">${ic('basura')}</button>` : ''}${t.carpeta ? `<a class="boton chico fantasma" href="${h(urlSegura(t.carpeta))}" target="_blank" rel="noopener">Carpeta</a>` : ''}${r.admin && t.carpeta ? `<button class="boton chico fantasma" data-revc="${i}" title="Quita las carpetas que ya no existen">Revisar carpetas</button>` : ''}${t.gl ? `<button class="boton chico fantasma" data-gl="${i}">Link del grupo</button>` : ''}</div>
          ${r.admin && (t.pago || t.monto) ? `<small class="tenue">Pago: ${h(t.pago || '')} ${t.monto ? '$' + h(t.monto) : ''}</small>` : ''}${t.aut ? `<br><small class="tenue">${h(t.aut)}</small>` : ''}</td>
        <td><select data-est="${i}" style="width:auto">${ESTATUS_OP.concat(ESTATUS_OP.includes(t.estatus) ? [] : [t.estatus]).map((e) => `<option ${e === t.estatus ? 'selected' : ''}>${h(e)}</option>`).join('')}</select></td>
        <td><textarea data-notas="${i}" rows="2" style="min-width:14rem">${h(t.notas || '')}</textarea></td>
        <td>${k ? `<a href="#caso/${h(k.id)}">${h(k.id)}</a><br><small class="tenue">${h(k.estado === 'Abierto' ? pasoDe(k).que : k.estado)}</small>` : t.caso ? `<small class="tenue">${h(t.caso.id)} (Operación)</small>` : ''}</td></tr>`; }).join('')}
      </tbody></table></div>
      ${r.paginas > 1 ? `<div class="acciones" style="padding:.8rem;justify-content:center"><button class="boton chico" id="t-ant" ${r.pagina <= 1 ? 'disabled' : ''}>Anterior</button><span class="tenue chico">Página ${r.pagina} de ${r.paginas} · ${r.total} personas</span><button class="boton chico" id="t-sig" ${r.pagina >= r.paginas ? 'disabled' : ''}>Siguiente</button></div>` : ''}`
      : `<div class="vacio">${ic('check')}<div>Nadie con este filtro.</div></div>`;
    const guardar = async (t, campo, valor, el) => {
      const antes = t[campo] || '';
      if (valor === antes) return;
      el.disabled = true;
      try {
        const res = await Datos.operacion('opTramitesGuardaLote', [{ id: 'app' + Date.now(), campo, valor, persona: { fila: t.fila, nombre: t.nombre, pais: t.pais, cid: t.cid, antes } }]);
        const x = (res.resultados || [])[0] || {};
        if (x.error) throw new Error(x.error);
        t[campo] = valor; toast('Guardado');
      } catch (e) { errorOp(e); el.value = antes; } finally { el.disabled = false; }
    };
    $$('#tabla-tram [data-est]').forEach((s) => s.addEventListener('change', () => guardar(r.filas[s.dataset.est], 'estatus', s.value, s)));
    $$('#tabla-tram [data-notas]').forEach((a) => a.addEventListener('blur', () => guardar(r.filas[a.dataset.notas], 'notas', a.value.trim(), a)));
    $$('#tabla-tram [data-borra]').forEach((b) => b.addEventListener('click', async () => {
      const t = r.filas[b.dataset.borra];
      if (!(await confirmarLista({ titulo: `¿Borrar a ${t.nombre} de Trámites?`, lineas: [`${t.pais}${t.estatus ? ' · ' + t.estatus : ''}`], nota: 'Se borra su fila de Trámites (queda en «Borrados» para recuperarla) y su carpeta de Drive va a la papelera si está vacía y no la usa nadie más.', boton: 'Borrar', peligro: true }))) return;
      b.disabled = true;
      try { const z = await Datos.operacion('opTramitesBorra', { idOp: 'b' + Date.now() + Math.random().toString(36).slice(2, 8), fila: t.fila, nombre: t.nombre, pais: t.pais }); toast('Persona borrada de Trámites' + (z && z.carpetas ? ' · su carpeta fue a la papelera' : '')); cargar(); }
      catch (e) { errorOp(e); b.disabled = false; }
    }));
    $$('#tabla-tram [data-revc]').forEach((b) => b.addEventListener('click', () => revisarCarpetasPersona(r.filas[b.dataset.revc], cargar)));
    $$('#tabla-tram [data-gl]').forEach((b) => b.addEventListener('click', () => copiarTexto(r.filas[b.dataset.gl].gl, 'Link del grupo copiado')));
    $('#t-ant')?.addEventListener('click', () => { uiOp.tramPagina--; cargar(); });
    $('#t-sig')?.addEventListener('click', () => { uiOp.tramPagina++; cargar(); });
  };
  let espera;
  $('#ver-borrados')?.addEventListener('click', async () => {
    let lista;
    try { lista = (await Datos.operacion('opBorrados')).lista || []; } catch (e) { return errorOp(e); }
    abrirDialogo(`
      <div class="dialogo-cab"><h2>Borrados de Trámites</h2><p>Se puede recuperar la fila (y su carpeta, si sigue en la papelera).</p></div>
      <div class="dialogo-cuerpo" style="padding:0 1.2rem;max-height:60vh;overflow:auto">${lista.length ? lista.map((x, i) => `<div style="display:flex;gap:.6rem;align-items:center;justify-content:space-between;padding:.45rem 0;border-bottom:1px solid var(--linea)">
        <div><b>${h(x.nombre)}</b><br><small class="tenue">${h(x.pais)}${x.estatus ? ' · ' + h(x.estatus) : ''} · borró ${h(x.quien)} el ${h(String(x.cuando).slice(0, 16))}</small></div>
        ${x.recuperado ? `<small class="tenue">Recuperado</small>` : `<button class="boton chico" data-rec="${i}">Recuperar</button>`}</div>`).join('') : '<p class="tenue">No hay borrados.</p>'}</div>
      <div class="dialogo-pie"><button class="boton primario" data-cerrar>Cerrar</button></div>`,
    (d, cerrar) => $$('[data-rec]', d).forEach((b) => b.addEventListener('click', async () => {
      const x = lista[b.dataset.rec]; b.disabled = true;
      try { await Datos.operacion('opRecupera', x.reg, x.nombre); toast(`${x.nombre} recuperado en Trámites`); cerrar(true); cargar(); } catch (e) { errorOp(e); b.disabled = false; }
    })));
  });
  $('#t-buscar').addEventListener('input', (e) => { uiOp.tramQ = e.target.value; uiOp.tramPagina = 1; clearTimeout(espera); espera = setTimeout(cargar, 400); });
  $('#t-pais').addEventListener('change', (e) => { uiOp.tramPais = e.target.value; uiOp.tramPagina = 1; cargar(); });
  $('#t-estatus').addEventListener('change', (e) => { uiOp.tramEstatus = e.target.value; uiOp.tramPagina = 1; cargar(); });
  cargar();
}

// ---------- Fase 2: seguimiento y carpetas ----------
// Recordatorios («Seguimiento»), Atrasados y Por revisar los ve todo el equipo; Carpetas y Ausencias solo Roxana e Iván
// (el servidor vuelve a revisarlo: carpAdmin_ y opSoloAdmin_ de Operación).
MENU.splice(MENU.findIndex((m) => m[0] === 'tramites') + 1, 0, ['seguimiento', 'Seguimiento', 'reloj']);
Object.assign(uiOp, { seg: 'recordatorios', segQ: '', atrF: 'todos', carVer: 'pendientes', carQ: '', carPagina: 1 });
const VISTAS_SEG = [['recordatorios', 'Recordatorios'], ['atrasados', 'Atrasados'], ['revisar', 'Por revisar'], ['carpetas', 'Carpetas', true], ['ausencias', 'Ausencias', true]];

async function vistaSeguimiento(sub, ajustes) {
  const admin = esAdmin(ajustes.rol);
  const vistas = VISTAS_SEG.filter((v) => !v[2] || admin);
  if (sub && vistas.some((v) => v[0] === sub)) uiOp.seg = sub;
  if (!vistas.some((v) => v[0] === uiOp.seg)) uiOp.seg = 'recordatorios';
  titulo(['Seguimiento']);
  main().innerHTML = `
    <div class="pagina-cab"><div><h1>Seguimiento</h1><p>A quién recordarle algo, qué va atrasado y qué falta revisar, como en Operación.</p></div></div>
    <div class="herramientas"><div class="segmentos" id="seg-vistas">${vistas.map(([k, t]) => `<button data-v="${k}" class="${k === uiOp.seg ? 'activo' : ''}">${h(t)}</button>`).join('')}</div></div>
    <div id="seg-cuerpo"><section class="tarjeta"><div class="vacio">Cargando…</div></section></div>`;
  $$('#seg-vistas [data-v]').forEach((b) => b.addEventListener('click', () => { location.hash = '#seguimiento/' + b.dataset.v; }));
  const cuerpo = $('#seg-cuerpo');
  const fallo = (e) => { cuerpo.innerHTML = `<section class="tarjeta"><div class="vacio">${h(e.message || String(e))}</div></section>`; };
  try { await ({ recordatorios: segRecordatorios, atrasados: segAtrasados, revisar: segPorRevisar, carpetas: segCarpetas, ausencias: segAusencias })[uiOp.seg](cuerpo, ajustes); }
  catch (e) { fallo(e); }
}

/** Buscador simple sobre una lista ya cargada (por nombre y país). */
function filtraSeg(lista, q) { const n = normal(q || ''); return n ? lista.filter((x) => normal(`${x.nombre || x.cliente || ''} ${x.pais || ''}`).includes(n)) : lista; }

async function segRecordatorios(cuerpo) {
  const r = await Datos.operacion('opSeguimiento');
  const lista = r.lista || [];
  cuerpo.innerHTML = `
    <p class="tenue chico" style="margin:0 0 .7rem">A quién le falta algo para terminar su trámite. La lista se actualiza sola cada madrugada${r.actualizado ? ` (última: ${h(r.actualizado)})` : ''}.</p>
    <div class="herramientas"><div class="campo-busqueda">${ic('buscar')}<input id="sg-q" type="search" placeholder="Nombre" value="${h(uiOp.segQ)}"></div></div>
    <div id="sg-lista" class="pila" style="gap:.6rem"></div>`;
  const pinta = () => {
    const ver = filtraSeg(lista, uiOp.segQ);
    $('#sg-lista').innerHTML = ver.length ? ver.map((x) => { const i = lista.indexOf(x); return `<section class="tarjeta" style="padding:.8rem 1rem">
      <div style="display:flex;justify-content:space-between;gap:.6rem;flex-wrap:wrap"><div><b>${h(x.nombre)}</b> <small class="tenue">${h(x.dias)} días${x.grupo ? ' · grupo ' + h(x.grupo) : ''}</small></div><span class="pildora">${h(x.situacion)}</span></div>
      ${x.msg ? `<p class="chico" style="white-space:pre-wrap;margin:.45rem 0;max-height:6.5em;overflow:auto">${h(x.msg)}</p>` : ''}
      <div class="acciones" style="flex-wrap:wrap">${x.msg ? `<button class="boton chico" data-m="${i}">${ic('copiar')} Copiar mensaje</button>` : ''}${x.link ? `<button class="boton chico fantasma" data-k="${i}">${ic('copiar')} Copiar link</button>` : ''}${x.gl ? `<button class="boton chico fantasma" data-g="${i}">Link del grupo</button>` : ''}${x.celular ? `<small class="tenue">${h(x.celular)}</small>` : ''}</div>
      ${x.aut ? `<small class="tenue">${h(x.aut)}</small>` : ''}</section>`; }).join('')
      : `<section class="tarjeta"><div class="vacio">${ic('check')}<div>${lista.length ? 'Nadie con este nombre.' : 'No hay nadie pendiente.'}</div></div></section>`;
    $$('#sg-lista [data-m]').forEach((b) => b.addEventListener('click', () => copiarTexto(lista[b.dataset.m].msg, 'Mensaje copiado')));
    $$('#sg-lista [data-k]').forEach((b) => b.addEventListener('click', () => copiarTexto(lista[b.dataset.k].link, 'Link copiado')));
    $$('#sg-lista [data-g]').forEach((b) => b.addEventListener('click', () => copiarTexto(lista[b.dataset.g].gl, 'Link del grupo copiado')));
  };
  $('#sg-q').addEventListener('input', (e) => { uiOp.segQ = e.target.value; pinta(); });
  pinta();
}

/** Igual que esMia() de Operación: lo mío, lo de quien cubro por ausencia, y lo de «Equipo» si soy Lisette o Amelia (o las cubro). */
function esMioAtrasado(c, rol, cubre) {
  const m = [rol, ...(cubre || [])];
  return m.includes(c.resp) || (c.resp === 'Equipo' && m.some((x) => x === 'Lisette' || x === 'Amelia'));
}
async function segAtrasados(cuerpo) {
  const [r, casos] = await Promise.all([Datos.operacion('opAtrasados'), Datos.listar('casos').catch(() => [])]);
  const todos = r.casos || [], mio = (c) => esMioAtrasado(c, r.rol, r.cubre);
  const casoDe = (id) => id && casos.find((k) => k.operacionId === id);
  const filtros = [['todos', 'Todos', todos.length], ['mias', 'Míos', todos.filter(mio).length], ['equipo', 'Sin dueño · Equipo', todos.filter((c) => c.resp === 'Equipo').length]];
  const pinta = () => {
    const f = uiOp.atrF, lista = todos.filter((c) => (f === 'mias' ? mio(c) : f === 'equipo' ? c.resp === 'Equipo' : true));
    cuerpo.innerHTML = `
      <p class="tenue chico" style="margin:0 0 .7rem">Casos que pasaron su fecha límite, del más viejo al más nuevo.${r.cubre && r.cubre.length ? ` En «Míos» también van los de ${h(r.cubre.map((x) => NOMBRE_ROL[x] || x).join(' y '))}, porque los cubres.` : ''}</p>
      <div class="herramientas"><div class="segmentos" id="atr-f">${filtros.map(([k, t, n]) => `<button data-f="${k}" class="${k === f ? 'activo' : ''}">${h(t)} <small>${n}</small></button>`).join('')}</div></div>
      <section class="tarjeta">${lista.length ? `<div class="tabla-envoltura"><table class="tabla-movil"><thead><tr><th>Persona</th><th>Atraso</th><th>Responsable</th><th>Caso</th></tr></thead><tbody>
        ${lista.map((c) => { const dias = c.limiteMs ? Math.floor((Date.now() - c.limiteMs) / 864e5) : 0, k = casoDe(c.id); return `<tr>
          <td><b>${h(c.cliente)}</b><br><small class="tenue">${h(c.tablero)} · paso ${h(c.num)}/${h(c.total)} · ${h(c.titulo)}</small></td>
          <td><span class="pildora rojo">${dias <= 0 ? 'Venció hoy' : `Atrasado ${dias} ${dias === 1 ? 'día' : 'días'}`}</span>${c.limite ? `<br><small class="tenue">límite ${h(c.limite)}</small>` : ''}</td>
          <td>${h(c.respTxt || '—')}</td>
          <td>${k ? `<a href="#caso/${h(k.id)}">${h(k.id)}</a>` : `<small class="tenue">${h(c.id || '')}</small>`}</td></tr>`; }).join('')}
        </tbody></table></div>` : `<div class="vacio">${ic('check')}<div>${f === 'todos' ? '¡Nada atrasado!' : 'Nada atrasado en esta lista.'}</div></div>`}</section>`;
    $$('#atr-f [data-f]').forEach((b) => b.addEventListener('click', () => { uiOp.atrF = b.dataset.f; pinta(); }));
  };
  pinta();
}

async function segPorRevisar(cuerpo) {
  const lista = await Datos.operacion('opPorRevisar') || [];
  cuerpo.innerHTML = `
    <p class="tenue chico" style="margin:0 0 .7rem">Lo que la pestaña «Por revisar» de Operación marca para revisar.</p>
    <section class="tarjeta">${lista.length ? `<div class="tabla-envoltura"><table class="tabla-movil"><thead><tr><th>Persona</th><th>Estatus</th><th>Notas</th></tr></thead><tbody>
      ${lista.map((x, i) => `<tr><td><b>${h(x.nombre)}</b><br><small class="tenue">${h(x.pais)}${x.grupo ? ' · grupo ' + h(x.grupo) : ''}</small>${x.gl ? `<div class="acciones" style="margin-top:.3rem"><button class="boton chico fantasma" data-g="${i}">Link del grupo</button></div>` : ''}${x.aut ? `<small class="tenue">${h(x.aut)}</small>` : ''}</td>
        <td><span class="pildora">${h(x.estatus)}</span></td><td class="chico">${h(x.notas)}</td></tr>`).join('')}
      </tbody></table></div>` : `<div class="vacio">${ic('check')}<div>No hay nada por revisar.</div></div>`}</section>`;
  $$('[data-g]', cuerpo).forEach((b) => b.addEventListener('click', () => copiarTexto(lista[b.dataset.g].gl, 'Link del grupo copiado')));
}

// Carpetas por vincular (pestaña de Operación del mismo nombre). Solo Roxana e Iván.
async function segCarpetas(cuerpo) {
  cuerpo.innerHTML = `
    <p class="tenue chico" style="margin:0 0 .7rem">Personas de Trámites que aún no tienen su carpeta de Drive enlazada. «Pendientes» son las que ya tienen carpeta encontrada: revisa y pulsa «Vincular todas» (o una por una). «Sin carpeta» son las que no se encontraron: búscalas en Drive. Antes de vincular todas se hace una copia de la hoja y todo queda anotado para poder deshacerlo. Para quitar de una persona las carpetas que ya no existen, usa «Revisar carpetas» en Trámites.</p>
    <div class="herramientas">
      <div class="campo-busqueda">${ic('buscar')}<input id="car-q" type="search" placeholder="Nombre" value="${h(uiOp.carQ)}"></div>
      <div class="segmentos" id="car-ver"></div>
      <button class="boton" id="car-esc">${ic('renovar')} Actualizar lista (tarda ~3 min)</button>
    </div>
    <div id="car-bulk" style="margin-bottom:.7rem"></div><p class="tenue chico" id="car-fecha" style="margin:0 0 .5rem"></p>
    <div id="car-lista" class="pila" style="gap:.6rem"><section class="tarjeta"><div class="vacio">Cargando…</div></section></div>`;
  let r = null;
  const cargar = async () => {
    try { r = await Datos.operacion('opCarpetasPendientes', { q: uiOp.carQ, ver: uiOp.carVer, pagina: uiOp.carPagina }); }
    catch (e) { $('#car-lista').innerHTML = `<section class="tarjeta"><div class="vacio">${h(e.message)}</div></section>`; return; }
    pinta();
  };
  const pinta = () => {
    $('#car-ver').innerHTML = [['pendientes', 'Pendientes', r.pend], ['sin', 'Sin carpeta', r.sin], ['descartadas', 'Descartadas', r.desc]]
      .map(([k, t, n]) => `<button data-v="${k}" class="${k === uiOp.carVer ? 'activo' : ''}">${h(t)} <small>${n || 0}</small></button>`).join('');
    $$('#car-ver [data-v]').forEach((b) => b.addEventListener('click', () => { uiOp.carVer = b.dataset.v; uiOp.carPagina = 1; cargar(); }));
    $('#car-fecha').textContent = r.escaneo ? 'Lista generada el ' + r.escaneo : '';
    $('#car-bulk').innerHTML = uiOp.carVer === 'pendientes' && r.pend > 0 ? `<button class="boton primario" id="car-todas">${ic('check')} Vincular todas (${r.pend} personas)</button>` : '';
    $('#car-todas')?.addEventListener('click', async (ev) => {
      const b = ev.currentTarget;
      if (!(await confirmarLista({ titulo: `¿Vincular ${r.pend} personas?`, nota: 'Se vinculan con las carpetas encontradas (si alguien tiene varias carpetas del mismo país, se enlazan todas; si solo tiene de otro país, el botón dirá de qué país es).\n\nAntes se hace una copia de la hoja y cada cambio queda anotado para poder deshacerlo. Puede tardar un par de minutos.', boton: 'Vincular todas' }))) return;
      b.disabled = true; b.textContent = 'Vinculando… no cierres la página';
      try { const z = await Datos.operacion('opCarpetasVinculaTodas'); toast(`Listo: ${z.personas} personas (${z.filas} filas)${z.copia ? '. Copia previa: ' + z.copia : ''}`); cargar(); }
      catch (e) { errorOp(e); b.disabled = false; b.textContent = `Vincular todas (${r.pend} personas)`; }
    });
    const el = $('#car-lista');
    if (r.sinEscaneo) { el.innerHTML = `<section class="tarjeta"><div class="vacio">Todavía no hay lista. Pulsa «Actualizar lista».</div></section>`; return; }
    if (!r.filas.length) { el.innerHTML = `<section class="tarjeta"><div class="vacio">${ic('check')}<div>${uiOp.carVer === 'pendientes' ? 'No queda nadie por revisar.' : uiOp.carVer === 'sin' ? 'No hay personas sin carpeta.' : 'No hay personas descartadas.'}</div></div></section>`; return; }
    el.innerHTML = r.filas.map((p, i) => `<section class="tarjeta" style="padding:.8rem 1rem">
      <div><b>${h(p.nombre)}</b> <span class="pildora">${h(p.pais)}</span> <small class="tenue">${h(p.motivo)}</small></div>
      ${(p.cands || []).map((x, j) => `<div style="display:flex;justify-content:space-between;gap:.6rem;flex-wrap:wrap;align-items:center;border:1px solid var(--linea);border-radius:10px;padding:.6rem .8rem;margin-top:.5rem">
        <div><b>${h(x.nombre)}</b>${x.padre ? `<br><small class="tenue">dentro de: ${h(x.padre)}</small>` : ''}<br><small class="tenue">Carpeta de ${h(x.pais)}${x.creada ? ' · creada ' + h(x.creada) : ''}${x.archivos >= 0 ? ` · ${x.archivos} archivo${x.archivos === 1 ? '' : 's'}` : ''}</small></div>
        <div class="acciones"><a class="boton chico fantasma" href="${h(urlSegura('https://drive.google.com/drive/folders/' + x.id))}" target="_blank" rel="noopener">Abrir</a><button class="boton chico primario" data-vin="${i}:${j}">Vincular esta</button></div></div>`).join('')}
      <div class="acciones" style="margin-top:.5rem"><button class="boton chico fantasma" data-desc="${i}">${uiOp.carVer === 'pendientes' ? 'Ninguna de estas' : 'Devolver a pendientes'}</button></div></section>`).join('')
      + (r.paginas > 1 ? `<div class="acciones" style="justify-content:center"><button class="boton chico" id="car-ant" ${r.pagina <= 1 ? 'disabled' : ''}>Anterior</button><span class="tenue chico">Página ${r.pagina} de ${r.paginas}</span><button class="boton chico" id="car-sig" ${r.pagina >= r.paginas ? 'disabled' : ''}>Siguiente</button></div>` : '');
    $$('#car-lista [data-vin]').forEach((b) => b.addEventListener('click', async () => {
      const [i, j] = b.dataset.vin.split(':').map(Number), p = r.filas[i], x = p.cands[j];
      if (!(await confirmarLista({ titulo: `¿Vincular a ${p.nombre}?`, lineas: [`Con la carpeta «${x.nombre}»`], boton: 'Vincular' }))) return;
      b.disabled = true;
      try { const z = await Datos.operacion('opCarpetasVincula', { nombre: p.nombre, pais: p.pais }, x.id); toast('Vinculada' + (z.filas > 1 ? ` (${z.filas} filas)` : '')); cargar(); }
      catch (e) { errorOp(e); b.disabled = false; }
    }));
    $$('#car-lista [data-desc]').forEach((b) => b.addEventListener('click', async () => {
      const p = r.filas[b.dataset.desc]; b.disabled = true;
      try { await Datos.operacion('opCarpetasDescarta', { nombre: p.nombre, pais: p.pais }, uiOp.carVer !== 'pendientes'); cargar(); }
      catch (e) { errorOp(e); b.disabled = false; }
    }));
    $('#car-ant')?.addEventListener('click', () => { uiOp.carPagina--; cargar(); window.scrollTo(0, 0); });
    $('#car-sig')?.addEventListener('click', () => { uiOp.carPagina++; cargar(); window.scrollTo(0, 0); });
  };
  let espera;
  $('#car-q').addEventListener('input', (e) => { uiOp.carQ = e.target.value; uiOp.carPagina = 1; clearTimeout(espera); espera = setTimeout(cargar, 350); });
  $('#car-esc').addEventListener('click', async (ev) => {
    const b = ev.currentTarget;
    if (!(await confirmarLista({ titulo: '¿Volver a leer Drive?', nota: 'Se vuelve a leer todo Drive para armar la lista. Tarda unos 3 minutos y no cambia nada en Drive ni en Trámites (se conservan las personas que ya descartaste).', boton: 'Actualizar lista' }))) return;
    b.disabled = true; b.textContent = 'Leyendo Drive… no cierres la página';
    try { const x = await Datos.operacion('opCarpetasEscanea'); toast(`Lista actualizada: ${x.personas} con carpeta encontrada, ${x.sinCarpeta} sin carpeta (${x.segundos} s)`); cargar(); }
    catch (e) { errorOp(e); }
    finally { b.disabled = false; b.innerHTML = `${ic('renovar')} Actualizar lista (tarda ~3 min)`; }
  });
  cargar();
}

/** Revisar carpetas de una persona (botón en Trámites): quita de la hoja las que ya no existen o están en la papelera. Nunca borra nada en Drive. */
async function revisarCarpetasPersona(t, despues) {
  let p;
  try { p = await Datos.operacion('opCarpetasRevisa', { nombre: t.nombre, pais: t.pais }, false); } catch (e) { return errorOp(e); }
  if (!p.items || !p.items.length) return toast('Esta persona no tiene carpetas anotadas.');
  const et = { ok: 'sigue en Drive', papelera: 'está en la PAPELERA', falta: 'ya no se encuentra' };
  const lineas = p.items.map((it, i) => `Carpeta ${i + 1}${it.nombre ? ` («${it.nombre}»)` : ''}: ${et[it.estado] || it.estado}`);
  if (!p.muertas) return confirmarLista({ titulo: `Carpetas de ${t.nombre}`, lineas, nota: 'Todas siguen en Drive; no hay nada que quitar.', boton: 'Entendido' });
  if (!(await confirmarLista({ titulo: `Carpetas de ${t.nombre}`, lineas, nota: `Se quitan los botones de las ${p.muertas} que ya no existen o están en la papelera. No se borra nada en Drive; solo se actualiza la hoja.`, boton: 'Quitar botones' }))) return;
  try { const z = await Datos.operacion('opCarpetasRevisa', { nombre: t.nombre, pais: t.pais }, true); toast(`Listo: quité ${z.quitadas} carpeta${z.quitadas === 1 ? '' : 's'} de la lista.`); if (despues) despues(); }
  catch (e) { errorOp(e); }
}

// Ausencias: quién cubre a quién, y los atrasados en el correo diario (en Operación están dentro de «Actividad del equipo»).
async function segAusencias(cuerpo) {
  const r = await Datos.operacion('opAusencias');
  const roles = r.roles || ROLES_TFM, nom = (x) => NOMBRE_ROL[x] || x;
  const pinta = () => {
    const m = r.cobertura || {}, c = r.correo || {};
    cuerpo.innerHTML = `
      <section class="tarjeta" style="padding:1rem 1.1rem;margin-bottom:.8rem"><b>Ausencias: quién cubre a quién</b>
        <p class="tenue chico" style="margin:.3rem 0 .7rem">Quien cubre ve las tareas de la otra persona en «Míos» de Atrasados y en Operación. Quítalo cuando regrese.</p>
        ${roles.map((a) => `<label class="campo" style="display:flex;gap:.6rem;align-items:center;margin:.35rem 0"><span style="min-width:8rem">${h(nom(a))} no está:</span>
          <select data-aus="${h(a)}" style="width:auto"><option value="">No, sí está</option>${roles.filter((x) => x !== a).map((x) => `<option value="${h(x)}" ${m[a] === x ? 'selected' : ''}>Cubre ${h(nom(x))}</option>`).join('')}</select></label>`).join('')}
      </section>
      <section class="tarjeta" style="padding:1rem 1.1rem"><b>Casos atrasados en el correo diario</b>
        <p class="tenue chico" style="margin:.3rem 0 .7rem">${c.resumen === false ? 'El resumen diario está apagado en la pestaña «Avisos» de la hoja.' : `El resumen diario se manda a las ${h(c.hora)}:00 a ${h(c.correos)} correo(s) de la pestaña «Avisos».`}${c.atrasados ? ' Ahora INCLUYE la lista de casos atrasados (y se manda aunque no haya otra novedad).' : ' Ahora NO incluye los casos atrasados.'}</p>
        <button class="boton" id="cor-a">${c.atrasados ? 'Quitar los atrasados del correo' : 'Incluir los atrasados en el correo'}</button>
      </section>`;
    $$('[data-aus]', cuerpo).forEach((s) => s.addEventListener('change', async () => {
      const a = s.dataset.aus, v = s.value; s.disabled = true;
      try { const z = await Datos.operacion('opCobertura', a, v); r.cobertura = z.cobertura; toast(v ? `${nom(v)} cubre a ${nom(a)}` : `${nom(a)} ya no necesita cobertura`); }
      catch (e) { errorOp(e); s.value = (r.cobertura || {})[a] || ''; } finally { s.disabled = false; }
    }));
    $('#cor-a', cuerpo).addEventListener('click', async () => {
      const poner = !c.atrasados;
      if (!(await confirmarLista({ titulo: poner ? 'Incluir los atrasados en el correo diario' : 'Quitar los atrasados del correo diario', nota: poner ? 'A partir del próximo resumen, el correo diario llevará la lista de casos atrasados a quienes ya lo reciben. No se manda nada ahora.' : 'El correo diario volverá a ser como antes. No se manda nada ahora.', boton: poner ? 'Incluir' : 'Quitar' }))) return;
      try { const z = await Datos.operacion('opCorreoAtrasados', poner); r.correo = z.correo; toast('Guardado'); pinta(); } catch (e) { errorOp(e); }
    });
  };
  pinta();
}

Object.assign(rutas, { links: vistaLinks, tramites: vistaTramites, seguimiento: vistaSeguimiento });
