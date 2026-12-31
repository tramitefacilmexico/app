// Versión de la página: igual que VERSION en sw.js (se muestra en Ajustes → Conexión).
const VERSION_APP = 'tfms-app-217';
// Fechas escritas a mano: mientras se teclea el año («2» → 0002) el navegador ya manda un valor; se ignora hasta que el año tenga 4 dígitos, así no se guarda ni se repinta la pantalla a medias.
['change', 'input'].forEach((ev) => document.addEventListener(ev, (e) => {
  const el = e.target;
  if (el && el.tagName === 'INPUT' && (el.type === 'date' || el.type === 'datetime-local') && el.value && !/^[1-9]\d{3}-/.test(el.value)) e.stopImmediatePropagation();
}, true));

// Prototipo TFM, etapa 0: CRM y cotizador. Pantallas; los datos van por Datos (datos.js).

// Las mismas etapas del CRM de Odoo; «Perdido» allá es una marca aparte, aquí es una etapa más.
const ESTADOS_CRM = ['Prospecto', 'Trámite pagado', 'En trámite', 'Trámite finalizado', 'Perdido'];
const CERRADOS_CRM = ['Trámite finalizado', 'Perdido']; // ya no cuentan como activos
const ESTADOS_COT = ['Borrador', 'Enviada', 'Aceptada', 'Por verificar', 'Pagada', 'Vencida'];
const ORIGENES = ['Chatbot', 'WhatsApp', 'Sitio (pedido)', 'Recomendación', 'Redes sociales', 'Odoo', 'Otro'];
const MONEDAS = ['MXN', 'USD', 'CAD'];
const COLOR_ESTADO = { Prospecto: '#6b5bd2', 'Trámite pagado': '#d39a1c', 'En trámite': '#2F5D8A', 'Trámite finalizado': '#7EC64E', Perdido: '#d0574d' };

// ---------- Utilidades ----------
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const h = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const dinero = (n, m = 'MXN') => `${m === 'MXN' ? '$' : m + ' '}${Number(n || 0).toLocaleString('es-MX', { maximumFractionDigits: 2 })}${m === 'MXN' ? ' MXN' : ''}`;
const isoLocal = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const hoyISO = () => isoLocal(new Date());
const sumarDias = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return isoLocal(d); };
const difDias = (iso) => Math.round((new Date(iso + 'T12:00:00') - new Date(hoyISO() + 'T12:00:00')) / 864e5);
const fechaLarga = (iso) => (iso ? new Date(iso + 'T12:00:00').toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
const fechaCorta = (iso) => (iso ? new Date(iso + 'T12:00:00').toLocaleDateString('es-MX', { day: 'numeric', month: 'short' }) : '—');
function relativo(iso) {
  const d = difDias(iso);
  if (d === 0) return 'Hoy'; if (d === 1) return 'Mañana'; if (d === -1) return 'Ayer';
  return d > 0 ? `En ${d} días` : `Hace ${-d} días`;
}
const main = () => $('#vista');

const ICONOS = {
  carpeta: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  sol: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  luna: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  inicio: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  personas: '<circle cx="9" cy="8" r="4"/><path d="M2 21c0-3.9 3.1-7 7-7s7 3.1 7 7"/><path d="M16 3.5a4 4 0 0 1 0 9"/><path d="M22 21c0-3-1.8-5.5-4.5-6.5"/>',
  cotizacion: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M9 13h6M9 17h4"/>',
  precio: '<path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
  ajustes: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
  buscar: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  mas: '<path d="M12 5v14M5 12h14"/>',
  chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.9A8 8 0 1 1 21 12z"/>',
  copiar: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>',
  imprimir: '<path d="M6 9V3h12v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M6 14h12v7H6z"/>',
  calendario: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  reloj: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  dinero: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 12h.01M18 12h.01"/>',
  editar: '<path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4"/>',
  basura: '<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  atras: '<path d="M19 12H5M12 19l-7-7 7-7"/>',
  lista: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  tablero: '<rect x="3" y="3" width="5" height="18" rx="1"/><rect x="10" y="3" width="5" height="12" rx="1"/><rect x="17" y="3" width="4" height="8" rx="1"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  enviar: '<path d="M22 2 11 13M22 2l-7 20-4-9-9-4z"/>',
  renovar: '<path d="M21 12a9 9 0 1 1-3-6.7L21 8M21 3v5h-5"/>',
  bajar: '<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>',
  subir: '<path d="M12 21V9M7 14l5-5 5 5M5 3h14"/>',
  correo: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  tel: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/>',
  origen: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
  posponer: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  actividad: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  candado: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  embudo: '<path d="M3 4h18l-7 9v6l-4 2v-8z"/>',
  maletin: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18"/>',
  salir: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
  nube: '<path d="M17.5 19a4.5 4.5 0 1 0-1.3-8.8A6 6 0 0 0 4.5 12.5 3.5 3.5 0 0 0 6 19z"/>',
  llave: '<circle cx="7.5" cy="15.5" r="4.5"/><path d="m10.7 12.3 9.8-9.8M17 6l3 3M14.5 8.5l2 2"/>',
  escudo: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
};
const ic = (n) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONOS[n] || ''}</svg>`;

const COLORES_AVATAR = ['#1F3555', '#2F5D8A', '#3f7d1f', '#6b5bd2', '#b0562b', '#0f766e', '#8a5a00', '#9d2f63'];
function avatar(nombre, tam = '') {
  const partes = String(nombre || '?').trim().split(/\s+/);
  const ini = ((partes[0] || '?')[0] + (partes.length > 1 ? partes[partes.length - 1][0] : '')).toUpperCase();
  let n = 0; for (const c of String(nombre)) n = (n * 31 + c.charCodeAt(0)) >>> 0;
  return `<span class="avatar ${tam}" style="background:${COLORES_AVATAR[n % COLORES_AVATAR.length]}">${h(ini)}</span>`;
}
const etiqueta = (estado) => `<span class="etq etq-${h(normal(estado).replace(/\s+/g, '-'))}">${h(estado)}</span>`;
function pildoraSeguimiento(p) {
  if (!p.siguiente) return '<span class="tenue chico">Sin seguimiento</span>';
  const d = difDias(p.siguiente);
  return `<span class="pildora ${d < 0 ? 'rojo' : d === 0 ? 'ambar' : ''}">${ic('calendario')}${relativo(p.siguiente)}</span>`;
}

function toast(texto, tipo = 'ok') {
  const t = document.createElement('div');
  t.className = 'toast' + (tipo === 'error' ? ' error' : '');
  t.innerHTML = `${ic(tipo === 'error' ? 'info' : 'check')}<span>${h(texto)}</span>`;
  $('#toasts').append(t);
  setTimeout(() => { t.classList.add('salir'); setTimeout(() => t.remove(), 300); }, texto.length > 90 ? 9000 : 2600);
}

// ---------- Diálogos ----------
function abrirDialogo(html, alMontar) {
  const d = $('#dialogo');
  d.innerHTML = html;
  return new Promise((resolver) => {
    let hecho = false;
    const cerrar = (valor) => { if (hecho) return; hecho = true; d.close(); resolver(valor); };
    d.onclose = () => { if (!d.open) cerrar(null); }; // el «close» del diálogo anterior llega tarde: no debe cerrar el que se abrió después
    d.onclick = (e) => { if (e.target === d) cerrar(null); };
    $$('[data-cerrar]', d).forEach((b) => b.addEventListener('click', () => cerrar(null)));
    d.showModal();
    alMontar?.(d, cerrar);
  });
}
function confirmar({ titulo, texto, boton = 'Aceptar', peligro = false }) {
  return abrirDialogo(`
    <div class="dialogo-cab"><h2>${h(titulo)}</h2>${texto ? `<p>${h(texto)}</p>` : ''}</div>
    <div class="dialogo-pie"><button class="boton fantasma" data-cerrar>Cancelar</button><button class="boton ${peligro ? 'peligro lleno' : 'primario'}" id="dlg-ok">${h(boton)}</button></div>`,
  (d, cerrar) => { const b = $('#dlg-ok', d); b.focus(); b.addEventListener('click', () => cerrar(true)); }).then(Boolean);
}
function pedirPago(total) {
  return abrirDialogo(`
    <form class="dialogo-forma" method="dialog">
      <div class="dialogo-cab"><h2>Pago por verificar</h2><p>Anota lo que dice la transferencia. Roxana o Iván la confirman.</p></div>
      <div class="dialogo-cuerpo rejilla">
        <label class="campo"><span>Monto recibido (MXN)</span><input id="pg-monto" type="number" min="1" step="0.01" value="${+total || ''}" required></label>
        <label class="campo"><span>Referencia o clave de rastreo</span><input id="pg-ref" required maxlength="120"></label>
      </div>
      <div class="dialogo-pie"><button type="button" class="boton fantasma" data-cerrar>Cancelar</button><button class="boton primario">Enviar a verificar</button></div>
    </form>`,
  (d, cerrar) => { $('#pg-ref', d).focus(); $('form', d).addEventListener('submit', (e) => { e.preventDefault(); const m = +$('#pg-monto', d).value, r = $('#pg-ref', d).value.trim(); if (m > 0 && r) cerrar({ monto: m, referencia: r }); }); });
}
function pedirTexto({ titulo, etiqueta: et, boton = 'Guardar' }) {
  return abrirDialogo(`
    <form class="dialogo-forma" method="dialog">
      <div class="dialogo-cab"><h2>${h(titulo)}</h2></div>
      <div class="dialogo-cuerpo"><label class="campo"><span>${h(et)}</span><input id="dlg-txt" required></label></div>
      <div class="dialogo-pie"><button type="button" class="boton fantasma" data-cerrar>Cancelar</button><button class="boton primario">${h(boton)}</button></div>
    </form>`,
  (d, cerrar) => { const i = $('#dlg-txt', d); i.focus(); $('form', d).addEventListener('submit', (e) => { e.preventDefault(); if (i.value.trim()) cerrar(i.value.trim()); }); });
}
function elegirTramite(tramites, conNuevo) { // conNuevo: ofrece «Crear uno nuevo»
  return abrirDialogo(`
    <div class="dialogo-cab"><h2>Agregar trámite</h2><p>Escribe para filtrar; Enter agrega el primero.</p></div>
    <div class="dialogo-cuerpo">
      <div class="campo-busqueda" style="max-width:none">${ic('buscar')}<input id="dlg-buscar" placeholder="Visa, pasaporte, ETA…" autocomplete="off"></div>
      <ul class="selector-lista" id="dlg-lista"></ul>
    </div>
    <div class="dialogo-pie">${conNuevo ? `<button type="button" class="boton" id="dlg-nuevo" style="margin-right:auto">${ic('mas')} Crear uno nuevo</button>` : ''}<button class="boton fantasma" data-cerrar>Cerrar</button></div>`,
  (d, cerrar) => {
    const input = $('#dlg-buscar', d); const lista = $('#dlg-lista', d); let vis = []; let sel = 0;
    $('#dlg-nuevo', d)?.addEventListener('click', () => cerrar({ crearNuevo: true, nombre: input.value.trim() }));
    const pinta = () => {
      const q = consultaBusca(input.value);
      vis = tramites.filter((t) => coincide(t.nombre, q));
      sel = Math.min(sel, Math.max(0, vis.length - 1));
      lista.innerHTML = vis.map((t, i) => `<li data-i="${i}" class="${i === sel ? 'sel' : ''}"><span><b>${h(t.nombre)}</b><small>${h(t.nota)}</small></span><b>${dinero(t.honorarios)}</b></li>`).join('') || '<li class="tenue">Sin resultados</li>';
    };
    input.addEventListener('input', () => { sel = 0; pinta(); });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { sel = Math.min(sel + 1, vis.length - 1); pinta(); e.preventDefault(); }
      if (e.key === 'ArrowUp') { sel = Math.max(sel - 1, 0); pinta(); e.preventDefault(); }
      if (e.key === 'Enter' && vis[sel]) { e.preventDefault(); cerrar(vis[sel]); }
    });
    lista.addEventListener('click', (e) => { const li = e.target.closest('li[data-i]'); if (li) cerrar(vis[+li.dataset.i]); });
    pinta(); input.focus();
  });
}

/** Trámite o producto que solo existe en esta cotización: no entra al catálogo de Precios. */
function pedirRenglonLibre(nombre) {
  return abrirDialogo(`
    <form class="dialogo-forma" method="dialog">
      <div class="dialogo-cab"><h2>Trámite o producto nuevo</h2><p>Solo para esta cotización; no se agrega a Precios.</p></div>
      <div class="dialogo-cuerpo pila" style="padding:0 1.2rem;gap:.5rem">
        <label class="campo"><span>Nombre</span><input id="rl-nom" required maxlength="120" autocomplete="off" value="${h(nombre || '')}"></label>
        <label class="campo"><span>Precio (MXN)</span><input id="rl-precio" type="number" required min="0" step="any" inputmode="decimal"></label>
        <label class="campo"><span>Tipo (para la factura)</span><select id="rl-unidad"><option value="Servicio (E48)">Servicio</option><option value="Pieza (H87)">Producto (pieza)</option></select></label>
      </div>
      <div class="dialogo-pie"><button type="button" class="boton fantasma" data-cerrar>Cancelar</button><button class="boton primario">Agregar</button></div>
    </form>`,
  (d, cerrar) => {
    d.onclick = null; // un toque fuera no debe perder lo escrito
    $('#rl-nom', d).focus();
    $('form', d).addEventListener('submit', (e) => {
      e.preventDefault();
      const n = $('#rl-nom', d).value.trim(), precio = Math.max(0, +$('#rl-precio', d).value || 0);
      if (n) cerrar({ tramiteId: 'libre-' + Date.now(), libre: true, unidad: $('#rl-unidad', d).value, nombre: n, personas: 1, honorarios: precio, oficial: 0, moneda: 'MXN', incluida: false, nota: '', extras: [] });
    });
  });
}

function elegirPersona(personas) {
  return abrirDialogo(`
    <div class="dialogo-cab"><h2>Elegir persona</h2><p>Busca por nombre, WhatsApp o correo; Enter elige la primera.</p></div>
    <div class="dialogo-cuerpo">
      <div class="campo-busqueda" style="max-width:none">${ic('buscar')}<input id="dlg-buscar" placeholder="Nombre, WhatsApp o correo" autocomplete="off"></div>
      <ul class="selector-lista" id="dlg-lista"></ul>
    </div>
    <div class="dialogo-pie"><button class="boton fantasma" data-cerrar>Cerrar</button></div>`,
  (d, cerrar) => {
    const input = $('#dlg-buscar', d); const lista = $('#dlg-lista', d); let vis = []; let sel = 0;
    const indice = personas.map((p) => ({ p, t: normal(`${p.nombre} ${empresaDe(null, p, personas)?.nombre || ''} ${p.whatsapp || ''} ${p.correo || ''} ${textoBuscaContacto(p.nombre)}`) })).sort((a, b) => String(b.p.creado || '').localeCompare(String(a.p.creado || '')));
    const pinta = () => {
      const cq = consultaBusca(input.value);
      const todas = indice.filter((x) => coincide(x.t, cq, true));
      vis = todas.slice(0, 30).map((x) => x.p); sel = Math.min(sel, Math.max(0, vis.length - 1));
      lista.innerHTML = vis.map((p, i) => `<li data-i="${i}" class="${i === sel ? 'sel' : ''}"><span><b>${h(p.nombre)}</b><small>${h([p.esEmpresa ? 'Empresa' : empresaDe(null, p, personas)?.nombre, p.whatsapp, p.estado, motivoContacto(p.nombre, `${p.nombre} ${p.whatsapp || ''} ${p.correo || ''}`, normal(input.value.trim()))].filter(Boolean).join(' · '))}</small></span></li>`).join('')
        + (todas.length > 30 ? `<li style="pointer-events:none"><span><small>Hay ${todas.length}; escribe más para afinar.</small></span></li>` : todas.length ? '' : '<li style="pointer-events:none"><span><small>Nadie coincide. Usa «Persona nueva».</small></span></li>');
    };
    input.addEventListener('input', () => { sel = 0; pinta(); });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { sel = Math.min(sel + 1, vis.length - 1); pinta(); e.preventDefault(); }
      if (e.key === 'ArrowUp') { sel = Math.max(sel - 1, 0); pinta(); e.preventDefault(); }
      if (e.key === 'Enter' && vis[sel]) { e.preventDefault(); cerrar(vis[sel]); }
    });
    lista.addEventListener('click', (e) => { const li = e.target.closest('li[data-i]'); if (li) cerrar(vis[+li.dataset.i]); });
    pinta(); input.focus();
  });
}

// ---------- Empresas y agencias (como en Odoo: cada contacto es persona o empresa, y la persona puede tener empresa) ----------
const listaEmpresas = (personas) => personas.filter((p) => p.esEmpresa).sort((a, b) => a.nombre.localeCompare(b.nombre));
/** La empresa de una cotización o caso: la que quedó guardada en él ('' = personal) o, si no dice, la de su persona. */
function empresaDe(registro, persona, personas) {
  if (persona && persona.esEmpresa) return persona;
  const id = registro && registro.empresaId !== undefined ? registro.empresaId : persona && persona.empresaId;
  return (id && personas.find((p) => p.id === id && p.esEmpresa)) || null;
}
/** «Empresa, Persona», como lo muestra Odoo. */
function conEmpresa(registro, persona, personas) {
  if (!persona) return '';
  const e = empresaDe(registro, persona, personas);
  return e && e.id !== persona.id ? `${e.nombre}, ${persona.nombre}` : persona.nombre;
}
/** La empresa con ese nombre; si no existe, pregunta y la crea. null = cancelado. */
async function empresaPorNombre(nombre, personas) {
  const n = String(nombre || '').replace(/\s+/g, ' ').trim();
  const ya = listaEmpresas(personas).find((p) => normal(p.nombre) === normal(n));
  if (ya) return ya;
  if (!(await confirmar({ titulo: 'Empresa nueva', texto: `«${n}» no está en la lista. ¿Crearla?`, boton: 'Crear empresa' }))) return null;
  const g = await Datos.guardar('personas', { nombre: n, esEmpresa: true, whatsapp: '', correo: '', origen: 'WhatsApp', estado: 'Prospecto', siguiente: '', motivo: '', notas: [], creado: hoyISO() }, `Creó la empresa ${n}`);
  personas.push(g); return g;
}
const opcionesEmpresa = (personas) => `<datalist id="lista-empresas">${listaEmpresas(personas).map((e) => `<option value="${h(e.nombre)}"></option>`).join('')}</datalist>`;
/** Cotización a nombre de una empresa: cuántos nombres de viajeros faltan. */
const sinViajero = (c) => c.renglones.reduce((s, r) => s + (r.libre ? 0 : Array.from({ length: r.personas }, (_, i) => (r.viajeros || [])[i]).filter((v) => !v).length), 0);
async function seguirSinViajeros(c, persona) {
  const n = persona && persona.esEmpresa ? sinViajero(c) : 0;
  if (!n) return true;
  return confirmar({ titulo: n === 1 ? 'Falta un viajero' : `Faltan ${n} viajeros`, texto: `Sus casos saldrían a nombre de ${persona.nombre}. Puedes ponerlos en «Quiénes viajan» antes de registrar el pago.`, boton: 'Registrar así' });
}

// ---------- Cálculos de cotización ----------
function estadoEfectivo(c) {
  if (c.pago && c.pago.estado === 'En revisión') return 'Por verificar'; // también el pago de lo que faltaba, aunque la cotización ya esté Pagada
  if ((c.estado === 'Borrador' || c.estado === 'Enviada') && hoyISO() > sumarDias(c.fecha, c.vigenciaDias)) return 'Vencida';
  return c.estado;
}
const subtotalRenglon = (r) => r.honorarios * r.personas + r.extras.reduce((s, e) => s + e.monto * e.cantidad * r.personas, 0);
const TASA_IVA = 0.16;
function totales(c) {
  let honorarios = 0; const oficiales = {}; let porConfirmar = false;
  for (const r of c.renglones) {
    honorarios += subtotalRenglon(r);
    if (!r.incluida && !r.libre) {
      if (r.oficial > 0) oficiales[r.moneda] = (oficiales[r.moneda] || 0) + r.oficial * r.personas;
      else porConfirmar = true;
    }
  }
  const envio = c.conEnvio ? Math.max(0, +c.envio || 0) : 0; // solo cotizaciones viejas: ahora el envío se agrega con «Crear uno nuevo»
  const subtotal = Math.max(0, honorarios - (c.descuento || 0)) + envio;
  const iva = c.iva ? Math.round(subtotal * TASA_IVA * 100) / 100 : 0; // IVA 16 % sobre honorarios y envío, opcional
  return { honorarios, envio, subtotal, iva, total: subtotal + iva, oficiales, porConfirmar };
}
function renglonDesdeTramite(t, personas = 1) {
  return { tramiteId: t.id, nombre: t.nombre, personas, honorarios: t.honorarios, oficial: t.oficial, moneda: t.moneda, incluida: t.incluida, nota: t.nota, extras: [] };
}
/** Los trámites de la cotización, uno por renglón, con extras, envío y descuento. */
function lineasTramites(c, t) {
  const l = [];
  for (const r of c.renglones) {
    l.push(`• ${r.nombre} × ${r.personas}${r.libre ? '' : r.personas === 1 ? ' persona' : ' personas'}: ${dinero(r.honorarios * r.personas)}`);
    for (const e of r.extras) l.push(`   + ${e.nombre}${e.cantidad > 1 ? ` (${e.cantidad})` : ''}: ${dinero(e.monto * e.cantidad * r.personas)}`);
  }
  if (t.envio) l.push(`• Gastos de envío: ${dinero(t.envio)}`);
  if (c.descuento) l.push(`Descuento: −${dinero(c.descuento)}`);
  return l;
}
/** El total, el IVA, los pagos oficiales y la nota. */
function lineasTotal(c, t) {
  const l = [], rotulo = t.envio ? 'Total' : 'Total de honorarios';
  if (c.iva) l.push(`Subtotal: ${dinero(t.subtotal)}`, `IVA (16%): ${dinero(t.iva)}`, `${rotulo} (IVA incluido): ${dinero(t.total)}`);
  else l.push(`${rotulo}: ${dinero(t.total)}`);
  const of = Object.entries(t.oficiales).map(([m, v]) => dinero(v, m)).join(' + ');
  if (of) l.push(`Pagos oficiales (aparte, directo a la autoridad): ${of}`);
  if (t.porConfirmar) l.push('Hay una tarifa oficial por confirmar; te la decimos antes de pagar.');
  if (c.conNota && String(c.notaPdf || '').trim()) l.push('', `Nota: ${String(c.notaPdf).trim()}`);
  return l;
}
function mensajeWhatsApp(c, persona) {
  const t = totales(c);
  const nombre = saludoDe(persona?.nombre);
  const ct = persona && contactoDe(persona.nombre);
  const emp = persona?.esEmpresa ? persona.nombre : c.empresa || '';
  const saludo = persona?.esEmpresa ? `Hola, te compartimos la cotización de Trámite Fácil México para ${emp}.`
    : ct ? `Hola ${saludoDe(ct.contacto)}, te compartimos la cotización de ${nombre}${emp ? ` (${emp})` : ''} de Trámite Fácil México.`
    : `Hola ${nombre}, te compartimos tu cotización de Trámite Fácil México${emp ? ` para ${emp}` : ''}.`;
  const l = [saludo, `Folio: ${c.folio}`, ''];
  l.push(...lineasTramites(c, t), '', ...lineasTotal(c, t));
  if (c.conNota && String(c.notaPdf || '').trim()) l.push('');
  l.push(`Vigencia: hasta el ${fechaLarga(sumarDias(c.fecha, c.vigenciaDias))}.`, 'Pago por transferencia bancaria; te enviamos los datos al confirmar.');
  return l.join('\n');
}
/** Cotización enviada sin respuesta: aparece en Inicio a los N días del envío o del último seguimiento. */
const DIAS_SIN_RESPUESTA = 2;
const ultimoToque = (c) => (c.seguimientos || []).slice(-1)[0] || c.enviadaEl || c.fecha;
function mensajeSeguimiento(c, persona) {
  const nombre = persona?.esEmpresa ? '' : saludoDe(persona?.nombre);
  const que = c.renglones.map((r) => r.nombre).join(', ');
  const ct = persona && contactoDe(persona.nombre);
  return [`Hola${ct ? ' ' + saludoDe(ct.contacto) : nombre ? ' ' + nombre : ''}, ¿cómo estás? Te escribo de Trámite Fácil México por la cotización ${c.folio}${ct && nombre ? ` de ${nombre}` : ''}${que ? ` (${que})` : ''}.`,
    `¿Tienes alguna duda o te ayudo a continuar? La cotización sigue vigente hasta el ${fechaLarga(sumarDias(c.fecha, c.vigenciaDias))}.`].join(' ');
}
/** Contactos de solicitantes: quien nos escribe cuando no es la persona del trámite (lo guarda el servidor por el nombre del solicitante). */
let CONTACTOS = new Map();
const claveContacto = (n) => normal(String(n || '').replace(/\s*\(persona.*\)$/, '')).replace(/\s+/g, ' ').trim();
/** Nombre preferido de cada ficha («Prefiere que le llamen»), por nombre completo. Solo cambia cómo se saluda: el nombre legal no se toca. */
let PREFERIDOS = new Map();
/** Cómo dirigirse a alguien: su nombre preferido si la ficha lo tiene; si no, su primer nombre. */
function saludoDe(nombre) {
  const limpio = String(nombre || '').replace(/\s*\(persona.*\)$/, '').replace(/^(acompañante|persona) \d+ de /i, '').trim();
  return PREFERIDOS.get(claveContacto(limpio)) || limpio.split(' ')[0] || '';
}
async function cargaContactos() {
  try { PREFERIDOS = new Map((await Datos.listar('personas')).filter((p) => String(p.preferido || '').trim()).map((p) => [claveContacto(p.nombre), p.preferido.trim()])); } catch (e) { /* se saluda con el primer nombre */ }
  try { CONTACTOS = new Map((await Datos.listar('contactos')).map((c) => [claveContacto(c.solicitante), c])); } catch (e) { /* servidor sin contactos: se ve como antes */ }
  return CONTACTOS;
}
/** El contacto de esa persona ({ contacto, whatsapp, parentesco }) o null. */
const contactoDe = (nombre) => CONTACTOS.get(claveContacto(nombre)) || null;
/** Los solicitantes de quienes esta persona es el contacto. */
const solicitantesDe = (nombre) => [...CONTACTOS.values()].filter((c) => claveContacto(c.contacto) === claveContacto(nombre)).map((c) => c.solicitante);
/** «(contacto: Pedro Gustavo Cerdio Garza, hijo)»: acepta el contacto del servidor ({ nombre }) o el guardado ({ contacto }). */
/** El WhatsApp al que se escribe a esta persona: el de su contacto si lo tiene; si no, el suyo. */
const telDePersona = (p) => { const ct = p && contactoDe(p.nombre); return (ct && ct.whatsapp) || (p && p.whatsapp) || ''; };
/** Contacto de una persona como texto de búsqueda (su nombre y su WhatsApp). */
const textoBuscaContacto = (nombre) => { const c = contactoDe(nombre); return c ? `${c.contacto || ''} ${c.whatsapp || ''}` : ''; };
/** Si lo buscado (ya normalizado) coincide por el contacto y no por la persona, dice por qué: «contacto: Pedro, hijo». */
const motivoContacto = (nombre, propio, t) => (t && !coincide(propio, t) && coincide(textoBuscaContacto(nombre), t) ? textoContacto(contactoDe(nombre)) : '');
const textoContacto = (c) => (c && (c.nombre || c.contacto) ? `contacto: ${c.nombre || c.contacto}${c.parentesco ? ', ' + c.parentesco : ''}` : '');
const linkWhatsApp = (tel, texto) => `https://wa.me/52${String(tel || '').replace(/\D/g, '').slice(-10)}${texto ? '?text=' + encodeURIComponent(texto) : ''}`;

// ---------- Marco: menú, título, rol ----------
const MENU = [['inicio', 'Inicio', 'inicio'], ['prospectos', 'Prospectos y contactos', 'personas'], ['cotizaciones', 'Cotizaciones', 'cotizacion'], ['casos', 'Casos', 'maletin'], ['precios', 'Precios', 'precio'], ['ajustes', 'Ajustes', 'ajustes']];
function titulo(...migas) {
  $('#barra-titulo').innerHTML = migas.map((m, i) => (i < migas.length - 1 && m[1] ? `<a href="${m[1]}">${h(m[0])}</a><span class="sep">/</span>` : `<span>${h(m[0])}</span>`)).join('');
  document.title = `${migas[migas.length - 1][0]} · Trámite Fácil México`;
}
async function pintarMarco(seccion, ajustes) {
  document.body.dataset.rol = (ajustes && ajustes.rol) || '';
  if (typeof Avisos !== 'undefined') Avisos.campana();
  const personas = await Datos.listar('personas');
  const pend = personas.filter((p) => p.siguiente && p.siguiente <= hoyISO() && !CERRADOS_CRM.includes(p.estado)).length;
  const casosAtrasados = (await Datos.listar('casos')).filter((c) => typeof atrasado === 'function' && atrasado(c)).length;
  const menuVisible = MENU.filter((m) => !m[3] || puedeAdministracion(ajustes && ajustes.rol)); // m[3]: Administración (el equipo la ve en solo lectura)
  // El menú lateral va en tres grupos (Vender / Operar / Administrar); la barra del celular conserva su orden.
  const GRUPOS_MENU = [['', ['inicio']], ['Vender', ['prospectos', 'cotizaciones', 'precios']], ['Operar', ['casos', 'links', 'tramites', 'seguimiento', 'fichas', 'archivos']], ['Administrar', ['administracion', 'ajustes']]];
  const claveGrupo = (r) => { const g = GRUPOS_MENU.find((x) => x[1].includes(r)); return g ? GRUPOS_MENU.indexOf(g) : GRUPOS_MENU.length; };
  const menuAgrupado = menuVisible.slice().sort((a, b) => claveGrupo(a[0]) - claveGrupo(b[0]));
  $('#menu').innerHTML = menuAgrupado.map(([r, t, i], n) => `${n === 0 || claveGrupo(r) !== claveGrupo(menuAgrupado[n - 1][0]) ? (GRUPOS_MENU[claveGrupo(r)] && GRUPOS_MENU[claveGrupo(r)][0] ? `<div class="menu-grupo">${GRUPOS_MENU[claveGrupo(r)][0]}</div>` : '') : ''}<a href="#${r}" class="${r === seccion ? 'activo' : ''}">${ic(i)}<span>${t}</span>${r === 'prospectos' && pend ? `<span class="contador" title="Seguimientos pendientes">${pend}</span>` : ''}${r === 'casos' && casosAtrasados ? `<span class="contador rojo" title="Casos atrasados">${casosAtrasados}</span>` : ''}</a>`).join('');
  $('#tabbar').innerHTML = menuVisible.map(([r, t, i]) => `<a href="#${r}" class="${r === seccion ? 'activo' : ''}">${ic(i)}<span>${r === 'prospectos' ? 'Prospectos' : t}</span></a>`).join('');
  const pie = $('#lateral-pie');
  if (Datos.modo === 'local') {
    pie.innerHTML = `<div class="ficticio"><span class="punto"></span> Prototipo local · datos ficticios</div>
      <label class="rol-selector">${avatar(NOMBRE_ROL[ajustes.rol] || ajustes.rol, 'chico')}
        <span><small>Probando como</small><select id="rol-select">${ROLES_TFM.map((r) => `<option ${r === ajustes.rol ? 'selected' : ''}>${r}</option>`).join('')}</select></span></label>`;
    $('#rol-select').addEventListener('change', async (e) => { await Datos.guardarAjustes({ rol: e.target.value }); toast(`Ahora pruebas como ${e.target.value}`); render(); });
  } else {
    const u = ajustes.usuario;
    pie.innerHTML = `<div class="ficticio en-linea-ok"><span class="punto ok"></span> Conectado</div>
      <div class="rol-selector">${avatar(u.nombre, 'chico')}<span><small>${h(u.rol)}</small><b>${h(u.nombre)}</b></span>
        <button class="salir" id="salir" title="Cerrar sesión">${ic('salir')}</button></div>`;
    $('#salir').addEventListener('click', async () => { await Datos.salir(); toast('Sesión cerrada'); render(); });
  }
}
// Roles iguales a Operación. Rox (Roxana) e Iván pueden todo; Lisette y Amelia sí ponen descuentos y borran personas desde Links, pero no cambian precios ni pasos.
const ROLES_TFM = ['Rox', 'Lisette', 'Amelia', 'Iván'];
const NOMBRE_ROL = { Rox: 'Roxana', Lisette: 'Alex', Amelia: 'Amelia', 'Iván': 'Iván' };
const esAdmin = (rol) => rol === 'Rox' || rol === 'Iván';
const puedeCorreo = (rol) => ['Rox', 'Iván', 'Lisette', 'Amelia'].includes(rol); // mandar correos y recordatorios: todo el equipo
// Administración: Roxana e Iván todo; Alex y Amelia solo Mensajes, Plantillas, Correos y Encuestas, sin editar ni borrar.
const puedeAdministracion = (rol) => ['Rox', 'Iván', 'Lisette', 'Amelia'].includes(rol);
// Aviso en el inicio (solo Roxana e Iván, solo cuando la app corre en Supabase): el respaldo diario falló o lleva más de 36 horas sin hacerse.
function avisoRespaldo(aj) {
  if (!aj || !esAdmin(aj.rol) || !aj.ultimoRespaldo) return '';
  const r = aj.ultimoRespaldo, edad = (Date.now() - new Date(r.cuando || 0).getTime()) / 36e5;
  if (r.ok !== false && edad <= 36) return '';
  return `<section class="tarjeta" style="border:2px solid #c0392b;margin-bottom:12px"><div class="tarjeta-cab"><h2>⚠️ El respaldo diario no se hizo</h2></div><p style="padding:0 16px 14px">${r.ok === false ? 'Falló: ' + h(String(r.error || '').slice(0, 160)) : 'El último respaldo fue hace ' + Math.round(edad) + ' horas.'} Avisa a quien administra la app.</p></section>`;
}

// Alertas de la subida de documentos y del formulario (solo Roxana e Iván): archivos atascados, fallos del navegador de clientes.
// «Descartar» las oculta en ese dispositivo hasta que haya un fallo nuevo o cambien los archivos atascados.
let saludEnPantalla = null; // lo que muestra el aviso: es lo que se anota como visto al descartarlo
const saludVista = () => { try { return JSON.parse(localStorage.getItem('tfms-salud-visto')) || {}; } catch (e) { return {}; } };
function descartarSalud() {
  try { localStorage.setItem('tfms-salud-visto', JSON.stringify({ ...saludVista(), ...saludEnPantalla })); } catch (e) {}
  $('#aviso-salud')?.remove();
}
function avisoSalud(aj) {
  if (!aj || !esAdmin(aj.rol)) return '';
  const val = (x) => { try { return typeof x === 'string' ? JSON.parse(x) : x; } catch (e) { return null; } };
  const d = val(aj.alertaDocumentos), er = val(aj.alertaErrores), partes = [], visto = saludVista();
  saludEnPantalla = {};
  if (d && d.atascados && visto.atascados !== d.atascados) { saludEnPantalla.atascados = d.atascados; partes.push(`<b>${d.atascados} archivo${d.atascados > 1 ? 's' : ''} de clientes no ${d.atascados > 1 ? 'han' : 'ha'} podido guardarse</b> (se reintenta solo cada 6 horas).`); }
  if (d && d.storageMB > 600 && !(Date.now() - visto.storage < 24 * 36e5)) { saludEnPantalla.storage = Date.now(); partes.push(`Hay ${d.storageMB} MB de archivos esperando en Storage (el plan gratis llega a 1,000 MB).`); }
  const ultimo = String((er && er.ultimos && er.ultimos[0] && (er.ultimos[0].en || er.ultimos[0].detalle)) || '');
  if (er && er.total && !(ultimo && visto.error === ultimo)) { saludEnPantalla.error = ultimo; partes.push(`<b>${er.total} fallo${er.total > 1 ? 's' : ''} en el formulario de clientes en las últimas 24 h.</b> Último: ${h(String((er.ultimos && er.ultimos[0] && er.ultimos[0].detalle) || ''))}`); }
  if (!partes.length) return '';
  return `<section class="tarjeta" id="aviso-salud" style="border:2px solid #c0392b;margin-bottom:12px"><div class="tarjeta-cab"><h2>⚠️ Revisa el formulario de clientes</h2><button type="button" class="boton" id="salud-descartar">Descartar</button></div><div style="padding:0 16px 14px">${partes.map((p) => `<p>${p}</p>`).join('')}</div></section>`;
}

// ---------- Rutas ----------
const rutas = {
  inicio: vistaInicio, prospectos: vistaProspectos, persona: vistaPersona,
  cotizaciones: vistaCotizaciones, cotizacion: vistaCotizacion, precios: vistaPrecios, ajustes: vistaAjustes,
};
let listaPrevia = ''; // última pantalla que no es la de una persona o caso (para saber si se «entra» a Prospectos)
let vistaN = 0; // sube con cada pantalla: lo que llegue tarde de una pantalla anterior ya no se pinta
async function render() {
  const n = ++vistaN;
  const [ruta, id] = (location.hash.slice(1) || 'inicio').split('/');
  if (Datos.modo === 'google' && !Datos.conectado) return vistaAcceso();
  let a;
  try { a = await Datos.ajustes(); }
  catch (e) {
    if (n !== vistaN) return;
    if (e.codigo === 'sesion') return vistaAcceso();
    return vistaSinConexion(e);
  }
  if (n !== vistaN) return;
  document.body.classList.remove('sin-sesion'); $('#acceso').hidden = true;
  // Al entrar a Prospectos y contactos desde otra sección se abre en la lista, pestaña «Todos». Volver de una persona no cambia la pestaña.
  if (ruta === 'prospectos' && listaPrevia !== 'prospectos') { ui.crmVista = 'lista'; ui.crmEstado = 'Todos'; }
  if (!['persona', 'ficha', 'caso'].includes(ruta)) listaPrevia = ruta;
  await pintarMarco({ persona: 'prospectos', cotizacion: 'cotizaciones', caso: 'casos', flujos: 'casos', ficha: 'fichas' }[ruta] || ruta, a);
  if (n !== vistaN) return;
  const m = main(); m.style.animation = 'none'; void m.offsetWidth; m.style.animation = '';
  await (rutas[ruta] || vistaInicio)(id ? decodeURIComponent(id) : undefined, a);
}
window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); });
/** Corre fn cuando nadie esté escribiendo en la pantalla ni haya un diálogo abierto (para repintar sin perder lo que se escribe). */
function cuandoLibre(fn) {
  const ocupado = () => $('#dialogo')?.open || (document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) && main().contains(document.activeElement));
  if (!ocupado()) return fn();
  const otra = () => setTimeout(() => (ocupado() ? null : (document.removeEventListener('focusout', otra), fn())), 50);
  document.addEventListener('focusout', otra);
}
// Llegó la copia nueva de «todo» (se pidió detrás): las listas que salen de ella se repintan solas.
window.addEventListener('tfms-datos', () => {
  const ruta = (location.hash.slice(1) || 'inicio').split('/')[0];
  if (!['inicio', 'prospectos', 'cotizaciones', 'casos', 'precios'].includes(ruta)) return;
  const n = vistaN; cuandoLibre(() => { if (n === vistaN) render(); });
});

// ---------- Inicio ----------
async function vistaInicio(_, ajustes) {
  titulo(['Inicio']);
  const [personas, cots, hist, casos] = await Promise.all([Datos.listar('personas'), Datos.listar('cotizaciones'), Datos.historial(), Datos.listar('casos'), cargaContactos()]);
  const yo = quienSoy(ajustes);
  const misCasos = casos.filter((c) => c.estado === 'Abierto' && (atrasado(c) || tocaA(pasoDe(c).resp, misNombres(ajustes)))).sort((a, b) => (limiteDe(a) || '9999').localeCompare(limiteDe(b) || '9999')).slice(0, 8);
  const hoy = hoyISO();
  const pendientes = personas.filter((p) => p.siguiente && p.siguiente <= hoy && !CERRADOS_CRM.includes(p.estado)).sort((a, b) => a.siguiente.localeCompare(b.siguiente));
  const proximos = personas.filter((p) => p.siguiente && p.siguiente > hoy && p.siguiente <= sumarDias(hoy, 3) && !CERRADOS_CRM.includes(p.estado));
  const enviadas = cots.filter((c) => estadoEfectivo(c) === 'Enviada');
  const sinRespuesta = enviadas.filter((c) => ultimoToque(c) <= sumarDias(hoy, -DIAS_SIN_RESPUESTA)).sort((a, b) => ultimoToque(a).localeCompare(ultimoToque(b)));
  const porVencer = cots.filter((c) => !sinRespuesta.includes(c) && (estadoEfectivo(c) === 'Vencida' || (estadoEfectivo(c) === 'Enviada' && sumarDias(c.fecha, c.vigenciaDias) <= sumarDias(hoy, 2))));
  const aceptadas = cots.filter((c) => estadoEfectivo(c) === 'Aceptada');
  const porVerificar = cots.filter((c) => estadoEfectivo(c) === 'Por verificar');
  const cobradoMes = cots.reduce((s, c) => s + cobradoEn(c, hoy.slice(0, 7)), 0);
  const persona = (id) => personas.find((p) => p.id === id);
  const hora = new Date().getHours();
  const saludo = hora < 12 ? 'Buenos días' : hora < 19 ? 'Buenas tardes' : 'Buenas noches';
  const total = personas.length || 1;
  const casosAtras = casos.filter((c) => c.estado === 'Abierto' && atrasado(c)).length;

  main().innerHTML = `
    ${avisoRespaldo(ajustes)}${avisoSalud(ajustes)}
    <div class="pagina-cab">
      <div><h1>${saludo}</h1><p>${new Date().toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' })} · ${pendientes.length || casosAtras ? [pendientes.length ? `<b>${pendientes.length}</b> seguimiento${pendientes.length > 1 ? 's' : ''} pendiente${pendientes.length > 1 ? 's' : ''}` : '', casosAtras ? `<b>${casosAtras}</b> caso${casosAtras > 1 ? 's' : ''} atrasado${casosAtras > 1 ? 's' : ''}` : ''].filter(Boolean).join(' y ').replace(/^/, 'tienes ') : 'todo al día'}</p></div>
      <div class="acciones"><button class="boton" id="del-chatbot">${ic('chat')} Del chatbot</button><a class="boton" href="#persona/nuevo">${ic('mas')} Nuevo prospecto</a></div>
    </div>
    <div class="kpis">
      <a class="tarjeta kpi" href="#prospectos"><span class="kpi-icono tono-lila">${ic('personas')}</span><b>${personas.filter((p) => p.estado === 'Prospecto').length}</b><span>En «Prospecto»</span></a>
      <a class="tarjeta kpi" href="#prospectos"><span class="kpi-icono ${pendientes.length ? 'tono-rojo' : 'tono-exito'}">${ic('reloj')}</span><b>${pendientes.length}</b><span>Seguimientos de prospectos para hoy o atrasados</span></a>
      <a class="tarjeta kpi" href="#casos"><span class="kpi-icono ${casosAtras ? 'tono-rojo' : 'tono-exito'}">${ic('reloj')}</span><b>${casosAtras}</b><span>Casos atrasados</span></a>
      <a class="tarjeta kpi" href="#cotizaciones"><span class="kpi-icono tono-info">${ic('enviar')}</span><b>${dinero(enviadas.reduce((s, c) => s + totales(c).total, 0)).replace(' MXN', '')}</b><span>${enviadas.length} cotizaci${enviadas.length === 1 ? 'ón enviada' : 'ones enviadas'}</span></a>
      <a class="tarjeta kpi" href="#cotizaciones"><span class="kpi-icono tono-exito">${ic('dinero')}</span><b>${dinero(cobradoMes).replace(' MXN', '')}</b><span>Cobrado este mes${aceptadas.length ? ` · ${aceptadas.length} por cobrar` : ''}</span></a>
    </div>
    <div class="columnas">
      <div class="pila">
        ${(() => { // citas de hoy a 3 días con el correo de recordatorio sin mandar
          const l = puedeCorreo(ajustes.rol) && Datos.operacionGuardada ? casos.flatMap((c) => recordatoriosCita(c).map((r) => ({ c, r }))).sort((a, b) => a.r.dias - b.r.dias) : [];
          const n = puedeCorreo(ajustes.rol) && Datos.operacionGuardada ? casos.filter((c) => c.estado === 'Abierto').reduce((s, c) => s + Object.values((c.datos || {}).recordProg || {}).filter((p, i, l) => !p.ambas || l.findIndex((o) => o.ambas === p.ambas) === i).length, 0) : 0;
          return l.length || n ? `<section class="tarjeta">
          <div class="tarjeta-cab"><h2>Recordatorios de cita${l.length ? ' por enviar' : ''}</h2><span class="sub">${n ? `<a href="#administracion/correos">${n} programado${n > 1 ? 's' : ''}: ver la cola</a>` : l.length}</span></div>
          <ul class="filas">${l.map(({ c, r }) => `<li class="fila"><div class="fila-texto"><a href="#caso/${h(c.id)}"><b>${h(c.cliente)}</b></a><small>${h(r.nombre)} ${h(cuandoCita_(r))}</small></div><button type="button" class="boton chico primario" data-recordar="${h(c.id)}" data-marca="${h(r.marca)}">Revisar y enviar</button></li>`).join('')}</ul>
        </section>` : '';
        })()}
        ${esAdmin(ajustes.rol) && porVerificar.length ? `<section class="tarjeta">
          <div class="tarjeta-cab"><h2>Pagos por verificar</h2><span class="sub">${porVerificar.length} esperando tu confirmación</span></div>
          <ul class="filas">${porVerificar.map((c) => { const p = persona(c.personaId), r = c.pagoReporte || {}; return `
            <a class="fila" href="#cotizacion/${c.id}">${avatar(p?.nombre)}
              <div class="fila-texto"><b>${h(p?.nombre || c.folio)} · ${h(c.folio)}</b><small>${dinero(+r.monto || 0)} · ${pagoVivo(c) ? h(c.pago.cuenta) : 'ref. ' + h(r.referencia || '—')} · ${h(r.por || '')}</small></div>
              ${etiqueta('Por verificar')}</a>`; }).join('')}</ul>
        </section>` : ''}
        <section class="tarjeta">
          <div class="tarjeta-cab"><h2>Casos: te tocan o van atrasados</h2><a class="sub" href="#casos">Ver todos</a></div>
          ${misCasos.length ? `<ul class="filas">${misCasos.map((c) => `
            <a class="fila" href="#caso/${c.id}">${avatar(c.cliente)}
              <div class="fila-texto"><b>${h(c.cliente)} · ${h(c.tramite)}</b><small>${c.paso + 1}/${c.pasos.length} · ${h(pasoDe(c).que)} · ${h(pasoDe(c).resp)}</small></div>
              ${pildoraLimite(c)}</a>`).join('')}</ul>`
            : `<div class="vacio">${ic('check')}<div>Ningún caso pendiente para ti.</div></div>`}
        </section>
        <section class="tarjeta">
          <div class="tarjeta-cab"><h2>Seguimientos</h2><span class="sub">Hoy y atrasados${proximos.length ? ` · ${proximos.length} en los próximos 3 días` : ''}</span></div>
          ${pendientes.length ? `<ul class="filas">${pendientes.map((p) => `
            <li class="fila clic" data-ir="#persona/${p.id}">${avatar(p.nombre)}
              <div class="fila-texto"><b>${h(p.nombre)}</b><small>${h(p.motivo || 'Sin motivo')} · ${h(p.origen)}</small></div>
              ${pildoraSeguimiento(p)} ${etiqueta(p.estado)}
              <div class="acciones">
                ${telDePersona(p) ? `<a class="boton icono chico" title="Abrir WhatsApp${contactoDe(p.nombre) ? ' del contacto' : ''}" target="_blank" rel="noopener" href="${linkWhatsApp(telDePersona(p))}">${ic('chat')}</a>` : ''}
                <button class="boton chico" data-posponer="${p.id}" title="Pasar a mañana">${ic('posponer')} Mañana</button>
              </div></li>`).join('')}</ul>`
            : `<div class="vacio">${ic('check')}<div>Sin pendientes. Buen trabajo.</div></div>`}
        </section>
        ${sinRespuesta.length ? `<section class="tarjeta">
          <div class="tarjeta-cab"><h2>Cotizaciones sin respuesta</h2><span class="sub">Enviadas hace ${DIAS_SIN_RESPUESTA} días o más sin seguimiento</span></div>
          <ul class="filas">${sinRespuesta.map((c) => { const p = persona(c.personaId); const n = (c.seguimientos || []).length; const msg = mensajeSeguimiento(c, p); return `
            <li class="fila clic" data-ir="#cotizacion/${c.id}">${avatar(p?.nombre)}
              <div class="fila-texto"><b>${h(c.folio)} · ${h(p?.nombre || '—')}</b><small>${c.enviadaEl ? `Enviada el ${fechaCorta(c.enviadaEl)}` : h(c.renglones.map((r) => r.nombre).join(', '))}${n ? ` · ${n} seguimiento${n > 1 ? 's' : ''}, el último ${fechaCorta(ultimoToque(c))}` : ''}${n >= 2 ? ' · ¿marcarlo como Perdido?' : ''}</small></div>
              <div class="fila-dato"><b>${dinero(totales(c).total)}</b><small>vence ${fechaCorta(sumarDias(c.fecha, c.vigenciaDias))}</small></div>
              <div class="acciones">
                ${telDePersona(p) ? `<a class="boton chico primario" data-seguir="${c.id}" target="_blank" rel="noopener" href="${linkWhatsApp(telDePersona(p), msg)}" title="Abre WhatsApp con el mensaje escrito y lo anota como seguimiento">${ic('chat')} Escribir</a>`
                  : `<button class="boton chico primario" data-seguir="${c.id}" data-copiar="${h(msg)}" title="Copia el mensaje y lo anota como seguimiento">${ic('copiar')} Copiar mensaje</button>`}
                <button class="boton chico" data-seguir="${c.id}" data-solo="1" title="Ya le di seguimiento por otro medio">${ic('check')} Ya</button>
              </div></li>`; }).join('')}</ul>
        </section>` : ''}
        <section class="tarjeta">
          <div class="tarjeta-cab"><h2>Cotizaciones que piden atención</h2><span class="sub">Por vencer en 2 días o vencidas</span></div>
          ${porVencer.length ? `<ul class="filas">${porVencer.map((c) => { const p = persona(c.personaId); return `
            <a class="fila" href="#cotizacion/${c.id}">${avatar(p?.nombre)}
              <div class="fila-texto"><b>${h(c.folio)} · ${h(p?.nombre || '—')}</b><small>${h(c.renglones.map((r) => r.nombre).join(', '))}</small></div>
              <div class="fila-dato"><b>${dinero(totales(c).total)}</b><small>vence ${fechaCorta(sumarDias(c.fecha, c.vigenciaDias))}</small></div>${etiqueta(estadoEfectivo(c))}</a>`; }).join('')}</ul>`
            : `<div class="vacio">${ic('cotizacion')}<div>Ninguna por ahora.</div></div>`}
        </section>
      </div>
      <div class="pila">
        <section class="tarjeta">
          <div class="tarjeta-cab"><h2>Embudo</h2><span class="sub">${personas.length} prospectos</span></div>
          <div class="tarjeta-cuerpo">
            <div class="embudo">${ESTADOS_CRM.map((e) => { const n = personas.filter((p) => p.estado === e).length; return n ? `<i style="width:${(n / total) * 100}%;background:${COLOR_ESTADO[e]}" title="${e}: ${n}"></i>` : ''; }).join('')}</div>
            <div class="leyenda">${ESTADOS_CRM.map((e) => `<span><i style="background:${COLOR_ESTADO[e]}"></i>${e} <b>${personas.filter((p) => p.estado === e).length}</b></span>`).join('')}</div>
          </div>
        </section>
        <section class="tarjeta">
          <div class="tarjeta-cab"><h2>Actividad reciente</h2><a class="sub" href="#ajustes">Ver todo</a></div>
          <ul class="linea-tiempo" style="padding-top:1rem">${hist.slice(0, 6).map((x) => `<li><small>${new Date(x.fecha).toLocaleString('es-MX', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} · ${h(x.quien)}</small>${h(x.que)}</li>`).join('')}</ul>
        </section>
      </div>
    </div>`;
  $$('[data-ir]').forEach((el) => el.addEventListener('click', (e) => { if (!e.target.closest('a,button')) location.hash = el.dataset.ir; }));
  $('#del-chatbot')?.addEventListener('click', capturarChatbot);
  $('#salud-descartar')?.addEventListener('click', descartarSalud);
  $$('[data-seguir]').forEach((b) => b.addEventListener('click', async () => {
    // el enlace de WhatsApp se abre solo (no se detiene); aquí se anota el seguimiento
    if (b.dataset.copiar) { try { await navigator.clipboard.writeText(b.dataset.copiar); toast('Mensaje copiado'); } catch { toast('No se pudo copiar', 'error'); } }
    try {
      const c = await Datos.obtener('cotizaciones', b.dataset.seguir);
      c.seguimientos = [...(c.seguimientos || []), hoyISO()];
      await Datos.guardar('cotizaciones', c, `Seguimiento de ${c.folio}`);
      if (b.dataset.solo) toast(`${c.folio}: seguimiento anotado`);
      render();
    } catch (e) { toast(e.message, 'error'); }
  }));
  $$('[data-posponer]').forEach((b) => b.addEventListener('click', async () => {
    const p = await Datos.obtener('personas', b.dataset.posponer);
    p.siguiente = sumarDias(hoyISO(), 1);
    await Datos.guardar('personas', p, `Pospuso seguimiento de ${p.nombre}`); toast(`${p.nombre.split(' ')[0]}: seguimiento mañana`); render();
  }));
}

// ---------- Prospectos (CRM) ----------
const ui = { crmVista: localStorage.getItem('tfms-ui-crm') || 'lista', crmEstado: 'Todos', crmOrden: localStorage.getItem('tfms-ui-crm-orden') || 'recientes', crmTexto: '', cotEstado: 'Abiertas', cotTexto: '', precioTexto: '' };
const normal = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
/** Búsqueda «en desorden» (la misma de Ctrl K, para todas las barras): cada palabra escrita debe aparecer, en cualquier orden,
 *  sin importar acentos ni mayúsculas y aunque sea solo un pedazo («per gar» encuentra «Garza Pérez»). Los números (WhatsApp, folios)
 *  también se comparan sin espacios, guiones ni «+52» cuando se escriben 4 dígitos o más. */
const consultaBusca = (q) => { const n = normal(q).trim(); return { n, pals: n.split(/\s+/).filter(Boolean), dig: /^[\d\s+\-().]+$/.test(n) ? n.replace(/\D/g, '') : '' }; }; // los dígitos sueltos solo cuentan si lo escrito es un número (si no, «M0071» encontraba «K0071»)
/** ¿El texto cumple la búsqueda? `q` puede ser lo escrito o ya un `consultaBusca`; con `yaNormal` el texto ya viene normalizado. */
const coincide = (texto, q, yaNormal) => {
  const c = typeof q === 'string' ? consultaBusca(q) : q;
  if (!c.pals.length) return true;
  const t = yaNormal ? String(texto || '') : normal(Array.isArray(texto) ? texto.join(' ') : texto);
  return c.pals.every((w) => t.includes(w)) || (c.dig.length >= 4 && t.replace(/\D/g, '').includes(c.dig));
};

async function vistaProspectos() {
  titulo(['Prospectos y contactos']);
  const [personas, cots] = await Promise.all([Datos.listar('personas'), Datos.listar('cotizaciones'), cargaContactos()]);
  const hoy = hoyISO();
  const activos = personas.filter((p) => !CERRADOS_CRM.includes(p.estado));
  const conteo = (e) => (e === 'Todos' ? personas.length : e === 'Activos' ? activos.length : personas.filter((p) => p.estado === e).length);
  /** Quienes nos escriben por otras personas, una vez cada uno. */
  const contactos = () => {
    const g = new Map();
    for (const c of CONTACTOS.values()) {
      const k = claveContacto(c.contacto); if (!k) continue;
      const x = g.get(k) || { clave: k, nombre: c.contacto, tel: '', de: [] };
      x.tel = x.tel || c.whatsapp || ''; x.de.push(c.solicitante); g.set(k, x);
    }
    return [...g.values()].sort((a, b) => a.nombre.localeCompare(b.nombre));
  };
  const valorAbierto = (pid) => cots.filter((c) => c.personaId === pid && ['Enviada', 'Aceptada'].includes(estadoEfectivo(c))).reduce((s, c) => s + totales(c).total, 0);

  main().innerHTML = `
    <div class="pagina-cab">
      <div><h1>Prospectos y contactos</h1><p>${activos.length} activos · ${activos.filter((p) => p.siguiente && p.siguiente <= hoy).length} con seguimiento pendiente</p></div>
      <div class="acciones">
        <div class="segmentos" id="cambiar-vista"><button data-v="lista">${ic('lista')} Lista</button><button data-v="tablero">${ic('tablero')} Tablero</button></div>
        <button class="boton" id="del-chatbot">${ic('chat')} Del chatbot</button>
        <a class="boton primario" href="#persona/nuevo">${ic('mas')} Nuevo prospecto</a>
      </div>
    </div>
    <div class="herramientas">
      <div class="campo-busqueda">${ic('buscar')}<input id="buscar" type="search" placeholder="Nombre, WhatsApp o correo" value="${h(ui.crmTexto)}"></div>
      <select id="orden-crm" aria-label="Ordenar la lista" style="width:auto">${[['recientes', 'Más recientes primero'], ['antiguos', 'Más antiguos primero'], ['seguimiento', 'Por fecha de seguimiento']].map(([v, t]) => `<option value="${v}"${ui.crmOrden === v ? ' selected' : ''}>${t}</option>`).join('')}</select>
      <div class="segmentos" id="filtro-estado" style="flex-wrap:wrap">${[...ESTADOS_CRM, 'Todos', 'Contactos'].map((e) => `<button data-e="${e}">${e} <small>${e === 'Contactos' ? contactos().length : conteo(e)}</small></button>`).join('')}</div>
    </div>
    <div id="contactos-crm"></div>
    <div id="contenido-crm"></div>`;

  const filtrados = () => {
    const t = consultaBusca(ui.crmTexto);
    return personas.filter((p) => coincide([p.nombre, empresaDe(null, p, personas)?.nombre, p.whatsapp, p.correo, textoBuscaContacto(p.nombre)].join(' '), t));
  };
  const motivoCrm = (p) => motivoContacto(p.nombre, [p.nombre, p.whatsapp, p.correo].join(' '), normal(ui.crmTexto));
  const topes = {}; // cuántas se muestran por columna (o en la lista); «Ver más» suma
  const tope = (k, base) => topes[k] || base;
  // Por fecha de registro; el mismo día desempata el folio (P10 es posterior a P9).
  const porRegistro = (a, b) => String(a.creado || '').localeCompare(String(b.creado || '')) || String(a.id).localeCompare(String(b.id), undefined, { numeric: true });
  const orden = (a, b) => (ui.crmOrden === 'antiguos' ? porRegistro(a, b)
    : ui.crmOrden === 'seguimiento' ? (a.siguiente || '9999').localeCompare(b.siguiente || '9999') || porRegistro(b, a)
    : porRegistro(b, a));
  /** La categoría «Contactos» los lista todos; en las demás, al buscar salen aparte los que no tienen ficha. */
  const pintaContactos = () => {
    const todos = ui.crmVista === 'lista' && ui.crmEstado === 'Contactos';
    const t = consultaBusca(ui.crmTexto), fichas = new Map(personas.map((p) => [claveContacto(p.nombre), p]));
    const lista = todos || ui.crmTexto.trim()
      ? contactos().filter((c) => (todos || !fichas.has(c.clave)) && coincide([c.nombre, c.tel, ...(todos ? c.de : [])].join(' '), t)) : [];
    const enlace = (n) => { const p = fichas.get(claveContacto(n)); return p ? `<a href="#persona/${p.id}">${h(n)}</a>` : h(n); };
    const ver = todos ? tope('contactos', 100) : 20;
    $('#contactos-crm').innerHTML = lista.length ? `<section class="tarjeta" style="margin-bottom:.7rem">
      <div class="tarjeta-cab"><h2>Contactos</h2><span class="sub">Nos escriben por otras personas; no son prospectos</span></div>
      <ul class="filas">${lista.slice(0, ver).map((c) => `<li class="fila">${avatar(c.nombre, 'chico')}<div class="fila-texto"><b>${enlace(c.nombre)}</b><small>Contacto de: ${c.de.map(enlace).join(' · ')}</small></div>${c.tel ? `<a class="boton chico" target="_blank" rel="noopener" href="${linkWhatsApp(c.tel)}">${ic('chat')} ${h(c.tel)}</a>` : ''}</li>`).join('')}</ul></section>
      ${todos && lista.length > ver ? `<div class="acciones" style="justify-content:center"><button type="button" class="boton chico fantasma" data-mas="contactos" data-base="100">Ver más (${lista.length - ver})</button></div>` : ''}`
      : todos ? `<section class="tarjeta"><div class="vacio">${ic('buscar')}<div>No hay contactos con ese filtro.</div></div></section>` : '';
  };
  const botonMas = (k, base, total) => (total > tope(k, base) ? `<button type="button" class="boton chico fantasma" data-mas="${h(k)}" data-base="${base}">Ver más (${total - tope(k, base)})</button>` : '');
  const pinta = () => {
    $$('#cambiar-vista button').forEach((b) => b.classList.toggle('activo', b.dataset.v === ui.crmVista));
    $('#filtro-estado').style.display = ui.crmVista === 'lista' ? '' : 'none';
    $('#orden-crm').style.display = ui.crmVista === 'lista' && ui.crmEstado === 'Contactos' ? 'none' : ''; // los contactos van por nombre
    $$('#filtro-estado button').forEach((b) => b.classList.toggle('activo', b.dataset.e === ui.crmEstado));
    const base = filtrados();
    pintaContactos();
    if (ui.crmVista === 'tablero') {
      $('#contenido-crm').innerHTML = `<div class="tablero">${ESTADOS_CRM.map((e) => { const col = base.filter((p) => p.estado === e).sort(orden);
        return `<div class="columna" data-estado="${e}"><div class="columna-cab">${etiqueta(e)}<small>${col.length}</small></div>
          ${col.slice(0, tope(e, 40)).map((p) => { const v = valorAbierto(p.id); return `<a class="ficha" draggable="true" data-id="${p.id}" href="#persona/${p.id}">
            <div class="ficha-cab">${avatar(p.nombre, 'chico')}<b>${h(p.nombre)}</b></div>${p.esEmpresa ? '<small class="tenue">Empresa</small>' : p.empresaId ? `<small class="tenue">${h(empresaDe(null, p, personas)?.nombre || '')}</small>` : ''}${motivoCrm(p) ? `<small class="tenue">${h(motivoCrm(p))}</small>` : ''}
            <div class="ficha-pie">${CERRADOS_CRM.includes(p.estado) ? '' : pildoraSeguimiento(p)}<span class="pildora">${h(p.origen)}</span>${v ? `<span class="pildora">${dinero(v)}</span>` : ''}</div></a>`; }).join('')}
          ${botonMas(e, 40, col.length)}
        </div>`; }).join('')}</div>
        <p class="tenue chico" style="margin-top:.6rem">Arrastra una tarjeta a otra columna para cambiar su estado.</p>`;
      conectarTablero();
    } else if (ui.crmEstado === 'Contactos') {
      $('#contenido-crm').innerHTML = '';
    } else {
      const lista = base.filter((p) => ui.crmEstado === 'Todos' || (ui.crmEstado === 'Activos' ? !CERRADOS_CRM.includes(p.estado) : p.estado === ui.crmEstado))
        .sort(orden);
      $('#contenido-crm').innerHTML = `<section class="tarjeta">${lista.length ? `<div class="tabla-envoltura"><table class="tabla-movil">
        <thead><tr><th>Persona</th><th>WhatsApp</th><th>Origen</th><th>Estado</th><th>Seguimiento</th></tr></thead><tbody>
        ${lista.slice(0, tope('lista', 100)).map((p) => `<tr class="clic" data-ir="#persona/${p.id}">
          <td><div class="persona-celda">${avatar(p.nombre)}<div><b>${h(p.nombre)}</b><small>${h([p.creado ? 'Registro: ' + fechaLarga(String(p.creado).slice(0, 10)) : '', p.esEmpresa ? 'Empresa' : empresaDe(null, p, personas)?.nombre, p.correo || 'Sin correo', motivoCrm(p)].filter(Boolean).join(' · '))}</small></div></div></td>
          <td class="ocultar-movil">${h(p.whatsapp)}</td><td class="ocultar-movil">${h(p.origen)}</td><td>${etiqueta(p.estado)}</td>
          <td class="ocultar-movil">${pildoraSeguimiento(p)} <span class="tenue chico">${h(p.motivo || '')}</span></td></tr>`).join('')}
        </tbody></table></div>` : `<div class="vacio">${ic('buscar')}<div>No hay prospectos con ese filtro.</div></div>`}</section>
        <div class="acciones" style="margin-top:.6rem;justify-content:center">${botonMas('lista', 100, lista.length)}</div>`;
      $$('#contenido-crm tr[data-ir]').forEach((tr) => tr.addEventListener('click', () => (location.hash = tr.dataset.ir)));
    }
  };
  const verMas = (e) => {
    const b = e.target.closest('[data-mas]'); if (!b) return;
    topes[b.dataset.mas] = tope(b.dataset.mas, +b.dataset.base) + 100; pinta();
  };
  $('#contenido-crm').addEventListener('click', verMas);
  $('#contactos-crm').addEventListener('click', verMas);
  function conectarTablero() {
    let arrastrado = null;
    $$('.ficha').forEach((f) => {
      f.addEventListener('dragstart', (e) => { arrastrado = f.dataset.id; f.classList.add('arrastrando'); e.dataTransfer.effectAllowed = 'move'; });
      f.addEventListener('dragend', () => f.classList.remove('arrastrando'));
    });
    $$('.columna').forEach((col) => {
      col.addEventListener('dragover', (e) => { e.preventDefault(); col.classList.add('sobre'); });
      col.addEventListener('dragleave', () => col.classList.remove('sobre'));
      col.addEventListener('drop', async (e) => {
        e.preventDefault(); col.classList.remove('sobre');
        const p = personas.find((x) => x.id === arrastrado); const estado = col.dataset.estado;
        if (!p || p.estado === estado) return;
        p.estado = estado; if (estado !== 'Prospecto') { p.siguiente = ''; p.motivo = ''; }
        await Datos.guardar('personas', p, `${p.nombre} pasó a ${estado}`); toast(`${p.nombre.split(" ")[0]} → ${estado}`); pinta();
      });
    });
  }
  $('#del-chatbot').addEventListener('click', capturarChatbot);
  $('#buscar').addEventListener('input', (e) => { ui.crmTexto = e.target.value; pinta(); });
  $$('#filtro-estado button').forEach((b) => b.addEventListener('click', () => { ui.crmEstado = b.dataset.e; pinta(); }));
  $('#orden-crm').addEventListener('change', (e) => { ui.crmOrden = e.target.value; localStorage.setItem('tfms-ui-crm-orden', ui.crmOrden); pinta(); });
  $$('#cambiar-vista button').forEach((b) => b.addEventListener('click', () => { ui.crmVista = b.dataset.v; localStorage.setItem('tfms-ui-crm', ui.crmVista); pinta(); }));
  pinta();
}

/** Al corregir el nombre en la ficha: lo lleva a los casos y, si tienen link, a Enlaces, Trámites, Respuestas, tableros y carpeta de Drive (opCambiaNombre). Devuelve un aviso solo si algo falló. */
async function propagaNombre(p, nombreNuevo, casosP) {
  const fallos = [], vistos = new Set(), quitaSufijo = (n) => String(n || '').replace(/\s*\(persona[^)]*\)\s*$/, '').trim();
  const viejo = claveContacto(p.nombre);
  for (const k of casosP) {
    if (claveContacto(quitaSufijo(k.cliente)) !== viejo) continue; // un caso de otra persona del grupo conserva su nombre
    const m = String((k.datos || {}).formLink || '').match(/[?&]t=([A-Za-z0-9]+)/), token = m ? m[1] : String(k.token || '');
    try {
      if (token && /^[a-f0-9]{40}$/.test(token)) { if (!vistos.has(token)) { vistos.add(token); const r = await Datos.operacion('opCambiaNombre', token, nombreNuevo); if (r && r.avisos && r.avisos.length) fallos.push(r.avisos.join('; ')); } }
      else { const suf = (String(k.cliente).match(/\s*\(persona[^)]*\)\s*$/) || [''])[0]; await Datos.guardar('casos', { ...k, cliente: nombreNuevo + suf }, `Cambió el nombre a ${nombreNuevo}`); }
    } catch (err) { fallos.push(err.message || String(err)); }
  }
  try { await Datos.refrescar(); } catch (_) {}
  return fallos.length ? 'Se guardó el prospecto, pero en sus casos/links: ' + fallos.join(' | ') : '';
}

async function vistaPersona(idCrudo, ajustes) {
  const [id, query] = String(idCrudo).split('?');
  const nuevo = id === 'nuevo';
  const p = nuevo ? { nombre: '', whatsapp: '', correo: '', origen: 'WhatsApp', estado: 'Prospecto', siguiente: hoyISO(), motivo: 'Primer contacto', notas: [], creado: hoyISO() } : await Datos.obtener('personas', id);
  if (!p) { titulo(['Prospectos', '#prospectos'], ['No encontrado']); main().innerHTML = `<div class="tarjeta vacio">${ic('personas')}<div>Ese prospecto no existe.</div></div>`; return; }
  titulo(['Prospectos', '#prospectos'], [nuevo ? 'Nuevo' : p.nombre]);
  const personas = await Datos.listar('personas');
  if (nuevo) p.empresaId = new URLSearchParams(query || '').get('empresa') || '';
  const porId = (x) => personas.find((q) => q.id === x);
  // En una empresa entra lo suyo y lo de su gente que quedó a nombre de ella.
  const suyo = (r) => r.personaId === id || (p.esEmpresa && empresaDe(r, porId(r.personaId), personas)?.id === id);
  const cots = nuevo ? [] : (await Datos.listar('cotizaciones')).filter(suyo);
  const todosK = nuevo ? [] : await Datos.listar('casos');
  const casosP = todosK.filter((k) => k.personaId === id || k.pagaId === id); // también los que cotizó para otra persona
  const casosE = p.esEmpresa ? todosK.filter(suyo) : [];
  const gente = p.esEmpresa ? personas.filter((q) => q.empresaId === id).sort((a, b) => a.nombre.localeCompare(b.nombre)) : [];
  const empresa = p.esEmpresa ? null : porId(p.empresaId);
  if (!nuevo) await cargaContactos();

  const formulario = `
    <form id="f-persona" class="tarjeta">
      <div class="tarjeta-cab"><h2>${nuevo ? 'Datos del prospecto' : 'Datos'}</h2></div>
      <div class="tarjeta-cuerpo rejilla">
        <label class="campo"><span>Tipo</span><select name="tipo"><option value="persona">Persona</option><option value="empresa" ${p.esEmpresa ? 'selected' : ''}>Empresa o agencia</option></select></label>
        <label class="campo" id="campo-empresa" ${p.esEmpresa ? 'style="display:none"' : ''}><span>Empresa o agencia (opcional)</span><input name="empresa" list="lista-empresas" autocomplete="off" value="${h(empresa?.nombre || '')}" placeholder="Escribe para buscar o crear">${opcionesEmpresa(personas)}</label>
        <label class="campo ancho"><span id="rotulo-nombre">${p.esEmpresa ? 'Nombre de la empresa' : 'Nombre completo'}</span><input name="nombre" required value="${h(p.nombre)}" ${nuevo ? 'autofocus' : ''}></label>
        <label class="campo" id="campo-preferido" ${p.esEmpresa ? 'style="display:none"' : ''}><span>Prefiere que le llamen (opcional)</span><input name="preferido" maxlength="40" autocomplete="off" value="${h(p.preferido || '')}" placeholder="Solo para saludos y mensajes"></label>
        <label class="campo"><span>WhatsApp</span><input name="whatsapp" inputmode="tel" pattern="[0-9 ]{10,14}" value="${h(p.whatsapp)}" placeholder="10 dígitos"></label>
        <label class="campo"><span>Correo</span><input name="correo" type="email" value="${h(p.correo)}" placeholder="nombre@correo.com"></label>
        <label class="campo"><span>Origen</span><select name="origen">${ORIGENES.map((o) => `<option ${o === p.origen ? 'selected' : ''}>${o}</option>`).join('')}</select></label>
        <label class="campo"><span>Estado</span><select name="estado">${ESTADOS_CRM.map((o) => `<option value="${o}" ${o === p.estado ? 'selected' : ''}>${o}</option>`).join('')}</select></label>
        <label class="campo"><span>Siguiente seguimiento</span><input name="siguiente" type="date" value="${h(p.siguiente)}"></label>
        <label class="campo"><span>Motivo</span><input name="motivo" value="${h(p.motivo)}" placeholder="Qué hay que hacer"></label>
        <div id="duplicado" class="ancho aviso-linea tono-ambar" hidden></div>
        <div class="ancho acciones" style="justify-content:flex-end">${nuevo ? '<a class="boton fantasma" href="#prospectos">Cancelar</a>' : ''}<button class="boton primario">${ic('check')} ${nuevo ? 'Crear prospecto' : 'Guardar cambios'}</button></div>
      </div>
    </form>`;

  if (nuevo) {
    main().innerHTML = `<div class="pagina-cab"><div><h1>Nuevo prospecto</h1><p>Captura lo mínimo; lo demás se completa después.</p></div></div><div style="max-width:760px">${formulario}</div>`;
  } else {
    const idx = ESTADOS_CRM.indexOf(p.estado);
    const eventos = [
      ...p.notas.map((n) => ({ fecha: n.fecha, html: h(n.texto), tipo: '' })),
      ...cots.map((c) => ({ fecha: c.fecha, html: `<a href="#cotizacion/${c.id}">${h(c.folio)}</a>${c.personaId !== id ? ` · ${h(porId(c.personaId)?.nombre || '')}` : ''} · ${dinero(totales(c).total)} ${etiqueta(estadoEfectivo(c))}`, tipo: 'cot' })),
      ...casosP.map((k) => ({ fecha: String(k.creado || '').slice(0, 10), html: `Caso <a href="#caso/${k.id}">${h(k.id)}</a>${k.personaId !== id ? ` · ${h(k.cliente)}` : ''} · ${h(k.tramite)} · ${k.estado === 'Abierto' ? `paso ${k.paso + 1}/${k.pasos.length}` : h(k.estado)}`, tipo: 'cot' })),
      { fecha: p.creado, html: `Se registró como prospecto (${h(p.origen)})`, tipo: '' },
    ].sort((a, b) => b.fecha.localeCompare(a.fecha));
    main().innerHTML = `
      <div class="pagina-cab">
        <div class="acciones"><a class="boton fantasma" href="#prospectos">${ic('atras')} Prospectos</a></div>
        <div class="acciones">
          ${telDePersona(p) ? `<a class="boton" target="_blank" rel="noopener" href="${linkWhatsApp(telDePersona(p))}">${ic('chat')} WhatsApp${contactoDe(p.nombre) ? ' del contacto' : ''}</a>` : ''}
          ${puedeCorreo(ajustes.rol) && Datos.operacionGuardada && p.nombre ? `<button type="button" class="boton" data-correo="${h(p.nombre)}">${ic('correo')} Correo</button>` : ''}
          <button type="button" class="boton" id="caso-nuevo-p">${ic('mas')} Nuevo caso</button>
          <a class="boton primario" href="#cotizacion/nueva?persona=${p.id}">${ic('mas')} Nueva cotización</a>
          ${esAdmin(ajustes.rol) ? `<button id="borrar" class="boton icono peligro" title="Borrar">${ic('basura')}</button>` : ''}
        </div>
      </div>
      <div class="columnas">
        <div class="pila">
          <section class="tarjeta">
            <div class="perfil">${avatar(p.nombre, 'grande')}
              <div><h1>${h(p.nombre)}</h1>
                <div class="contactos">
                  ${p.esEmpresa ? '<span class="pildora">Empresa</span>' : empresa ? `<a class="pildora" href="#persona/${empresa.id}">${ic('maletin')}${h(empresa.nombre)}</a>` : ''}
                  ${p.preferido ? `<span class="pildora">Prefiere: ${h(p.preferido)}</span>` : ''}
                  ${p.whatsapp ? `<span class="pildora">${ic('tel')}${h(p.whatsapp)}</span>` : ''}
                  ${p.correo ? `<span class="pildora">${ic('correo')}${h(p.correo)}</span>` : ''}
                  <span class="pildora">${ic('origen')}${h(p.origen)}</span>
                  <span class="pildora">${ic('calendario')}Desde ${fechaCorta(p.creado)}</span>
                </div></div></div>
            <div id="p-ct" style="margin-top:.7rem"></div>
            <div class="etapas">${ESTADOS_CRM.map((e, i) => `<button data-etapa="${e}" class="${e === p.estado ? 'actual' : ''} ${i < idx && p.estado !== 'Perdido' && e !== 'Perdido' ? 'pasada' : ''} ${e === 'Perdido' ? 'perdido' : ''}">${e}</button>`).join('')}</div>
          </section>
          ${p.esEmpresa ? `<section class="tarjeta">
            <div class="tarjeta-cab"><h2>Sus personas <small class="tenue">${gente.length}</small></h2><a class="boton chico" href="#persona/nuevo?empresa=${id}">${ic('mas')} Agregar persona</a></div>
            <ul class="filas">${gente.map((q) => `<li class="fila">${avatar(q.nombre, 'chico')}<div class="fila-texto"><a href="#persona/${q.id}"><b>${h(q.nombre)}</b></a><small>${h([q.whatsapp, q.estado].filter(Boolean).join(' · '))}</small></div></li>`).join('') || '<li class="fila"><span class="tenue">Todavía no hay nadie. Agrégalas aquí o elige esta empresa en su ficha.</span></li>'}</ul>
          </section>
          <section class="tarjeta">
            <div class="tarjeta-cab"><h2>Trámites <small class="tenue">${casosE.length}</small></h2></div>
            <ul class="filas">${casosE.map((k) => `<li class="fila"><div class="fila-texto"><a href="#caso/${h(k.id)}"><b>${h(k.cliente)}</b></a><small>${h(k.tramite)} · ${k.estado === 'Abierto' ? `paso ${k.paso + 1}/${k.pasos.length}: ${h(k.pasoActual || (k.pasos[k.paso] || {}).que || '')}` : h(k.estado)}</small></div></li>`).join('') || '<li class="fila"><span class="tenue">Sin trámites todavía.</span></li>'}</ul>
          </section>
          <section class="tarjeta">
            <div class="tarjeta-cab"><h2>Cotizaciones <small class="tenue">${cots.length}</small></h2>${cots.some((c) => c.estado === 'Pagada' && porCobrar(c) > 0) ? `<span class="pildora ambar">Por cobrar ${dinero(cots.filter((c) => c.estado === 'Pagada').reduce((s, c) => s + porCobrar(c), 0))}</span>` : ''}</div>
            <ul class="filas">${cots.map((c) => `<li class="fila"><div class="fila-texto"><a href="#cotizacion/${c.id}"><b>${h(c.folio)}</b></a><small>${h([porId(c.personaId)?.nombre, dinero(totales(c).total)].filter(Boolean).join(' · '))}</small></div>${etiqueta(estadoEfectivo(c))}</li>`).join('') || '<li class="fila"><span class="tenue">Sin cotizaciones todavía.</span></li>'}</ul>
          </section>` : ''}
          ${formulario}
        </div>
        <div class="pila pegajoso">
          <section class="tarjeta">
            <div class="tarjeta-cab"><h2>Actividad</h2><span class="sub">${p.notas.length} notas · ${cots.length} cotizaciones</span></div>
            <form id="f-nota" class="compositor"><input name="texto" placeholder="Escribe una nota y pulsa Enter" required><button class="boton primario icono" title="Agregar nota">${ic('enviar')}</button></form>
            <ul class="linea-tiempo">${eventos.map((ev) => `<li class="${ev.tipo}"><small>${fechaLarga(ev.fecha)}</small>${ev.html}</li>`).join('')}</ul>
          </section>
        </div>
      </div>`;
  }

  const tipo = $('#f-persona [name=tipo]');
  tipo.addEventListener('change', () => { const emp = tipo.value === 'empresa'; $('#campo-empresa').style.display = $('#campo-preferido').style.display = emp ? 'none' : ''; $('#rotulo-nombre').textContent = emp ? 'Nombre de la empresa' : 'Nombre completo'; });
  $('#f-persona').addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target));
    d.whatsapp = d.whatsapp.replace(/\D/g, '');
    const esEmpresa = d.tipo === 'empresa', nombreEmpresa = esEmpresa ? '' : d.empresa.trim();
    delete d.tipo; delete d.empresa;
    if (p.esEmpresa && !esEmpresa && gente.length) return toast(`Tiene ${gente.length} persona(s): quítales la empresa antes de cambiar el tipo.`, 'error');
    const otraE = nombreEmpresa ? await empresaPorNombre(nombreEmpresa, personas) : null;
    if (nombreEmpresa && !otraE) return;
    d.preferido = esEmpresa ? '' : d.preferido.trim();
    d.esEmpresa = esEmpresa; d.empresaId = otraE && otraE.id !== p.id ? otraE.id : '';
    // Una persona y su empresa pueden compartir WhatsApp o correo: no cuenta como duplicado.
    const otros = (await Datos.listar('personas')).filter((x) => x.id !== p.id && x.id !== d.empresaId && !(esEmpresa && x.empresaId === p.id) && ((d.whatsapp && x.whatsapp === d.whatsapp) || (d.correo && String(x.correo || '').toLowerCase() === d.correo.toLowerCase())));
    if (otros.length && !e.target.dataset.confirmado) {
      const dup = $('#duplicado'); dup.hidden = false;
      dup.innerHTML = `${ic('info')}<div>Ya existe alguien con ese WhatsApp o correo: ${otros.map((o) => `<a href="#persona/${o.id}"><b>${h(o.nombre)}</b></a>`).join(', ')}. Si de verdad es otra persona, pulsa Guardar otra vez.</div>`;
      e.target.dataset.confirmado = '1'; return;
    }
    if (d.estado !== 'Prospecto') { d.siguiente = ''; d.motivo = ''; }
    const g = await Datos.guardar('personas', { ...p, ...d }, `${nuevo ? 'Creó' : 'Editó'} prospecto ${d.nombre}`);
    const ctv = nuevo ? null : contactoDe(p.nombre);
    if (ctv && claveContacto(d.nombre) !== claveContacto(p.nombre)) { // el contacto se reconoce por el nombre: si cambia, se lleva con él
      try { await Datos.contactoGuardar({ solicitante: d.nombre, contacto: ctv.contacto, whatsapp: ctv.whatsapp, parentesco: ctv.parentesco }); await Datos.contactoGuardar({ solicitante: p.nombre, contacto: '' }); }
      catch (err) { toast('Se guardó el prospecto, pero no se pudo pasar su contacto al nombre nuevo: ' + err.message, 'error'); }
    }
    let avisoNombre = '';
    if (!nuevo && claveContacto(d.nombre) !== claveContacto(p.nombre)) avisoNombre = await propagaNombre(p, d.nombre, casosP);
    toast(avisoNombre || (nuevo ? 'Prospecto creado' : 'Cambios guardados'), avisoNombre ? 'error' : undefined);
    if (nuevo) location.hash = '#persona/' + g.id; else render();
  });
  if (nuevo) return;
  pintaContacto($('#p-ct'), p.nombre);
  $$('[data-etapa]').forEach((b) => b.addEventListener('click', async () => {
    const estado = b.dataset.etapa; if (estado === p.estado) return;
    p.estado = estado; if (estado !== 'Prospecto') { p.siguiente = ''; p.motivo = ''; }
    await Datos.guardar('personas', p, `${p.nombre} pasó a ${estado}`); toast(`Estado: ${estado}`); render();
  }));
  $('#caso-nuevo-p')?.addEventListener('click', () => nuevoCaso({ cliente: p.nombre, whatsapp: p.whatsapp }));
  $('#borrar')?.addEventListener('click', async () => {
    if (cots.length) { toast('Tiene cotizaciones: márcalo como Perdido en lugar de borrarlo.', 'error'); return; }
    if (!(await confirmar({ titulo: `¿Borrar a ${p.nombre}?`, texto: 'Se borra de la app. No se puede deshacer.', boton: 'Borrar', peligro: true }))) return;
    await Datos.borrar('personas', p.id, `Borró prospecto ${p.nombre}`); toast('Prospecto borrado'); location.hash = '#prospectos';
  });
  $('#f-nota').addEventListener('submit', async (e) => {
    e.preventDefault();
    p.notas.push({ fecha: hoyISO(), texto: e.target.texto.value.trim() });
    await Datos.guardar('personas', p, `Nota en ${p.nombre}`); toast('Nota agregada'); render();
  });
}

// ---------- Persona nueva desde una cotización (todavía no ha mandado nada) ----------
async function personaNueva(personas, empresaFija = '') {
  const d = await abrirDialogo(`
    <form class="dialogo-forma" id="f-pn">
      <div class="dialogo-cab"><h2>Persona nueva</h2><p>Se guarda en Prospectos y queda elegida en la cotización.</p></div>
      <div class="dialogo-cuerpo pila" style="gap:.8rem">
        <label class="campo"><span>Tipo</span><select name="tipo"><option value="persona">Persona</option><option value="empresa">Empresa o agencia</option></select></label>
        <label class="campo"><span>Nombre</span><input name="nombre" required maxlength="120" autocomplete="off"></label>
        <label class="campo"><span>Empresa o agencia (opcional, si es persona)</span><input name="empresa" list="lista-empresas" autocomplete="off" value="${h(empresaFija)}">${opcionesEmpresa(personas)}</label>
        <label class="campo"><span>WhatsApp (opcional)</span><input name="whatsapp" inputmode="tel" pattern="[0-9 ]{10,14}" title="10 dígitos" autocomplete="off"></label>
        <label class="campo"><span>Origen</span><select name="origen">${ORIGENES.map((o) => `<option ${o === 'WhatsApp' ? 'selected' : ''}>${o}</option>`).join('')}</select></label>
      </div>
      <div class="dialogo-pie"><button type="button" class="boton fantasma" data-cerrar>Cancelar</button><button type="submit" class="boton primario">Guardar</button></div>
    </form>`,
  (dlg, cerrar) => { $('[name=nombre]', dlg).focus(); $('#f-pn', dlg).addEventListener('submit', (e) => { e.preventDefault(); const x = e.target.elements; if (x.nombre.value.trim()) cerrar({ nombre: x.nombre.value.trim(), whatsapp: x.whatsapp.value.replace(/\D/g, ''), origen: x.origen.value, esEmpresa: x.tipo.value === 'empresa', empresa: x.empresa.value.trim() }); }); });
  if (!d) return null;
  const ya = personas.find((p) => (d.whatsapp && String(p.whatsapp || '').replace(/\D/g, '') === d.whatsapp) || normal(p.nombre) === normal(d.nombre));
  if (ya && (await confirmar({ titulo: 'Ya está registrada', texto: `Existe ${ya.nombre} con ese nombre o WhatsApp. ¿Usar ese registro?`, boton: 'Usar ese registro' }))) return ya;
  if (ya && !(await confirmar({ titulo: '¿Crear otra persona?', texto: `Quedarán dos registros parecidos a ${ya.nombre}.`, boton: 'Crear otra' }))) return null;
  const nombreEmpresa = d.esEmpresa ? '' : d.empresa; delete d.empresa;
  if (nombreEmpresa) { const e = await empresaPorNombre(nombreEmpresa, personas); if (!e) return null; d.empresaId = e.id; }
  try { return await Datos.guardar('personas', { ...d, correo: '', estado: 'Prospecto', siguiente: hoyISO(), motivo: 'Primer contacto', notas: [], creado: hoyISO() }, `Creó prospecto ${d.nombre}`); }
  catch (e) { toast(e.message, 'error'); return null; }
}

// ---------- Lead del chatbot: pegar la conversación ----------
const NUM_TFM = ['5661926021', '5526906088']; // el número de la página: nunca es el del cliente
const TEMAS_CHAT = [
  [/visa (americana|gringa|de (los )?(ee\.? ?uu|estados unidos|usa))|visa usa|\bb1\b|\bb2\b|embajada americana/, 'Visa americana'],
  [/adelant\w* (la |mi )?cita|cita (mas|más) (pronto|cercana)/, 'Adelanto de cita'],
  [/pasaporte/, 'Pasaporte mexicano'], [/china/, 'Visa China'], [/canad/, 'Canadá'], [/sentri/, 'SENTRI'],
  [/global entry/, 'Global Entry'], [/apec/, 'APEC'], [/tailandia/, 'Tailandia'], [/egipto/, 'Egipto'],
  [/vietnam/, 'Vietnam'], [/\bindia\b/, 'India'], [/reino unido|londres/, 'Reino Unido'],
];
/** Saca nombre, WhatsApp, correo y trámite de una conversación pegada. Lo que no encuentra queda vacío. */
function leerConversacion(texto) {
  const t = String(texto || '');
  const correo = (t.match(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g) || []).find((c) => !/tramitefacilmexico/i.test(c)) || '';
  const tels = (t.match(/\+?\d[\d\s().-]{8,}\d/g) || []).map((x) => x.replace(/\D/g, ''))
    .map((d) => (d.length === 10 ? d : (d.length === 12 && d.startsWith('52')) || (d.length === 13 && d.startsWith('521')) ? d.slice(-10) : ''))
    .filter((d) => d && !NUM_TFM.includes(d));
  const L = 'A-Za-zÁÉÍÓÚÜÑáéíóúüñ';
  const m = t.match(new RegExp(`(?:me llamo|mi nombre es|nombre(?: completo)?[ \\t]*[:：]|soy)[ \\t]+([${L}]+(?:[ \\t]+[${L}]+){0,4})`, 'i'));
  let nombre = '';
  if (m) {
    const corte = ['y', 'quiero', 'quisiera', 'necesito', 'me', 'mi', 'de', 'del', 'la', 'el', 'para', 'por', 'con', 'busco', 'tengo', 'estoy', 'es', 'les', 'hola', 'buen', 'buenas', 'buenos'];
    const ps = m[1].split(/\s+/); const fin = []; for (const p of ps) { if (fin.length && corte.includes(p.toLowerCase())) break; fin.push(p); }
    while (fin.length && corte.includes(fin[fin.length - 1].toLowerCase())) fin.pop();
    // «soy» solo cuenta si sigue un nombre con mayúscula («soy de Puebla» o «soy mexicano» no)
    if (fin.length && (!/^soy$/i.test(m[0].split(/\s/)[0]) || /^[A-ZÁÉÍÓÚÑ]/.test(fin[0])) && !corte.includes(fin[0].toLowerCase())) nombre = fin.map((p) => p[0].toUpperCase() + p.slice(1).toLowerCase()).join(' ');
  }
  const n = normal(t);
  const temas = TEMAS_CHAT.filter(([re]) => re.test(n)).map(([, x]) => x);
  return { nombre, whatsapp: tels[0] || '', correo, tramite: temas.slice(0, 2).join(', ') };
}

/** Diálogo «Lead del chatbot»: pegar, revisar y guardar. Si ya existe la persona, agrega la nota a su ficha. */
async function capturarChatbot() {
  const d = await abrirDialogo(`
    <form class="dialogo-forma" id="f-chat">
      <div class="dialogo-cab"><h2>Lead del chatbot</h2><p>Pega la conversación de TRAMI o los datos del lead. La app llena lo que encuentre; revísalo antes de guardar.</p></div>
      <div class="dialogo-cuerpo pila" style="gap:.8rem">
        <label class="campo"><span>Conversación</span><textarea name="texto" rows="6" placeholder="Pega aquí el chat completo"></textarea></label>
        <div class="rejilla">
          <label class="campo ancho"><span>Nombre</span><input name="nombre" maxlength="120" autocomplete="off" placeholder="Si no lo dijo, se guarda como «Chatbot: trámite»"></label>
          <label class="campo"><span>WhatsApp</span><input name="whatsapp" inputmode="tel" autocomplete="off" placeholder="10 dígitos"></label>
          <label class="campo"><span>Correo</span><input name="correo" type="email" autocomplete="off"></label>
          <label class="campo ancho"><span>Trámite que pidió</span><input name="tramite" maxlength="80" autocomplete="off"></label>
        </div>
      </div>
      <div class="dialogo-pie"><button type="button" class="boton fantasma" data-cerrar>Cancelar</button><button type="submit" class="boton primario">${ic('check')} Guardar</button></div>
    </form>`,
  (dlg, cerrar) => {
    const f = $('#f-chat', dlg); const x = f.elements; const tocado = {};
    ['nombre', 'whatsapp', 'correo', 'tramite'].forEach((k) => x[k].addEventListener('input', () => { tocado[k] = true; }));
    x.texto.addEventListener('input', () => { const r = leerConversacion(x.texto.value); for (const k in r) if (!tocado[k]) x[k].value = r[k]; });
    x.texto.focus();
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      const w = x.whatsapp.value.replace(/\D/g, '').slice(-10); const c = x.correo.value.trim();
      if (!w && !c) { toast('Sin WhatsApp ni correo no hay cómo contactarlo.', 'error'); x.whatsapp.focus(); return; }
      if (w && w.length !== 10) { toast('El WhatsApp debe tener 10 dígitos.', 'error'); x.whatsapp.focus(); return; }
      cerrar({ texto: x.texto.value, nombre: x.nombre.value.trim(), whatsapp: w, correo: c, tramite: x.tramite.value.trim() });
    });
  });
  if (!d) return;
  const hoy = hoyISO();
  const resumen = d.texto.replace(/\s+/g, ' ').trim();
  const nota = { fecha: hoy, texto: `Chatbot${d.tramite ? ` (${d.tramite})` : ''}: ${resumen ? (resumen.length > 700 ? resumen.slice(0, 700) + '…' : resumen) : 'dejó sus datos.'}` };
  const motivo = `Contactar (chatbot${d.tramite ? `: ${d.tramite}` : ''})`;
  try {
    const personas = await Datos.listar('personas');
    const ya = personas.find((p) => (d.whatsapp && String(p.whatsapp || '').replace(/\D/g, '').slice(-10) === d.whatsapp) || (d.correo && String(p.correo || '').toLowerCase() === d.correo.toLowerCase()));
    if (ya && (await confirmar({ titulo: 'Ya está registrada', texto: `${ya.nombre} (${ya.estado}) tiene ese WhatsApp o correo. ¿Agregar la conversación como nota en su ficha?`, boton: 'Agregar nota' }))) {
      const p = await Datos.obtener('personas', ya.id);
      p.notas = [...(p.notas || []), nota];
      if (p.estado === 'Prospecto') { p.siguiente = hoy; p.motivo = motivo; }
      await Datos.guardar('personas', p, `Nota del chatbot en ${p.nombre}`); toast('Nota agregada'); location.hash = '#persona/' + p.id; render(); return;
    }
    if (ya && !(await confirmar({ titulo: '¿Crear otra persona?', texto: `Quedarán dos registros con el mismo contacto que ${ya.nombre}.`, boton: 'Crear otra' }))) return;
    const g = await Datos.guardar('personas', { nombre: d.nombre || `Chatbot: ${d.tramite || 'sin nombre'}`, whatsapp: d.whatsapp, correo: d.correo, origen: 'Chatbot', estado: 'Prospecto', siguiente: hoy, motivo, notas: [nota], creado: hoy }, `Creó prospecto del chatbot ${d.nombre || d.whatsapp || d.correo}`);
    toast('Prospecto creado con seguimiento para hoy'); location.hash = '#persona/' + g.id;
  } catch (e) { toast(e.message, 'error'); }
}

// ---------- Cotizaciones ----------
/** Pide confirmar y borra una cotización (solo Roxana e Iván). Devuelve true si se borró. */
async function borrarCotizacion(c, persona, casos) {
  const suyos = casos.filter((k) => k.cotizacionId === c.id);
  const texto = `${persona?.nombre || 'Sin persona'} · ${dinero(totales(c).total)} · ${estadoEfectivo(c)}.${suyos.length ? ` Sus casos (${suyos.map((k) => k.id).join(', ')}) se conservan.` : ''} No se puede deshacer.`;
  if (!(await confirmar({ titulo: `¿Eliminar ${c.folio}?`, texto, boton: 'Eliminar', peligro: true }))) return false;
  try { await Datos.borrar('cotizaciones', c.id); toast(`${c.folio} eliminada`); return true; }
  catch (e) { toast(e.message, 'error'); return false; }
}

async function vistaCotizaciones(_, ajustes) {
  const puedeBorrar = esAdmin(ajustes.rol);
  titulo(['Cotizaciones']);
  const [cots, personas] = await Promise.all([Datos.listar('cotizaciones'), Datos.listar('personas'), cargaContactos()]);
  const persona = (id) => personas.find((p) => p.id === id);
  const abiertas = cots.filter((c) => ['Borrador', 'Enviada', 'Aceptada', 'Por verificar'].includes(estadoEfectivo(c)));
  const conteo = (e) => (e === 'Todas' ? cots.length : e === 'Abiertas' ? abiertas.length : cots.filter((c) => estadoEfectivo(c) === e).length);
  main().innerHTML = `
    <div class="pagina-cab">
      <div><h1>Cotizaciones</h1><p>${abiertas.length} abiertas · ${dinero(abiertas.reduce((s, c) => s + totales(c).total, 0))} en total</p></div>
      <a class="boton primario" href="#cotizacion/nueva">${ic('mas')} Nueva cotización</a>
    </div>
    <div class="herramientas">
      <div class="campo-busqueda">${ic('buscar')}<input id="buscar" type="search" placeholder="Folio, persona o trámite" value="${h(ui.cotTexto)}"></div>
      <div class="segmentos" id="filtro">${['Abiertas', ...ESTADOS_COT, 'Todas'].map((e) => `<button data-e="${e}">${e} <small>${conteo(e)}</small></button>`).join('')}</div>
    </div>
    <section class="tarjeta" id="tabla-cot"></section>`;
  const pinta = () => {
    $$('#filtro button').forEach((b) => b.classList.toggle('activo', b.dataset.e === ui.cotEstado));
    const t = consultaBusca(ui.cotTexto);
    const lista = cots.filter((c) => { const e = estadoEfectivo(c); return ui.cotEstado === 'Todas' || (ui.cotEstado === 'Abiertas' ? ['Borrador', 'Enviada', 'Aceptada', 'Por verificar'].includes(e) : e === ui.cotEstado); })
      .filter((c) => coincide([c.folio, conEmpresa(c, persona(c.personaId), personas), textoBuscaContacto(persona(c.personaId)?.nombre), ...c.renglones.map((r) => r.nombre)].join(' '), t))
      .sort((a, b) => b.fecha.localeCompare(a.fecha) || b.folio.localeCompare(a.folio));
    $('#tabla-cot').innerHTML = lista.length ? `<div class="tabla-envoltura"><table class="tabla-movil"><thead><tr><th>Folio</th><th>Persona</th><th>Trámites</th><th class="num">Honorarios</th><th>Estado</th><th>Vigencia</th>${puedeBorrar ? '<th></th>' : ''}</tr></thead><tbody>
      ${lista.map((c) => { const p = persona(c.personaId); const ef = estadoEfectivo(c); const vence = sumarDias(c.fecha, c.vigenciaDias);
        return `<tr class="clic" data-ir="#cotizacion/${c.id}">
          <td><b>${h(c.folio)}</b><br><small class="tenue">${fechaLarga(c.fecha)}</small></td>
          <td><div class="persona-celda">${avatar(p?.nombre, 'chico')}<span>${h(conEmpresa(c, p, personas) || '—')}${p ? (() => { const m = motivoContacto(p.nombre, [c.folio, p.nombre, ...c.renglones.map((r) => r.nombre)].join(' '), t); return m ? `<br><small class="tenue">${h(m)}</small>` : ''; })() : ''}</span></div></td>
          <td class="ocultar-movil">${h(c.renglones.map((r) => `${r.nombre}${r.personas > 1 ? ` ×${r.personas}` : ''}`).join(', '))}</td>
          <td class="num"><b>${dinero(totales(c).total)}</b></td><td>${etiqueta(ef)}${porCobrar(c) > 0 && c.estado === 'Pagada' ? `<br><small class="tenue">Faltan ${dinero(porCobrar(c))}</small>` : ''}</td>
          <td class="ocultar-movil">${['Borrador', 'Enviada'].includes(ef) ? `<span class="pildora ${difDias(vence) <= 2 ? 'ambar' : ''}">${ic('reloj')}${relativo(vence)}</span>` : ef === 'Vencida' ? `<span class="pildora rojo">${ic('reloj')}Venció ${fechaCorta(vence)}</span>` : '<span class="tenue chico">—</span>'}</td>${puedeBorrar ? `<td><button type="button" class="boton icono chico peligro" data-borrar="${c.id}" title="Eliminar ${h(c.folio)}" aria-label="Eliminar ${h(c.folio)}">${ic('basura')}</button></td>` : ''}</tr>`; }).join('')}
      </tbody></table></div>` : `<div class="vacio">${ic('cotizacion')}<div>No hay cotizaciones con ese filtro.</div></div>`;
    $$('#tabla-cot tr[data-ir]').forEach((tr) => tr.addEventListener('click', () => (location.hash = tr.dataset.ir)));
    $$('#tabla-cot [data-borrar]').forEach((b) => b.addEventListener('click', async (e) => {
      e.stopPropagation(); // no abre la cotización
      const c = cots.find((x) => x.id === b.dataset.borrar);
      if (await borrarCotizacion(c, persona(c.personaId), await Datos.listar('casos'))) render();
    }));
  };
  $('#buscar').addEventListener('input', (e) => { ui.cotTexto = e.target.value; pinta(); });
  $$('#filtro button').forEach((b) => b.addEventListener('click', () => { ui.cotEstado = b.dataset.e; pinta(); }));
  pinta();
}

/** Hoja del PDF de una cotización (se imprime; en Ajustes se muestra como vista previa). */
/** Importe con letra, como en las facturas mexicanas: «(MIL NOVECIENTOS CATORCE PESOS 00/100 M.N.)». */
function importeConLetra(n) {
  const U = ['', 'UN', 'DOS', 'TRES', 'CUATRO', 'CINCO', 'SEIS', 'SIETE', 'OCHO', 'NUEVE', 'DIEZ', 'ONCE', 'DOCE', 'TRECE', 'CATORCE', 'QUINCE', 'DIECISÉIS', 'DIECISIETE', 'DIECIOCHO', 'DIECINUEVE', 'VEINTE', 'VEINTIÚN', 'VEINTIDÓS', 'VEINTITRÉS', 'VEINTICUATRO', 'VEINTICINCO', 'VEINTISÉIS', 'VEINTISIETE', 'VEINTIOCHO', 'VEINTINUEVE'];
  const D = ['', '', '', 'TREINTA', 'CUARENTA', 'CINCUENTA', 'SESENTA', 'SETENTA', 'OCHENTA', 'NOVENTA'];
  const C = ['', 'CIENTO', 'DOSCIENTOS', 'TRESCIENTOS', 'CUATROCIENTOS', 'QUINIENTOS', 'SEISCIENTOS', 'SETECIENTOS', 'OCHOCIENTOS', 'NOVECIENTOS'];
  const cientos = (x) => {
    if (x === 100) return 'CIEN';
    const r = x % 100, dec = r < 30 ? U[r] : D[Math.floor(r / 10)] + (r % 10 ? ' Y ' + U[r % 10] : '');
    return [C[Math.floor(x / 100)], dec].filter(Boolean).join(' ');
  };
  const centavosTot = Math.round((+n || 0) * 100), entero = Math.floor(centavosTot / 100), centavos = centavosTot % 100;
  const millones = Math.floor(entero / 1e6), miles = Math.floor(entero / 1000) % 1000, resto = entero % 1000;
  const partes = [];
  if (millones) partes.push(millones === 1 ? 'UN MILLÓN' : cientos(millones) + ' MILLONES');
  if (miles) partes.push(miles === 1 ? 'MIL' : cientos(miles) + ' MIL');
  if (resto) partes.push(cientos(resto));
  const letras = partes.join(' ') || 'CERO';
  return `(${letras} ${millones && !miles && !resto ? 'DE ' : ''}${entero === 1 ? 'PESO' : 'PESOS'} ${String(centavos).padStart(2, '0')}/100 M.N.)`;
}
/** Conceptos como los pide una factura: cantidad, unidad, descripción, precio unitario e importe. Cada extra y el envío van aparte. */
function conceptosDe(c, t) {
  const l = [];
  for (const r of c.renglones) {
    const personas = `${r.personas} ${r.personas === 1 ? 'persona' : 'personas'}`;
    if (r.libre) { l.push({ cantidad: r.personas, unidad: r.unidad, descripcion: r.nombre, detalle: '', unitario: r.honorarios }); continue; }
    l.push({ cantidad: r.personas, descripcion: `Servicio de gestoría: ${r.nombre}`, detalle: [`Para ${personas}.`, r.nota, r.incluida ? 'Pago oficial incluido.' : r.oficial ? `Pago oficial aparte: ${dinero(r.oficial, r.moneda)} por persona.` : 'Pago oficial por confirmar.'].filter(Boolean).join(' '), unitario: r.honorarios });
    for (const e of r.extras) l.push({ cantidad: e.cantidad * r.personas, descripcion: `${e.nombre}: ${r.nombre}`, detalle: e.cantidad > 1 ? `${e.cantidad} por persona, ${personas}.` : `Para ${personas}.`, unitario: e.monto });
  }
  if (t.envio) l.push({ cantidad: 1, descripcion: 'Gastos de envío', detalle: 'Envío de documentos.', unitario: t.envio });
  return l.map((x) => ({ ...x, unidad: x.unidad || 'Servicio (E48)', importe: x.cantidad * x.unitario }));
}
function htmlPdf(c, persona, t, datosPago, emisor) { // emisor: datos fiscales (ajuste emisorFiscal; no van en el código, el repo de la página es público)
    const pago = String(datosPago || '').trim();
    const vence = fechaLarga(sumarDias(c.fecha, c.vigenciaDias));
    const nPers = c.renglones.reduce((s, r) => s + r.personas, 0);
    return `
    <div class="solo-imprimir pdf">
      <div class="pdf-cab">
        <div class="pdf-marca"><img class="marca-logo" src="logo.png" alt=""><div><b>Trámite Fácil México</b><span>Tu trámite migratorio en manos expertas</span></div></div>
        <div class="pdf-folio"><small>Cotización</small><b>${h(c.folio)}</b></div>
      </div>
      ${c.iva && emisor && emisor.rfc ? `<p class="pdf-emisor"><b>Emisor: ${h(emisor.nombre)}</b> · RFC ${h(emisor.rfc)} · C.P. ${h(emisor.cp)}<br>Régimen fiscal: ${h(emisor.regimen)}</p>` : ''}
      <div class="pdf-datos">
        <div class="pdf-dato"><small>Para</small><b>${h((c.empresa && persona && !persona.esEmpresa ? `${c.empresa}, ${persona.nombre}` : persona?.nombre) || '—')}</b>${[persona?.whatsapp, persona?.correo].filter(Boolean).map((x) => `<span>${h(x)}</span>`).join('')}</div>
        <div class="pdf-dato"><small>Fecha</small><b>${fechaLarga(c.fecha)}</b></div>
        <div class="pdf-dato"><small>Vigente hasta</small><b>${vence}</b></div>
      </div>
      <table class="pdf-tabla"><thead><tr><th class="num">Cantidad</th><th>Unidad</th><th>Descripción</th><th class="num">Precio unitario</th><th class="num">Importe</th></tr></thead><tbody>
        ${conceptosDe(c, t).map((x) => `<tr><td class="num">${x.cantidad}</td><td>${h(x.unidad)}</td><td><b>${h(x.descripcion)}</b><small>${h(x.detalle)}</small></td><td class="num">${dinero(x.unitario)}</td><td class="num">${dinero(x.importe)}</td></tr>`).join('')}
      </tbody></table>
      <div class="pdf-resumen">
        <div class="pdf-pago">
          <h3>Forma de pago</h3>
          ${pago ? `<p>${t.envio ? 'Honorarios y envío' : 'Honorarios'} por transferencia bancaria:</p><div class="pdf-pago-datos">${h(pago)}</div>` : `<p>${t.envio ? 'Honorarios y envío' : 'Honorarios'} por transferencia bancaria. Te enviamos los datos al confirmar.</p>`}
        </div>
        <div class="pdf-totales">
          <div><span>Subtotal</span><span>${dinero(t.honorarios + t.envio)}</span></div>
          ${c.descuento ? `<div><span>Descuento</span><span>−${dinero(c.descuento)}</span></div>` : ''}
          ${c.iva ? `<div><span>IVA trasladado (16%)</span><span>${dinero(t.iva)}</span></div>` : ''}
          <div class="grande"><span>Total${c.iva ? ' (IVA incluido)' : ''}</span><span>${dinero(t.total)}</span></div>
          <p class="pdf-letra">${importeConLetra(t.total)}</p>
          ${Object.entries(t.oficiales).map(([m, v]) => `<div class="oficial"><span>Pago oficial aparte (${m})</span><span>${dinero(v, m)}</span></div>`).join('')}
        </div>
      </div>
      ${c.iva ? `<div class="pdf-factura">
        <h3>¿Necesitas factura (CFDI 4.0)?</h3>
        <p>Envíanos tu Constancia de Situación Fiscal o estos datos: RFC, nombre o razón social, código postal del domicilio fiscal, régimen fiscal, uso del CFDI y correo para recibirla.</p>
        <p>Moneda: MXN · Forma de pago: transferencia electrónica de fondos · Método de pago: pago en una sola exhibición (PUE) o pago en parcialidades o diferido (PPD).</p>
      </div>` : ''}
      <ul class="pdf-condiciones">
        ${c.conNota && String(c.notaPdf || '').trim() ? `<li style="white-space:pre-line">${h(String(c.notaPdf).trim())}</li>` : ''}
        <li>Los pagos oficiales se hacen directo a la autoridad correspondiente y no forman parte de nuestros honorarios.</li>
        ${t.porConfirmar ? '<li>Hay una tarifa oficial por confirmar; te la decimos antes de que pagues.</li>' : ''}
        <li>Precios en pesos mexicanos, válidos hasta el ${vence}.${c.iva ? '' : ' No incluyen IVA; si requieres factura se agrega el 16%.'}</li>
        <li>Esta cotización no es un comprobante fiscal.</li>
      </ul>
      <div class="pdf-pie"><b>Trámite Fácil México</b><span>WhatsApp +52 56 6192 6021</span><span>facturacion@tramitefacilmexico.com</span></div>
      ${Datos.modo === 'local' ? '<p class="pdf-prueba">Documento de prueba con datos ficticios.</p>' : ''}
    </div>`;
  }

// ---- PDF de la cotización como archivo (para adjuntarlo al correo) ----
// Se «fotografía» la misma hoja que se imprime (htmlPdf), así sale igual que con el botón PDF.
const HTML2CANVAS_URL = 'https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js';
const HTML2CANVAS_SRI = 'sha384-ZZ1pncU3bQe8y31yfZdMFdSpttDoPmOZg2wguVK9almUodir1PghgT0eY7Mrty8H';
let cargandoH2c = null;
function cargarHtml2canvas() {
  if (window.html2canvas) return Promise.resolve(window.html2canvas);
  return cargandoH2c || (cargandoH2c = new Promise((ok, mal) => {
    const s = document.createElement('script');
    s.src = HTML2CANVAS_URL; s.integrity = HTML2CANVAS_SRI; s.crossOrigin = 'anonymous';
    s.onload = () => ok(window.html2canvas);
    s.onerror = () => { cargandoH2c = null; mal(new Error('No se pudo preparar el PDF. Revisa tu conexión a internet.')); };
    document.head.appendChild(s);
  }));
}
/** Devuelve { nombre, bytes } con el PDF (tamaño carta) de una cotización guardada. */
async function pdfCotizacion(c, persona, ajustes) {
  const [h2c, PDFLib] = await Promise.all([cargarHtml2canvas(), cargarPdfLib()]);
  const caja = document.createElement('div');
  caja.style.cssText = 'position:fixed;left:-10000px;top:0;width:215.9mm';
  caja.innerHTML = htmlPdf(c, persona, totales(c), ajustes.datosPago, ajustes.emisorFiscal).replace('class="solo-imprimir pdf"', 'class="pdf pdf-archivo"');
  document.body.appendChild(caja);
  try {
    const hoja = caja.firstElementChild;
    await Promise.all([...hoja.querySelectorAll('img')].map((i) => i.decode().catch(() => {})));
    // La clase pdf-archivo no tiene reglas de pantalla chica: en el celular sale igual que en computadora.
    const lienzo = await h2c(hoja, { scale: 2, backgroundColor: '#ffffff', windowWidth: 1200, logging: false });
    const doc = await PDFLib.PDFDocument.create();
    const ANCHO = 612, ALTO = 792; // carta, en puntos
    const altoHoja = Math.floor(lienzo.width * ALTO / ANCHO);
    // Dónde se puede cortar sin partir un renglón (por si la cotización ocupa más de una hoja).
    const arriba = hoja.getBoundingClientRect().top, k = lienzo.width / hoja.getBoundingClientRect().width;
    const cortes = [...hoja.querySelectorAll('.pdf-tabla tr, .pdf-resumen, .pdf-factura, .pdf-condiciones li, .pdf-pie')].map((e) => Math.floor((e.getBoundingClientRect().top - arriba) * k - 6));
    for (let y = 0; y < lienzo.height - 4;) {
      let fin = Math.min(y + altoHoja, lienzo.height);
      if (fin < lienzo.height) { const corte = Math.max(0, ...cortes.filter((x) => x > y + altoHoja / 2 && x <= fin)); if (corte) fin = corte; }
      const trozo = document.createElement('canvas');
      trozo.width = lienzo.width; trozo.height = fin - y;
      trozo.getContext('2d').drawImage(lienzo, 0, y, lienzo.width, fin - y, 0, 0, lienzo.width, fin - y);
      const jpg = await doc.embedJpg(trozo.toDataURL('image/jpeg', 0.9));
      const alto = ANCHO * trozo.height / trozo.width;
      doc.addPage([ANCHO, ALTO]).drawImage(jpg, { x: 0, y: ALTO - alto, width: ANCHO, height: alto });
      y = fin;
    }
    const nombre = `Cotización ${c.folio} ${persona?.nombre || ''}`.replace(/[\\/:*?"<>|\r\n]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120) + '.pdf';
    return { nombre, bytes: await doc.save() };
  } finally { caja.remove(); }
}

async function vistaCotizacion(idCrudo, ajustes) {
  const [id, query] = String(idCrudo).split('?');
  const puedePrecios = esAdmin(ajustes.rol);
  const [personas, tramites, extras, todosCasos] = await Promise.all([Datos.listar('personas'), Datos.listar('tramites'), Datos.listar('extras'), Datos.listar('casos'), cargaContactos()]);
  let c;
  if (id === 'nueva') {
    const pid = new URLSearchParams(query || '').get('persona') || '';
    c = { folio: 'Nueva cotización', personaId: pid, fecha: hoyISO(), vigenciaDias: ajustes.vigenciaDias, estado: 'Borrador', renglones: [], descuento: 0, notas: '', iva: false, conNota: false, notaPdf: '' };
  } else {
    c = await Datos.obtener('cotizaciones', id);
    if (!c) { titulo(['Cotizaciones', '#cotizaciones'], ['No encontrada']); main().innerHTML = `<div class="tarjeta vacio">${ic('cotizacion')}<div>Esa cotización no existe.</div></div>`; return; }
  }
  titulo(['Cotizaciones', '#cotizaciones'], [c.folio]);
  const editable = c.estado === 'Borrador';
  const dis = editable ? '' : 'disabled';
  // Ya enviada o aceptada: el cliente puede pedir cambios; al hacerlos regresa a borrador. Con pago avisado o registrado, no.
  const puedeModificar = () => !!c.id && ['Enviada', 'Aceptada'].includes(c.estado) && !(c.cobros || []).length && c.pago?.estado !== 'En revisión';
  const puedeQuitar = () => puedeModificar() && c.renglones.length > 1;
  async function aBorrador(titulo, boton, renglones, hecho, aviso, peligro = false) {
    const texto = `La cotización ${c.folio} volverá a borrador para que la revises y la envíes de nuevo.${pagoVivo(c) ? ' El link de pago actual se cancelará.' : ''}`;
    if (!(await confirmar({ titulo, texto, boton, peligro }))) return;
    try {
      c = await Datos.guardar('cotizaciones', { ...c, estado: 'Borrador', renglones }, `${c.folio}: ${hecho}`);
      toast(aviso); render();
    } catch (e) { toast(e.message, 'error'); }
  }
  let plantillas = ajustes.notaPlantillas || [];
  let deAdmin = [], pnQ = ''; // las de Administración → Plantillas

  const pasos = (ef) => {
    const orden = ['Borrador', 'Enviada', 'Aceptada', 'Por verificar', 'Pagada'];
    const i = ef === 'Vencida' ? 1 : orden.indexOf(ef);
    return `<div class="pasos">${orden.map((o, k) => `<div class="paso ${k < i || ef === 'Pagada' ? 'hecho' : ''} ${k === i && ef !== 'Pagada' ? (ef === 'Vencida' ? 'actual vencida' : 'actual') : ''}"><i>${k < i || ef === 'Pagada' ? ic('check') : ''}</i>${ef === 'Vencida' && k === 1 ? 'Vencida' : o}</div>`).join('')}</div>`;
  };
  // El mensaje para el cliente va justo abajo del link de pago; si no hay link a la vista, en su propia tarjeta.
  const conLinkArriba = (ef) => conLinkDePago() && ['Enviada', 'Aceptada', 'Pagada'].includes(ef) && (ef !== 'Pagada' || porCobrar(c) > 0) && !!htmlLinkPago(c);
  /** Deja en la cotización el nombre de su empresa, para el PDF y los mensajes. */
  const ponEmpresa = () => { const e = empresaDe(c, personas.find((p) => p.id === c.personaId), personas); c.empresa = e ? e.nombre : ''; };
  const htmlMensajePago = () => {
    const persona = personas.find((p) => p.id === c.personaId), texto = mensajePago(c, persona, ajustes), tel = telDePersona(persona);
    return `<div class="tarjeta-cab"><h2>${c.pago.estado === 'Activo' ? 'Mensaje de WhatsApp' : 'Avísale por WhatsApp'}</h2><a class="sub" href="#administracion/pago">Editar plantilla</a></div>
      <div class="tarjeta-cuerpo">
        ${mensajePlegable('pago', 'Mensaje para el cliente', texto, `<textarea id="msg" class="pago-msg" rows="12" aria-label="Mensaje para el cliente">${h(texto)}</textarea>`)}
        <div class="acciones" style="margin-top:.8rem">
          ${tel ? `<a class="boton primario" id="pg-wa" target="_blank" rel="noopener" href="${h(linkWhatsApp(tel, texto))}">${ic('chat')} Abrir en WhatsApp</a>` : ''}
          <button id="copiar" class="boton">${ic('copiar')} Copiar</button>
        </div>
        <p class="tenue chico" style="margin:.6rem 0 0">Puedes ajustarlo solo para este cliente. Abrir WhatsApp no envía nada: el texto solo queda escrito.</p>
      </div>`;
  };
  const botonesEstado = (ef) => {
    const b = [], conLink = conLinkDePago(), vivo = pagoVivo(c);
    if (conLink && editable) b.push(`<button type="button" class="boton primario bloque" id="pg-crear">${ic('enviar')} Enviar y crear link de pago</button>`);
    if (conLink && ['Enviada', 'Aceptada'].includes(ef)) b.push(vivo ? htmlLinkPago(c) : `<button type="button" class="boton primario bloque" id="pg-crear">${ic('dinero')} Crear link de pago</button>`);
    if (conLink && ef === 'Pagada' && porCobrar(c) > 0) b.push(vivo ? htmlLinkPago(c) : `<button type="button" class="boton primario bloque" id="pg-crear">${ic('dinero')} Cobrar lo que falta</button>`);
    if (conLink && vivo && ef === 'Pagada' && puedePrecios) b.push(`<button type="button" class="boton exito bloque" id="pg-si">${ic('dinero')} Confirmar pago</button>`);
    if (editable) b.push(`<button id="guardar" class="boton ${c.id || conLink ? '' : 'primario'} bloque">${ic('check')} ${c.id ? 'Guardar borrador' : 'Crear cotización'}</button>`);
    if (c.id && ef === 'Borrador') b.push(`<button class="boton ${conLink ? 'fantasma' : 'primario'} bloque" data-estado="Enviada">${ic('enviar')} ${conLink ? 'Marcar como enviada, sin link' : 'Marcar como enviada'}</button>`);
    if (ef === 'Enviada') b.push(`<button class="boton ${conLink ? '' : 'primario'} bloque" data-estado="Aceptada">${ic('check')} El cliente aceptó</button>`, `<button class="boton fantasma bloque" data-estado="Borrador">Volver a borrador</button>`);
    if (ef === 'Aceptada') b.push(puedePrecios
      ? vivo ? `<button type="button" class="boton exito bloque" id="pg-si">${ic('dinero')} Confirmar pago</button>` : `<button class="boton exito bloque" data-estado="Pagada">${ic('dinero')} Registrar pago</button>`
      : `<button class="boton exito bloque" data-estado="Por verificar">${ic('dinero')} Pago por verificar</button>`);
    if (ef === 'Por verificar' && vivo) b.push(htmlPorVerificar(c, puedePrecios));
    else if (ef === 'Por verificar') {
      const r = c.pagoReporte || {};
      b.push(`<div class="aviso-linea tono-ambar">${ic('info')}<div>${h(r.por || 'Alguien')} reportó ${dinero(+r.monto || 0)} · ref. ${h(r.referencia || '—')}. ${puedePrecios ? 'Revisa la transferencia y confírmala.' : 'Esperando que Roxana o Iván lo confirmen.'}</div></div>`);
      if (puedePrecios) b.push(`<button class="boton exito bloque" data-estado="Pagada">${ic('dinero')} Confirmar pago</button>`, `<button class="boton fantasma bloque" data-estado="Aceptada">No llegó: volver a Aceptada</button>`);
    }
    if (ef === 'Vencida') b.push(`<button id="renovar" class="boton primario bloque">${ic('renovar')} Renovar con precios de hoy</button>`);
    if (editable && c.id) b.push(`<button id="precios-hoy" class="boton fantasma bloque">${ic('renovar')} Actualizar a precios de hoy</button>`);
    if (c.id && conLinkArriba(ef) && claveMensajePago(c)) b.splice(b.indexOf(htmlLinkPago(c)) + 1, 0, `<div class="pago-link pago-mensaje">${htmlMensajePago()}</div>`);
    return b.join('');
  };

  const pinta = () => {
    ponEmpresa();
    const ef = estadoEfectivo(c); const t = totales(c); const persona = personas.find((p) => p.id === c.personaId);
    const suEmpresa = persona && !persona.esEmpresa ? personas.find((p) => p.id === persona.empresaId && p.esEmpresa) : null;
    const porPoner = !!persona && c.renglones.some((r) => !r.libre);
    const casosDeCot = todosCasos.filter((k) => k.cotizacionId === c.id);
    const vence = sumarDias(c.fecha, c.vigenciaDias);
    main().innerHTML = `
    <div class="pantalla">
      <div class="pagina-cab">
        <div><h1>${h(c.folio)} ${etiqueta(ef)}</h1><p>${persona ? `Para <a href="#persona/${persona.id}">${h(conEmpresa(c, persona, personas))}</a> · ` : ''}${fechaLarga(c.fecha)} · vence ${fechaLarga(vence)}</p></div>
        <div class="acciones"><a class="boton fantasma" href="#cotizaciones">${ic('atras')} Cotizaciones</a>${c.id ? `<button id="imprimir" class="boton">${ic('imprimir')} PDF</button>${puedeCorreo(ajustes.rol) && Datos.operacionGuardada ? `<button type="button" id="cot-correo" class="boton">${ic('correo')} Correo</button>` : ''}${c.id && puedePrecios ? `<button type="button" id="borrar-cot" class="boton icono peligro" title="Eliminar cotización" aria-label="Eliminar cotización">${ic('basura')}</button>` : ''}` : ''}</div>
      </div>
      <div class="columnas">
        <div class="pila">
          <section class="tarjeta">
            <div class="tarjeta-cab"><h2>Cliente y vigencia</h2>${editable ? '' : `<span class="sub">${ic('candado')}</span>`}</div>
            <div class="tarjeta-cuerpo rejilla tres">
              <div class="pila" style="gap:.35rem"><div class="campo"><span>Persona</span><input type="hidden" id="c-persona" value="${h(c.personaId || '')}"><button type="button" class="boton bloque" id="elegir-persona" ${dis}>${ic('buscar')} ${h(persona ? persona.nombre : 'Elige a la persona…')}</button></div>${suEmpresa ? `<label class="extra-op ${c.empresa ? 'activo' : ''}" style="align-self:flex-start"><input type="checkbox" id="c-empresa" ${c.empresa ? 'checked' : ''} ${dis}> A nombre de ${h(suEmpresa.nombre)}</label>` : ''}${editable ? `<div><button type="button" class="boton chico fantasma" id="persona-nueva">${ic('mas')} Persona nueva</button></div>` : ''}</div>
              <label class="campo"><span>Fecha</span><input type="date" id="c-fecha" value="${h(c.fecha)}" ${dis}></label>
              <label class="campo"><span>Vigencia (días)</span><input type="number" min="1" id="c-vig" value="${c.vigenciaDias}" ${dis}></label>
            </div>
          </section>
          <section class="tarjeta">
            <div class="tarjeta-cab"><h2>Trámites</h2><span class="sub">${c.renglones.reduce((s, r) => s + r.personas, 0)} persona(s) · ${c.renglones.length} trámite(s)</span></div>
            ${c.renglones.map((r, i) => {
              const disp = extras.filter((e) => (tramites.find((x) => x.id === r.tramiteId)?.extras || []).includes(e.id));
              return `<div class="renglon" data-i="${i}">
                <div class="renglon-nombre"><b>${h(r.nombre)}</b><small>${h(r.nota)}</small></div>
                <div class="numero" title="Personas"><button type="button" class="menos" ${dis}>−</button><input type="number" min="1" class="r-personas" value="${r.personas}" ${dis} aria-label="Personas"><button type="button" class="mas" ${dis}>+</button></div>
                <div class="quitar-celda">${editable || puedeQuitar() ? `<button type="button" class="boton icono fantasma quitar" title="Quitar trámite" aria-label="Quitar ${h(r.nombre)}">${ic('x')}</button>` : ''}</div>
                <div class="renglon-detalle">
                  <span class="campo-mini">${r.libre ? 'Precio c/u' : 'Honorarios c/u'} ${editable && (puedePrecios || r.libre) ? `<span class="moneda-input"><input type="number" min="0" step="any" class="r-hon" value="${r.honorarios}"></span>` : `<b>${dinero(r.honorarios)}</b>`}</span>
                  <span>${r.libre ? 'Solo en esta cotización' : `Oficial: ${r.incluida ? '<b>incluido</b>' : r.oficial ? `<b>${dinero(r.oficial, r.moneda)}</b> c/u aparte` : '<b>por confirmar</b>'}`}</span>
                  ${disp.map((e) => { const sel = r.extras.find((x) => x.id === e.id);
                    return `<label class="extra-op ${sel ? 'activo' : ''}"><input type="checkbox" class="r-extra" data-extra="${e.id}" ${sel ? 'checked' : ''} ${dis}> ${h(e.nombre)} · ${dinero(e.monto)}${e.porDia ? '/día' : ''}
                      ${e.porDia && sel ? `<input type="number" min="1" class="r-dias" data-extra="${e.id}" value="${sel.cantidad}" ${dis}> días` : ''}</label>`; }).join('')}
                  <span style="margin-left:auto" class="renglon-sub">${dinero(subtotalRenglon(r))}</span>
                </div>
              </div>`; }).join('')}
            ${t.envio ? `<div class="renglon">
              <div class="renglon-nombre"><b>Gastos de envío</b></div>
              <div class="quitar-celda">${editable ? `<button type="button" class="boton icono fantasma" id="c-quita-envio" title="Quitar">${ic('x')}</button>` : ''}</div>
              <span class="renglon-sub">${dinero(t.envio)}</span>
            </div>` : ''}
            <div class="tarjeta-cuerpo">${editable || puedeModificar() ? `<button type="button" class="agregar" id="agregar">${ic('mas')} Agregar trámite</button>` : c.renglones.length ? '' : '<p class="tenue">Sin trámites.</p>'}${puedeModificar() ? `<button type="button" class="boton bloque fantasma" id="modificar" style="margin-top:.6rem">Modificar cantidades, extras o descuento</button>` : ''}</div>
          </section>
          ${porPoner ? `<section class="tarjeta">
            <div class="tarjeta-cab"><h2>${persona.esEmpresa ? 'Quiénes viajan' : '¿Quién viaja?'}</h2><span class="sub">${persona.esEmpresa ? 'Cada quien tendrá su propio caso' : `Si es otra persona, elígela: su caso y su link saldrán a su nombre y ${h(persona.nombre)} quedará como contacto`}</span></div>
            <div class="tarjeta-cuerpo pila" style="gap:.4rem">
              ${c.renglones.map((r, i) => (r.libre ? '' : Array.from({ length: r.personas }, (_, n) => { const v = (r.viajeros || [])[n]; return `<div style="display:flex;gap:.4rem;align-items:center;flex-wrap:wrap"><span class="chico tenue" style="flex:1;min-width:9rem">${h(r.nombre)}${r.personas > 1 ? ` · ${n + 1} de ${r.personas}` : ''}</span><button type="button" class="boton chico viajero" data-i="${i}" data-n="${n}" ${c.estado === 'Pagada' ? 'disabled' : ''}>${v ? h(v.nombre) : persona.esEmpresa ? `${ic('buscar')} Elegir` : n || (r.viajeros || []).some((x) => x && x.id === c.personaId) ? `${ic('buscar')} Por definir` : `${h(persona.nombre)} (quien cotiza)`}</button>${v && c.estado !== 'Pagada' ? `<button type="button" class="boton icono fantasma viajero-quita" data-i="${i}" data-n="${n}" title="Quitar">${ic('x')}</button>` : ''}${c.estado === 'Pagada' ? '' : `<button type="button" class="boton chico fantasma viajero-nuevo" data-i="${i}" data-n="${n}">${ic('mas')} Nueva</button>`}</div>`; }).join(''))).join('')}
            </div>
          </section>` : ''}
          <section class="tarjeta">
            <div class="tarjeta-cab"><h2>Nota para el cliente</h2><span class="sub">Opcional · sale en el PDF y en el mensaje</span></div>
            <div class="tarjeta-cuerpo pila" style="gap:.5rem">
              <label class="extra-op ${c.conNota ? 'activo' : ''}" style="align-self:flex-start"><input type="checkbox" id="c-con-nota" ${c.conNota ? 'checked' : ''} ${dis}> Poner una nota</label>
              ${c.conNota ? `<textarea id="c-nota-pdf" rows="6" style="field-sizing:content;min-height:8rem;max-height:60vh" ${dis} placeholder="Ej. Incluye revisión de documentos y acompañamiento">${h(c.notaPdf || '')}</textarea>` : ''}
            </div>
          </section>
          <section class="tarjeta">
            <div class="tarjeta-cab"><h2>Notas internas</h2><span class="sub">No salen en el mensaje ni en el PDF</span></div>
            <div class="tarjeta-cuerpo"><textarea id="c-notas" rows="3" ${dis} placeholder="Algo que el equipo deba saber">${h(c.notas)}</textarea></div>
          </section>
        </div>

        <div class="pila pegajoso">
          <section class="tarjeta resumen">
            ${pasos(ef)}
            <div class="tarjeta-cuerpo">
              <div class="linea-total"><span>${t.envio ? 'Honorarios y envío' : 'Honorarios'}</span><b>${dinero(t.honorarios + t.envio)}</b></div>
              <div class="linea-total"><span>Descuento</span>${editable ? `<span class="moneda-input"><input type="number" min="0" id="c-desc" value="${c.descuento || 0}"></span>` : `<b>−${dinero(c.descuento || 0)}</b>`}</div>
              <label class="extra-op ${c.iva ? 'activo' : ''}" style="align-self:flex-start;margin:.3rem 0"><input type="checkbox" id="c-iva" ${c.iva ? 'checked' : ''} ${dis}> Agregar IVA (16%)</label>
              ${c.iva ? `<div class="linea-total"><span>Subtotal</span><b>${dinero(t.subtotal)}</b></div><div class="linea-total"><span>IVA (16%)</span><b>${dinero(t.iva)}</b></div>` : ''}
              <div class="linea-total grande"><span>Total${c.iva ? ' (con IVA)' : ''}</span><b>${dinero(t.total)}</b></div>
              ${Object.keys(t.oficiales).length || t.porConfirmar ? `<div class="oficiales"><span class="tenue chico">Pagos oficiales (aparte, directo a la autoridad)</span>
                ${Object.entries(t.oficiales).map(([m, v]) => `<div class="linea-total"><span>${m}</span><b>${dinero(v, m)}</b></div>`).join('')}
                ${t.porConfirmar ? '<span class="chico">Hay una tarifa oficial por confirmar.</span>' : ''}</div>` : ''}
              ${htmlCobros(c)}
              <div class="pila" style="gap:.5rem;margin-top:.5rem">${botonesEstado(ef)}</div>
              ${ef === 'Pagada' ? `<div class="nota-etapa">${ic('info')}<span>Pagada${c.pagadaEl ? ` el ${fechaLarga(c.pagadaEl)}` : ''}. ${casosDeCot.length ? `Casos: ${casosDeCot.map((k) => `<a href="#caso/${k.id}">${h(k.id)}</a>`).join(', ')}` : 'Sin casos (el trámite no tiene pasos activos).'}</span></div>` : ''}
              ${!puedePrecios && editable ? `<p class="tenue chico">${ic('candado')} Con el rol Equipo no se cambian honorarios.</p>` : ''}
              <p class="tenue chico" style="margin:0">Los precios se guardan como estaban el día de la cotización.</p>
            </div>
          </section>
          ${editable || puedePrecios ? `<section class="tarjeta">
            <div class="tarjeta-cab"><h2>Plantillas de nota</h2>${puedePrecios ? `<button type="button" class="boton chico fantasma" id="pn-nueva">${ic('mas')} Nueva</button>` : ''}</div>
            <div class="tarjeta-cuerpo pila" style="gap:.4rem">
              ${plantillas.map((p, i) => `<div style="display:flex;gap:.4rem;align-items:center"><button type="button" class="boton pn-usar" data-i="${i}" title="${h(p.texto)}" style="flex:1;min-width:0;justify-content:flex-start;text-align:left;white-space:normal" ${dis}>${h(p.nombre)}</button>${puedePrecios ? `<button type="button" class="boton chico fantasma pn-editar" data-i="${i}" aria-label="Editar la plantilla ${h(p.nombre)}">Editar</button><button type="button" class="boton icono chico fantasma peligro pn-borra" data-i="${i}" title="Borrar" aria-label="Borrar la plantilla ${h(p.nombre)}">${ic('basura')}</button>` : ''}</div>`).join('') || `<p class="tenue chico" style="margin:0">${puedePrecios ? 'Todavía no hay plantillas. Con «Nueva» guardas una.' : 'Todavía no hay plantillas.'}</p>`}
              ${plantillas.length && editable ? '<p class="tenue chico" style="margin:0">Toca una para ponerla en la nota para el cliente.</p>' : ''}
              <div id="pn-adm" class="pila" style="gap:.4rem" hidden>
                <div style="display:flex;justify-content:space-between;gap:.5rem;align-items:baseline;margin-top:.4rem"><b class="chico">De Administración</b>${puedePrecios ? '<a class="chico" href="#administracion/plantillas">Editar allá</a>' : ''}</div>
                <input type="search" id="pn-q" placeholder="Buscar plantilla" aria-label="Buscar en las plantillas de Administración" value="${h(pnQ)}">
                <div id="pn-adm-lista" class="pila" style="gap:.4rem;max-height:30vh;overflow:auto"></div>
              </div>
            </div></section>` : ''}
          ${ef === 'Por verificar' && c.pago?.estado === 'En revisión' && c.pago.forma === 'cuenta' ? `<section class="tarjeta"><div class="tarjeta-cab"><h2>Comprobante del cliente</h2></div><div class="tarjeta-cuerpo pila" id="pg-comprobante" style="gap:.6rem"><p class="tenue chico" style="margin:0">Cargando…</p></div></section>` : ''}
          ${c.id && conLinkDePago() && claveMensajePago(c) && ef !== 'Vencida' ? (conLinkArriba(ef) ? '' : `<section class="tarjeta">${htmlMensajePago()}</section>`) : c.id && !(c.pago && ef === 'Por verificar') ? `<section class="tarjeta">
            <div class="tarjeta-cab"><h2>Mensaje de WhatsApp</h2><span class="sub">Vista previa</span></div>
            <div class="tarjeta-cuerpo">
              ${mensajePlegable('cotizacion', 'Mensaje de WhatsApp', mensajeWhatsApp(c, persona), `<div class="chat-fondo"><div class="burbuja-chat" id="msg">${h(mensajeWhatsApp(c, persona))}</div></div>`)}
              <div class="acciones" style="margin-top:.8rem">
                <button id="copiar" class="boton primario">${ic('copiar')} Copiar</button>
                ${telDePersona(persona) ? `<a class="boton" target="_blank" rel="noopener" href="${linkWhatsApp(telDePersona(persona), mensajeWhatsApp(c, persona))}">${ic('chat')} Abrir en WhatsApp</a>` : ''}
              </div>
              <p class="tenue chico" style="margin:.6rem 0 0">Abrir WhatsApp no envía nada: el texto solo queda escrito.</p>
            </div></section>` : ''}
        </div>
      </div>
    </div>
    ${c.id ? pdf(c, persona, t) : ''}`;
    conectar();
  };

  // Lista de las plantillas de Administración: se repinta sola (al buscar o al llegar del servidor) sin tocar el resto de la pantalla.
  function pintaDeAdmin() {
    const caja = $('#pn-adm'); if (!caja || !deAdmin.length) return;
    caja.hidden = false;
    const q = consultaBusca(pnQ), lista = $('#pn-adm-lista');
    lista.innerHTML = deAdmin.map((p, i) => (coincide(`${p.nombre} ${p.texto}`, q) ? `<button type="button" class="boton" data-i="${i}" title="${h(p.texto)}" style="flex:none;justify-content:flex-start;text-align:left;white-space:normal" ${dis}>${h(p.nombre)}</button>` : '')).join('') || '<p class="tenue chico" style="margin:0">Sin resultados.</p>';
    lista.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => usarPlantilla(deAdmin[b.dataset.i])));
  }

  // Alta, cambio y baja de plantillas de la nota (solo Roxana e Iván). Una nueva arranca con lo que ya esté escrito en la nota.
  async function editarPlantilla(p) {
    leerCampos();
    await abrirDialogo(`
      <form class="dialogo-forma" method="dialog">
        <div class="dialogo-cab"><h2>${p ? 'Editar plantilla' : 'Nueva plantilla'}</h2><p>La ve y la usa todo el equipo.</p></div>
        <div class="dialogo-cuerpo pila" style="padding:0 1.2rem;gap:.5rem">
          <label class="campo"><span>Nombre</span><input id="pn-nom" maxlength="80" required autocomplete="off" value="${h(p ? p.nombre : '')}"></label>
          <label class="campo"><span>Texto de la nota</span><textarea id="pn-texto" rows="10" required>${h(p ? p.texto : c.conNota ? c.notaPdf || '' : '')}</textarea></label>
        </div>
        <div class="dialogo-pie">${p ? '<button type="button" class="boton peligro" id="pn-quita">Quitar</button>' : ''}<button type="button" class="boton fantasma" data-cerrar>Cancelar</button><button class="boton primario">Guardar</button></div>
      </form>`,
    (d, cerrar) => {
      d.onclick = null; // un toque fuera no debe perder lo escrito
      cargaPrecios().then(() => { const s = selectorPrecio($('#pn-texto', d)); if (s) $('#pn-texto', d).closest('label').after(s); });
      const guarda = async (nombre, texto, aviso) => {
        try { plantillas = await Datos.notaPlantilla(nombre, texto, p ? p.nombre : ''); cerrar(true); toast(aviso); leerCampos(); pinta(); } catch (e) { toast(e.message, 'error'); }
      };
      $('#pn-quita', d)?.addEventListener('click', (e) => {
        const b = e.currentTarget; // dos toques: el primero solo avisa
        if (!b.dataset.seguro) { b.dataset.seguro = '1'; b.textContent = 'Toca otra vez para quitarla'; return; }
        guarda(p.nombre, '', 'Plantilla quitada');
      });
      $('form', d).addEventListener('submit', (e) => {
        e.preventDefault();
        const nom = $('#pn-nom', d).value.trim(), texto = $('#pn-texto', d).value;
        if (nom && texto.trim()) guarda(nom, texto, 'Plantilla guardada');
      });
    });
  }
  // Pone la plantilla en la nota; si hay un texto escrito a mano (que no sea otra plantilla), pregunta antes de cambiarlo.
  async function usarPlantilla(p) {
    leerCampos();
    await cargaPrecios();
    const texto = ponPrecios(p.texto);
    const ya = c.conNota ? String(c.notaPdf || '').trim() : '';
    if (ya && ya !== texto && ![...plantillas, ...deAdmin].some((x) => ponPrecios(x.texto) === ya) && !(await confirmarLista({ titulo: 'Cambiar la nota', nota: `Lo que está escrito se cambia por la plantilla «${p.nombre}».`, boton: 'Cambiar' }))) return;
    c.conNota = true; c.notaPdf = texto; pinta();
    $('#c-nota-pdf')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }

  const pdf = (c, persona, t) => htmlPdf(c, persona, t, ajustes.datosPago, ajustes.emisorFiscal);

  const leerCampos = () => {
    if (!editable) return;
    c.personaId = $('#c-persona').value; c.fecha = $('#c-fecha').value || hoyISO(); c.vigenciaDias = Math.max(1, +$('#c-vig').value || 1);
    c.notas = $('#c-notas').value; c.iva = !!$('#c-iva')?.checked; c.conNota = !!$('#c-con-nota')?.checked; if ($('#c-nota-pdf')) c.notaPdf = $('#c-nota-pdf').value; if ($('#c-desc')) c.descuento = Math.max(0, +$('#c-desc').value || 0);
  };
  async function guardar(descripcion) {
    leerCampos();
    if (!c.personaId) { toast('Elige a la persona.', 'error'); $('#elegir-persona')?.focus(); return null; }
    if (!c.renglones.length) { toast('Agrega al menos un trámite.', 'error'); return null; }
    const nuevo = !c.id;
    ponEmpresa(); c.empresaId = empresaDe(c, personas.find((p) => p.id === c.personaId), personas)?.id || '';
    c = await Datos.guardar('cotizaciones', c, descripcion || `${nuevo ? 'Creó' : 'Editó'} cotización ${c.folio}`);
    return nuevo;
  }
  async function moverPersona(estado) {
    const p = personas.find((x) => x.id === c.personaId); if (!p) return;
    // al enviar o aceptar, el siguiente contacto se programa solo (si no hay uno ya más cercano)
    if ((estado === 'Enviada' || estado === 'Aceptada') && p.estado === 'Prospecto') {
      const fecha = sumarDias(hoyISO(), estado === 'Enviada' ? 2 : 1);
      if (!p.siguiente || p.siguiente > fecha) {
        p.siguiente = fecha; p.motivo = estado === 'Enviada' ? 'Dar seguimiento a la cotización' : 'Confirmar el pago';
        await Datos.guardar('personas', p, `${p.nombre}: seguimiento ${fecha} (por ${c.folio})`);
      }
      return;
    }
    // el pago deja a la persona en «Trámite pagado»; de ahí la mueven sus casos (servidor)
    if (estado !== 'Pagada' || p.estado === 'En trámite' || p.estado === 'Trámite pagado') return;
    p.estado = 'Trámite pagado'; p.siguiente = ''; p.motivo = '';
    await Datos.guardar('personas', p, `${p.nombre} pasó a ${p.estado} (por ${c.folio})`);
  }
  const tomarPrecios = () => {
    c.renglones = c.renglones.map((r) => { const tt = tramites.find((x) => x.id === r.tramiteId); if (!tt) return r;
      const extrasNuevos = r.extras.map((e) => ({ ...e, monto: extras.find((x) => x.id === e.id)?.monto ?? e.monto }));
      return { ...renglonDesdeTramite(tt, r.personas), extras: extrasNuevos }; });
  };

  function conectar() {
    if (conLinkDePago()) conectarPago({ antesDeConfirmar: () => seguirSinViajeros(c, personas.find((p) => p.id === c.personaId)), cot: () => c, persona: () => personas.find((p) => p.id === c.personaId), ajustes, antes: editable ? guardar : null,
      trasCambio: async (nueva, estado) => { const abierta = location.hash === '#cotizacion/' + nueva.id; c = nueva; if (estado) await moverPersona(estado); if (abierta) render(); else location.hash = '#cotizacion/' + nueva.id; } });
    $('#msg.pago-msg')?.addEventListener('input', (e) => { const a = $('#pg-wa'); if (a) a.href = linkWhatsApp(telDePersona(personas.find((p) => p.id === c.personaId)), e.target.value); });
    $('#pn-nueva')?.addEventListener('click', () => editarPlantilla(null));
    document.querySelectorAll('.pn-borra').forEach((b) => b.addEventListener('click', async () => {
      const p = plantillas[b.dataset.i];
      if (!(await confirmar({ titulo: `¿Borrar «${p.nombre}»?`, texto: 'La plantilla deja de salir en las cotizaciones.', boton: 'Borrar', peligro: true }))) return;
      try { leerCampos(); plantillas = await Datos.notaPlantilla(p.nombre, '', p.nombre); toast('Plantilla borrada'); pinta(); } catch (e) { toast(e.message, 'error'); }
    }));
    document.querySelectorAll('.pn-editar').forEach((b) => b.addEventListener('click', () => editarPlantilla(plantillas[b.dataset.i])));
    $('#pn-q')?.addEventListener('input', (e) => { pnQ = e.target.value; pintaDeAdmin(); });
    pintaDeAdmin();
    document.querySelectorAll('.pn-usar').forEach((b) => b.addEventListener('click', () => usarPlantilla(plantillas[b.dataset.i])));
    $('#imprimir')?.addEventListener('click', () => {
      // El título es el nombre del archivo PDF que propone el navegador.
      const antes = document.title;
      document.title = `Cotización ${c.folio} ${personas.find((p) => p.id === c.personaId)?.nombre || ''}`.trim();
      addEventListener('afterprint', () => { document.title = antes; }, { once: true });
      window.print();
    });
    $('#cot-correo')?.addEventListener('click', () => {
      const p = personas.find((x) => x.id === c.personaId);
      if (!p) { toast('Elige a la persona de la cotización.', 'error'); return; }
      abrirCorreo(p.nombre, '', null, c.id);
    });
    $('#borrar-cot')?.addEventListener('click', async () => {
      if (await borrarCotizacion(c, personas.find((p) => p.id === c.personaId), todosCasos)) location.hash = '#cotizaciones';
    });
    $('#elegir-persona')?.addEventListener('click', async () => {
      leerCampos();
      const p = await elegirPersona(personas.filter((x) => x.estado !== 'Perdido' || x.id === c.personaId));
      if (p) { if (p.id !== c.personaId) c.renglones.forEach((r) => delete r.viajeros); c.personaId = p.id; delete c.empresaId; pinta(); }
    });
    $('#persona-nueva')?.addEventListener('click', async () => {
      leerCampos();
      const p = await personaNueva(personas);
      if (!p) return;
      if (!personas.some((x) => x.id === p.id)) personas.push(p);
      if (p.id !== c.personaId) c.renglones.forEach((r) => delete r.viajeros); c.personaId = p.id; delete c.empresaId; pinta(); toast(`Cotización para ${p.nombre}`);
    });
    $('#c-empresa')?.addEventListener('change', (e) => { leerCampos(); c.empresaId = e.target.checked ? personas.find((p) => p.id === c.personaId).empresaId : ''; pinta(); });
    const ponViajero = async (b, p) => {
      const r = c.renglones[+b.dataset.i], n = +b.dataset.n;
      if (p.esEmpresa) return toast('Elige a una persona, no a una empresa.', 'error');
      if (c.renglones[+b.dataset.i].viajeros?.some((v, k) => k !== n && v && v.id === p.id)) return toast(`${p.nombre} ya está en este trámite.`, 'error');
      const cliente = personas.find((x) => x.id === c.personaId);
      if (cliente?.esEmpresa && p.empresaId !== c.personaId) {
        if (p.empresaId && !(await confirmar({ titulo: 'Es de otra empresa', texto: `${p.nombre} está en otra empresa. ¿Pasarla a ${c.empresa}?`, boton: 'Pasarla' }))) return;
        p = await Datos.guardar('personas', { ...p, empresaId: c.personaId }, `${p.nombre} pasó a la empresa ${c.empresa}`);
        const k = personas.findIndex((x) => x.id === p.id); if (k >= 0) personas[k] = p; else personas.push(p);
      }
      r.viajeros = Array.from({ length: r.personas }, (_, k) => (r.viajeros || [])[k] || null);
      r.viajeros[n] = { id: p.id, nombre: p.nombre };
      // Ya enviada o aceptada: la cotización no está en edición, el viajero se guarda al momento.
      if (!editable) c = await Datos.guardar('cotizaciones', c, `${c.folio}: viajero ${p.nombre}`);
      pinta();
    };
    $$('.viajero').forEach((b) => b.addEventListener('click', async () => {
      leerCampos();
      const lista = personas.filter((x) => !x.esEmpresa).sort((x, y) => (y.empresaId === c.personaId) - (x.empresaId === c.personaId));
      const p = await elegirPersona(lista); if (p) try { await ponViajero(b, p); } catch (e) { toast(e.message, 'error'); }
    }));
    $$('.viajero-nuevo').forEach((b) => b.addEventListener('click', async () => {
      leerCampos();
      const p = await personaNueva(personas, personas.find((x) => x.id === c.personaId)?.esEmpresa ? c.empresa : ''); if (!p) return;
      if (!personas.some((x) => x.id === p.id)) personas.push(p);
      try { await ponViajero(b, p); } catch (e) { toast(e.message, 'error'); }
    }));
    $$('.viajero-quita').forEach((b) => b.addEventListener('click', async () => {
      leerCampos();
      const r = c.renglones[+b.dataset.i];
      r.viajeros = Array.from({ length: r.personas }, (_, k) => (k === +b.dataset.n ? null : (r.viajeros || [])[k] || null));
      try { if (!editable) c = await Datos.guardar('cotizaciones', c, `${c.folio}: quitó un viajero`); pinta(); } catch (e) { toast(e.message, 'error'); }
    }));
    ['#c-fecha', '#c-vig', '#c-desc', '#c-iva', '#c-con-nota'].forEach((s) => $(s)?.addEventListener('change', () => { leerCampos(); pinta(); }));
    $('#c-quita-envio')?.addEventListener('click', () => { leerCampos(); c.conEnvio = false; c.envio = 0; pinta(); });
    $('#agregar')?.addEventListener('click', async () => {
      leerCampos();
      const tt = await elegirTramite(tramites.filter((x) => x.activo), true);
      const r = tt && (tt.crearNuevo ? await pedirRenglonLibre(tt.nombre) : renglonDesdeTramite(tt));
      if (!r) return;
      if (!editable) return aBorrador(`¿Agregar «${r.nombre}»?`, 'Agregar trámite', [...c.renglones, r], `agregó ${r.nombre} y volvió a borrador`, `${r.nombre} agregado. La cotización quedó en borrador.`);
      c.renglones.push(r); pinta(); toast(`${r.nombre} agregado`);
    });
    $('#modificar')?.addEventListener('click', () => aBorrador('¿Modificar la cotización?', 'Modificar', c.renglones, 'volvió a borrador para modificarla', 'La cotización quedó en borrador; ya puedes modificarla.'));
    $$('.renglon[data-i]').forEach((el) => {
      const r = c.renglones[+el.dataset.i];
      const fijar = (n) => { leerCampos(); r.personas = Math.max(1, n || 1); pinta(); };
      $('.r-personas', el)?.addEventListener('change', (e) => fijar(+e.target.value));
      $('.menos', el)?.addEventListener('click', () => fijar(r.personas - 1));
      $('.mas', el)?.addEventListener('click', () => fijar(r.personas + 1));
      $('.r-hon', el)?.addEventListener('change', (e) => { leerCampos(); r.honorarios = Math.max(0, +e.target.value || 0); pinta(); });
      $('.quitar', el)?.addEventListener('click', () => {
        const i = +el.dataset.i;
        if (editable) { leerCampos(); c.renglones.splice(i, 1); pinta(); return; }
        aBorrador(`¿Quitar «${r.nombre}»?`, 'Quitar trámite', c.renglones.filter((_, k) => k !== i), `quitó ${r.nombre} y volvió a borrador`, `${r.nombre} quitado. La cotización quedó en borrador.`, true);
      });
      $$('.r-extra', el).forEach((cb) => cb.addEventListener('change', () => { leerCampos(); const e = extras.find((x) => x.id === cb.dataset.extra);
        if (cb.checked) r.extras.push({ id: e.id, nombre: e.nombre, monto: e.monto, cantidad: 1 }); else r.extras = r.extras.filter((x) => x.id !== e.id); pinta(); }));
      $$('.r-dias', el).forEach((inp) => inp.addEventListener('change', () => { leerCampos(); r.extras.find((x) => x.id === inp.dataset.extra).cantidad = Math.max(1, +inp.value || 1); pinta(); }));
    });
    $('#guardar')?.addEventListener('click', async () => {
      const nuevo = await guardar(); if (nuevo === null) return;
      toast(nuevo ? `${c.folio} creada` : 'Borrador guardado');
      if (nuevo) location.hash = '#cotizacion/' + c.id; else pinta();
    });
    $$('[data-estado]', main()).forEach((b) => b.addEventListener('click', async () => {
      const estado = b.dataset.estado;
      if (editable && (await guardar()) === null) return;
      if (estado === 'Pagada' && !(await seguirSinViajeros(c, personas.find((p) => p.id === c.personaId)))) return;
      if (estado === 'Por verificar') { // Lisette y Amelia: reportan monto y referencia; Roxana o Iván confirman
        const datos = await pedirPago(totales(c).total);
        if (!datos) return;
        c.pagoReporte = { ...datos, por: ajustes.usuario?.nombre || '', fecha: hoyISO() };
      }
      c.estado = estado; if (estado === 'Pagada') c.pagadaEl = hoyISO(); if (estado === 'Enviada') c.enviadaEl = hoyISO();
      c = await Datos.guardar('cotizaciones', c, `${c.folio} → ${estado}`);
      await moverPersona(estado); toast(`${c.folio}: ${estado.toLowerCase()}`); render();
    }));
    $('#precios-hoy')?.addEventListener('click', () => { leerCampos(); tomarPrecios(); pinta(); toast('Precios actualizados; falta guardar.'); });
    $('#renovar')?.addEventListener('click', async () => {
      tomarPrecios(); c.fecha = hoyISO(); c.estado = 'Borrador';
      c = await Datos.guardar('cotizaciones', c, `Renovó ${c.folio}`); toast('Renovada como borrador'); render();
    });
    $('#copiar')?.addEventListener('click', async () => {
      const txt = $('#msg').value ?? $('#msg').textContent;
      try { await navigator.clipboard.writeText(txt); toast('Mensaje copiado'); }
      catch { if ($('#msg').select) { $('#msg').select(); toast('Selecciónalo y copia con Ctrl+C', 'error'); return; } const r = document.createRange(); r.selectNodeContents($('#msg')); getSelection().removeAllRanges(); getSelection().addRange(r); toast('Selecciónalo y copia con Ctrl+C', 'error'); }
    });
  }
  pinta();
  // Las de Administración llegan después; si el servidor no responde, el resto de la pantalla sigue igual.
  if (Datos.modo !== 'local' && (editable || puedePrecios)) leerOp('opPlantillasNota', [], (r) => { deAdmin = (r.plantillas || []).slice().sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')); pintaDeAdmin(); }).catch(() => { /* sin ellas */ });
}

// ---------- Precios dentro de plantillas y mensajes ----------
// En el texto se escribe una marca y sale el precio vigente de Precios: {honorarios:visa-canada}, {oficial:visa-canada},
// y {extra:dias-adelanto}. El pago oficial sale siempre en su moneda: la app no convierte con ningún tipo de cambio.
let catPrecios = null;
const MARCA_PRECIO = /\{(honorarios|oficial|pesos|extra):([\w-]+)\}/g;
async function cargaPrecios() {
  try {
    const [tramites, extras] = await Promise.all([Datos.listar('tramites'), Datos.listar('extras')]);
    catPrecios = { tramites, extras };
  } catch (e) { /* sin catálogo: las marcas se quedan como están */ }
  return catPrecios;
}
function valorPrecio(tipo, id) {
  const x = catPrecios && (tipo === 'extra' ? catPrecios.extras : catPrecios.tramites).find((y) => y.id === id);
  if (!x) return 0;
  if (tipo === 'extra') return +x.monto || 0;
  if (tipo === 'honorarios') return +x.honorarios || 0;
  if (tipo === 'oficial') return +x.oficial || 0;
  return 0; // {pesos:…} ya no se usa: se avisa en vez de convertir
}
/** Cambia las marcas por el precio. Si el precio no existe o está en 0, deja un aviso visible para que no se mande un número falso. */
/** Mensaje que se puede plegar. La barra verde dice que ahí hay un mensaje aunque esté plegado; cada dispositivo recuerda cómo dejó cada tipo. */
function mensajePlegable(clave, titulo, texto, cuerpo) {
  let cerrado = false; try { cerrado = localStorage.getItem('tfms-plegado-' + clave) === '1'; } catch (e) { /* sin almacenamiento: abierto */ }
  const vista = String(texto || '').replace(/\s+/g, ' ').trim().slice(0, 140);
  return `<details class="msg-plegable" data-pleg="${h(clave)}" ${cerrado ? '' : 'open'}><summary>${ic('chat')}<span class="mp-texto"><b>${h(titulo)}</b><small>${h(vista)}</small></span><span class="mp-accion"></span></summary>${cuerpo}</details>`;
}
document.addEventListener('toggle', (e) => {
  const d = e.target; if (!d.classList || !d.classList.contains('msg-plegable')) return;
  try { localStorage.setItem('tfms-plegado-' + d.dataset.pleg, d.open ? '0' : '1'); } catch (err) { /* no se recuerda */ }
}, true);
const ponPrecios = (texto) => String(texto || '').replace(MARCA_PRECIO, (_, tipo, id) => {
  const v = valorPrecio(tipo, id);
  return v ? '$' + v.toLocaleString('en-US', { maximumFractionDigits: 2 }) : '[precio por confirmar]';
});
/** Lista «Insertar precio…» que escribe la marca donde esté el cursor del cuadro de texto. Devuelve null si no hay catálogo. */
function selectorPrecio(area) {
  if (!catPrecios) return null;
  const s = document.createElement('select');
  s.setAttribute('aria-label', 'Insertar un precio de Precios'); s.style.cssText = 'width:auto;max-width:100%';
  const op = (tipo, id, nombre, que, moneda) => (valorPrecio(tipo, id) ? `<option value="{${tipo}:${h(id)}}">${h(nombre)} · ${que} ${h(ponPrecios(`{${tipo}:${id}}`))} ${moneda}</option>` : '');
  s.innerHTML = '<option value="">Insertar precio…</option>' + catPrecios.tramites.filter((t) => t.activo !== false).map((t) =>
    op('honorarios', t.id, t.nombre, 'honorarios', 'MXN') + op('oficial', t.id, t.nombre, 'pago oficial', t.moneda)).join('')
    + catPrecios.extras.map((e) => op('extra', e.id, e.nombre, 'extra', 'MXN')).join('');
  s.addEventListener('change', () => {
    const v = s.value; s.value = ''; if (!v || area.disabled) return;
    const a = area.selectionStart ?? area.value.length, z = area.selectionEnd ?? a;
    area.value = area.value.slice(0, a) + v + area.value.slice(z); area.focus(); area.selectionStart = area.selectionEnd = a + v.length;
    area.dispatchEvent(new Event('input', { bubbles: true }));
  });
  return s;
}

// ---------- Precios ----------
async function vistaPrecios(_, ajustes) {
  titulo(['Precios']);
  const puede = esAdmin(ajustes.rol);
  const [tramites, extras] = await Promise.all([Datos.listar('tramites'), Datos.listar('extras')]);
  const dis = puede ? '' : 'disabled';
  main().innerHTML = `
    <div class="pagina-cab">
      <div><h1>Precios</h1><p>${tramites.filter((t) => t.activo).length} trámites activos · cada cambio guarda el precio anterior</p></div>
      <div class="acciones">${puede ? `<button id="nuevo-t" class="boton primario">${ic('mas')} Trámite</button>` : `<span class="pildora">${ic('candado')} Solo lectura para Equipo</span>`}</div>
    </div>
    <div class="herramientas"><div class="campo-busqueda">${ic('buscar')}<input id="buscar" type="search" placeholder="Buscar trámite" value="${h(ui.precioTexto)}"></div></div>
    <section class="tarjeta" style="margin-bottom:1.2rem"><div class="tabla-envoltura"><table class="precios"><thead><tr><th>Trámite</th><th class="num">Honorarios MXN</th><th class="num">Pago oficial</th><th>Moneda</th><th>Incluido</th><th>Vigente desde</th><th>Activo</th><th>Nota</th><th></th></tr></thead><tbody>
    ${tramites.map((t) => `<tr data-id="${t.id}" data-buscar="${h(normal(t.nombre))}">
      <td><input class="p-nombre nombre-tramite" value="${h(t.nombre)}" ${dis}></td>
      <td><span class="moneda-input"><input type="number" min="0" class="p-hon corto" value="${t.honorarios}" ${dis}></span></td>
      <td><input type="number" min="0" class="p-of corto" value="${t.oficial}" ${dis}></td>
      <td><select class="p-mon" ${dis}>${MONEDAS.map((m) => `<option ${m === t.moneda ? 'selected' : ''}>${m}</option>`).join('')}</select></td>
      <td><label class="interruptor" title="El pago oficial va incluido en el precio"><input type="checkbox" class="p-inc" ${t.incluida ? 'checked' : ''} ${dis}><span></span></label></td>
      <td><input type="date" class="p-vig medio" value="${h(t.vigenteDesde)}" ${dis}></td>
      <td><label class="interruptor"><input type="checkbox" class="p-act" ${t.activo ? 'checked' : ''} ${dis}><span></span></label></td>
      <td><input class="p-nota nota-in" value="${h(t.nota)}" ${dis}></td>
      <td>${t.historialPrecios.length ? `<details><summary class="pildora">${ic('reloj')}${t.historialPrecios.length}</summary>${t.historialPrecios.map((x) => `<div class="chico">${fechaCorta(x.hasta)}: ${dinero(x.honorarios)} / ${dinero(x.oficial, x.moneda)}</div>`).join('')}</details>` : ''}</td></tr>`).join('')}
    </tbody></table></div></section>
    <section class="tarjeta">
      <div class="tarjeta-cab"><h2>Extras</h2><span class="sub">Provisional: «Trámite urgente» aplica a visas de EE. UU., Canadá y China estándar</span></div>
      <ul class="filas">${extras.map((e) => `<li class="fila" data-extra="${e.id}"><div class="fila-texto"><b>${h(e.nombre)}</b><small>${e.porDia ? 'Por día, por persona' : 'Por persona'}</small></div>
        <span class="moneda-input"><input type="number" min="0" class="e-monto corto" value="${e.monto}" ${dis}></span></li>`).join('')}</ul>
    </section>`;
  const filtrar = () => { const q = consultaBusca(ui.precioTexto); $$('tr[data-buscar]').forEach((tr) => (tr.hidden = !coincide(tr.dataset.buscar, q, true))); };
  $('#buscar').addEventListener('input', (e) => { ui.precioTexto = e.target.value; filtrar(); });
  filtrar();
  if (!puede) return;
  $$('tr[data-id]').forEach((tr) => tr.addEventListener('change', async () => {
    const t = tramites.find((x) => x.id === tr.dataset.id);
    const n = { nombre: $('.p-nombre', tr).value.trim() || t.nombre, honorarios: +$('.p-hon', tr).value || 0, oficial: +$('.p-of', tr).value || 0, moneda: $('.p-mon', tr).value,
      incluida: $('.p-inc', tr).checked, vigenteDesde: $('.p-vig', tr).value, activo: $('.p-act', tr).checked, nota: $('.p-nota', tr).value };
    const cambioPrecio = n.honorarios !== t.honorarios || n.oficial !== t.oficial || n.moneda !== t.moneda;
    if (cambioPrecio) {
      t.historialPrecios.unshift({ hasta: hoyISO(), honorarios: t.honorarios, oficial: t.oficial, moneda: t.moneda });
      if (n.vigenteDesde === t.vigenteDesde) n.vigenteDesde = hoyISO();
    }
    Object.assign(t, n); await Datos.guardar('tramites', t, `Cambió precio/datos de ${t.nombre}`);
    toast(cambioPrecio ? `${t.nombre}: nuevo precio guardado` : 'Guardado');
    if (cambioPrecio) { await vistaPrecios(_, ajustes); $(`tr[data-id="${t.id}"]`)?.classList.add('guardado'); }
    else { tr.classList.remove('guardado'); void tr.offsetWidth; tr.classList.add('guardado'); }
  }));
  $$('[data-extra]').forEach((li) => $('.e-monto', li).addEventListener('change', async (ev) => {
    const e = extras.find((x) => x.id === li.dataset.extra); e.monto = +ev.target.value || 0;
    await Datos.guardar('extras', e, `Cambió extra ${e.nombre}`); toast('Extra guardado');
  }));
  $('#nuevo-t').addEventListener('click', async () => {
    const nombre = await pedirTexto({ titulo: 'Nuevo trámite', etiqueta: 'Nombre del trámite', boton: 'Agregar' }); if (!nombre) return;
    await Datos.guardar('tramites', { nombre, honorarios: 0, oficial: 0, moneda: 'MXN', incluida: true, nota: '', extras: [], activo: true, vigenteDesde: hoyISO(), historialPrecios: [] }, `Agregó trámite ${nombre}`);
    toast('Trámite agregado; ponle precio'); await vistaPrecios(_, ajustes);
    const fila = $$('tr[data-id]').pop(); fila?.scrollIntoView({ behavior: 'smooth', block: 'center' }); $('.p-hon', fila)?.focus();
  });
}

// ---------- Ajustes ----------
/** Vista previa del PDF con una cotización ficticia y los datos para el pago escritos (aunque no estén guardados). */
async function vistaPreviaPdf(datosPago, vigenciaDias, emisor) {
  let tramites = [];
  try { tramites = (await Datos.listar('tramites')).filter((t) => t.activo !== false); } catch (e) { /* sin catálogo: ejemplo fijo */ }
  const t0 = tramites.find((t) => t.oficial > 0) || tramites[0] || { id: 'x', nombre: 'Visa de turista (ejemplo)', honorarios: 1500, oficial: 185, moneda: 'USD', incluida: false };
  const c = { folio: 'COT-EJEMPLO', fecha: hoyISO(), vigenciaDias: vigenciaDias || 7, descuento: 0, renglones: [renglonDesdeTramite(t0, 2)] };
  const persona = { nombre: 'Cliente de Ejemplo', whatsapp: '5500000000', correo: 'cliente@ejemplo.com' };
  await abrirDialogo(`
    <div class="dialogo-cab"><h2>Vista previa del PDF</h2><p>Cotización de ejemplo con datos ficticios${String(datosPago || '').trim() ? ' y los datos para el pago escritos' : '; sin datos para el pago sale el texto general'}.</p></div>
    <div class="vista-pdf">${htmlPdf(c, persona, totales(c), datosPago, emisor).replace('class="solo-imprimir pdf"', 'class="pdf pdf-en-pantalla"')}</div>
    <div class="dialogo-pie"><button class="boton primario" data-cerrar>Cerrar</button></div>`,
  (dlg) => dlg.classList.add('dialogo-ancho'));
  $('#dialogo').classList.remove('dialogo-ancho');
}

const pintaHist = (hist) => hist.slice(0, 100).map((x) => `<li><small>${new Date(x.fecha).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' })} · ${h(x.quien)}</small>${h(x.que)}</li>`).join('') || '<li>Sin movimientos.</li>';

async function vistaAjustes(_, ajustes) {
  titulo(['Ajustes']);
  const google = Datos.modo === 'google';
  const admin = esAdmin(ajustes.rol);
  const hist = await Datos.historial();

  // En Google casi nunca se toca: va plegada al final
  // Ya conectada no hay nada que configurar: solo la versión.
  const conexion = google ? `<p class="tenue chico">${ic('nube')} Conectado · versión ${h(VERSION_APP)}</p>` : `
    <details class="tarjeta plegable" ${google ? '' : 'open'}>
      <summary class="tarjeta-cab"><h2>Conexión</h2>${google ? `<span class="pildora">${ic('nube')} Google · versión ${h(VERSION_APP)}</span>` : '<span class="pildora ambar">Prototipo local</span>'}</summary>
      <div class="tarjeta-cuerpo pila" style="gap:.8rem">
        <div class="segmentos" id="modo"><button data-m="local" class="${google ? '' : 'activo'}">Local (ficticio)</button><button data-m="google" class="${google ? 'activo' : ''}">${ic('nube')} En línea</button></div>
        <label class="campo"><span>Dirección del servidor</span><input id="url" value="${h(Conexion.url)}"></label>
        <div class="acciones"><button id="conectar" class="boton primario">${ic('nube')} Probar y usar</button></div>
        <p class="tenue chico" style="margin:0">Local guarda todo en este navegador con datos ficticios. En línea usa la base de datos, con cuentas, permisos y respaldo diario.</p>
      </div>
    </details>`;

  const preferencias = `
    <section class="tarjeta">
      <div class="tarjeta-cab"><h2>Cotizaciones</h2><span class="sub">Salen en el PDF y en el mensaje</span></div>
      <div class="tarjeta-cuerpo rejilla">
        ${google ? '' : `<label class="campo"><span>Probar como</span><select id="a-rol">${ROLES_TFM.map((r) => `<option ${r === ajustes.rol ? 'selected' : ''}>${r}</option>`).join('')}</select></label>`}
        <label class="campo"><span>Vigencia (días)</span><input id="a-vig" type="number" min="1" value="${ajustes.vigenciaDias}" ${admin ? '' : 'disabled'}></label>
        <label class="campo ancho"><span>Datos para el pago (salen en el PDF de cada cotización)</span><textarea id="a-pago" rows="5" maxlength="600" placeholder="Banco, titular, CLABE y concepto" ${admin ? '' : 'disabled'}>${h(ajustes.datosPago || '')}</textarea></label>
        <div class="ancho acciones"><button type="button" id="a-vista" class="boton">${ic('imprimir')} Vista previa del PDF</button></div>
        <p class="ancho tenue chico" style="margin:0">Rox (Roxana) e Iván pueden todo. Lisette y Amelia ponen descuentos, pero no cambian precios ni borran prospectos.</p>
      </div>
    </section>`;

  const cuenta = google ? `
    <section class="tarjeta">
      <div class="tarjeta-cab"><h2>Mi cuenta</h2><span class="sub">${h(ajustes.usuario.correo)} · ${h(ajustes.rol)}</span></div>
      <form id="f-clave" class="tarjeta-cuerpo rejilla">
        <label class="campo"><span>Contraseña actual</span><input type="password" name="actual" autocomplete="current-password" required></label>
        <label class="campo"><span>Nueva (mínimo 8)</span><input type="password" name="nueva" autocomplete="new-password" minlength="8" required></label>
        <div class="ancho acciones" style="justify-content:space-between"><span class="acciones"><button type="button" id="salir2" class="boton fantasma">${ic('salir')} Cerrar sesión</button>${Datos.modo === 'google' ? `<button type="button" id="salir-todos" class="boton fantasma" title="Cierra tu sesión en el celular, la laptop y cualquier otro dispositivo">Cerrar en todos los dispositivos</button>` : ''}</span><button class="boton">${ic('llave')} Cambiar contraseña</button></div>
      </form>
    </section>` : '';

  const datosLocal = google ? '' : `
    <section class="tarjeta">
      <div class="tarjeta-cab"><h2>Datos</h2><span class="pildora ambar">Solo en este navegador</span></div>
      <div class="tarjeta-cuerpo pila" style="gap:.6rem">
        <button id="exportar" class="boton">${ic('bajar')} Descargar respaldo (JSON)</button>
        <label class="boton">${ic('subir')} Cargar respaldo<input id="importar" type="file" accept=".json" hidden></label>
        <button id="reiniciar" class="boton peligro">${ic('renovar')} Volver a los datos ficticios</button>
      </div>
    </section>`;

  const avisosPush = google ? '<section class="tarjeta" id="avisos-push"></section>' : '';

  const respaldos = google && admin ? `
    <section class="tarjeta">
      <div class="tarjeta-cab"><h2>Respaldos</h2><span class="pildora">${ic('escudo')} Diario, 3 a. m.</span></div>
      <div class="tarjeta-cuerpo pila" style="gap:.6rem">
        <p style="margin:0">Último respaldo: <b>${ajustes.ultimoRespaldo ? new Date(ajustes.ultimoRespaldo.cuando || ajustes.ultimoRespaldo).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' }) : 'todavía ninguno'}</b></p>
        <p class="tenue chico" style="margin:0">Copia completa de la base de datos, diaria, en el espacio privado «respaldos» de Supabase (se guardan las últimas 30).</p>
        <div class="acciones"><button id="exportar" class="boton fantasma">${ic('bajar')} Descargar JSON</button></div>
      </div>
    </section>` : '';

  main().innerHTML = `
    <div class="pagina-cab"><div><h1>Ajustes</h1><p>${google ? 'Conectado a la base de datos.' : 'Prototipo local: nada sale de este navegador.'}</p></div></div>
    <div class="ajustes-tarjetas">
      ${preferencias}${google ? '<section class="tarjeta" id="cuentas-pago"></section>' : ''}${cuenta}${avisosPush}${datosLocal}${respaldos}${conexion}
    </div>
    ${google && admin ? '<section class="tarjeta" id="usuarios" style="margin-bottom:1.2rem"><div class="vacio">Cargando cuentas…</div></section>' : ''}
    <section class="tarjeta">
      <div class="tarjeta-cab"><h2>Historial</h2><span class="sub" id="hist-sub">Últimos ${Math.min(100, hist.length)} movimientos</span></div>
      <ul class="linea-tiempo historial-lista" id="hist-lista">${pintaHist(hist)}</ul>
    </section>`;
  if (google) Datos.historial(true).then((x) => { if (!$('#hist-lista')) return; $('#hist-lista').innerHTML = pintaHist(x); $('#hist-sub').textContent = `Últimos ${Math.min(100, x.length)} movimientos`; }).catch(() => { /* se queda lo guardado */ });

  if ($('#cuentas-pago')) pintaCuentasPago($('#cuentas-pago'), ajustes);

  // Conexión
  let modoElegido = Datos.modo;
  $$('#modo button').forEach((b) => b.addEventListener('click', () => { modoElegido = b.dataset.m; $$('#modo button').forEach((x) => x.classList.toggle('activo', x === b)); }));
  $('#conectar')?.addEventListener('click', async () => {
    const url = $('#url').value.trim();
    if (modoElegido === 'google') {
      if (!/^https:\/\/script\.google\.com\/.+\/exec$/.test(url) && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//.test(url)) { toast('La dirección debe ser la de la implementación web (termina en /exec).', 'error'); return; }
      try { const r = await fetch(url, { method: 'POST', body: JSON.stringify({ accion: 'estado' }) }).then((x) => x.json()); if (!r.ok) throw new Error(); }
      catch { toast('No respondió el servidor en esa dirección.', 'error'); return; }
    }
    Conexion.fijar(modoElegido, url); toast('Conexión guardada'); setTimeout(() => location.reload(), 400);
  });

  $('#a-rol')?.addEventListener('change', async (e) => { await Datos.guardarAjustes({ rol: e.target.value }); toast(`Ahora pruebas como ${e.target.value}`); render(); });
  $('#a-vig').addEventListener('change', async (e) => { await Datos.guardarAjustes({ vigenciaDias: Math.max(1, +e.target.value || 7) }); toast('Vigencia guardada'); });
  $('#a-vista').addEventListener('click', () => vistaPreviaPdf($('#a-pago').value, +$('#a-vig').value || ajustes.vigenciaDias, ajustes.emisorFiscal));
  $('#a-pago').addEventListener('change', async (e) => {
    try { await Datos.guardarAjustes({ datosPago: e.target.value.trim().slice(0, 600) }); toast('Datos para el pago guardados'); }
    catch (err) { toast(err.message, 'error'); }
  });
  $('#exportar')?.addEventListener('click', async () => {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([await Datos.exportar()], { type: 'application/json' }));
    a.download = `respaldo-app-tfm-${hoyISO()}.json`; a.click(); toast('Respaldo descargado');
  });
  $('#importar')?.addEventListener('change', async (e) => {
    try { await Datos.importar(await e.target.files[0].text()); toast('Respaldo cargado'); render(); } catch (err) { toast(err.message, 'error'); }
  });
  $('#reiniciar')?.addEventListener('click', async () => {
    if (await confirmar({ titulo: '¿Volver a los datos ficticios?', texto: 'Se pierden los cambios hechos en este navegador.', boton: 'Reiniciar', peligro: true })) { await Datos.reiniciar(); toast('Datos reiniciados'); render(); }
  });

  if (!google) return;
  if (typeof Avisos !== 'undefined' && $('#avisos-push')) Avisos.pintar($('#avisos-push'), toast);
  $('#salir2').addEventListener('click', async () => { await Datos.salir(); toast('Sesión cerrada'); render(); });
  $('#salir-todos')?.addEventListener('click', async () => { try { await Datos.cerrarSesiones(); toast('Sesión cerrada en todos los dispositivos'); render(); } catch (e) { toast(e.message, 'error'); } });
  $('#f-clave').addEventListener('submit', async (e) => {
    e.preventDefault(); const f = e.target;
    await Datos.cambiarClave(f.actual.value, f.nueva.value); f.reset(); toast('Contraseña cambiada');
  });
  if (admin) pintarUsuarios(ajustes);
}

async function pintarUsuarios(ajustes) {
  const caja = $('#usuarios'); if (!caja) return;
  let lista;
  try { lista = await Datos.usuarios(); }
  catch (e) {
    caja.innerHTML = `<div class="vacio">${ic('info')}<div>No se pudieron cargar las cuentas (${h(e.message)}).</div><button class="boton chico" id="u-reintentar">${ic('renovar')} Reintentar</button></div>`;
    $('#u-reintentar').addEventListener('click', () => pintarUsuarios(ajustes)); return;
  }
  caja.innerHTML = `
    <div class="tarjeta-cab"><h2>Cuentas del equipo</h2><button id="nuevo-u" class="boton primario chico">${ic('mas')} Agregar cuenta</button></div>
    <ul class="filas">${lista.map((u) => `
      <li class="fila" data-u="${u.id}">${avatar(u.nombre)}
        <div class="fila-texto"><b>${h(u.nombre)} ${u.id === ajustes.usuario.id ? '<span class="pildora">Tú</span>' : ''}</b><small>${h(u.correo)} · ${!u.activo ? 'Desactivada' : u.pendiente ? `Falta activar (código vence ${fechaCorta(u.codigoVence.slice(0, 10))})` : u.ultimoAcceso ? `Entró ${fechaCorta(u.ultimoAcceso.slice(0, 10))}` : 'Activa'}</small></div>
        <select class="u-rol" style="width:auto">${ROLES_TFM.map((r) => `<option ${r === u.rol ? 'selected' : ''}>${r}</option>`).join('')}</select>
        <label class="interruptor" title="Activa"><input type="checkbox" class="u-activo" ${u.activo ? 'checked' : ''}><span></span></label>
        <button class="boton chico u-codigo" title="Genera un código para entrar o recuperar la contraseña">${ic('llave')} Código</button>
      </li>`).join('')}</ul>
    <p class="tenue chico" style="padding:0 1.2rem 1rem;margin:0">Cada persona entra con su correo y su contraseña. Al crear la cuenta se genera un código de un solo uso (vale 7 días) para que la persona ponga su contraseña en «Tengo un código».</p>`;
  const guardarFila = async (li) => {
    const u = lista.find((x) => x.id === li.dataset.u);
    try {
      await Datos.guardarUsuario({ id: u.id, nombre: u.nombre, correo: u.correo, rol: $('.u-rol', li).value, activo: $('.u-activo', li).checked });
      toast('Cuenta actualizada');
    } catch (e) { toast(e.message, 'error'); }
    pintarUsuarios(ajustes);
  };
  $$('[data-u]', caja).forEach((li) => {
    $('.u-rol', li).addEventListener('change', () => guardarFila(li));
    $('.u-activo', li).addEventListener('change', () => guardarFila(li));
    $('.u-codigo', li).addEventListener('click', async () => {
      const u = lista.find((x) => x.id === li.dataset.u);
      if (!(await confirmar({ titulo: `¿Nuevo código para ${u.nombre}?`, texto: 'Su contraseña actual deja de valer y se cierran sus sesiones hasta que use el código.', boton: 'Generar' }))) return;
      const r = await Datos.nuevoCodigo(u.id); await mostrarCodigo(u, r.codigo, r.vence); pintarUsuarios(ajustes);
    });
  });
  $('#nuevo-u').addEventListener('click', async () => {
    const d = await abrirDialogo(`
      <form method="dialog">
        <div class="dialogo-cab"><h2>Agregar cuenta</h2><p>Para alguien del equipo. Recibirá un código para poner su contraseña.</p></div>
        <div class="dialogo-cuerpo rejilla">
          <label class="campo ancho"><span>Nombre</span><input name="nombre" required></label>
          <label class="campo"><span>Correo</span><input name="correo" type="email" required></label>
          <label class="campo"><span>Rol</span><select name="rol">${ROLES_TFM.map((r) => `<option>${r}</option>`).join('')}</select></label>
        </div>
        <div class="dialogo-pie"><button type="button" class="boton fantasma" data-cerrar>Cancelar</button><button class="boton primario">Crear cuenta</button></div>
      </form>`, (dlg, cerrar) => { $('[name=nombre]', dlg).focus(); $('form', dlg).addEventListener('submit', (e) => { e.preventDefault(); cerrar(Object.fromEntries(new FormData(e.target))); }); });
    if (!d) return;
    try { const r = await Datos.guardarUsuario(d); await mostrarCodigo(r.usuario, r.codigo, r.vence); }
    catch (e) { toast(e.message, 'error'); }
    pintarUsuarios(ajustes);
  });
}

function mostrarCodigo(u, codigo, vence) {
  const texto = `Hola ${u.nombre.split(' ')[0]}, ya tienes cuenta en la app de Trámite Fácil México.\nEntra a la app, elige «Tengo un código» y escribe:\nCorreo: ${u.correo}\nCódigo: ${codigo}\nAhí pones tu contraseña. El código vence el ${fechaLarga(vence.slice(0, 10))}.`;
  return abrirDialogo(`
    <div class="dialogo-cab"><h2>Código para ${h(u.nombre)}</h2><p>Se muestra una sola vez. Mándaselo tú por WhatsApp o en persona.</p></div>
    <div class="dialogo-cuerpo"><div class="codigo-grande">${h(codigo)}</div><div class="chat-fondo"><div class="burbuja-chat" id="dlg-msg">${h(texto)}</div></div></div>
    <div class="dialogo-pie"><button class="boton" id="dlg-copiar">${ic('copiar')} Copiar mensaje</button><button class="boton primario" data-cerrar>Listo</button></div>`,
  (dlg) => { $('#dlg-copiar', dlg).addEventListener('click', async () => { try { await navigator.clipboard.writeText(texto); toast('Mensaje copiado'); } catch { toast('Selecciona el texto y cópialo', 'error'); } }); });
}

// ---------- Acceso (modo Google) ----------
async function vistaAcceso(pestana) {
  document.body.classList.add('sin-sesion');
  const caja = $('#acceso'); caja.hidden = false;
  const marco = (cuerpo) => {
    caja.innerHTML = `<div class="acceso-tarjeta">
      <div class="acceso-marca"><img class="marca-logo" src="logo.png" alt=""><div><b>Trámite Fácil México</b><small>Prospectos y cotizaciones</small></div></div>
      ${cuerpo}
      <button class="enlace" id="ir-local">Usar el prototipo local (datos ficticios)</button>
    </div>`;
    $('#ir-local').addEventListener('click', () => { Conexion.fijar('local'); location.reload(); });
  };
  marco('<div class="vacio">Conectando…</div>');
  let estado;
  try { estado = await Datos.estadoServidor(); }
  catch (e) {
    marco(`<h1>Sin conexión</h1><p class="tenue">${h(e.message)}</p>
      <button id="reintentar" class="boton primario bloque">Reintentar</button>`);
    $('#reintentar').addEventListener('click', () => { vistaAcceso(); });
    return;
  }
  const enviar = (form, fn) => form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const b = $('button[type=submit], button:not([type])', form); b.disabled = true;
    const err = $('.acceso-error', form); err.hidden = true;
    try { const u = await fn(Object.fromEntries(new FormData(form))); toast(`Hola, ${u.nombre.split(' ')[0]}`); location.hash = '#inicio'; render(); }
    catch (x) {
      // Si se cortó la respuesta pero la instalación sí terminó en el servidor, se pasa a «Entrar».
      if (x.codigo === 'red' && !estado.instalado) {
        try { if ((await Datos.estadoServidor()).instalado) { toast('La instalación terminó. Entra con tu correo y contraseña.'); vistaAcceso(); return; } } catch { /* sigue el aviso normal */ }
      }
      err.textContent = x.message; err.hidden = false; b.disabled = false;
    }
  });
  const iguales = (d) => { if (d.clave !== d.clave2) throw new Error('Las contraseñas no coinciden.'); };

  if (!estado.instalado) {
    marco(`<h1>Primera instalación</h1><p class="tenue">Crea la cuenta de Iván (puede todo). Usa el correo del dueño del proyecto.</p>
      <form id="f" class="pila" style="gap:.8rem">
        <label class="campo"><span>Nombre</span><input name="nombre" required autocomplete="name"></label>
        <label class="campo"><span>Correo</span><input name="correo" type="email" required autocomplete="email"></label>
        <label class="campo"><span>Contraseña (mínimo 8)</span><input name="clave" type="password" minlength="8" required autocomplete="new-password"></label>
        <label class="campo"><span>Repite la contraseña</span><input name="clave2" type="password" minlength="8" required autocomplete="new-password"></label>
        <p class="acceso-error" hidden></p>
        <button class="boton primario bloque">Instalar y entrar</button>
      </form>`);
    const s = semillaTFM();
    enviar($('#f'), (d) => { iguales(d); return Datos.instalar({ nombre: d.nombre, correo: d.correo, clave: d.clave, catalogo: { tramites: s.tramites, extras: s.extras } }); });
    return;
  }
  const codigo = pestana === 'codigo';
  marco(`<div class="segmentos bloque-seg"><button data-p="entrar" class="${codigo ? '' : 'activo'}">Entrar</button><button data-p="codigo" class="${codigo ? 'activo' : ''}">Tengo un código</button></div>
    ${codigo ? `<form id="f" class="pila" style="gap:.8rem">
        <p class="tenue" style="margin:0">Escribe el código que te dieron y elige tu contraseña.</p>
        <label class="campo"><span>Correo</span><input name="correo" type="email" required autocomplete="email"></label>
        <label class="campo"><span>Código</span><input name="codigo" required placeholder="ABCD-EFGH" autocomplete="one-time-code" style="text-transform:uppercase;letter-spacing:.12em"></label>
        <label class="campo"><span>Nueva contraseña (mínimo 8)</span><input name="clave" type="password" minlength="8" required autocomplete="new-password"></label>
        <label class="campo"><span>Repite la contraseña</span><input name="clave2" type="password" minlength="8" required autocomplete="new-password"></label>
        <p class="acceso-error" hidden></p>
        <button class="boton primario bloque">Activar y entrar</button></form>`
    : `<form id="f" class="pila" style="gap:.8rem">
        <label class="campo"><span>Correo</span><input name="correo" type="email" required autocomplete="email" autofocus></label>
        <label class="campo"><span>Contraseña</span><input name="clave" type="password" required autocomplete="current-password"></label>
        <p class="acceso-error" hidden></p>
        <button class="boton primario bloque">Entrar</button>
        <p class="tenue chico" style="margin:0;text-align:center">¿Olvidaste tu contraseña? Pide a Roxana o a Iván un código nuevo.</p></form>`}`);
  $$('[data-p]', caja).forEach((b) => b.addEventListener('click', () => vistaAcceso(b.dataset.p)));
  enviar($('#f'), (d) => (codigo ? (iguales(d), Datos.activar(d.correo, d.codigo, d.clave)) : Datos.entrar(d.correo, d.clave)));
}

function vistaSinConexion(e) {
  titulo(['Sin conexión']);
  main().innerHTML = `<section class="tarjeta vacio" style="max-width:560px;margin:3rem auto">${ic('nube')}
    <h2 style="margin:.4rem 0">No se pudo cargar la información</h2><p>${h(e.message)}</p>
    <div class="acciones" style="justify-content:center"><button class="boton primario" id="reintentar">${ic('renovar')} Reintentar</button><button class="boton" id="ir-local">Usar prototipo local</button></div></section>`;
  $('#reintentar').addEventListener('click', async () => { try { await Datos.refrescar(); } catch { /* se muestra de nuevo */ } render(); });
  $('#ir-local').addEventListener('click', () => { Conexion.fijar('local'); location.reload(); });
}

window.addEventListener('tfms-sesion', () => { toast('Tu sesión terminó; vuelve a entrar.', 'error'); vistaAcceso(); });
window.addEventListener('unhandledrejection', (e) => { e.preventDefault(); toast(e.reason?.message || 'Algo salió mal', 'error'); });

// ---------- Paleta de búsqueda (Ctrl K) ----------
const paleta = { items: [], sel: 0 };
async function abrirPaleta() {
  const fondo = $('#paleta'); if (!fondo.hidden) return;
  const [personas, cots] = await Promise.all([Datos.listar('personas'), Datos.listar('cotizaciones'), cargaContactos()]);
  const acciones = [
    { g: 'Acciones', t: 'Nueva cotización', i: 'mas', ir: '#cotizacion/nueva' },
    { g: 'Acciones', t: 'Nuevo prospecto', i: 'mas', ir: '#persona/nuevo' },
    ...MENU.map(([r, t, i]) => ({ g: 'Ir a', t, i, ir: '#' + r })),
  ];
  const datos0 = [
    ...personas.map((p) => ({ g: 'Prospectos', t: p.nombre, sub: [p.esEmpresa ? 'Empresa' : empresaDe(null, p, personas)?.nombre, p.estado, p.whatsapp, p.correo].filter(Boolean).join(' · '), av: p.nombre, ir: '#persona/' + p.id, busca: [p.nombre, p.whatsapp, p.correo, textoBuscaContacto(p.nombre)].join(' '), prop: [p.nombre, p.whatsapp, p.correo].join(' '), ct: p.nombre })),
    ...(await Datos.listar('casos')).map((k) => ({ g: 'Casos', t: `${k.id} · ${k.cliente}`, sub: k.estado === 'Abierto' ? `${k.tramite} · paso ${k.paso + 1}` : k.estado, i: 'maletin', ir: '#caso/' + k.id, busca: [k.id, k.cliente, k.tramite, k.folio, textoBuscaContacto(k.cliente)].join(' '), prop: [k.id, k.cliente, k.tramite, k.folio].join(' '), ct: k.cliente })),
    ...cots.map((c) => { const p = personas.find((x) => x.id === c.personaId); return { g: 'Cotizaciones', t: `${c.folio} · ${conEmpresa(c, p, personas)}`, sub: estadoEfectivo(c), i: 'cotizacion', ir: '#cotizacion/' + c.id, busca: [c.folio, p?.nombre, textoBuscaContacto(p?.nombre), ...c.renglones.map((r) => r.nombre)].join(' '), prop: [c.folio, p?.nombre, ...c.renglones.map((r) => r.nombre)].join(' '), ct: p?.nombre }; }),
  ];
  // Cada persona sale una sola vez, con lo que tiene; un caso o cotización aparte solo si se escribe su número o folio.
  const gente = new Map();
  datos0.forEach((d) => {
    const nombre = String(d.ct || '').replace(/\s*\(persona.*\)$/, '').trim(); if (!nombre) return;
    const k = normal(nombre);
    const x = gente.get(k) || gente.set(k, { g: 'Personas', t: nombre, av: nombre, ir: '#ficha/n:' + encodeURIComponent(nombre), busca: [], casos: 0, cots: 0, datos: '' }).get(k);
    x.busca.push(d.busca);
    if (d.g === 'Casos') x.casos++; else if (d.g === 'Cotizaciones') x.cots++; else x.datos = d.sub;
  });
  const personas1 = [...gente.values()].map((x) => ({ ...x, busca: x.busca.join(' '), prop: x.t, ct: x.t, sub: [x.datos, x.casos && `${x.casos} caso${x.casos > 1 ? 's' : ''}`, x.cots && `${x.cots} cotizaci${x.cots > 1 ? 'ones' : 'ón'}`].filter(Boolean).join(' · ') }));
  const datos = [...personas1, ...datos0.filter((d) => d.g !== 'Prospectos').map((d) => ({ ...d, folio: true }))].map((d) => ({ ...d, busca: normal(d.busca), dig: String(d.busca).replace(/\D/g, '') }));
  const input = $('#paleta-input'); input.value = ''; fondo.hidden = false; input.focus();
  const pinta = () => {
    const q = normal(input.value);
    // las personas de Trámites se buscan en el servidor: se abre Trámites con lo escrito (desde ahí, «Ficha»)
    const enTramites = Datos.operacionGuardada && input.value.trim().length >= 2
      ? [{ g: 'Trámites', t: `Buscar «${input.value.trim()}» en Trámites`, i: 'lista', ir: '#tramites/' + encodeURIComponent(input.value.trim()) }] : [];
    // Cada palabra escrita debe aparecer (en cualquier orden); los dígitos se comparan sin espacios, guiones ni «+52».
    const cq = consultaBusca(input.value), pals = cq.pals;
    const puntua = (d) => {
      if (!coincide(d.busca, cq, true)) return -1;
      if (!pals.every((w) => d.busca.includes(w))) return 1; // solo coincidió por los dígitos
      const t = normal(d.t);
      return t === q ? 4 : t.startsWith(q) ? 3 : pals.every((w) => t.includes(w)) ? 2 : 1;
    };
    if (q) {
      const porGrupo = {};
      datos.forEach((d) => { if (d.folio && !(/\d/.test(q) && normal(d.t.split(' · ')[0]).includes(q))) return; const p = puntua(d); if (p >= 0) (porGrupo[d.g] ||= []).push([p, d]); });
      const sale = [];
      for (const g of ['Personas', 'Casos', 'Cotizaciones']) {
        const l = (porGrupo[g] || []).sort((a, b) => b[0] - a[0]).map((x) => x[1]);
        sale.push(...l.slice(0, 12));
        if (l.length > 12) sale.push({ g, t: `…y ${l.length - 12} más en ${g}: escribe más letras para acotar`, i: 'buscar', ir: g === 'Personas' ? '#fichas' : g === 'Casos' ? '#casos' : '#cotizaciones', aviso: true });
      }
      paleta.items = [...acciones.filter((a) => normal(a.t).includes(q)), ...sale, ...enTramites];
    } else paleta.items = [...acciones, ...datos.filter((d) => d.g === 'Personas').slice(0, 4)];
    paleta.sel = Math.min(paleta.sel, Math.max(0, paleta.items.length - 1));
    let grupo = '';
    $('#paleta-lista').innerHTML = paleta.items.map((it, k) => {
      const cab = it.g !== grupo ? `<li class="paleta-grupo">${(grupo = it.g)}</li>` : '';
      return `${cab}<li class="paleta-item ${k === paleta.sel ? 'sel' : ''}" data-k="${k}">${it.av ? avatar(it.av, 'chico') : `<span class="ic">${ic(it.i)}</span>`}<span>${h(it.t)}</span>${(() => { const sub = [it.sub, it.ct ? motivoContacto(it.ct, it.prop, q) : ''].filter(Boolean).join(' · '); return sub ? `<small>${h(sub)}</small>` : ''; })()}</li>`;
    }).join('') || '<li class="vacio">Nadie con ese nombre</li>';
    $('.paleta-item.sel')?.scrollIntoView({ block: 'nearest' });
  };
  paleta.pinta = pinta; paleta.sel = 0; input.oninput = () => { paleta.sel = 0; pinta(); }; pinta();
}
function cerrarPaleta() { $('#paleta').hidden = true; }
function irPaleta(k) { const it = paleta.items[k]; if (!it) return; cerrarPaleta(); location.hash = it.ir; }
$('#abrir-paleta').addEventListener('click', abrirPaleta);

// Tema claro u oscuro: el botón de la barra lo cambia y se recuerda en este navegador; sin elegir, sigue al sistema.
function aplicarTema(t) {
  document.documentElement.dataset.tema = t;
  const b = $('#cambiar-tema'), otro = t === 'oscuro' ? 'claro' : 'oscuro';
  if (b) { b.innerHTML = ic(otro === 'oscuro' ? 'luna' : 'sol'); b.title = b.ariaLabel = 'Cambiar a tema ' + otro; }
}
aplicarTema(document.documentElement.dataset.tema === 'oscuro' ? 'oscuro' : 'claro');
$('#cambiar-tema').addEventListener('click', () => {
  const t = document.documentElement.dataset.tema === 'oscuro' ? 'claro' : 'oscuro';
  try { localStorage.setItem('tfms-tema', t); } catch {}
  aplicarTema(t);
});
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => { let t = null; try { t = localStorage.getItem('tfms-tema'); } catch {} if (!t) aplicarTema(e.matches ? 'oscuro' : 'claro'); });
$('#paleta').addEventListener('click', (e) => { if (e.target.id === 'paleta') cerrarPaleta(); const li = e.target.closest('.paleta-item'); if (li) irPaleta(+li.dataset.k); });
$('#paleta-input').addEventListener('keydown', (e) => {
  if (e.key === 'ArrowDown') { paleta.sel = Math.min(paleta.sel + 1, paleta.items.length - 1); paleta.pinta(); e.preventDefault(); }
  if (e.key === 'ArrowUp') { paleta.sel = Math.max(paleta.sel - 1, 0); paleta.pinta(); e.preventDefault(); }
  if (e.key === 'Enter') { e.preventDefault(); irPaleta(paleta.sel); }
  if (e.key === 'Escape') cerrarPaleta();
});
document.addEventListener('keydown', (e) => {
  const escribiendo = /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName);
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); $('#paleta').hidden ? abrirPaleta() : cerrarPaleta(); }
  else if (e.key === '/' && !escribiendo && !$('#dialogo').open) { e.preventDefault(); abrirPaleta(); }
});

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  // La copia guardada abre al instante. La página nunca se recarga sola (se podría perder lo que se está escribiendo):
  // cuando hay versión nueva lo avisa el botón «Actualizar app» y cada quien decide cuándo.
  navigator.serviceWorker.register('sw.js').then((r) => { r.update().catch(() => {}); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') r.update().catch(() => {}); }); }).catch(() => {});
}

// Botón verde fijo arriba: siempre disponible; resalta cuando hay una versión nueva publicada.
// Actualizar = bajar los archivos sin la copia del navegador, borrar la caché de la app y recargar.
// No se desregistra el service worker (así se conservan las suscripciones de avisos push).
(function botonActualizar() {
  const b = document.createElement('button');
  b.type = 'button'; b.id = 'btn-actualizar'; b.className = 'btn-actualizar no-imprimir';
  b.title = 'Borra la copia guardada de la app y la recarga con lo más nuevo';
  b.innerHTML = '<span class="ba-txt">Actualizar app</span>';
  document.body.appendChild(b);
  const txt = b.querySelector('.ba-txt');
  // Se compara la versión publicada (sw.js) con la de esta página (VERSION_APP): por eso las dos se suben siempre juntas.
  const leerVersion = async () => { const t = await (await fetch('sw.js?v=' + Date.now(), { cache: 'no-store' })).text(); const m = t.match(/const VERSION = '([^']+)'/); return m && m[1]; };
  async function hayNueva() {
    try {
      const reg = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : null;
      if (reg) await reg.update().catch(() => {});
      const v = await leerVersion();
      if (v && v !== VERSION_APP) { b.classList.add('nueva'); txt.textContent = 'Hay versión nueva · Actualizar'; window.dispatchEvent(new Event('tfm-version-nueva')); }
    } catch (e) { /* sin conexión */ }
  }
  // Nunca se queda trabado: cada paso tiene tiempo máximo y, pase lo que pase, a los 10 s se recarga.
  const conLimite = (p, ms) => Promise.race([Promise.resolve(p).catch(() => null), new Promise((r) => setTimeout(r, ms))]);
  b.addEventListener('click', async () => {
    b.disabled = true; txt.textContent = 'Actualizando…';
    const recargar = () => { try { location.reload(); } catch (e) { location.href = location.href; } };
    setTimeout(recargar, 10000);
    try {
      const reg = 'serviceWorker' in navigator ? await conLimite(navigator.serviceWorker.getRegistration(), 2000) : null;
      if (reg) await conLimite(reg.update(), 3000);
      const sw = await conLimite((async () => (await fetch('sw.js?v=' + Date.now(), { cache: 'no-store' })).text())(), 4000) || '';
      const lista = (sw.match(/const ARCHIVOS = \[([^\]]*)\]/) || [, ''])[1].match(/'([^']+)'/g) || [];
      await conLimite(Promise.all(lista.map((u) => fetch(u.slice(1, -1), { cache: 'reload' }).catch(() => null))), 5000);
      if (window.caches) await conLimite(caches.keys().then((ks) => Promise.all(ks.map((k) => caches.delete(k)))), 2000);
    } catch (e) { /* se recarga igual */ }
    recargar();
  });
  hayNueva();
  if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('controllerchange', hayNueva);
  setInterval(hayNueva, 60 * 1000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') hayNueva(); });
})();
window.addEventListener('DOMContentLoaded', render);
