/* Subida de archivos a la función «subida» (la misma que usa el formulario del cliente), con el link de la persona.
   La usan la pestaña Archivos de la ficha y la página subir.html del cliente. El archivo va a Storage y el servidor lo acomoda en el archivo. */
(function (g) {
  const MAX = 15 * 1024 * 1024;
  // campo = nombre que la tabla campo_tipo convierte en el tipo de documento (etapa 1 del visor).
  const TIPOS = [
    ['f_pasaporte', 'Pasaporte'], ['f_ine', 'INE'], ['f_foto', 'Foto'], ['f_estadosCuenta', 'Estado de cuenta'], ['f_comprobantes', 'Comprobantes de ingresos'],
    ['f_boletos', 'Vuelos'], ['f_hotel', 'Hotel'], ['f_visaAnterior', 'Visa anterior'], ['f_visaUSA', 'Visa USA'], ['f_actaMenor', 'Acta de nacimiento'],
    ['f_actaMatrimonio', 'Acta de matrimonio'], ['f_cartaInvitacion', 'Carta de invitación'], ['f_otros', 'Otro']
  ].map(([campo, nombre]) => ({ campo, nombre }));

  // El tipo de documento según el nombre del archivo (el orden importa: «visa anterior» antes que «visa», «carta» antes que «formulario»).
  const POR_NOMBRE = [
    [/acompa/, 'Pasaporte del acompanante'], [/pasaporte|passport/, 'Pasaporte'], [/\bine\b|\bife\b|credencial/, 'INE'],
    [/visa (anterior|previa|vieja|pasada)|previous .*visa|old .*visa/, 'Visa anterior'], [/visa .*(usa|eeuu|ee uu|american|estados unidos)|(usa|american) visa/, 'Visa USA'],
    [/\bfoto\b|\bfotografia\b|photo|selfie/, 'Foto'], [/estados? (de )?cuenta|edo\.? ?(de )?(cta|cuenta)|bank statement/, 'Estado de cuenta'],
    [/nomina|comprobantes? (de )?ingreso|recibo de (sueldo|nomina)/, 'Comprobantes de ingresos'], [/vuelo|boleto|itinerario|flight|boarding/, 'Vuelos'],
    [/hotel|hospedaje|reserva|booking|airbnb/, 'Hotel'], [/acta .*nac/, 'Acta de nacimiento'], [/acta .*matr/, 'Acta de matrimonio'],
    [/invitation|invitacion/, 'Carta de invitación'], [/\bcarta\b|letter/, 'Carta'], [/formulario|solicitud|confirmacion|\bforma\b|application/, 'Formulario'], [/licencia/, 'Licencia de conducir']
  ];
  function tipoDeNombre(nombre) {
    const n = String(nombre || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[_\-]+/g, ' ');
    const t = POR_NOMBRE.find(([re]) => re.test(n));
    return t ? t[1].replace('acompanante', 'acompañante') : 'Otro';
  }
  const campoDe = (tipo) => (tipo === 'Pasaporte del acompañante' ? 'f_pasaporteTercero' : (TIPOS.find((t) => t.nombre === tipo) || { campo: 'f_otros' }).campo);

  async function pide(cfg, fn, args) {
    const cab = { 'Content-Type': 'text/plain;charset=utf-8' };
    if (cfg.apikey) { cab.Authorization = 'Bearer ' + cfg.apikey; cab.apikey = cfg.apikey; }
    let r;
    try { r = await fetch(cfg.url.replace(/\/app$/, '/subida'), { method: 'POST', headers: cab, body: JSON.stringify({ fn, args }) }); }
    catch (e) { throw new Error('Sin conexión. Revisa tu internet.'); }
    const j = await r.json().catch(() => null);
    if (!j || !j.ok) throw new Error((j && j.error) || 'No se pudo subir el archivo.');
    return j.data;
  }

  /** Sube un archivo (File o Blob con .name) al link `token` como el documento `campo`. */
  async function sube(cfg, token, campo, archivo) {
    const tipo = TIPOS.find((t) => t.campo === campo) || (campo === 'f_pasaporteTercero' ? { nombre: 'Pasaporte del acompañante' } : null);
    if (!tipo) throw new Error('Elige qué documento es.');
    if (!archivo.size) throw new Error('El archivo está vacío.');
    if (archivo.size > MAX) throw new Error('El archivo pesa más de 15 MB.');
    const mime = archivo.type || 'application/octet-stream';
    const id = 'av' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    const f = await pide(cfg, 'firma', [token, campo, tipo.nombre, archivo.name, mime, archivo.size, id]);
    if (f && f.repetido) return;
    const fd = new FormData(); fd.append('cacheControl', '3600'); fd.append('', archivo, archivo.name);
    const r = await fetch(f.url, { method: 'PUT', headers: { 'x-upsert': 'true' }, body: fd });
    if (!r.ok) throw new Error('El archivo no llegó completo. Vuelve a intentarlo.');
    await pide(cfg, 'subido', [token, campo, tipo.nombre, archivo.name, mime, id]);
  }

  g.SubidaTFM = { TIPOS, sube, tipoDeNombre, campoDe };
})(typeof window !== 'undefined' ? window : globalThis);
