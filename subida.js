/* Subida de archivos a la función «subida» (la misma que usa el formulario del cliente), con el link de la persona.
   La usan la pestaña Archivos de la ficha y la página subir.html del cliente. El archivo va a Storage y el servidor lo pasa a Drive. */
(function (g) {
  const MAX = 15 * 1024 * 1024;
  // campo = nombre que la tabla campo_tipo convierte en el tipo de documento (etapa 1 del visor).
  const TIPOS = [
    ['f_pasaporte', 'Pasaporte'], ['f_ine', 'INE'], ['f_foto', 'Foto'], ['f_estadosCuenta', 'Estado de cuenta'], ['f_comprobantes', 'Comprobantes de ingresos'],
    ['f_boletos', 'Vuelos'], ['f_hotel', 'Hotel'], ['f_visaAnterior', 'Visa anterior'], ['f_visaUSA', 'Visa USA'], ['f_actaMenor', 'Acta de nacimiento'],
    ['f_actaMatrimonio', 'Acta de matrimonio'], ['f_otros', 'Otro']
  ].map(([campo, nombre]) => ({ campo, nombre }));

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
    const tipo = TIPOS.find((t) => t.campo === campo);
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

  g.SubidaTFM = { TIPOS, sube };
})(typeof window !== 'undefined' ? window : globalThis);
