/** Formulario original (PDF llenable) subido a mano: saca el valor de cada casilla en el navegador, sin IA y sin costo. */
async function leerCamposPdf(PDFLib, bytes) {
  const doc = await PDFLib.PDFDocument.load(bytes, { ignoreEncryption: true });
  const salida = [];
  doc.getForm().getFields().forEach((f) => {
    let v = '';
    try {
      if (f instanceof PDFLib.PDFCheckBox) v = f.isChecked() ? 'Sí' : '';
      else if (f instanceof PDFLib.PDFTextField) v = f.getText() || '';
      else if (f instanceof PDFLib.PDFDropdown || f instanceof PDFLib.PDFOptionList) v = (f.getSelected() || []).join(', ');
      else if (f instanceof PDFLib.PDFRadioGroup) v = f.getSelected() || '';
    } catch (e) { /* una casilla ilegible se ignora */ }
    salida.push({ n: f.getName(), v: String(v) });
  });
  return salida;
}

// ---------- Pantalla de la app (solo en el navegador) ----------
const PDF_LIB_URL = 'https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js';
const PDF_LIB_SRI = 'sha384-weMABwrltA6jWR8DDe9Jp5blk+tZQh7ugpCsF3JwSA53WZM9/14PjS5LAJNHNjAI';
/** Trámites cuyo formulario original sabe leer el servidor (AppFormulario.gs → FORM_MAPAS_). */
const FORM_ORIGINAL_TRAMITES = /^(visa-usa|visa-canada|visa-china-e|evisa-tailandia)/;
let cargandoPdfLib = null;
function cargarPdfLib() {
  if (window.PDFLib) return Promise.resolve(window.PDFLib);
  return cargandoPdfLib || (cargandoPdfLib = new Promise((ok, mal) => {
    const s = document.createElement('script');
    s.src = PDF_LIB_URL; s.integrity = PDF_LIB_SRI; s.crossOrigin = 'anonymous';
    s.onload = () => ok(window.PDFLib);
    s.onerror = () => { cargandoPdfLib = null; mal(new Error('No pude cargar el lector de PDF (¿hay internet?).')); };
    document.head.appendChild(s);
  }));
}
/** Espera una promesa como máximo `ms`; si no responde, falla con un mensaje claro (así la pantalla nunca se queda callada). */
const conLimite = (promesa, ms, mensaje) => Promise.race([promesa, new Promise((_, mal) => setTimeout(() => mal(new Error(mensaje)), ms))]);
const aBase64 = (bytes) => { let b = ''; for (let i = 0; i < bytes.length; i += 0x8000) b += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(b); };

/** io = { lee(campos) → propuesta, guarda({ respuestas, extras, pdf }) }: casos de la app o panel de China integral.
 * «Subir formulario original»: elige el PDF, la app lo lee, se revisa y solo al confirmar se guarda. Devuelve true si se guardó. */
async function subirFormularioOriginal(io) {
  try { return await subirFormularioOriginal_(io); } catch (err) { console.error('[formulario original]', err); toast('Falló en la pantalla: ' + (err && err.message ? err.message : err), 'error'); return false; }
}
async function subirFormularioOriginal_(io) {
  const lee = await abrirDialogo(`
    <div class="dialogo-cab"><h2>Subir formulario original</h2><p>Elige el PDF que llenó el cliente (el formato de TFM). La app lo lee aquí mismo, sin costo, y te lo muestra para revisar antes de guardar nada.</p></div>
    <div class="dialogo-cuerpo pila"><label class="campo"><span>Archivo PDF</span><input type="file" id="fo-archivo" accept="application/pdf,.pdf"></label><p class="tenue chico" id="fo-estado" style="margin:0"></p></div>
    <div class="dialogo-pie"><button class="boton fantasma" data-cerrar>Cancelar</button></div>`,
  (dlg, cerrar) => {
    $('#fo-archivo', dlg).addEventListener('change', async (e) => {
      const f = e.target.files[0]; if (!f) return;
      const est = $('#fo-estado', dlg), t0 = Date.now();
      const paso = (t) => { est.textContent = t; console.log('[formulario original]', t, ((Date.now() - t0) / 1000).toFixed(1) + ' s'); };
      e.target.disabled = true;
      try {
        paso('1/3 Abriendo el PDF…');
        const bytes = new Uint8Array(await f.arrayBuffer());
        const lib = await conLimite(cargarPdfLib(), 30000, 'No pude cargar el lector de PDF en 30 segundos. Revisa tu internet y vuelve a intentar.');
        const campos = await conLimite(leerCamposPdf(lib, bytes), 30000, 'El PDF tardó demasiado en leerse.');
        if (!campos.some((x) => String(x.v).trim())) throw new Error('Ese PDF no trae datos escritos en sus casillas (¿es una foto o un escaneo?). Por ahora solo leo el formulario llenado en la computadora; si es un escaneo, captura las respuestas a mano.');
        paso('2/3 Buscando cada respuesta en el servidor (puede tardar hasta un minuto)…');
        const prop = await conLimite(io.lee(campos), 120000, 'El servidor no respondió en 2 minutos. No se guardó nada.');
        paso('3/3 Listo.');
        cerrar({ bytes, campos, prop });
      } catch (err) { console.error('[formulario original]', err); est.textContent = 'No se pudo: ' + (err && err.message ? err.message : err); est.style.color = 'var(--rojo)'; e.target.disabled = false; e.target.value = ''; }
    });
  });
  if (!lee) return false;
  const prop = lee.prop;
  const dudosas = prop.items.filter((x) => x.dudoso).length;
  const campo = (x, i) => {
    const marca = x.dudoso ? ' style="background:var(--ambar-bg);border-radius:var(--radio-ch);padding:.35rem .5rem"' : '';
    const crudo = x.dudoso && x.crudo ? `<small class="tenue">Dice el PDF: «${h(x.crudo)}»</small>` : '';
    let ctl;
    if (x.tipo === 'select') ctl = `<select data-i="${i}"><option value="">—</option>${(x.opts || []).map((o) => `<option ${o === x.valor ? 'selected' : ''}>${h(o)}</option>`).join('')}</select>`;
    else if (x.tipo === 'yesno') ctl = `<select data-i="${i}"><option value="">—</option><option ${x.valor === 'Sí' ? 'selected' : ''}>Sí</option><option ${x.valor === 'No' ? 'selected' : ''}>No</option></select>${x.exp !== undefined && x.valor === 'Sí' ? `<input data-e="${i}" value="${h(x.exp)}" placeholder="Explicación" style="margin-top:.3rem">` : ''}`;
    else if (x.tipo === 'date') ctl = `<input type="date" data-i="${i}" value="${h(x.valor)}">`;
    else if (x.tipo === 'textarea' || x.tipo === 'redes') ctl = `<textarea data-i="${i}" rows="2">${h(x.valor)}</textarea>`;
    else ctl = `<input data-i="${i}" value="${h(x.valor)}">`;
    return `<label class="campo"${marca}><span>${h(x.label)}</span>${ctl}${crudo}</label>`;
  };
  const secs = []; prop.items.forEach((x, i) => { let s = secs.find((z) => z.t === x.sec); if (!s) secs.push(s = { t: x.sec, h: [] }); s.h.push(campo(x, i)); });
  const sale = await abrirDialogo(`
    <div class="dialogo-cab"><h2>Revisa lo que leí</h2><p>${prop.items.length} respuestas encontradas${dudosas ? `; <b>${dudosas} en amarillo</b> son dudosas: confírmalas o corrígelas` : ''}. ${prop.yaTiene ? 'Este cliente ya tenía un formulario: lo que cambies aquí reemplaza esas respuestas. ' : ''}No se guarda nada hasta que confirmes.</p></div>
    <div class="dialogo-cuerpo pila" style="gap:1rem;max-height:60vh;overflow:auto">
      ${secs.map((s) => `<fieldset style="border:0;padding:0;margin:0"><legend><b>${h(s.t)}</b></legend><div class="pila" style="gap:.5rem">${s.h.join('')}</div></fieldset>`).join('')}
      ${prop.extras.length ? `<div><b>Se guardan en «Notas adicionales»</b> <small class="tenue">(no tienen pregunta propia o no supe dónde ponerlas)</small><ul class="chico">${prop.extras.map((x) => `<li><b>${h(x.etiqueta)}:</b> ${h(x.crudo)}</li>`).join('')}</ul></div>` : ''}
    </div>
    <div class="dialogo-pie"><button class="boton fantasma" data-cerrar>Cancelar</button><button class="boton primario" id="fo-ok">${ic('check')} Guardar y marcar el formulario como recibido</button></div>`,
  (dlg, cerrar) => {
    $('#fo-ok', dlg).addEventListener('click', () => {
      const respuestas = {};
      prop.items.forEach((x, i) => {
        const el = dlg.querySelector(`[data-i="${i}"]`); const v = el ? el.value.trim() : x.valor;
        if (v) respuestas[x.id] = v;
        const ex = dlg.querySelector(`[data-e="${i}"]`); if (ex && ex.value.trim() && v === 'Sí') respuestas[x.id + '_exp'] = ex.value.trim();
        else if (v === 'Sí' && x.exp) respuestas[x.id + '_exp'] = x.exp;
      });
      if (!respuestas.nombre) { toast('Falta el nombre completo: escríbelo antes de guardar.', 'error'); return; }
      cerrar({ respuestas });
    });
  });
  if (!sale) return false;
  try {
    toast('Guardando el formulario… puede tardar uno o dos minutos; no cierres la app.');
    await conLimite(io.guarda({ respuestas: sale.respuestas, extras: prop.extras, pdf: { base64: aBase64(lee.bytes) } }), 240000, 'El servidor no respondió en 4 minutos. Revisa el caso antes de repetir: puede que sí se haya guardado.');
    toast('Formulario guardado: el caso pasó a revisión');
    return true;
  } catch (err) { console.error('[formulario original]', err); toast(err.message, 'error'); return false; }
}
if (typeof module !== 'undefined') module.exports = { leerCamposPdf };
