// Importar los prospectos de Odoo desde el archivo exportado del CRM (.xlsx o .csv).
// El archivo se lee aquí, en el navegador; al servidor solo se mandan las personas ya agrupadas. No se escribe nada en Odoo.

// ---------- Leer el archivo ----------
async function odooLeeXlsx(buf) {
  const u8 = new Uint8Array(buf); const dv = new DataView(buf);
  let fin = u8.length - 22;
  while (fin >= 0 && dv.getUint32(fin, true) !== 0x06054b50) fin--;
  if (fin < 0) throw new Error('El archivo no parece un .xlsx válido.');
  const partes = {}; let p = dv.getUint32(fin + 16, true);
  for (let i = 0; i < dv.getUint16(fin + 10, true); i++) {
    const metodo = dv.getUint16(p + 10, true); const tam = dv.getUint32(p + 20, true);
    const ln = dv.getUint16(p + 28, true); const salto = ln + dv.getUint16(p + 30, true) + dv.getUint16(p + 32, true);
    partes[new TextDecoder().decode(u8.subarray(p + 46, p + 46 + ln))] = { metodo, tam, en: dv.getUint32(p + 42, true) };
    p += 46 + salto;
  }
  const texto = async (nombre) => {
    const f = partes[nombre]; if (!f) return '';
    const ini = f.en + 30 + dv.getUint16(f.en + 26, true) + dv.getUint16(f.en + 28, true);
    const datos = u8.subarray(ini, ini + f.tam);
    if (f.metodo === 0) return new TextDecoder().decode(datos);
    return new Response(new Blob([datos]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
  };
  const xml = (t) => new DOMParser().parseFromString(t || '<x/>', 'application/xml');
  const etiquetas = (el, n) => [...el.getElementsByTagName(n)];
  const compartidas = etiquetas(xml(await texto('xl/sharedStrings.xml')), 'si').map((si) => etiquetas(si, 't').map((t) => t.textContent).join(''));
  const hoja = Object.keys(partes).filter((k) => /^xl\/worksheets\/sheet\d+\.xml$/.test(k)).sort()[0];
  if (!hoja) throw new Error('El archivo no tiene hojas.');
  return etiquetas(xml(await texto(hoja)), 'row').map((fila) => {
    const r = [];
    etiquetas(fila, 'c').forEach((c, i) => {
      const letras = String(c.getAttribute('r') || '').replace(/\d/g, '');
      const col = letras ? [...letras].reduce((s, l) => s * 26 + l.charCodeAt(0) - 64, 0) - 1 : i;
      const t = c.getAttribute('t'); const v = etiquetas(c, 'v')[0]?.textContent ?? '';
      r[col] = t === 's' ? compartidas[+v] || '' : t === 'inlineStr' ? etiquetas(c, 't').map((x) => x.textContent).join('') : v;
    });
    return Array.from(r, (x) => x ?? '');
  });
}

function odooLeeCsv(texto) {
  const t = texto.replace(/^﻿/, '');
  const primera = t.slice(0, t.indexOf('\n') + 1 || t.length);
  const sep = (primera.match(/;/g) || []).length > (primera.match(/,/g) || []).length ? ';' : ',';
  const filas = []; let fila = []; let celda = ''; let comillas = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (comillas) { if (ch === '"') { if (t[i + 1] === '"') { celda += '"'; i++; } else comillas = false; } else celda += ch; }
    else if (ch === '"') comillas = true;
    else if (ch === sep) { fila.push(celda); celda = ''; }
    else if (ch === '\n') { fila.push(celda); filas.push(fila); fila = []; celda = ''; }
    else if (ch !== '\r') celda += ch;
  }
  if (celda !== '' || fila.length) { fila.push(celda); filas.push(fila); }
  return filas;
}

// ---------- Interpretar las filas ----------
const ODOO_COLUMNAS = {
  oportunidad: ['oportunidad', 'opportunity', 'name'],
  contacto: ['nombre del contacto', 'nombre de contacto', 'contact name', 'contact_name'],
  cliente: ['cliente', 'contacto', 'customer', 'contact', 'partner_id', 'partner_id/display_name', 'partner_id/name'],
  telefono: ['telefono', 'phone', 'movil', 'mobile'],
  correo: ['correo electronico', 'email', 'email_from', 'correo'],
  etapa: ['etapa', 'stage', 'stage_id', 'stage_id/name'],
  creado: ['creado el', 'fecha de creacion', 'created on', 'create_date'],
  activo: ['activo', 'active'],
  razon: ['razon de perdida', 'motivo de perdida', 'lost reason', 'lost_reason_id', 'lost_reason_id/name'],
  ganado: ['ganado', 'won', 'won_status'],
};

/** AAAA-MM-DD desde un número de Excel, una fecha ISO o dd/mm/aaaa. '' si no se entiende. */
function odooFecha(v) {
  const s = String(v ?? '').trim(); if (!s) return '';
  if (/^\d{5}(\.\d+)?$/.test(s)) return new Date(Date.UTC(1899, 11, 30) + Math.floor(+s) * 86400000).toISOString().slice(0, 10);
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/); if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return '';
}
function odooTelefono(v) {
  let d = String(v || '').includes('@') ? '' : String(v || '').replace(/\D/g, '');
  if (d.length === 13 && d.startsWith('521')) d = d.slice(3); else if (d.length === 12 && d.startsWith('52')) d = d.slice(2);
  return d.length >= 8 && d.length <= 15 ? d : '';
}
/** Mismo primer nombre y, además, dos palabras en común o un nombre contenido en el otro (la misma regla del servidor). */
function odooNombresParecidos(a, b) {
  const p = normal(a).split(/\s+/).filter(Boolean); const q = normal(b).split(/\s+/).filter(Boolean);
  if (!p.length || !q.length || p[0] !== q[0]) return false;
  const comunes = p.filter((x) => q.includes(x)).length;
  return comunes >= 2 || comunes === Math.min(p.length, q.length);
}

function odooLeads(filas) {
  const enc = (filas[0] || []).map((x) => normal(String(x)).trim());
  const col = {};
  Object.entries(ODOO_COLUMNAS).forEach(([k, alias]) => { for (const a of alias) { const i = enc.indexOf(a); if (i >= 0) { col[k] = i; break; } } });
  const faltan = [];
  if (col.contacto === undefined && col.cliente === undefined && col.oportunidad === undefined) faltan.push('Nombre del contacto');
  if (col.etapa === undefined) faltan.push('Etapa');
  if (col.creado === undefined) faltan.push('Creado el');
  if (col.telefono === undefined) faltan.push('Teléfono');
  if (col.activo === undefined) faltan.push('Activo');
  if (faltan.length) throw new Error(`Al archivo le faltan columnas: ${faltan.join(', ')}. Vuelve a exportar incluyéndolas.`);
  const dato = (f, k) => (col[k] === undefined ? '' : String(f[col[k]] ?? '').trim());
  return filas.slice(1).filter((f) => f.some((x) => String(x ?? '').trim())).map((f) => {
    const oportunidad = dato(f, 'oportunidad');
    const cliente = dato(f, 'cliente').split(',').pop().trim(); // Odoo escribe «Empresa, Persona»
    const nombre = (dato(f, 'contacto') || cliente || oportunidad.replace(/^(re:\s*)?oportunidad de\s+/i, '')).replace(/\s+/g, ' ').trim();
    const tel = dato(f, 'telefono'); const correoCrudo = `${dato(f, 'correo')} ${tel.includes('@') ? tel : ''}`;
    return {
      nombre, oportunidad, telefono: odooTelefono(tel), correo: (correoCrudo.match(/[^\s<>,;"']+@[^\s<>,;"']+\.[^\s<>,;"']+/) || [''])[0].toLowerCase(),
      etapa: dato(f, 'etapa'), creado: odooFecha(dato(f, 'creado')), razon: dato(f, 'razon'),
      perdido: /^(false|falso|no|0)$/i.test(dato(f, 'activo')) || /perdid|^lost$/i.test(dato(f, 'ganado')),
    };
  });
}

/** Una persona por cada nombre + teléfono (o correo): las familias que comparten número quedan separadas. */
function odooPersonas(leads) {
  const personas = []; const porTel = new Map(); const porCorreo = new Map(); const porNombre = new Map();
  const pon = (m, k, p) => { if (!k) return; const l = m.get(k) || []; if (!l.includes(p)) l.push(p); m.set(k, l); };
  leads.filter((l) => l.nombre).sort((a, b) => (a.creado || '9').localeCompare(b.creado || '9')).forEach((l) => {
    let p = (porTel.get(l.telefono) || []).find((x) => odooNombresParecidos(x.nombre, l.nombre))
      || (porCorreo.get(l.correo) || []).find((x) => odooNombresParecidos(x.nombre, l.nombre))
      || (porNombre.get(normal(l.nombre)) || []).find((x) => !l.telefono || !x.whatsapp);
    if (!p) { p = { nombre: l.nombre, whatsapp: '', correo: '', creado: l.creado, leads: [] }; personas.push(p); }
    if (l.nombre.length > p.nombre.length) p.nombre = l.nombre;
    p.whatsapp = l.telefono || p.whatsapp; p.correo = l.correo || p.correo; p.leads.push(l);
    pon(porTel, l.telefono, p); pon(porCorreo, l.correo, p); pon(porNombre, normal(l.nombre), p);
  });
  return personas.map((p) => {
    const vivos = p.leads.filter((l) => !l.perdido);
    // con varios leads manda lo pendiente: En trámite, luego pagado, Prospecto y al final lo ya finalizado
    const hay = (re) => vivos.some((l) => re.test(l.etapa));
    const estado = !vivos.length ? 'Perdido' : hay(/en tr[aá]mite/i) ? 'En trámite' : hay(/pagado/i) ? 'Trámite pagado'
      : hay(/prospecto/i) ? 'Prospecto' : hay(/finaliz|ganad|won/i) ? 'Trámite finalizado' : 'Prospecto';
    const notas = p.leads.map((l) => ({ fecha: l.creado || p.creado || hoyISO(), texto: `Odoo: ${l.oportunidad || l.nombre} · ${l.etapa || 'sin etapa'}${l.perdido ? ` · perdido${l.razon ? ` (${l.razon})` : ''}` : ''}`.slice(0, 300) }));
    return { nombre: p.nombre, whatsapp: p.whatsapp, correo: p.correo, creado: p.creado || hoyISO(), estado, notas };
  });
}

// ---------- Tarjeta en Ajustes ----------
function tarjetaImportarOdoo() {
  return `<section class="tarjeta">
      <div class="tarjeta-cab"><h2>Importar de Odoo</h2><span class="pildora">No cambia nada en Odoo</span></div>
      <div class="tarjeta-cuerpo pila" style="gap:.6rem">
        <p class="tenue chico" style="margin:0">Sube el archivo exportado del CRM de Odoo (.xlsx o .csv) con las columnas Oportunidad, Nombre del contacto, Cliente, Teléfono, Correo electrónico, Etapa, Creado el, Activo y Razón de pérdida. Primero se muestra qué haría; no borra ni pisa lo que ya está.</p>
        <input type="file" id="odoo-archivo" accept=".xlsx,.csv">
        <div id="odoo-resultado"></div>
      </div>
    </section>`;
}
function conectarImportarOdoo() {
  const entrada = $('#odoo-archivo'); if (!entrada) return;
  const caja = $('#odoo-resultado');
  const aviso = (t) => { caja.innerHTML = `<p class="tenue chico" style="margin:0">${h(t)}</p>`; };
  const resumen = (r, leidos, hecho) => `
    ${hecho ? `<p style="margin:0"><b>Listo.</b> Respaldo previo: ${h(r.respaldo || '')}</p>` : ''}
    <ul class="chico" style="margin:.2rem 0;padding-left:1.1rem">
      <li>Leads leídos en el archivo: <b>${leidos}</b></li>
      <li>Personas ${hecho ? 'creadas' : 'que se crearían'}: <b>${r.nuevas}</b>${r.nuevas ? ` (${Object.entries(r.estados || {}).map(([e, n]) => `${n} ${h(e)}`).join(', ')})` : ''}</li>
      <li>Personas que ya estaban y ${hecho ? 'se completaron' : 'se completarían'}: <b>${r.actualizadas}</b></li>
      <li>Sin cambios: <b>${r.sinCambio}</b>${r.saltadas ? ` · sin nombre: ${r.saltadas}` : ''}</li>
    </ul>
    ${!hecho && (r.ejemplos || []).length ? `<p class="tenue chico" style="margin:0">Por ejemplo: ${r.ejemplos.map(h).join(', ')}…</p>` : ''}`;
  entrada.addEventListener('change', async () => {
    const archivo = entrada.files[0]; if (!archivo) return;
    entrada.disabled = true;
    try {
      aviso('Leyendo el archivo…');
      const buf = await archivo.arrayBuffer();
      const filas = /\.xlsx$/i.test(archivo.name) ? await odooLeeXlsx(buf) : odooLeeCsv(new TextDecoder().decode(buf));
      const leads = odooLeads(filas); const personas = odooPersonas(leads);
      if (!personas.length) throw new Error('No encontré personas en el archivo.');
      aviso(`Comparando ${personas.length} personas con las de la app…`);
      const r = await Datos.importarOdoo(personas, false);
      const cambios = r.nuevas + r.actualizadas;
      caja.innerHTML = resumen(r, leads.length, false) + (cambios ? `<div class="acciones" style="margin-top:.6rem"><button id="odoo-aplicar" class="boton primario">${ic('bajar')} Importar ${cambios} persona(s)</button></div>` : '<p class="tenue chico" style="margin:.4rem 0 0">No hay nada nuevo que importar.</p>');
      $('#odoo-aplicar')?.addEventListener('click', async (e) => {
        if (!(await confirmar({ titulo: '¿Importar de Odoo?', texto: `Se crean ${r.nuevas} prospecto(s) y se completan ${r.actualizadas}. Antes se hace un respaldo. Odoo no cambia.`, boton: 'Importar' }))) return;
        e.target.disabled = true;
        try { aviso('Importando… puede tardar un minuto. No cierres la app.'); const j = await Datos.importarOdoo(personas, true); caja.innerHTML = resumen(j, leads.length, true); toast('Importación terminada'); }
        catch (err) { aviso(err.message); toast(err.message, 'error'); }
      });
    } catch (err) { aviso(err.message); toast(err.message, 'error'); }
    finally { entrada.disabled = false; entrada.value = ''; }
  });
}

// ---------- Correos de los formularios ya enviados ----------
// Los formularios nuevos pasan el correo al prospecto solos; esto completa los que ya estaban enviados.
function tarjetaCorreos() {
  return `<section class="tarjeta">
      <div class="tarjeta-cab"><h2>Correos de los formularios</h2></div>
      <div class="tarjeta-cuerpo pila" style="gap:.6rem">
        <p class="tenue chico" style="margin:0">Cuando un cliente envía su formulario, su correo pasa solo a su prospecto. Aquí se completan los de formularios enviados antes. No cambia un correo que ya exista.</p>
        <div class="acciones"><button id="cf-revisar" class="boton">${ic('buscar')} Revisar</button></div>
        <div id="cf-resultado"></div>
      </div>
    </section>`;
}
function conectarCorreos() {
  const boton = $('#cf-revisar'); if (!boton) return;
  const caja = $('#cf-resultado');
  const resumen = (r, hecho) => `<ul class="chico" style="margin:.2rem 0;padding-left:1.1rem">
      <li>Formularios enviados: <b>${r.formularios}</b></li>
      <li>Prospectos ${hecho ? 'completados' : 'que se completarían'}: <b>${r.completar}</b></li>
      <li>Ya tenían ese correo: ${r.yaTenian} · tienen otro (no se cambia): ${r.distintos} · sin prospecto claro: ${r.sinPersona} · formulario sin correo: ${r.sinCorreo}</li></ul>`;
  boton.addEventListener('click', async () => {
    boton.disabled = true; caja.innerHTML = '<p class="tenue chico" style="margin:0">Leyendo los formularios…</p>';
    try {
      const r = await Datos.correosFormularios(false);
      caja.innerHTML = resumen(r, false) + (r.completar ? `<div class="acciones"><button id="cf-aplicar" class="boton primario">${ic('bajar')} Completar ${r.completar} correo(s)</button></div>` : '');
      $('#cf-aplicar')?.addEventListener('click', async (e) => {
        e.target.disabled = true;
        try { caja.innerHTML = resumen(await Datos.correosFormularios(true), true); toast('Correos completados'); }
        catch (err) { toast(err.message, 'error'); e.target.disabled = false; }
      });
    } catch (err) { caja.innerHTML = ''; toast(err.message, 'error'); }
    finally { boton.disabled = false; }
  });
}

// ---------- Pasar a las etapas de Odoo (una sola vez) ----------
const ETAPAS_ANTERIORES = ['Nuevo', 'Contactado', 'Cotizado', 'Ganado'];
function tarjetaEtapas() { return '<div id="et-caja"></div>'; }
async function conectarEtapas() {
  const caja = $('#et-caja'); if (!caja) return;
  const faltan = (await Datos.listar('personas')).filter((p) => ETAPAS_ANTERIORES.includes(p.estado)).length;
  if (!faltan || !document.body.contains(caja)) return;
  caja.innerHTML = `<section class="tarjeta">
      <div class="tarjeta-cab"><h2>Etapas como en Odoo</h2></div>
      <div class="tarjeta-cuerpo pila" style="gap:.6rem">
        <p class="tenue chico" style="margin:0">${faltan} persona(s) siguen con las etapas anteriores. Se pasan según sus casos y su historial de Odoo; antes se hace un respaldo.</p>
        <div class="acciones"><button id="et-revisar" class="boton">${ic('buscar')} Revisar</button></div>
        <div id="et-resultado"></div>
      </div>
    </section>`;
  const lista = (r) => `<ul class="chico" style="margin:.2rem 0;padding-left:1.1rem">${Object.entries(r.etapas).map(([e, n]) => `<li>${h(e)}: <b>${n}</b></li>`).join('')}</ul>`;
  $('#et-revisar').addEventListener('click', async (ev) => {
    ev.target.disabled = true; const sale = $('#et-resultado');
    try {
      const r = await Datos.etapasOdoo(false);
      sale.innerHTML = lista(r) + `<div class="acciones"><button id="et-aplicar" class="boton primario">Pasar ${r.cambian} persona(s)</button></div>`;
      $('#et-aplicar').addEventListener('click', async (e) => {
        if (!(await confirmar({ titulo: '¿Cambiar a las etapas de Odoo?', texto: `Cambia la etapa de ${r.cambian} persona(s). Antes se hace un respaldo.`, boton: 'Cambiar' }))) return;
        e.target.disabled = true; sale.innerHTML = '<p class="tenue chico" style="margin:0">Cambiando…</p>';
        try { const j = await Datos.etapasOdoo(true); sale.innerHTML = `<p style="margin:0"><b>Listo.</b> Respaldo previo: ${h(j.respaldo || '')}</p>` + lista(j); toast('Etapas actualizadas'); }
        catch (err) { sale.innerHTML = ''; toast(err.message, 'error'); }
      });
    } catch (err) { toast(err.message, 'error'); } finally { ev.target.disabled = false; }
  });
}
