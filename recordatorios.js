// Recordatorios de los casos: se crean dentro del caso (Datos del caso → «Recordatorios») y salen en un cuadro grande
// en medio de la app, solo para Roxana, Iván, Alex y Amelia, desde la fecha (y hora) puesta. Botones: Ir al caso, Posponer 20 min, Hecho.
// Con la X se cierra, pero el cuadro vuelve a salir en cada cambio de pantalla hasta que se elija una de las tres.
// Se guardan dentro del caso (datos.recordatorios), así que no hace falta cambiar el servidor.

const recPuede = (rol) => ['Rox', 'Iván', 'Lisette', 'Amelia'].includes(rol); // Roxana, Iván, Alex (Lisette) y Amelia
const REC_POSPONER_MIN = 20;
const REC_HORA_DEFECTO = '08:00';
const recVistos = new Map(); // id del recordatorio → hasta cuándo no insistir tras «Ir al caso» (solo en esta sesión)

const recCuando = (r) => {
  const base = new Date(`${r.fecha}T${r.hora || REC_HORA_DEFECTO}:00`);
  const pos = r.posponeHasta ? new Date(r.posponeHasta) : null;
  return pos && pos > base ? pos : base;
};
const recTextoCuando = (r) => `${fechaLarga(r.fecha)}${r.hora ? ` · ${r.hora}` : ''}`;

/** Cambia los recordatorios de un caso con la última versión guardada; si alguien guardó a la vez, lo repite una vez. */
/** Tras guardar, la copia ligera toma los recordatorios nuevos (si no, el cuadro reaparecería hasta la próxima consulta). */
function recRefleja(g) {
  if (recLigero && g) recLigero.set(g.id, { id: g.id, cliente: g.cliente, tramite: g.tramite, recordatorios: (g.datos && g.datos.recordatorios) || [] });
}
async function recCambia(casoId, fn, nota, quien) {
  for (let i = 0; ; i++) {
    const c = await Datos.obtener('casos', casoId);
    if (!c) throw new Error('Ese caso ya no existe.');
    c.datos = c.datos || {}; c.bitacora = c.bitacora || [];
    c.datos.recordatorios = (c.datos.recordatorios || []).map((r) => ({ ...r }));
    fn(c.datos.recordatorios);
    if (nota) c.bitacora.push({ fecha: new Date().toISOString(), quien, que: nota });
    try { const g = await Datos.guardar('casos', c, `${c.id}: ${nota || 'recordatorio'}`); recRefleja(g); return g; }
    catch (e) { if (e && e.codigo === 'conflicto' && i === 0) continue; throw e; }
  }
}
const recQuien = (aj) => (aj && aj.usuario && aj.usuario.nombre) || (aj && aj.rol) || '';

// ---------- Dentro del caso: crear y ver ----------
/** Pinta la tarjeta «Recordatorios» en `cont`. `alCambiar(casoGuardado)` deja que el caso abierto tome la versión nueva. */
function recPintaCaso(cont, c, ajustes, alCambiar) {
  if (!cont) return;
  if (!recPuede(ajustes.rol)) { cont.innerHTML = ''; return; }
  const lista = (c.datos && c.datos.recordatorios) || [];
  const pend = lista.filter((r) => r.estado !== 'hecho').sort((a, b) => recCuando(a) - recCuando(b));
  const hechos = lista.filter((r) => r.estado === 'hecho').sort((a, b) => String(b.cerrado || '').localeCompare(String(a.cerrado || ''))).slice(0, 10);
  const fila = (r, esHecho) => `<li class="rec-fila ${esHecho ? 'hecho' : recCuando(r) <= new Date() ? 'vencido' : ''}" data-id="${h(r.id)}">
      <div class="rec-fila-texto"><b>${h(r.texto)}</b><small>${esHecho ? `Hecho${r.cerrado ? ' el ' + h(fechaLarga(r.cerrado.slice(0, 10))) : ''} · era para ${h(recTextoCuando(r))}` : `${h(recTextoCuando(r))}${r.posponeHasta && recCuando(r) > new Date(`${r.fecha}T${r.hora || REC_HORA_DEFECTO}:00`) ? ' · pospuesto' : ''}`}</small></div>
      <span class="rec-fila-botones">${esHecho ? '' : `<button type="button" class="boton chico" data-rec="hecho">${ic('check')} Hecho</button>`}<button type="button" class="boton chico fantasma peligro" data-rec="quitar" title="Quitar">Quitar</button></span></li>`;
  cont.innerHTML = `<section class="tarjeta">
      <div class="tarjeta-cab"><h2>Recordatorios</h2><span class="sub">${pend.length ? pend.length + ' pendiente' + (pend.length > 1 ? 's' : '') : 'Roxana, Iván, Alex y Amelia'}</span></div>
      <div class="tarjeta-cuerpo pila" style="gap:.8rem">
        ${pend.length ? `<ul class="rec-lista">${pend.map((r) => fila(r, false)).join('')}</ul>` : '<p class="tenue" style="margin:0">No hay recordatorios pendientes en este caso.</p>'}
        <form class="rec-nuevo">
          <label class="campo ancho"><span>Nuevo recordatorio (de lo que sea)</span><textarea name="texto" rows="2" required maxlength="500" placeholder="Ej.: Llamar al cliente por su cita, revisar el pago, mandar el pasaporte…"></textarea></label>
          <label class="campo"><span>Fecha</span><input name="fecha" type="date" required value="${hoyISO()}"></label>
          <label class="campo"><span>Hora (opcional)</span><input name="hora" type="time"></label>
          <div class="rec-nuevo-boton"><button class="boton primario">${ic('posponer')} Crear recordatorio</button></div>
        </form>
        <div><button type="button" class="boton chico fantasma rec-revisar">${ic('info')} Revisar ahora</button> <small class="tenue">Comprueba si hay recordatorios vencidos y los muestra.</small></div>
        ${hechos.length ? `<details><summary class="tenue chico" style="cursor:pointer">Hechos (${hechos.length})</summary><ul class="rec-lista" style="margin-top:.5rem">${hechos.map((r) => fila(r, true)).join('')}</ul></details>` : ''}
      </div></section>`;
  const quien = recQuien(ajustes);
  $('.rec-revisar', cont)?.addEventListener('click', async () => {
    try { toast(await recDiagnostico()); await recRevisar(); } catch (e) { toast(e.message || 'No se pudo revisar', 'error'); }
  });
  const aplica = async (fn, nota, aviso) => {
    try { const g = await recCambia(c.id, fn, nota, quien); alCambiar && alCambiar(g); toast(aviso); window.dispatchEvent(new Event('tfms-recordatorios')); }
    catch (e) { toast(e.message || 'No se pudo guardar', 'error'); }
  };
  $('.rec-nuevo', cont).addEventListener('submit', (e) => {
    e.preventDefault();
    const f = e.target, texto = f.texto.value.trim(); if (!texto || !f.fecha.value) return;
    const nuevo = { id: 'R' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), texto, fecha: f.fecha.value, hora: f.hora.value || '', estado: 'pendiente', creado: new Date().toISOString(), por: quien };
    aplica((l) => l.push(nuevo), `Recordatorio para el ${fechaLarga(nuevo.fecha)}${nuevo.hora ? ' ' + nuevo.hora : ''}: ${texto}`, 'Recordatorio creado');
  });
  $$('[data-rec]', cont).forEach((b) => b.addEventListener('click', () => {
    const id = b.closest('[data-id]').dataset.id, r = lista.find((x) => x.id === id); if (!r) return;
    if (b.dataset.rec === 'hecho') aplica((l) => { const x = l.find((y) => y.id === id); if (x) { x.estado = 'hecho'; x.cerrado = new Date().toISOString(); x.cerradoPor = quien; } }, `Recordatorio hecho: ${r.texto}`, 'Marcado como hecho');
    else aplica((l) => { const i = l.findIndex((y) => y.id === id); if (i >= 0) l.splice(i, 1); }, `Recordatorio quitado: ${r.texto}`, 'Recordatorio quitado');
  }));
}

// ---------- Cuadro emergente (Roxana e Iván) ----------
let recDialogo = null, recRevisando = false, recAvisoError = false, recUltima = 0;
let recLigero = null, recSinLigero = false; // consulta ligera: id del caso → { id, cliente, tramite, recordatorios }; se desactiva si el servidor aún no la tiene

function recCerrarCuadro() { if (recDialogo) { const d = recDialogo; recDialogo = null; if (d.open) d.close(); d.remove(); } }

async function recVencidos() {
  const ahora = new Date(), fuera = [];
  const ve = (r, c) => {
    if (r.estado === 'hecho' || recCuando(r) > ahora) return;
    const v = recVistos.get(r.id); if (v && v > ahora) return;
    fuera.push({ r, c });
  };
  if (recLigero) recLigero.forEach((x) => (x.recordatorios || []).forEach((r) => ve(r, { id: x.id, cliente: x.cliente, tramite: x.tramite })));
  else Datos.copia('casos').forEach((c) => ((c.datos && c.datos.recordatorios) || []).forEach((r) => ve(r, c)));
  return fuera.sort((a, b) => recCuando(a.r) - recCuando(b.r));
}

/** Dice por qué sale o no sale el cuadro (botón «Revisar ahora» de la tarjeta). */
async function recDiagnostico() {
  const aj = await Datos.ajustes(), casos = await Datos.listar('casos'), ahora = new Date();
  const todos = []; casos.forEach((c) => ((c.datos && c.datos.recordatorios) || []).forEach((r) => todos.push({ r, c })));
  const pend = todos.filter((x) => x.r.estado !== 'hecho'), venc = pend.filter((x) => recCuando(x.r) <= ahora);
  const prox = pend.sort((a, b) => recCuando(a.r) - recCuando(b.r))[0];
  return `Rol: ${aj.rol} (${recPuede(aj.rol) ? 'recibe avisos' : 'NO recibe avisos'}). Casos leídos: ${casos.length}. Recordatorios: ${todos.length}, pendientes ${pend.length}, vencidos ${venc.length}.${prox ? ` El más próximo: ${prox.c.cliente}, ${recTextoCuando(prox.r)}.` : ''} Ahora: ${ahora.toLocaleString('es-MX')}.`;
}

async function recRevisar() {
  if (recDialogo && !recDialogo.open) recCerrarCuadro(); // un cuadro que no llegó a abrirse no debe bloquear los siguientes
  if (recRevisando || recDialogo) return;
  recRevisando = true;
  try {
    if (Datos.modo === 'google' && !Datos.conectado) return;
    const rol = Datos.miRol();
    if (!recPuede(rol)) return;
    // Consulta ligera (solo casos con recordatorios) cada revisión; si el servidor aún no la tiene, se usan los casos en memoria y se traen al día cada 5 min.
    if (!recSinLigero) {
      try { const l = await Datos.recordatoriosLigero(); if (l) recLigero = new Map(l.map((x) => [x.id, x])); else recSinLigero = true; }
      catch (e) { if (e && e.codigo === 'sesion') throw e; if (/desconocida/i.test(String(e && e.message))) recSinLigero = true; }
    }
    if (recSinLigero && Date.now() - recUltima > 300000) { recUltima = Date.now(); try { await Datos.refrescar(); } catch (e) { /* se usa lo que ya hay */ } }
    const lista = await recVencidos();
    if (!lista.length) return;
    recMuestra(lista, await Datos.ajustes());
  } catch (e) { if (!e || e.codigo !== 'sesion') { console.warn('Recordatorios:', e); if (!recAvisoError) { recAvisoError = true; try { toast('No pude revisar los recordatorios: ' + ((e && e.message) || e), 'error'); } catch (x) { /* nada */ } } } /* sin sesión o sin conexión: se intenta en el próximo cambio de pantalla */ }
  finally { recRevisando = false; }
}

function recMuestra(lista, aj) {
  const { r, c } = lista[0];
  const d = document.createElement('dialog');
  d.className = 'dialogo rec-cuadro';
  d.setAttribute('aria-labelledby', 'rec-titulo');
  d.innerHTML = `
    <button type="button" class="rec-x" data-x aria-label="Cerrar (vuelve a salir al cambiar de pantalla)" title="Cerrar">✕</button>
    <div class="rec-cab"><span class="rec-campana">🔔</span><h2 id="rec-titulo">Recordatorio${lista.length > 1 ? ` <small>(1 de ${lista.length})</small>` : ''}</h2></div>
    <div class="rec-cuerpo">
      <p class="rec-quien">${h(c.cliente)} <span class="tenue">· ${h(c.id)} · ${h(c.tramite)}</span></p>
      <p class="rec-texto">${h(r.texto)}</p>
      <p class="tenue chico" style="margin:0">Para el ${h(recTextoCuando(r))}${r.por ? ` · lo creó ${h(r.por)}` : ''}</p>
    </div>
    <div class="rec-botones">
      <button type="button" class="boton primario grande" data-a="ir">${ic('personas')} Ir al caso</button>
      <button type="button" class="boton grande" data-a="posponer">${ic('reloj')} Posponer ${REC_POSPONER_MIN} min</button>
      <button type="button" class="boton grande ok" data-a="hecho">${ic('check')} Hecho</button>
    </div>`;
  document.body.append(d);
  const cerrarSolo = () => recCerrarCuadro(); // X, Esc: vuelve a salir al cambiar de pantalla
  d.addEventListener('cancel', (e) => { e.preventDefault(); cerrarSolo(); });
  $('[data-x]', d).addEventListener('click', cerrarSolo);
  const quien = recQuien(aj);
  const siguiente = () => { recCerrarCuadro(); setTimeout(recRevisar, 150); };
  $('[data-a="ir"]', d).addEventListener('click', () => {
    recVistos.set(r.id, new Date(Date.now() + REC_POSPONER_MIN * 60000)); // ya lo vio: no insiste mientras trabaja el caso (vuelve en 20 min si sigue pendiente)
    recCerrarCuadro(); location.hash = '#caso/' + c.id;
  });
  const guarda = async (boton, fn, nota, aviso) => {
    $$('button', d).forEach((b) => { b.disabled = true; });
    try { await recCambia(c.id, fn, nota, quien); toast(aviso); window.dispatchEvent(new Event('tfms-recordatorios')); siguiente(); }
    catch (e) { toast(e.message || 'No se pudo guardar. Intenta de nuevo.', 'error'); $$('button', d).forEach((b) => { b.disabled = false; }); }
  };
  $('[data-a="posponer"]', d).addEventListener('click', (ev) => guarda(ev.currentTarget,
    (l) => { const x = l.find((y) => y.id === r.id); if (x) x.posponeHasta = new Date(Date.now() + REC_POSPONER_MIN * 60000).toISOString(); },
    `Recordatorio pospuesto ${REC_POSPONER_MIN} min: ${r.texto}`, `Te lo recuerdo en ${REC_POSPONER_MIN} minutos`));
  $('[data-a="hecho"]', d).addEventListener('click', (ev) => guarda(ev.currentTarget,
    (l) => { const x = l.find((y) => y.id === r.id); if (x) { x.estado = 'hecho'; x.cerrado = new Date().toISOString(); x.cerradoPor = quien; } },
    `Recordatorio hecho: ${r.texto}`, 'Marcado como hecho'));
  try { d.showModal(); } catch (e) { d.remove(); throw e; }
  recDialogo = d;
  $('[data-a="ir"]', d).focus();
}

// Cada cambio de pantalla, cada 30 s, al volver a la pestaña y cuando llegan datos nuevos.
window.addEventListener('hashchange', () => setTimeout(recRevisar, 500));
window.addEventListener('tfms-datos', () => setTimeout(recRevisar, 300));
document.addEventListener('visibilitychange', () => { if (!document.hidden) recRevisar(); });
setInterval(() => { if (!document.hidden) recRevisar(); }, 30000);
setTimeout(recRevisar, 2500);
