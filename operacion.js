// Fase 1 de «traer Operación a la app»: Links y Trámites.
// No copia la lógica de Operación: llama a sus mismas funciones (opCrear, opEnlaces, opTramites…) con un permiso firmado
// (Datos.operacion). Así los permisos por rol, los mensajes, las carpetas de Drive y la hoja son exactamente los de Operación.

MENU.splice(MENU.findIndex((m) => m[0] === 'casos') + 1, 0, ['links', 'Links', 'enviar'], ['tramites', 'Trámites', 'lista']);
const uiOp = { linkTexto: '', linkEstado: 'Todos', linkOrden: 'recientes', tramQ: '', tramPais: '', tramEstatus: '', tramPagina: 1, linkPagina: 1, tramitesLink: null };
const ESTATUS_OP = ['Nuevo', 'Falta información', 'En revisión', 'Listo para capturar', 'En captura', 'Pago y cita', 'Cita agendada', 'Envío de documentos', 'En espera del gobierno', 'Aprobado', 'Por entregar', 'Terminado', 'Negada', 'Cancelada'];

async function copiarTexto(texto, aviso = 'Copiado') {
  try { await navigator.clipboard.writeText(texto); toast(aviso); } catch { toast('No se pudo copiar; selecciónalo a mano.', 'error'); }
}
// Link alterno del formulario (Cloudflare): para quien no puede abrir github.io. Mismos datos (?t= / ?o=&k=), otro dominio.
const DOMINIO_ALTERNO = 'https://formulario.github-settling226.workers.dev/';
const aAlterno = (t) => String(t || '').replace(/https:\/\/tramitefacilmexico\.github\.io\/formulario\//g, DOMINIO_ALTERNO);
/** Sin acentos ni eñes: las páginas de captura de los gobiernos no los aceptan. Solo cambia lo que se ve y se copia; la respuesta guardada no se toca. */
const sinAcentos = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC');
/** Lo que se muestra de una respuesta del formulario: `botones` (cada uno se copia por separado) y `texto` (para «Copiar sección»). En China el domicilio es un solo campo en el portal, así que va entero. */
function respuestaCaptura(k, pais) {
  if (pais === 'China' && k.partes && /domicilio|direcci[oó]n/i.test(k.label)) {
    const dom = sinAcentos(k.textos.join(' ')).replace(/\s*[;\n]+\s*/g, ', ').replace(/,(\s*,)+/g, ',').replace(/\s+/g, ' ').trim();
    return { botones: [dom], texto: dom };
  }
  return { botones: (k.partes || k.valores || []).map(sinAcentos), texto: sinAcentos(k.textos.join(' · ')) };
}
/** La persona es de BYD si su empresa (o la de alguno de sus casos) lleva «BYD», o si lo menciona en sus respuestas. */
function esDeByd(ficha, personas, casos) {
  const byd = (t) => /\bbyd\b/i.test(String(t || ''));
  const suyas = personas.filter((p) => claveContacto(p.nombre) === claveContacto(ficha.nombre));
  const empresas = suyas.map((p) => empresaDe(null, p, personas))
    .concat(casos.filter((k) => claveContacto(k.cliente) === claveContacto(ficha.nombre)).map((k) => empresaDe(k, personas.find((p) => p.id === k.personaId), personas)));
  return empresas.some((e) => e && byd(e.nombre)) || ficha.secciones.some((s) => s.campos.some((c) => (c.textos || []).some(byd)));
}
const copiarAlterno = (t, aviso = 'Link alterno copiado') => copiarTexto(aAlterno(t), aviso);
/** Descarga una tabla como CSV (abre bien en Excel: BOM y comas). */
function descargarCSV(nombre, filas) {
  const csv = '\ufeff' + filas.map((f) => f.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); a.download = nombre + '.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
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
/**
 * Lectura de Operación «mostrar lo guardado y actualizar detrás»: si este dispositivo ya tiene una copia, pinta con ella al momento
 * y pide la nueva; si cambió, vuelve a pintar (cuando nadie esté escribiendo y si sigue en la misma pantalla).
 * Sin copia, espera la respuesta como antes. Devuelve la primera versión pintada.
 */
const VENTANA_FRESCA_OP = 20000;   // una copia de menos de 20 s se usa tal cual: cambiar de pestaña no vuelve a llamar a Google
const AVISO_COPIA_VIEJA_OP = 600000; // solo si falla la renovación y la copia que se ve tiene más de 10 min se avisa (Google a veces tarda ~1 min en despertar; la precarga renueva cada 4 min)
async function leerOp(fn, args, pintar) {
  await null; // primero termina la pantalla que la llamó (sus variables ya existen cuando se pinta)
  const n = vistaN, gen = Datos.generacionOp, g = Datos.operacionGuardada ? Datos.operacionGuardada(fn, ...args) : undefined;
  // Copia reciente (los cambios hechos aquí ya borran la copia afectada): se pinta y no se pide nada.
  if (g && g.edad < VENTANA_FRESCA_OP) { if (n === vistaN) await pintar(g.data, true); return g.data; }
  const pide = () => (g && Datos.operacionDetras ? Datos.operacionDetras(fn, ...args) : Datos.operacion(fn, ...args)); // con lo guardado ya en pantalla, se renueva sin línea verde
  const fresco = pide();
  if (!g) { const d = await fresco; if (n === vistaN) await pintar(d, false); return d; }
  if (n === vistaN) await pintar(g.data, true);
  // Si Google no contesta, se reintenta una vez en silencio; la pantalla ya muestra la última copia, así que un fallo breve no se avisa.
  const reintento = fresco.catch((e) => {
    if (e.codigo === 'sesion' || n !== vistaN) throw e;
    return new Promise((ok) => setTimeout(ok, 2500)).then(() => (n === vistaN ? pide() : Promise.reject(e)))
      .catch((e2) => (e2.codigo === 'sesion' || n !== vistaN ? Promise.reject(e2) : new Promise((ok) => setTimeout(ok, 10000)).then(() => (n === vistaN ? pide() : Promise.reject(e2)))));
  });
  reintento.then((d) => {
    const sigue = () => n === vistaN && gen === Datos.generacionOp;
    if (!sigue() || JSON.stringify(d) === JSON.stringify(g.data)) return;
    cuandoLibre(() => { if (sigue()) pintar(d, false); });
  }).catch((e) => {
    if (n !== vistaN || e.codigo === 'sesion') return;   // ya cambió de pestaña: una respuesta vieja nunca dispara avisos
    if (g.edad > AVISO_COPIA_VIEJA_OP) toast('El servidor sigue sin responder; ves la última copia guardada (de hace ' + Math.round(g.edad / 60000) + ' min). Se reintenta sola.', 'error');
  });
  return g.data;
}
// Lo que se precarga detrás al abrir la app (los mismos datos con que abre cada pantalla), para que se vean al momento.
// Lotes a la vez: lo rápido llega antes; Trámites (la más lenta) va aparte.
function precargasOp(rol) {
  const rapido = [['opLogin'], ['opEnlaces'], ['opSeguimiento'], ['opPorRevisar'], ['opClientes', ''], ['opPanel', 'panelCasos', []]];
  const lento = [['opTramites', { q: '', pais: '', estatus: '', pagina: 1 }]];
  if (esAdmin(rol)) lento.push(['opAusencias'], ['opCorte'], ['opResumen'], ['opCobros'], ['opTarifas']);
  // Trámites (la más lenta) va sola: lo demás no espera a que termine.
  return esAdmin(rol) ? [rapido, lento.slice(1), lento.slice(0, 1)] : [rapido, lento];
}
async function precargarOp() {
  if (Datos.modo !== 'google' || !Datos.conectado || !Datos.precargar) return;
  try { const a = await Datos.ajustes(); await Promise.all(precargasOp(a.rol).map((l) => Datos.precargar(l))); } catch (e) { /* solo es para ganar tiempo */ }
}
window.addEventListener('load', () => setTimeout(precargarOp, 150));
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') precargarOp(); }); // al volver a la app, lo guardado se renueva (lo reciente de <30 s no se pide)
let precargaTrasCambio = 0; // después de guardar algo, lo demás se vuelve a precargar detrás (sin estorbar a la pantalla)
window.addEventListener('tfms-op-cambio', () => { clearTimeout(precargaTrasCambio); precargaTrasCambio = setTimeout(precargarOp, 600); });
setInterval(() => { if (document.visibilityState === 'visible') precargarOp(); }, 240000); // cada 4 min mientras la app esté a la vista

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
/** La ficha de una persona por su nombre: sirve aunque todavía no haya enviado su formulario. */
const hrefPersona = (nombre) => '#ficha/n:' + encodeURIComponent(String(nombre || '').trim());
/** La carpeta de la persona en Archivos, dentro de la app. */
const hrefCarpeta = (nombre) => '#archivos/n:' + encodeURIComponent(String(nombre || '').replace(/\s*\(persona.*\)$/, '').trim());
/** Guarda estatus, ID / correo o notas de una persona en Trámites. Si alguien más lo cambió, no lo pisa y avisa. */
async function guardaTramite(persona, campo, valor) {
  const res = await Datos.operacion('opTramitesGuardaLote', [{ id: 'app' + Date.now(), campo, valor, persona }]);
  const x = (res.resultados || [])[0] || {};
  if (x.error) throw new Error(x.error);
  if (x.conflicto) { const e = new Error(`${x.quien || 'Alguien más'} ya lo había cambiado${x.actual ? ` a «${x.actual}»` : ''}. No se guardó.`); e.actual = x.actual || ''; throw e; }
}
/** Barra «ID / correo» (la misma en Fichas, respuestas de formulario y detalle del caso). `getPerfil` devuelve la promesa de opPerfil(nombre). */
async function barraIdCorreo(bar, nombre, getPerfil, opts) {
  if (!bar) return;
  try {
    const p = await getPerfil();
    if (!p.tramites.length) { bar.innerHTML = ''; return; }
    const tot = p.tramites.length, pf = (opts && opts.pais) || '';
    // Varios trámites del mismo país: cada renglón dice cuál es (el más reciente va primero en p.tramites), con estatus, grupo y fila. Los del país del caso abierto van arriba.
    const cuenta = {}; p.tramites.forEach((t) => { cuenta[t.pais || ''] = (cuenta[t.pais || ''] || 0) + 1; });
    const lugar = {}; const orden = p.tramites.map((t, i) => { const k = t.pais || ''; lugar[k] = (lugar[k] || 0) + 1; return { t, i, n: lugar[k], de: cuenta[k], aqui: !!pf && paisParecido(t.pais, pf) }; });
    orden.sort((x, y) => (y.aqui - x.aqui));
    const etiqueta = ({ t, n, de, aqui }) => {
      const base = 'ID / correo' + (t.pais || tot > 1 ? ' · ' + h(t.pais || 'Sin país') : '');
      // Siempre dice de cuándo es el trámite: «creado» (por el link) o «pagado»; el lugar en la lista solo si hay varios del mismo país y no hay fecha.
      const det = [t.fecha ? 'creado ' + t.fecha : t.pagado ? 'pagado ' + t.pagado : de > 1 ? (n === 1 ? 'más reciente' : n + '.º más reciente') : '', t.estatus, t.grupo].filter(Boolean).map(h).join(' · ');
      return `<span style="min-width:9rem"><b class="chico">${base}${de > 1 ? ` (${n} de ${de})` : ''}</b>${aqui && tot > 1 ? ' <span class="pildora mio">' + (de > 1 ? 'país del caso' : 'este caso') + '</span>' : ''}${det ? `<br><small class="tenue">${det}</small>` : ''}</span>`;
    };
    bar.innerHTML = `<section class="tarjeta" style="padding:.6rem 1rem;margin-bottom:.7rem">${orden.map((o) => `<label style="display:flex;gap:.6rem;align-items:center;flex-wrap:wrap;margin:.3rem 0">${etiqueta(o)}<input type="text" data-fh="${o.i}" value="${h(o.t.id || '')}" maxlength="200" placeholder="ID o correo" aria-label="ID / correo${tot > 1 ? ' ' + h(o.t.pais || '') + (o.de > 1 ? ' ' + o.n + ' de ' + o.de : '') : ''}" autocomplete="off" style="flex:1;min-width:11rem"></label>`).join('')}</section>`;
    $$('[data-fh]', bar).forEach((el) => el.addEventListener('blur', async () => {
      const t = p.tramites[el.dataset.fh]; const valor = el.value.trim(); const antes = t.id || '';
      if (valor === antes) return;
      el.disabled = true;
      try { await guardaTramite({ fila: t.fila, nombre, pais: t.pais, antes }, 'id', valor); t.id = valor; toast('Guardado'); }
      catch (e) { errorOp(e); if ('actual' in e) t.id = e.actual; el.value = t.id || ''; }
      finally { el.disabled = false; }
    }));
  } catch (e) { bar.innerHTML = ''; }
}
/** Grupo visible y consistente en todas las pantallas: «👥 Grupo M1234», con el mismo color para el mismo grupo. */
const chipGrupo = (cod) => { if (!cod) return ''; const c = String(cod); let n = 0; for (let i = 0; i < c.length; i++) n = (n * 31 + c.charCodeAt(i)) % 360; return `<span class="chip-grupo" style="--gh:${n}" title="Grupo ${h(c)}: las personas con este código van juntas">👥 ${/^[MS]\d{3,8}$/i.test(c) ? 'Grupo ' : ''}${h(c)}</span>`; };
/** Buscar por grupo en Fichas y Casos: pregunta a Trámites (misma búsqueda por código o nombre de grupo) y devuelve los nombres (sin acentos) de quienes lo tienen. */
const _gruposBusq = new Map();
let _enlGrupo = null, _enlGrupoT = 0, _enlGrupoG;
/** Lo guardado de un grupo deja de valer tras cualquier cambio (corregir un nombre, mover de grupo) o al minuto (cambios hechos en otro equipo). */
const vigenteGrupo = (cuando, gen) => gen === Datos.generacionOp && Date.now() - cuando < 60000;
const enlacesParaGrupo = () => { if (!_enlGrupo || !vigenteGrupo(_enlGrupoT, _enlGrupoG)) { _enlGrupoT = Date.now(); _enlGrupoG = Datos.generacionOp; _enlGrupo = Datos.operacion('opEnlaces', {}).catch((e) => { _enlGrupo = null; throw e; }); } return _enlGrupo; };
async function nombresPorGrupo(q) {
  const t = normal(q).trim();
  if (t.length < 3) return new Set();
  const g = _gruposBusq.get(t);
  if (g && vigenteGrupo(g.cuando, g.gen)) return g.nombres;
  const nombres = new Set(), cuando = Date.now(), gen = Datos.generacionOp;
  try {
    let pag = 1, tot = 1;
    do { const z = await Datos.operacion('opTramites', { q: String(q).trim(), pais: '', estatus: '', pagina: pag }); (z.filas || []).forEach((x) => { if (x.grupo && normal(x.grupo).includes(t)) nombres.add(normal(String(x.nombre || '').replace(/\s*\(persona[^)]*\)\s*$/, '').trim())); }); tot = Math.min(z.paginas || 1, 6); pag++; } while (pag <= tot);
  } catch (e) { return nombres; } // sin conexión: queda la búsqueda normal
  // Quien se sumó desde el link del grupo puede no estar aún en Trámites: el código también está en Enlaces.
  try { (await enlacesParaGrupo()).forEach((x) => { if (x.grupo && normal(x.grupo).includes(t)) nombres.add(normal(String(x.nombre || '').replace(/\s*\(persona[^)]*\)\s*$/, '').trim())); }); } catch (e) { /* solo Trámites */ }
  _gruposBusq.set(t, { nombres, cuando, gen });
  return nombres;
}
/** Trámites y Carpetas buscan en el servidor una frase seguida. Para que también encuentren las palabras en desorden («garza juan»):
 *  se le pide solo la palabra más larga (con todas las páginas) y aquí se afinan las demás palabras y se vuelve a paginar. */
const _largaDe = (c) => c.pals.slice().sort((a, b) => b.length - a.length)[0] || '';
const recortaDesorden = (d, q, pagina, tam, texto) => {
  const filas = (d.filas || []).filter((x) => coincide(texto(x), q)), total = filas.length;
  const pag = (pagina - 1) * tam >= total ? 1 : pagina;
  return { ...d, total, pagina: pag, paginas: Math.max(1, Math.ceil(total / tam)), filas: filas.slice((pag - 1) * tam, pag * tam) };
};
/** Las personas del mismo grupo quedan una junto a otra (donde aparece la primera). */
const juntaPorGrupo = (lista, clave = (x) => x.grupo) => { const vistos = new Set(), sal = []; lista.forEach((x) => { const k = clave(x); if (!k) { sal.push(x); return; } if (vistos.has(k)) return; vistos.add(k); lista.filter((y) => clave(y) === k).forEach((y) => sal.push(y)); }); return sal; };
/** En Links, un grupo es el código: un link de grupo puede mezclar trámites (China estándar e integral), así que van en un mismo marco. */
const claveGrupoLink = (l) => (l.grupo || '');
/** Los estados de un link, en cuatro grupos para filtrar: sin enviar, formulario recibido, vencido y cancelado. */
const catLink = (l) => (l.estado === 'Cancelado' ? 'cancelado' : l.estado === 'Vencido' ? 'vencido' : ['Usado', 'Formulario recibido', 'Completo', 'Faltan archivos'].includes(l.estado) ? 'recibido' : 'sin');
const diasVence = (l) => { const f = fechaMX(l.vence); return f ? Math.ceil((new Date(f + 'T23:59:59') - Date.now()) / 864e5) : null; };
const paisParecido = (a, b) => { const x = normal(a || ''), y = normal(b || ''); return !!x && !!y && (x.includes(y) || y.includes(x)); };
/** El caso de la persona de un link (por nombre y trámite): primero el abierto del mismo trámite. */
const casoDeLink = (casos, l) => { const nom = normal(l.nombre || ''); if (!nom) return null; const cs = casos.filter((c) => normal(c.cliente || '') === nom); return cs.find((c) => c.estado === 'Abierto' && paisParecido(c.tramite, l.pais)) || cs.find((c) => paisParecido(c.tramite, l.pais)) || cs.find((c) => c.estado === 'Abierto') || cs[0] || null; };
const pildoraEstadoLink = (e) => `<span class="pildora ${e === 'Activo' ? 'mio' : e === 'Cancelado' || e === 'Vencido' ? 'rojo' : ''}">${h(e)}</span>`;

// ---------- Links ----------
// Cartas de China (página sin datos). El link de China integral lleva datos personales: vive en el ajuste
// linkCartasCI de la base, nunca en este código (el repositorio de la página es público).
const LINK_CARTAS = 'https://tramitefacilmexico.net/formulario/cartas-china/';
const linkCartasCI = (ajustes) => String((ajustes && ajustes.linkCartasCI) || '');
async function vistaLinks(_, ajustes) {
  titulo(['Links']);
  let casosL = []; try { casosL = await Datos.listar('casos'); } catch (e) { /* sin casos: las fichas salen sin paso */ }
  const yosL = misNombres(ajustes);
  main().innerHTML = `
    <div class="pagina-cab"><div><h1>Links</h1><p>Crea el link, cópialo y mándalo. Aquí ves quién ya lo usó. Cada link trae su fila en Trámites.</p></div>${esAdmin(ajustes.rol) ? `<div class="acciones"><button class="boton" id="l-exporta" title="Descarga los últimos 150 links (el servidor limita)">${ic('bajar')} Exportar</button></div>` : ''}</div>
    <div class="lk-pagina">
      <aside class="tarjeta lk-crear"><details class="lk-det" id="lk-det" open>
        <summary><h2>Crear links</h2></summary>
        <form class="pila" id="f-crear" style="gap:.75rem;margin-top:.75rem">
          <label class="campo"><span>Trámite</span><select name="tramite" required><option value="">Cargando…</option></select></label>
          <label class="campo"><span>Nombres, uno por renglón, como en el pasaporte</span><textarea name="nombres" rows="4" required placeholder="Ana López Pérez&#10;Luis López Pérez"></textarea></label>
          <div id="crear-contacto" hidden></div>
          <button class="boton primario" id="crear">${ic('mas')} Crear links</button>
          <p class="lk-ayuda">Dos o más nombres quedan juntos como un grupo.</p>
          <div id="creados"></div>
        </form>
        <button type="button" class="boton chico fantasma lk-sin" id="sin-form" title="Para quien no va a llenar un formulario: solo su fila en Trámites">Agregar sin formulario</button>
      </details>
        <div class="lk-cartas">
          <h3>Cartas de China</h3>
          <button type="button" class="boton chico" id="cartas-general">${ic('copiar')} Copiar link general</button>
          ${linkCartasCI(ajustes) ? `<button type="button" class="boton chico" id="cartas-ci">${ic('copiar')} Copiar link China integral</button>` : ''}
          <p class="lk-ayuda">El de China integral incluye además la carta poder.</p>
        </div></aside>
      <section>
        <div class="lk-barra">
          <div class="campo-busqueda">${ic('buscar')}<input id="l-buscar" type="search" placeholder="Buscar por nombre o trámite" value="${h(uiOp.linkTexto)}"></div>
          <label class="seg-orden">Ordenar por <select id="l-orden" aria-label="Ordenar por">${[['recientes', 'Más recientes primero'], ['antiguos', 'Más antiguos primero'], ['vence', 'Vence primero'], ['az', 'Nombre A–Z'], ['za', 'Nombre Z–A'], ['pais', 'Por trámite']].map(([k, t]) => `<option value="${k}" ${k === uiOp.linkOrden ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
          <span class="lk-cuenta" id="l-cuenta" aria-live="polite"></span>
        </div>
        <div class="herramientas"><div class="segmentos" id="l-estado"></div></div>
        <div id="lista-links"><div class="vacio">Cargando links…</div></div>
      </section>
    </div>`;

  $('#cartas-general').addEventListener('click', () => copiarTexto(LINK_CARTAS, 'Link general copiado'));
  $('#cartas-ci')?.addEventListener('click', () => copiarTexto(linkCartasCI(ajustes), 'Link de China integral copiado'));
  if (matchMedia('(max-width: 900px)').matches) $('#lk-det').removeAttribute('open'); // en celular la lista va primero y el panel se abre con un toque
  // Trámites que se pueden crear (los mismos de Operación)
  leerOp('opLogin', [], (r) => {
    tramitesCrear = r.tramites || []; loginOp = r;
    const sel = $('#f-crear select'); if (!sel) return; const v = sel.value;
    sel.innerHTML = '<option value="">Elige…</option>' + tramitesCrear.map((t) => `<option>${h(t)}</option>`).join('');
    if (v) sel.value = v;
  }).catch(errorOp);

  let links = [];
  const admin = esAdmin(ajustes.rol);
  const marcados = new Set();
  let tramitesCrear = [], loginOp = null;
  $('#sin-form').addEventListener('click', async () => { try { loginOp = loginOp || await Datos.operacion('opLogin'); agregarSinFormulario(loginOp); } catch (e) { errorOp(e); } });
  /** Acciones de un link (las mismas de Operación; el servidor de Operación vuelve a revisar el rol). */
  const masAcciones = async (l) => {
    const acc = [['nombre', 'Corregir el nombre']];
    if (admin) acc.push(['tramite', 'Cambiar de trámite']);
    if (l.avance && (l.avance.destinos || []).length) acc.push(['avance', `Pasar el avance de ${l.avance.nombre} a su link`]);
    if (admin) (l.dup || []).filter((o) => !o.usado).forEach((o) => acc.push(['unifica:' + o.t, `Quedarme con este link y quitar el …${o.ult}`]));
    acc.push(['borrar', 'Borrar a la persona (link, respuestas, carpeta y Trámites)']);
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
          'Sus archivos guardados en la app NO se borran: siguen en Archivos (ahí se pueden eliminar, con papelera)'];
        if (p.filaTramites) lineas.push('su fila en Trámites' + (p.tramitesConDatos ? ', CON sus pagos y notas' : ''));
        if (p.avance) lineas.push(`un formulario A MEDIAS${p.avance.nombre ? ` (con datos de «${p.avance.nombre}»)` : ''}: se pierde lo que ya escribieron`);
        if (p.casoPanel) lineas.push(`su caso del panel de China integral (${p.pedido}), con su historial`);
        if (p.casosTableros && p.casosTableros.length) lineas.push(`sus casos: ${p.casosTableros.join(', ')}, con su historial`);
        const nota = (p.panelCompartido ? `El caso del panel ${p.pedido} se queda porque otras personas del mismo pedido siguen en el sistema.\n` : '')
          + (p.esPrueba ? '' : '⚠ NO parece una prueba: el nombre no empieza con «Prueba». Verifica que sea la persona correcta.\n') + 'Esto NO se puede deshacer.';
        if (!(await confirmarLista({ titulo: `Borrar definitivamente a ${p.nombre} (${p.pais}${p.pedido ? ', ' + p.pedido : ''})`, lineas, nota, boton: 'Borrar', peligro: true }))) return;
        r = await Datos.operacion('opBorraPersona', l.token, true);
        r.msg = `Borrado: ${r.nombre}${r.tramites ? ' · Trámites' : ''}${r.casos ? ` · ${r.casos} caso(s)` : ''}` + (r.fallos && r.fallos.length ? `. No se pudo: ${r.fallos.join('; ')}` : '');
      }
      if (!r) return;
      if (r.ok === false) throw new Error(r.error || 'No se pudo.');
      toast(r.msg || 'Listo'); await cargar();
    } catch (e) { errorOp(e); }
  };
  /** Personas nuevas al grupo de los marcados (o de un link): se crean como en «Crear links» y quedan juntas; el link del grupo no cambia. */
  const agregarAlGrupo = async (sel) => {
    try {
      const pais = String(sel[0].clave).split('|')[0];
      if (sel.some((l) => String(l.clave).split('|')[0] !== pais)) return toast('Todas las personas deben ser del mismo país.', 'error');
      if (sel.some((l) => l.estado === 'Cancelado')) return toast('Quita de la selección los links cancelados.', 'error');
      const juntos = sel.length === 1 || (!!sel[0].grupo && sel.every((l) => l.grupo === sel[0].grupo));
      if (!juntos && !admin) return toast('Juntar personas en un grupo lo hacen solo Roxana o Iván.', 'error');
      if (!loginOp || !loginOp.tramitesPar) loginOp = await Datos.operacion('opLogin');
      if (!loginOp.tramitesPar) return toast('El servidor todavía no tiene esta función.', 'error');
      const opciones = loginOp.tramites.filter((t) => (loginOp.tramitesPar[t] || [])[0] === pais);
      const suyo = opciones.find((t) => loginOp.tramitesPar[t][1] === String(sel[0].clave).split('|')[1]);
      // si el grupo apenas nace o nadie tiene contacto, se pregunta; si ya hay, las personas nuevas lo heredan
      await cargaContactos();
      const grupoDe = sel[0].grupo ? links.filter((l) => l.grupo === sel[0].grupo) : sel;
      const actual = juntos && sel[0].grupo ? grupoDe.map((l) => contactoDe(l.nombre)).find(Boolean) : null;
      let campo = null;
      const datos = await abrirDialogo(`
        <form id="dlg-f"><div class="dialogo-cab"><h2>Agregar personas ${sel[0].grupo ? 'al grupo ' + h(sel[0].grupo) : 'a su grupo'}</h2><p>${h(sel.map((l) => l.nombre).join(', '))}${juntos ? '' : '. Primero se juntan en un grupo.'}</p></div>
        <div class="dialogo-cuerpo pila" style="padding:0 1.2rem;gap:.75rem">
          <label class="campo"><span>Trámite de las personas nuevas</span><select name="t" required>${suyo ? '' : '<option value="">Elige…</option>'}${opciones.map((t) => `<option ${t === suyo ? 'selected' : ''}>${h(t)}</option>`).join('')}</select></label>
          <label class="campo"><span>Nombres, uno por renglón, como en el pasaporte</span><textarea name="n" rows="4" required></textarea></label>
          ${actual ? `<p class="chico tenue" style="margin:0">Contacto del grupo: <b>${h(actual.contacto)}</b> ${h(actual.whatsapp || '')}. También queda para las personas nuevas.</p>` : '<div data-contacto></div>'}</div>
        <div class="dialogo-pie"><button type="button" class="boton fantasma" data-cerrar>Cancelar</button><button class="boton primario">Crear y agregar</button></div></form>`,
      (d, cerrar) => {
        const f = $('#dlg-f', d); f.n.focus();
        if (!actual) { campo = campoContactoGrupo($('[data-contacto]', d), () => nombresEscritos([...grupoDe.map((l) => l.nombre), f.n.value].join('\n'))); f.n.addEventListener('input', campo.refresca); }
        f.addEventListener('submit', (e) => { e.preventDefault(); let ct = null; if (campo && !(ct = campo.valor())) return; cerrar({ t: f.t.value, n: f.n.value.trim(), ct }); });
      });
      if (!datos || !datos.n) return;
      if (!juntos) { const j = await Datos.operacion('opJuntaGrupo', sel.map((l) => l.token)); if (!j || j.ok === false) throw new Error((j && j.error) || 'No se pudo juntar.'); marcados.clear(); }
      const id = crypto.randomUUID();
      let r = await Datos.operacion('opAgregaAlGrupo', sel[0].token, datos.t, datos.n, id, false, datos.ct);
      if (r && r.repetido) {
        if (!(await confirmar({ titulo: '¿Crear de todos modos?', texto: r.error, boton: 'Crear otro' }))) return cargar();
        r = await Datos.operacion('opAgregaAlGrupo', sel[0].token, datos.t, datos.n, id, true, datos.ct);
      }
      if (!r || !r.ok) throw new Error((r && r.error) || 'No se pudo agregar.');
      marcados.clear(); await cargar(); avisaContacto(r);
      mostrarMensajes(`Grupo ${r.codigo} (${r.total} personas)`, [...(r.grupo ? [{ nombre: 'Mensaje del grupo', msg: r.grupo.msg }] : []), ...r.personas]);
    } catch (e) { errorOp(e); await cargar(); }
  };
  // ---------- Contacto del grupo (encabezado) ----------
  const integrantes = (cod) => links.filter((l) => l.grupo === cod);
  /** «Contacto: Nombre · teléfono» (toca el teléfono para WhatsApp) o el botón para ponerlo. */
  const contactoCab = (cod) => {
    const cs = [...new Map(integrantes(cod).map((l) => contactoDe(l.nombre)).filter(Boolean).map((c) => [claveContacto(c.contacto) + c.whatsapp, c])).values()];
    if (!cs.length) return `<button type="button" class="boton chico fantasma" data-pon-contacto="${h(cod)}">${ic('mas')} Poner contacto</button>`;
    return `<span class="lk-contacto">Contacto: ${cs.map((c) => `<b>${h(c.contacto)}</b>${c.whatsapp ? ` <a target="_blank" rel="noopener" href="${linkWhatsApp(c.whatsapp)}">${h(c.whatsapp)}</a>` : ''}`).join(' / ')}</span>`;
  };
  const ponContacto = async (cod) => {
    const sel = integrantes(cod);
    let campo = null;
    const ct = await abrirDialogo(`
      <form id="dlg-c"><div class="dialogo-cab"><h2>Contacto del grupo ${h(cod)}</h2><p>Queda para las ${sel.length} personas.</p></div>
      <div class="dialogo-cuerpo" style="padding:0 1.2rem" data-contacto></div>
      <div class="dialogo-pie"><button type="button" class="boton fantasma" data-cerrar>Cancelar</button><button class="boton primario">Guardar</button></div></form>`,
    (d, cerrar) => { campo = campoContactoGrupo($('[data-contacto]', d), () => sel.map((l) => l.nombre)); $('#dlg-c', d).addEventListener('submit', (e) => { e.preventDefault(); const v = campo.valor(); if (v) cerrar(v); }); });
    if (!ct) return;
    try {
      for (const l of sel) if (claveContacto(l.nombre) !== claveContacto(ct.nombre)) await Datos.contactoGuardar({ solicitante: l.nombre, contacto: ct.nombre, whatsapp: ct.whatsapp });
      toast('Contacto guardado');
    } catch (e) { errorOp(e); }
    await cargaContactos(); pinta();
  };
  // ---------- Acciones para las personas marcadas ----------
  const elegidos = () => links.filter((l) => marcados.has(l.token));
  const ACC_LINK = {
    renovar: { t: 'Renovar links', boton: 'Renovar', nota: 'Quedan vigentes 60 días más, contados desde hoy.', vale: (l) => ['Activo', 'En proceso', 'Vencido'].includes(l.estado) },
    cancelar: { t: 'Cancelar links', boton: 'Cancelar links', nota: 'Ya no podrán entrar con su link. Se puede reactivar.', peligro: true, vale: (l) => ['Activo', 'En proceso'].includes(l.estado) },
    reactivar: { t: 'Reactivar links', boton: 'Reactivar', nota: '', vale: (l) => l.estado === 'Cancelado' },
    eliminar: { t: 'Eliminar links', boton: 'Eliminar', nota: 'No tienen carpeta ni fila en Trámites. No se puede deshacer.', peligro: true, vale: (l) => l.borrable },
  };
  /** Hace algo persona por persona; una falla no detiene a las demás. */
  const porCadaUno = async (sel, hacer) => {
    const fallos = []; let n = 0;
    for (const l of sel) {
      toast(`${++n} de ${sel.length}: ${l.nombre}`);
      try { const r = await hacer(l); if (r && r.ok === false) throw new Error(r.error || 'No se pudo.'); } catch (e) { fallos.push(`${l.nombre}: ${e.message || e}`); }
    }
    return fallos;
  };
  const terminaEnGrupo = async (total, fallos, texto) => {
    marcados.clear(); await cargar();
    if (fallos.length) await confirmarLista({ titulo: `${texto}: ${total - fallos.length} de ${total}`, lineas: fallos, nota: 'Esas no se cambiaron.', boton: 'Entendido' });
    else toast(`${texto}: ${total}`);
  };
  const accionMarcados = async (acc) => {
    const sel = elegidos();
    if (!sel.length) return;
    try {
      if (acc === 'copiar' || acc === 'alterno') {
        const t = sel.map((l) => `${l.nombre}: ${l.link}`).join('\n');
        return acc === 'copiar' ? copiarTexto(t, `${sel.length} links copiados`) : copiarAlterno(t, `${sel.length} links alternos copiados`);
      }
      if (acc === 'agregar') return agregarAlGrupo(sel);
      if (acc === 'tramite') {
        if (!loginOp) loginOp = await Datos.operacion('opLogin');
        const t = await pedirValor({ titulo: `Cambiar de trámite (${sel.length})`, texto: 'A cada persona se le crea un link nuevo del trámite correcto y se borra el equivocado.', etiqueta: 'Trámite correcto', opciones: loginOp.tramites.map((x) => ({ v: x, t: x })), boton: 'Revisar' });
        if (!t) return;
        const listos = [], no = await porCadaUno(sel, async (l) => { const p = await Datos.operacion('opCambiaTramite', l.token, t, false); if (!p || !p.preview) throw new Error((p && p.error) || 'No se puede.'); listos.push(l); });
        if (!listos.length) return confirmarLista({ titulo: 'Ninguna se puede cambiar', lineas: no, boton: 'Entendido' });
        if (!(await confirmarLista({ titulo: `¿Cambiar a «${t}» a ${listos.length} persona(s)?`, lineas: listos.map((l) => `${l.nombre} · ${l.pais}`), nota: 'Lo escrito en Trámites, sus respuestas, documentos y casos se conservan. Hay que mandarles su link nuevo.' + (no.length ? '\n\nNo se cambian:\n' + no.join('\n') : ''), boton: 'Cambiar' }))) return;
        const nuevos = [], fallos = await porCadaUno(listos, async (l) => { const r = await Datos.operacion('opCambiaTramite', l.token, t, true); if (r && r.personas) nuevos.push(...r.personas); if (r && /NO borré|no pude borrar/.test(r.msg || '')) throw new Error(r.msg); return r; });
        await terminaEnGrupo(listos.length, fallos, 'Trámite cambiado');
        if (nuevos.length) mostrarMensajes('Links nuevos', nuevos);
        return;
      }
      if (acc === 'borrar') {
        const previas = [], no = await porCadaUno(sel, async (l) => { const p = await Datos.operacion('opBorraPersona', l.token, false); previas.push({ l, p }); });
        if (!previas.length) return confirmarLista({ titulo: 'No se puede borrar', lineas: no, boton: 'Entendido' });
        const lineas = previas.map(({ p }) => [`${p.nombre} (${p.pais})`,
          p.tramitesConDatos ? 'CON pagos y notas en Trámites' : '', p.avance ? 'formulario a medias' : '', p.casosTableros && p.casosTableros.length ? 'casos: ' + p.casosTableros.join(', ') : '', p.esPrueba ? '' : '⚠ no parece prueba'].filter(Boolean).join(' · '));
        if (!(await confirmarLista({ titulo: `Borrar definitivamente a ${previas.length} persona(s)`, lineas, nota: 'Se borran su link, respuestas, fila de Trámites y casos. Sus archivos guardados en la app no se borran. Esto NO se puede deshacer.' + (no.length ? '\n\nNo se borran:\n' + no.join('\n') : ''), boton: 'Borrar', peligro: true }))) return;
        const fallos = await porCadaUno(previas.map((x) => x.l), async (l) => { const r = await Datos.operacion('opBorraPersona', l.token, true); if (r && r.fallos && r.fallos.length) throw new Error('no se pudo ' + r.fallos.join('; ')); return r; });
        return terminaEnGrupo(previas.length, fallos, 'Borradas');
      }
      const a = ACC_LINK[acc], si = sel.filter(a.vale), no = sel.length - si.length;
      if (!(await confirmarLista({ titulo: `¿${a.t} (${si.length})?`, lineas: si.map((l) => `${l.nombre} · ${l.pais}`), nota: a.nota + (no ? `\n${no} de las marcadas no aplican y se quedan igual.` : ''), boton: a.boton, peligro: !!a.peligro }))) return;
      const fallos = await porCadaUno(si, (l) => Datos.operacion('opEnlaceAccion', l.token, acc));
      await terminaEnGrupo(si.length, fallos, a.t);
    } catch (e) { errorOp(e); await cargar(); }
  };
  const menuMarcados = () => {
    const sel = elegidos(), n = sel.length;
    const op = [['agregar', 'Agregar personas al grupo', n], ['copiar', 'Copiar links', n], ['alterno', 'Copiar links alternos', n],
      ...Object.entries(ACC_LINK).map(([k, a]) => [k, a.t, sel.filter(a.vale).length]),
      ...(admin ? [['tramite', 'Cambiar de trámite', n]] : []), ['borrar', 'Borrar a las personas', n]].filter((x) => x[2]);
    return op.map(([k, t, c]) => `<button class="boton chico ${k === 'borrar' || k === 'eliminar' ? 'peligro' : 'fantasma'}" data-masivo="${k}">${t}${c < n ? ` <small>(${c})</small>` : ''}</button>`).join('');
  };
  const pinta = () => {
    const q = consultaBusca(uiOp.linkTexto);
    const cuenta = { todos: 0, sin: 0, recibido: 0, vencido: 0, cancelado: 0 };
    links.forEach((l) => { cuenta.todos++; cuenta[catLink(l)]++; });
    const FILTROS = [['Todos', 'Todos', 'todos'], ['Sin enviar', 'Sin enviar', 'sin'], ['Recibidos', 'Formulario recibido', 'recibido'], ['Vencidos', 'Vencidos', 'vencido'], ['Cancelados', 'Cancelados', 'cancelado']];
    if (!FILTROS.some((f) => f[0] === uiOp.linkEstado)) uiOp.linkEstado = 'Todos';
    $('#l-estado').innerHTML = FILTROS.map(([k, t, c]) => `<button data-e="${k}" class="${k === uiOp.linkEstado ? 'activo' : ''}">${t} <small>${cuenta[c]}</small></button>`).join('');
    $$('#l-estado button').forEach((x) => x.addEventListener('click', () => { uiOp.linkEstado = x.dataset.e; uiOp.linkPagina = 1; pinta(); }));
    const cat = (FILTROS.find((f) => f[0] === uiOp.linkEstado) || FILTROS[0])[2];
    const orden = { recientes: null, antiguos: (x, y) => y._n - x._n, vence: (x, y) => (fechaMX(x.vence) || '9999').localeCompare(fechaMX(y.vence) || '9999'), az: (x, y) => cmpTexto(x.nombre, y.nombre), za: (x, y) => cmpTexto(y.nombre, x.nombre), pais: (x, y) => cmpTexto(x.pais, y.pais) || cmpTexto(x.nombre, y.nombre) }[uiOp.linkOrden];
    const todas = links.filter((l) => cat === 'todos' || catLink(l) === cat).filter((l) => coincide(`${l.nombre} ${l.pais} ${l.grupo}`, q));
    if (orden) todas.sort(orden);
    $('#l-cuenta').textContent = `${todas.length} ${todas.length === 1 ? 'link' : 'links'}`;
    const POR = 25, paginas = Math.max(1, Math.ceil(todas.length / POR)); if (uiOp.linkPagina > paginas) uiOp.linkPagina = paginas;
    const lista = juntaPorGrupo(todas, claveGrupoLink).slice((uiOp.linkPagina - 1) * POR, uiOp.linkPagina * POR);
    const fila = (l, i, enMarco) => {
      const c = catLink(l), d = diasVence(l), clase = c === 'sin' ? 'activo' : c === 'recibido' ? 'usado' : c === 'vencido' ? 'malo' : '';
      const sit = { sin: l.estado === 'En proceso' ? 'Ya empezó a llenarlo' : 'Aún no lo abre', recibido: l.estado === 'Faltan archivos' ? 'Formulario recibido · faltan archivos' : 'Formulario recibido', vencido: 'Link vencido', cancelado: 'Link cancelado' }[c];
      const plazo = c === 'sin' && l.vence ? (d !== null && d <= 0 ? `<span class="urg">Vence hoy</span>` : `<span class="${d !== null && d <= 2 ? 'urg' : ''}">Vence ${d !== null && d <= 60 ? `en ${d} ${d === 1 ? 'día' : 'días'}` : 'el ' + h(l.vence)}</span>`) : c === 'vencido' && l.vence ? `<span class="mal">Venció el ${h(l.vence)}</span>` : '';
      const menu = [`<button class="boton chico fantasma" data-alt="${i}" title="Si el link principal no le abre">Copiar link alterno</button>`,
        l.estado === 'Activo' || l.estado === 'En proceso' ? `<button class="boton chico fantasma" data-acc="cancelar" data-i="${i}">Cancelar link</button>` : '',
        ['Activo', 'En proceso'].includes(l.estado) ? `<button class="boton chico fantasma" data-acc="renovar" data-i="${i}" title="Le da 60 días más desde hoy">Renovar link</button>` : '',
        l.estado === 'Cancelado' ? `<button class="boton chico fantasma" data-acc="reactivar" data-i="${i}">Reactivar link</button>` : '',
        l.estado !== 'Cancelado' ? `<button class="boton chico fantasma" data-suma="${i}">Agregar personas al grupo</button>` : '',
        `<button class="boton chico fantasma" data-mas="${i}">Más acciones…</button>`,
        l.borrable ? `<button class="boton chico peligro" data-acc="eliminar" data-i="${i}">${ic('basura')} Eliminar link</button>` : ''].join('');
      return `<div class="lk-fila ${clase}"><span class="lk-punto" aria-hidden="true"></span>
        <div class="lk-dato"><div class="lk-nombre"><input type="checkbox" class="marca-link" data-t="${h(l.token)}" ${marcados.has(l.token) ? 'checked' : ''} aria-label="Marcar a ${h(l.nombre || 'esta persona')}">${l.nombre ? `<a href="${h(hrefPersona(l.nombre))}">${h(l.nombre)}</a>` : '<b>sin nombre</b>'}<small class="tenue">${enMarco ? '' : h(l.pais)}${l.tipo && l.tipo !== 'Nuevo' ? ' · ' + h(l.tipo) : ''}</small></div>
          <div class="lk-meta"><span>${sit}</span>${plazo}</div>
          ${(() => { const k = casoDeLink(casosL, l); if (!k) return ''; const ab = k.estado === 'Abierto', resp = ab ? pasoDe(k).resp : '';
            return `<div class="lk-meta">${resp ? `<span class="pildora${tocaA(resp, yosL) ? ' mio' : ''}" title="Le toca el paso «${h(pasoDe(k).que)}» del caso ${h(k.id)}">${ic('personas')}${h(resp)}</span>` : ''}<a href="#caso/${h(k.id)}" title="Abrir el caso ${h(k.id)}">${ab ? `Paso ${k.paso + 1} de ${k.pasos.length}: ${h(pasoDe(k).que)}` : `Caso ${h(String(k.estado).toLowerCase())}`}</a></div>`; })()}
          ${(l.dup && l.dup.length) || l.avance || l.aut ? `<div class="lk-meta">${l.dup && l.dup.length ? `<span class="pildora ambar">Tiene otro link del mismo trámite (…${h(l.dup.map((o) => o.ult).join(', …'))})</span>` : ''}${l.avance ? `<span class="pildora ambar">Avance de ${h(l.avance.nombre)}</span>` : ''}${l.aut ? `<span>${h(l.aut)}</span>` : ''}</div>` : ''}</div>
        <div class="lk-acc"><button class="boton chico" data-copiar="${i}" title="Copiar link">${ic('copiar')} Copiar link</button>
          ${l.estado === 'Vencido' ? `<button class="boton chico primario" data-acc="renovar" data-i="${i}" title="Le da 60 días más desde hoy">${ic('reloj')} Renovar link</button>` : ''}<details class="menu-mas lk-menu"><summary class="boton chico fantasma" title="Más acciones" aria-label="Más acciones de ${h(l.nombre || 'este link')}">⋯</summary><div class="menu-mas-lista">${menu}</div></details></div></div>`;
    };
    // las personas de un mismo grupo van juntas en un marco, con el link del grupo arriba
    const bloques = []; lista.forEach((l, i) => { const ult = bloques[bloques.length - 1]; if (l.grupo && ult && claveGrupoLink(ult.items[0][0]) === claveGrupoLink(l)) ult.items.push([l, i]); else bloques.push({ grupo: l.grupo, items: [[l, i]] }); });
    const html = bloques.map((b) => b.grupo && b.items.length > 1
      ? `<div class="lk-grupo"><div class="lk-grupo-cab"><span>${chipGrupo(b.grupo)} <small>${b.items.length} personas · ${h([...new Set(b.items.map(([x]) => x.pais))].join(' / '))}</small> ${contactoCab(b.grupo)}</span><span class="acciones">${b.items[0][0].estado !== 'Cancelado' ? `<button class="boton chico" data-suma="${b.items[0][1]}">${ic('mas')} Agregar personas</button>` : ''}${b.items[0][0].gl ? `<button class="boton chico primario" data-grupo="${b.items[0][1]}">${ic('personas')} Copiar link del grupo</button>` : ''}</span></div>${b.items.map(([l, i]) => fila(l, i, true)).join('')}</div>`
      : b.items.map(([l, i]) => fila(l, i, false)).join('')).join('');
    $('#lista-links').innerHTML = `<div class="acciones" style="margin-bottom:.6rem">${admin ? `<button class="boton chico" id="juntar" disabled>${ic('personas')} Juntar en un grupo <small id="n-marcados"></small></button>` : ''}<details class="menu-mas lk-menu lk-masivo" id="masivo" hidden><summary class="boton chico">Acciones ▾</summary><div class="menu-mas-lista" id="masivo-lista"></div></details><span class="tenue chico">${admin ? 'Marca personas para juntarlas o hacer algo con todas.' : 'Marca personas para hacer algo con todas.'}</span></div>` +
      (lista.length ? `<div class="lk-lista">${html}</div>${paginas > 1 ? `<div class="acciones" style="padding:.8rem;justify-content:center"><button class="boton chico" id="l-ant" ${uiOp.linkPagina <= 1 ? 'disabled' : ''}>Anterior</button><span class="tenue chico">Página ${uiOp.linkPagina} de ${paginas} · ${todas.length} links</span><button class="boton chico" id="l-sig" ${uiOp.linkPagina >= paginas ? 'disabled' : ''}>Siguiente</button></div>` : ''}`
        : `<section class="tarjeta"><div class="vacio">${ic('check')}<div>${links.length ? 'Ningún link coincide. Cambia el filtro o la búsqueda.' : 'Todavía no hay links. Crea el primero con el panel de la izquierda.'}</div></div></section>`);
    $$('#lista-links .menu-mas button').forEach((x) => x.addEventListener('click', () => x.closest('details').removeAttribute('open')));
    const nMarcados = () => {
      const sel = elegidos(), n = sel.length;
      if (!$('#masivo')) return;
      if ($('#juntar')) { $('#juntar').disabled = n < 2 || sel.some((l) => l.estado === 'Cancelado'); $('#n-marcados').textContent = n ? `(${n})` : ''; }
      $('#masivo').hidden = !n; if (!n) $('#masivo').open = false;
      $('#masivo-lista').innerHTML = menuMarcados();
      $$('#masivo-lista [data-masivo]').forEach((x) => x.addEventListener('click', () => { $('#masivo').open = false; accionMarcados(x.dataset.masivo); }));
    };
    $$('#lista-links .marca-link').forEach((c) => c.addEventListener('change', () => { c.checked ? marcados.add(c.dataset.t) : marcados.delete(c.dataset.t); nMarcados(); }));
    nMarcados();
    $('#l-ant')?.addEventListener('click', () => { uiOp.linkPagina--; pinta(); });
    $('#l-sig')?.addEventListener('click', () => { uiOp.linkPagina++; pinta(); });
    $('#juntar')?.addEventListener('click', async (e) => {
      const sel = elegidos();
      let campo = null;
      await cargaContactos();
      const previo = sel.map((l) => contactoDe(l.nombre)).find(Boolean);
      const ok = await abrirDialogo(`
        <form id="dlg-j"><div class="dialogo-cab"><h2>¿Juntar a ${sel.length} personas en un grupo?</h2><p>Quedan con un link de grupo para ver la lista y llenar cada quien su formulario.</p></div>
        <div class="dialogo-cuerpo pila" style="padding:0 1.2rem;gap:.6rem"><ul class="chico" style="margin:0;padding-left:1.1rem">${sel.map((l) => `<li>${h(l.nombre)} · ${h(l.pais)}</li>`).join('')}</ul>${previo ? `<p class="chico tenue" style="margin:0">Hoy hay un contacto guardado: ${h(previo.contacto)} ${h(previo.whatsapp || '')}. El que elijas queda para todos.</p>` : ''}<div data-contacto></div></div>
        <div class="dialogo-pie"><button type="button" class="boton fantasma" data-cerrar>Cancelar</button><button class="boton primario">Juntar</button></div></form>`,
      (d, cerrar) => { campo = campoContactoGrupo($('[data-contacto]', d), () => sel.map((l) => l.nombre)); $('#dlg-j', d).addEventListener('submit', (ev) => { ev.preventDefault(); const ct = campo.valor(); if (ct) cerrar(ct); }); });
      if (!ok) return;
      e.target.disabled = true;
      try {
        const r = await Datos.operacion('opJuntaGrupo', [...marcados], ok);
        if (!r || r.ok === false) throw new Error((r && r.error) || 'No se pudo juntar.');
        avisaContacto(r);
        marcados.clear(); await cargar();
        mostrarMensajes(`Grupo ${r.codigo} (${r.total} personas)`, [{ nombre: 'Mensaje del grupo', msg: r.msg || r.link }]);
      } catch (err) { errorOp(err); e.target.disabled = false; }
    });
    $$('#lista-links [data-pon-contacto]').forEach((b) => b.addEventListener('click', () => ponContacto(b.dataset.ponContacto)));
    $$('#lista-links [data-suma]').forEach((b) => b.addEventListener('click', () => agregarAlGrupo([lista[b.dataset.suma]])));
    $$('#lista-links [data-mas]').forEach((b) => b.addEventListener('click', () => masAcciones(lista[b.dataset.mas])));
    $$('#lista-links [data-copiar]').forEach((b) => b.addEventListener('click', () => copiarTexto(lista[b.dataset.copiar].link, 'Link copiado')));
    $$('#lista-links [data-alt]').forEach((b) => b.addEventListener('click', () => copiarAlterno(lista[b.dataset.alt].link)));
    $$('#lista-links [data-grupo]').forEach((b) => b.addEventListener('click', () => copiarTexto(lista[b.dataset.grupo].gl, 'Link del grupo copiado')));
    $$('#lista-links [data-acc]').forEach((b) => b.addEventListener('click', async () => {
      const l = lista[b.dataset.i]; const acc = b.dataset.acc;
      const textos = { cancelar: ['¿Cancelar este link?', 'La persona ya no podrá entrar con él. Se puede reactivar.'], reactivar: ['¿Reactivar este link?', ''], renovar: ['¿Renovar este link?', 'Quedará vigente 60 días más, contados desde hoy.'], eliminar: ['¿Eliminar este link?', 'No tiene carpeta ni fila en Trámites. No se puede deshacer.'] }[acc];
      if (!(await confirmar({ titulo: textos[0], texto: `${l.nombre} · ${l.pais}. ${textos[1]}`, boton: acc[0].toUpperCase() + acc.slice(1), peligro: acc !== 'reactivar' && acc !== 'renovar' }))) return;
      b.disabled = true;
      try { const r = await Datos.operacion('opEnlaceAccion', l.token, acc); toast(r.msg || 'Listo'); await cargar(); } catch (e) { errorOp(e); b.disabled = false; }
    }));
  };
  $('#l-exporta')?.addEventListener('click', (e) => { e.preventDefault(); descargarCSV('Links creados', [['Nombre', 'Trámite', 'Estado', 'Vence', 'Grupo', 'Link'], ...links.map((x) => [x.nombre, x.pais, x.estado, x.vence, x.grupo, x.link])]); });
  const cargar = async () => { try { await cargaContactos(); await leerOp('opEnlaces', [], (d) => { links = d; links.forEach((l, n) => { l._n = n; }); pinta(); }); } catch (e) { $('#lista-links').innerHTML = `<div class="vacio">${h(e.message)}</div>`; } };
  $('#l-buscar').addEventListener('input', (e) => { uiOp.linkTexto = e.target.value; uiOp.linkPagina = 1; pinta(); });
  $('#l-orden').addEventListener('change', (e) => { uiOp.linkOrden = e.target.value; uiOp.linkPagina = 1; pinta(); });
  cargar();

  // Crear (con el mismo aviso de repetidos que Operación; el id evita crear dos veces si se reintenta)
  let idOp = crypto.randomUUID();
  // Desde dos nombres ya hay grupo: se pregunta quién es su contacto
  const contactoCrear = campoContactoGrupo($('#crear-contacto'), () => nombresEscritos($('#f-crear').nombres.value));
  const veContacto = () => { const hay = nombresEscritos($('#f-crear').nombres.value).length > 1; $('#crear-contacto').hidden = !hay; contactoCrear.refresca(); };
  $('#f-crear').nombres.addEventListener('input', veContacto);
  $('#f-crear').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target; const boton = $('#crear');
    if (!f.tramite.value) return toast('Elige el trámite', 'error');
    let ct = null;
    if (nombresEscritos(f.nombres.value).length > 1 && !(ct = contactoCrear.valor())) return;
    boton.disabled = true;
    try {
      let r = await Datos.operacion('opCrear', f.tramite.value, f.nombres.value, idOp, false, ct);
      if (r && r.repetido) {
        if (!(await confirmar({ titulo: '¿Crear de todos modos?', texto: r.error, boton: 'Crear otro' }))) return;
        r = await Datos.operacion('opCrear', f.tramite.value, f.nombres.value, idOp, true, ct);
      }
      if (!r || !r.ok) throw new Error((r && r.error) || 'No se pudo crear.');
      idOp = crypto.randomUUID(); f.nombres.value = ''; contactoCrear.limpia(); $('#crear-contacto').hidden = true;
      const msgs = [...(r.grupo ? [{ nombre: `Grupo ${r.codigo} (${r.personas.length} personas)`, link: r.grupo.link, msg: r.grupo.msg }] : []), ...r.personas];
      $('#creados').innerHTML = `<div class="pila" style="gap:.5rem">${msgs.map((p, i) => `<div class="tarjeta" style="padding:.7rem .9rem">
          <b>${h(p.nombre)}</b>${mensajePlegable('link', `Mensaje para ${p.nombre}`, p.msg, `<p class="chico" style="white-space:pre-wrap;margin:.3rem 0">${h(p.msg)}</p>`)}
          <div class="acciones"><button type="button" class="boton chico" data-m="${i}">${ic('copiar')} Copiar mensaje</button><button type="button" class="boton chico fantasma" data-l="${i}">Copiar link</button><button type="button" class="boton chico fantasma" data-la="${i}" title="Mensaje con el link alterno, si el principal no le abre">Mensaje con link alterno</button></div></div>`).join('')}</div>`;
      $$('#creados [data-m]').forEach((b) => b.addEventListener('click', () => copiarTexto(msgs[b.dataset.m].msg, 'Mensaje copiado')));
      $$('#creados [data-la]').forEach((b) => b.addEventListener('click', () => copiarAlterno(msgs[b.dataset.la].msg, 'Mensaje con link alterno copiado')));
      $$('#creados [data-l]').forEach((b) => b.addEventListener('click', () => copiarTexto(msgs[b.dataset.l].link, 'Link copiado')));
      toast(`${r.personas.length} link(s) creado(s)`);
      avisaContacto(r);
      cargar();
    } catch (err) { errorOp(err); } finally { boton.disabled = false; }
  });
}

// ---------- Trámites (pestaña «Trámites» de Operación) ----------
async function vistaTramites(buscar, ajustes) {
  if (buscar) { uiOp.tramQ = buscar; uiOp.tramPais = ''; uiOp.tramEstatus = ''; uiOp.tramPagina = 1; history.replaceState(null, '', '#tramites'); }
  titulo(['Trámites']);
  const casos = await Datos.listar('casos');
  const casoDe = (idOp) => casos.find((k) => k.operacionId === idOp);
  main().innerHTML = `
    <div class="pagina-cab"><div><h1>Trámites</h1><p>Cada persona con su estatus y notas.</p></div>
      ${esAdmin(ajustes.rol) ? `<div class="acciones"><button class="boton" id="t-exporta">${ic('bajar')} Exportar</button><button class="boton" id="ver-borrados">${ic('renovar')} Borrados</button></div>` : ''}</div>
    <div class="herramientas">
      <div class="campo-busqueda">${ic('buscar')}<input id="t-buscar" type="search" placeholder="Nombre, contacto, país, grupo o ID" value="${h(uiOp.tramQ)}"></div>
      <select id="t-pais" style="width:auto"><option value="">Todos los países</option></select>
      <select id="t-estatus" style="width:auto"><option value="">Todos los estatus</option></select>
      <div class="segmentos" id="t-vista" role="group" aria-label="Tipo de vista"><button data-v="tabla" title="Tabla">${ic('lista')} Tabla</button><button data-v="tarjetas" title="Tarjetas">${ic('tablero')} Tarjetas</button></div>
    </div>
    <div id="t-lote"></div>
    <section class="tarjeta" id="tabla-tram"><div class="vacio">Cargando Trámites…</div></section>`;
  let r = null;
  const marcadas = uiOp.tramMarca || (uiOp.tramMarca = new Map()); // varias personas (aunque estén en otras páginas) para cambiarles el estatus juntas
  const llaveT = (t) => t.fila + '|' + t.nombre;
  const cargar = async () => {
    const f = { q: uiOp.tramQ, pais: uiOp.tramPais, estatus: uiOp.tramEstatus, pagina: uiOp.tramPagina };
    // Una respuesta vieja (de antes de escribir o cambiar el filtro) no debe repintar: al soltar el foco borraba la búsqueda.
    const vigente = () => f.q === uiOp.tramQ && f.pais === uiOp.tramPais && f.estatus === uiOp.tramEstatus && f.pagina === uiOp.tramPagina;
    const cb = consultaBusca(f.q), desorden = cb.pals.length > 1;
    try { await leerOp('opTramites', [desorden ? { ...f, q: _largaDe(cb), pagina: 1, todo: true } : f], (d) => { if (!vigente()) return; r = desorden ? recortaDesorden(d, cb, f.pagina, 30, (x) => `${x.nombre} ${x.pais} ${x.grupo} ${x.id}`) : d; pintaTodo(); }); } catch (e) { $('#tabla-tram').innerHTML = `<div class="vacio">${h(e.message)}</div>`; }
  };
  $$('#t-vista [data-v]').forEach((b) => b.addEventListener('click', () => { uiOp.tramVista = b.dataset.v; try { localStorage.setItem('tfms-tram-vista', b.dataset.v); } catch (e) { /* sin almacenamiento */ } if (r) pinta(); }));
  if (!uiOp.tramVista) { try { uiOp.tramVista = localStorage.getItem('tfms-tram-vista') || 'tabla'; } catch (e) { uiOp.tramVista = 'tabla'; } }
  const pintaTodo = () => {
    const opciones = (lista, sel, todos) => `<option value="">${todos}</option>` + lista.map((x) => `<option value="${h(x.v)}" ${x.v === sel ? 'selected' : ''}>${h(x.v)} (${x.n})</option>`).join('');
    $('#t-pais').innerHTML = opciones(r.paises || [], uiOp.tramPais, 'Todos los países');
    $('#t-estatus').innerHTML = opciones(r.estatus || [], uiOp.tramEstatus, 'Todos los estatus');
    pinta();
  };
  // Etiquetas de Trámites: a quién le toca el paso del caso (como en Casos) y cómo va el link del formulario (como en Seguimiento).
  const yosT = misNombres(ajustes);
  let enlPorToken = {}, enlPorNombre = {};
  const mismoPais = (a, b) => { const x = normal(a || ''), y = normal(b || ''); return !!x && !!y && (x.includes(y) || y.includes(x)); };
  const ETQ_LINK = { 'Activo': ['Aún no lo abre', ''], 'En proceso': ['Ya empezó a llenarlo', ' mio'], 'Vencido': ['Link vencido', ' rojo'], 'Formulario recibido': ['Formulario recibido', ' mio'], 'Completo': ['Formulario recibido', ' mio'], 'Faltan archivos': ['Formulario recibido · faltan archivos', ' ambar'], 'Cancelado': ['Link cancelado', ' rojo'] };
  const etiquetasT = (t, k) => {
    // Si Trámites no trae el caso o el token (en la versión Supabase no siempre vienen), se buscan por nombre y país.
    const nom = normal(t.nombre || '');
    if (!k) { const cs = casos.filter((c) => c.estado === 'Abierto' && normal(c.cliente || '') === nom); k = cs.find((c) => mismoPais(c.tramite, t.pais)) || cs[0]; }
    const est = (t.token && enlPorToken[t.token]) || ((enlPorNombre[nom] || []).find((x) => mismoPais(x.pais, t.pais)) || (enlPorNombre[nom] || [])[0] || {}).estado;
    const resp = k && k.estado === 'Abierto' ? pasoDe(k).resp : '', en = est ? (ETQ_LINK[est] || [est, '']) : null;
    return `${resp ? `<span class="pildora${tocaA(resp, yosT) ? ' mio' : ''}" title="Le toca el paso «${h(pasoDe(k).que)}» del caso ${h(k.id)}">${ic('personas')}${h(resp)}</span>` : ''}${en ? `<span class="pildora${en[1]}">${h(en[0])}</span>` : ''}`;
  };
  leerOp('opEnlaces', [], (l) => { enlPorToken = {}; enlPorNombre = {}; (l || []).forEach((x) => { if (x.token) enlPorToken[x.token] = x.estado; const n = normal(x.nombre || ''); if (n) (enlPorNombre[n] = enlPorNombre[n] || []).push({ pais: x.pais, estado: x.estado }); }); if (r) pinta(); }).catch(() => {});
  const etiquetaEstatusOp = (e) => `<span class="etq etq-neutro">${h(e || '(sin estatus)')}</span>`;
  const pinta = () => {
    const filas = r.filas || [];
    const pieza = (t, i) => { const k = t.caso && casoDe(t.caso.id); return {
      persona: `<label style="display:inline-flex;gap:.4rem;align-items:center;cursor:pointer"><input type="checkbox" data-marca="${i}" ${marcadas.has(llaveT(t)) ? 'checked' : ''} style="width:auto"><b class="tr-nombre">${h(t.nombre)}</b></label>${t.contacto ? ` <small class="tenue">(${h(textoContacto(t.contacto))})</small>` : ''}${(t.contactoDe || []).length ? `<br><small class="tenue">Es contacto de ${h(t.contactoDe.join(', '))}</small>` : ''}<br><span class="pildora tr-pais">${h(t.pais)}</span>${t.grupo ? ' ' + chipGrupo(t.grupo) : ''}
          <div class="acciones" style="margin-top:.3rem;flex-wrap:wrap"><a class="boton chico" href="${h(hrefPersona(t.nombre))}">${ic('info')} Ficha</a>${t.token ? `<a class="boton chico fantasma" href="#ficha/${h(t.token)}">Respuestas</a>` : ''}${r.admin ? `<details class="menu-mas"><summary class="boton chico fantasma" title="Más acciones" aria-label="Más acciones">⋯</summary><div class="menu-mas-lista"><button class="boton chico peligro" data-borra="${i}">${ic('basura')} Borrar de Trámites</button></div></details>` : ''}${t.gl ? `<button class="boton chico fantasma" data-gl="${i}">Link del grupo</button>` : ''}</div>
          ${r.admin && (t.pago || t.monto) ? `<small class="tenue">Pago: ${h(t.pago || '')} ${t.monto ? '$' + h(t.monto) : ''}</small>` : ''}${t.aut ? `<br><small class="tenue">${h(t.aut)}</small>` : ''}`,
      etq: etiquetasT(t, k),
      est: (t.caso ? `${etiquetaEstatusOp(t.estatus)}<br><small class="tenue">Lo lleva el caso${k ? ` <a href="#caso/${h(k.id)}">${h(k.id)}</a>` : ` ${h(t.caso.id)}`}: avánzalo ahí.</small>` : `<select data-est="${i}" style="width:auto">${ESTATUS_OP.concat(ESTATUS_OP.includes(t.estatus) ? [] : [t.estatus]).map((e) => `<option ${e === t.estatus ? 'selected' : ''}>${h(e)}</option>`).join('')}</select>`),
      id: `<input type="text" data-idc="${i}" value="${h(t.id || '')}" maxlength="200" placeholder="ID o correo" aria-label="ID / correo" autocomplete="off" style="min-width:11rem">`,
      notas: `<textarea data-notas="${i}" rows="2" style="min-width:14rem">${h(t.notas || '')}</textarea>`,
      caso: `${k ? `<a href="#caso/${h(k.id)}">${h(k.id)}</a><br><small class="tenue">${h(k.estado === 'Abierto' ? pasoDe(k).que : k.estado)}</small>` : t.caso ? `<small class="tenue">${h(t.caso.id)}</small>` : ''}` }; };
    const vista = uiOp.tramVista === 'tarjetas' ? 'tarjetas' : 'tabla';
    $$('#t-vista [data-v]').forEach((b) => b.classList.toggle('activo', b.dataset.v === vista));
    $('#tabla-tram').innerHTML = (filas.length ? (vista === 'tarjetas'
      ? `<div class="tram-tarjetas">${filas.map((t, i) => { const p = pieza(t, i); return `<article class="tram-tarjeta"><div class="tram-t-cab">${p.persona}</div>${p.etq ? `<div class="tram-etqs">${p.etq}</div>` : ''}
          <div class="tram-t-campos"><label>Estatus${p.est}</label><label>ID / correo${p.id}</label><label class="ancho">Notas${p.notas}</label></div>
          ${p.caso ? `<div class="tram-t-caso tenue chico">Caso: ${p.caso}</div>` : ''}</article>`; }).join('')}</div>`
      : `<div class="tabla-envoltura"><table class="tabla-movil tabla-tram"><thead><tr><th>Persona</th><th>Estatus</th><th>ID / correo</th><th>Notas</th><th>Caso</th></tr></thead><tbody>
      ${filas.map((t, i) => { const p = pieza(t, i); return `<tr><td>${p.persona}</td><td>${p.etq ? `<div class="tram-etqs">${p.etq}</div>` : ''}${p.est}</td><td class="ancha">${p.id}</td><td class="ancha">${p.notas}</td><td>${p.caso}</td></tr>`; }).join('')}
      </tbody></table></div>`) : '')
      + (filas.length ? `${r.paginas > 1 ? `<div class="acciones" style="padding:.8rem;justify-content:center"><button class="boton chico" id="t-ant" ${r.pagina <= 1 ? 'disabled' : ''}>Anterior</button><span class="tenue chico">Página ${r.pagina} de ${r.paginas} · ${r.total} personas</span><button class="boton chico" id="t-sig" ${r.pagina >= r.paginas ? 'disabled' : ''}>Siguiente</button></div>` : ''}` : `<div class="vacio">${ic('check')}<div>Nadie con este filtro.</div></div>`);
    const guardar = async (t, campo, valor, el) => {
      const antes = t[campo] || '';
      if (valor === antes) return;
      el.disabled = true;
      try {
        await guardaTramite({ fila: t.fila, nombre: t.nombre, pais: t.pais, cid: t.cid, antes }, campo, valor);
        t[campo] = valor; toast('Guardado');
      } catch (e) { errorOp(e); if ('actual' in e) t[campo] = e.actual; el.value = t[campo] || ''; } finally { el.disabled = false; }
    };
    $$('#tabla-tram [data-est]').forEach((s) => s.addEventListener('change', () => guardar(r.filas[s.dataset.est], 'estatus', s.value, s)));
    $$('#tabla-tram [data-notas]').forEach((a) => a.addEventListener('blur', () => guardar(r.filas[a.dataset.notas], 'notas', a.value.trim(), a)));
    $$('#tabla-tram [data-idc]').forEach((c) => c.addEventListener('blur', () => guardar(r.filas[c.dataset.idc], 'id', c.value.trim(), c)));
    $$('#tabla-tram [data-borra]').forEach((b) => b.addEventListener('click', async () => {
      const t = r.filas[b.dataset.borra];
      if (!(await confirmarLista({ titulo: `¿Borrar a ${t.nombre} de Trámites?`, lineas: [`${t.pais}${t.estatus ? ' · ' + t.estatus : ''}`], nota: 'Se borra su fila de Trámites (queda en «Borrados» para recuperarla). Sus archivos guardados en la app no se borran.', boton: 'Borrar', peligro: true }))) return;
      b.disabled = true;
      try { const z = await Datos.operacion('opTramitesBorra', { idOp: 'b' + Date.now() + Math.random().toString(36).slice(2, 8), fila: t.fila, nombre: t.nombre, pais: t.pais }); toast('Persona borrada de Trámites'); cargar(); }
      catch (e) { errorOp(e); b.disabled = false; }
    }));
    $$('#tabla-tram [data-marca]').forEach((c) => c.addEventListener('change', () => { const t = r.filas[c.dataset.marca]; if (c.checked) marcadas.set(llaveT(t), t); else marcadas.delete(llaveT(t)); pintaLote(); }));
    pintaLote();
    $$('#tabla-tram [data-gl]').forEach((b) => b.addEventListener('click', () => copiarTexto(r.filas[b.dataset.gl].gl, 'Link del grupo copiado')));
    $('#t-ant')?.addEventListener('click', () => { uiOp.tramPagina--; cargar(); });
    $('#t-sig')?.addEventListener('click', () => { uiOp.tramPagina++; cargar(); });
  };
  // Lote: cambiar el estatus de todas las marcadas (opTramitesGuardaLote, como «Cambiar estatus a…» de Operación).
  const pintaLote = () => {
    const el = $('#t-lote');
    if (!marcadas.size) { el.innerHTML = ''; return; }
    el.innerHTML = `<section class="tarjeta" style="padding:.6rem .9rem;margin-bottom:.7rem;display:flex;gap:.6rem;flex-wrap:wrap;align-items:center"><b>${marcadas.size} ${marcadas.size === 1 ? 'persona marcada' : 'personas marcadas'}</b>
      <select id="lote-est" style="width:auto"><option value="">Cambiar estatus a…</option>${ESTATUS_OP.map((e) => `<option>${h(e)}</option>`).join('')}</select>
      <button class="boton chico" id="lote-pag">Marcar las de esta página</button><button class="boton chico fantasma" id="lote-no">Quitar marcas</button></section>`;
    $('#lote-pag').addEventListener('click', () => { (r.filas || []).forEach((t) => marcadas.set(llaveT(t), t)); pinta(); });
    $('#lote-no').addEventListener('click', () => { marcadas.clear(); pinta(); });
    $('#lote-est').addEventListener('change', async (e) => {
      const est = e.target.value; if (!est) return;
      const ts = [...marcadas.values()];
      if (!(await confirmarLista({ titulo: `¿Poner «${est}» a ${ts.length} ${ts.length === 1 ? 'persona' : 'personas'}?`, lineas: ts.map((t) => `${t.nombre} · ${t.pais} (ahora: ${t.estatus || '—'})`), boton: 'Cambiar estatus' }))) { e.target.value = ''; return; }
      e.target.disabled = true;
      try {
        const res = await Datos.operacion('opTramitesGuardaLote', ts.map((t, i) => ({ id: 'lote' + Date.now() + '_' + i, campo: 'estatus', valor: est, persona: { fila: t.fila, nombre: t.nombre, pais: t.pais, cid: t.cid, antes: t.estatus || '' } })));
        const malas = (res.resultados || []).filter((x) => x.error || x.conflicto);
        toast(malas.length ? `Cambiadas ${ts.length - malas.length}; ${malas.length} no: ${malas[0].error || 'alguien más ya la había cambiado'}` : `Estatus cambiado a ${ts.length} ${ts.length === 1 ? 'persona' : 'personas'}`, malas.length ? 'error' : 'ok');
        marcadas.clear(); cargar();
      } catch (err) { errorOp(err); e.target.disabled = false; }
    });
  };
  // Exportar (solo Roxana e Iván): todas las páginas con el filtro actual, a CSV.
  $('#t-exporta')?.addEventListener('click', async (ev) => {
    const b = ev.currentTarget; b.disabled = true;
    try {
      const filtro = { q: uiOp.tramQ, pais: uiOp.tramPais, estatus: uiOp.tramEstatus };
      let pag = 1, todas = [], tot = 1;
      do { const z = await Datos.operacion('opTramites', { ...filtro, pagina: pag }); todas = todas.concat(z.filas || []); tot = z.paginas || 1; pag++; } while (pag <= tot);
      descargarCSV('Tramites', [['Nombre', 'País', 'Grupo', 'Estatus', 'ID / correo', 'Notas', 'Carpeta'], ...todas.map((x) => [x.nombre, x.pais, x.grupo, x.estatus, x.id, x.notas, location.origin + location.pathname + hrefCarpeta(x.nombre)])]);
      toast(`Exportadas ${todas.length} personas`);
    } catch (e) { errorOp(e); } finally { b.disabled = false; }
  });
  let espera;
  $('#ver-borrados')?.addEventListener('click', async () => {
    let lista;
    try { lista = (await Datos.operacion('opBorrados')).lista || []; } catch (e) { return errorOp(e); }
    abrirDialogo(`
      <div class="dialogo-cab"><h2>Borrados de Trámites</h2><p>Se puede recuperar la fila.</p></div>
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
Object.assign(uiOp, { seg: 'recordatorios', segQ: '', segOrden: 'antiguos', atrOrden: 'antiguos', atrQ: '', revOrden: 'az', revQ: '', sfOrden: 'vence', sfQ: '', paOrden: 'antiguos', paQ: '', atrF: 'todos', carVer: 'pendientes', carQ: '', carPagina: 1 });
const VISTAS_SEG = [['recordatorios', 'Recordatorios'], ['sinform', 'Sin formulario'], ['poratender', 'Por atender'], ['atrasados', 'Atrasados'], ['revisar', 'Por revisar'], ['ausencias', 'Ausencias', true]];

async function vistaSeguimiento(sub, ajustes) {
  const admin = esAdmin(ajustes.rol);
  const vistas = VISTAS_SEG.filter((v) => !v[2] || admin);
  if (sub && vistas.some((v) => v[0] === sub)) uiOp.seg = sub;
  if (!vistas.some((v) => v[0] === uiOp.seg)) uiOp.seg = 'recordatorios';
  titulo(['Seguimiento']);
  main().innerHTML = `
    <div class="pagina-cab"><div><h1>Seguimiento</h1><p>A quién recordarle algo, qué va atrasado y qué falta revisar.</p></div></div>
    <div class="herramientas"><div class="segmentos" id="seg-vistas">${vistas.map(([k, t]) => `<button data-v="${k}" class="${k === uiOp.seg ? 'activo' : ''}">${h(t)}</button>`).join('')}</div></div>
    <div id="seg-cuerpo"><section class="tarjeta"><div class="vacio">Cargando…</div></section></div>`;
  $$('#seg-vistas [data-v]').forEach((b) => b.addEventListener('click', () => { location.hash = '#seguimiento/' + b.dataset.v; }));
  const cuerpo = $('#seg-cuerpo');
  const fallo = (e) => { cuerpo.innerHTML = `<section class="tarjeta"><div class="vacio">${h(e.message || String(e))}</div></section>`; };
  try { await ({ recordatorios: segRecordatorios, sinform: segSinFormulario, poratender: segPorAtender, atrasados: segAtrasados, revisar: segPorRevisar, ausencias: segAusencias })[uiOp.seg](cuerpo, ajustes); }
  catch (e) { fallo(e); }
}

/** Buscador simple sobre una lista ya cargada (por nombre y país). */
function filtraSeg(lista, q) { const n = consultaBusca(q); return n.pals.length ? lista.filter((x) => coincide(`${x.nombre || x.cliente || ''} ${x.pais || ''} ${(x.contacto && x.contacto.nombre) || ''} ${(x.contacto && x.contacto.whatsapp) || ''}`, n)) : lista; }

async function segRecordatorios(cuerpo) { return leerOp('opSeguimiento', [], (r) => segRecordatoriosPinta(cuerpo, r)); }
/** «Ordenar por» de Seguimiento: mismas opciones en las tres vistas que tienen lista. */
const ORDEN_SEG = {
  recordatorios: [['antiguos', 'Más antiguos primero'], ['recientes', 'Más recientes primero'], ['az', 'Nombre A–Z'], ['za', 'Nombre Z–A'], ['situacion', 'Por situación']],
  atrasados: [['antiguos', 'Más atrasados primero'], ['recientes', 'Menos atrasados primero'], ['az', 'Nombre A–Z'], ['za', 'Nombre Z–A'], ['resp', 'Por responsable']],
  sinform: [['vence', 'Vence primero'], ['vencedesc', 'Vence después'], ['az', 'Nombre A–Z'], ['za', 'Nombre Z–A'], ['pais', 'Por trámite'], ['situacion', 'Por situación']],
  poratender: [['antiguos', 'Más antiguos primero'], ['recientes', 'Más recientes primero'], ['az', 'Nombre A–Z'], ['za', 'Nombre Z–A'], ['pais', 'Por trámite']],
  revisar: [['az', 'Nombre A–Z'], ['za', 'Nombre Z–A'], ['estatus', 'Por estatus'], ['pais', 'Por país']],
};
const selectorOrden = (vista, actual) => `<label class="seg-orden">Ordenar por <select id="seg-orden" aria-label="Ordenar por">${ORDEN_SEG[vista].map(([k, t]) => `<option value="${k}" ${k === actual ? 'selected' : ''}>${h(t)}</option>`).join('')}</select></label>`;
const cmpTexto = (a, b) => String(a || '').localeCompare(String(b || ''), 'es', { sensitivity: 'base' });
const diasDe = (x) => { const n = parseInt(String(x.dias), 10); return Number.isFinite(n) ? n : -1; };

function segRecordatoriosPinta(cuerpo, r) {
  const lista = r.lista || [];
  const ordenar = (arr) => {
    const por = { antiguos: (x, y) => diasDe(y) - diasDe(x), recientes: (x, y) => diasDe(x) - diasDe(y), az: (x, y) => cmpTexto(x.nombre, y.nombre), za: (x, y) => cmpTexto(y.nombre, x.nombre), situacion: (x, y) => cmpTexto(x.situacion, y.situacion) || diasDe(y) - diasDe(x) };
    return [...arr].sort(por[uiOp.segOrden] || por.antiguos);
  };
  cuerpo.innerHTML = `
    <p class="tenue chico seg-nota">A quién le falta algo para terminar su trámite. La lista se actualiza sola cada madrugada${r.actualizado ? ` (última: ${h(r.actualizado)})` : ''}.</p>
    <div class="herramientas seg-barra">
      <div class="campo-busqueda">${ic('buscar')}<input id="sg-q" type="search" placeholder="Buscar por nombre o país" value="${h(uiOp.segQ)}"></div>
      ${selectorOrden('recordatorios', uiOp.segOrden)}
      <span class="seg-cuenta tenue chico" id="sg-cuenta" aria-live="polite"></span>
    </div>
    <div id="sg-lista" class="seg-lista"></div>`;
  const pinta = () => {
    const filtrada = filtraSeg(lista, uiOp.segQ), ver = juntaPorGrupo(ordenar(filtrada));
    $('#sg-cuenta').textContent = lista.length ? (uiOp.segQ ? `${filtrada.length} de ${lista.length}` : `${lista.length} ${lista.length === 1 ? 'persona' : 'personas'}`) : '';
    $('#sg-lista').innerHTML = ver.length ? ver.map((x) => { const i = lista.indexOf(x), d = diasDe(x), tono = d >= 7 ? 'rojo' : d >= 3 ? 'ambar' : 'calma'; return `<article class="seg-ficha ${tono}">
      <div class="seg-talon" title="${d >= 0 ? `Lleva ${d} ${d === 1 ? 'día' : 'días'} esperando` : 'Sin dato de días'}"><b>${d >= 0 ? d : '—'}</b><span>${d === 1 ? 'día' : 'días'}</span></div>
      <div class="seg-cuerpo">
        <div class="seg-cab"><div class="seg-quien"><a href="${h(hrefPersona(x.nombre))}"><b>${h(x.nombre)}</b></a>${x.grupo ? chipGrupo(x.grupo) : ''}</div><span class="pildora">${h(x.situacion)}</span></div>
        ${x.contacto ? `<small class="tenue">Escribe a su ${h(textoContacto(x.contacto))}</small>` : ''}
        ${x.msg ? `<blockquote class="seg-msg" title="Toca para ver el mensaje completo">${h(x.msg)}</blockquote>` : ''}
        <div class="acciones seg-acciones">${x.msg ? `<button class="boton chico primario" data-m="${i}">${ic('copiar')} Copiar mensaje</button>` : ''}${x.link ? `<button class="boton chico" data-k="${i}">${ic('copiar')} Copiar link</button><button class="boton chico fantasma" data-ka="${i}" title="Link alterno, si el principal no le abre">Link alterno</button>` : ''}${x.gl ? `<button class="boton chico fantasma" data-g="${i}">Link del grupo</button>` : ''}${(x.docs || []).length ? `<button class="boton chico" data-ov="${i}" title="El documento llegó por WhatsApp, correo o en persona: deja de contar como faltante">${ic('check')} Recibido por otra vía</button>` : ''}${x.celular ? (x.contacto ? `<a class="boton chico" target="_blank" rel="noopener" href="${linkWhatsApp(x.celular)}" title="WhatsApp del contacto: ${h(x.contacto.nombre)}">${ic('chat')} ${h(x.celular)}</a>` : `<small class="tenue">${h(x.celular)}</small>`) : ''}</div>
        ${x.aut ? `<small class="tenue">${h(x.aut)}</small>` : ''}
      </div></article>`; }).join('')
      : `<section class="tarjeta"><div class="vacio">${ic('check')}<div>${lista.length ? 'Nadie coincide con esa búsqueda.' : 'No hay nadie pendiente.'}</div></div></section>`;
    $$('#sg-lista .seg-msg').forEach((m) => m.addEventListener('click', () => m.classList.toggle('abierto')));
    $$('#sg-lista [data-m]').forEach((b) => b.addEventListener('click', () => copiarTexto(lista[b.dataset.m].msg, 'Mensaje copiado')));
    $$('#sg-lista [data-ka]').forEach((b) => b.addEventListener('click', () => copiarAlterno(lista[b.dataset.ka].link)));
    $$('#sg-lista [data-k]').forEach((b) => b.addEventListener('click', () => copiarTexto(lista[b.dataset.k].link, 'Link copiado')));
    $$('#sg-lista [data-g]').forEach((b) => b.addEventListener('click', () => copiarTexto(lista[b.dataset.g].gl, 'Link del grupo copiado')));
    $$('#sg-lista [data-ov]').forEach((b) => b.addEventListener('click', () => docRecibidoOtraVia(lista, lista[b.dataset.ov], () => segRecordatorios(cuerpo))));
  };
  $('#sg-q').addEventListener('input', (e) => { uiOp.segQ = e.target.value; pinta(); });
  $('#seg-orden').addEventListener('change', (e) => { uiOp.segOrden = e.target.value; pinta(); });
  pinta();
}

/** Sin formulario: links que ya se mandaron y la persona todavía no termina de llenar (Activo o En proceso), más los vencidos. */
async function segSinFormulario(cuerpo) { return leerOp('opEnlaces', [], (l) => segSinFormularioPinta(cuerpo, (l || []).filter((x) => ['Activo', 'En proceso', 'Vencido'].includes(x.estado)))); }
const fechaMX = (t) => { const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(t || '')); return m ? `${m[3]}-${m[2]}-${m[1]}` : ''; };
function segSinFormularioPinta(cuerpo, todas) {
  const diasPlazo = (x) => { const f = fechaMX(x.vence); return f ? Math.ceil((new Date(f + 'T23:59:59') - Date.now()) / 864e5) : null; };
  const situ = (x) => (x.estado === 'Vencido' ? 'Link vencido' : x.estado === 'En proceso' ? 'Ya empezó a llenarlo' : 'Aún no lo abre');
  const por = { vence: (a, b) => fechaMX(a.vence).localeCompare(fechaMX(b.vence)), vencedesc: (a, b) => fechaMX(b.vence).localeCompare(fechaMX(a.vence)), az: (a, b) => cmpTexto(a.nombre, b.nombre), za: (a, b) => cmpTexto(b.nombre, a.nombre), pais: (a, b) => cmpTexto(a.pais, b.pais) || cmpTexto(a.nombre, b.nombre), situacion: (a, b) => cmpTexto(situ(a), situ(b)) || cmpTexto(a.nombre, b.nombre) };
  cuerpo.innerHTML = `
    <p class="tenue chico seg-nota">Personas a las que ya se les mandó el link del formulario y todavía no lo envían. Cuando lo envían, pasan a «Por atender».</p>
    <div class="herramientas seg-barra"><div class="campo-busqueda">${ic('buscar')}<input id="sf-q" type="search" placeholder="Buscar por nombre o trámite" value="${h(uiOp.sfQ)}"></div>${selectorOrden('sinform', uiOp.sfOrden)}<span class="seg-cuenta tenue chico" id="sf-cuenta" aria-live="polite"></span></div>
    <div id="sf-lista"></div>`;
  const pinta = () => {
    const n = consultaBusca(uiOp.sfQ), filtrada = todas.filter((x) => coincide(`${x.nombre} ${x.pais}`, n)), lista = juntaPorGrupo([...filtrada].sort(por[uiOp.sfOrden] || por.vence));
    $('#sf-cuenta').textContent = todas.length ? (n.pals.length ? `${filtrada.length} de ${todas.length}` : `${todas.length} ${todas.length === 1 ? 'persona' : 'personas'}`) : '';
    $('#sf-lista').innerHTML = lista.length ? `<div class="seg-lista">${lista.map((x) => { const i = todas.indexOf(x), d = diasPlazo(x), venc = x.estado === 'Vencido', tono = venc ? 'rojo' : x.estado === 'En proceso' ? 'calma' : (d !== null && d <= 2 ? 'ambar' : 'calma');
      return `<article class="seg-ficha ${tono}">
      <div class="seg-talon" title="${venc ? 'El link ya venció' : d !== null ? `Al link le quedan ${d} ${d === 1 ? 'día' : 'días'}` : 'Sin fecha de vencimiento'}">${venc ? `${ic('reloj')}<span>Vencido</span>` : `<b>${d !== null ? Math.max(d, 0) : '—'}</b><span>${d === 1 ? 'día' : 'días'} de plazo</span>`}</div>
      <div class="seg-cuerpo">
        <div class="seg-cab"><div class="seg-quien"><a href="${h(hrefPersona(x.nombre))}"><b>${h(x.nombre || '(sin nombre)')}</b></a>${x.grupo ? chipGrupo(x.grupo) : ''}<small class="tenue">${h(x.pais)}</small></div><span class="pildora${x.estado === 'En proceso' ? ' mio' : venc ? ' rojo' : ''}">${h(situ(x))}</span></div>
        <small class="tenue">${x.vence ? (venc ? `Venció el ${h(x.vence)}` : `El link vence el ${h(x.vence)}`) : ''}</small>
        <div class="acciones seg-acciones">${x.link ? `<button class="boton chico primario" data-k="${i}">${ic('copiar')} Copiar link</button>` : ''}${x.gl ? `<button class="boton chico fantasma" data-g="${i}">Link del grupo</button>` : ''}</div>
      </div></article>`; }).join('')}</div>`
      : `<section class="tarjeta"><div class="vacio">${ic('check')}<div>${todas.length ? 'Nadie coincide con esa búsqueda.' : 'Todos los links ya fueron enviados.'}</div></div></section>`;
    $$('#sf-lista [data-k]').forEach((b) => b.addEventListener('click', () => copiarTexto(todas[b.dataset.k].link, 'Link copiado')));
    $$('#sf-lista [data-g]').forEach((b) => b.addEventListener('click', () => copiarTexto(todas[b.dataset.g].gl, 'Link del grupo copiado')));
  };
  $('#sf-q').addEventListener('input', (e) => { uiOp.sfQ = e.target.value; pinta(); });
  $('#seg-orden').addEventListener('change', (e) => { uiOp.sfOrden = e.target.value; pinta(); });
  pinta();
}

/** Por atender: el formulario ya llegó y el caso sigue en el paso de revisarlo (nadie lo ha trabajado todavía). */
async function segPorAtender(cuerpo) { const casos = await Datos.listar('casos'); segPorAtenderPinta(cuerpo, casos.filter((c) => c.estado === 'Abierto' && /^\d+[a-z]?_revisa$/.test(String(pasoDe(c).clave || '')))); }
function segPorAtenderPinta(cuerpo, todas) {
  const dias = (c) => (c.inicioPaso ? Math.max(0, Math.floor((Date.now() - new Date(c.inicioPaso)) / 864e5)) : -1);
  const por = { antiguos: (a, b) => dias(b) - dias(a), recientes: (a, b) => dias(a) - dias(b), az: (a, b) => cmpTexto(a.cliente, b.cliente), za: (a, b) => cmpTexto(b.cliente, a.cliente), pais: (a, b) => cmpTexto(a.tramite, b.tramite) || cmpTexto(a.cliente, b.cliente) };
  cuerpo.innerHTML = `
    <p class="tenue chico seg-nota">Personas que ya enviaron su formulario y su caso sigue en «revisar»: todavía no se está trabajando. Los días cuentan desde que llegó el formulario.</p>
    <div class="herramientas seg-barra"><div class="campo-busqueda">${ic('buscar')}<input id="pa-q" type="search" placeholder="Buscar por nombre, trámite o caso" value="${h(uiOp.paQ)}"></div>${selectorOrden('poratender', uiOp.paOrden)}<span class="seg-cuenta tenue chico" id="pa-cuenta" aria-live="polite"></span></div>
    <div id="pa-lista"></div>`;
  const pinta = () => {
    const n = consultaBusca(uiOp.paQ), filtrada = todas.filter((c) => coincide(`${c.cliente} ${c.tramite} ${c.id}`, n)), lista = [...filtrada].sort(por[uiOp.paOrden] || por.antiguos);
    $('#pa-cuenta').textContent = todas.length ? (n.pals.length ? `${filtrada.length} de ${todas.length}` : `${todas.length} ${todas.length === 1 ? 'caso' : 'casos'}`) : '';
    $('#pa-lista').innerHTML = lista.length ? `<div class="seg-lista">${lista.map((c) => { const d = dias(c), tono = d >= 7 ? 'rojo' : d >= 3 ? 'ambar' : 'calma';
      return `<article class="seg-ficha ${tono}">
      <div class="seg-talon" title="${d >= 0 ? `El formulario llegó hace ${d} ${d === 1 ? 'día' : 'días'}` : 'Sin fecha'}"><b>${d >= 0 ? d : '—'}</b><span>${d === 1 ? 'día' : 'días'}</span></div>
      <div class="seg-cuerpo">
        <div class="seg-cab"><div class="seg-quien"><a href="#caso/${h(c.id)}"><b>${h(c.cliente)}</b></a><small class="tenue">${h(c.tramite)}</small></div>${pasoDe(c).resp ? `<span class="pildora">${h(pasoDe(c).resp)}</span>` : ''}</div>
        <small class="tenue">Paso ${c.paso + 1} de ${c.pasos.length}: ${h(pasoDe(c).que)} · caso ${h(c.id)}</small>
        <div class="acciones seg-acciones"><a class="boton chico primario" href="#caso/${h(c.id)}">Abrir caso</a></div>
      </div></article>`; }).join('')}</div>`
      : `<section class="tarjeta"><div class="vacio">${ic('check')}<div>${todas.length ? 'Nadie coincide con esa búsqueda.' : 'No hay formularios esperando.'}</div></div></section>`;
  };
  $('#pa-q').addEventListener('input', (e) => { uiOp.paQ = e.target.value; pinta(); });
  $('#seg-orden').addEventListener('change', (e) => { uiOp.paOrden = e.target.value; pinta(); });
  pinta();
}

/** «Recibido por otra vía» (opDocRecibido): el documento llegó por WhatsApp, correo o en persona. Una persona o todo su grupo. */
async function docRecibidoOtraVia(lista, x, despues) {
  const grupo = x.grupo ? lista.filter((y) => y.grupo === x.grupo && y.token && (y.docs || []).length) : [];
  const docsDe = (ps) => [...new Set(ps.flatMap((y) => y.docs || []))];
  await abrirDialogo(`
    <form id="ov"><div class="dialogo-cab"><h2>Recibido por otra vía</h2><p>${h(x.nombre)}: marca lo que ya llegó por WhatsApp, correo o en persona. Deja de contar como faltante y queda anotado en su Historial.</p></div>
    <div class="dialogo-cuerpo pila" style="padding:0 1.2rem;gap:.6rem">
      ${grupo.length > 1 ? `<label class="campo"><span>¿A quién?</span><select name="quien"><option value="uno">Solo a ${h(x.nombre)}</option><option value="grupo">A las ${grupo.length} personas del grupo ${h(x.grupo)} (solo donde les falte)</option></select></label>` : ''}
      <div class="campo"><span>Documentos</span><div id="ov-docs" class="pila" style="gap:.3rem"></div></div>
      <label class="campo"><span>Nota (opcional, p. ej. «lo mandó por WhatsApp el 1 de dic»)</span><input name="nota" maxlength="160"></label>
    </div>
    <div class="dialogo-pie"><button type="button" class="boton fantasma" data-cerrar>Cancelar</button><button class="boton primario">Marcar como recibido</button></div></form>`,
  (d, cerrar) => {
    const f = $('#ov', d), personas = () => (f.quien && f.quien.value === 'grupo' ? grupo : [x]);
    const pintaDocs = () => { $('#ov-docs', d).innerHTML = docsDe(personas()).map((n) => `<label style="display:flex;gap:.5rem;align-items:center"><input type="checkbox" name="doc" value="${h(n)}" checked> ${h(n)}</label>`).join(''); };
    pintaDocs(); if (f.quien) f.quien.addEventListener('change', pintaDocs);
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const docs = $$('[name=doc]:checked', d).map((i) => i.value), b = $('.dialogo-pie .primario', d);
      if (!docs.length) return toast('Marca al menos un documento', 'error');
      b.disabled = true;
      try {
        const r = await Datos.operacion('opDocRecibido', personas().map((y) => y.token), docs, f.nota.value);
        toast(r.personas ? `Listo: ${docs.join(', ')} · ${r.personas} persona${r.personas > 1 ? 's' : ''}` : 'Nada que cambiar: ya no les faltaba');
        cerrar(); despues();
      } catch (er) { toast(er.message, 'error'); b.disabled = false; }
    });
  });
}

/**
 * «¿Quién es el contacto del grupo?»: se elige entre los nombres escritos o entre las personas ya registradas.
 * Si esa persona ya tiene teléfono en su ficha se pone solo; si no, se pide. `nombres()` da la lista del momento.
 */
function campoContactoGrupo(caja, nombres) {
  caja.innerHTML = `<div class="pila" style="gap:.6rem">
    <label class="campo"><span>¿Quién es el contacto del grupo?</span><select data-ct-quien></select></label>
    <div data-ct-busca hidden><label class="campo"><span>Buscar persona registrada</span><input data-ct-q type="search" autocomplete="off" placeholder="Nombre o teléfono"></label><div data-ct-lista class="pila" style="gap:.25rem;margin-top:.35rem"></div></div>
    <label class="campo"><span>WhatsApp del contacto</span><input data-ct-tel type="tel" inputmode="tel" maxlength="40" autocomplete="off" placeholder="10 dígitos"></label>
    <small class="tenue" data-ct-nota></small></div>`;
  const quien = $('[data-ct-quien]', caja), busca = $('[data-ct-busca]', caja), q = $('[data-ct-q]', caja), lista = $('[data-ct-lista]', caja), tel = $('[data-ct-tel]', caja), nota = $('[data-ct-nota]', caja);
  let personas = [], otra = null, puesto = '';
  const elegido = () => (quien.value === '*' ? otra && otra.nombre : quien.value) || '';
  const fichaDe = (n) => personas.filter((p) => claveContacto(p.nombre) === claveContacto(n)).sort((a, b) => (b.whatsapp ? 1 : 0) - (a.whatsapp ? 1 : 0))[0];
  /** Al cambiar de persona se trae su teléfono; lo escrito a mano para la misma persona no se pisa. */
  const ponTel = () => {
    const n = elegido(), f = n ? fichaDe(n) : null, t = String((f && f.whatsapp) || '');
    if (claveContacto(n) !== puesto) { puesto = claveContacto(n); tel.value = t; }
    else if (t && !tel.value) tel.value = t;
    nota.textContent = !n ? '' : t ? 'Teléfono tomado de su ficha.' : f ? 'Su ficha no tiene teléfono: escríbelo.' : 'Todavía no tiene ficha: escribe su teléfono.';
  };
  const refresca = () => {
    const ns = nombres(), antes = quien.value;
    quien.innerHTML = `<option value="">Elige…</option>${ns.map((n) => `<option value="${h(n)}">${h(n)}</option>`).join('')}<option value="*">Otra persona ya registrada…</option>`;
    quien.value = antes === '*' || ns.includes(antes) ? antes : '';
    busca.hidden = quien.value !== '*';
    ponTel();
  };
  const busqueda = () => {
    const t = q.value.trim();
    const hay = t ? personas.filter((p) => coincide(`${p.nombre} ${p.whatsapp || ''}`, consultaBusca(t))).slice(0, 6) : [];
    lista.innerHTML = hay.map((p, i) => `<button type="button" class="boton chico fantasma" style="justify-content:flex-start" data-i="${i}">${h(p.nombre)}${p.whatsapp ? ` · ${h(p.whatsapp)}` : ''}</button>`).join('') || (t ? '<small class="tenue">Nadie coincide.</small>' : '');
    $$('button', lista).forEach((b) => b.addEventListener('click', () => { otra = hay[b.dataset.i]; q.value = otra.nombre; lista.innerHTML = ''; ponTel(); }));
  };
  quien.addEventListener('change', () => { busca.hidden = quien.value !== '*'; if (!busca.hidden) q.focus(); ponTel(); });
  q.addEventListener('input', () => { otra = null; busqueda(); ponTel(); });
  q.addEventListener('keydown', (e) => { if (e.key === 'Enter') e.preventDefault(); });
  Datos.listar('personas').then((p) => { personas = p; refresca(); }).catch(() => { /* sin fichas: se escribe a mano */ });
  refresca();
  return {
    refresca,
    limpia() { otra = null; puesto = ''; q.value = ''; lista.innerHTML = ''; quien.value = ''; tel.value = ''; refresca(); },
    /** { nombre, whatsapp } o null (y avisa qué falta). */
    valor() {
      const nombre = elegido(), whatsapp = tel.value.trim(), dig = whatsapp.replace(/\D/g, '').length;
      if (!nombre) { toast('Elige quién es el contacto del grupo', 'error'); quien.focus(); return null; }
      if (dig < 10 || dig > 15) { toast('Escribe el WhatsApp del contacto con sus 10 dígitos', 'error'); tel.focus(); return null; }
      return { nombre, whatsapp };
    },
  };
}
/** Nombres escritos (uno por renglón), sin repetidos. */
const nombresEscritos = (t) => [...new Map(String(t || '').split(/\r?\n/).map((x) => x.replace(/\s+/g, ' ').trim()).filter((x) => x.length >= 3).map((x) => [claveContacto(x), x])).values()];
const avisaContacto = (r) => { if (r && r.contactoOk === false) toast('OJO: se creó, pero no se pudo guardar el contacto. Ponlo desde la ficha.', 'error'); };
async function agregarSinFormulario(login) {
  const paises = (login.paises || []).flatMap((p) => (p === 'China' ? [{ v: 'China|Estándar', t: 'China · Estándar' }, { v: 'China|Integral', t: 'China · Integral' }] : [{ v: p, t: p }]));
  const estatus = login.estatus || ESTATUS_OP;
  const idOp = 'a' + Date.now() + Math.random().toString(36).slice(2, 8);
  await abrirDialogo(`
    <form id="sf"><div class="dialogo-cab"><h2>Agregar sin formulario</h2><p>Para quien no va a usar un link de formulario: se agrega a Trámites.</p></div>
    <div class="dialogo-cuerpo pila" style="padding:0 1.2rem;gap:.6rem">
      <label class="campo"><span>País o trámite</span><select name="pais" required><option value="">Elige…</option>${paises.map((p) => `<option value="${h(p.v)}">${h(p.t)}</option>`).join('')}</select></label>
      <label class="campo"><span>Estatus</span><select name="estatus">${estatus.map((e) => `<option ${e === 'Nuevo' ? 'selected' : ''}>${h(e)}</option>`).join('')}</select></label>
      <label class="campo"><span>Nombre completo de cada persona (uno por renglón, máximo 20; 2 o más quedan juntas como un grupo)</span><textarea name="nombres" rows="4" required></textarea></label>
      <label class="campo" data-grupo hidden><span>Grupo (opcional; si lo dejas vacío se crea un código M####)</span><input name="grupo"></label>
      <div data-contacto hidden></div>
      <label class="campo" data-id><span>ID o correo (opcional)</span><input name="id"></label>
      <label class="campo"><span>Notas (opcional)</span><textarea name="notas" rows="2"></textarea></label>
    </div>
    <div class="dialogo-pie"><button type="button" class="boton fantasma" data-cerrar>Cancelar</button><button class="boton primario">Agregar</button></div></form>`,
  (d, cerrar) => {
    const f = $('#sf', d), nombres = () => [...new Set(f.nombres.value.split(/\r?\n/).map((x) => x.replace(/\s+/g, ' ').trim()).filter((x) => x.length >= 3))];
    const contacto = campoContactoGrupo($('[data-contacto]', d), () => nombresEscritos(f.nombres.value));
    f.nombres.addEventListener('input', () => { const n = nombres().length; $('[data-grupo]', d).hidden = n < 2; $('[data-id]', d).hidden = n > 1; $('[data-contacto]', d).hidden = n < 2; contacto.refresca(); });
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const ns = nombres(), b = $('.dialogo-pie .primario', d);
      if (!ns.length) return toast('Escribe al menos un nombre completo', 'error');
      if (ns.length > 20) return toast('Máximo 20 personas a la vez', 'error');
      const [pais, tipo = ''] = f.pais.value.split('|');
      const datos = { idOp, pais, tipo, estatus: f.estatus.value, solicitante: ns.join('\n'), grupo: ns.length > 1 ? f.grupo.value.trim() : '', id: ns.length > 1 ? '' : f.id.value.trim(), notas: f.notas.value.trim(), confirmaRepetido: false };
      if (ns.length > 1 && !(datos.contacto = contacto.valor())) return;
      if (!(await confirmarLista({ titulo: `¿Agregar ${ns.length} ${ns.length === 1 ? 'persona' : 'personas'}?`, lineas: ns, nota: `${f.pais.selectedOptions[0].text} (sin formulario)${ns.length > 1 ? '\nQuedarán juntas como un grupo.' : ''}\nLas mayúsculas se ajustan solas.`, boton: 'Agregar' }))) return;
      b.disabled = true; b.textContent = 'Agregando…';
      try {
        let r = await Datos.operacion('opAgregar', datos);
        if (r && r.repetido) {
          if (!(await confirmarLista({ titulo: 'Ya existe en Trámites', nota: r.error, boton: 'Agregar de todos modos' }))) { b.disabled = false; b.textContent = 'Agregar'; return; }
          r = await Datos.operacion('opAgregar', { ...datos, confirmaRepetido: true });
        }
        if (!r || !r.ok) throw new Error((r && r.error) || 'No se pudo agregar');
        toast((r.personas > 1 ? `Agregadas ${r.personas} personas en el grupo ${r.grupo}` : `Agregado en la fila ${r.fila}`), 'ok');
        cerrar(true);
      } catch (err) { errorOp(err); b.disabled = false; b.textContent = 'Agregar'; }
    });
  });
}
// Atrasados: los casos de la APP que pasaron su fecha límite (desde la importación, los casos solo avanzan en la app;
// los tableros de Operación ya no se actualizan). «Míos» usa la misma cobertura por ausencia de Operación (opLogin → cubre).
async function segAtrasados(cuerpo, ajustes) { return leerOp('opLogin', [], async (r) => segAtrasadosPinta(cuerpo, ajustes, r, await Datos.listar('casos'))); }
function segAtrasadosPinta(cuerpo, ajustes, r, casos) {
  const yo = [ajustes.rol, ...(r.cubre || [])].map((x) => NOMBRE_ROL[x] || x);
  const todos = casos.filter((c) => c.estado === 'Abierto' && atrasado(c));
  const resp = (c) => pasoDe(c).resp || '';
  const equipo = (c) => /\so\s/.test(resp(c)) || resp(c) === 'Equipo';
  const mio = (c) => yo.some((n) => esMio(resp(c), n));
  const filtros = [['todos', 'Todos', todos.length], ['mias', 'Míos', todos.filter(mio).length], ['equipo', 'Sin dueño · Equipo', todos.filter(equipo).length]];
  const ordenAtr = (a, b) => {
    const o = uiOp.atrOrden, la = limiteDe(a) || '', lb = limiteDe(b) || '';
    if (o === 'recientes') return lb.localeCompare(la);
    if (o === 'az') return cmpTexto(a.cliente, b.cliente);
    if (o === 'za') return cmpTexto(b.cliente, a.cliente);
    if (o === 'resp') return cmpTexto(resp(a), resp(b)) || la.localeCompare(lb);
    return la.localeCompare(lb);
  };
  const pinta = () => {
    const f = uiOp.atrF, n = consultaBusca(uiOp.atrQ);
    const lista = todos.filter((c) => (f === 'mias' ? mio(c) : f === 'equipo' ? equipo(c) : true)).filter((c) => coincide(`${c.cliente} ${c.tramite} ${c.id}`, n)).sort(ordenAtr);
    cuerpo.innerHTML = `
      <p class="tenue chico" style="margin:0 0 .7rem">Casos que pasaron su fecha límite.${(r.cubre || []).length ? ` En «Míos» también van los de ${h(r.cubre.map((x) => NOMBRE_ROL[x] || x).join(' y '))}, porque los cubres.` : ''}</p>
      <div class="herramientas seg-barra"><div class="campo-busqueda">${ic('buscar')}<input id="atr-q" type="search" placeholder="Buscar por nombre, trámite o caso" value="${h(uiOp.atrQ)}"></div>${selectorOrden('atrasados', uiOp.atrOrden)}</div>
      <div class="herramientas"><div class="segmentos" id="atr-f">${filtros.map(([k, t, n]) => `<button data-f="${k}" class="${k === f ? 'activo' : ''}">${h(t)} <small>${n}</small></button>`).join('')}</div></div>
      <section class="tarjeta">${lista.length ? `<div class="tabla-envoltura"><table class="tabla-movil"><thead><tr><th>Persona</th><th>Atraso</th><th>Responsable</th><th>Caso</th></tr></thead><tbody>
        ${lista.map((c) => { const l = limiteDe(c), dias = l ? Math.floor((Date.now() - new Date(l)) / 864e5) : 0; return `<tr>
          <td><b>${h(c.cliente)}</b><br><small class="tenue">${h(c.tramite)} · paso ${c.paso + 1}/${c.pasos.length} · ${h(pasoDe(c).que)}</small></td>
          <td><span class="pildora rojo">${dias <= 0 ? 'Venció hoy' : `Atrasado ${dias} ${dias === 1 ? 'día' : 'días'}`}</span>${l ? `<br><small class="tenue">límite ${h(new Date(l).toLocaleString('es-MX', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }))}</small>` : ''}</td>
          <td>${h(resp(c) || '—')}</td>
          <td><a href="#caso/${h(c.id)}">${h(c.id)}</a></td></tr>`; }).join('')}
        </tbody></table></div>` : `<div class="vacio">${ic('check')}<div>${f === 'todos' ? '¡Nada atrasado!' : 'Nada atrasado en esta lista.'}</div></div>`}</section>`;
    $$('#atr-f [data-f]').forEach((b) => b.addEventListener('click', () => { uiOp.atrF = b.dataset.f; pinta(); }));
    $('#seg-orden').addEventListener('change', (e) => { uiOp.atrOrden = e.target.value; pinta(); });
    $('#atr-q').addEventListener('input', (e) => { uiOp.atrQ = e.target.value; const pos = e.target.selectionStart; pinta(); const q2 = $('#atr-q'); q2.focus(); q2.setSelectionRange(pos, pos); });
  };
  pinta();
}

async function segPorRevisar(cuerpo) { return leerOp('opPorRevisar', [], (l) => segPorRevisarPinta(cuerpo, l || [])); }
function segPorRevisarPinta(cuerpo, todas) {
  cuerpo.innerHTML = `
    <p class="tenue chico seg-nota">Lo que está marcado para revisar.</p>
    <div class="herramientas seg-barra"><div class="campo-busqueda">${ic('buscar')}<input id="rv-q" type="search" placeholder="Buscar por nombre o país" value="${h(uiOp.revQ)}"></div>${selectorOrden('revisar', uiOp.revOrden)}</div>
    <div id="rv-lista"></div>`;
  const pinta = () => {
    const por = { az: (a, b) => cmpTexto(a.nombre, b.nombre), za: (a, b) => cmpTexto(b.nombre, a.nombre), estatus: (a, b) => cmpTexto(a.estatus, b.estatus) || cmpTexto(a.nombre, b.nombre), pais: (a, b) => cmpTexto(a.pais, b.pais) || cmpTexto(a.nombre, b.nombre) };
    const lista = [...filtraSeg(todas, uiOp.revQ)].sort(por[uiOp.revOrden] || por.az);
    $('#rv-lista').innerHTML = lista.length ? `<div class="seg-lista">${lista.map((x, i) => `<article class="seg-ficha ambar">
      <div class="seg-talon" title="Marcada para revisar">${ic('info')}<span>Revisar</span></div>
      <div class="seg-cuerpo">
        <div class="seg-cab"><div class="seg-quien"><a href="${h(hrefPersona(x.nombre))}"><b>${h(x.nombre)}</b></a>${x.grupo ? chipGrupo(x.grupo) : ''}<small class="tenue">${h(x.pais)}</small></div><span class="pildora">${h(x.estatus)}</span></div>
        ${x.notas ? `<blockquote class="seg-msg" title="Toca para ver la nota completa">${h(x.notas)}</blockquote>` : ''}
        ${x.gl ? `<div class="acciones seg-acciones"><button class="boton chico" data-g="${i}">${ic('copiar')} Copiar link del grupo</button></div>` : ''}
        ${x.aut ? `<small class="tenue">${h(x.aut)}</small>` : ''}
      </div></article>`).join('')}</div>`
      : `<section class="tarjeta"><div class="vacio">${ic('check')}<div>${todas.length ? 'Nadie coincide con esa búsqueda.' : 'No hay nada por revisar.'}</div></div></section>`;
    $$('#rv-lista .seg-msg').forEach((m) => m.addEventListener('click', () => m.classList.toggle('abierto')));
    $$('[data-g]', cuerpo).forEach((b) => b.addEventListener('click', () => copiarTexto(lista[b.dataset.g].gl, 'Link del grupo copiado')));
  };
  $('#rv-q').addEventListener('input', (e) => { uiOp.revQ = e.target.value; const pos = e.target.selectionStart; pinta(); });
  $('#seg-orden').addEventListener('change', (e) => { uiOp.revOrden = e.target.value; pinta(); });
  pinta();
}

// Ausencias: quién cubre a quién, y los atrasados en el correo diario (en Operación están dentro de «Actividad del equipo»).
async function segAusencias(cuerpo) { return leerOp('opAusencias', [], (r) => segAusenciasPinta(cuerpo, r)); }
function segAusenciasPinta(cuerpo, r) {
  const roles = r.roles || ROLES_TFM, nom = (x) => NOMBRE_ROL[x] || x;
  const pinta = () => {
    const m = r.cobertura || {}, c = r.correo || {};
    cuerpo.innerHTML = `
      <section class="tarjeta" style="padding:1rem 1.1rem;margin-bottom:.8rem"><b>Ausencias: quién cubre a quién</b>
        <p class="tenue chico" style="margin:.3rem 0 .7rem">Quien cubre ve las tareas de la otra persona en «Míos» de Atrasados. Quítalo cuando regrese.</p>
        ${roles.map((a) => `<label class="campo" style="display:flex;gap:.6rem;align-items:center;margin:.35rem 0"><span style="min-width:8rem">${h(nom(a))} no está:</span>
          <select data-aus="${h(a)}" style="width:auto"><option value="">No, sí está</option>${roles.filter((x) => x !== a).map((x) => `<option value="${h(x)}" ${m[a] === x ? 'selected' : ''}>Cubre ${h(nom(x))}</option>`).join('')}</select></label>`).join('')}
      </section>
      <section class="tarjeta" style="padding:1rem 1.1rem"><b>Casos atrasados en el correo diario</b>
        <p class="tenue chico" style="margin:.3rem 0 .7rem">${c.resumen === false ? 'El resumen diario está apagado.' : `El resumen diario se manda a las ${h(c.hora)}:00 a ${h(c.correos)} correo(s).`}${c.atrasados ? ' Ahora INCLUYE la lista de casos atrasados (y se manda aunque no haya otra novedad).' : ' Ahora NO incluye los casos atrasados.'}</p>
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

// ---------- Fase 3: administración (todo solo Roxana e Iván; el servidor lo exige con opSoloAdmin_) ----------
MENU.splice(MENU.findIndex((m) => m[0] === 'seguimiento') + 1, 0, ['administracion', 'Administración', 'escudo', true]);
Object.assign(uiOp, { encPer: 'todo', encTram: '', adm: 'corte', txt: 'mensajes', txtQ: '', txtAbrir: null, msgQ: '', plaQ: '', plaFac: null, plaGrupo: '', actDias: 7, actSel: '' });
const VISTAS_ADM = [['corte', 'Corte de pago'], ['resumen', 'Resumen'], ['cobros', 'Cobros'], ['tarifas', 'Tarifas'], ['actividad', 'Actividad'], ['textos', 'Mensajes y plantillas'], ['encuestas', 'Encuestas'], ['trami', 'Trami']];

const pesos = (n) => { const x = Number(n || 0); return '$' + x.toLocaleString('en-US', Number.isInteger(x) ? {} : { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };

// Alex y Amelia: estas pestañas, solo ver (y enviar correos). El servidor (app v93) lo exige igual.
const VISTAS_ADM_EQUIPO = ['textos', 'encuestas'];
// «Mensajes y plantillas»: un apartado con un buscador para todo y sus filtros. Las direcciones de antes (#administracion/correos…) siguen abriendo su filtro.
const TXT_FILTROS = [['mensajes', 'Automáticos (Casos)'], ['pago', 'Link de pago'], ['plantillas', 'Para copiar'], ['correos', 'Correos']];
let admSoloVer = true;
async function vistaAdministracion(sub, ajustes) {
  titulo(['Administración']);
  if (!puedeAdministracion(ajustes.rol)) { main().innerHTML = `<section class="tarjeta"><div class="vacio">${ic('candado')}<div>Tu cuenta no puede ver esta sección.</div></div></section>`; return; }
  admSoloVer = !esAdmin(ajustes.rol);
  const vistas = VISTAS_ADM.filter((v) => !admSoloVer || VISTAS_ADM_EQUIPO.includes(v[0]));
  if (TXT_FILTROS.some((f) => f[0] === sub)) { uiOp.txt = sub; sub = 'textos'; }
  if (sub && vistas.some((v) => v[0] === sub)) uiOp.adm = sub;
  if (!vistas.some((v) => v[0] === uiOp.adm)) uiOp.adm = vistas[0][0];
  main().innerHTML = `
    <div class="pagina-cab"><div><h1>Administración</h1><p>${admSoloVer ? 'Textos de WhatsApp, plantillas, correos y encuestas de clientes. Puedes consultar y enviar correos; los cambios los hacen Roxana o Iván.' : 'Corte de pago, resumen, tarifas, actividad del equipo, textos de WhatsApp, plantillas de correo y encuestas de clientes.'}</p></div></div>
    <div class="herramientas"><div class="segmentos" id="adm-vistas">${vistas.map(([k, t]) => `<button data-v="${k}" class="${k === uiOp.adm ? 'activo' : ''}">${h(t)}</button>`).join('')}</div></div>
    <div id="adm-cuerpo"><section class="tarjeta"><div class="vacio">Cargando…</div></section></div>`;
  $$('#adm-vistas [data-v]').forEach((b) => b.addEventListener('click', () => { location.hash = '#administracion/' + b.dataset.v; }));
  const cuerpo = $('#adm-cuerpo');
  try { await ({ corte: admCorte, resumen: admResumen, cobros: admCobros, tarifas: admTarifas, actividad: admActividad, textos: admTextos, encuestas: admEncuestas, trami: admTrami })[uiOp.adm](cuerpo); }
  catch (e) { cuerpo.innerHTML = `<section class="tarjeta"><div class="vacio">${h(e.message || String(e))}</div></section>`; }
}

const kpiAdm = (t, v, sub = '') => `<section class="tarjeta" style="padding:.8rem 1rem;flex:1;min-width:10rem"><small class="tenue">${h(t)}</small><div style="font-size:1.45rem;font-weight:700">${h(v)}</div>${sub ? `<small class="tenue">${h(sub)}</small>` : ''}</section>`;
const tablaAdm = (enc, filas, der = () => false, clase = '') => `<div class="tabla-envoltura"><table class="tabla-movil ${clase}"><thead><tr>${enc.map((e, i) => `<th style="${der(i) ? 'text-align:right' : ''}">${h(e)}</th>`).join('')}</tr></thead><tbody>${filas.join('')}</tbody></table></div>`;

// Corte de pago: lo «No Pagado» de Trámites; al cerrar, lo elegido pasa a «Pagado» con la fecha de hoy (opCorteCierra).
async function admCorte(cuerpo, dado) { return dado ? admCortePinta(cuerpo, dado) : leerOp('opCorte', [], (r) => admCortePinta(cuerpo, r)); }
const fechaHoraCorta = (iso) => { const d = new Date(iso); if (isNaN(d)) return ''; return d.toLocaleString('es-MX', { timeZone: 'America/Mexico_City', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }); };
// Selector con búsqueda (palabras en cualquier orden) de los trámites que no están en la lista del corte; los quitados salen primero.
function elegirTramiteCorte(otros) {
  return abrirDialogo(`
    <div class="dialogo-cab"><h2>Agregar trámite al corte</h2><p>Elige uno de los que están en Trámites. Solo entra a la lista del corte; no se cambia nada en Trámites.</p></div>
    <div class="dialogo-cuerpo" style="padding:0 1.2rem">
      <label class="campo"><span>Buscar por nombre, país o grupo</span><input id="ca-q" type="search" autocomplete="off" placeholder="Ej. juan perez"></label>
      <div id="ca-lista" style="max-height:min(50vh,22rem);overflow-y:auto;overflow-x:hidden"></div>
    </div>
    <div class="dialogo-pie"><button type="button" class="boton fantasma" data-cerrar>Cancelar</button></div>`,
  (d, cerrar) => {
    const q = $('#ca-q', d), lista = $('#ca-lista', d);
    const pinta = () => {
      const cb = consultaBusca(q.value);
      const f = (cb.pals.length ? otros.filter((x) => coincide(`${x.nombre} ${x.pais} ${x.grupo || ''}`, cb)) : otros);
      const ver = f.slice(0, 60);
      lista.innerHTML = ver.length ? ver.map((x, i) => `<button type="button" class="boton fantasma" data-i="${i}" style="display:flex;width:100%;gap:.5rem;justify-content:space-between;align-items:center;text-align:left;white-space:normal;height:auto;padding:.5rem .4rem;border-bottom:1px solid var(--linea)"><span style="min-width:0;overflow-wrap:anywhere"><b>${h(x.nombre)}</b> <small class="tenue">${h(x.pais)}${x.grupo ? ' · Grupo ' + h(x.grupo) : ''}${x.estatus ? ' · ' + h(x.estatus) : ''}${x.pago ? ' · ' + h(x.pago) : ' · sin pago anotado'}</small>${x.quitado ? ' <span class="pildora ambar">quitado del corte</span>' : ''}</span><b style="flex:none">${x.monto === null ? 'sin monto' : pesos(x.monto)}</b></button>`).join('') + (f.length > ver.length ? `<p class="tenue chico" style="margin:.4rem 0 0">Hay ${f.length - ver.length} más: escribe más del nombre para acotar.</p>` : '')
        : '<p class="tenue chico" style="margin:.4rem 0 0">No hay trámites que coincidan. Los que ya están «Pagado» no aparecen.</p>';
      $$('[data-i]', lista).forEach((b) => b.addEventListener('click', () => cerrar(ver[Number(b.dataset.i)])));
    };
    q.addEventListener('input', pinta); pinta(); q.focus();
  });
}
function admCortePinta(cuerpo, r) {
  const p = r.pendientes || [], re = r.reembolsos || [], de = r.deudas || [], ult = r.ultimo, hayAlgo = p.length || re.length || de.length, aPagar = (r.total || 0) + (r.totalReembolsos || 0) - (r.totalDeudas || 0);
  const fechaCorta = (f) => { const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(f || ''); return m ? `${m[3]}/${m[2]}/${m[1]}` : ''; };
  const vistaH = uiOp.ctVista === 'historial';
  const ren = (marca, titulo, sub, importe, botones, claseImp = '') => `<div class="ct-ren">${marca}<span class="ct-nom"><b>${titulo}</b><small class="tenue">${sub}</small></span><b class="ct-imp ${claseImp}">${importe}</b><span class="ct-bot">${botones}</span></div>`;
  const sub = (t, v) => `<div class="ct-sub"><span>${t}</span><span>${v}</span></div>`;
  const nada = (t) => `<p class="tenue chico ct-vacio">${t}</p>`;
  const hist = r.historial || [];
  const enPesos = (t) => (/^\d+(\.\d+)?$/.test(String(t)) ? pesos(Number(t)) : String(t)); // los cortes guardan el total como texto, a veces sin formato
  cuerpo.innerHTML = `
    <div class="ing-cab"><h2>Corte de pago</h2><div class="segmentos" role="group" aria-label="Vista"><button type="button" data-ctv="actual" class="${vistaH ? '' : 'activo'}" aria-pressed="${!vistaH}">Corte actual</button><button type="button" data-ctv="historial" class="${vistaH ? 'activo' : ''}" aria-pressed="${vistaH}">Historial</button></div></div>
    <div id="ct-actual" class="ct-rej" ${vistaH ? 'hidden' : ''}>
      <div class="ct-hoja">
        <section class="tarjeta ing-caja">
          <div class="ing-cab"><h3>Trámites por pagar</h3><span class="acciones" style="flex-wrap:wrap">${p.length ? '<button class="boton chico fantasma" id="ct-todos">Marcar todos</button><button class="boton chico fantasma" id="ct-nada">Desmarcar todos</button>' : ''}<button class="boton chico" id="ct-agregar">${ic('mas')} Agregar trámite</button></span></div>
          ${p.length ? `<div id="ct-lista">${p.map((x) => ren(`<input type="checkbox" checked data-f="${h(x.fila)}" aria-label="Incluir a ${h(x.nombre)}">`, h(x.nombre), `${h(x.pais)}${x.grupo ? ' · Grupo ' + h(x.grupo) : ''}${x.estatus ? ' · ' + h(x.estatus) : ''}${x.aMano ? ' · agregado a mano' : ''}`, x.monto === null ? '<span class="pildora rojo">sin monto</span>' : pesos(x.monto), `<button class="boton chico fantasma" data-ctq="${h(x.fila)}" aria-label="Quitar de la lista del corte a ${h(x.nombre)}">Quitar</button>`)).join('')}</div>${sub('Subtotal de trámites', '<span id="ct-st"></span>')}` : nada('No hay trámites por pagar.')}
          <p class="tenue chico" style="margin:.6rem 0 0">«Quitar» solo lo saca de este corte: el trámite y su pago en Trámites no cambian. Queda anotado quién y cuándo, y se puede volver a agregar.</p>
          ${(r.quitados || []).length ? `<details style="margin-top:.6rem"><summary>Quitados de este corte (${r.quitados.length})</summary>${r.quitados.map((x) => ren('<span></span>', h(x.nombre), `${h(x.pais)}${x.grupo ? ' · Grupo ' + h(x.grupo) : ''} · Quitó ${h(x.quien || '—')}${x.cuando ? ' · ' + h(fechaHoraCorta(x.cuando)) : ''}`, x.monto === null ? '' : pesos(x.monto), `<button class="boton chico" data-cta="${h(x.fila)}" aria-label="Volver a agregar a ${h(x.nombre)}">Volver a agregar</button>`)).join('')}</details>` : ''}
        </section>
        <section class="tarjeta ing-caja" id="ct-reem">
          <div class="ing-cab"><h3>Reembolsos</h3><button class="boton chico" id="rb-nuevo">${ic('mas')} Agregar reembolso</button></div>
          <p class="tenue chico" style="margin:0">Gastos que Iván pagó y Roxana le devuelve.</p>
          ${re.length ? `<div id="rb-lista">${re.map((x) => ren(`<input type="checkbox" checked data-r="${h(x.id)}" aria-label="Incluir ${h(x.concepto)}">`, h(x.concepto), `${h(fechaCorta(x.fecha))}${x.nota ? ' · ' + h(x.nota) : ''}`, pesos(x.monto), `<button class="boton chico fantasma" data-rbe="${h(x.id)}">Editar</button><button class="boton chico fantasma" data-rbq="${h(x.id)}">Quitar</button>`)).join('')}</div>${sub('Subtotal de reembolsos', '<span id="ct-sr"></span>')}` : nada('Sin reembolsos en este corte.')}
        </section>
        <section class="tarjeta ing-caja" id="ct-deu">
          <div class="ing-cab"><h3>Descuentos</h3><button class="boton chico" id="dd-nuevo">${ic('mas')} Agregar deuda</button></div>
          <p class="tenue chico" style="margin:0">Lo que Iván le debe a Roxana y se resta de este corte.</p>
          ${de.length ? `<div id="dd-lista">${de.map((x) => ren(`<input type="checkbox" checked data-d="${h(x.id)}" aria-label="Incluir ${h(x.concepto)}">`, h(x.concepto), `${h(fechaCorta(x.fecha))}${x.nota ? ' · ' + h(x.nota) : ''}`, '−' + pesos(x.monto), `<button class="boton chico fantasma" data-dde="${h(x.id)}">Editar</button><button class="boton chico fantasma" data-ddq="${h(x.id)}">Quitar</button>`, 'ct-menos')).join('')}</div>${sub('Subtotal de descuentos', '<span id="ct-sd"></span>')}` : nada('Sin descuentos en este corte.')}
        </section>
      </div>
      <aside class="tarjeta ct-lado" aria-live="polite">
        <small class="tenue">Roxana le paga a Iván</small>
        <b class="ct-total" id="ct-suma">${pesos(aPagar)}</b>
        <dl id="ct-desglose"></dl>
        ${hayAlgo ? '<button class="boton primario" id="ct-cerrar">Cerrar corte</button>' : `<p class="chico" style="margin:0">${ic('check')} No hay nada pendiente: todo está pagado.</p>`}
        ${ult ? `<small class="tenue">Último corte: ${h(ult.fecha)} · ${h(enPesos(ult.total))}</small>` : ''}
        ${p.length ? `<div class="ct-paises">${(r.porPais || []).map((x) => `<span class="pildora">${h(x.pais)} · ${x.n} · ${pesos(x.total)}</span>`).join('')}</div>` : ''}
      </aside>
    </div>
    <div id="ct-historial" ${vistaH ? '' : 'hidden'}>
      <div class="ct-rej">
        <section class="tarjeta ing-caja"><h3>Cortes cerrados</h3>${hist.length ? `<table class="ing-tabla"><thead><tr><th>Fecha</th><th class="ct-ancho">Trámites</th><th class="ct-ancho">Reembolsos</th><th class="ct-ancho">Deudas</th><th>Pagado</th></tr></thead><tbody>${hist.map((x, i) => `<tr class="ing-fila" data-cdet="${i}" tabindex="0"><td>${h(x.fecha)}</td><td class="ct-ancho">${h(x.n)}</td><td class="ct-ancho">${h(x.nReem || '—')}</td><td class="ct-ancho">${h(x.nDeu || '—')}</td><td><b>${h(enPesos(x.total))}</b></td></tr>`).join('')}</tbody></table>` : nada('Todavía no hay cortes registrados desde aquí.')}</section>
        <aside class="tarjeta ct-lado" id="ct-comp" aria-live="polite"><small class="tenue">Elige un corte para ver su comprobante.</small></aside>
      </div>
      ${(r.reembolsosPagados || []).length ? `<section class="tarjeta ing-caja"><h3>Reembolsos ya pagados</h3>${tablaAdm(['Pagado el', 'Concepto', 'Monto'], r.reembolsosPagados.map((x) => `<tr><td>${h(fechaCorta(x.pagadoEn))}</td><td>${h(x.concepto)}</td><td style="text-align:right">${pesos(x.monto)}</td></tr>`), (i) => i === 2)}</section>` : ''}
      ${(r.deudasDescontadas || []).length ? `<section class="tarjeta ing-caja"><h3>Deudas ya descontadas</h3>${tablaAdm(['Descontado el', 'Concepto', 'Monto'], r.deudasDescontadas.map((x) => `<tr><td>${h(fechaCorta(x.descontadoEn))}</td><td>${h(x.concepto)}</td><td style="text-align:right">${pesos(x.monto)}</td></tr>`), (i) => i === 2)}</section>` : ''}
    </div>`;
  // Historial: comprobante del corte elegido
  const comprobante = async (i) => {
    const x = hist[i], caja = $('#ct-comp', cuerpo); if (!x || !caja) return;
    $$('[data-cdet]', cuerpo).forEach((t) => t.classList.toggle('activo', Number(t.dataset.cdet) === i));
    caja.dataset.corte = i; caja.innerHTML = '<small class="tenue">Cargando…</small>';
    let d; try { d = await Datos.operacion('opCorteDetalle', Number(x.fila)); } catch (err) { errorOp(err); caja.innerHTML = '<small class="tenue">No se pudo cargar. Vuelve a elegir el corte.</small>'; return; }
    if (caja.dataset.corte !== String(i)) return;
    // El servidor guarda reembolsos y descuentos con el día en UTC (un corte de la noche queda con el día siguiente)
    const diaUtc = (f) => { const m = /^(\d\d)\/(\d\d)\/(\d{4}) (\d\d:\d\d)/.exec(String(f)); return m ? fechaCorta(new Date(`${m[3]}-${m[2]}-${m[1]}T${m[4]}:00-06:00`).toISOString()) : String(f).slice(0, 10); };
    const tram = d.tramites || [], dia = diaUtc(x.fecha), unico = hist.filter((y) => diaUtc(y.fecha) === dia).length === 1;
    const del = (l, campo) => (unico ? (l || []).filter((y) => fechaCorta(y[campo]) === dia) : []);
    const reP = del(r.reembolsosPagados, 'pagadoEn'), deP = del(r.deudasDescontadas, 'descontadoEn');
    const par = (t, v) => `<dt>${h(t)}</dt><dd>${h(v)}</dd>`;
    const lineas = par(`${x.n} trámites`, tram.length === Number(x.n) ? pesos(tram.reduce((s, t) => s + (t.monto || 0), 0)) : '—')
      + (Number(x.nReem) ? (reP.length === Number(x.nReem) ? reP.map((y) => par(y.concepto, pesos(y.monto))).join('') : par('Reembolsos', String(x.nReem))) : '')
      + (Number(x.nDeu) ? (deP.length === Number(x.nDeu) ? deP.map((y) => par(y.concepto, '−' + pesos(y.monto))).join('') : par('Deudas descontadas', String(x.nDeu))) : '');
    caja.innerHTML = `<h3>Comprobante</h3><small class="tenue">Corte del ${h(x.fecha)} · ${h(x.quien)}</small><b class="ct-total">${h(enPesos(x.total))}</b><dl>${lineas}</dl>
      <details><summary>Ver los trámites (${tram.length})</summary>${tram.map((t) => ren('<span></span>', h(t.nombre), `${h(t.pais)}${t.grupo ? ' · Grupo ' + h(t.grupo) : ''}`, t.monto === null ? 'sin monto' : pesos(t.monto), '')).join('')}</details>
      ${tram.length !== Number(x.n) ? `<small class="tenue">El corte registra ${h(x.n)} trámites y su lista conserva ${tram.length}.</small>` : ''}
      <button type="button" class="boton" id="ct-copia">Copiar resumen</button>`;
    $('#ct-copia', caja).addEventListener('click', () => {
      const texto = [`Corte del ${x.fecha}`, ...[...caja.querySelectorAll('dl dt')].map((t) => `${t.textContent}: ${t.nextElementSibling.textContent}`), `Total: ${enPesos(x.total)}`].join('\n');
      navigator.clipboard.writeText(texto).then(() => toast('Resumen copiado'), () => toast('No se pudo copiar', 'error'));
    });
  };
  const verVista = (v) => {
    uiOp.ctVista = v;
    $('#ct-actual', cuerpo).hidden = v === 'historial'; $('#ct-historial', cuerpo).hidden = v !== 'historial';
    $$('[data-ctv]', cuerpo).forEach((b) => { const si = b.dataset.ctv === v; b.classList.toggle('activo', si); b.setAttribute('aria-pressed', si); });
    if (v === 'historial' && !$('#ct-comp', cuerpo).dataset.corte) comprobante(0);
  };
  $$('[data-ctv]', cuerpo).forEach((b) => b.addEventListener('click', () => verVista(b.dataset.ctv)));
  $$('[data-cdet]', cuerpo).forEach((t) => { t.addEventListener('click', () => comprobante(Number(t.dataset.cdet))); t.addEventListener('keydown', (e) => { if (e.key === 'Enter') comprobante(Number(t.dataset.cdet)); }); });
  if (vistaH) comprobante(0);
  // Reembolsos: agregar, editar, quitar
  const formReembolso = (x, deuda) => abrirDialogo(`
    <form id="dlg-f"><div class="dialogo-cab"><h2>${deuda ? (x ? 'Editar deuda' : 'Agregar deuda') : (x ? 'Editar reembolso' : 'Agregar reembolso')}</h2><p>${deuda ? 'Algo que Iván le debe a Roxana y se descuenta de lo que ella le paga en el corte.' : 'Algo que Iván pagó y Roxana debe devolverle.'} El monto es en pesos mexicanos.</p></div>
    <div class="dialogo-cuerpo" style="padding:0 1.2rem">
      <label class="campo"><span>Concepto</span><input name="concepto" required maxlength="200" value="${h(x ? x.concepto : '')}" placeholder="${deuda ? 'Ej. Material que Roxana compró para Iván' : 'Ej. Tarifa consular de Juan Pérez'}"></label>
      <label class="campo"><span>Monto (MXN)</span><input name="monto" required inputmode="decimal" value="${x ? h(x.monto) : ''}" placeholder="0.00"></label>
      <label class="campo"><span>${deuda ? 'Fecha' : 'Fecha del gasto'}</span><input name="fecha" type="date" value="${h(x ? x.fecha : new Date().toISOString().slice(0, 10))}"></label>
      <label class="campo"><span>Nota (opcional)</span><input name="nota" maxlength="300" value="${h(x ? x.nota : '')}"></label>
    </div>
    <div class="dialogo-pie"><button type="button" class="boton fantasma" data-cerrar>Cancelar</button><button class="boton primario">${x ? 'Guardar cambios' : 'Agregar'}</button></div></form>`,
  (d, cerrar) => { const f = $('#dlg-f', d); f.concepto.focus(); f.addEventListener('submit', (e) => { e.preventDefault(); const monto = Number(String(f.monto.value).replace(/[$,\s]/g, '')); if (!(monto > 0)) { toast('Escribe un monto en pesos mayor a cero.', 'error'); return; } cerrar({ concepto: f.concepto.value.trim(), monto, fecha: f.fecha.value, nota: f.nota.value.trim() }); }); });
  const guardaReembolso = async (fn, args, msg) => { try { const res = await Datos.operacion(fn, ...args); toast(msg); admCorte(cuerpo, res.corte); } catch (err) { errorOp(err); admCorte(cuerpo); } };
  $('#rb-nuevo', cuerpo).addEventListener('click', async () => { const v = await formReembolso(null); if (v) guardaReembolso('opReembolsoAgrega', [v], 'Reembolso agregado'); });
  $('#dd-nuevo', cuerpo).addEventListener('click', async () => { const v = await formReembolso(null, true); if (v) guardaReembolso('opDeudaAgrega', [v], 'Deuda agregada'); });
  const deuPorId = Object.fromEntries(de.map((x) => [x.id, x]));
  $$('[data-dde]', cuerpo).forEach((b) => b.addEventListener('click', async () => { const v = await formReembolso(deuPorId[b.dataset.dde], true); if (v) guardaReembolso('opDeudaEdita', [b.dataset.dde, v], 'Deuda actualizada'); }));
  $$('[data-ddq]', cuerpo).forEach((b) => b.addEventListener('click', async () => {
    const x = deuPorId[b.dataset.ddq];
    if (await confirmarLista({ titulo: 'Quitar esta deuda', lineas: [`${x.concepto} · ${pesos(x.monto)}`], nota: 'Deja de descontarse en el corte. Si fue un error, vuelve a agregarla.', boton: 'Quitar', peligro: true })) guardaReembolso('opDeudaQuita', [x.id], 'Deuda quitada');
  }));
  const reemPorId = Object.fromEntries(re.map((x) => [x.id, x]));
  $$('[data-rbe]', cuerpo).forEach((b) => b.addEventListener('click', async () => { const v = await formReembolso(reemPorId[b.dataset.rbe]); if (v) guardaReembolso('opReembolsoEdita', [b.dataset.rbe, v], 'Reembolso actualizado'); }));
  $$('[data-rbq]', cuerpo).forEach((b) => b.addEventListener('click', async () => {
    const x = reemPorId[b.dataset.rbq];
    if (await confirmarLista({ titulo: 'Quitar este reembolso', lineas: [`${x.concepto} · ${pesos(x.monto)}`], nota: 'Deja de contar en el corte. Si fue un error, vuelve a agregarlo.', boton: 'Quitar', peligro: true })) guardaReembolso('opReembolsoQuita', [x.id], 'Reembolso quitado');
  }));
  // Trámites: quitar de la lista / agregar (solo la lista del corte; Trámites no cambia)
  const quitaFila = async (fn, x, msg) => { try { const res = await Datos.operacion(fn, x.fila, x.nombre); toast(msg); admCorte(cuerpo, res.corte); } catch (err) { errorOp(err); admCorte(cuerpo); } };
  const porFilaTodas = Object.fromEntries(p.concat(r.quitados || []).map((x) => [String(x.fila), x]));
  $$('[data-ctq]', cuerpo).forEach((b) => b.addEventListener('click', async () => {
    const x = porFilaTodas[b.dataset.ctq];
    if (await confirmarLista({ titulo: 'Quitar de la lista del corte', lineas: [`${x.nombre} · ${x.pais}${x.monto === null ? '' : ' · ' + pesos(x.monto)}`], nota: 'Solo sale de este corte. El trámite y su pago no se tocan, y puedes volver a agregarlo.', boton: 'Quitar de la lista', peligro: true })) quitaFila('opCorteQuita', x, 'Quitado de la lista del corte');
  }));
  $$('[data-cta]', cuerpo).forEach((b) => b.addEventListener('click', () => quitaFila('opCorteAgrega', porFilaTodas[b.dataset.cta], 'Agregado a la lista del corte')));
  $('#ct-agregar', cuerpo).addEventListener('click', async (ev) => {
    const btn = ev.currentTarget; btn.disabled = true;
    let otros; try { otros = (await Datos.operacion('opCorteOtros')).filas || []; } catch (err) { errorOp(err); btn.disabled = false; return; }
    btn.disabled = false;
    const x = await elegirTramiteCorte(otros); if (x) quitaFila('opCorteAgrega', x, 'Agregado a la lista del corte');
  });
  if (!hayAlgo) return;
  const porFila = Object.fromEntries(p.map((x) => [String(x.fila), x]));
  const cajas = $$('#ct-lista input[type=checkbox]', cuerpo), cajasR = $$('#rb-lista input[type=checkbox]', cuerpo), cajasD = $$('#dd-lista input[type=checkbox]', cuerpo);
  const elegidos = () => cajas.filter((c) => c.checked).map((c) => porFila[c.dataset.f]);
  const elegidosR = () => cajasR.filter((c) => c.checked).map((c) => reemPorId[c.dataset.r]);
  const elegidosD = () => cajasD.filter((c) => c.checked).map((c) => deuPorId[c.dataset.d]);
  const suma = (e) => e.reduce((t, x) => t + (x.monto === null ? 0 : x.monto), 0);
  const cuenta = () => {
    const e = elegidos(), er = elegidosR(), ed = elegidosD(), sm = e.filter((x) => x.monto === null).length;
    const pon = (id, t) => { const n = $(id, cuerpo); if (n) n.textContent = t; };
    pon('#ct-st', pesos(suma(e))); pon('#ct-sr', pesos(suma(er))); pon('#ct-sd', '−' + pesos(suma(ed)));
    pon('#ct-suma', pesos(suma(e) + suma(er) - suma(ed)));
    $('#ct-desglose', cuerpo).innerHTML = `<dt>${e.length} trámite${e.length === 1 ? '' : 's'}${sm ? ` (${sm} sin monto)` : ''}</dt><dd>${pesos(suma(e))}</dd><dt>Reembolsos</dt><dd>+${pesos(suma(er))}</dd><dt>Descuentos</dt><dd class="ct-menos">−${pesos(suma(ed))}</dd>`;
    $$('.ct-ren input', cuerpo).forEach((c) => c.closest('.ct-ren').classList.toggle('fuera', !c.checked));
    $('#ct-cerrar').disabled = !e.length && !er.length && !ed.length;
  };
  [...cajas, ...cajasR, ...cajasD].forEach((c) => c.addEventListener('change', cuenta));
  $('#ct-todos')?.addEventListener('click', () => { cajas.forEach((c) => { c.checked = true; }); cuenta(); });
  $('#ct-nada')?.addEventListener('click', () => { cajas.forEach((c) => { c.checked = false; }); cuenta(); });
  $('#ct-cerrar').addEventListener('click', async (ev) => {
    const b = ev.currentTarget, e = elegidos(), er = elegidosR(), ed = elegidosD(), t = suma(e) + suma(er) - suma(ed); if (!e.length && !er.length && !ed.length) return;
    if (!(await confirmarLista({ titulo: `Cerrar el corte: ${e.length} trámite${e.length === 1 ? '' : 's'}${er.length ? ` y ${er.length} reembolso${er.length === 1 ? '' : 's'}` : ''}${ed.length ? ` menos ${ed.length} deuda${ed.length === 1 ? '' : 's'}` : ''} · Roxana paga ${pesos(t)}`, lineas: e.map((x) => x.nombre + (x.monto === null ? ' · sin monto' : ' · ' + pesos(x.monto))).concat(er.map((x) => 'Reembolso: ' + x.concepto + ' · ' + pesos(x.monto)), ed.map((x) => 'Deuda de Iván (se descuenta): ' + x.concepto + ' · −' + pesos(x.monto))), nota: 'Los trámites se marcarán como «Pagado» con la fecha de hoy y las deudas quedarán como descontadas.', boton: 'Cerrar el corte' }))) return;
    b.disabled = true; b.textContent = 'Cerrando…';
    try {
      const res = await Datos.operacion('opCorteCierra', { idOp: 'c' + Date.now() + Math.random().toString(36).slice(2, 8), filas: e.map((x) => x.fila), nombres: e.map((x) => x.nombre), reembolsos: er.map((x) => x.id), deudas: ed.map((x) => x.id), total: t });
      toast(`Corte cerrado: ${res.n} trámite${res.n === 1 ? '' : 's'}${res.nReem ? ` y ${res.nReem} reembolso${res.nReem === 1 ? '' : 's'}` : ''}${res.nDeu ? ` menos ${res.nDeu} deuda${res.nDeu === 1 ? '' : 's'}` : ''} · ${pesos(res.total)}`);
      uiOp.ctVista = 'historial'; admCorte(cuerpo, res.corte);
    } catch (err) { errorOp(err); admCorte(cuerpo); }
  });
  cuenta();
}

// Encuestas de satisfacción: las respuestas del link público (/encuesta/); la página cuenta todo (opEncuestas solo entrega las filas).
async function admEncuestas(cuerpo, dado) { return dado ? admEncuestasPinta(cuerpo, dado) : leerOp('opEncuestas', [], (r) => admEncuestasPinta(cuerpo, r)); }
const MENSAJE_ENCUESTA = '¡Hola! Gracias por confiar en Trámite Fácil México 🙌\nNos encantaría conocer tu opinión sobre el servicio. Son solo un par de minutos:\nhttps://tramitefacilmexico.github.io/formulario/encuesta/\n¡Gracias por ayudarnos a mejorar!';
function admEncuestasPinta(cuerpo, r) {
  const todas = r.encuestas || [], dias = { todo: 0, '30': 30, '90': 90, '365': 365 }[uiOp.encPer] || 0, corte = dias ? Date.now() - dias * 86400000 : 0;
  const tramites = [...new Set(todas.flatMap((e) => (e.servicios || []).map((x) => (x === 'Otro' && e.otro_servicio ? 'Otro: ' + e.otro_servicio : x))))].sort();
  const lista = todas.filter((e) => new Date(e.creada).getTime() >= corte && (!uiOp.encTram || (e.servicios || []).includes(uiOp.encTram)));
  const n = lista.length, pct = (k) => (n ? Math.round((k * 100) / n) + '%' : '—');
  const prom = n ? (lista.reduce((t, e) => t + e.calificacion, 0) / n).toFixed(2) : '—';
  const rec = lista.filter((e) => e.recomienda === 'Sí, sin duda' || e.recomienda === 'Probablemente sí').length;
  const sat = lista.filter((e) => e.calificacion >= 4).length, dif = lista.filter((e) => e.dificil === 'Sí').length;
  const cuenta = (orden, fn) => orden.map((k) => [k, lista.filter((e) => fn(e, k)).length]);
  const barras = (t, filas) => { const max = Math.max(1, ...filas.map((f) => f[1])); return `<section class="tarjeta" style="padding:.8rem 1rem;flex:1;min-width:18rem"><b>${h(t)}</b>${filas.map(([k, v]) => `<div style="display:flex;align-items:center;gap:.5rem;margin-top:.45rem;font-size:.9rem"><span style="width:44%;min-width:7rem">${h(k)}</span><span style="flex:1;background:var(--hover);border-radius:6px;height:.8rem"><span style="display:block;height:100%;width:${(v * 100) / max}%;background:var(--verde,#80c040);border-radius:6px"></span></span><b style="width:5.5rem;text-align:right">${v}${n ? ` · ${Math.round((v * 100) / n)}%` : ''}</b></div>`).join('')}</section>`; };
  const SERV = [...new Set(lista.flatMap((e) => e.servicios || []))];
  const porServ = SERV.map((k) => [k, lista.filter((e) => (e.servicios || []).includes(k)).length]).sort((a, b) => b[1] - a[1]);
  const comentarios = lista.filter((e) => e.comentario || e.dificil_detalle);
  const fecha = (x) => new Date(x).toLocaleDateString('es-MX', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'America/Mexico_City' });
  cuerpo.innerHTML = `
    <p class="tenue chico" style="margin:0 0 .7rem">Respuestas del link de encuesta (aparte del formulario). El link y el código QR están en la carpeta del proyecto; el link es <b>https://tramitefacilmexico.github.io/formulario/encuesta/</b>.</p>
    <div class="herramientas" style="margin-bottom:.7rem;gap:.6rem">
      <select id="enc-per" aria-label="Periodo">${[['todo', 'Todo el tiempo'], ['30', 'Últimos 30 días'], ['90', 'Últimos 90 días'], ['365', 'Último año']].map(([k, t]) => `<option value="${k}" ${k === uiOp.encPer ? 'selected' : ''}>${t}</option>`).join('')}</select>
      <select id="enc-tram" aria-label="Trámite"><option value="">Todos los trámites</option>${tramites.filter((x) => !x.startsWith('Otro:')).map((t) => `<option ${t === uiOp.encTram ? 'selected' : ''}>${h(t)}</option>`).join('')}</select>
    </div>
    <section class="tarjeta" style="padding:.8rem 1rem;margin-bottom:.8rem"><div style="display:flex;justify-content:space-between;align-items:center;gap:.6rem;flex-wrap:wrap"><b>Mensaje para WhatsApp</b><button class="boton" id="enc-copia" type="button">Copiar mensaje</button></div><pre id="enc-msg" style="white-space:pre-wrap;font:inherit;margin:.6rem 0 0;padding:.7rem .8rem;background:var(--superficie-2);color:var(--texto);border:1px solid var(--linea);border-radius:8px">${h(MENSAJE_ENCUESTA)}</pre></section>
    ${!todas.length ? '<section class="tarjeta"><div class="vacio">Todavía no hay respuestas.</div></section>' : `
    <div style="display:flex;gap:.7rem;flex-wrap:wrap;margin-bottom:.8rem">${kpiAdm('Respuestas', String(n))}${kpiAdm('Calificación promedio', prom, 'de 5')}${kpiAdm('Satisfechos (4 y 5)', pct(sat))}${kpiAdm('Recomendarían', pct(rec), 'sí o probablemente sí')}${kpiAdm('Algo difícil de entender', pct(dif), dif + ' personas')}</div>
    <div style="display:flex;gap:.7rem;flex-wrap:wrap;margin-bottom:.8rem">
      ${barras('Calificación', cuenta(['5', '4', '3', '2', '1'], (e, k) => String(e.calificacion) === k).map(([k, v]) => [k + ' ★', v]))}
      ${barras('¿Recomendarían?', cuenta(['Sí, sin duda', 'Probablemente sí', 'No estoy seguro/a', 'Probablemente no', 'No'], (e, k) => e.recomienda === k))}
      ${barras('Calidad y precio', cuenta(['Muy buena', 'Buena', 'Regular', 'Mejorable'], (e, k) => e.precio === k))}
      ${barras('Lo más valorado', cuenta(['Claridad en la información', 'Rapidez en la gestión', 'Profesionalismo en la atención', 'Atención personalizada', 'Seguimiento del proceso', 'Ninguno de los anteriores'], (e, k) => (e.aspectos || []).includes(k)))}
      ${barras('Trámites encuestados', porServ)}
    </div>
    <section class="tarjeta" style="padding:.8rem 1rem"><b>Respuestas (${n})</b>
      ${!n ? '<div class="vacio">Sin respuestas con este filtro.</div>' : tablaAdm(['Fecha', 'Nombre', 'Trámite', 'Cal.', 'Recomienda', 'Precio', 'Comentario'], lista.map((e) => `<tr><td data-l="Fecha">${fecha(e.creada)}</td><td data-l="Nombre">${h(e.nombre)}</td><td data-l="Trámite">${h((e.servicios || []).map((x) => (x === 'Otro' && e.otro_servicio ? 'Otro: ' + e.otro_servicio : x)).join(', '))}</td><td data-l="Cal.">${e.calificacion} ★</td><td data-l="Recomienda">${h(e.recomienda)}</td><td data-l="Precio">${h(e.precio)}</td><td data-l="Comentario">${h(e.comentario || '')}${e.dificil_detalle ? `<div class="tenue chico">Difícil: ${h(e.dificil_detalle)}</div>` : ''}</td></tr>`))}
    </section>`}`;
  $('#enc-copia')?.addEventListener('click', () => copiarTexto(MENSAJE_ENCUESTA, 'Mensaje copiado'));
  $('#enc-per')?.addEventListener('change', (e) => { uiOp.encPer = e.target.value; admEncuestasPinta(cuerpo, r); });
  $('#enc-tram')?.addEventListener('change', (e) => { uiOp.encTram = e.target.value; admEncuestasPinta(cuerpo, r); });
}

async function admResumen(cuerpo, dado) { return dado ? admResumenPinta(cuerpo, dado) : leerOp('opResumen', [], (r) => admResumenPinta(cuerpo, r)); }
// Reporte de ingresos (30-dic, pedido por Iván): trámites pagados por mes más la quincena fija. Los datos llegan sin nombres en r.ingresos.
const ING_CORTO = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const ING_LARGO = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
function ingMeses_(d) {
  const g = {}, mes = (k) => (g[k] = g[k] || { k, a: +k.slice(0, 4), m: +k.slice(5) - 1, v: 0, n: 0, fijo: 0, quincenas: [], paises: [] });
  d.filas.forEach(([k, pais, monto, n]) => { const x = mes(k); x.v += monto; x.n += n; x.paises.push([pais, monto, n]); });
  d.quincena.fechas.forEach((f) => { const x = mes(f.slice(0, 7)); x.fijo += d.quincena.monto; x.quincenas.push(f); });
  const claves = Object.keys(g).sort(), hoy = d.hoy.slice(0, 7), lista = [];
  if (!claves.length) return lista;
  for (let y = +claves[0].slice(0, 4), m = +claves[0].slice(5); ; m === 12 ? (y++, m = 1) : m++) {
    const k = `${y}-${String(m).padStart(2, '0')}`; if (k > hoy) break;
    const x = mes(k); x.total = x.v + x.fijo; lista.push(x);
  }
  return lista;
}
function ingPinta_(zona, d) {
  const todos = ingMeses_(d);
  if (!todos.length) { zona.innerHTML = '<section class="tarjeta" style="margin-bottom:.8rem"><div class="vacio">Todavía no hay pagos con fecha.</div></section>'; return; }
  const anios = [...new Set(todos.map((x) => x.a))].reverse();
  const de = (p) => (p === 'u12' ? todos.slice(-12) : todos.filter((x) => x.a === +p));
  const suma = (a, c) => a.reduce((t, x) => t + x[c], 0);
  let per = String(anios[0]), sel = todos[todos.length - 1].k;
  const pinta = () => {
    const L = de(per); if (!L.some((x) => x.k === sel)) sel = L[L.length - 1].k;
    const tot = suma(L, 'total'), prom = tot / L.length, v = suma(L, 'v'), fj = suma(L, 'fijo'), quincena = d.quincena.monto, fijoMes = quincena * 2;
    const ant = per === 'u12' ? todos.slice(-24, -12) : de(String(+per - 1));
    let cmp;
    if (ant.length) { const pa = suma(ant, 'total') / ant.length, dif = (prom / pa - 1) * 100; cmp = [`Frente a ${per === 'u12' ? 'los 12 meses anteriores' : +per - 1}`, `${dif >= 0 ? '+' : '−'}${Math.abs(dif).toFixed(0)} %`, `Antes: ${pesos(Math.round(pa))} al mes`]; }
    else { const mejor = [...L].sort((a, b) => b.total - a.total)[0]; cmp = ['Mejor mes', pesos(mejor.total), `${ING_LARGO[mejor.m]} ${mejor.a}`]; }
    const conSig = (per === 'u12' || per === String(anios[0])) && fj / L.length < fijoMes * 0.9;
    const max = Math.max(1, ...L.map((x) => x.total)) * 1.05, s = L.find((x) => x.k === sel), difS = s.total - prom;
    const paises = {}; L.forEach((x) => x.paises.forEach(([c, m, n]) => { const p = (paises[c] = paises[c] || [0, 0]); p[0] += n; p[1] += m; }));
    const cel = (t, val) => `<tr><td>${h(t)}</td><td>${h(val)}</td></tr>`;
    zona.innerHTML = `
      <div class="ing-cab"><h2>${d.propio ? 'Mis ingresos' : 'Pagos a Iván'}</h2><div class="segmentos" role="group" aria-label="Periodo">${anios.map((a) => [String(a), String(a)]).concat([['u12', 'Últimos 12 meses']]).map(([k, t]) => `<button type="button" data-per="${k}" class="${k === per ? 'activo' : ''}" aria-pressed="${k === per}">${t}</button>`).join('')}</div></div>
      <section class="tarjeta ing-cifras">
        <div><small class="tenue">Promedio al mes</small><b class="ing-grande">${pesos(Math.round(prom))}</b><span>${fj ? `${pesos(Math.round(v / L.length))} de trámites y ${pesos(Math.round(fj / L.length))} de quincena fija` : 'Solo trámites'}</span>${conSig ? `<span class="ing-sig">Con ${pesos(fijoMes)} fijos al mes, serían cerca de ${pesos(Math.round(fijoMes + v / L.length))} si los trámites se mantienen.</span>` : ''}</div>
        <div><small class="tenue">${per === 'u12' ? 'Total de los últimos 12 meses' : 'Total ' + per}</small><b>${pesos(tot)}</b><span>${suma(L, 'n').toLocaleString('en-US')} trámites. Por cobrar hoy: ${pesos(d.porCobrar)}</span></div>
        <div><small class="tenue">${h(cmp[0])}</small><b>${h(cmp[1])}</b><span>${h(cmp[2])}</span></div>
      </section>
      <section class="tarjeta ing-caja">
        <div class="ing-cab"><h3>Mes por mes</h3><div class="ing-ley"><span><i class="ing-f"></i>Quincenas</span><span><i class="ing-v"></i>Trámites</span><span>- - Promedio</span></div></div>
        <div class="ing-graf">${L.map((x) => { const t = `${ING_LARGO[x.m]} ${x.a}: ${pesos(x.total)}`; return `<button type="button" class="ing-col" data-mes="${x.k}" aria-pressed="${x.k === sel}" title="${t}" aria-label="${t}">${x.v ? `<i class="ing-v" style="height:${(x.v / max) * 100}%"></i>` : ''}${x.fijo ? `<i class="ing-f" style="height:${(x.fijo / max) * 100}%"></i>` : ''}</button>`; }).join('')}<div class="ing-media" style="bottom:${(prom / max) * 100}%"></div></div>
        <div class="ing-ejes">${L.map((x) => `<span class="${x.k === sel ? 'activo' : ''}">${ING_CORTO[x.m]}</span>`).join('')}</div>
      </section>
      <div class="ing-dos">
        <section class="tarjeta ing-caja"><h3>${ING_LARGO[s.m]} ${s.a}</h3><table class="ing-tabla"><tbody>${s.quincenas.map((f) => cel(`Quincena fija (${+f.slice(8)} ${ING_CORTO[s.m]})`, pesos(quincena))).join('')}${cel(`${s.n} ${s.n === 1 ? 'trámite' : 'trámites'}`, pesos(s.v))}<tr class="ing-total"><td>Total del mes</td><td>${pesos(s.total)}</td></tr>${cel('Frente al promedio', (difS >= 0 ? '+' : '−') + pesos(Math.round(Math.abs(difS))))}</tbody></table></section>
        <section class="tarjeta ing-caja"><h3>Trámites por país</h3><table class="ing-tabla"><thead><tr><th>País</th><th>Trámites</th><th>Monto</th><th>Parte</th></tr></thead><tbody>${Object.entries(paises).sort((a, b) => b[1][1] - a[1][1]).map(([c, [n, m]]) => `<tr><td>${h(c)}</td><td>${n}</td><td>${pesos(m)}</td><td>${Math.round((m / v) * 100)} %</td></tr>`).join('')}</tbody></table></section>
      </div>
      <section class="tarjeta ing-caja"><h3>Resumen del periodo</h3><table class="ing-tabla"><thead><tr><th>Mes</th><th>Quincenas</th><th>Trámites</th><th>Total</th></tr></thead><tbody>${[...L].reverse().map((x) => `<tr data-mes="${x.k}" tabindex="0" class="ing-fila${x.k === sel ? ' activo' : ''}"><td>${ING_LARGO[x.m]} ${x.a}</td><td>${x.fijo ? pesos(x.fijo) : '—'}</td><td>${pesos(x.v)}</td><td>${pesos(x.total)}</td></tr>`).join('')}<tr class="ing-total"><td>Total</td><td>${fj ? pesos(fj) : '—'}</td><td>${pesos(v)}</td><td>${pesos(tot)}</td></tr></tbody></table></section>
      ${d.sinFecha.n ? `<p class="tenue chico" style="margin:0 0 .8rem">No se incluyen ${pesos(d.sinFecha.total)} de ${d.sinFecha.n} trámites sin fecha de pago.</p>` : ''}`;
  };
  zona.onclick = (e) => {
    const p = e.target.closest('[data-per]'), m = e.target.closest('[data-mes]');
    if (p) { per = p.dataset.per; const L = de(per); sel = L[L.length - 1].k; } else if (m) sel = m.dataset.mes; else return;
    pinta();
  };
  zona.onkeydown = (e) => { const m = e.key === 'Enter' && e.target.closest('tr[data-mes]'); if (m) { sel = m.dataset.mes; pinta(); } };
  pinta();
}
function admResumenPinta(cuerpo, r) {
  const tablas = (r.tablas || []).filter((tb) => !r.ingresos || !/^pagado por (año|mes)/i.test(tb.t));
  cuerpo.innerHTML = `
    <div id="ing-zona"></div>
    <details class="ing-mas"><summary>Prospectos, tiempos de trámite y otras tablas</summary><div id="ing-otros">
    ${tablas.map((tb) => `<section class="tarjeta" style="margin-bottom:.8rem"><div style="padding:.8rem 1rem 0"><b>${h(tb.t)}</b></div>${tablaAdm(tb.enc, tb.filas.map((f) => `<tr style="${/^total/i.test(String(f[0])) ? 'font-weight:700' : ''}">${f.map((c, i) => `<td data-l="${h(tb.enc[i] || '')}" style="${i ? 'text-align:right' : ''}">${h(c)}</td>`).join('')}</tr>`), (i) => i > 0, 'tabla-rotulos')}</section>`).join('')}
    </div></details>`;
  if (r.ingresos) ingPinta_($('#ing-zona', cuerpo), r.ingresos);
  resumenClientes_($('#ing-otros', cuerpo));
}

// ---- Resumen: prospectos que terminan pagando y cuánto tarda cada trámite (sale de lo que la app ya tiene cargado) ----
const RS_DESDE = '2026-12-09';          // la app empezó a usarse ese día; lo anterior se importó y no dice cuándo llegó ni cuánto tardó
const RS_NO_PROSPECTO = ['App', 'Odoo', 'Histórico', 'Operación']; // fichas que la app crea o importa de quien ya era cliente
const RS_PAGARON = ['Trámite pagado', 'En trámite', 'Trámite finalizado'];
function rsEmbudo_(personas, clave) {
  const g = {};
  personas.filter((p) => !p.esEmpresa && !RS_NO_PROSPECTO.includes(p.origen) && String(p.creado || '').slice(0, 10) >= RS_DESDE).forEach((p) => {
    const x = (g[clave(p)] = g[clave(p)] || { n: 0, pag: 0, per: 0 });
    x.n++; if (RS_PAGARON.includes(p.estado)) x.pag++; else if (p.estado === 'Perdido') x.per++;
  });
  return g;
}
/** Días de cada trámite: solo casos que alguien terminó en la app (con su anotación), no los cerrados al importar. */
function rsTiempos_(casos) {
  const g = {};
  casos.filter((c) => c.estado === 'Terminado' && c.cerrado && !/\(histórico\)/i.test(c.tramite || '') && String(c.cerrado).slice(0, 10) > RS_DESDE && (c.bitacora || []).some((b) => /^Caso (terminado|finalizado)/.test(b.que || ''))).forEach((c) => {
    const dias = Math.round((Date.parse(String(c.cerrado).slice(0, 10)) - Date.parse(String(c.creado || '').slice(0, 10))) / 864e5);
    if (dias >= 0) (g[c.tramite || c.tramiteId] = g[c.tramite || c.tramiteId] || []).push(dias);
  });
  return Object.entries(g).map(([tramite, d]) => { d.sort((a, b) => a - b); const m = d.length >> 1;
    return { tramite, n: d.length, tipico: Math.round(d.length % 2 ? d[m] : (d[m - 1] + d[m]) / 2), min: d[0], max: d[d.length - 1] }; }).sort((a, b) => b.n - a.n);
}
async function resumenClientes_(cuerpo) {
  const marca = document.createElement('div'); cuerpo.appendChild(marca);
  let personas, casos;
  try { [personas, casos] = await Promise.all([Datos.listar('personas'), Datos.listar('casos')]); } catch (e) { return; }
  if (!marca.isConnected) return;
  const pct = (a, t) => (t ? Math.round((a / t) * 100) + ' %' : '—');
  const tabla = (titulo, nota, enc, filas) => `<section class="tarjeta" style="margin-bottom:.8rem"><div style="padding:.8rem 1rem 0"><b>${h(titulo)}</b><p class="tenue chico" style="margin:.2rem 0 .4rem">${h(nota)}</p></div>${filas.length
    ? tablaAdm(enc, filas.map((f) => `<tr style="${f[0] === 'Total' ? 'font-weight:700' : ''}">${f.map((v, i) => `<td data-l="${h(enc[i])}" style="${i ? 'text-align:right' : ''}">${h(String(v))}</td>`).join('')}</tr>`), (i) => i > 0, 'tabla-rotulos')
    : '<div class="vacio">Todavía no hay datos.</div>'}</section>`;
  const embudo = (g, orden) => {
    const filas = Object.keys(g).sort(orden(g)).map((k) => [k, g[k].n, g[k].pag, g[k].n - g[k].pag - g[k].per, g[k].per, pct(g[k].pag, g[k].n)]);
    const t = Object.values(g).reduce((a, x) => ({ n: a.n + x.n, pag: a.pag + x.pag, per: a.per + x.per }), { n: 0, pag: 0, per: 0 });
    return filas.length ? filas.concat([['Total', t.n, t.pag, t.n - t.pag - t.per, t.per, pct(t.pag, t.n)]]) : [];
  };
  const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const porOrigen = rsEmbudo_(personas, (p) => p.origen || 'Sin origen');
  const porMes = rsEmbudo_(personas, (p) => `${MES[+String(p.creado).slice(5, 7) - 1]} ${String(p.creado).slice(0, 4)}`);
  const claveMes = (k) => k.slice(4) + String(MES.indexOf(k.slice(0, 3))).padStart(2, '0');
  const columnas = (primera) => [primera, 'Prospectos', 'Pagaron', 'Aún sin pagar', 'Perdidos', '% que paga'];
  marca.innerHTML =
    tabla('Prospectos que terminan pagando, por origen', 'Desde el 9 de diciembre. No cuenta las fichas que se crean solas al hacer un link o un caso, ni las importadas.', columnas('Origen'), embudo(porOrigen, (g) => (a, b) => g[b].n - g[a].n))
    + tabla('Prospectos que terminan pagando, por mes en que llegaron', 'Un mes reciente puede subir cuando más de ellos paguen.', columnas('Mes'), embudo(porMes, () => (a, b) => claveMes(a).localeCompare(claveMes(b))))
    + tabla('Cuánto tarda cada trámite', 'Días desde que se creó el caso hasta que se terminó en la app, sin contar los históricos. «Típico» es el valor de en medio.', ['Trámite', 'Casos terminados', 'Días (típico)', 'Más rápido', 'Más lento'], rsTiempos_(casos).map((x) => [x.tramite, x.n, x.tipico, x.min, x.max]));
}

// Cobros a clientes (opCobros): r.meses = { 'aaaa-mm': [pedidos, monto, [por trámite]] }.
const COB_TRAMITES = ['Visa EE. UU.', 'Visa China', 'Visa Canadá', 'eTA Canadá', 'e-Visa Tailandia', 'Global Entry', 'Adelanto de cita', 'Otros'];
async function admCobros(cuerpo, dado) { return dado ? admCobrosPinta(cuerpo, dado) : leerOp('opCobros', [], (r) => admCobrosPinta(cuerpo, r)); }
function admCobrosPinta(cuerpo, r) {
  const hoy = String(r.hoy).slice(0, 7), D = r.meses, claves = Object.keys(D).sort(), primero = claves[0] || hoy;
  const clave = (a, i) => `${a}-${String(i + 1).padStart(2, '0')}`, de = (k) => D[k] || [0, 0, []];
  const parcial = (k) => k === hoy || (r.parciales || []).includes(k);
  const anios = [...new Set(claves.map((k) => +k.slice(0, 4)).concat(+hoy.slice(0, 4)))].sort((a, b) => b - a);
  let an = anios.find((a) => claves.some((k) => k.startsWith(String(a)))) || anios[0], sel = null;
  const pinta = () => {
    const meses = [...Array(12).keys()].filter((i) => clave(an, i) >= primero && clave(an, i) <= hoy);
    const cerrados = meses.filter((i) => !parcial(clave(an, i))), L = cerrados.length ? cerrados : meses;
    const suma = (a, c) => L.reduce((t, i) => t + de(clave(a, i))[c], 0), tot = suma(an, 1), n = suma(an, 0);
    const ant = cerrados.length && clave(an - 1, L[0]) >= primero ? suma(an - 1, 1) : 0, dif = ant ? (tot / ant - 1) * 100 : null;
    const mejor = L.reduce((x, i) => (de(clave(an, i))[1] > de(clave(an, x))[1] ? i : x), L[0]);
    const rango = L.length > 1 ? `${ING_CORTO[L[0]]} a ${ING_CORTO[L[L.length - 1]]} de ${an}` : `${ING_CORTO[L[0]]} de ${an}`;
    const antes = an - 1 >= +primero.slice(0, 4), max = Math.max(1, ...[...Array(12).keys()].flatMap((i) => [de(clave(an, i))[1], de(clave(an - 1, i))[1]])) * 1.05;
    const usa = sel === null ? L : [sel];
    const porTramite = COB_TRAMITES.map((t, j) => [t, usa.reduce((s, i) => s + (de(clave(an, i))[2][j] || 0), 0)]).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]);
    const total = porTramite.reduce((s, x) => s + x[1], 0) || 1, plata = (v) => pesos(Math.round(v));
    cuerpo.innerHTML = `
      <div class="ing-cab"><h2>Cobros a clientes</h2><div class="segmentos" role="group" aria-label="Año">${anios.map((a) => `<button type="button" data-an="${a}" class="${a === an ? 'activo' : ''}">${a}</button>`).join('')}</div></div>
      <section class="tarjeta ing-cifras cob-cifras">
        <div><small class="tenue">Cobrado, ${rango}</small><b class="ing-grande">${plata(tot)}</b><span>${dif === null ? 'Sin periodo anterior para comparar' : `<b class="cob-dif ${dif >= 0 ? 'sube' : 'baja'}">${dif >= 0 ? '▲' : '▼'} ${Math.abs(dif).toFixed(0)} %</b> contra los mismos meses de ${an - 1} (${plata(ant)})`}</span></div>
        <div><small class="tenue">Promedio al mes</small><b>${plata(tot / L.length)}</b></div>
        <div><small class="tenue">Pedidos pagados</small><b>${n.toLocaleString('en-US')}</b><span>${n ? plata(tot / n) + ' en promedio' : ''}</span></div>
        <div><small class="tenue">Mejor mes</small><b>${ING_LARGO[mejor]}</b><span>${plata(de(clave(an, mejor))[1])}</span></div>
      </section>
      <section class="tarjeta ing-caja">
        <div class="ing-cab"><h3>Cobrado por mes</h3><div class="ing-ley"><span><i class="ing-f"></i>${an}</span>${antes ? `<span><i class="cob-ant"></i>${an - 1}</span>` : ''}</div></div>
        <div class="ing-graf">${[...Array(12).keys()].map((i) => { const k = clave(an, i), t = `${ING_LARGO[i]} ${an}: ${plata(de(k)[1])}${antes ? `. ${an - 1}: ${plata(de(clave(an - 1, i))[1])}` : ''}`; return `<button type="button" class="ing-col cob-col${parcial(k) ? ' parcial' : ''}" data-mes="${i}" aria-pressed="${sel === i}" title="${t}" aria-label="${t}">${antes ? `<i class="cob-ant" style="height:${(de(clave(an - 1, i))[1] / max) * 100}%"></i>` : ''}<i class="ing-f" style="height:${(de(k)[1] / max) * 100}%"></i></button>`; }).join('')}</div>
        <div class="ing-ejes">${ING_CORTO.map((m, i) => `<span class="${sel === i ? 'activo' : ''}">${m}</span>`).join('')}</div>
        <p class="tenue chico" aria-live="polite">${sel === null ? 'Elige un mes para ver su detalle.' : `${ING_LARGO[sel]} ${an}: ${plata(de(clave(an, sel))[1])} en ${de(clave(an, sel))[0]} pedidos${parcial(clave(an, sel)) ? ' (mes incompleto)' : ''}.`}</p>
      </section>
      <section class="tarjeta ing-caja"><h3>Por trámite, ${sel === null ? an : `${ING_LARGO[sel].toLowerCase()} de ${an}`}</h3>${porTramite.map(([t, v]) => `<div class="cob-fila"><span>${t}</span><div><i style="width:${(v / porTramite[0][1]) * 100}%"></i></div><span>${plata(v)}</span><small class="tenue">${Math.round((v / total) * 100)} %</small></div>`).join('') || '<p class="tenue">Sin cobros.</p>'}</section>
      <details class="ing-mas"><summary>Ver la tabla mes por mes</summary><section class="tarjeta ing-caja"><table class="ing-tabla"><thead><tr><th>Mes</th><th>Pedidos</th><th>Cobrado</th></tr></thead><tbody>${meses.map((i) => `<tr><td>${ING_LARGO[i]}${parcial(clave(an, i)) ? ' (incompleto)' : ''}</td><td>${de(clave(an, i))[0]}</td><td>${plata(de(clave(an, i))[1])}</td></tr>`).join('')}</tbody></table></section></details>
      <p class="tenue chico">Es lo que pagaron los clientes, no la ganancia. Hasta noviembre de 2026 son los pedidos confirmados en Odoo; después, los cobros registrados en la app. Diciembre de 2026 está incompleto (la app registra desde el día 16), por lo que no entra en totales, promedios ni comparaciones, igual que el mes en curso. De mayo a julio de 2026 casi no hay pedidos confirmados en Odoo; es posible que falte registro.</p>`;
  };
  cuerpo.onclick = (e) => {
    if (!e.target.closest('.cob-cifras, .ing-caja, .ing-cab')) return;
    const a = e.target.closest('[data-an]'), m = e.target.closest('[data-mes]');
    if (a) { an = +a.dataset.an; sel = null; } else if (m) sel = sel === +m.dataset.mes ? null : +m.dataset.mes; else return;
    pinta();
  };
  pinta();
}

async function admTarifas(cuerpo) { return leerOp('opTarifas', [], (r) => admTarifasPinta(cuerpo, r)); }
const MES_TARIFA = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
function admTarifasPinta(cuerpo, r) {
  // «17 nov 2026» → 20261117; la vigente de cada país es la de fecha más reciente que ya llegó (con la misma fecha, la última capturada).
  const num = (t) => { const m = /^(\d{1,2})\s+([a-z]{3})\w*\s+(\d{4})$/i.exec(String(t || '').trim()); return m ? +m[3] * 10000 + (MES_TARIFA.indexOf(m[2].toLowerCase()) + 1) * 100 + +m[1] : 0; };
  const hoy = hoyISO(), hoyN = +hoy.replace(/-/g, ''), filas = r.filas || [], vigente = {};
  filas.forEach((f) => { const k = normal(f.pais), n = num(f.desde); if (n <= hoyN && (!vigente[k] || n >= num(vigente[k].desde))) vigente[k] = f; });
  const orden = [...filas].reverse().sort((a, b) => a.pais.localeCompare(b.pais, 'es') || num(b.desde) - num(a.desde));
  const paises = [...new Set(filas.map((f) => f.pais))].sort((a, b) => a.localeCompare(b, 'es'));
  cuerpo.innerHTML = `
    <p class="tenue chico" style="margin:0 0 .7rem">Lo que se cobra por trámite. Para cambiar una tarifa, agrega la nueva con la fecha desde la que vale: la toman las personas que se agreguen a partir de ese día. Lo ya capturado no cambia.</p>
    <form class="tarjeta" id="tar-f" style="margin-bottom:.8rem;padding:.8rem 1rem;display:flex;gap:.7rem;flex-wrap:wrap;align-items:flex-end">
      <label class="campo"><span>País o trámite</span><input name="pais" list="tar-paises" required maxlength="40" autocomplete="off"><datalist id="tar-paises">${paises.map((p) => `<option value="${h(p)}"></option>`).join('')}</datalist></label>
      <label class="campo"><span>Vale desde</span><input name="desde" type="date" required value="${hoy}"></label>
      <label class="campo"><span>Tarifa (MXN)</span><input name="tarifa" type="number" min="1" step="0.01" required></label>
      <button class="boton primario">${ic('mas')} Guardar tarifa</button>
    </form>
    <section class="tarjeta">${orden.length ? tablaAdm(['País o trámite', 'Vigente desde', 'Tarifa (MXN)'], orden.map((f) => `<tr><td>${h(f.pais)}</td><td>${h(f.desde)}${vigente[normal(f.pais)] === f ? ' <span class="pildora">vigente</span>' : ''}</td><td style="text-align:right;font-weight:600">${h(f.tarifa)}</td></tr>`), (i) => i === 2) : '<div class="vacio">Todavía no hay tarifas.</div>'}</section>`;
  const forma = $('#tar-f', cuerpo);
  forma.addEventListener('submit', async (e) => {
    e.preventDefault();
    const escrito = forma.pais.value.trim(), pais = paises.find((p) => normal(p) === normal(escrito)) || escrito, desde = forma.desde.value, tarifa = +forma.tarifa.value, boton = forma.querySelector('button');
    if (!pais || !desde || !(tarifa > 0)) return;
    if (!(await confirmarLista({ titulo: `¿Guardar la tarifa de ${pais}?`, lineas: [`$${tarifa} a partir del ${+desde.slice(8)} ${MES_TARIFA[+desde.slice(5, 7) - 1]} ${desde.slice(0, 4)}`], nota: paises.includes(pais) ? '' : 'Ese país o trámite es nuevo en la lista: revisa que esté escrito igual que en Trámites.', boton: 'Guardar' }))) return;
    boton.disabled = true;
    try { const z = await Datos.operacion('opTarifaAgrega', pais, desde, tarifa); toast(z.msg); await admTarifas(cuerpo); }
    catch (err) { boton.disabled = false; toast(err.message, 'error'); }
  });
}

// Actividad del equipo (opActividad). Las ausencias y el correo de atrasados están en Seguimiento → Ausencias.
async function admActividad(cuerpo) { return leerOp('opActividad', [uiOp.actDias], (r) => admActividadPinta(cuerpo, r)); }
function admActividadPinta(cuerpo, r) {
  const dias = uiOp.actDias;
  const cols = [['links', 'Links creados'], ['agregados', 'Agregadas a Trámites'], ['pasos', 'Pasos terminados'], ['tramites', 'Cambios en Trámites'], ['fichas', 'Fichas abiertas'], ['bajas', 'Cancelados o borrados']];
  const pinta = () => {
    const sel = (r.personas || []).find((p) => p.nombre === uiOp.actSel), e = r.embudo || { creados: 0, enviados: 0, pendientes: 0, vencidos: 0, cancelados: 0, paises: [] };
    const pct = (a, b) => (b ? Math.round((100 * a) / b) + ' %' : '—');
    cuerpo.innerHTML = `
      <p class="tenue chico" style="margin:0 0 .7rem">Lo que cada persona hizo en la app. Pulsa un nombre para ver sus últimos movimientos. Las ausencias están en Seguimiento → <a href="#seguimiento/ausencias">Ausencias</a>.</p>
      <div class="herramientas"><div class="segmentos" id="act-d">${[7, 30].map((d) => `<button data-d="${d}" class="${d === dias ? 'activo' : ''}">Últimos ${d} días</button>`).join('')}</div><button class="boton" id="act-x">${ic('bajar')} Exportar la tabla</button></div>
      <section class="tarjeta" style="margin-bottom:.8rem">${tablaAdm(['Persona', ...cols.map((c) => c[1]), 'Días por paso'], (r.personas || []).map((p) => `<tr><td><button class="boton chico ${p.nombre === uiOp.actSel ? 'primario' : 'fantasma'}" data-p="${h(p.nombre)}">${h(p.nombre)}</button></td>${cols.map((c) => `<td style="text-align:right">${h(p[c[0]])}</td>`).join('')}<td style="text-align:right">${p.diasPaso === null ? '—' : h(p.diasPaso)}</td></tr>`), (i) => i > 0)}</section>
      ${sel ? `<section class="tarjeta" style="padding:.8rem 1rem;margin-bottom:.8rem"><b>Últimos movimientos de ${h(sel.nombre)}</b>${sel.ultimas.length ? `<ul class="chico" style="margin:.4rem 0 0;padding-left:1.1rem">${sel.ultimas.map((u) => `<li>${h(u.f + ' · ' + u.t)}</li>`).join('')}</ul>` : '<p class="tenue chico">Sin movimientos en este periodo.</p>'}</section>` : ''}
      <section class="tarjeta" style="padding:.8rem 1rem;margin-bottom:.8rem"><b>De los links creados en estos ${dias} días</b>
        <div style="display:flex;gap:.7rem;flex-wrap:wrap;margin:.5rem 0">${[[e.creados, 'creados'], [e.enviados, `ya enviaron (${pct(e.enviados, e.creados)})`], [e.pendientes, 'pendientes'], [e.vencidos, 'vencidos sin usar'], [e.cancelados, 'cancelados']].map(([n, t]) => `<div><b style="font-size:1.2rem">${n}</b> <small class="tenue">${h(t)}</small></div>`).join('')}</div>
        ${e.paises.length ? tablaAdm(['Trámite', 'Creados', 'Enviaron', 'Porcentaje'], e.paises.map((x) => `<tr><td>${h(x.pais)}</td><td style="text-align:right">${x.creados}</td><td style="text-align:right">${x.enviados}</td><td style="text-align:right">${pct(x.enviados, x.creados)}</td></tr>`), (i) => i > 0) : ''}</section>
      <p class="tenue chico">«Días por paso»: promedio de días que un caso pasó en cada paso que esa persona terminó (incluye la espera del cliente). El registro de links creados y de fichas abiertas empezó el 24/11/2026; lo anterior no cuenta.</p>`;
    $$('#act-d [data-d]', cuerpo).forEach((b) => b.addEventListener('click', () => { uiOp.actDias = +b.dataset.d; admActividad(cuerpo).catch(errorOp); }));
    $$('[data-p]', cuerpo).forEach((b) => b.addEventListener('click', () => { uiOp.actSel = uiOp.actSel === b.dataset.p ? '' : b.dataset.p; pinta(); }));
    $('#act-x').addEventListener('click', () => {
      const filas = [['Persona', ...cols.map((c) => c[1]), 'Días por paso'], ...(r.personas || []).map((p) => [p.nombre, ...cols.map((c) => p[c[0]]), p.diasPaso === null ? '' : p.diasPaso])];
      const csv = '﻿' + filas.map((f) => f.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n');
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); a.download = `Actividad ${dias} dias.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    });
  };
  pinta();
}

/** Tarjeta para editar un texto (mensaje o plantilla). guardar(nuevo) → { texto, aviso }; lanza error si falla. */
/** «Paso 2 · se muestra en el caso» → el número va aparte, como etiqueta delante del título. */
const pasoDeTexto = (x) => { const m = /^(Paso [^ ]+) · (.*)$/.exec(x.desc || ''); return m ? { paso: m[1], resto: m[2] } : { paso: '', resto: x.desc || '' }; };
function cabezaTexto_(x) {
  if (!x.titulo) return '';
  const { paso, resto } = pasoDeTexto(x);
  if (!paso) return `<div><b>${h(x.titulo)}</b> <small class="tenue">${h(resto)}</small></div>`;
  return `<div style="display:flex;gap:.6rem;align-items:flex-start"><span style="flex:none;background:var(--texto);color:var(--superficie);border-radius:999px;padding:.15rem .7rem;font-weight:700;font-size:.85rem;white-space:nowrap">${h(paso)}</span><span><b>${h(x.titulo)}</b><small class="tenue" style="display:block">${h(resto.charAt(0).toUpperCase() + resto.slice(1))}</small></span></div>`;
}
function tarjetaTexto(x, { vars = [], ayuda = {}, filas = 3, max = 1500, conRestaurar = false, precios = false, soloVer = false, alGuardar }) {
  if (soloVer) return tarjetaTextoVer_(x, filas, precios);
  const d = document.createElement('div');
  d.className = 'tarjeta'; d.style.cssText = `padding:.7rem .9rem;margin:${pasoDeTexto(x).paso ? '.6rem 0 1.4rem' : '.5rem 0'}`;
  d.innerHTML = `${cabezaTexto_(x)}
    <textarea rows="${filas}" maxlength="${max}" style="width:100%;margin:.4rem 0"></textarea>
    ${vars.length ? `<div class="acciones" style="flex-wrap:wrap;margin-bottom:.4rem"><small class="tenue">Insertar:</small>${vars.map((v) => `<button type="button" class="boton chico fantasma" data-var="${h(v)}" title="${h(ayuda[v] || v)}">{${h(v)}}</button>`).join('')}</div>` : ''}
    <div class="acciones" style="flex-wrap:wrap"><button class="boton chico primario" data-g disabled>Guardar</button>${conRestaurar ? '<button class="boton chico" data-r>Restaurar original</button>' : ''}<button class="boton chico fantasma" data-c>${ic('copiar')} Copiar</button><small class="tenue" data-e>${x.editado ? 'Editada por ' + h(x.editado) : ''}</small></div>`;
  const ta = $('textarea', d), g = $('[data-g]', d), rs = $('[data-r]', d);
  ta.value = x.texto;
  const estado = () => { g.disabled = !ta.value.trim() || ta.value.trim() === x.texto.trim(); if (rs) rs.hidden = ta.value.trim() === String(x.defecto || '').trim(); };
  ta.addEventListener('input', estado);
  $$('[data-var]', d).forEach((b) => b.addEventListener('click', () => {
    const a = ta.selectionStart ?? ta.value.length, z = ta.selectionEnd ?? a, v = '{' + b.dataset.var + '}';
    ta.value = ta.value.slice(0, a) + v + ta.value.slice(z); ta.focus(); ta.selectionStart = ta.selectionEnd = a + v.length; estado();
  }));
  rs?.addEventListener('click', () => { ta.value = x.defecto; estado(); toast('Texto original puesto; pulsa «Guardar» para usarlo'); });
  $('[data-c]', d).addEventListener('click', () => copiarTexto(precios ? ponPrecios(ta.value) : ta.value));
  if (precios) {
    const sel = selectorPrecio(ta), vista = document.createElement('p');
    vista.className = 'chico tenue'; vista.style.cssText = 'white-space:pre-wrap;margin:.5rem 0 0';
    const verPrecios = () => { vista.hidden = ponPrecios(ta.value) === ta.value; vista.textContent = 'Así sale:\n' + ponPrecios(ta.value); };
    if (sel) ta.after(sel);
    ta.addEventListener('input', verPrecios); d.appendChild(vista); verPrecios();
  }
  g.addEventListener('click', async () => {
    const nuevo = ta.value.trim(); if (!nuevo || nuevo === x.texto.trim()) return;
    g.disabled = true; g.textContent = 'Guardando…';
    try { const r = await alGuardar(nuevo, ta); if (r && r.editado) $('[data-e]', d).textContent = 'Editada por ' + r.editado; }
    catch (e) { errorOp(e); } finally { g.textContent = 'Guardar'; estado(); }
  });
  estado();
  return d;
}

/** La misma tarjeta sin nada que cambie el texto: se ve (con los precios ya puestos) y se copia. */
function tarjetaTextoVer_(x, filas, precios) {
  const d = document.createElement('div'), texto = precios ? ponPrecios(x.texto) : x.texto;
  d.className = 'tarjeta'; d.style.cssText = `padding:.7rem .9rem;margin:${pasoDeTexto(x).paso ? '.6rem 0 1.4rem' : '.5rem 0'}`;
  d.innerHTML = `${cabezaTexto_(x)}
    <p class="chico" style="white-space:pre-wrap;overflow-wrap:anywhere;margin:.5rem 0">${h(texto)}</p>
    <div class="acciones"><button type="button" class="boton chico fantasma" data-c>${ic('copiar')} Copiar</button></div>`;
  $('[data-c]', d).addEventListener('click', () => copiarTexto(texto));
  return d;
}

async function admTextos(cuerpo) {
  uiOp.txt = uiOp.txt || 'mensajes';
  cuerpo.innerHTML = `
    <div class="herramientas"><div class="campo-busqueda">${ic('buscar')}<input id="txt-q" type="search" autocomplete="off" placeholder="Buscar en mensajes, plantillas y correos" value="${h(uiOp.txtQ || '')}"></div></div>
    <div class="herramientas"><div class="segmentos" id="txt-filtros">${TXT_FILTROS.map(([k, t]) => `<button type="button" data-f="${k}">${h(t)}</button>`).join('')}</div></div>
    <div id="txt-res"></div><div id="txt-cuerpo"></div>`;
  const q = $('#txt-q', cuerpo), res = $('#txt-res', cuerpo), dentro = $('#txt-cuerpo', cuerpo);
  let todo = null, espera;
  const marca = (buscando) => $$('[data-f]', cuerpo).forEach((b) => b.classList.toggle('activo', !buscando && b.dataset.f === uiOp.txt));
  const abreFiltro = async (filtro) => {
    uiOp.txt = filtro; uiOp.txtQ = q.value = ''; res.innerHTML = ''; dentro.hidden = false; marca(false);
    dentro.innerHTML = '<div><section class="tarjeta"><div class="vacio">Cargando…</div></section></div>';
    history.replaceState(null, '', '#administracion/' + filtro);
    const caja = dentro.firstChild;
    try { await ({ mensajes: admMensajes, pago: admPago, plantillas: admPlantillas, correos: admCorreos })[filtro](caja); } catch (e) { caja.innerHTML = `<section class="tarjeta"><div class="vacio">${h(e.message || String(e))}</div></section>`; }
  };
  const junta = async () => {
    const [m, p, c, a] = await Promise.all([Datos.operacion('opMensajes'), Datos.operacion('opPlantillas'), Datos.operacion('opCorreoDatos', ''), Datos.ajustes()]);
    const correos = c.plantillas || [];
    return {
      mensajes: (m.secciones || []).flatMap((s) => s.items.map((x) => ({ id: x.id, sec: s.tit, nombre: [s.tit, pasoDeTexto(x).paso, x.titulo].filter(Boolean).join(' · '), texto: x.texto, buscar: x.desc || '' }))),
      pago: Object.entries(MENSAJES_PAGO).map(([k, [nombre]]) => ({ pago: k, nombre, texto: textoPago(a, k) })),
      plantillas: (p.plantillas || []).map((x) => ({ id: x.id, nombre: x.nombre, texto: x.texto })),
      correos: correos.concat(PLANTILLAS_CITA_.filter((d) => !correos.some((x) => x.nombre === d.nombre))).map((x) => ({ nombre: x.nombre, texto: x.texto, buscar: x.asunto })),
    };
  };
  const busca = async () => {
    uiOp.txtQ = q.value;
    if (!consultaBusca(q.value).pals.length) { todo = null; if (dentro.hidden) abreFiltro(uiOp.txt); return; }
    dentro.hidden = true; marca(true);
    if (!todo) { res.innerHTML = '<section class="tarjeta"><div class="vacio">Buscando…</div></section>'; todo = junta(); }
    let d;
    try { d = await todo; } catch (e) { todo = null; res.innerHTML = `<section class="tarjeta"><div class="vacio">${h(e.message || String(e))}</div></section>`; return; }
    if (!dentro.hidden) return;
    const b = consultaBusca(q.value);
    const hallados = TXT_FILTROS.map(([k, t]) => [k, t, d[k].filter((x) => coincide(`${x.nombre} ${x.buscar || ''} ${x.texto}`, b))]);
    res.innerHTML = hallados.filter((g) => g[2].length).map(([k, t, l]) => `<h3 class="chico tenue" style="margin:1rem 0 .4rem">${h(t)} (${l.length})</h3>${l.map((x, i) => `<button type="button" class="tarjeta" data-k="${k}" data-i="${i}" style="display:block;width:100%;text-align:left;font:inherit;color:inherit;cursor:pointer;padding:.6rem .9rem;margin-bottom:.5rem"><b>${h(x.nombre)}</b><span class="tenue chico" style="display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${h(x.texto)}</span></button>`).join('')}`).join('')
      || '<section class="tarjeta"><div class="vacio">Sin resultados.</div></section>';
    $$('[data-k]', res).forEach((el) => el.addEventListener('click', () => {
      uiOp.txtAbrir = hallados.find((g) => g[0] === el.dataset.k)[2][el.dataset.i];
      uiOp.plaFac = []; uiOp.plaGrupo = ''; uiOp.plaQ = ''; todo = null;
      abreFiltro(el.dataset.k);
    }));
  };
  q.addEventListener('input', () => { clearTimeout(espera); espera = setTimeout(busca, 150); });
  $$('[data-f]', cuerpo).forEach((b) => b.addEventListener('click', () => abreFiltro(b.dataset.f)));
  if (uiOp.txtQ) busca(); else abreFiltro(uiOp.txt);
}

/** Abre y muestra lo elegido en el buscador, cuando su filtro ya se pintó. */
function txtMuestra(el) {
  if (!el) return;
  uiOp.txtAbrir = null; el.open = true;
  setTimeout(() => el.scrollIntoView({ block: 'center' }), 60);
}

// Mensajes de WhatsApp que genera Operación (links, Seguimiento, tableros): opMensajes / opMensajeGuarda.
async function admMensajes(cuerpo) { await cargaPrecios(); return leerOp('opMensajes', [], (r) => admMensajesPinta(cuerpo, r)); }
function admMensajesPinta(cuerpo, r) {
  cuerpo.innerHTML = `
    <p class="tenue chico" style="margin:0 0 .7rem">Todos los mensajes de WhatsApp que genera la app. ${admSoloVer ? 'Aquí los consultas y los copias.' : 'Edita el texto y pulsa «Guardar»: se usa desde ese momento en los links, el Seguimiento y los tableros.'} Lo que va entre llaves, como {nombre}, se llena solo.</p>
    <div id="msg-l"></div>`;
  const pinta = () => {
    const q = consultaBusca(uiOp.msgQ), el = $('#msg-l', cuerpo); let grp = '';
    el.innerHTML = '';
    (r.secciones || []).forEach((s) => {
      const items = s.items.filter((x) => coincide(`${s.tit} ${x.titulo} ${x.desc} ${x.texto}`, q));
      if (!items.length) return;
      if (s.grp !== grp) { grp = s.grp; el.insertAdjacentHTML('beforeend', `<h3 class="chico tenue" style="margin:1rem 0 .4rem">${h(grp)}</h3>`); }
      const det = document.createElement('details'); det.className = 'tarjeta'; det.style.cssText = 'padding:.6rem .9rem;margin-bottom:.5rem';
      det.innerHTML = `<summary style="cursor:pointer"><b>${h(s.tit)}</b> <small class="tenue">${items.length} mensaje${items.length === 1 ? '' : 's'}</small></summary>`;
      const arma = () => { if (det.children.length > 1) return; items.forEach((x) => det.appendChild(tarjetaTexto(x, { soloVer: admSoloVer, vars: x.vars || [], ayuda: r.ayuda || {}, conRestaurar: true, precios: /^fl:/.test(x.id), alGuardar: async (nuevo) => {
        if (x.texto.includes('{link}') && !nuevo.includes('{link}') && !(await confirmarLista({ titulo: '¿Guardar sin {link}?', nota: 'Este mensaje antes llevaba {link} y el nuevo ya no. Sin el link el cliente no podrá entrar.', boton: 'Guardar así', peligro: true }))) return null;
        const z = await Datos.operacion('opMensajeGuarda', x.id, nuevo);
        if (z && z.sinCambio) toast('Sin cambios'); else { x.texto = nuevo; toast('Mensaje guardado' + (/^sg:/.test(x.id) ? ' · Seguimiento actualizado' : '')); }
        return z;
      } }))); };
      det.addEventListener('toggle', () => { if (det.open) arma(); });
      if (q.pals.length) { det.open = true; arma(); }
      el.appendChild(det);
      const ab = uiOp.txtAbrir;
      if (ab && ab.sec === s.tit) { arma(); txtMuestra(det); setTimeout(() => det.children[1 + items.findIndex((x) => x.id === ab.id)]?.scrollIntoView({ block: 'center' }), 90); }
    });
    if (!el.firstChild) el.innerHTML = '<section class="tarjeta"><div class="vacio">Sin resultados.</div></section>';
  };
  pinta();
}

/** Ventana para cambiar el nombre de una plantilla. Devuelve el nombre nuevo, o null si se cancela. */
function pideNombrePlantilla(actual) {
  return abrirDialogo(`
    <form class="dialogo-forma" method="dialog">
      <div class="dialogo-cab"><h2>Cambiar nombre</h2><p>Para encontrarlas fácil: País - Tipo - detalle. Sin país: General o Pagos.</p></div>
      <div class="dialogo-cuerpo"><label class="campo"><span>Nombre</span><input id="pn-n" maxlength="80" value="${h(actual)}"></label></div>
      <div class="dialogo-pie"><button type="button" class="boton fantasma" data-cerrar>Cancelar</button><button class="boton primario">Guardar</button></div>
    </form>`, (d, cerrar) => {
    $('form', d).addEventListener('submit', (e) => { e.preventDefault(); const n = $('#pn-n', d).value.trim(); if (!n) { toast('Escribe el nombre.', 'error'); return; } cerrar(n); });
  });
}
const botonPapelera = (nombre) => `<button type="button" class="boton icono chico fantasma peligro pl-borra" style="float:right;margin:-.3rem 0 0 .5rem" title="Borrar" aria-label="Borrar la plantilla ${h(nombre)}">${ic('basura')}</button>`;

// Plantillas de WhatsApp (copia de las de Odoo; guardar aquí no cambia Odoo): opPlantillas / opPlantillaGuarda.
// La búsqueda imita la de Odoo (Plantillas de WhatsApp): sugerencias por campo, etiquetas, filtros, agrupar, favoritos y filtro personalizado.
// «Aplica a» no viene en la copia: son los ids de las que en Odoo aplican a Contacto; las demás copiadas aplican a Lead/Oportunidad (leído el 23-dic).
const PLA_CONTACTO = new Set('119 128 149 170 169 34 167 129 166 127 124 165 164 163 162 115 161 151 160 159 158 157 156 155 154 153 152 150 114 125 118 117 116 63 43 32 46'.split(' '));
const plaAplica = (x) => (PLA_CONTACTO.has(String(x.id)) ? 'Contacto' : 'Lead/Oportunidad');
const PLA_CAMPOS = { nombre: ['Nombre', (x) => x.nombre], texto: ['Contenido', (x) => x.texto], aplica: ['Aplica a', plaAplica], estado: ['Estado', (x) => x.estado] };
const PLA_OPS = { tiene: 'contiene', no_tiene: 'no contiene', igual: 'es igual a', distinto: 'no es igual a', hay: 'tiene algo', vacio: 'está vacío' };
const PLA_ESTADOS = ['Borrador', 'Pendiente', 'Aprobada'];
const PLA_GRUPOS = { aplica: 'Aplica a', estado: 'Estado' };

function plaRegla(x, r) {
  const v = normal(PLA_CAMPOS[r.campo][1](x)), q = normal(r.valor).trim();
  if (r.op === 'hay') return !!v; if (r.op === 'vacio') return !v;
  if (r.op === 'igual') return v === q; if (r.op === 'distinto') return v !== q;
  return v.includes(q) === (r.op === 'tiene');
}
const plaDiceRegla = (r) => `${PLA_CAMPOS[r.campo][0]} ${PLA_OPS[r.op]}${r.op === 'hay' || r.op === 'vacio' ? '' : ` «${r.valor}»`}`;
/** Como en Odoo: valores del mismo campo se suman (o); etiquetas distintas se cumplen todas (y). */
function plaCumple(x, facetas) {
  return facetas.every((f) => {
    if (f.tipo === 'campo') return f.valores.some((v) => normal(PLA_CAMPOS[f.campo][1](x)).includes(normal(v).trim()));
    if (f.tipo === 'estado') return f.valores.includes(x.estado);
    return f.todas ? f.reglas.every((r) => plaRegla(x, r)) : f.reglas.some((r) => plaRegla(x, r));
  });
}
const plaEtiqueta = (f) => (f.tipo === 'campo' ? [PLA_CAMPOS[f.campo][0], f.valores.join(' o ')] : f.tipo === 'estado' ? ['Filtro', f.valores.join(' o ')] : ['Personalizado', f.reglas.map(plaDiceRegla).join(f.todas ? ' y ' : ' o ')]);
const plaFavoritos = { lee: () => { try { return JSON.parse(localStorage.getItem('tfm-pla-favoritos')) || []; } catch { return []; } }, guarda: (l) => { try { localStorage.setItem('tfm-pla-favoritos', JSON.stringify(l)); } catch { toast('Este dispositivo no deja guardar favoritos.', 'error'); } } };
const plaCopia = (v) => JSON.parse(JSON.stringify(v));

function plaFiltroPersonalizado(todas) {
  const opciones = (o, sel) => Object.entries(o).map(([v, t]) => `<option value="${v}" ${v === sel ? 'selected' : ''}>${h(t)}</option>`).join('');
  const campos = Object.fromEntries(Object.entries(PLA_CAMPOS).map(([k, v]) => [k, v[0]]));
  const reglas = [{ campo: 'nombre', op: 'tiene', valor: '' }];
  let todasReglas = false;
  return abrirDialogo(`
    <form class="dialogo-forma" method="dialog">
      <div class="dialogo-cab"><h2>Filtro personalizado</h2></div>
      <div class="dialogo-cuerpo">
        <label class="chico pla-coincidir">Coincidir con <select id="pf-modo"><option value="o">cualquiera</option><option value="y">todas</option></select> de estas reglas:</label>
        <div id="pf-reglas"></div>
        <button type="button" class="boton chico fantasma" id="pf-mas">${ic('mas')} Nueva regla</button>
        <p class="chico tenue" id="pf-n" aria-live="polite"></p>
      </div>
      <div class="dialogo-pie"><button type="button" class="boton fantasma" data-cerrar>Cancelar</button><button class="boton primario">Buscar</button></div>
    </form>`, (d, cerrar) => {
    const caja = $('#pf-reglas', d);
    const completas = () => reglas.filter((r) => r.op === 'hay' || r.op === 'vacio' || r.valor.trim());
    const cuenta = () => { const l = completas(); $('#pf-n', d).textContent = l.length ? `${todas.filter((x) => plaCumple(x, [{ tipo: 'regla', todas: todasReglas, reglas: l }])).length} de ${todas.length} coinciden` : ''; };
    const pinta = () => {
      caja.innerHTML = reglas.map((r, i) => {
        const fijos = r.campo === 'aplica' ? ['Contacto', 'Lead/Oportunidad'] : r.campo === 'estado' ? PLA_ESTADOS : null;
        const exacto = fijos && (r.op === 'igual' || r.op === 'distinto');
        if (exacto && !fijos.includes(r.valor)) r.valor = fijos[0];
        return `<div class="pla-regla" data-i="${i}"><select data-k="campo" aria-label="Campo">${opciones(campos, r.campo)}</select><select data-k="op" aria-label="Condición">${opciones(PLA_OPS, r.op)}</select>
          ${r.op === 'hay' || r.op === 'vacio' ? '<span></span>' : exacto ? `<select data-k="valor" aria-label="Valor">${opciones(Object.fromEntries(fijos.map((v) => [v, v])), r.valor)}</select>` : `<input data-k="valor" aria-label="Valor" value="${h(r.valor)}">`}
          <button type="button" class="boton chico fantasma" data-quita aria-label="Quitar regla" ${reglas.length < 2 ? 'disabled' : ''}>${ic('x')}</button></div>`;
      }).join('');
      cuenta();
    };
    caja.addEventListener('input', (e) => { const k = e.target.dataset.k; if (k !== 'valor') return; reglas[e.target.closest('[data-i]').dataset.i].valor = e.target.value; cuenta(); });
    caja.addEventListener('change', (e) => { const k = e.target.dataset.k; if (!k) return; reglas[e.target.closest('[data-i]').dataset.i][k] = e.target.value; if (k !== 'valor') pinta(); else cuenta(); });
    caja.addEventListener('click', (e) => { const b = e.target.closest('[data-quita]'); if (b) { reglas.splice(b.closest('[data-i]').dataset.i, 1); pinta(); } });
    $('#pf-mas', d).addEventListener('click', () => { reglas.push({ campo: 'nombre', op: 'tiene', valor: '' }); pinta(); });
    $('#pf-modo', d).addEventListener('change', (e) => { todasReglas = e.target.value === 'y'; cuenta(); });
    $('form', d).addEventListener('submit', (e) => { e.preventDefault(); const l = completas(); if (!l.length) { toast('Escribe el valor de la regla.', 'error'); return; } cerrar({ tipo: 'regla', todas: todasReglas, reglas: plaCopia(l) }); });
    pinta();
  });
}

async function admPago(cuerpo) {
  pintaMensajesPago(cuerpo, await Datos.ajustes());
  if (uiOp.txtAbrir && uiOp.txtAbrir.pago) txtMuestra($(`details[data-k="${uiOp.txtAbrir.pago}"]`, cuerpo));
}
async function admPlantillas(cuerpo) {
  await cargaPrecios();
  cuerpo.innerHTML = '<div id="pla-resto"></div>';
  return leerOp('opPlantillas', [], (r) => { const resto = $('#pla-resto', cuerpo); if (resto) admPlantillasPinta(resto, r); });
}
function admPlantillasPinta(cuerpo, r) {
  const todas = r.plantillas || [];
  if (!uiOp.plaFac) { const f = plaFavoritos.lee().find((x) => x.defecto); uiOp.plaFac = f ? plaCopia(f.facetas) : []; uiOp.plaGrupo = f ? f.grupo : ''; }
  cuerpo.innerHTML = `
    <p class="tenue chico" style="margin:0 0 .7rem">Copia de las plantillas de Odoo (28 de noviembre). ${admSoloVer ? 'Aquí las consultas y las copias.' : 'Lo que guardes aquí no cambia Odoo. Los números de cuenta y tarjeta salen ocultos hasta que los escribas.'}</p>
    <div class="pla-busca">
      <div class="pla-caja">${ic('buscar')}<span id="pla-etq"></span><input id="pla-q" type="search" autocomplete="off" role="combobox" aria-controls="pla-sug" aria-expanded="false" placeholder="Buscar…" value="${h(uiOp.plaQ)}">
        <button type="button" id="pla-abre" aria-label="Filtros, agrupar y favoritos" aria-expanded="false">▼</button></div>
      <ul class="pla-sug" id="pla-sug" role="listbox" hidden></ul>
      <div class="pla-menu" id="pla-menu" hidden></div>
    </div>
    <div id="pla-l"></div>`;
  const caja = $('.pla-busca', cuerpo), input = $('#pla-q', cuerpo), sug = $('#pla-sug', cuerpo), menu = $('#pla-menu', cuerpo), abre = $('#pla-abre', cuerpo);
  let sel = 0, filas = [], abierto = false;

  const tarjeta = (x) => {
    const det = document.createElement('details'); det.className = 'tarjeta'; det.style.cssText = 'padding:.6rem .9rem;margin-bottom:.5rem';
    det.innerHTML = `<summary style="cursor:pointer"><b>${h(x.nombre)}</b> <small class="tenue">${h(plaAplica(x))} · ${h(x.estado)}${x.imagen ? ' · lleva imagen en Odoo' : ''}</small>${admSoloVer ? '' : `${botonPapelera(x.nombre)}<button type="button" class="boton icono chico fantasma pl-nombre" style="float:right;margin:-.3rem 0 0 .5rem" title="Cambiar nombre" aria-label="Cambiar el nombre de ${h(x.nombre)}">${ic('editar')}</button>`}</summary>`;
    $('.pl-nombre', det)?.addEventListener('click', async (e) => {
      e.preventDefault(); e.stopPropagation();
      const nuevo = await pideNombrePlantilla(x.nombre);
      if (!nuevo || nuevo === x.nombre) return;
      try { const z = await Datos.operacion('opPlantillaNombre', x.id, nuevo); x.nombre = (z && z.nombre) || nuevo; toast('Nombre guardado'); pinta(); } catch (err) { errorOp(err); }
    });
    $('.pl-borra', det)?.addEventListener('click', async (e) => {
      e.preventDefault(); e.stopPropagation(); // que no abra ni cierre la plantilla
      if (!(await confirmar({ titulo: `¿Borrar «${x.nombre}»?`, texto: 'Deja de salir en Plantillas y en las notas de cotización.', boton: 'Borrar', peligro: true }))) return;
      try { await Datos.operacion('opPlantillaBorra', x.id); todas.splice(todas.indexOf(x), 1); toast('Plantilla borrada'); pinta(); } catch (err) { errorOp(err); }
    });
    det.addEventListener('toggle', () => { if (det.open && det.children.length < 2) det.appendChild(tarjetaTexto(x, { soloVer: admSoloVer, filas: 4, max: 4000, precios: true, alGuardar: async (nuevo, ta) => {
      let z = await Datos.operacion('opPlantillaGuarda', x.id, nuevo, x.texto);
      if (z && z.conflicto) {
        if (!(await confirmarLista({ titulo: 'Otra persona cambió esta plantilla', nota: 'La cambiaron mientras la editabas. ¿Guardar tu texto encima del suyo?', boton: 'Guardar encima', peligro: true }))) { x.texto = z.texto; ta.value = z.texto; ta.dispatchEvent(new Event('input')); return null; }
        x.texto = z.texto; z = await Datos.operacion('opPlantillaGuarda', x.id, nuevo, x.texto);
      }
      x.texto = nuevo; if (z && z.editado) x.editado = z.editado;
      toast(z && z.sinCambio ? 'Sin cambios' : 'Plantilla guardada');
      return z;
    } })); });
    return det;
  };

  // Lo escrito filtra al momento por nombre o contenido; al elegir una sugerencia queda como etiqueta.
  const pinta = () => {
    const q = consultaBusca(uiOp.plaQ), lista = todas.filter((x) => plaCumple(x, uiOp.plaFac) && coincide(`${x.nombre} ${x.texto}`, q)).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
    const el = $('#pla-l', cuerpo);
    el.innerHTML = `<p class="tenue chico">${lista.length} de ${todas.length} plantillas</p>`;
    if (!lista.length) { el.innerHTML += '<section class="tarjeta"><div class="vacio">Sin resultados.</div></section>'; return; }
    if (!uiOp.plaGrupo) {
      lista.forEach((x) => { const t = tarjeta(x); el.appendChild(t); if (uiOp.txtAbrir && uiOp.txtAbrir.id === x.id) txtMuestra(t); });
      return;
    }
    const grupos = new Map();
    lista.forEach((x) => { const k = PLA_CAMPOS[uiOp.plaGrupo][1](x) || 'Ninguno'; (grupos.get(k) || grupos.set(k, []).get(k)).push(x); });
    [...grupos].sort((a, b) => a[0].localeCompare(b[0])).forEach(([k, l]) => {
      const g = document.createElement('details'); g.className = 'pla-grupo';
      g.innerHTML = `<summary><b>${h(k)}</b> <span class="tenue">(${l.length})</span></summary>`;
      g.addEventListener('toggle', () => { if (g.open && g.children.length < 2) l.forEach((x) => g.appendChild(tarjeta(x))); });
      el.appendChild(g);
    });
  };

  const etiquetas = () => {
    const l = uiOp.plaFac.map(plaEtiqueta).concat(uiOp.plaGrupo ? [['Agrupado', PLA_GRUPOS[uiOp.plaGrupo]]] : []);
    $('#pla-etq', cuerpo).innerHTML = l.map(([t, v], i) => `<span class="pla-etq"><b>${h(t)}</b> <span>${h(v)}</span><button type="button" data-quita="${i}" aria-label="Quitar ${h(t)}">×</button></span>`).join('');
    input.placeholder = l.length ? '' : 'Buscar…';
  };
  const quita = (i) => { if (i < uiOp.plaFac.length) uiOp.plaFac.splice(i, 1); else uiOp.plaGrupo = ''; refresca(); };
  const refresca = () => { etiquetas(); if (!menu.hidden) pintaMenu(); pinta(); };

  const cierraSug = () => { sug.hidden = true; input.setAttribute('aria-expanded', 'false'); };
  const cierraMenu = () => { menu.hidden = true; abre.setAttribute('aria-expanded', 'false'); };
  const pintaSug = () => {
    const q = input.value.trim();
    if (!q) { cierraSug(); return; }
    const dice = (campo, v) => `Búsqueda <b>${h(PLA_CAMPOS[campo][0])}</b> para: <i>${h(v)}</i>`;
    const aplican = [...new Set(todas.map(plaAplica))].sort().filter((v) => normal(v).includes(normal(q)));
    filas = [{ campo: 'nombre', valor: q, html: dice('nombre', q) }, { campo: 'texto', valor: q, html: dice('texto', q) }, { campo: 'aplica', valor: q, html: dice('aplica', q), hijos: true }]
      .concat(abierto ? (aplican.length ? aplican.map((v) => ({ campo: 'aplica', valor: v, html: h(v), hijo: true })) : [{ nada: true, html: '(sin resultados)', hijo: true }]) : [])
      .concat([{ personalizado: true, html: 'Filtro personalizado…' }]);
    sel = Math.min(sel, filas.length - 1);
    sug.innerHTML = filas.map((f, i) => `<li role="option" data-i="${i}" aria-selected="${i === sel}" class="${[i === sel ? 'sel' : '', f.hijo ? 'hijo' : '', f.personalizado ? 'aparte' : ''].join(' ')}">${f.hijos ? `<button type="button" data-abre aria-label="Ver opciones de Aplica a">${abierto ? '▾' : '▸'}</button>` : ''}<span>${f.html}</span></li>`).join('');
    sug.hidden = false; input.setAttribute('aria-expanded', 'true'); cierraMenu();
  };
  const personalizado = async () => { cierraSug(); cierraMenu(); const f = await plaFiltroPersonalizado(todas); if (f) { uiOp.plaFac.push(f); refresca(); } };
  const elige = (f) => {
    if (!f || f.nada) return;
    input.value = uiOp.plaQ = ''; cierraSug(); abierto = false;
    if (f.personalizado) { pinta(); personalizado(); return; }
    const ya = uiOp.plaFac.find((x) => x.tipo === 'campo' && x.campo === f.campo);
    if (!ya) uiOp.plaFac.push({ tipo: 'campo', campo: f.campo, valores: [f.valor] }); else if (!ya.valores.includes(f.valor)) ya.valores.push(f.valor);
    refresca();
  };

  const pintaMenu = () => {
    const est = uiOp.plaFac.find((f) => f.tipo === 'estado'), favs = plaFavoritos.lee();
    const boton = (attr, marcado, texto) => `<button type="button" ${attr} aria-pressed="${marcado}"><span class="pla-marca">${marcado ? '✓' : ''}</span>${h(texto)}</button>`;
    menu.innerHTML = `
      <section><h3>Filtros</h3>${PLA_ESTADOS.map((e) => boton(`data-estado="${e}"`, !!est?.valores.includes(e), e)).join('')}<hr><button type="button" data-pers><span class="pla-marca"></span>Filtro personalizado…</button></section>
      <section><h3>Agrupar por</h3>${Object.entries(PLA_GRUPOS).map(([k, t]) => boton(`data-grupo="${k}"`, uiOp.plaGrupo === k, t)).join('')}</section>
      <section><h3>Favoritos</h3>${favs.map((f, i) => `<div class="pla-fav">${boton(`data-fav="${i}"`, false, f.nombre + (f.defecto ? ' (predeterminado)' : ''))}<button type="button" data-borra="${i}" aria-label="Borrar ${h(f.nombre)}">×</button></div>`).join('')}
        <div class="pla-nuevo-fav"><input id="pla-fav-n" placeholder="Nombre de la búsqueda" maxlength="60" aria-label="Nombre de la búsqueda"><label class="chico"><input type="checkbox" id="pla-fav-d"> Usar por defecto</label><button type="button" class="boton chico" data-guarda>Guardar búsqueda actual</button></div></section>`;
  };

  input.addEventListener('input', () => { uiOp.plaQ = input.value; sel = 0; pintaSug(); clearTimeout(espera); espera = setTimeout(pinta, 150); });
  let espera;
  input.addEventListener('focus', () => pintaSug());
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Backspace' && !input.value) { const n = uiOp.plaFac.length + (uiOp.plaGrupo ? 1 : 0); if (n) { e.preventDefault(); quita(n - 1); } return; }
    if (e.key === 'Escape') { cierraSug(); cierraMenu(); e.preventDefault(); return; }
    if (sug.hidden) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { sel = (sel + (e.key === 'ArrowDown' ? 1 : filas.length - 1)) % filas.length; pintaSug(); e.preventDefault(); }
    else if (e.key === 'Enter') { elige(filas[sel]); e.preventDefault(); }
    else if ((e.key === 'ArrowRight' && filas[sel]?.hijos && input.selectionStart === input.value.length) || (e.key === 'ArrowLeft' && abierto && (filas[sel]?.hijos || filas[sel]?.hijo))) { abierto = e.key === 'ArrowRight'; if (!abierto) sel = 2; pintaSug(); e.preventDefault(); }
  });
  sug.addEventListener('mousedown', (e) => e.preventDefault()); // que el cuadro no pierda el cursor
  sug.addEventListener('click', (e) => {
    const li = e.target.closest('li'); if (!li) return;
    e.stopPropagation(); // la lista se repinta y lo tocado deja de estar dentro
    if (e.target.closest('[data-abre]')) { abierto = !abierto; sel = 2; pintaSug(); return; }
    elige(filas[li.dataset.i]);
  });
  $('#pla-etq', cuerpo).addEventListener('click', (e) => { const b = e.target.closest('[data-quita]'); if (b) quita(+b.dataset.quita); });
  abre.addEventListener('click', () => { if (!menu.hidden) { cierraMenu(); return; } cierraSug(); menu.hidden = false; abre.setAttribute('aria-expanded', 'true'); pintaMenu(); });
  menu.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    e.stopPropagation(); // el menú se repinta y el botón deja de estar dentro
    const d = b.dataset;
    if (d.estado) {
      let f = uiOp.plaFac.find((x) => x.tipo === 'estado');
      if (!f) uiOp.plaFac.push(f = { tipo: 'estado', valores: [] });
      f.valores = f.valores.includes(d.estado) ? f.valores.filter((v) => v !== d.estado) : [...f.valores, d.estado];
      if (!f.valores.length) uiOp.plaFac.splice(uiOp.plaFac.indexOf(f), 1);
    } else if (d.grupo) uiOp.plaGrupo = uiOp.plaGrupo === d.grupo ? '' : d.grupo;
    else if ('pers' in d) { personalizado(); return; }
    else if (d.fav) { const f = plaFavoritos.lee()[d.fav]; uiOp.plaFac = plaCopia(f.facetas); uiOp.plaGrupo = f.grupo; input.value = uiOp.plaQ = ''; cierraMenu(); }
    else if (d.borra) { const l = plaFavoritos.lee(); l.splice(d.borra, 1); plaFavoritos.guarda(l); }
    else if ('guarda' in d) {
      const nombre = $('#pla-fav-n', menu).value.trim(), defecto = $('#pla-fav-d', menu).checked;
      if (!nombre) { toast('Ponle nombre a la búsqueda.', 'error'); return; }
      const facetas = plaCopia(uiOp.plaFac);
      if (uiOp.plaQ.trim()) facetas.push({ tipo: 'regla', todas: false, reglas: ['nombre', 'texto'].map((campo) => ({ campo, op: 'tiene', valor: uiOp.plaQ.trim() })) });
      const l = plaFavoritos.lee().filter((f) => f.nombre !== nombre).map((f) => (defecto ? { ...f, defecto: false } : f));
      plaFavoritos.guarda([...l, { nombre, defecto, facetas, grupo: uiOp.plaGrupo }]);
      toast('Búsqueda guardada en este dispositivo');
    }
    refresca();
  });
  // Tocar fuera cierra las listas (el oyente se quita solo cuando la pantalla ya no está).
  const fuera = (e) => { if (!caja.isConnected) { document.removeEventListener('click', fuera); return; } if (!caja.contains(e.target)) { cierraSug(); cierraMenu(); } };
  document.addEventListener('click', fuera);
  etiquetas(); pinta();
}

// ---------- Fase 4: Panel de China integral y fichas de clientes ----------
MENU.splice(MENU.findIndex((m) => m[0] === 'seguimiento') + 1, 0, ['fichas', 'Fichas', 'info']);   // China integral ya no tiene pantalla aparte: vive en Casos
Object.assign(uiOp, { chF: 'mias', chQ: '', chAbierto: '', fichaQ: '' });

/** Llama una función del Panel (Panel.gs) por opPanel. Estas responden { ok:false, msg } en lugar de lanzar error. */
async function panel(fn, ...args) {
  const r = await Datos.operacion('opPanel', fn, args);
  if (r && r.ok === false) throw new Error(r.msg || r.error || 'No se pudo.');
  return r;
}
/** Botón que pide un segundo toque para confirmar (como en el Panel). Devuelve true en el segundo toque. */
function segundoToque(b, textoConf, textoNormal, ms = 4000) {
  if (b.dataset.conf) { clearTimeout(+b.dataset.conf); delete b.dataset.conf; return true; }
  b.textContent = textoConf; b.classList.add('peligro');
  b.dataset.conf = setTimeout(() => { delete b.dataset.conf; b.classList.remove('peligro'); b.textContent = textoNormal; }, ms);
  return false;
}

async function vistaChina(_, ajustes) {
  titulo(['China integral']);
  main().innerHTML = `
    <div class="pagina-cab"><div><h1>China integral</h1><p>Los casos de China integral: cada paso, sus datos y el link del formulario.</p></div>
      <div class="acciones"><button class="boton" id="ch-act">${ic('renovar')} Actualizar</button><button class="boton primario" id="ch-nuevo">${ic('mas')} Nuevo caso</button></div></div>
    <div id="ch-form"></div>
    <div class="herramientas"><div class="segmentos" id="ch-f"></div><div class="campo-busqueda">${ic('buscar')}<input id="ch-q" type="search" placeholder="Nombre, pedido o teléfono" value="${h(uiOp.chQ)}"></div></div>
    <div id="ch-lista" class="pila" style="gap:.6rem"><section class="tarjeta"><div class="vacio">Cargando casos…</div></section></div>`;
  let D = null;
  const rol = () => (D && D.usuario && D.usuario.rol) || ajustes.rol;
  const filtra = (f) => (x) => (f === 'mias' ? !x.terminado && x.resp === rol() : f === 'todos' ? !x.terminado : f === 'vencidos' ? !x.terminado && x.estatus === 'VENCIDO' : x.terminado);
  const cargar = async () => {
    try {
      await leerOp('opPanel', ['panelCasos', []], (d) => {
        if (d && d.ok === false) throw new Error(d.msg || d.error || 'No se pudo.');
        D = d;
        if (rol() === 'Amelia' && uiOp.chF === 'mias' && !D.casos.some(filtra('mias'))) uiOp.chF = 'todos'; // Amelia no tiene pasos propios
        pinta();
      });
    } catch (e) { $('#ch-lista').innerHTML = `<section class="tarjeta"><div class="vacio">${h(e.message)}</div></section>`; }
  };
  const pinta = () => {
    $('#ch-f').innerHTML = [['mias', 'Mis tareas'], ['todos', 'Todos'], ['vencidos', 'Vencidos'], ['fin', 'Terminados']].map(([k, t]) => `<button data-f="${k}" class="${k === uiOp.chF ? 'activo' : ''}">${t} <small>${D.casos.filter(filtra(k)).length}</small></button>`).join('');
    $$('#ch-f [data-f]').forEach((b) => b.addEventListener('click', () => { uiOp.chF = b.dataset.f; uiOp.chAbierto = ''; pinta(); }));
    const q = consultaBusca(uiOp.chQ);
    const lista = D.casos.filter(filtra(uiOp.chF)).filter((x) => coincide(`${x.cliente} ${x.pedido} ${x.tel}`, q))
      .sort((a, b) => ((a.estatus === 'VENCIDO' ? 0 : 1) - (b.estatus === 'VENCIDO' ? 0 : 1)) || ((a.limiteMs || 9e15) - (b.limiteMs || 9e15)));
    const el = $('#ch-lista');
    if (!lista.length) { el.innerHTML = `<section class="tarjeta"><div class="vacio">${ic('check')}<div>${uiOp.chF === 'mias' ? 'No tienes tareas pendientes.' : 'No hay casos aquí.'}</div></div></section>`; return; }
    el.innerHTML = '';
    lista.forEach((x) => el.appendChild(tarjetaChina(x)));
  };
  const tarjetaChina = (x) => {
    const abierto = uiOp.chAbierto === x.pedido, t = document.createElement('section');
    t.className = 'tarjeta'; t.style.cssText = `padding:.8rem 1rem;${x.estatus === 'VENCIDO' ? 'border-left:4px solid var(--rojo)' : ''}`;
    t.innerHTML = `<div data-abre style="display:flex;justify-content:space-between;gap:.6rem;cursor:pointer">
      <div><b>${h(x.cliente || '(sin nombre)')}</b> <small class="tenue">${h(x.pedido)}</small><div class="chico">${x.terminado ? 'Terminado' : h(x.num + ' · ' + x.titulo)}</div>
        <div style="display:flex;gap:.3rem;flex-wrap:wrap;margin-top:.3rem">${x.prueba ? '<span class="pildora">Prueba</span>' : ''}${x.resp ? `<span class="pildora ${x.resp === rol() ? 'mio' : ''}">Le toca a ${h(NOMBRE_ROL[x.resp] || x.resp)}</span>` : ''}${x.limite && !x.terminado ? `<span class="pildora">Para ${h(x.limite)}</span>` : ''}${x.estatus ? `<span class="pildora ${x.estatus === 'VENCIDO' ? 'rojo' : ''}">${h(x.estatus)}</span>` : ''}</div></div>
      <span class="tenue">${abierto ? '▲' : '▼'}</span></div>`;
    $('[data-abre]', t).addEventListener('click', () => { uiOp.chAbierto = abierto ? '' : x.pedido; pinta(); });
    if (abierto) t.appendChild(detalleChina(x));
    return t;
  };
  const campo = (x, k) => {
    const d = D.campos[k], w = document.createElement('label'); w.className = 'campo';
    w.innerHTML = `<span>${h(d.et)}</span>${d.t === 'lista'
      ? `<select><option value="">—</option>${d.ops.map((o) => `<option value="${h(o)}">${h((d.textos && d.textos[o]) || o)}</option>`).join('')}</select>`
      : `<input type="${d.t === 'fecha' ? 'datetime-local' : d.t === 'dia' ? 'date' : 'text'}">`}`;
    const i = $('select, input', w); i.value = x.datos[k] || '';
    i.addEventListener('change', async () => {
      const viejo = x.datos[k], repinta = ['docsOk', 'entrega', 'resultado', 'recibe'].includes(k);
      x.datos[k] = i.value; i.disabled = true;
      try { const r = await panel('panelGuarda', x.pedido, k, i.value); Object.assign(x, r.caso); toast('Guardado'); if (repinta) pinta(); }
      catch (e) { x.datos[k] = viejo; i.value = viejo || ''; errorOp(e); } finally { i.disabled = false; }
    });
    return w;
  };
  const detalleChina = (x) => {
    const det = document.createElement('div'); det.style.marginTop = '.7rem';
    if (x.terminado) det.insertAdjacentHTML('beforeend', '<p><b>Este caso ya terminó.</b></p>');
    else {
      det.insertAdjacentHTML('beforeend', `<div class="que-hacer" style="margin-bottom:.6rem">${h(x.que)}</div>`);
      if (x.pideLink) {
        const lk = document.createElement('div'); lk.className = 'acciones'; lk.style.cssText = 'margin:.5rem 0;flex-wrap:wrap';
        lk.innerHTML = x.link ? `<input readonly value="${h(x.link)}" style="flex:1;min-width:14rem"><button class="boton chico">${ic('copiar')} Copiar link</button><button class="boton chico fantasma" data-alt title="Link alterno, si el principal no le abre">Alterno</button>` : '<button class="boton chico primario">Crear link del formulario</button>';
        if (x.link) $('[data-alt]', lk).addEventListener('click', () => copiarAlterno(x.link));
        $('button', lk).addEventListener('click', async (ev) => {
          if (x.link) return copiarTexto(x.link, 'Link copiado');
          const b = ev.currentTarget; b.disabled = true;
          try { const r = await panel('panelCreaLink', x.pedido); Object.assign(x, r.caso); toast('Link creado'); pinta(); } catch (e) { errorOp(e); b.disabled = false; }
        });
        det.appendChild(lk);
        const so = document.createElement('div'); so.style.margin = '.2rem 0 .6rem';
        so.innerHTML = `<button class="boton chico">${ic('subir')} Subir formulario original</button> <small class="tenue">Si el cliente mandó el PDF y no se le dio link.</small>`;
        $('button', so).addEventListener('click', async () => {
          if (await subirFormularioOriginal({ lee: async (campos) => (await panel('panelFormLee', x.pedido, campos)).prop,
            guarda: async (d) => { const r = await panel('panelFormGuarda', x.pedido, d.respuestas, d.extras, d.pdf); Object.assign(x, r.caso); } })) { uiOp.chAbierto = ''; pinta(); }
        });
        det.appendChild(so);
      }
      if (x.sig) det.insertAdjacentHTML('beforeend', `<p class="tenue chico" style="margin:0 0 .6rem">Después de este paso sigue: ${h(x.sig)}</p>`);
      const req = (D.porPaso[x.paso] || []).filter((k) => (k === 'mens' ? x.datos.entrega === 'Mensajería' : k === 'faltante' ? (x.paso === '3_revisa' && x.datos.docsOk === 'No') || (x.paso === '2_form' && !!x.datos.faltante) : true));
      if (req.length) { const cr = document.createElement('div'); cr.className = 'rejilla'; cr.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fit,minmax(14rem,1fr));gap:.6rem'; req.forEach((k) => cr.appendChild(campo(x, k))); det.appendChild(cr); }
    }
    const otros = Object.keys(D.campos).filter((k) => !(D.porPaso[x.paso] || []).includes(k) && k !== 'faltante');
    const dt = document.createElement('details'); dt.style.margin = '.7rem 0';
    dt.innerHTML = '<summary style="cursor:pointer">Otros datos del caso</summary>';
    const co = document.createElement('div'); co.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fit,minmax(14rem,1fr));gap:.6rem;margin-top:.5rem';
    otros.forEach((k) => co.appendChild(campo(x, k))); dt.appendChild(co); det.appendChild(dt);
    const acc = document.createElement('div'); acc.className = 'acciones'; acc.style.flexWrap = 'wrap';
    if (!x.terminado) {
      if (x.wa) acc.insertAdjacentHTML('beforeend', `<a class="boton" href="${h(urlSegura(x.wa))}" target="_blank" rel="noopener">${ic('chat')} Abrir WhatsApp con el mensaje</a>`);
      else if (x.waNota) acc.insertAdjacentHTML('beforeend', `<small class="tenue">${h(x.waNota)}</small>`);
      const b = document.createElement('button'); b.className = 'boton primario'; b.textContent = '✔ Paso terminado';
      b.addEventListener('click', async () => {
        if (!segundoToque(b, 'Toca otra vez para confirmar', '✔ Paso terminado')) return;
        b.disabled = true; b.textContent = 'Avanzando…';
        try { const r = await panel('panelAvanza', x.pedido, x.paso); Object.assign(x, r.caso); toast(x.terminado ? 'Listo. El caso terminó.' : `Listo. Ahora sigue: ${x.num} · ${x.titulo}`); uiOp.chAbierto = ''; pinta(); }
        catch (e) { errorOp(e); b.disabled = false; b.classList.remove('peligro'); b.textContent = '✔ Paso terminado'; }
      });
      acc.appendChild(b);
    }
    const bb = document.createElement('button'); bb.className = 'boton'; bb.textContent = '↩ Regresar al paso anterior';
    bb.addEventListener('click', async () => {
      if (!segundoToque(bb, 'Toca otra vez para regresar', '↩ Regresar al paso anterior')) return;
      bb.disabled = true; bb.textContent = 'Regresando…';
      try { const r = await panel('panelRetrocede', x.pedido); Object.assign(x, r.caso); toast('Regresó al paso: ' + r.paso); uiOp.chAbierto = ''; pinta(); }
      catch (e) { errorOp(e); bb.disabled = false; bb.classList.remove('peligro'); bb.textContent = '↩ Regresar al paso anterior'; }
    });
    acc.appendChild(bb);
    const hb = document.createElement('button'); hb.className = 'boton fantasma'; hb.textContent = 'Ver historial';
    const hl = document.createElement('ul'); hl.className = 'chico'; hl.hidden = true; hl.style.paddingLeft = '1.1rem';
    hb.addEventListener('click', async () => {
      if (!hl.hidden) { hl.hidden = true; return; }
      try { const r = await panel('panelHistorial', x.pedido); hl.innerHTML = (r.historial || []).map((m) => `<li>${h(m.t + ' · ' + m.texto)}</li>`).join('') || '<li>Sin movimientos.</li>'; hl.hidden = false; } catch (e) { errorOp(e); }
    });
    acc.appendChild(hb); det.appendChild(acc); det.appendChild(hl);
    return det;
  };
  $('#ch-q').addEventListener('input', (e) => { uiOp.chQ = e.target.value; if (D) pinta(); });
  $('#ch-act').addEventListener('click', () => { toast('Actualizando…'); cargar(); });
  $('#ch-nuevo').addEventListener('click', () => {
    const f = $('#ch-form');
    if (f.innerHTML) { f.innerHTML = ''; return; }
    f.innerHTML = `<section class="tarjeta" style="padding:1rem;margin-bottom:.8rem"><form id="ch-nf" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(12rem,1fr));gap:.6rem;align-items:end">
      <label class="campo"><span>Pedido</span><input name="p" placeholder="S02693" required></label><label class="campo"><span>Nombre del cliente</span><input name="n" placeholder="Nombre completo" required></label>
      <label class="campo"><span>WhatsApp del cliente</span><input name="t" placeholder="10 dígitos"></label><button class="boton primario">Crear caso</button></form></section>`;
    $('#ch-nf').addEventListener('submit', async (e) => {
      e.preventDefault(); const fm = e.target, b = $('button', fm); b.disabled = true; b.textContent = 'Creando…';
      try { const r = await panel('panelNuevo', fm.p.value.trim(), fm.n.value.trim(), fm.t.value.trim()); toast('Caso creado'); f.innerHTML = ''; D.casos.push(r.caso); uiOp.chF = 'todos'; pinta(); }
      catch (err) { errorOp(err); b.disabled = false; b.textContent = 'Crear caso'; }
    });
  });
  cargar();
}

// Fichas: TODAS las personas (Odoo, histórico, app), con filtros de botones, páginas y grupos juntos.
// Todo sale de lo que la app ya cargó (personas, casos, contactos): filtrar y cambiar de página no pide nada al servidor.
const uiFi = { abierto: false, q: '', caso: 'todos', pais: 'todos', origen: 'todos', letra: '', grupo: false, form: false, agrupar: true, orden: 'az', pagina: 1 };
const FI_POR_PAGINA = 24;   // tarjetas (un grupo cuenta como una) por página
const FI_PAISES = ['Tailandia', 'Canadá', 'China', 'EE. UU.', 'Vietnam', 'Pasaporte', 'Otros'];
const fiPais = (t) => { const n = normal(t); return /tailandia/.test(n) ? 'Tailandia' : /canada/.test(n) ? 'Canadá' : /china/.test(n) ? 'China' : /ee\.? ?uu|estados unidos|usa/.test(n) ? 'EE. UU.' : /vietnam/.test(n) ? 'Vietnam' : /pasaporte/.test(n) ? 'Pasaporte' : 'Otros'; };
const fiOrigen = (o) => (o === 'Odoo' || o === 'Histórico' ? o : 'Nuevo');
const fiLetra = (nombre) => { const l = normal(String(nombre || '').trim()).charAt(0).toUpperCase(); return /[A-Z]/.test(l) ? l : '#'; };
const FI_MESES = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
const fiMes = (iso) => { const m = /^(\d{4})-(\d{2})/.exec(iso || ''); return m ? `${FI_MESES[Number(m[2]) - 1] || '?'} ${m[1]}` : 'Sin fecha'; };
const fiFecha = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || ''); return m ? `${Number(m[3])} ${FI_MESES[Number(m[2]) - 1].slice(0, 3)} ${m[1]}` : ''; };
const fiTel = (s) => { const d = String(s || '').replace(/\D/g, ''); return d.length >= 8 ? d.slice(-10) : ''; };

/** Una ficha por persona con sus casos ya resumidos, y los grupos (componentes de personas ligadas). */
function fichasIndice(personas, casos, contactos) {
  const porP = new Map();
  casos.forEach((c) => { const a = porP.get(c.personaId); if (a) a.push(c); else porP.set(c.personaId, [c]); });
  const fichas = personas.map((p) => {
    const cs = porP.get(p.id) || [];
    const paises = [...new Set(cs.map((c) => fiPais(c.tramite)))];
    const codigos = [...new Set(cs.map((c) => c.datos && c.datos.grupoCuenta).filter(Boolean))];
    const reciente = cs.reduce((m, c) => (String(c.creado || '') > m ? String(c.creado) : m), String(p.creado || ''));
    return { p, cs, paises, codigos, abiertos: cs.filter((c) => c.estado === 'Abierto').length, form: cs.some((c) => c.datos && c.datos.formRecibido),
      origen: fiOrigen(p.origen), letra: fiLetra(p.nombre), clave: normal(p.nombre), reciente, g: -1,
      texto: normal([p.nombre, p.whatsapp, p.correo, ...cs.map((c) => c.tramite)].join(' ')) };
  });
  // Grupos fuertes: mismo código de grupo (GC-…), mismo WhatsApp o correo, o contacto declarado. Claves compartidas por demasiadas personas no cuentan.
  const padre = fichas.map((_, i) => i), raiz = (i) => (padre[i] === i ? i : (padre[i] = raiz(padre[i])));
  const une = (a, b) => { a = raiz(a); b = raiz(b); if (a !== b) padre[b] = a; };
  const porClave = (fn, tope) => { const m = new Map(); fichas.forEach((f, i) => fn(f).forEach((k) => { if (!k) return; const a = m.get(k); if (a) a.push(i); else m.set(k, [i]); })); m.forEach((a) => { if (a.length > 1 && a.length <= tope) a.slice(1).forEach((i) => une(a[0], i)); }); };
  porClave((f) => f.codigos, 40);
  porClave((f) => [fiTel(f.p.whatsapp)], 6);
  porClave((f) => [String(f.p.correo || '').trim().toLowerCase()], 6);
  const porNombre = new Map(); fichas.forEach((f, i) => { const a = porNombre.get(f.clave); if (a) a.push(i); else porNombre.set(f.clave, [i]); });
  (contactos || []).forEach((c) => { const a = porNombre.get(normal(c.solicitante)), b = porNombre.get(normal(c.contacto)); if (a && b && a.length <= 2 && b.length <= 2) une(a[0], b[0]); });
  const comp = new Map(); fichas.forEach((f, i) => { const r = raiz(i); const a = comp.get(r); if (a) a.push(i); else comp.set(r, [i]); });
  const grupos = []; // { id, tipo: 'grupo' | 'familia', miembros: [índices] }
  comp.forEach((m) => { if (m.length > 1) grupos.push({ tipo: 'grupo', miembros: m }); });
  grupos.forEach((g, id) => {
    g.id = id; g.miembros.sort((a, b) => fichas[a].clave.localeCompare(fichas[b].clave));
    g.miembros.forEach((i) => { fichas[i].g = id; });
    const cuenta = {}; g.miembros.forEach((i) => fichas[i].paises.forEach((x) => { cuenta[x] = (cuenta[x] || 0) + 1; }));
    g.paises = Object.keys(cuenta).sort((a, b) => cuenta[b] - cuenta[a]).slice(0, 2);
    g.codigo = (fichas[g.miembros.find((i) => fichas[i].codigos.length)] || { codigos: [] }).codigos[0] || '';
  });
  return { fichas, grupos };
}

/** Filtros: «omitir» deja fuera uno para contar cuántas habría con cada botón de ese filtro. */
function fichasFiltra(ix, omitir) {
  const t = normal(uiFi.q).trim(), cf = consultaBusca(uiFi.q);
  return ix.fichas.filter((f) => {
    if (t && !coincide(f.texto, cf, true) && !(ix.porGrupo && ix.porGrupo.has(normal(f.p.nombre).trim()))) return false;
    if (omitir !== 'caso' && uiFi.caso !== 'todos' && !({ abiertos: f.abiertos > 0, finalizados: f.cs.length > 0 && !f.abiertos, sin: !f.cs.length }[uiFi.caso])) return false;
    if (omitir !== 'pais' && uiFi.pais !== 'todos' && !(uiFi.pais === 'sin' ? !f.cs.length : f.paises.includes(uiFi.pais))) return false;
    if (omitir !== 'origen' && uiFi.origen !== 'todos' && f.origen !== uiFi.origen) return false;
    if (omitir !== 'letra' && uiFi.letra && f.letra !== uiFi.letra) return false;
    if (uiFi.grupo && f.g < 0) return false;
    if (uiFi.form && !f.form) return false;
    return true;
  });
}

async function vistaFichas() {
  titulo(['Fichas']);
  main().innerHTML = `<div class="pagina-cab"><div><h1>Fichas</h1><p>Cargando…</p></div></div>`;
  let ix;
  try {
    const [personas, casos] = await Promise.all([Datos.listar('personas'), Datos.listar('casos'), cargaContactos()]);
    ix = fichasIndice(personas, casos, [...CONTACTOS.values()]);
  } catch (e) { main().innerHTML = `<section class="tarjeta"><div class="vacio">${h(e.message)}</div></section>`; return; }
  const bot = (k, v, texto, n) => `<button type="button" data-k="${k}" data-v="${h(v)}" class="${String(uiFi[k]) === String(v) ? 'activo' : ''}">${h(texto)}${n == null ? '' : ` <small>${n}</small>`}</button>`;
  main().innerHTML = `
    <div class="pagina-cab"><div><h1>Fichas</h1><p id="fi-res"></p></div></div>
    <div class="fi-barra"><div class="campo-busqueda">${ic('buscar')}<input id="fi-q" type="search" placeholder="Nombre, WhatsApp, correo, trámite o grupo" value="${h(uiFi.q)}"></div>
      <label class="fi-orden-l">Ordenar <select id="fi-orden"><option value="az">Nombre A–Z</option><option value="nuevo">Más recientes</option></select></label></div>
    <div class="fi-botones fi-estado" id="fi-estado"></div>
    <section class="tarjeta fi-filtros" id="fi-filtros" hidden></section>
    <div id="fi-lista"></div><div id="fi-pie"></div>`;
  const cuenta = (omitir, fn) => fichasFiltra(ix, omitir).filter(fn).length;
  const pintaFiltros = () => {
    const paisesVivos = FI_PAISES.filter((x) => uiFi.pais === x || ix.fichas.some((f) => f.paises.includes(x)));
    const letras = new Set(fichasFiltra(ix, 'letra').map((f) => f.letra));
    const fila = (tit, html) => `<div class="fi-fila"><span class="fi-tit">${tit}</span><div class="fi-botones">${html}</div></div>`;
    const activos = (uiFi.pais !== 'todos') + (uiFi.origen !== 'todos') + !!uiFi.letra + uiFi.grupo + uiFi.form;
    // Lo que importa siempre a la vista: ¿tiene un caso abierto? Lo demás vive en «Más filtros».
    $('#fi-estado').innerHTML = bot('caso', 'todos', 'Todas', cuenta('caso', () => true)) + bot('caso', 'abiertos', 'Con caso abierto', cuenta('caso', (f) => f.abiertos > 0)) + bot('caso', 'finalizados', 'Finalizados', cuenta('caso', (f) => f.cs.length && !f.abiertos)) + bot('caso', 'sin', 'Sin casos', cuenta('caso', (f) => !f.cs.length)) +
      `<button type="button" class="fi-mas-btn${activos ? ' activo' : ''}" data-t="abierto" aria-expanded="${uiFi.abierto}">Más filtros${activos ? ` · ${activos}` : ''}</button>`;
    $('#fi-filtros').hidden = !uiFi.abierto;
    $('#fi-filtros').innerHTML =
      fila('Trámite', bot('pais', 'todos', 'Todos', null) + paisesVivos.map((x) => bot('pais', x, x, cuenta('pais', (f) => f.paises.includes(x)))).join('')) +
      fila('Origen', bot('origen', 'todos', 'Todos', null) + ['Odoo', 'Histórico', 'Nuevo'].map((x) => bot('origen', x, x === 'Nuevo' ? 'Nuevo (app)' : x, cuenta('origen', (f) => f.origen === x))).join('')) +
      fila('Ver', `<button type="button" data-t="grupo" class="${uiFi.grupo ? 'activo' : ''}">Solo en grupo</button><button type="button" data-t="form" class="${uiFi.form ? 'activo' : ''}">Con formulario</button><button type="button" data-t="agrupar" class="${uiFi.agrupar ? 'activo' : ''}" title="Junta a las personas del mismo grupo">Agrupar juntos</button>`) +
      fila('Inicial', `<button type="button" data-k="letra" data-v="" class="${uiFi.letra ? '' : 'activo'}">Todas</button>` + 'ABCDEFGHIJKLMNOPQRSTUVWXYZ#'.split('').map((l) => `<button type="button" data-k="letra" data-v="${l}" class="fi-letra ${uiFi.letra === l ? 'activo' : ''}" ${letras.has(l) || uiFi.letra === l ? '' : 'disabled'}>${l}</button>`).join(''));
    $('#fi-orden').value = uiFi.orden;
  };
  // Una persona = una fila: estado del caso a la izquierda, nombre, qué trámite y en qué paso va, y su último movimiento.
  const filaPersona = (f, apagada) => {
    const p = f.p, ab = f.cs.filter((c) => c.estado === 'Abierto');
    const tieneNombre = /[A-Za-zÁÉÍÓÚÑáéíóúñ]{2}/.test(p.nombre || '');
    const tel = p.whatsapp || p.correo || '';
    const est = ab.length ? 'abierto' : f.cs.length ? 'cerrado' : 'sin';
    const c0 = ab[0] || f.cs[0];
    const paso = ab.length && c0.pasos && c0.pasos[c0.paso] ? c0.pasos[c0.paso].que : '';
    const caso = c0 ? `<b>${h(c0.tramite)}</b>${ab.length ? (paso ? ` <span class="tenue">· ${h(paso)}</span>` : '') : ' <span class="tenue">· finalizado</span>'}${f.cs.length > 1 ? ` <span class="fi-mas-casos">+${f.cs.length - 1}</span>` : ''}` : '<span class="tenue">Sin casos</span>';
    return `<a class="fi-fila-p fi-e-${est}${apagada ? ' fi-apagada' : ''}" href="${h(hrefPersona(p.nombre))}">
      <span class="fi-punto" title="${est === 'abierto' ? 'Caso abierto' : est === 'cerrado' ? 'Casos finalizados' : 'Sin casos'}"></span>
      <span class="fi-nom"><b${tieneNombre ? '' : ' class="fi-sin-nombre"'}>${tieneNombre ? h(p.nombre) : 'Sin nombre'}</b><small class="tenue">${tieneNombre ? '' : h(p.nombre || '') + ' '}${h(tel)}</small></span>
      <span class="fi-caso">${caso}</span>
      <span class="fi-fecha tenue">${h(f.reciente ? fiFecha(f.reciente) : '')}</span></a>`;
  };
  const pintaLista = () => {
    const sel = fichasFiltra(ix);
    $('#fi-res').textContent = `${sel.length.toLocaleString('es-MX')} de ${ix.fichas.length.toLocaleString('es-MX')} personas${uiFi.agrupar ? ` · ${ix.grupos.length} grupos` : ''}`;
    // Unidades de página: cada persona suelta, o cada grupo con los miembros que pasaron el filtro.
    const porGrupo = new Map(), unidades = [];
    sel.forEach((f) => {
      const g = ix.grupos[f.g];
      if (uiFi.agrupar && g && true) { let u = porGrupo.get(f.g); if (!u) { u = { g, m: [], f }; porGrupo.set(f.g, u); unidades.push(u); } u.m.push(f); }
      else unidades.push({ m: [f], f });
    });
    const clave = (u) => (uiFi.orden === 'nuevo' ? u.m.reduce((a, f) => (f.reciente > a ? f.reciente : a), '') : '');
    unidades.sort(uiFi.orden === 'nuevo' ? (a, b) => clave(b).localeCompare(clave(a)) : (a, b) => a.m[0].clave.localeCompare(b.m[0].clave));
    const paginas = Math.max(1, Math.ceil(unidades.length / FI_POR_PAGINA));
    uiFi.pagina = Math.min(Math.max(1, uiFi.pagina), paginas);
    const trozo = unidades.slice((uiFi.pagina - 1) * FI_POR_PAGINA, uiFi.pagina * FI_POR_PAGINA);
    let mesAnt = null;
    const tarjeta = (u) => (u.g
      ? `<div class="fi-grupo"><div class="fi-grupo-cab">Mismo grupo · ${u.g.miembros.length} personas${u.g.paises.length ? ' · ' + u.g.paises.map(h).join(', ') : ''}</div>${u.g.miembros.map((i) => filaPersona(ix.fichas[i], !u.m.includes(ix.fichas[i]))).join('')}${u.m.length < u.g.miembros.length ? `<small class="tenue fi-resto">En gris: del mismo grupo, no coinciden con los filtros.</small>` : ''}</div>`
      : filaPersona(u.m[0]));
    $('#fi-lista').innerHTML = trozo.length ? `<div class="fi-lista">${trozo.map((u) => {
      let enc = '';
      if (uiFi.orden === 'nuevo') { const mes = fiMes(clave(u)); if (mes !== mesAnt) { enc = `<h3 class="fi-mes">${h(mes)}</h3>`; mesAnt = mes; } }
      return enc + tarjeta(u);
    }).join('')}</div>` : `<section class="tarjeta"><div class="vacio">Nadie con esos filtros. <button type="button" class="boton chico fantasma" id="fi-limpia">Quitar filtros</button></div></section>`;
    const ir = (n, txt, act) => `<button type="button" class="boton chico ${n === uiFi.pagina ? 'primario' : 'fantasma'}" data-p="${n}" ${act === false ? 'disabled' : ''}>${txt}</button>`;
    const nums = []; for (let n = 1; n <= paginas; n++) if (n === 1 || n === paginas || Math.abs(n - uiFi.pagina) <= 1) nums.push(n); else if (nums[nums.length - 1] !== '…') nums.push('…');
    $('#fi-pie').innerHTML = paginas > 1 ? `<nav class="fi-paginas" aria-label="Páginas">${ir(uiFi.pagina - 1, '‹ Anterior', uiFi.pagina > 1)}${nums.map((n) => (n === '…' ? '<span class="tenue">…</span>' : ir(n, n))).join('')}${ir(uiFi.pagina + 1, 'Siguiente ›', uiFi.pagina < paginas)}</nav><p class="tenue chico" style="text-align:center">Página ${uiFi.pagina} de ${paginas}</p>` : '';
    $('#fi-limpia')?.addEventListener('click', () => { Object.assign(uiFi, { q: '', caso: 'todos', pais: 'todos', origen: 'todos', letra: '', grupo: false, form: false, pagina: 1 }); $('#fi-q').value = ''; todo(); });
  };
  const todo = () => { pintaFiltros(); pintaLista(); };
  const arriba = () => { const e = $('#fi-filtros'); if (e) e.scrollIntoView({ block: 'start' }); };
  const clicFiltro = (e) => {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    if (b.dataset.k) { uiFi[b.dataset.k] = b.dataset.k === 'letra' && uiFi.letra === b.dataset.v ? '' : b.dataset.v; }
    else if (b.dataset.t) uiFi[b.dataset.t] = !uiFi[b.dataset.t];
    if (b.dataset.t !== 'abierto') uiFi.pagina = 1;
    todo();
  };
  $('#fi-filtros').addEventListener('click', clicFiltro); $('#fi-estado').addEventListener('click', clicFiltro);
  $('#fi-orden').addEventListener('change', (e) => { uiFi.orden = e.target.value; uiFi.pagina = 1; todo(); });
  $('#fi-pie').addEventListener('click', (e) => { const b = e.target.closest('button[data-p]'); if (!b || b.disabled) return; uiFi.pagina = Number(b.dataset.p); pintaLista(); arriba(); });
  let espera, espG;
  $('#fi-q').addEventListener('input', (e) => { uiFi.q = e.target.value; uiFi.pagina = 1; ix.porGrupo = null; clearTimeout(espera); espera = setTimeout(todo, 200); clearTimeout(espG); espG = setTimeout(async () => { const q = uiFi.q; const n = await nombresPorGrupo(q); if (q === uiFi.q) { ix.porGrupo = n.size ? n : null; if (n.size) todo(); } }, 450); });
  todo();
}

/** Contacto de un solicitante: quién nos escribe cuando no es la persona del trámite. Se edita aquí y lo ven Trámites, Seguimiento y Casos. */
async function pintaContacto(caja, nombre) {
  await cargaContactos();
  const c = contactoDe(nombre), otros = solicitantesDe(nombre);
  caja.innerHTML = `<section class="tarjeta" style="padding:.6rem 1rem;margin-bottom:.7rem">
    <div style="display:flex;gap:.6rem;align-items:center;flex-wrap:wrap;justify-content:space-between">
      <div class="chico"><b>Contacto</b> ${c ? `<a href="${h(hrefPersona(c.contacto))}" style="overflow-wrap:anywhere">${h(c.contacto)}</a>${c.parentesco ? ' · ' + h(c.parentesco) : ''}${c.origen === 'Formulario' ? ' <small class="tenue">(lo puso el cliente en el formulario)</small>' : ''}` : '<span class="tenue">Es quien nos escribe (sin otro contacto)</span>'}</div>
      <div class="acciones">${c && c.whatsapp ? `<a class="boton chico" target="_blank" rel="noopener" href="${linkWhatsApp(c.whatsapp)}">${ic('chat')} ${h(c.whatsapp)}</a>` : ''}<button class="boton chico fantasma" id="ct-edita">${c ? 'Editar contacto' : 'Agregar contacto'}</button></div></div>
    ${otros.length ? `<div class="chico" style="margin-top:.4rem"><b>Es el contacto de:</b> ${otros.map((o) => `<a href="${h(hrefPersona(o))}">${h(o)}</a>`).join(' · ')}</div>` : ''}</section>`;
  $('#ct-edita', caja).addEventListener('click', async () => {
    const ini = partirNombre(c ? c.contacto : '');
    const d = await abrirDialogo(`
      <form id="f-ct"><div class="dialogo-cab"><h2 style="overflow-wrap:anywhere">Contacto de ${h(nombre)}</h2><p>Quien nos escribe cuando no es la misma persona a la que se le hace el trámite (hijo, mamá o papá, un grupo…). Los recordatorios y mensajes van a su WhatsApp.</p></div>
      <div class="dialogo-cuerpo pila" style="padding:0 1.2rem;gap:.6rem">
        <label class="campo"><span>Nombres del contacto</span><input name="nombres" maxlength="80" autocomplete="off" value="${h(ini.nombres)}"></label>
        <label class="campo"><span>Apellidos del contacto</span><input name="apellidos" maxlength="80" autocomplete="off" value="${h(ini.apellidos)}"></label>
        <div class="aviso-linea" id="ct-vista" style="overflow-wrap:anywhere"></div>
        <label class="campo"><span>WhatsApp del contacto</span><input name="whatsapp" type="tel" inputmode="tel" maxlength="40" value="${h(c ? c.whatsapp : '')}" placeholder="10 dígitos"></label>
        <label class="campo"><span>Parentesco</span><input name="parentesco" maxlength="60" value="${h(c ? c.parentesco : '')}" placeholder="hijo, madre, padre, esposa, amigo…"></label>
        <p class="tenue chico" style="margin:0">Si el contacto también es solicitante, escribe su nombre completo igual que en Trámites: así se ven juntos.</p>
      </div>
      <div class="dialogo-pie">${c ? '<button type="button" class="boton fantasma" data-quitar>Quitar contacto</button>' : ''}<button type="button" class="boton fantasma" data-cerrar>Cancelar</button><button class="boton primario">Guardar</button></div></form>`,
    (dlg, cerrar) => {
      const f = $('#f-ct', dlg), vista = $('#ct-vista', dlg);
      const completo = () => `${f.nombres.value} ${f.apellidos.value}`.replace(/\s+/g, ' ').trim();
      const pinta = () => { const n = completo(); vista.innerHTML = n ? `Quedará: <b>${h(n)}</b>` : 'Sin nombre'; };
      f.addEventListener('input', pinta); pinta();
      const guarda = async (vacio) => {
        const b = $('.dialogo-pie .primario', dlg); b.disabled = true;
        try { await Datos.contactoGuardar({ solicitante: nombre, contacto: vacio ? '' : completo(), whatsapp: f.whatsapp.value, parentesco: f.parentesco.value }); toast(vacio ? 'Contacto quitado' : 'Contacto guardado'); cerrar(true); }
        catch (e) { errorOp(e); b.disabled = false; }
      };
      f.addEventListener('submit', (e) => { e.preventDefault(); if (!completo()) return toast('Escribe el nombre del contacto', 'error'); guarda(false); });
      $('[data-quitar]', dlg)?.addEventListener('click', () => guarda(true));
    });
    if (d) pintaContacto(caja, nombre);
  });
}

/** Parte un nombre completo en «nombres» y «apellidos» para prellenar (se puede cambiar): con 3 palabras o más, las dos últimas son los apellidos. */
function partirNombre(t) {
  t = String(t || '').replace(/\s+(falta|faltan|sin|pendiente|revisar)\b.*$/i, ''); // notas pegadas al nombre: no se prellenan
  const w = String(t || '').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean), part = new Set(['de', 'del', 'la', 'las', 'los', 'y', 'san', 'santa']);
  if (w.length < 2) return { nombres: w.join(' '), apellidos: '' };
  let n = w.length >= 3 ? w.length - 2 : 1;
  while (n > 1 && part.has(normal(w[n - 1]))) n--; // «de la Luz»: la partícula va con lo que sigue
  return { nombres: w.slice(0, n).join(' '), apellidos: w.slice(n).join(' ') };
}
/** «Corregir nombre» de una ficha, tenga o no link: nombres y apellidos por separado. El servidor (opCorrigeFicha) lo lleva a la ficha, sus casos, su fila de Trámites, su link y sus contactos, y guarda el nombre anterior para poder revertir. Devuelve { nombre } o null. */
/** `casoId`: se corrige desde un caso (opCorrigeCaso), que también sirve para un acompañante sin ficha propia. */
async function corregirNombreFicha(actual, casoId) {
  const provisional = /^(acompañante|persona) \d+ de /i.test(actual), ini = provisional ? { nombres: '', apellidos: '' } : partirNombre(actual);
  const d = await abrirDialogo(`
    <form id="f-cn"><div class="dialogo-cab"><h2>Corregir el nombre</h2><p>Como aparece en el pasaporte. Se cambia también en su ficha, sus casos, su link, su fila de Trámites, sus contactos y su carpeta de archivos. Si el trámite es para otra persona, usa «Viaja otra persona» dentro del caso.</p></div>
    <div class="dialogo-cuerpo pila" style="gap:.7rem">
      <div class="tenue chico" style="overflow-wrap:anywhere">Ahora: <b>${h(actual)}</b></div>
      <label class="campo"><span>Nombres</span><input name="nombres" required maxlength="80" autocomplete="off" value="${h(ini.nombres)}"></label>
      <label class="campo"><span>Apellidos</span><input name="apellidos" required maxlength="80" autocomplete="off" value="${h(ini.apellidos)}"></label>
      <div class="aviso-linea" id="cn-vista" style="overflow-wrap:anywhere"></div>
      <p class="tenue chico" style="margin:0">Si el nombre actual trae notas pegadas (por ejemplo «falta info laboral»), se quitan del nombre y quedan escritas en las notas de la ficha.</p>
    </div>
    <div class="dialogo-pie"><button type="button" class="boton fantasma" data-cerrar>Cancelar</button><button class="boton primario" id="cn-ok">Corregir</button></div></form>`,
  (dlg, cerrar) => {
    const f = $('#f-cn', dlg), vista = $('#cn-vista', dlg);
    const pinta = () => { const n = `${f.nombres.value} ${f.apellidos.value}`.replace(/\s+/g, ' ').trim(); vista.innerHTML = `Quedará: <b>${h(n)}</b>`; };
    f.addEventListener('input', pinta); pinta(); f.nombres.focus();
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const b = $('#cn-ok', dlg); b.disabled = true; b.textContent = 'Corrigiendo…';
      try {
        const r = casoId ? await Datos.operacion('opCorrigeCaso', casoId, f.nombres.value, f.apellidos.value)
          : await Datos.operacion('opCorrigeFicha', actual, f.nombres.value, f.apellidos.value);
        if (r && r.ok === false) throw new Error(r.error || 'No se pudo.');
        toast(r.msg || 'Nombre corregido', r.avisos && r.avisos.length ? 'error' : undefined); cerrar(r);
      } catch (err) { errorOp(err); b.disabled = false; b.textContent = 'Corregir'; }
    });
  });
  return d;
}

async function vistaFicha(token, ajustes) {
  const porNombre = String(token || '').startsWith('n:'); // abierta desde Trámites, Links…: puede no tener formulario
  titulo(['Fichas', '#fichas'], ['Ficha']);
  main().innerHTML = `<section class="tarjeta"><div class="vacio">Cargando la ficha…</div></section>`;
  let f;
  // El perfil (trámites, casos, links…) tarda varios segundos en el servidor: se pide al mismo tiempo que la ficha, no después.
  // Si el nombre ya se conoce por lo guardado (Links o Fichas), arranca de inmediato; si no, arranca al llegar la ficha.
  let perfil = null, perfilDe = '';
  const pidePerfil = (nombre) => { const p = Datos.operacion('opPerfil', nombre); perfil = p; perfilDe = nombre; p.catch(() => { if (perfil === p) perfil = null; }); return p; };
  if (porNombre) f = { nombre: token.slice(2), pais: '', tipo: '', carpeta: '', formulario: '', secciones: [] };
  else try {
    const g = Datos.operacionGuardada('opEnlaces');
    const previo = g && (g.data.find((x) => x.token === token) || {}).nombre;
    const fichaP = Datos.operacion('opFicha', token);
    if (previo) pidePerfil(previo);
    f = await fichaP;
  } catch (e) { main().innerHTML = `<section class="tarjeta"><div class="vacio">${h(e.message)}<div><a href="#fichas">Volver a Fichas</a></div></div></section>`; return; }
  titulo(['Fichas', '#fichas'], [f.nombre || 'Ficha']);
  const textoSec = (s) => s.titulo + '\n' + s.campos.map((c) => `${c.label}: ${respuestaCaptura(c, f.pais).texto}`).join('\n');
  main().innerHTML = `
    <div class="pagina-cab"><div><h1>${h(f.nombre || '(sin nombre)')}</h1><p>${porNombre ? 'Todo lo de esta persona' : h(f.pais) + (f.tipo ? ' · ' + h(f.tipo) : '')}</p></div>
      <div class="acciones"><button class="boton primario" id="fi-cotizar">${ic('mas')} Nueva cotización</button><button class="boton" id="fi-nuevo-caso">${ic('mas')} Nuevo caso</button>${ajustes && puedeCorreo(ajustes.rol) && f.nombre ? `<button type="button" class="boton" data-correo="${h(f.nombre)}">${ic('correo')} Correo</button>` : ''}<button class="boton" id="fi-nombre" title="Corrige el nombre de la ficha y el de sus casos, link y fila de Trámites">${ic('info')} Corregir nombre</button><a class="boton" href="${h(hrefCarpeta(f.nombre))}">${ic('carpeta')} Su carpeta</a>${f.formulario ? `<button class="boton" id="fi-link">${ic('copiar')} Link del formulario</button><button class="boton" id="fi-alt" title="Si el principal no le abre">Link alterno</button>` : ''}</div></div>
    <div class="herramientas"><div class="segmentos" id="fi-tabs">${porNombre ? '' : '<button data-t="resp">Respuestas</button>'}<button data-t="todo">Todo de la persona</button><button data-t="arch">Archivos</button><button data-t="hist">Historial</button></div></div>
    <div id="fi-ct"></div>
    <div id="fi-id"></div>
    <div id="fi-c"></div>`;
  pintaContacto($('#fi-ct'), f.nombre);
  // «Ver caso»: solo si hay caso de este formulario (mismo ?t= en su link) o, si no, de esta persona. Inverso de «Ver respuestas del formulario» en Casos.
  (async () => {
    try {
      const todos = await Datos.listar('casos');
      const tokDe = (k) => { try { return new URL((k.datos && k.datos.formLink) || '').searchParams.get('t') || ''; } catch (e) { return ''; } };
      const porLink = porNombre ? [] : todos.filter((k) => tokDe(k) === token);
      const lista = (porLink.length ? porLink : todos.filter((k) => normal(String(k.cliente).replace(/\s*\(persona.*\)$/, '')) === normal(f.nombre)))
        .sort((x, y) => String(y.creado || '').localeCompare(String(x.creado || '')));
      const ac = $('.pagina-cab .acciones'); if (!lista.length || !ac || $('#fi-ver-caso')) return;
      const un = lista.length === 1;
      ac.insertAdjacentHTML('afterbegin', `<a class="boton" id="fi-ver-caso" href="#caso/${h(lista[0].id)}" title="${un ? 'Abrir el caso de este formulario' : `Abrir el más reciente (${lista.length} casos)`}">${ic('maletin')} Ver caso${un ? '' : ' (' + lista.length + ')'}</a>`);
      if (!un) $('#fi-ver-caso').addEventListener('click', async (e) => {
        e.preventDefault();
        await abrirDialogo(`<div class="dialogo-cab"><h2>Casos de ${h(f.nombre)}</h2></div><div class="dialogo-cuerpo pila" style="padding:0 1.2rem;gap:.5rem">${lista.map((k) => `<a class="boton" style="max-width:100%;white-space:normal;text-align:left" href="#caso/${h(k.id)}" data-cerrar>${h(k.id)} · ${h(k.tramite)} <small class="tenue">${h(k.estado)}</small></a>`).join('')}</div><div class="dialogo-pie"><button type="button" class="boton fantasma" data-cerrar>Cerrar</button></div>`, () => {});
      });
      lista.filter(enCaptura).reverse().forEach((k) => botonCaptura(k, lista.length > 1));
    } catch (e) { /* sin casos: no sale el botón */ }
  })();
  // «Captura completada»: da por hecho el paso de captura del caso, igual que «Hecho» dentro del caso (se puede regresar desde ahí).
  const botonCaptura = (k, conId) => {
    const ver = $('#fi-ver-caso'); if (!ver) return;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'boton primario';
    b.innerHTML = `${ic('check')} Captura completada${conId ? ' · ' + h(k.id) : ''}`;
    b.addEventListener('click', async () => {
      b.disabled = true;
      try {
        const c = await Datos.obtener('casos', k.id);
        if (!c || !enCaptura(c)) { b.remove(); toast('El caso ya no está en captura', 'error'); return; }
        c.datos = c.datos || {}; c.pila = c.pila || []; c.bitacora = c.bitacora || [];
        const sig = siguientePaso(c);
        if (!(await confirmar({ titulo: '¿Captura completada?', texto: `${c.id} · ${c.tramite}: se marca hecho «${pasoDe(c).que}»${sig === -1 ? ' y el caso queda terminado.' : ` y pasa a «${c.pasos[sig].que}».`}`, boton: 'Sí, completada' }))) { b.disabled = false; return; }
        const ahora = new Date().toISOString();
        c.bitacora.push({ fecha: ahora, quien: quienSoy(ajustes), que: `Hecho: ${pasoDe(c).que}` });
        if (sig === -1) { c.estado = 'Terminado'; c.cerrado = ahora; c.bitacora.push({ fecha: ahora, quien: quienSoy(ajustes), que: 'Caso terminado' }); }
        else { c.pila.push(c.paso); c.paso = sig; c.inicioPaso = ahora; }
        resumirCaso(c);
        await Datos.guardar('casos', c, `${c.id}: ${sig === -1 ? 'terminado' : `paso ${c.paso + 1}`}`);
        b.remove(); toast(sig === -1 ? 'Caso terminado' : `Siguiente: ${pasoDe(c).que}`);
        perfil = null; const t = $('#fi-tabs .activo'); if (t) abre(t.dataset.t); // el estatus de Trámites cambió
      } catch (err) { b.disabled = false; toast(err.message, 'error'); }
    });
    ver.after(b);
  };
  // «Ir al grupo»: solo si la persona tiene grupo (en Trámites o, si aún no está ahí, en su link).
  (async () => {
    try {
      let grupo = porNombre ? '' : String(((await enlacesParaGrupo()).find((x) => x.token === token) || {}).grupo || '');
      if (!grupo) grupo = String(((await lPerfil()).tramites.find((t) => t.grupo) || {}).grupo || '');
      const antes = $('#fi-cotizar'); if (!grupo || !antes || $('#fi-grupo')) return;
      const b = document.createElement('button'); b.type = 'button'; b.className = 'boton'; b.id = 'fi-grupo';
      conectaIrGrupo(b, grupo);
      antes.before(b);
    } catch (e) { /* sin conexión: no sale el botón */ }
  })();
  // «Nueva cotización» de esta persona: su prospecto sale del caso de este formulario o del nombre; si no existe, se agrega.
  $('#fi-cotizar').addEventListener('click', async (e) => {
    const boton = e.currentTarget; boton.disabled = true;
    try {
      const [personas, casos] = await Promise.all([Datos.listar('personas'), Datos.listar('casos')]);
      const tokDe = (k) => { try { return new URL((k.datos && k.datos.formLink) || '').searchParams.get('t') || ''; } catch (err) { return ''; } };
      const delLink = porNombre ? null : casos.find((k) => tokDe(k) === token && claveContacto(k.cliente) === claveContacto(f.nombre));
      let p = (delLink && personas.find((x) => x.id === delLink.personaId))
        || personas.filter((x) => claveContacto(x.nombre) === claveContacto(f.nombre)).sort((x, y) => String(y.creado || '').localeCompare(String(x.creado || '')))[0];
      if (!p) {
        if (!claveContacto(f.nombre)) { toast('Esta ficha no tiene nombre: corrígelo primero.', 'error'); return; }
        if (!(await confirmar({ titulo: `¿Agregar a ${f.nombre} a Prospectos?`, texto: 'La cotización necesita a la persona en Prospectos y todavía no está.', boton: 'Agregar y cotizar' }))) return;
        const ct = contactoDe(f.nombre);
        p = await Datos.guardar('personas', { nombre: f.nombre, whatsapp: String((ct && ct.whatsapp) || '').replace(/\D/g, '').slice(-10), correo: '', origen: 'WhatsApp', estado: 'Prospecto', siguiente: hoyISO(), motivo: 'Cotizar', notas: [], creado: hoyISO() }, `Creó prospecto ${f.nombre}`);
      }
      location.hash = '#cotizacion/nueva?persona=' + encodeURIComponent(p.id);
    } catch (err) { toast(err.message, 'error'); }
    finally { boton.disabled = false; }
  });
  $('#fi-nuevo-caso').addEventListener('click', async () => {
    const ct = contactoDe(f.nombre); const pre = { cliente: f.nombre, whatsapp: (ct && ct.whatsapp) || '' };
    try { // link que ya tiene (activo); si el perfil falla, se abre igual sin ellos
      const p = await lPerfil(); const g = Datos.operacionGuardada('opEnlaces'); const en = g ? g.data : await Datos.operacion('opEnlaces');
      pre.links = p.links.filter((l) => l.estado === 'Activo').map((l) => ({ pais: l.pais, url: (en.find((x) => x.token === l.token) || {}).link })).filter((x) => urlSegura(x.url));
    } catch (e) { /* sin prellenado */ }
    nuevoCaso(pre);
  });
  $('#fi-alt')?.addEventListener('click', () => copiarAlterno(f.formulario));
  $('#fi-nombre').addEventListener('click', async () => {
    const r = await corregirNombreFicha(f.nombre);
    if (!r) return;
    try { await Datos.refrescar(); } catch (_) {}
    const destino = '#ficha/n:' + encodeURIComponent(r.nombre || '');
    if (porNombre && r.nombre && location.hash !== destino) location.hash = destino; else render();
  });
  $('#fi-link')?.addEventListener('click', () => copiarTexto(f.formulario, 'Link copiado'));
  const lPerfil = () => (perfil && perfilDe === f.nombre ? perfil : pidePerfil(f.nombre));
  const c = $('#fi-c');
  /** «ID / correo» siempre a la vista: mismo dato y misma ruta de guardado (opTramitesGuardaLote) que en Trámites. */
  const pintaId = () => barraIdCorreo($('#fi-id'), f.nombre, lPerfil);
  /** China y de BYD: los datos de quien invita (siempre firma la misma persona), al final de la captura. Salen del ajuste `datosChinaByd`, nunca de este código (el repositorio de la página es público); el cliente no los ve. */
  const pintaByd = async () => {
    const datos = ajustes && ajustes.datosChinaByd;
    if (f.pais !== 'China' || !Array.isArray(datos) || !datos.length) return;
    const marca = c.firstElementChild;
    try {
      const [personas, casos] = await Promise.all([Datos.listar('personas'), Datos.listar('casos')]);
      if (!marca || c.firstElementChild !== marca || $('#fi-byd', c) || !esDeByd(f, personas, casos)) return; // cambió de pestaña, o no es de BYD
    } catch (e) { return; }
    c.insertAdjacentHTML('beforeend', `<section class="tarjeta" id="fi-byd" style="padding:.8rem 1rem;margin-bottom:.7rem">
      <div style="display:flex;justify-content:space-between;gap:.6rem;align-items:center"><b>Datos de la invitación (BYD)</b><button type="button" class="boton chico fantasma" data-byd>${ic('copiar')} Copiar sección</button></div>
      ${datos.map(([lab, v]) => `<div style="display:flex;gap:.6rem;flex-wrap:wrap;align-items:baseline;padding:.35rem 0;border-bottom:1px solid var(--linea)"><span class="tenue chico" style="min-width:12rem;flex:1">${h(lab)}</span><span style="flex:2;min-width:0;display:flex"><button type="button" class="boton chico fantasma resp-v" data-b="${h(v)}" title="Copiar">${h(v)}</button></span></div>`).join('')}</section>`);
    $$('#fi-byd [data-b]', c).forEach((b) => b.addEventListener('click', () => copiarTexto(b.dataset.b)));
    $('#fi-byd [data-byd]', c).addEventListener('click', () => copiarTexto(datos.map(([lab, v]) => `${lab}: ${v}`).join('\n'), 'Sección copiada'));
  };
  const tabs = {
    resp: async () => {
      /** «Notas adicionales» es texto libre: se muestra como texto simple (sin número de pregunta, sin botones de copiar). */
      const esNotas = (s) => /notas adicionales/i.test(s.titulo || '');
      const notasSimple = (s) => { const t = s.campos.map((k) => respuestaCaptura(k, f.pais).botones.join('\n')).filter(String).join('\n\n'); return `<section class="tarjeta" style="padding:.8rem 1rem;margin-bottom:.7rem"><b>${h(String(s.titulo).replace(/^\d+\.\s*/, ''))}</b><div style="white-space:pre-wrap;margin-top:.4rem;user-select:text">${t ? h(t) : '<span class="tenue">—</span>'}</div></section>`; };
      c.innerHTML = f.secciones.map((s, i) => esNotas(s) ? notasSimple(s) : `<section class="tarjeta" style="padding:.8rem 1rem;margin-bottom:.7rem">
        <div style="display:flex;justify-content:space-between;gap:.6rem;align-items:center"><b>${h(s.titulo)}</b><button class="boton chico fantasma" data-sec="${i}">${ic('copiar')} Copiar sección</button></div>
        ${(() => { /* «Viaje 1: País», «Viaje 1: Ciudad»…: los campos seguidos con el mismo «Nombre N:» van en un bloque con su título y color, para saber a qué viaje/persona pertenece cada fecha. */ const COL = ['#4f8cff', '#2fb67c', '#e0a030', '#c561d6', '#e5645f']; const gr = (k) => { const m = /^(\d+(?:\.\d+)*\s+)?(.+? \d+): (.+)$/.exec(k.label || ''); return m ? { g: m[2], num: m[1] || '', sub: m[3] } : null; }; const gs = s.campos.map(gr); let n = -1; return s.campos.map((k, j) => { const a = gs[j]; const enGrupo = a && ((gs[j - 1] && gs[j - 1].g === a.g) || (gs[j + 1] && gs[j + 1].g === a.g)); const ini = enGrupo && !(gs[j - 1] && gs[j - 1].g === a.g); if (ini) n++; const col = COL[Math.max(n, 0) % COL.length]; const est = enGrupo ? `border-left:4px solid ${col};padding-left:.6rem;background:color-mix(in srgb, ${col} 7%, transparent);` : ''; const cab = ini ? `<div style="margin-top:.6rem;padding:.3rem .6rem;border-left:4px solid ${col};background:color-mix(in srgb, ${col} 18%, transparent);font-weight:700;color:${col}">${h(a.g)}</div>` : ''; const lab = enGrupo ? a.num + a.sub : k.label; return cab + `<div style="display:flex;gap:.6rem;flex-wrap:wrap;align-items:baseline;padding:.35rem 0;border-bottom:1px solid var(--linea);${est}"><span class="tenue chico" style="min-width:12rem;flex:1">${h(lab)}</span>
          <span style="flex:2;min-width:0;display:flex;gap:.3rem;flex-wrap:wrap">${respuestaCaptura(k, f.pais).botones.length ? respuestaCaptura(k, f.pais).botones.map((v) => `<button class="boton chico fantasma resp-v" data-v="${h(v)}" title="Copiar">${h(v)}</button>`).join('') : '<span class="tenue">—</span>'}</span></div>`; }).join(''); })()}</section>`).join('') || '<section class="tarjeta"><div class="vacio">Sin respuestas.</div></section>';
      pintaByd();
      $$('[data-v]', c).forEach((b) => b.addEventListener('click', () => copiarTexto(b.dataset.v)));
      $$('[data-sec]', c).forEach((b) => b.addEventListener('click', () => copiarTexto(textoSec(f.secciones[b.dataset.sec]), 'Sección copiada')));
    },
    todo: async () => {
      const p = await lPerfil();
      let enlaces = [];
      try { const x = Datos.operacionGuardada('opEnlaces'); enlaces = x ? x.data : await Datos.operacion('opEnlaces'); } catch (e) { /* sin links: no salen los botones de copiar */ }
      const enlaceDe = (tk) => enlaces.find((x) => x.token === tk) || {};
      const suyos = (await Datos.listar('casos')).filter((k) => normal(String(k.cliente).replace(/\s*\(persona.*\)$/, '')) === normal(f.nombre));
      const ctF = contactoDe(f.nombre);
      const tels = [...new Set((ctF && ctF.whatsapp ? [ctF.whatsapp] : []).concat(suyos.map((k) => k.whatsapp).filter(Boolean)))];
      const paises = [...new Set(p.tramites.map((t) => t.pais))];
      const admin = esAdmin(ajustes && ajustes.rol);
      const bloque = (t, html) => `<section class="tarjeta" style="padding:.8rem 1rem;margin-bottom:.7rem"><b>${t}</b>${html}</section>`;
      const filaTram = (t, i) => `<tr><td>${h(t.pais || 'Sin país')}${t.grupo ? `<br>${chipGrupo(t.grupo)} <a class="boton chico fantasma" href="#tramites/${h(encodeURIComponent(t.grupo))}">Ver grupo</a>` : ''}</td>
        <td><select data-fe="${i}" aria-label="Estatus" style="width:auto">${ESTATUS_OP.concat(ESTATUS_OP.includes(t.estatus) ? [] : [t.estatus]).map((e) => `<option ${e === t.estatus ? 'selected' : ''}>${h(e)}</option>`).join('')}</select></td>
        <td class="ancha"><input type="text" data-fi="${i}" value="${h(t.id || '')}" maxlength="200" placeholder="ID o correo" aria-label="ID / correo" autocomplete="off" style="width:100%;min-width:7rem"></td>
        <td class="ancha"><textarea data-fn="${i}" rows="2" maxlength="2000" aria-label="Notas" style="width:100%;min-width:8rem">${h(t.notas || '')}</textarea></td></tr>`;
      c.innerHTML = bloque('Trámites', p.tramites.length ? tablaAdm(['País', 'Estatus', 'ID / correo', 'Notas'], p.tramites.map(filaTram)) : '<p class="tenue chico">Esta persona no está en Trámites.</p>')
        + bloque('WhatsApp / teléfono', tels.length ? `<div class="acciones" style="flex-wrap:wrap;margin-top:.4rem">${tels.map((t, i) => `<a class="boton chico" target="_blank" rel="noopener" href="${linkWhatsApp(t)}">${ic('chat')} ${h(t)}${ctF && ctF.whatsapp && i === 0 ? ' · ' + h(ctF.contacto) : ''}</a>`).join('')}</div>` : '<p class="tenue chico">Sin teléfono en sus casos.</p>')
        + bloque('Casos', (p.casos.length ? p.casos.map((k) => `<div style="padding:.4rem 0;border-bottom:1px solid var(--linea)"><b>${h(k.tablero)}</b> <small class="tenue">${k.app ? `<a href="#caso/${h(k.id)}">${h(k.id)}</a>` : h(k.id)}${k.tipo ? ' · ' + h(k.tipo) : ''}${k.creado ? ' · creado ' + h(k.creado) : ''}</small><div class="chico">${h(k.paso)}${k.resultado ? ' · ' + h(k.resultado) : ''}</div>${(k.citas || []).length ? `<div class="chico tenue">${k.citas.map(h).join(' · ')}</div>` : ''}${k.notas ? `<div class="chico tenue">${h(k.notas)}</div>` : ''}</div>`).join('') : '<p class="tenue chico">Sin casos.</p>') + '<div class="acciones" style="margin-top:.5rem"><button type="button" class="boton chico" data-nc>Iniciar caso nuevo</button></div>')
        + bloque('Links', (p.links.length ? tablaAdm(['Trámite', 'Creado', 'Estado', 'Formulario'], p.links.map((l) => { const e = enlaceDe(l.token); return `<tr><td>${h(l.pais)}${l.tipo ? ' · ' + h(l.tipo) : ''}${admin && e.aut ? `<br><small class="tenue">${h(e.aut)}</small>` : ''}</td><td>${h(l.creado)}</td><td>${pildoraEstadoLink(l.estado || '—')}</td><td><div class="acciones" style="flex-wrap:wrap">${l.formulario ? (l.token === token ? 'Esta ficha' : `<a class="boton chico fantasma" href="#ficha/${h(l.token)}">Ver respuestas</a>`) : '<small class="tenue">Sin enviar</small>'}${e.link ? `<button class="boton chico" data-cl="${h(e.link)}">${ic('copiar')} Link</button>` : ''}${['Activo', 'En proceso', 'Vencido'].includes(l.estado) ? `<button class="boton chico fantasma" data-fl="renovar" data-tk="${h(l.token)}">Renovar</button>` : ''}${['Activo', 'En proceso'].includes(l.estado) ? `<button class="boton chico fantasma" data-fl="cancelar" data-tk="${h(l.token)}">Cancelar</button>` : ''}${l.estado === 'Cancelado' ? `<button class="boton chico fantasma" data-fl="reactivar" data-tk="${h(l.token)}">Reactivar</button>` : ''}${e.gl ? `<button class="boton chico" data-cg="${h(e.gl)}">${ic('personas')} Link del grupo</button>` : ''}</div></td></tr>`; })) : '<p class="tenue chico">Sin links.</p>') + '<div class="acciones" style="margin-top:.5rem"><button type="button" class="boton chico" data-nl>Crear link</button></div>')
        ;
      const guarda = async (t, campo, el) => {
        const valor = el.value.trim(); const antes = t[campo] || '';
        if (valor === antes) return;
        el.disabled = true;
        try { await guardaTramite({ fila: t.fila, nombre: f.nombre, pais: t.pais, antes }, campo, valor); t[campo] = valor; toast('Guardado'); }
        catch (e) { errorOp(e); if ('actual' in e) t[campo] = e.actual; el.value = t[campo] || ''; }
        finally { el.disabled = false; }
      };
      $$('[data-fe]', c).forEach((el) => el.addEventListener('change', () => guarda(p.tramites[el.dataset.fe], 'estatus', el)));
      $$('[data-fi]', c).forEach((el) => el.addEventListener('blur', () => guarda(p.tramites[el.dataset.fi], 'id', el)));
      $$('[data-fn]', c).forEach((el) => el.addEventListener('blur', () => guarda(p.tramites[el.dataset.fn], 'notas', el)));
      $$('[data-cl]', c).forEach((b) => b.addEventListener('click', () => copiarTexto(b.dataset.cl, 'Link copiado')));
      $$('[data-nc]', c).forEach((b) => b.addEventListener('click', () => $('#fi-nuevo-caso').click()));
      $$('[data-fl]', c).forEach((b) => b.addEventListener('click', async () => {
        const acc = b.dataset.fl;
        const [t, texto] = { cancelar: ['¿Cancelar este link?', 'La persona ya no podrá entrar con él. Se puede reactivar.'], reactivar: ['¿Reactivar este link?', ''], renovar: ['¿Renovar este link?', 'Quedará vigente 60 días más, contados desde hoy.'] }[acc];
        if (!(await confirmar({ titulo: t, texto, boton: acc[0].toUpperCase() + acc.slice(1), peligro: acc === 'cancelar' }))) return;
        b.disabled = true;
        try { const r = await Datos.operacion('opEnlaceAccion', b.dataset.tk, acc); toast(r.msg || 'Listo'); perfil = null; abre('todo'); } catch (e) { errorOp(e); b.disabled = false; }
      }));
      $$('[data-nl]', c).forEach((b) => b.addEventListener('click', async () => {
        try {
          const tramites = (await Datos.operacion('opLogin')).tramites || [];
          const pais = await abrirDialogo(`<div class="dialogo-cab"><h2>Crear link para ${h(f.nombre)}</h2></div><div class="dialogo-cuerpo" style="padding:0 1.2rem"><label class="campo"><span>Trámite</span><select id="nl-t"><option value="">Elige…</option>${tramites.map((x) => `<option>${h(x)}</option>`).join('')}</select></label></div><div class="dialogo-pie"><button type="button" class="boton fantasma" data-cerrar>Cancelar</button><button type="button" class="boton primario" id="nl-ok">Crear link</button></div>`,
            (d, cerrar) => $('#nl-ok', d).addEventListener('click', () => { const v = $('#nl-t', d).value; if (v) cerrar(v); }));
          if (!pais) return;
          const id = crypto.randomUUID();
          let r = await Datos.operacion('opCrear', pais, f.nombre, id, false, null);
          if (r && r.repetido) { if (!(await confirmar({ titulo: '¿Crear de todos modos?', texto: r.error, boton: 'Crear otro' }))) return; r = await Datos.operacion('opCrear', pais, f.nombre, id, true, null); }
          if (!r || !r.ok) throw new Error((r && r.error) || 'No se pudo crear.');
          await copiarTexto(r.personas[0].msg, 'Link creado y mensaje copiado'); perfil = null; abre('todo');
        } catch (e) { errorOp(e); }
      }));
      $$('[data-cg]', c).forEach((b) => b.addEventListener('click', () => copiarTexto(b.dataset.cg, 'Link del grupo copiado')));
    },
    arch: () => pintaArchivos(c, f.nombre, () => abre('arch')),
    hist: async () => {
      const p = await lPerfil();
      const r = await Datos.operacion('opHistorial', { nombre: f.nombre, pais: f.pais, ids: p.casos.map((k) => k.id) });
      c.innerHTML = `<section class="tarjeta" style="padding:.8rem 1rem">${(r.lista || []).length ? `<ul class="chico" style="margin:0;padding-left:1.1rem">${r.lista.map((m) => `<li>${h(m.f + ' · ' + m.t)}</li>`).join('')}</ul>` : '<div class="vacio">Sin movimientos.</div>'}</section>`;
    },
  };
  const abre = async (t) => {
    $$('#fi-tabs [data-t]').forEach((b) => b.classList.toggle('activo', b.dataset.t === t));
    pintaId();
    try { await tabs[t](); } catch (e) { c.innerHTML = `<section class="tarjeta"><div class="vacio">${h(e.message)}</div></section>`; }
  };
  $$('#fi-tabs [data-t]').forEach((b) => b.addEventListener('click', () => abre(b.dataset.t)));
  abre(porNombre ? 'todo' : 'resp');
}

const TIPOS_DE_LA_PERSONA = ['Pasaporte', 'INE', 'Acta de nacimiento', 'Acta de matrimonio', 'Licencia de conducir', 'Visa USA', 'Visa anterior'];

/** Copiar, cortar y pegar archivos (y carpetas del negocio), como en Windows. Solo Roxana e Iván. */
const porta = {
  lee() { try { return JSON.parse(sessionStorage.getItem('tfm-porta') || 'null'); } catch (e) { return null; } },
  pon(modo, item) { sessionStorage.setItem('tfm-porta', JSON.stringify({ modo, item })); toast(`${modo === 'cortar' ? 'Cortado' : 'Copiado'}: ${item.n}. Ahora da clic derecho donde lo quieras y elige Pegar.`); },
  varios: (lista) => (lista.length === 1 ? lista[0] : { tipo: 'varios', lista, n: `${lista.length} elementos` }),
  opciones: (item) => [['Cortar', () => porta.pon('cortar', item)], ['Copiar', () => porta.pon('copiar', item)]],
  /* destino: { persona } o { carpeta }. Sin nada copiado no sale la opción. */
  pegar(destino, despues) {
    const p = porta.lee();
    if (!p || ((p.item.lista || [p.item]).some((x) => x.tipo === 'carpeta') && destino.persona)) return [];
    return [[`Pegar «${p.item.n}»`, async () => {
      try {
        for (const item of p.item.lista || [p.item]) await Datos.operacion('opArchivoPega', p.modo, item, destino);
        if (p.modo === 'cortar') sessionStorage.removeItem('tfm-porta');
        toast('Pegado'); despues();
      } catch (e) { errorOp(e); despues(); }
    }]];
  },
};

/** Ventana para elegir la persona o grupo al que se mueven archivos; devuelve el nombre o null. */
async function elegirDestinoArchivos(nombre, cabeza) {
      let nombres;
      try {
        const [personas, indice] = await Promise.all([Datos.listar('personas'), Datos.operacion('opArchivosCopias')]);
        nombres = new Map([...(indice.lista || []).map((x) => x.persona), ...personas.map((p) => p.nombre)].filter(Boolean).map((n) => [normal(n).trim(), String(n).trim()]));
      } catch (e) { errorOp(e); return null; }
      nombres.delete(normal(nombre).trim());
      return abrirDialogo(`
        <form id="dlg-f"><div class="dialogo-cab"><h2>${h(cabeza)}</h2><p>Ahora está en ${h(nombre)}.</p></div>
        <div class="dialogo-cuerpo" style="padding:0 1.2rem"><label class="campo"><span>Persona o grupo</span><input name="v" type="search" required autocomplete="off" placeholder="Escribe el nombre y elígelo"></label>
        <div id="dlg-personas" class="pila" style="gap:.25rem;margin-top:.4rem"></div></div>
        <div class="dialogo-pie"><button type="button" class="boton fantasma" data-cerrar>Cancelar</button><button class="boton primario">Mover</button></div></form>`,
      (dlg, cerrar) => {
        const f = $('#dlg-f', dlg), l = $('#dlg-personas', dlg), orden = [...nombres.values()].sort((a, b) => a.localeCompare(b, 'es'));
        let hay = [];
        f.v.addEventListener('input', () => {
          const q = consultaBusca(f.v.value);
          hay = q.pals.length ? orden.filter((n) => coincide(n, q)) : [];
          l.innerHTML = hay.slice(0, 8).map((n, i) => `<button type="button" class="boton chico fantasma" style="justify-content:flex-start" data-i="${i}">${h(n)}</button>`).join('') || (q.pals.length ? '<small class="tenue">Nadie coincide.</small>' : '');
        });
        l.addEventListener('click', (e) => { const b = e.target.closest('[data-i]'); if (!b) return; f.v.value = hay[+b.dataset.i]; l.innerHTML = ''; hay = []; f.v.focus(); });
        f.v.focus();
        // Enter o «Mover»: el nombre exacto, o el único que coincide con lo escrito.
        f.addEventListener('submit', (e) => { e.preventDefault(); const n = nombres.get(normal(f.v.value).trim()) || (hay.length === 1 ? hay[0] : null); if (n) cerrar(n); else toast('Elige un nombre de la lista.', 'error'); });
      });
}

/** Descarga varios archivos en un solo ZIP (o el único, tal cual). `baja(x)` devuelve { nombre, bytes }. */
async function descargaVarios(lista, baja, nombreZip) {
  const usados = new Set(), listos = [];
  const fallan = await SeleccionTFM.cadaUno(lista, 'Preparando', async (x) => {
    const r = await baja(x), limpio = r.nombre.replace(/[\\/:*?"<>|]+/g, '_');
    let n = limpio;
    for (let k = 2; usados.has(n.toLowerCase()); k++) n = limpio.replace(/(\.[^.]*)?$/, (ext) => ` (${k})${ext}`);
    usados.add(n.toLowerCase());
    listos.push({ nombre: n, bytes: r.bytes });
  });
  if (listos.length) {
    const uno = lista.length === 1;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(uno ? new Blob([listos[0].bytes]) : ZipTFM.arma(listos));
    a.download = uno ? listos[0].nombre : `${nombreZip}.zip`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }
  if (fallan.length) toast(`No se pudieron incluir ${fallan.length} de ${lista.length}.`, 'error');
}

/** Aplica una operación a cada elemento y avisa cuántos salieron bien. */
async function haceVarios(lista, verbo, tarea, hecho, despues) {
  const fallan = await SeleccionTFM.cadaUno(lista, verbo, tarea);
  const bien = lista.length - fallan.length;
  if (fallan.length) toast(`${bien ? `${hecho}: ${bien}. ` : ''}No se pudo con ${fallan.length}: ${fallan[0].e.message}`, 'error');
  else toast(`${hecho}: ${bien} archivo${bien === 1 ? '' : 's'}`);
  SeleccionTFM.limpia();
  despues();
}

/** Acciones sobre varios archivos de una persona (los marcados, más los de las carpetas marcadas). */
function variosDeCliente(visor, nombre, admin, cambia, recarga) {
  return (llaves) => {
    const todos = visor._docs || [], ids = new Set();
    llaves.forEach((k) => {
      if (k.startsWith('doc:')) ids.add(k.slice(4));
      else if (k.startsWith('tipo:')) (visor._deCarpeta(JSON.parse(k.slice(5))) || []).forEach((d) => { if (d.id) ids.add(String(d.id)); });
    });
    const docs = todos.filter((d) => d.id && ids.has(String(d.id)));
    if (!docs.length) return [];
    const n = `${docs.length} archivo${docs.length === 1 ? '' : 's'}`;
    const porRevisar = docs.filter((d) => d.estado !== 'Aprobado');
    const acc = (accion, datos) => Datos.operacion('opArchivoAccion', accion, datos);
    const item = () => porta.varios(docs.map((d) => ({ tipo: 'doc', id: d.id, n: d.n })));
    return [
      ['Descargar', () => descargaVarios(docs, async (d) => {
        const r = await Datos.operacion('opArchivoBaja', d.id);
        return { nombre: `${d.tipo} - ${r.nombre}`, bytes: Uint8Array.from(atob(r.b64), (x) => x.charCodeAt(0)) };
      }, nombre)],
      cambia && porRevisar.length && ['Marcar como revisado', () => haceVarios(porRevisar, 'Revisando', async (d) => { Object.assign(d, await cambia(d.id, { estado: 'Aprobado' })); }, 'Revisados', recarga)],
      admin && ['Mover a otra persona…', async () => {
        const destino = await elegirDestinoArchivos(nombre, `Mover ${n}`);
        if (destino) haceVarios(docs, 'Moviendo', (d) => acc('mover', { id: d.id, persona: destino }), `Movidos a ${destino}`, recarga);
      }],
      admin && ['Cortar', () => porta.pon('cortar', item())],
      admin && ['Copiar', () => porta.pon('copiar', item())],
      admin && ['Eliminar', async () => {
        if (await confirmar({ titulo: `¿Eliminar ${n}?`, texto: 'Van a la papelera de Archivos; desde ahí se pueden restaurar.', boton: 'Eliminar', peligro: true })) haceVarios(docs, 'Eliminando', (d) => acc('borrar', { id: d.id }), 'En la papelera', recarga);
      }, 'peligro'],
    ];
  };
}

/** Mover a otra persona y eliminar (a la papelera): solo Roxana e Iván. Sale en el clic derecho y en el botón ⋯. */
function accionesDeCliente(nombre, d, recarga) {
  const haz = async (accion, datos, aviso) => { try { await Datos.operacion('opArchivoAccion', accion, datos); toast(aviso); recarga(); } catch (e) { errorOp(e); } };
  return [
    ...porta.opciones({ tipo: 'doc', id: d.id, n: d.n }),
    ['Mover a otra persona…', async () => {
      const destino = await elegirDestinoArchivos(nombre, `Mover «${d.n}»`);
      if (destino) haz('mover', { id: d.id, persona: destino }, `Movido a ${destino}`);
    }],
    ['Eliminar', async () => { if (await confirmar({ titulo: `¿Eliminar «${d.n}»?`, texto: 'Va a la papelera de Archivos; desde ahí se puede restaurar.', boton: 'Eliminar', peligro: true })) haz('borrar', { id: d.id }, 'En la papelera'); }]];
}

/** Papelera de los archivos de clientes. */
async function vistaPapeleraArchivos() {
  const cab = '<div class="pagina-cab"><div><h1>Papelera de archivos</h1><p><a href="#archivos">← Todas las carpetas</a></p></div></div>';
  titulo(['Archivos', '#archivos'], ['Papelera']);
  main().innerHTML = `${cab}<section class="tarjeta"><div class="vacio">Leyendo…</div></section>`;
  let lista;
  try { lista = (await Datos.operacion('opArchivosPapelera')).lista || []; }
  catch (e) { main().innerHTML = `${cab}<section class="tarjeta"><div class="vacio">${h(e.message)}</div></section>`; return; }
  if (location.hash !== '#archivos/papelera') return;
  main().innerHTML = `${cab}<section class="tarjeta av-papelera">${lista.map((a) => `<div class="av-archivo">${ic('lista')}<span class="av-nom">${h(a.nombre || 'Archivo')}<small>${h(a.persona || 'sin persona')}${a.borrado_por ? ' · lo eliminó ' + h(a.borrado_por) : ''}</small></span><button type="button" class="boton chico fantasma" data-rest="${h(a.id)}">Restaurar</button></div>`).join('') || '<div class="vacio">La papelera está vacía.</div>'}</section>`;
  const pap = $('.av-papelera', main());
  pap._varios = (llaves) => [['Restaurar', () => haceVarios(llaves.map((k) => k.slice(5)), 'Restaurando', (id) => Datos.operacion('opArchivoAccion', 'restaurar', { id }), 'Restaurados', vistaPapeleraArchivos)]];
  $$('[data-rest]').forEach((b) => b.addEventListener('click', async () => {
    b.disabled = true;
    try { await Datos.operacion('opArchivoAccion', 'restaurar', { id: b.dataset.rest }); toast('Restaurado'); vistaPapeleraArchivos(); }
    catch (e) { b.disabled = false; errorOp(e); }
  }));
}

/** Los archivos de una persona, en carpetas por tipo y por trámite. */
async function pintaArchivos(c, nombre, recarga) {
  c.innerHTML = '<section class="tarjeta"><div class="vacio">Leyendo los archivos…</div></section>';
  const demo = Datos.modo === 'local';
  const visorDatos = demo ? { docs: DEMO_DOCS_VISOR(nombre) } : await Datos.operacion('opArchivosVisor', nombre);
  const ligados = visorDatos.docs || [];
  // El nombre del caso puede venir sin acentos o con otros espacios que el de la carpeta: se busca la que coincide.
  if (!demo && !ligados.length && c.id === 'ar-persona') {
    try {
      const llave = (s) => normal(s).replace(/\s+/g, ' ').trim();
      const otra = ((await Datos.operacion('opArchivosCopias')).lista || []).find((x) => x.persona !== nombre && llave(x.persona) === llave(nombre));
      if (otra) { location.replace('#archivos/n:' + encodeURIComponent(otra.persona)); return; }
    } catch (e) { /* se queda la carpeta vacía */ }
  }
  const cambia = demo ? null : async (id, cambios) => (await Datos.operacion('opArchivoCambia', id, cambios)).doc;
  const casos = await Datos.listar('casos');
  const suyos = casos.filter((k) => k.estado === 'Abierto' && normal(k.cliente).trim() === normal(nombre).trim());
  await cargaDocsFormulario(suyos);
  c.innerHTML = '<div id="av-acc"></div><div id="av-visor"></div>';
  const acc = $('#av-acc', c), visor = $('#av-visor', c);
  const noAplica = async (x) => {
    const k = (await Datos.listar('casos')).find((y) => y.id === x.id);
    if (!k) return;
    await Datos.guardar('casos', { ...k, datos: { ...k.datos, docs: { ...((k.datos && k.datos.docs) || {}), [x.doc]: 'No aplica' } } }, `${k.id}: ${x.doc} no aplica`);
    toast('Marcado como «No aplica»'); recarga();
  };
  /* Lo que piden sus casos abiertos y no está: ni marcado Recibido / No aplica en el caso, ni hay un archivo de ese tipo. */
  const faltantes = (docs) => {
    const faltan = [], hay = new Set(docs.map((d) => d.tipo));
    suyos.forEach((k) => {
      const est = (k.datos && k.datos.docs) || {};
      documentosDelCaso(k).forEach((d) => {
        const marcado = est[d.doc], tipo = tipoDeDoc(d.doc);
        if (marcado === 'Recibido' || marcado === 'No aplica') return;
        // La CURP no tiene tipo propio (se reconoce por el nombre del archivo) y como identificación también sirve otra.
        const ya = d.subido || hay.has(tipo) || (d.doc === 'CURP' && docs.some((x) => /curp/i.test(`${x.n} ${x.orig || ''}`))) || (d.doc === 'Identificación oficial' && hay.has('Otra identificación'));
        if (marcado !== 'Falta' && (!d.obligatorio || d.depende || ya)) return;
        faltan.push({ id: k.id, tramite: k.tramite, doc: d.doc, tipo });
      });
    });
    return faltan;
  };
  const acciones = visorDatos.admin ? (d) => accionesDeCliente(nombre, d, recarga) : null;
  c._menu = visorDatos.admin ? () => porta.pegar({ persona: nombre }, recarga) : null;
  const historial = demo ? null : async (d) => {
    let lista;
    try { lista = (await Datos.operacion('opArchivoHistorial', d.id)).lista || []; } catch (e) { errorOp(e); return; }
    await abrirDialogo(`
      <div class="dialogo-cab"><h2>Historial</h2><p>${h(d.n)}</p></div>
      <div class="dialogo-cuerpo" style="padding:0 1.2rem;max-height:55vh;overflow:auto">${lista.map((x) => `<p class="chico" style="margin:0 0 .6rem"><b>${h(x.f)}</b>${x.q ? ' · ' + h(x.q) : ''}<br>${h(x.t)}</p>`).join('') || '<p class="tenue chico">Sin movimientos.</p>'}</div>
      <div class="dialogo-pie"><button class="boton primario" data-cerrar>Cerrar</button></div>`, () => {});
  };
  const pinta = (docs) => window.VisorArchivos.pinta(visor, nombre, docs, null, { historial, faltan: faltantes(docs), recalcula: () => faltantes(docs), noAplica, cambia, recarga, acciones, tipos: visorDatos.tipos, tramites: visorDatos.tramites });
  visor._varios = variosDeCliente(visor, nombre, visorDatos.admin, cambia, recarga);
  pinta(ligados);
  accionesArchivos(acc, c, visor, nombre, ligados, recarga);
  if (!demo) sigueSubidas(visor, nombre, ligados, pinta);
}

/** Un archivo recién subido tarda unos segundos en acomodarse («Subiendo…», sin miniatura): se vuelve a preguntar solo hasta que ya esté. */
async function sigueSubidas(visor, nombre, docs, pinta) {
  const faltan = (l) => l.filter((d) => d.enCamino).length;
  for (const segundos of [2, 3, 3, 4, 5, 8, 10, 15, 20, 30, 30, 30]) {
    if (!faltan(docs)) return;
    await new Promise((ok) => setTimeout(ok, segundos * 1000));
    if (!visor.isConnected) return;
    let nuevos;
    try { nuevos = (await Datos.operacionDetras('opArchivosVisor', nombre)).docs || []; } catch (e) { continue; }
    if (!visor.isConnected) return;
    if (faltan(nuevos) === faltan(docs) && nuevos.length === docs.length) continue;
    // Si está escribiendo en el visor, no se repinta encima: se intenta en la siguiente vuelta.
    const foco = document.activeElement;
    if (foco && visor.contains(foco) && /^(INPUT|SELECT|TEXTAREA)$/.test(foco.tagName)) continue;
    docs.splice(0, docs.length, ...nuevos); // el mismo arreglo que usan «Descargar todo» y el visor
    pinta(docs);
  }
}

/** Subir (botón o arrastrando; el tipo sale del nombre o de la carpeta donde se suelta), ZIP y link de subida del cliente. */
async function accionesArchivos(el, zona, visor, nombre, docs, recarga) {
  zona.ondragover = zona.ondrop = null;
  if (Datos.modo === 'local') { el.innerHTML = '<p class="tenue chico">En el prototipo no se suben ni descargan archivos.</p>'; return; }
  let links = [];
  try { links = (await Datos.operacion('opEnlaces')).filter((x) => x.token && x.estado !== 'Cancelado' && normal(x.nombre).trim() === normal(nombre).trim()); }
  catch (e) { el.innerHTML = `<p class="tenue chico">${h(e.message)}</p>`; return; }
  if (!el.isConnected) return;
  el.innerHTML = `<section class="tarjeta av-acc">
    <div class="av-acc-fila">${links.length ? '<label class="boton primario">Subir archivo<input type="file" id="av-arch" multiple hidden></label>' : ''}
      ${docs.length ? '<button class="boton" id="av-zip">Descargar todo (ZIP)</button>' : ''}${links.length ? '<button class="boton" id="av-copia">Link de subida para el cliente (formato PDF)</button>' : ''}
      ${links.length > 1 ? `<select id="av-link" aria-label="Para qué trámite">${links.map((l, i) => `<option value="${i}">${h(l.pais || 'Link ' + (i + 1))}${l.tipo ? ' · ' + h(l.tipo) : ''}</option>`).join('')}</select>` : ''}</div>
    ${links.length ? '<p class="av-suelta">Arrastra aquí tus archivos. Se acomodan solos por su nombre; si los sueltas sobre una carpeta, van a esa.</p>' : '<p class="tenue chico">Para subir archivos, esta persona necesita un link (menú Links).</p>'}</section>`;
  const link = () => links[+(($('#av-link', el) || {}).value || 0)];
  let subiendo = false;
  const sube = async (archivos, carpeta) => {
    if (!archivos.length) return;
    if (subiendo) { toast('Espera a que termine la subida anterior.', 'error'); return; }
    subiendo = true;
    let bien = 0;
    for (const a of archivos) {
      const campo = SubidaTFM.campoDe(carpeta || SubidaTFM.tipoDeNombre(a.name));
      const tipo = (SubidaTFM.TIPOS.find((t) => t.campo === campo) || { nombre: 'Pasaporte del acompañante' }).nombre;
      toast(`Subiendo ${a.name} a «${tipo}»…`);
      try { await SubidaTFM.sube(window.TFM_CONFIG, link().token, campo, a); bien++; } catch (e) { toast(`${a.name}: ${e.message}`, 'error'); }
    }
    subiendo = false;
    if (bien) { toast(bien === 1 ? 'Archivo subido' : `${bien} archivos subidos`); recarga(); }
  };
  $('#av-arch', el)?.addEventListener('change', (e) => sube([...e.target.files]));
  // La zona es el contenedor de la pestaña: se asigna (no se suma) para no duplicar al repintar ni afectar otras pestañas.
  const activa = () => links.length && el.isConnected;
  zona.ondragover = (e) => { if (activa()) e.preventDefault(); };
  zona.ondrop = (e) => {
    if (!activa()) return;
    e.preventDefault();
    const sobre = e.target.closest && e.target.closest('[data-tipo]');
    sube([...e.dataTransfer.files], (sobre && sobre !== visor && sobre.dataset.tipo) || visor.dataset.tipo || '');
  };
  $('#av-copia', el)?.addEventListener('click', () => copiarTexto(new URL('subir.html?t=' + encodeURIComponent(link().token), location.href.split('#')[0]).href, 'Link copiado'));
  $('#av-zip', el)?.addEventListener('click', async (e) => {
    const b = e.currentTarget, usados = new Set(), lista = [], fallan = [];
    b.disabled = true;
    for (const [i, d] of docs.entries()) {
      b.textContent = `Preparando ${i + 1} de ${docs.length}…`;
      try {
        const r = await Datos.operacion('opArchivoBaja', d.id);
        const limpio = `${d.tipo} - ${r.nombre}`.replace(/[\\/:*?"<>|]+/g, '_');
        let n = limpio;
        for (let k = 2; usados.has(n.toLowerCase()); k++) n = limpio.replace(/(\.[^.]*)?$/, (ext) => ` (${k})${ext}`);
        usados.add(n.toLowerCase());
        lista.push({ nombre: n, bytes: Uint8Array.from(atob(r.b64), (x) => x.charCodeAt(0)) });
      } catch (err) { fallan.push(d.n); }
    }
    if (lista.length) {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(ZipTFM.arma(lista)); a.download = `${nombre}.zip`; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    }
    if (fallan.length) toast(`No se pudieron incluir: ${fallan.join(', ')}`, 'error');
    b.disabled = false; b.textContent = 'Descargar todo (ZIP)';
  });
}

/** Tipo de archivo (tabla tipos_documento) que cubre un documento pedido por el formulario; '' si no hay equivalente. */
function tipoDeDoc(doc) {
  const t = [[/^pasaporte( vigente del menor)?$/i, 'Pasaporte'], [/^visa anterior/i, 'Visa anterior'], [/^visa de (usa|estados unidos)/i, 'Visa USA'], [/^foto/i, 'Foto'], [/^ine/i, 'INE'],
    [/^estados? de cuenta/i, 'Estado de cuenta'], [/^comprobantes de ingresos/i, 'Comprobantes de ingresos'], [/^boletos de avi/i, 'Vuelos'], [/^reservas? de hotel/i, 'Hotel'], [/^acta de nacimiento/i, 'Acta de nacimiento'], [/^carta de invitaci/i, 'Carta de invitación'], [/^carta de admisi/i, 'Carta'], [/^acta de matrimonio/i, 'Acta de matrimonio'], [/^licencia de conducir/i, 'Licencia de conducir'], [/^identificaci[oó]n oficial$/i, 'INE']].find(([re]) => re.test(doc));
  return t ? t[1] : '';
}

/** Menú «Archivos»: todas las personas en carpetas por país; al abrir una se ven sus archivos sin salir de Archivos. */
const uiAr = { pais: '', q: '' };
const CARPETA_AR = '<svg viewBox="0 0 24 24" aria-hidden="true" class="av-fold"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>';
/** Carpetas de «Archivos»: una por cada trámite que se hace. El orden de las reglas importa (eTA antes que Canadá, Global Entry antes que EE. UU.). */
const AR_TRAMITES = [['Global Entry', /global.?entry/], ['SENTRI', /sentri/], ['APEC', /apec/], ['SAM', /\bsam\b|salida de menores/], ['Extravío', /extravi|robo/],
  ['ETA Canadá', /\beta\b.*canada/], ['Canadá', /canada/], ['Reino Unido', /reino unido|\buk\b/], ['ESTA', /\besta\b/], ['China', /china/], ['Tailandia', /tailandia/], ['Vietnam', /vietnam/],
  ['India', /\bindia\b/], ['Indonesia', /indonesia/], ['Israel', /israel/], ['Sudáfrica', /sudafrica/], ['Turquía', /turquia/], ['Rusia', /rusia/], ['Camboya', /camboya/], ['Egipto', /egipto/],
  ['Rep. Dominicana', /dominicana|eticket/], ['Pasaporte', /pasaporte/], ['EE. UU.', /ee\.? ?uu|estados unidos|\busa\b|american/]];
const arTramite = (t) => { const n = normal(t); const r = AR_TRAMITES.find((x) => x[1].test(n)); return r ? r[0] : 'Otros'; };
/** Carpetas del negocio (formularios, logos, notas, hojas): se navegan y cada archivo se abre o se descarga. */
async function vistaNegocio(ruta) {
  let cab = `<div class="pagina-cab"><div><h1>Carpetas del negocio</h1><p>Lo que no es de un cliente.</p></div></div>`;
  main().innerHTML = `${cab}<section class="tarjeta"><div class="vacio">Leyendo…</div></section>`;
  const aqui = location.hash;
  let lista, resp;
  try { resp = await Datos.operacion('opNegocio'); lista = resp.archivos || []; }
  catch (e) { if (location.hash === aqui) main().innerHTML = `${cab}<section class="tarjeta"><div class="vacio">${h(e.message)}</div></section>`; return; }
  if (location.hash !== aqui) return;
  // Una carpeta creada en la raíz de Archivos se ve como parte de Archivos, no del negocio.
  const propias = new Set(resp.propias || []), arriba = ruta ? ruta.split('/')[0] : '', propia = propias.has(arriba);
  if (propia) { cab = `<div class="pagina-cab"><div><h1>${h(ruta.split('/').pop())}</h1><p><a href="#archivos">← Todas las carpetas</a></p></div></div>`; titulo(['Archivos', '#archivos'], [arriba]); }
  const enlace = (r) => `#archivos/neg${r ? ':' + encodeURIComponent(r) : ''}`;
  const partes = ruta ? ruta.split('/') : [];
  const migas = `<p class="chico"><a href="#archivos">Archivos</a>${propia ? '' : ` / <a href="${enlace('')}">Negocio</a>`}${partes.map((x, i) => ` / <a href="${enlace(partes.slice(0, i + 1).join('/'))}">${h(x)}</a>`).join('')}</p>`;
  const peso = (t) => !t ? '' : t >= 1048576 ? (t / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(t / 1024)) + ' KB';
  const fila = (a, conCarpeta) => {
    const mas = resp.admin ? `<button type="button" class="boton chico fantasma ng-mas" title="Más acciones" aria-label="Más acciones">⋯</button>` : '';
    const u = urlSegura(a.url), baja = u + (u.includes('?') ? '&' : '?') + 'download=' + encodeURIComponent(a.n);
    const veEnLinea = /\.(pdf|png|jpe?g|gif|webp|mp4|webm|txt|md)$/i.test(a.n);
    const sub = [conCarpeta ? a.c : '', peso(a.t), a.url ? '' : 'todavía copiándose'].filter(Boolean).join(' · ');
    const mini = `<span class="av-mini" data-de="neg" data-id="${a.id}" data-n="${h(a.n)}" data-tam="${a.t || 0}" data-mini="${h(urlSegura(a.mini))}" data-url="${h(u)}">${ic('lista')}</span>`;
    return `<div class="av-archivo" data-id="${a.id}">${mini}<span class="av-nom">${a.url ? `<a href="${h(veEnLinea ? u : baja)}" target="_blank" rel="noopener">${h(a.n)}</a>` : h(a.n)}<small>${h(sub)}</small></span>${a.url ? `<a class="boton chico fantasma" href="${h(baja)}" rel="noopener">Descargar</a>` : ''}${mas}</div>`;
  };
  if (!resp.admin && !lista.length) { main().innerHTML = `${cab}<section class="tarjeta"><div class="vacio">Solo Roxana e Iván pueden ver estas carpetas.</div></section>`; return; }
  const interruptor = !resp.admin || propia ? '' : `<section class="tarjeta" style="padding:.7rem 1rem;margin-bottom:.7rem"><label style="display:flex;gap:.6rem;align-items:center;cursor:pointer"><input type="checkbox" id="ng-equipo" ${resp.equipo ? 'checked' : ''}><span><b>El resto del equipo puede verlas</b><br><small class="tenue">Apagado: solo Roxana e Iván. Encendido: todos los roles ven todo, también las hojas de pagos.</small></span></label></section>`;
  // ---- Cambios (solo Roxana e Iván) ----
  const otraVez = () => vistaNegocio(ruta);
  const haz = async (accion, datos, aviso, despues = otraVez) => {
    try { await Datos.operacion('opNegocioAccion', accion, datos); toast(aviso); despues(); } catch (e) { errorOp(e); }
  };
  const carpetas = () => { const t = new Set(); lista.forEach((a) => a.c.split('/').forEach((_, i, p) => t.add(p.slice(0, i + 1).join('/')))); t.delete(''); return [...t].sort((a, b) => a.localeCompare(b, 'es', { numeric: true })); };
  const destino = async (titulo, excluye) => {
    const v = await pedirValor({ titulo, etiqueta: 'Carpeta de destino', boton: 'Mover', opciones: [{ v: '/', t: 'Negocio (arriba de todo)' }, ...carpetas().filter((c) => !excluye || (c !== excluye && !c.startsWith(excluye + '/'))).map((c) => ({ v: c, t: c.replace(/\//g, ' › ') }))] });
    return v == null || v === false || v === '' ? null : (v === '/' ? '' : v);
  };
  const deArchivo = (a) => [
    ...porta.opciones({ tipo: 'neg', id: a.id, n: a.n }),
    ['Cambiar nombre…', async () => { const n = await pedirValor({ titulo: 'Cambiar nombre', etiqueta: 'Nombre', valor: a.n }); if (n && n !== a.n) haz('renombrar', { id: a.id, nombre: n }, 'Nombre cambiado'); }],
    ['Mover a…', async () => { const c = await destino(`Mover «${a.n}»`); if (c !== null && c !== a.c) haz('mover', { id: a.id, carpeta: c }, 'Movido'); }],
    ['Eliminar', async () => { if (await confirmar({ titulo: `¿Eliminar «${a.n}»?`, texto: 'Va a la papelera de las carpetas del negocio; desde ahí se puede restaurar.', boton: 'Eliminar', peligro: true })) haz('borrar', { id: a.id }, 'En la papelera'); }]];
  const deCarpeta = (r) => {
    const n = r.split('/').pop(), padre = r.split('/').slice(0, -1).join('/'), junta = (c, x) => (c ? c + '/' : '') + x;
    const sigue = (nueva) => () => (ruta === r || ruta.startsWith(r + '/') ? (location.hash = enlace(nueva + ruta.slice(r.length))) : otraVez());
    return [
      ...porta.opciones({ tipo: 'carpeta', ruta: r, n }), ...porta.pegar({ carpeta: r }, otraVez),
      ['Cambiar nombre…', async () => { const v = await pedirValor({ titulo: 'Cambiar nombre de la carpeta', etiqueta: 'Nombre', valor: n }); if (v && v !== n) haz('carpetaMover', { de: r, a: junta(padre, v.replace(/\//g, ' ')) }, 'Nombre cambiado', sigue(junta(padre, v.replace(/\//g, ' ')))); }],
      ['Mover a…', async () => { const c = await destino(`Mover la carpeta «${n}»`, r); if (c !== null && c !== padre) haz('carpetaMover', { de: r, a: junta(c, n) }, 'Carpeta movida', sigue(junta(c, n))); }],
      ['Eliminar', async () => { const k = lista.filter((a) => a.n && (a.c === r || a.c.startsWith(r + '/'))).length;
        if (await confirmar({ titulo: `¿Eliminar la carpeta «${n}»?`, texto: `${k} archivo${k === 1 ? '' : 's'} van a la papelera; desde ahí se pueden restaurar.`, boton: 'Eliminar', peligro: true })) haz('carpetaBorrar', { ruta: r }, 'En la papelera', () => (ruta === r || ruta.startsWith(r + '/') ? (location.hash = !padre && propias.has(r) ? '#archivos' : enlace(padre)) : otraVez())); }]];
  };
  const nueva = async () => { const v = await pedirValor({ titulo: 'Nueva carpeta', etiqueta: 'Nombre', boton: 'Crear' }); if (v) haz('carpetaNueva', { ruta: (ruta ? ruta + '/' : '') + v.replace(/\//g, ' ') }, 'Carpeta creada'); };
  let subiendo = false;
  const sube = async (archivos, enCarpeta = ruta) => {
    if (!archivos.length) return;
    if (subiendo) { toast('Espera a que termine la subida anterior.', 'error'); return; }
    subiendo = true;
    let bien = 0;
    for (const a of archivos) {
      toast(`Subiendo ${a.name}…`);
      try {
        const p = await Datos.operacion('opNegocioAccion', 'subirUrl', { nombre: a.name });
        const x = await fetch(p.url, { method: 'PUT', headers: { 'Content-Type': a.type || 'application/octet-stream' }, body: a });
        if (!x.ok) throw new Error(x.status === 413 ? 'pesa demasiado (máximo 100 MB)' : 'no se pudo subir');
        await Datos.operacion('opNegocioAccion', 'subido', { ruta: p.ruta, nombre: a.name, carpeta: enCarpeta });
        bien++;
      } catch (e) { toast(`${a.name}: ${e.message}`, 'error'); }
    }
    subiendo = false;
    if (bien) { toast(bien === 1 ? 'Archivo subido' : `${bien} archivos subidos`); otraVez(); }
  };
  const elige = () => { const i = document.createElement('input'); i.type = 'file'; i.multiple = true; i.onchange = () => sube([...i.files]); i.click(); };
  const rutaDe = (tarjeta) => decodeURIComponent((tarjeta.getAttribute('href') || '').replace('#archivos/neg:', ''));
  const menus = () => {
    $$('#ng-lista .av-carpeta').forEach((t) => { t._menu = () => deCarpeta(rutaDe(t)); });
    $$('#ng-lista .av-archivo').forEach((f) => { const a = lista.find((x) => String(x.id) === f.dataset.id); if (a) f._menu = () => deArchivo(a); });
  };
  /* Varios a la vez: archivos (neg:id) y carpetas (dir:ruta) marcados. En la papelera, restaurar (rest:id). */
  const variosNegocio = (llaves) => {
    const zona = $('#ng-lista');
    if (llaves.some((k) => k.startsWith('rest:'))) return [['Restaurar', () => haceVarios(llaves.map((k) => Number(k.slice(5))), 'Restaurando', (id) => Datos.operacion('opNegocioAccion', 'restaurar', { id }), 'Restaurados', otraVez)]];
    const dirs = llaves.filter((k) => k.startsWith('dir:')).map((k) => k.slice(4));
    const marcados = new Set(llaves.filter((k) => k.startsWith('neg:')).map((k) => k.slice(4)));
    const sueltos = lista.filter((a) => a.n && marcados.has(String(a.id)));
    const dentro = lista.filter((a) => a.n && (marcados.has(String(a.id)) || dirs.some((r) => a.c === r || a.c.startsWith(r + '/'))));
    if (!dirs.length && !sueltos.length) return [];
    const k = dirs.length + sueltos.length, n = `${k} elemento${k === 1 ? '' : 's'}`;
    const accion = (nombre, datos) => Datos.operacion('opNegocioAccion', nombre, datos);
    const cada = () => [...dirs.map((r) => ({ dir: r })), ...sueltos.map((a) => ({ a }))];
    const item = () => porta.varios([...dirs.map((r) => ({ tipo: 'carpeta', ruta: r, n: r.split('/').pop() })), ...sueltos.map((a) => ({ tipo: 'neg', id: a.id, n: a.n }))]);
    return [
      dentro.some((a) => a.url) && ['Descargar', () => descargaVarios(dentro.filter((a) => a.url), async (a) => {
        const r = await fetch(urlSegura(a.url)); if (!r.ok) throw new Error('No se pudo descargar');
        return { nombre: a.n, bytes: new Uint8Array(await r.arrayBuffer()) };
      }, 'Archivos del negocio')],
      resp.admin && ['Mover a…', async () => {
        const c = await destino(`Mover ${n}`, dirs.length === 1 ? dirs[0] : undefined);
        if (c === null || dirs.some((r) => c === r || c.startsWith(r + '/'))) { if (c !== null) toast('Una carpeta no se puede mover dentro de sí misma.', 'error'); return; }
        haceVarios(cada(), 'Moviendo', (x) => (x.a ? (x.a.c === c ? null : accion('mover', { id: x.a.id, carpeta: c })) : accion('carpetaMover', { de: x.dir, a: (c ? c + '/' : '') + x.dir.split('/').pop() })), 'Movidos', otraVez);
      }],
      resp.admin && ['Cortar', () => porta.pon('cortar', item())],
      resp.admin && ['Copiar', () => porta.pon('copiar', item())],
      resp.admin && ['Eliminar', async () => {
        if (await confirmar({ titulo: `¿Eliminar ${n}?`, texto: `${dentro.length} archivo${dentro.length === 1 ? '' : 's'} van a la papelera; desde ahí se pueden restaurar.`, boton: 'Eliminar', peligro: true })) haceVarios(cada(), 'Eliminando', (x) => (x.a ? accion('borrar', { id: x.a.id }) : accion('carpetaBorrar', { ruta: x.dir })), 'En la papelera', otraVez);
      }, 'peligro'],
    ];
  };
  const papelera = () => {
    const p = [...(resp.papelera || [])].sort((a, b) => String(b.en).localeCompare(String(a.en)));
    $('#ng-lista').innerHTML = `<p class="chico" style="padding:.6rem 1rem"><b>Papelera</b> · <a href="#" id="ng-volver">volver</a></p>` + (p.map((a) => `<div class="av-archivo">${ic('lista')}<span class="av-nom">${h(a.n)}<small>${h(a.c || 'Negocio')}</small></span><button type="button" class="boton chico fantasma" data-rest="${a.id}">Restaurar</button></div>`).join('') || '<div class="vacio">La papelera está vacía.</div>');
    $('#ng-volver').addEventListener('click', (e) => { e.preventDefault(); otraVez(); });
    $$('#ng-lista [data-rest]').forEach((b) => b.addEventListener('click', () => { b.disabled = true; haz('restaurar', { id: Number(b.dataset.rest) }, 'Restaurado'); }));
  };
  const barra = !resp.admin ? '' : `<div class="acciones" style="flex-wrap:wrap;margin-bottom:.7rem"><button type="button" class="boton primario" id="ng-subir">${ic('subir')} Subir archivos</button><button type="button" class="boton" id="ng-nueva">${ic('mas')} Nueva carpeta</button>${ruta ? '<button type="button" class="boton fantasma" id="ng-ren">Cambiar nombre de esta carpeta</button><button type="button" class="boton fantasma" id="ng-del">Eliminar esta carpeta</button>' : ''}<button type="button" class="boton fantasma" id="ng-pap">${ic('basura')} Papelera (${(resp.papelera || []).length})</button></div>`;
  function editable() {
    const zona = $('#ng-lista');
    $('#ng-subir').addEventListener('click', elige);
    $('#ng-nueva').addEventListener('click', nueva);
    $('#ng-pap').addEventListener('click', papelera);
    const delMenu = (texto) => deCarpeta(ruta).find((o) => o[0] === texto)[1]();
    $('#ng-ren')?.addEventListener('click', () => delMenu('Cambiar nombre…'));
    $('#ng-del')?.addEventListener('click', () => delMenu('Eliminar'));
    zona._menu = () => [...porta.pegar({ carpeta: ruta }, otraVez), ['Subir archivos…', elige], ['Nueva carpeta…', nueva]];
    zona.addEventListener('click', (e) => {
      const b = e.target.closest('.ng-mas'); if (!b) return;
      const c = b.getBoundingClientRect();
      b.closest('.av-archivo').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: c.left, clientY: c.bottom }));
    });
    zona.addEventListener('dragover', (e) => e.preventDefault());
    zona.addEventListener('drop', (e) => { e.preventDefault(); const t = e.target.closest('.av-carpeta'); sube([...e.dataTransfer.files], t ? rutaDe(t) : ruta); });
    menus();
  }
  const porNombre = (x, y) => x.n.localeCompare(y.n, 'es', { numeric: true });
  const carpeta = () => {
    const hijas = new Map();
    lista.forEach((a) => {
      if (ruta && !a.c.startsWith(ruta + '/')) return;
      const sig = a.c.slice(ruta ? ruta.length + 1 : 0).split('/')[0];
      if (!ruta && propias.has(sig)) return;
      if (sig) hijas.set(sig, (hijas.get(sig) || 0) + (a.n ? 1 : 0));
    });
    const tarjetas = [...hijas].sort((a, b) => a[0].localeCompare(b[0], 'es', { numeric: true }))
      .map(([n, k]) => `<a class="av-carpeta av-persona" href="${enlace((ruta ? ruta + '/' : '') + n)}">${CARPETA_AR}<span><b>${h(n)}</b><small>${k} archivo${k === 1 ? '' : 's'}</small></span></a>`).join('');
    const aquiMismo = lista.filter((a) => a.n && a.c === ruta).sort(porNombre);
    return (tarjetas ? `<div class="av-cuadricula">${tarjetas}</div>` : '') + (aquiMismo.length ? `<div class="av-cuad" style="margin-top:.6rem">${aquiMismo.map((a) => fila(a)).join('')}</div>` : '') || '<div class="vacio">Sin archivos.</div>';
  };
  main().innerHTML = `${cab}${interruptor}${migas}${barra}<div class="fi-barra"><div class="campo-busqueda">${ic('buscar')}<input id="ng-q" type="search" placeholder="Buscar en el negocio" autocomplete="off"></div></div><section class="tarjeta" id="ng-lista">${carpeta()}</section>`;
  $('#ng-lista')._varios = variosNegocio;
  if (resp.admin) editable();
  const sw = $('#ng-equipo');
  if (sw) sw.addEventListener('change', async () => {
    sw.disabled = true;
    try { await Datos.operacion('opNegocioEquipo', sw.checked); toast(sw.checked ? 'El equipo ya puede verlas' : 'Solo Roxana e Iván las ven'); }
    catch (e) { sw.checked = !sw.checked; errorOp(e); }
    finally { sw.disabled = false; }
  });
  $('#ng-q').addEventListener('input', (e) => {
    const q = consultaBusca(e.target.value);
    $('#ng-lista').innerHTML = !q.pals.length ? carpeta() : lista.filter((a) => a.n && coincide(a.n + ' ' + a.c, q)).sort(porNombre).map((a) => fila(a, true)).join('') || '<div class="vacio">Nada con ese nombre.</div>';
    if (resp.admin) menus();
  });
}

async function vistaArchivos(token) {
  if (/^neg(:|$)/.test(String(token || ''))) {
    let ruta = String(token).slice(4);
    try { ruta = decodeURIComponent(ruta); } catch { /* ya venía decodificada */ }
    titulo(['Archivos', '#archivos'], ['Carpetas del negocio']);
    await vistaNegocio(ruta);
    return;
  }
  if (token === 'papelera') { await vistaPapeleraArchivos(); return; }
  if (/^[ng]:/.test(String(token || ''))) {
    const nombre = token.slice(2), grupo = token[0] === 'g';
    titulo(['Archivos', '#archivos'], [nombre]);
    main().innerHTML = `<div class="pagina-cab"><div><h1>${h(nombre)}</h1><p><a href="#archivos">← Todas las carpetas</a></p></div><div class="acciones">${grupo ? '' : `<a class="boton" href="${h(hrefPersona(nombre))}">${ic('info')} Ver ficha</a>`}</div></div><div id="ar-persona"></div>`;
    const c = $('#ar-persona'), recarga = () => pintaArchivos(c, nombre, recarga);
    await recarga();
    return;
  }
  titulo(['Archivos']);
  main().innerHTML = '<section class="tarjeta"><div class="vacio">Cargando…</div></section>';
  const [personas, casos] = await Promise.all([Datos.listar('personas'), Datos.listar('casos'), cargaContactos()]);
  const todas = fichasIndice(personas, casos, [...CONTACTOS.values()]).fichas.filter((f) => String(f.p.nombre || '').trim());
  // Cada ficha va en los trámites de sus casos y de la hoja de Trámites; si no tiene ni uno ni otro, en la carpeta del Drive de donde salieron sus archivos.
  let indice = { lista: [], hoja: [], carpetas: [] };
  if (Datos.modo === 'google') { try { indice = await Datos.operacion('opArchivosCopias'); } catch (e) { /* sin esto quedan solo los casos */ } }
  const clave = (n) => normal(String(n || '').replace(/\([^)]*\)/g, ' ')).replace(/[^a-z0-9]+/g, ' ').trim().split(' ').sort().join(' ');
  const porNombre = (lista) => lista.reduce((m, x) => { const k = clave(x.persona), t = arTramite(x.pais); if (k && x.pais) (m[k] = m[k] || new Set()).add(t); return m; }, {});
  const enHoja = porNombre(indice.hoja || []), enDrive = porNombre(indice.lista || []);
  todas.forEach((f) => {
    const k = clave(f.p.nombre), t = new Set(f.cs.map((c) => arTramite(c.tramite)));
    (enHoja[k] || []).forEach((x) => t.add(x));
    f.paises = [...(t.size ? t : enDrive[k] || [])];
  });
  const paises = Object.fromEntries(AR_TRAMITES.map((x) => [x[0], []]));   // todos los trámites, aunque aún no tengan a nadie
  // Una ficha sin trámite y sin ningún archivo no sale como carpeta (estaría vacía); buscando su nombre sí aparece.
  const conArchivos = new Set((indice.lista || []).map((x) => clave(x.persona)));
  todas.forEach((f) => {
    if (!f.paises.length && Datos.modo === 'google' && indice.lista.length && !conArchivos.has(clave(f.p.nombre))) return;
    (f.paises.length ? f.paises : ['Sin trámite']).forEach((p) => { (paises[p] = paises[p] || []).push(f); });
  });
  // Carpetas del Drive cuyo nombre no es el de una persona (grupos y familias): salen en su país.
  const conocidos = new Set(todas.map((f) => normal(f.p.nombre).trim()));
  (indice.lista || []).forEach((x) => {
    if (!x.persona || conocidos.has(normal(x.persona).trim())) return;
    const t = arTramite(x.pais), pais = t !== 'Otros' ? t : x.pais || 'Sin trámite';
    const g = { p: { nombre: x.persona }, paises: [pais], clave: normal(x.persona), texto: normal(x.persona), grupo: x.n };
    (paises[pais] = paises[pais] || []).push(g); todas.push(g);
  });
  main().innerHTML = `<div class="pagina-cab"><div><h1>Archivos</h1><p>${todas.filter((f) => !f.grupo).length} personas, y aparte las carpetas de grupos, por trámite.</p></div></div>
    <div class="fi-barra"><div class="campo-busqueda">${ic('buscar')}<input id="ar-q" type="search" placeholder="Buscar persona" autocomplete="off" value="${h(uiAr.q)}"></div></div>${indice.negocio ? `<p><a class="boton" href="#archivos/neg">${ic('carpeta')} Carpetas del negocio</a></p>` : ''}<div id="ar-lista"></div>`;
  // Carpetas propias: solo las que se crean aquí se pueden renombrar o eliminar; las de trámites salen solas.
  const propias = indice.carpetas || [], otraVez = () => vistaArchivos(token);
  const haz = async (accion, datos, aviso) => { try { await Datos.operacion('opNegocioAccion', accion, datos); toast(aviso); if (location.hash.replace(/\/$/, '') === '#archivos') otraVez(); } catch (e) { errorOp(e); } };
  const sinBarra = (v) => v.replace(/\//g, ' ').trim();
  const nueva = async () => {
    const v = sinBarra((await pedirValor({ titulo: 'Nueva carpeta', etiqueta: 'Nombre', boton: 'Crear' })) || '');
    if (!v) return;
    if (Object.keys(paises).some((p) => normal(p) === normal(v))) { toast('Ya hay una carpeta con ese nombre.', 'error'); return; }
    haz('carpetaNueva', { ruta: v, raiz: true }, 'Carpeta creada');
  };
  const acciones = (c) => [
    ...porta.opciones({ tipo: 'carpeta', ruta: c.n, n: c.n }), ...porta.pegar({ carpeta: c.n }, otraVez),
    ['Cambiar nombre…', async () => { const v = sinBarra((await pedirValor({ titulo: 'Cambiar nombre de la carpeta', etiqueta: 'Nombre', valor: c.n })) || ''); if (v && v !== c.n) haz('carpetaMover', { de: c.n, a: v }, 'Nombre cambiado'); }],
    ['Eliminar', async () => { if (await confirmar({ titulo: `¿Eliminar la carpeta «${c.n}»?`, texto: c.k ? `${c.k} archivo${c.k === 1 ? '' : 's'} van a la papelera (en Carpetas del negocio) y se pueden restaurar.` : 'La carpeta está vacía.', boton: 'Eliminar', peligro: true })) haz('carpetaBorrar', { ruta: c.n }, 'Carpeta eliminada'); }]];
  const propia = (c, i) => `<a class="av-carpeta" data-propia="${i}" href="#archivos/neg:${encodeURIComponent(c.n)}">${CARPETA_AR}<span><b>${h(c.n)}</b><small>${c.k} archivo${c.k === 1 ? '' : 's'}</small></span></a>`;
  if (indice.admin) {
    $('#ar-lista').insertAdjacentHTML('beforebegin', `<p><button type="button" class="boton" id="ar-nueva">${ic('mas')} Nueva carpeta</button></p>`);
    $('#ar-nueva').addEventListener('click', nueva);
    $('#ar-nueva').insertAdjacentHTML('afterend', ` <a class="boton fantasma" href="#archivos/papelera">${ic('basura')} Papelera</a>`);
    $('#ar-lista')._menu = () => [['Nueva carpeta…', nueva]];
  }
  const persona = (f) => `<a class="av-carpeta av-persona" href="#archivos/${f.grupo ? 'g' : 'n'}:${encodeURIComponent(String(f.p.nombre).trim())}">${CARPETA_AR}<span><b>${h(f.p.nombre)}</b><small>${h(f.grupo ? `Grupo · ${f.grupo} archivo${f.grupo === 1 ? '' : 's'}` : f.paises.join(', ') || 'Sin trámite')}</small></span></a>`;
  const rejilla = (lista) => {
    const orden = lista.slice().sort((a, b) => a.clave.localeCompare(b.clave, 'es'));
    return `<div class="av-cuadricula">${orden.slice(0, 300).map(persona).join('')}</div>${orden.length > 300 ? `<p class="tenue chico">Se muestran 300 de ${orden.length}; busca por nombre.</p>` : ''}`;
  };
  if ((indice.nuevos || []).length) {
    const porRevisar = indice.nuevos, total = porRevisar.reduce((t, x) => t + x.n, 0);
    const cuales = (x) => { const m = (x.docs || []).reduce((o, d) => { o[d] = (o[d] || 0) + 1; return o; }, {}); return Object.keys(m).map((d) => (m[d] > 1 ? `${d} (${m[d]} archivos)` : d)).join(', '); };
    $('#ar-lista').insertAdjacentHTML('beforebegin', `<section class="tarjeta ar-revisar"><b>${total} archivo${total === 1 ? '' : 's'} por revisar</b><p class="tenue chico">Llegaron en los últimos 7 días. Cada uno sale de aquí al marcarlo «Revisado», «Con problema» o «Pedir de nuevo», o al borrarlo.</p><div>${porRevisar.slice(0, 30).map((x) => `<a href="#archivos/n:${encodeURIComponent(x.persona)}"><b>${h(x.persona)}</b><small>${h(cuales(x) || `${x.n} archivo${x.n === 1 ? '' : 's'}`)}${x.f ? ` · llegó el ${h(x.f)}` : ''}</small></a>`).join('')}</div>${porRevisar.length > 30 ? `<p class="tenue chico">Y ${porRevisar.length - 30} personas más.</p>` : ''}</section>`);
  }
  const pinta = () => {
    const q = consultaBusca(uiAr.q);
    let html;
    if (q.pals.length) { const hits = todas.filter((f) => coincide(f.texto, q, true)); html = hits.length ? rejilla(hits) : '<section class="tarjeta"><div class="vacio">Nadie coincide.</div></section>'; }
    else if (uiAr.pais && paises[uiAr.pais]) html = `<p><button class="boton chico fantasma" data-pais="">← Trámites</button> <b>${h(uiAr.pais)}</b></p>${rejilla(paises[uiAr.pais])}`;
    else html = `<div class="av-cuadricula">${Object.keys(paises).sort((a, b) => ['Otros', 'Sin trámite'].indexOf(a) - ['Otros', 'Sin trámite'].indexOf(b) || a.localeCompare(b, 'es')).map((p) => `<button class="av-carpeta" data-pais="${h(p)}">${CARPETA_AR}<span><b>${h(p)}</b><small>${paises[p].length} carpeta${paises[p].length === 1 ? '' : 's'}</small></span></button>`).join('')}${propias.map(propia).join('')}</div>`;
    $('#ar-lista').innerHTML = html;
    if (indice.admin) $$('#ar-lista a.av-persona').forEach((t) => { t._menu = () => porta.pegar({ persona: t.querySelector('b').textContent }, otraVez); });
    if (indice.admin) $$('#ar-lista [data-propia]').forEach((t) => { t._menu = () => acciones(propias[Number(t.dataset.propia)]); });
  };
  $('#ar-q').addEventListener('input', (e) => { uiAr.q = e.target.value; pinta(); });
  $('#ar-lista').addEventListener('click', (e) => { const b = e.target.closest('[data-pais]'); if (b) { uiAr.pais = b.dataset.pais; pinta(); } });
  pinta();
}
MENU.splice(MENU.findIndex((m) => m[0] === 'fichas') + 1, 0, ['archivos', 'Archivos', 'carpeta']);

/** Archivos de ejemplo para el modo local (sin servidor). Nada de esto es real. */
function DEMO_DOCS_VISOR(nombre) {
  const d = (id, n, tipo, alcance, pais, tramite, estado, f) => ({ id, n, tipo, alcance, pais, tramite, estado, motivo: estado === 'Rechazado' ? 'Se ve borroso' : '', f, mime: 'application/pdf', tam: 350000, url: 'https://example.com/', enCamino: false });
  return [d(1, 'pasaporte.pdf', 'Pasaporte', 'persona', 'Tailandia', '12', 'Aprobado', '03/12/2026'), d(2, 'ine-frente.jpg', 'INE', 'persona', 'Tailandia', '12', 'Pendiente', '03/12/2026'),
    d(3, 'foto.jpg', 'Foto', 'tramite', 'Tailandia', '12', 'Rechazado', '04/12/2026'), d(4, 'estado-cuenta-nov.pdf', 'Estado de cuenta', 'tramite', 'Tailandia', '12', 'Aprobado', '04/12/2026'),
    d(5, 'vuelos.pdf', 'Vuelos', 'tramite', 'Tailandia', '12', 'Pendiente', '05/12/2026'), d(6, 'hotel.pdf', 'Hotel', 'tramite', 'Canadá', '31', 'Pendiente', '20/12/2026'), d(7, 'foto.jpg', 'Foto', 'tramite', 'Canadá', '31', 'Aprobado', '20/12/2026')];
}

Object.assign(rutas, { links: vistaLinks, tramites: vistaTramites, seguimiento: vistaSeguimiento, administracion: vistaAdministracion, china: vistaChina, fichas: vistaFichas, ficha: vistaFicha, archivos: vistaArchivos });

// ---------- Correos a clientes (solo Roxana e Iván; salen de su dirección de Proton) ----------
/** El correo con diseño (franja azul con el asunto, citas numeradas, datos y listas) y la firma. La misma función está en la página (vista previa) y en el servidor. */
function correoHtml_(texto, firma, asunto) {
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const liga = (s) => esc(s).replace(/https?:\/\/[^\s<]+[^\s<.,;:)]/g, (u) => '<a href="' + u + '" style="color:#2F5D8A;word-break:break-all">' + u + '</a>');
  const mayus = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  let t = String(texto || '').replace(/\r/g, '');
  if (firma) t = t.replace(/\n*(^|\n)--[ \t]*\n\s*Trámite Fácil México\s*$/, ''); // con firma de verdad, sobra la firma corta del texto
  const CITA = /^(primera|segunda|tercera) cita\s*:\s*(.+)$/i, DATO = /^(Fecha|Hora|Lugar|Sede)\s*:\s*(.+)$/i, ITEM = /^\s*(?:(\d{1,2})\s*(?:\.-|\)|\.(?!\d))|[•·*-](?=\s))\s*(.+)$/;
  const tabla = (filas, estilo) => '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="' + (estilo || '') + '">' + filas + '</table>';
  const datos = (l) => '<div style="border-left:3px solid #7EC64E;padding:2px 0 2px 12px;margin:0 0 12px">' + tabla(l.map((x) => { const m = x.match(DATO); return '<tr><td style="width:56px;vertical-align:top;color:#6b7687;font-size:13px;padding:3px 0">' + esc(mayus(m[1].toLowerCase())) + '</td><td style="vertical-align:top;font-weight:bold;color:#1F3555;padding:3px 0">' + liga(m[2]) + '</td></tr>'; }).join('')) + '</div>';
  const lista = (l, palomas) => tabla(l.map((x, i) => { const m = x.match(ITEM); return '<tr><td style="width:22px;vertical-align:top;color:#5d8f37;font-weight:bold;padding:3px 0">' + (palomas ? '&#10003;' : m[1] ? m[1] + '.' : '&#8226;') + '</td><td style="vertical-align:top;padding:3px 0">' + liga(m[2]) + '</td></tr>'; }).join(''), 'margin:0 0 14px');
  // Cada párrafo se parte en trozos del mismo tipo: cita, datos, lista o texto.
  const bloques = [];
  t.trim().split(/\n{2,}/).forEach((p) => {
    let ult = null;
    p.split('\n').forEach((linea) => {
      const tipo = CITA.test(linea) ? 'cita' : DATO.test(linea) ? 'datos' : ITEM.test(linea) ? 'lista' : 'texto';
      if (ult && ult.tipo === tipo && tipo !== 'cita') ult.l.push(linea); else bloques.push((ult = { tipo, l: [linea] }));
    });
    if (ult) ult.fin = true;
  });
  let html = '', enCita = 0, palomas = false;
  const cierraCita = () => { if (enCita) { html += '</td></tr></table>'; enCita = 0; return true; } return false; };
  bloques.forEach((b, i) => {
    const sig = bloques[i + 1];
    const encabeza = b.tipo === 'texto' && b.l.length === 1 && /:\s*$/.test(b.l[0]) && sig && sig.tipo === 'lista';
    if (b.tipo === 'cita') {
      cierraCita(); const m = b.l[0].match(CITA); enCita = { primera: 1, segunda: 2, tercera: 3 }[m[1].toLowerCase()];
      html += '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:4px 0 8px"><tr><td style="width:42px;vertical-align:top"><div style="width:30px;height:30px;line-height:30px;border-radius:15px;background:#1F3555;color:#ffffff;text-align:center;font-weight:bold">' + enCita + '</div></td><td style="vertical-align:top;padding-bottom:4px"><div style="font-family:Georgia,\'Times New Roman\',serif;font-size:19px;color:#1F3555;margin:2px 0 8px">' + esc(mayus(m[2].trim())) + '</div>';
      return;
    }
    // La sección de la cita solo sigue con sus datos y su lista de documentos.
    const sigue = b.tipo === 'datos' || (encabeza && /^lleva/i.test(b.l[0])) || (b.tipo === 'lista' && palomas);
    if (!sigue && cierraCita()) html += '<div style="border-top:1px solid #dde3ec;font-size:0;line-height:0;margin:0 0 14px">&nbsp;</div>';
    if (b.tipo === 'datos') { html += datos(b.l); palomas = false; }
    else if (b.tipo === 'lista') html += lista(b.l, palomas);
    else if (encabeza) { palomas = /^(lleva|si es menor|necesitas|presenta)/i.test(b.l[0]); html += '<div style="font-weight:bold;margin:0 0 4px">' + liga(b.l[0].replace(/:\s*$/, '')) + '</div>'; }
    else { palomas = false; html += '<p style="margin:0 0 14px' + (i === 0 && /^hola\b/i.test(b.l[0]) ? ';font-size:17px' : '') + '">' + b.l.map(liga).join('<br>') + '</p>'; }
  });
  cierraCita();
  const tit = String(asunto || '').trim(), partes = tit.match(/^(.+?) para el trámite de (.+?)\.?$/i);
  const serif = "font-family:Georgia,'Times New Roman',serif";
  const cabeza = tit
    ? '<tr><td style="background:#1F3555;padding:24px 28px;color:#ffffff"><div style="' + serif + ';font-size:23px;line-height:1.3">' + esc(partes ? partes[1] : tit) + '</div>' + (partes ? '<div style="color:#b9d99f;font-size:14px;margin-top:4px">' + esc(mayus(partes[2])) + (/\.$/.test(tit) ? '.' : '') + '</div>' : '') + '</td></tr>'
    : '<tr><td style="height:6px;background:#1F3555;font-size:0;line-height:0">&nbsp;</td></tr>';
  return '<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;padding:0;background:#eef2f7">'
    + '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef2f7"><tr><td align="center" style="padding:20px 10px">'
    + '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:14px;overflow:hidden;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.55;color:#1f2a3a">'
    + cabeza + '<tr><td style="height:4px;background:#7EC64E;font-size:0;line-height:0">&nbsp;</td></tr>'
    + '<tr><td style="padding:20px 26px 6px">' + html + '</td></tr>'
    + (firma ? '<tr><td style="padding:4px 26px 22px"><div style="border-top:1px solid #dde3ec;padding-top:16px">' + firma + '</div></td></tr>' : '')
    + '</table></td></tr></table></body></html>';
}
// Recordatorios de cita por correo: 3 días antes y 1 día antes. La app avisa; alguien lo revisa y toca Enviar.
// Los textos se editan en Administración → Correos (mismo nombre).
const PIE_CITA_ = '\n\nRecibe un cordial saludo.\n\n--\nTrámite Fácil México';
const DATOS_CITA_ = 'Fecha: {fecha}\nHora: {hora}\nLugar: {sede}';
const PLANTILLAS_CITA_ = [
  { nombre: 'Recordatorio de biométricos', asunto: 'Recordatorio de tu cita para el trámite de visa EE. UU.', texto: 'Hola {nombre},\n\nTe recordamos tu cita de biométricos.\n\n' + DATOS_CITA_ + '\n\nLleva impreso:\n1.- Formato DS-160\n2.- Cita impresa\n3.- Pasaporte\n4.- Visa anterior (si tienes)\n\nSi es menor de edad, además:\n1.- Acta de nacimiento del menor\n2.- Visa del padre o tutor' + PIE_CITA_ },
  { nombre: 'Recordatorio de entrevista', asunto: 'Recordatorio de tu cita para el trámite de visa EE. UU.', texto: 'Hola {nombre},\n\nTe recordamos tu entrevista consular.\n\n' + DATOS_CITA_ + '\n\nLleva impreso:\n1.- Formato DS-160\n2.- Correo de la cita\n3.- Pasaporte\n4.- Comprobantes de ingresos y estudios\n\nSi es menor de edad, además:\n1.- Acta de nacimiento del menor\n2.- Visa del padre o tutor' + PIE_CITA_ },
  { nombre: 'Recordatorio de cita', asunto: 'Recordatorio de tu cita', texto: 'Hola {nombre},\n\nTe recordamos tu cita.\n\n' + DATOS_CITA_ + '\n\nLleva tu pasaporte y tu cita impresa.' + PIE_CITA_ },
  { nombre: 'Recordatorio de citas', asunto: 'Recordatorio de tus citas para el trámite de visa EE. UU.', texto: 'Hola {nombre},\n\nTe recordamos tus citas.\n\nPrimera cita: biométricos\nFecha: {fecha1}\nHora: {hora1}\nLugar: {sede1}\n\nLleva impreso:\n1.- Formato DS-160\n2.- Cita impresa\n3.- Pasaporte\n4.- Visa anterior (si tienes)\n\nSegunda cita: entrevista consular\nFecha: {fecha2}\nHora: {hora2}\nLugar: {sede2}\n\nLleva impreso:\n1.- Formato DS-160\n2.- Correo de la cita\n3.- Pasaporte\n4.- Comprobantes de ingresos y estudios\n\nSi es menor de edad, además, en ambas citas:\n1.- Acta de nacimiento del menor\n2.- Visa del padre o tutor' + PIE_CITA_ },
];
const fechaLarga_ = (iso) => new Date(iso + 'T12:00:00').toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
/** Visa de EE. UU. con las dos citas por delante: UN solo correo que sale 3 días y 1 día antes de cada una.
 *  Devuelve null si no hay nada que mostrar. Con una cita ya pasada se usa el recordatorio de una sola. */
function recordatorioDoble_(c, todas) {
  const f = c.datos || {}, ya = f.recordCorreo || {}, cola = f.recordProg || {};
  const citas = [['bio', f.biometricos, f.horaBio || '', f.sedeBio || '', 'biométricos'], ['cita', f.cita, f.horaCita || '', f.sedeCita || '', 'entrevista']]
    .map(([tipo, fecha, hora, sede, nombre]) => ({ tipo, fecha, hora, sede, nombre, dias: difDias(fecha) }));
  const firma = citas.map((q) => [q.fecha, q.hora, q.sede].join('|')).join('/');
  const vale = (q, n) => { const p = cola[q.tipo + '|' + q.fecha + '|' + n]; return p && p.ambas === firma ? p : null; };
  const toca = citas.filter((q) => q.dias <= 3 && !ya[q.tipo + '|' + q.fecha + '|' + (q.dias <= 1 ? 1 : 3)] && !vale(q, q.dias <= 1 ? 1 : 3));
  const faltan = citas.filter((q) => q.dias > 3 && !vale(q, 3) && !vale(q, 1));
  const progs = citas.flatMap((q) => [vale(q, 3), vale(q, 1)]).filter(Boolean).sort((a, b) => a.dia.localeCompare(b.dia));
  const viejos = Object.entries(cola).some(([m, p]) => /^(bio|cita)\|/.test(m) && p.ambas !== firma); // aprobado antes de que fuera un solo correo, o la cita cambió
  if (todas ? !(toca.length || faltan.length || progs.length) : !toca.length) return null;
  const q = toca[0] || faltan[0] || citas.slice().sort((a, b) => a.dias - b.dias)[0];
  const llena = (t) => citas.reduce((s, x, i) => s.replace(new RegExp('^(Hora|Lugar): \\{(hora|sede)' + (i + 1) + '\\}\\n?', 'gm'), (m, et, k) => ((k === 'hora' ? x.hora : x.sede) ? m : ''))
    .split('{fecha' + (i + 1) + '}').join(fechaLarga_(x.fecha)).split('{hora' + (i + 1) + '}').join(x.hora).split('{sede' + (i + 1) + '}').join(direccionSede_(c, x.tipo, x.sede)), String(t || ''));
  const pendiente = !!(toca.length || faltan.length);
  return { marca: 'ambas|' + citas[0].fecha + '|' + citas[1].fecha, tipo: 'ambas', plantilla: 'Recordatorio de citas', nombre: 'Citas', dias: toca.length ? toca[0].dias : faltan.length ? faltan[0].dias : q.dias, fecha: q.fecha, hora: q.hora, llena,
    cual: q.nombre, ambas: true, ahora: !!toca.length, citas, marcas: toca.map((x) => x.tipo + '|' + x.fecha + '|' + (x.dias <= 1 ? 1 : 3)),
    prog: !pendiente && progs.length ? { dia: progs[0].dia, dias: [...new Set(progs.map((p) => p.dia))] } : null, cambio: pendiente && viejos };
}
/** Los recordatorios que tocan hoy en un caso abierto: la cita es de hoy a 3 días y ese aviso aún no se manda.
 *  Con `todas` salen también las citas que faltan más (para aprobarlas desde antes) y las ya programadas (`prog`). */
const TRAMITE_EEUU_ = /^(visa-usa|global-entry|sentri)/;
function recordatoriosCita(c, todas) {
  // Solo los trámites de Estados Unidos tienen correo de cita (pedido de Iván, 29-dic-2026).
  if (!c || c.estado !== 'Abierto' || !TRAMITE_EEUU_.test(c.tramiteId || '')) return [];
  const d = c.datos || {};
  if (/^visa-usa/.test(c.tramiteId || '') && d.biometricos && d.cita && difDias(d.biometricos) >= 0 && difDias(d.cita) >= 0) return [recordatorioDoble_(c, todas)].filter(Boolean);
  const f = c.datos || {}, usa = /^visa-usa/.test(c.tramiteId || ''), ya = f.recordCorreo || {}, cola = f.recordProg || {};
  const citas = [['bio', f.biometricos, f.horaBio, f.sedeBio, usa ? 'Recordatorio de biométricos' : 'Recordatorio de cita', 'Biométricos']];
  citas.push(['cita', f.cita, f.horaCita, f.sedeCita, usa ? 'Recordatorio de entrevista' : 'Recordatorio de cita', usa ? 'Entrevista' : 'Cita']);
  return citas.map(([tipo, fecha, hora, sede, plantilla, nombre]) => {
    if (!fecha) return null;
    const dias = difDias(fecha); if (!(dias >= 0 && (todas || dias <= 3))) return null;
    const marca = tipo + '|' + fecha + '|' + (dias > 3 ? 0 : dias <= 1 ? 1 : 3); if (ya[marca]) return null;
    const aprobado = dias > 3 ? cola[tipo + '|' + fecha + '|3'] || cola[tipo + '|' + fecha + '|1'] : cola[marca];
    const cambio = !!aprobado && (aprobado.hora !== (hora || '') || aprobado.sede !== (sede || ''));
    const prog = aprobado && !cambio ? aprobado : null; if (prog && !todas) return null;
    const larga = fechaLarga_(fecha);
    const llena = (t) => String(t || '').replace(/^(Hora|Lugar): \{(hora|sede)\}\n?/gm, (m, et, k) => ((k === 'hora' ? hora : sede) ? m : '')).replace(/\{fecha\}/g, larga).replace(/\{hora\}/g, hora || '').replace(/\{sede\}/g, direccionSede_(c, tipo, sede));
    return { marca, tipo, plantilla, nombre, dias, fecha, hora: hora || '', llena, prog, cambio };
  }).filter(Boolean);
}
const cuandoCita_ = (r) => (r.cual ? r.cual + ' ' : '') + (r.dias === 0 ? 'hoy' : r.dias === 1 ? 'mañana' : 'en ' + r.dias + ' días') + (r.hora ? ' a las ' + r.hora : '');
/** Tarjeta del caso: aprobar (antes de tiempo), revisar y enviar (ya toca) o ver la cola (ya aprobado). */
const diaCorto_ = (iso) => new Date(iso + 'T12:00:00').toLocaleDateString('es-MX', { day: 'numeric', month: 'short' });
function tarjetaRecordatorios(c) {
  const l = recordatoriosCita(c, true);
  const fila = (r) => {
    const [titulo, nota] = r.prog ? ['Correo programado', 'sale solo el ' + (r.prog.dias || [r.prog.dia]).map(diaCorto_).join(', ')] : r.cambio ? [r.ambas ? 'Las dos citas van en un solo correo' : 'La cita cambió', 'apruébalo otra vez'] : r.ahora ? ['Recordatorio pendiente', ''] : r.dias > 3 ? ['Recordatorio por aprobar', ''] : ['Recordatorio pendiente', ''];
    const boton = r.prog ? '<a class="boton chico" href="#administracion/correos">Ver la cola</a>'
      : `<button type="button" class="boton chico primario" data-recordar="${h(c.id)}" data-marca="${h(r.marca)}">${r.dias > 3 && !r.ahora ? 'Ver y aprobar' : 'Revisar y enviar'}</button>`;
    return `<div style="display:flex;gap:.6rem;align-items:center;justify-content:space-between;flex-wrap:wrap"><span>${ic('correo')} <b>${titulo}:</b> ${h(r.nombre.toLowerCase())} ${h(cuandoCita_(r))}${nota ? ' <span class="tenue chico">(' + h(nota) + ')</span>' : ''}</span>${boton}</div>`;
  };
  return l.length ? `<section class="tarjeta" style="padding:.7rem 1rem;margin-bottom:.7rem">${l.map(fila).join('')}</section>` : '';
}
// Al enviar se vuelve a leer el caso: con datos sin guardar se perderían.
function casoSinGuardar_() { const si = !!document.querySelector('#guardar-datos:not([disabled])'); if (si) toast('Primero guarda los datos del caso', 'error'); return si; }
document.addEventListener('click', async (e) => {
  const b = e.target.closest && e.target.closest('[data-recordar]'); if (!b || casoSinGuardar_()) return;
  const c = (await Datos.listar('casos')).find((x) => x.id === b.dataset.recordar);
  const r = recordatoriosCita(c, true).find((x) => x.marca === b.dataset.marca);
  if (r) abrirCorreo(c.cliente, c.id, r);
});

/** Ventana para escribir un correo a una persona, con plantillas. {nombre} en una plantilla se cambia por su primer nombre. */
async function abrirCorreo(nombreCompleto, casoId, previo, cotId) {
  const nombre = String(nombreCompleto || '').replace(/\s*\(persona.*\)$/, '').trim();
  let info;
  try { info = await Datos.operacion('opCorreoDatos', nombre); } catch (e) { errorOp(e); return; }
  await cargaContactos();
  const primero = PREFERIDOS.get(claveContacto(nombre)) || nombre.split(' ')[0].toLowerCase().replace(/^\p{L}/u, (l) => l.toUpperCase());
  const llena = (t) => { const x = String(t || '').replace(/\{nombre\}/g, primero); return previo && previo.llena ? previo.llena(x) : x; };
  const enCola = previo && previo.cola, programa = !!(previo && previo.dias > 3 && !previo.ahora);
  // Las dos citas: al enviar ahora se pueden dejar programados en el mismo paso los avisos que faltan.
  const despues = !!(previo && previo.ambas && previo.ahora && previo.citas.some((q) => q.dias > 1)); // editar lo ya aprobado, o aprobar antes de tiempo
  await cargaPrecios(); // las marcas de precio se quedan en el cuadro (para no perderlas al guardar la plantilla) y salen ya con número en la vista y en el envío
  let plantillas = info.plantillas || [];
  // Cotizaciones de esta persona, para poder adjuntar el PDF (no aplica a los correos en cola ni programados).
  let cots = [], persona = null, ajustesCot = null;
  if (!enCola && !programa) {
    const llave = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
    const [personas, todas, aj] = await Promise.all([Datos.listar('personas'), Datos.listar('cotizaciones'), Datos.ajustes()]);
    const elegida = cotId ? todas.find((x) => x.id === cotId) : null;
    const ids = elegida ? [elegida.personaId] : personas.filter((p) => llave(p.nombre) === llave(nombre)).map((p) => p.id);
    cots = todas.filter((x) => ids.includes(x.personaId) && (x.renglones || []).length).sort((x, y) => String(y.folio).localeCompare(String(x.folio)));
    persona = (c) => personas.find((p) => p.id === c.personaId);
    ajustesCot = aj;
  }
  let pdfListo = null; // { id, nombre, bytes }
  const opciones = () => '<option value="">Sin plantilla</option>' + plantillas.map((p, i) => `<option value="${i}">${h(p.nombre)}</option>`).join('');
  await abrirDialogo(`
    <form class="dialogo-forma correo-forma" method="dialog">
      <div class="dialogo-cab"><h2>Correo a ${h(nombre)}</h2><p>${info.de ? 'Sale de ' + h(info.de) : 'Falta conectar el correo de Proton: se pueden preparar plantillas, pero todavía no se envía.'}${info.correos.length ? '' : '<br><b>Esta persona no tiene correo registrado: escríbelo en «Para».</b>'}</p></div>
      <div class="dialogo-cuerpo correo-cols">
      <div class="pila" style="gap:.5rem">
        <label class="campo"><span>Para</span><input id="co-para" type="email" required list="co-lista" autocomplete="off" value="${h(info.correos[0] || '')}"><datalist id="co-lista">${info.correos.map((c) => `<option value="${h(c)}">`).join('')}</datalist></label>
        <label class="campo"><span>Plantilla</span><select id="co-pl">${opciones()}</select></label>
        <label class="campo"><span>Asunto</span><input id="co-asunto" required maxlength="200"></label>
        ${cots.length ? `<div class="pila" style="gap:.35rem"><label style="display:flex;gap:.5rem;align-items:center"><input type="checkbox" id="co-adj" style="width:auto"> Adjuntar la cotización en PDF</label>
          <div id="co-adj-caja" hidden style="display:flex;gap:.5rem;flex-wrap:wrap;align-items:center"><select id="co-cot" aria-label="Cotización que se adjunta" style="flex:1;min-width:0">${cots.map((c) => `<option value="${h(c.id)}">${h(c.folio)} · ${h(c.estado)} · ${h(dinero(totales(c).total))}</option>`).join('')}</select><button type="button" class="boton chico" id="co-adj-ver">Ver el PDF</button></div></div>`
          : enCola || programa ? '' : '<p class="tenue chico" id="co-sin-cot" hidden style="margin:0">⚠️ Esta plantilla menciona un archivo adjunto y esta persona no tiene una cotización guardada.</p>'}
        <label class="campo"><span>Mensaje</span><textarea id="co-texto" rows="10" required maxlength="20000">${h(`Hola ${primero},\n\n\n\n--\nTrámite Fácil México`)}</textarea></label>
        ${programa ? `<label style="display:flex;gap:.5rem;align-items:center"><input type="checkbox" id="co-undia" checked style="width:auto"> Mandar también 1 día antes${previo.ambas ? ' de cada cita' : ''}</label><p class="tenue chico" style="margin:0">${previo.ambas ? 'Es un solo correo para las dos citas. Al aprobarlo sale solo 3 días antes (y 1 día antes) de cada una' : 'Al aprobarlo sale solo el ' + h(diaCorto_(sumarDias(previo.fecha, -3)))} a partir de las 9:10 a. m. Mientras, lo puedes editar o quitar con «Ver la cola».</p>` : ''}
        ${despues ? `<label style="display:flex;gap:.5rem;align-items:center"><input type="checkbox" id="co-despues" checked style="width:auto"> Dejar programados los siguientes avisos de las dos citas</label>` : ''}
        <div style="display:flex;gap:.5rem;flex-wrap:wrap"><button type="button" class="boton chico fantasma" id="co-guarda" ${info.edita === false ? 'hidden' : ''}>Guardar como plantilla</button><button type="button" class="boton chico fantasma" id="co-quita" hidden>Quitar plantilla</button></div>
        <div id="co-nueva" hidden><div style="display:flex;gap:.5rem;align-items:end;flex-wrap:wrap"><label class="campo" style="flex:1"><span>Nombre de la plantilla (usa {nombre} en el texto para el nombre del cliente)</span><input id="co-nom" maxlength="80"></label><button type="button" class="boton chico" id="co-nom-ok">Guardar</button></div></div>
      </div>
      <div class="correo-vista"><small class="tenue">Así le llega</small><div class="correo-papel"><div class="correo-meta"><b id="co-v-asunto"></b><span id="co-v-para" class="tenue chico"></span></div><iframe id="co-v" title="Vista previa del correo" sandbox></iframe></div></div>
      </div>
      <div class="dialogo-pie"><button type="button" class="boton fantasma" data-cerrar>Cancelar</button><button class="boton primario" id="co-envia" ${info.de ? '' : 'disabled'}>${ic('enviar')} ${enCola ? 'Guardar cambios' : programa ? 'Aprobar y programar' : 'Enviar'}</button></div>
    </form>`,
  (d, cerrar) => {
    const sel = $('#co-pl', d), asunto = $('#co-asunto', d), texto = $('#co-texto', d);
    if (previo) { // recordatorio de cita: llega ya escrito, para revisarlo
      if (enCola) { $('#co-para', d).value = enCola.para; asunto.value = enCola.asunto; texto.value = enCola.texto; }
      else { const p = plantillas.find((x) => x.nombre === previo.plantilla) || PLANTILLAS_CITA_.find((x) => x.nombre === previo.plantilla); asunto.value = llena(p.asunto); texto.value = llena(p.texto); }
    }
    d.onclick = null; // un toque fuera no debe perder lo escrito
    d.classList.add('correo'); d.addEventListener('close', () => d.classList.remove('correo'), { once: true });
    const vista = () => {
      $('#co-v-asunto', d).textContent = ponPrecios(asunto.value) || '(sin asunto)';
      $('#co-v-para', d).textContent = 'Para: ' + ($('#co-para', d).value || '—');
      $('#co-v', d).srcdoc = correoHtml_(ponPrecios(texto.value), info.firma || '', ponPrecios(asunto.value));
    };
    let reloj; [asunto, texto, $('#co-para', d)].forEach((el) => el.addEventListener('input', () => { clearTimeout(reloj); reloj = setTimeout(vista, 250); }));
    const adj = $('#co-adj', d), cotSel = $('#co-cot', d);
    const marcaAdj = (si) => { if (!adj) return; adj.checked = si; $('#co-adj-caja', d).hidden = !si; $('#co-adj-caja', d).style.display = si ? 'flex' : 'none'; };
    const pdfElegido = async () => {
      const c = cots.find((x) => x.id === cotSel.value);
      if (!pdfListo || pdfListo.id !== c.id) pdfListo = { id: c.id, ...(await pdfCotizacion(c, persona(c), ajustesCot)) };
      return pdfListo;
    };
    adj?.addEventListener('change', () => marcaAdj(adj.checked));
    if (cotId && cotSel) cotSel.value = cotId;
    marcaAdj(!!cotId);
    $('#co-adj-ver', d)?.addEventListener('click', async (e) => {
      const b = e.currentTarget, ventana = window.open('', '_blank'); b.disabled = true;
      try {
        const f = await pdfElegido(), url = URL.createObjectURL(new Blob([f.bytes], { type: 'application/pdf' }));
        if (ventana) ventana.location = url; else { const a = document.createElement('a'); a.href = url; a.download = f.nombre; a.click(); }
        setTimeout(() => URL.revokeObjectURL(url), 60000);
      } catch (err) { ventana?.close(); errorOp(err); } finally { b.disabled = false; }
    });
    sel.addEventListener('change', () => {
      const p = plantillas[sel.value]; $('#co-quita', d).hidden = !p || info.edita === false;
      if (p) { asunto.value = llena(p.asunto); texto.value = llena(p.texto); }
      // Una plantilla que habla del archivo adjunto marca la casilla sola.
      const pide = !!p && /adjunt/i.test(p.texto);
      if (pide) marcaAdj(true);
      const aviso = $('#co-sin-cot', d); if (aviso) aviso.hidden = !pide;
      vista();
    });
    $('#co-quita', d).hidden = true; vista();
    { const s = selectorPrecio(texto); if (s) texto.closest('label').after(s); }
    const guarda = async (nom, a, t, aviso) => {
      try { plantillas = (await Datos.operacion('opCorreoPlantilla', nom, a, t)).plantillas; sel.innerHTML = opciones(); $('#co-quita', d).hidden = true; $('#co-nueva', d).hidden = true; toast(aviso); } catch (e) { errorOp(e); }
    };
    $('#co-guarda', d).addEventListener('click', () => { $('#co-nueva', d).hidden = false; $('#co-nom', d).value = (plantillas[sel.value] || {}).nombre || ''; $('#co-nom', d).focus(); });
    $('#co-nom-ok', d).addEventListener('click', () => {
      const nom = $('#co-nom', d).value.trim(); if (!nom) return;
      // El nombre del cliente se guarda como {nombre} para que sirva con cualquiera.
      const gen = (s) => (primero.length > 2 ? s.split(primero).join('{nombre}') : s);
      guarda(nom, gen(asunto.value), gen(texto.value), 'Plantilla guardada');
    });
    $('#co-quita', d).addEventListener('click', () => { const p = plantillas[sel.value]; if (p) guarda(p.nombre, '', '', 'Plantilla quitada'); });
    $('form', d).addEventListener('submit', async (e) => {
      e.preventDefault();
      const b = $('#co-envia', d); if (b.disabled) return; b.disabled = true;
      const m = { para: $('#co-para', d).value.trim(), asunto: ponPrecios(asunto.value), texto: ponPrecios(texto.value) };
      try {
        if (adj?.checked) {
          const f = await pdfElegido(); let bin = '';
          for (let i = 0; i < f.bytes.length; i += 32768) bin += String.fromCharCode(...f.bytes.subarray(i, i + 32768));
          m.adjunto = { nombre: f.nombre, base64: btoa(bin) };
        }
        const fechas = previo && previo.ambas ? Object.fromEntries(previo.citas.map((q) => [q.tipo, q.fecha])) : null;
        const r = enCola ? await Datos.operacion('opCorreoColaEdita', enCola.id, m)
          : programa ? await Datos.operacion('opCorreoPrograma', { ...m, casoId, tipo: previo.tipo, fechaCita: previo.fecha, fechas, unDia: $('#co-undia', d).checked })
          : await Datos.operacion('opCorreoEnvia', { ...m, casoId: casoId || '', marca: previo ? (previo.ambas ? previo.marcas[0] : previo.marca) : '', marcas: previo && previo.ambas ? previo.marcas : undefined });
        let aviso = r.msg;
        if (despues && $('#co-despues', d).checked) {
          const { adjunto, ...sinAdjunto } = m;
          try { aviso += '. ' + (await Datos.operacion('opCorreoPrograma', { ...sinAdjunto, casoId, tipo: 'ambas', fechas, unDia: true })).msg; }
          catch (e) { aviso += '. No se programaron los siguientes: ' + (e.message || 'error'); }
        }
        toast(aviso); cerrar(true);
        // El envío anota en la bitácora del caso: se vuelve a leer para no guardar encima de una versión vieja.
        if (casoId) { await Datos.refrescar(); render(); } }
      catch (err) { errorOp(err); b.disabled = false; }
    });
  });
}
document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('[data-correo]'); if (b && !(b.dataset.caso && casoSinGuardar_())) abrirCorreo(b.dataset.correo, b.dataset.caso); });

/** Cola de recordatorios aprobados: qué va a salir y cuándo, con editar y quitar. */
/** Casos abiertos con una cita de hoy en adelante a los que no se les ha mandado recordatorio y no lo tienen en cola.
 *  Manda la cola real: lo que está en ella pero ya no va a salir (o falló) sigue contando como faltante. */
function citasSinCorreo_(casos, cola) {
  return casos.flatMap((c) => recordatoriosCita(c, true).map((r) => {
    if (r.ambas) { // cada cita necesita su aviso mandado o en cola con el correo de las dos
      const cubierta = (q) => Object.keys((c.datos || {}).recordCorreo || {}).some((m) => m.startsWith(q.tipo + '|' + q.fecha + '|'))
        || cola.some((x) => x.casoId === c.id && x.tipo === q.tipo && x.fechaCita === q.fecha && x.grupo && (x.estado === 'enviando' || (x.estado === 'pendiente' && !x.aviso)));
      if (r.citas.every(cubierta)) return null;
      return { c, r, nota: r.cambio || cola.some((x) => x.casoId === c.id && x.estado !== 'enviado') ? 'Falta aprobar el correo de las dos citas' : '' };
    }
    if (Object.keys((c.datos || {}).recordCorreo || {}).some((m) => m.startsWith(r.tipo + '|' + r.fecha + '|'))) return null;
    const suyos = cola.filter((x) => x.casoId === c.id && x.tipo === r.tipo && x.estado !== 'enviado');
    if (suyos.some((x) => x.fechaCita === r.fecha && (x.estado === 'enviando' || (x.estado === 'pendiente' && !x.aviso)))) return null;
    return { c, r, nota: suyos.length ? 'Lo que había en cola no va a salir' : '' };
  })).filter(Boolean).sort((a, b) => a.r.fecha.localeCompare(b.r.fecha) || a.r.hora.localeCompare(b.r.hora));
}
async function pintaCitasSinCorreo_(caja, cola) {
  const l = citasSinCorreo_(await Datos.listar('casos'), cola);
  const fila = ({ c, r, nota }) => `<div style="border-top:1px solid var(--linea, #8883);padding:.55rem 0;display:flex;gap:.6rem;justify-content:space-between;align-items:center;flex-wrap:wrap">
    <div style="min-width:0"><a href="#caso/${h(c.id)}"><b>${h(c.cliente)}</b></a> <span class="tenue chico">${h(c.tramite)}</span><br><span class="chico">${h(r.nombre)}: ${h(diaCorto_(r.fecha))}, ${h(cuandoCita_(r))}</span>${nota ? `<br><span class="chico tenue">⚠️ ${h(nota)}</span>` : ''}</div>
    <button type="button" class="boton chico primario" data-recordar="${h(c.id)}" data-marca="${h(r.marca)}">${r.dias > 3 && !r.ahora ? 'Ver y aprobar' : 'Revisar y enviar'}</button></div>`;
  caja.innerHTML = `<b>Citas sin correo en cola${l.length ? ' (' + l.length + ')' : ''}</b>${l.length ? l.map(fila).join('') : '<p class="tenue chico">A todas las citas próximas ya se les programó o mandó su correo.</p>'}`;
}
async function pintaColaCorreos(caja) {
  const faltan = $('#pc-faltan');
  await cargaPrecios();
  let cola;
  try { cola = (await Datos.operacion('opCorreoCola')).cola; } catch (e) { caja.innerHTML = `<b>Cola de envío</b><p class="tenue chico">${h(e.message || 'No se pudo cargar.')}</p>`; if (faltan) faltan.innerHTML = '<b>Citas sin correo en cola</b><p class="tenue chico">No se pudo cargar.</p>'; return; }
  if (faltan) pintaCitasSinCorreo_(faltan, cola).catch(errorOp);
  const grupos = {};
  const abiertos = cola.filter((x) => x.estado !== 'enviado').filter((x) => { // las salidas de un mismo correo van en un solo renglón
    if (!x.grupo) return true;
    const k = x.grupo + '|' + x.estado + '|' + (x.aviso || '');
    if (grupos[k]) { grupos[k].push(x.enviaEl); return false; }
    grupos[k] = x.dias_ = [x.enviaEl]; return true;
  }), enviados = cola.filter((x) => x.estado === 'enviado');
  const estado = (x) => x.estado === 'pendiente' ? (x.aviso ? '⚠️ No va a salir: ' + x.aviso : 'Sale el ' + [...new Set(x.dias_ || [x.enviaEl])].map(diaCorto_).join(', ')) : x.estado === 'enviando' ? 'Enviando…' : '⚠️ No salió: ' + (x.nota || '');
  const fila = (x, i) => `<div style="border-top:1px solid var(--linea, #8883);padding:.55rem 0;display:flex;gap:.6rem;justify-content:space-between;align-items:center;flex-wrap:wrap">
    <div style="min-width:0"><b>${h(x.cliente)}</b> <span class="tenue chico">${h(x.para)}</span><br><span class="chico">${h(x.asunto)}</span><br><span class="chico tenue">${h(estado(x))}</span></div>
    ${admSoloVer ? `<details style="flex-basis:100%"><summary class="chico" style="cursor:pointer">Ver mensaje</summary><p class="chico tenue" style="white-space:pre-wrap;overflow-wrap:anywhere;margin:.4rem 0 0">${h(ponPrecios(x.texto || ''))}</p></details></div>` : `<div style="display:flex;gap:.4rem">${x.estado === 'pendiente' ? `<button type="button" class="boton chico" data-cola-edita="${i}">Ver y editar</button>` : ''}${x.estado !== 'enviando' ? `<button type="button" class="boton chico fantasma" data-cola-quita="${i}">Quitar</button>` : ''}</div></div>`}`;
  caja.innerHTML = `<b>Cola de envío</b>${abiertos.length ? abiertos.map(fila).join('') : '<p class="tenue chico">No hay correos en cola.</p>'}${enviados.length ? `<details style="margin-top:.4rem"><summary class="chico" style="cursor:pointer">Últimos enviados (${enviados.length})</summary>${enviados.map((x) => `<p class="chico tenue" style="margin:.4rem 0">${h(diaCorto_(x.enviaEl))} · ${h(x.cliente)} · ${h(x.asunto)}</p>`).join('')}</details>` : ''}`;
  $$('[data-cola-edita]', caja).forEach((b) => b.addEventListener('click', () => { const x = abiertos[b.dataset.colaEdita]; abrirCorreo(x.cliente, x.casoId, { cola: x }); }));
  $$('[data-cola-quita]', caja).forEach((b) => b.addEventListener('click', async () => {
    const x = abiertos[b.dataset.colaQuita];
    if (!(await confirmar({ titulo: '¿Quitar de la cola?', texto: x.grupo ? `El correo de las dos citas para ${x.cliente} no se va a mandar en ninguna de sus fechas pendientes.` : `El correo para ${x.cliente} no se va a mandar.`, boton: 'Quitar', peligro: true }))) return;
    try { const r = await Datos.operacion('opCorreoColaQuita', x.id); toast(r.msg); await Datos.refrescar(); render(); } catch (e) { errorOp(e); }
  }));
}

// Administración → Correos: las plantillas que salen en la ventana «Correo» (casos, fichas y prospectos).
async function admCorreos(cuerpo) {
  let firma = '';
  const pinta = (guardadas) => { // los recordatorios de cita salen aunque nadie los haya editado
    const lista = guardadas.concat(PLANTILLAS_CITA_.filter((d) => !guardadas.some((p) => p.nombre === d.nombre)));
    cuerpo.innerHTML = `
      <p class="tenue chico" style="margin:0 0 .7rem">${admSoloVer ? 'Correos de las citas, lo que está en cola y las plantillas. Para mandar uno: aquí abajo en las citas, o con el botón «Correo» del caso.' : 'Plantillas de correo. Escribe {nombre} donde vaya el primer nombre del cliente. Con «Insertar precio…» el monto sale siempre de Precios.'}</p>
      <section class="tarjeta" style="padding:.8rem 1rem;margin-bottom:.9rem" id="pc-faltan"><b>Citas sin correo en cola</b><p class="tenue chico">Cargando…</p></section>
      ${admSoloVer ? `<section class="tarjeta" style="padding:.8rem 1rem;margin-bottom:.9rem"><b>Firma de todos los correos</b><div id="pc-firma" class="correo-firma"></div></section>` : `<section class="tarjeta" style="padding:.8rem 1rem;margin-bottom:.9rem"><b>Firma de todos los correos</b>
        <p class="tenue chico" style="margin:.3rem 0">Cópiala de Proton (abre un correo nuevo, selecciona la firma y copia) y pégala en el recuadro.</p>
        <div id="pc-firma" class="correo-firma" contenteditable="true"></div>
        <button class="boton chico primario" id="pc-firma-ok" style="margin-top:.5rem">Guardar firma</button></section>`}
      <section class="tarjeta" style="padding:.8rem 1rem;margin-bottom:.9rem" id="pc-cola"><b>Cola de envío</b><p class="tenue chico">Cargando…</p></section>
      ${admSoloVer ? '<b style="display:block;margin-bottom:.5rem">Plantillas de correo</b>' : `<div style="margin-bottom:.7rem"><button class="boton primario" id="pc-nueva">${ic('mas')} Nueva plantilla</button></div>`}
      ${lista.length ? lista.map((p, i) => `<details class="tarjeta" data-pc-nombre="${h(p.nombre)}" style="padding:.6rem .9rem;margin-bottom:.5rem">
        <summary style="cursor:pointer"><b>${h(p.nombre)}</b>${admSoloVer ? '' : botonPapelera(p.nombre).replace('pl-borra"', `pl-borra" data-pc-quitar="${i}"`)}</summary>
        <p class="chico" style="margin:.6rem 0 .2rem"><b>Asunto:</b> ${h(p.asunto)}</p>
        <p class="chico tenue" style="margin:0 0 .6rem;white-space:pre-wrap">${h(admSoloVer ? ponPrecios(p.texto) : p.texto)}</p>
        ${admSoloVer ? '' : `<button class="boton chico" data-pc-editar="${i}">Editar</button>`}</details>`).join('') : `<section class="tarjeta"><div class="vacio">${ic('correo')}<div>Todavía no hay plantillas.</div></div></section>`}`;
    const guarda = async (nombre, asunto, texto) => (await Datos.operacion('opCorreoPlantilla', nombre, asunto, texto)).plantillas;
    const edita = (previa) => abrirDialogo(`
      <form class="dialogo-forma" method="dialog">
        <div class="dialogo-cab"><h2>${previa ? 'Editar plantilla' : 'Nueva plantilla'}</h2></div>
        <div class="dialogo-cuerpo pila" style="padding:0 1.2rem;gap:.5rem">
          <label class="campo"><span>Nombre</span><input id="pc-nombre" required maxlength="80" value="${h(previa ? previa.nombre : '')}"></label>
          <label class="campo"><span>Asunto</span><input id="pc-asunto" required maxlength="200" value="${h(previa ? previa.asunto : '')}"></label>
          <label class="campo"><span>Mensaje</span><textarea id="pc-texto" rows="12" required maxlength="20000">${h(previa ? previa.texto : 'Hola {nombre},\n\n\n\n--\nTrámite Fácil México')}</textarea></label>
        </div>
        <div class="dialogo-pie"><button type="button" class="boton fantasma" data-cerrar>Cancelar</button><button class="boton primario" id="pc-ok">Guardar</button></div>
      </form>`,
    (d, cerrar) => {
      d.onclick = null; // un toque fuera no debe perder lo escrito
      cargaPrecios().then(() => { const s = selectorPrecio($('#pc-texto', d)); if (s) $('#pc-texto', d).closest('label').after(s); });
      $('form', d).addEventListener('submit', async (e) => {
        e.preventDefault();
        const nombre = $('#pc-nombre', d).value.trim(), antes = previa ? previa.nombre : '';
        if (!nombre) return;
        if (nombre !== antes && lista.some((p) => p.nombre === nombre)) { toast('Ya hay una plantilla con ese nombre.', 'error'); return; }
        const b = $('#pc-ok', d); b.disabled = true;
        try {
          let nueva = await guarda(nombre, $('#pc-asunto', d).value, $('#pc-texto', d).value);
          if (antes && antes !== nombre) nueva = await guarda(antes, '', '');
          cerrar(true); toast('Plantilla guardada'); pinta(nueva);
        } catch (err) { errorOp(err); b.disabled = false; }
      });
    });
    if (uiOp.txtAbrir) txtMuestra($$('[data-pc-nombre]', cuerpo).find((d) => d.dataset.pcNombre === uiOp.txtAbrir.nombre));
    pintaColaCorreos($('#pc-cola', cuerpo));
    // La firma guardada ya viene limpia del servidor.
    $('#pc-firma', cuerpo).innerHTML = firma;
    $('#pc-firma-ok', cuerpo)?.addEventListener('click', async (e) => {
      const b = e.currentTarget; b.disabled = true;
      try { firma = (await Datos.operacion('opCorreoFirma', $('#pc-firma', cuerpo).innerHTML)).firma; $('#pc-firma', cuerpo).innerHTML = firma; toast('Firma guardada'); } catch (err) { errorOp(err); } finally { b.disabled = false; }
    });
    $('#pc-nueva', cuerpo)?.addEventListener('click', () => edita(null));
    $$('[data-pc-editar]', cuerpo).forEach((b) => b.addEventListener('click', () => edita(lista[b.dataset.pcEditar])));
    $$('[data-pc-quitar]', cuerpo).forEach((b) => b.addEventListener('click', async (e) => {
      e.preventDefault(); e.stopPropagation();
      const p = lista[b.dataset.pcQuitar];
      if (!(await confirmar({ titulo: `¿Borrar «${p.nombre}»?`, texto: 'La plantilla deja de salir en la ventana de correo.', boton: 'Borrar', peligro: true }))) return;
      try { pinta(await guarda(p.nombre, '', '')); toast('Plantilla borrada'); } catch (err) { errorOp(err); }
    }));
  };
  await cargaPrecios();
  const r = await Datos.operacion('opCorreoDatos', ''); firma = r.firma || '';
  pinta(r.plantillas || []);
}
