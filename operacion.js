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
    $('#f-crear select').innerHTML = '<option value="">Elige…</option>' + (r.tramites || []).map((t) => `<option>${h(t)}</option>`).join('');
  }).catch(errorOp);

  let links = [];
  const pinta = () => {
    $$('#l-estado button').forEach((b) => b.classList.toggle('activo', b.dataset.e === uiOp.linkEstado));
    const q = normal(uiOp.linkTexto);
    const lista = links.filter((l) => uiOp.linkEstado === 'Todos' || l.estado === 'Activo').filter((l) => !q || normal(`${l.nombre} ${l.pais} ${l.grupo}`).includes(q));
    $('#lista-links').innerHTML = lista.length ? `<div class="tabla-envoltura"><table class="tabla-movil"><thead><tr><th>Persona</th><th>Estado</th><th></th></tr></thead><tbody>
      ${lista.map((l, i) => `<tr>
        <td><b>${h(l.nombre || 'sin nombre')}</b><br><small class="tenue">${h(l.pais)}${l.tipo && l.tipo !== 'Nuevo' ? ' · ' + h(l.tipo) : ''}${l.grupo ? ' · grupo ' + h(l.grupo) : ''}${l.vence ? ' · vence ' + h(l.vence) : ''}</small>
          ${l.dup ? `<br><small class="pildora ambar">Posible repetido</small>` : ''}${l.avance ? `<br><small class="pildora ambar">Avance de ${h(l.avance.nombre)}</small>` : ''}${l.aut ? `<br><small class="tenue">${h(l.aut)}</small>` : ''}</td>
        <td>${pildoraEstadoLink(l.estado)}</td>
        <td><div class="acciones" style="justify-content:flex-end;flex-wrap:wrap">
          <button class="boton chico" data-copiar="${i}" title="Copiar link">${ic('copiar')}</button>
          ${l.gl ? `<button class="boton chico" data-grupo="${i}" title="Copiar link del grupo">${ic('personas')}</button>` : ''}
          ${l.estado === 'Activo' ? `<button class="boton chico" data-acc="cancelar" data-i="${i}">Cancelar</button>` : ''}
          ${l.estado === 'Cancelado' ? `<button class="boton chico" data-acc="reactivar" data-i="${i}">Reactivar</button>` : ''}
          ${l.borrable ? `<button class="boton chico peligro" data-acc="eliminar" data-i="${i}" title="Eliminar link">${ic('basura')}</button>` : ''}
        </div></td></tr>`).join('')}</tbody></table></div>` : `<div class="vacio">${ic('check')}<div>${links.length ? 'Nada con este filtro.' : 'No hay links.'}</div></div>`;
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
    <div class="pagina-cab"><div><h1>Trámites</h1><p>Cada persona con su estatus, notas y carpeta, como en la pestaña «Trámites» de Operación.</p></div></div>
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
          <div class="acciones" style="margin-top:.3rem;flex-wrap:wrap">${t.carpeta ? `<a class="boton chico fantasma" href="${h(urlSegura(t.carpeta))}" target="_blank" rel="noopener">Carpeta</a>` : ''}${t.gl ? `<button class="boton chico fantasma" data-gl="${i}">Link del grupo</button>` : ''}</div>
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
    $$('#tabla-tram [data-gl]').forEach((b) => b.addEventListener('click', () => copiarTexto(r.filas[b.dataset.gl].gl, 'Link del grupo copiado')));
    $('#t-ant')?.addEventListener('click', () => { uiOp.tramPagina--; cargar(); });
    $('#t-sig')?.addEventListener('click', () => { uiOp.tramPagina++; cargar(); });
  };
  let espera;
  $('#t-buscar').addEventListener('input', (e) => { uiOp.tramQ = e.target.value; uiOp.tramPagina = 1; clearTimeout(espera); espera = setTimeout(cargar, 400); });
  $('#t-pais').addEventListener('change', (e) => { uiOp.tramPais = e.target.value; uiOp.tramPagina = 1; cargar(); });
  $('#t-estatus').addEventListener('change', (e) => { uiOp.tramEstatus = e.target.value; uiOp.tramPagina = 1; cargar(); });
  cargar();
}

Object.assign(rutas, { links: vistaLinks, tramites: vistaTramites });
