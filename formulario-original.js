/** Formulario original (PDF llenable) subido a mano: saca el valor de cada casilla en el navegador, sin IA y sin costo. */
/** Texto de un valor crudo del PDF (cadena, hex o nombre). */
function textoCrudoPdf_(PDFLib, o) {
  if (!o) return '';
  try {
    if (o instanceof PDFLib.PDFString || o instanceof PDFLib.PDFHexString || o instanceof PDFLib.PDFName) return o.decodeText ? o.decodeText() : String(o.asString ? o.asString() : '');
    if (o instanceof PDFLib.PDFArray) return o.asArray().map((x) => textoCrudoPdf_(PDFLib, x)).filter(String).join(', ');
    if (o instanceof PDFLib.PDFNumber) return String(o.asNumber());
  } catch (e) { /* ilegible */ }
  return '';
}
/** Respaldo 1: valor guardado en /V aunque el campo sea de un tipo raro, venga heredado o con texto enriquecido. */
function valorCrudoPdf_(PDFLib, f) {
  try {
    const ac = f.acroField;
    let o = ac.dict.get(PDFLib.PDFName.of('V'));
    if (!o && ac.getInheritableAttribute) o = ac.getInheritableAttribute(PDFLib.PDFName.of('V'));
    if (o && ac.dict.context) o = ac.dict.context.lookup(o) || o;
    const t = textoCrudoPdf_(PDFLib, o);
    return /^off$/i.test(t) ? '' : t;
  } catch (e) { return ''; }
}
/** Respaldo 2: algunos visores escriben el texto solo en la apariencia (dibujo) de la casilla, sin tocar /V. */
function valorDeApariencia_(PDFLib, f) {
  try {
    const out = [];
    f.acroField.getWidgets().forEach((w) => {
      const ap = w.dict.lookup(PDFLib.PDFName.of('AP'));
      const n = ap && ap.lookup ? ap.lookup(PDFLib.PDFName.of('N')) : null;
      if (!n || !n.getContents) return;
      let bytes;
      try { bytes = PDFLib.decodePDFRawStream(n).decode(); } catch (e) { bytes = n.getContents(); }
      const txt = Array.from(bytes).map((c) => String.fromCharCode(c)).join('');
      const bloque = txt.match(/BT[\s\S]*?ET/g) || [];
      bloque.forEach((b) => {
        (b.match(/\((?:\\.|[^\\)])*\)\s*Tj/g) || []).forEach((m) => out.push(m.replace(/\)\s*Tj$/, '').slice(1).replace(/\\([()\\])/g, '$1').replace(/\\r|\\n/g, ' ')));
        (b.match(/<[0-9A-Fa-f\s]+>\s*Tj/g) || []).forEach((m) => { const h = m.replace(/>\s*Tj$/, '').slice(1).replace(/\s+/g, ''); let r = ''; for (let k = 0; k + 1 < h.length; k += 2) r += String.fromCharCode(parseInt(h.substr(k, 2), 16)); out.push(r); });
        (b.match(/\[[^\]]*\]\s*TJ/g) || []).forEach((m) => out.push((m.match(/\((?:\\.|[^\\)])*\)/g) || []).map((x) => x.slice(1, -1).replace(/\\([()\\])/g, '$1')).join('')));
      });
    });
    return out.join(' ').trim();
  } catch (e) { return ''; }
}
/** Lee las casillas del PDF. Con `info` (objeto) deja un diagnóstico: { casillas, conTexto, paginas, cifrado }. */
async function leerCamposPdf(PDFLib, bytes, info) {
  const doc = await PDFLib.PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false });
  const salida = [];
  const campos = doc.getForm().getFields();
  campos.forEach((f) => {
    let v = '';
    try {
      if (f instanceof PDFLib.PDFCheckBox) v = f.isChecked() ? 'Sí' : '';
      else if (f instanceof PDFLib.PDFTextField) v = f.getText() || '';
      else if (f instanceof PDFLib.PDFDropdown || f instanceof PDFLib.PDFOptionList) v = (f.getSelected() || []).join(', ');
      else if (f instanceof PDFLib.PDFRadioGroup) v = f.getSelected() || '';
    } catch (e) { /* una casilla ilegible se ignora */ }
    if (!String(v).trim() && !(f instanceof PDFLib.PDFCheckBox) && !(f instanceof PDFLib.PDFRadioGroup)) v = valorCrudoPdf_(PDFLib, f);
    if (!String(v).trim() && f instanceof PDFLib.PDFTextField) v = valorDeApariencia_(PDFLib, f);
    salida.push({ n: f.getName(), v: String(v) });
  });
  if (info) {
    info.casillas = campos.length;
    info.conTexto = salida.filter((x) => String(x.v).trim() && !/^seleccione$/i.test(String(x.v).trim())).length;
    info.paginas = doc.getPageCount();
    info.cifrado = !!doc.isEncrypted;
  }
  return salida;
}
/** PDF aplanado (sin casillas: exportado desde Canva, impreso a PDF, etc.) pero con texto: lo lee por posición.
 * Compara dónde está cada texto con la posición de las casillas del formulario vacío (plantillas-pdf.js) y devuelve lo mismo que leerCamposPdf.
 * Prueba con los 4 formularios y se queda con el que más respuestas ubica. Devuelve { pais, campos } o null. Todo lo que salga de aquí se revisa a mano. */
async function leerTextoPlanoPdf(pdfjs, bytes, plantillas) {
  const doc = await pdfjs.getDocument({ data: bytes.slice() }).promise;
  const paginas = [];
  for (let np = 1; np <= doc.numPages; np++) {
    const tc = await (await doc.getPage(np)).getTextContent();
    paginas.push(tc.items.filter((i) => i.str && i.str.trim()).map((i) => ({ t: i.str.trim(), x: i.transform[4], y: i.transform[5], h: i.height || 8, w: i.width || 0 })));
  }
  const titulo = (paginas[0] || []).map((i) => i.t).join(' ').toUpperCase();
  let mejor = null;
  Object.keys(plantillas).forEach((pais) => {
    const pl = plantillas[pais], campos = [];
    pl.campos.forEach((c) => {
      const partes = [];
      c.w.forEach(([pg, x, y, w, h]) => {
        (paginas[pg] || []).filter((i) => i.x >= x - 3 && i.x <= x + w && i.y >= y - 4 && i.y <= y + h).sort((a, b) => (b.y - a.y) || (a.x - b.x)).forEach((i) => partes.push(i.t));
      });
      campos.push({ n: c.n, v: partes.join(' ').replace(/\s+/g, ' ').trim() });
    });
    const llenos = campos.filter((c) => c.v && !/^seleccione$/i.test(c.v)).length;
    const pts = llenos + (titulo.indexOf(pais.toUpperCase().replace('CANADA', 'CANAD')) >= 0 ? 3 : 0) + (pl.paginas === doc.numPages ? 1 : 0);
    if (llenos && (!mejor || pts > mejor.pts)) mejor = { pais, campos, pts };
  });
  return mejor ? { pais: mejor.pais, campos: mejor.campos } : null;
}

/** Mensaje claro según lo que trae el PDF (para no adivinar). */
function mensajePdfSinDatos(info) {
  if (!info || !info.casillas) return 'Ese PDF ya no tiene casillas para llenar: parece una foto, un escaneo o un PDF «aplanado» (por ejemplo, impreso a PDF o guardado desde WhatsApp o un visor). No puedo leer sus respuestas. Captura las respuestas a mano (abre el PDF con «Ver el PDF» para copiarlas) o pídele al cliente el archivo original sin imprimir.';
  return 'Ese PDF sí es el formulario (' + info.casillas + ' casillas), pero ninguna trae respuestas escritas: puede ser el formulario vacío, o el visor donde se llenó no guardó las respuestas dentro del archivo. Pídele al cliente que lo llene y lo guarde de nuevo (con Adobe Acrobat Reader o Chrome) o captura las respuestas a mano (abre el PDF con «Ver el PDF»).';
}

// ---------- Pantalla de la app (solo en el navegador) ----------
const PDF_LIB_URL = 'https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js';
const PDF_LIB_SRI = 'sha384-weMABwrltA6jWR8DDe9Jp5blk+tZQh7ugpCsF3JwSA53WZM9/14PjS5LAJNHNjAI';
/** Trámites cuyo formulario original sabe leer el servidor (AppFormulario.gs → FORM_MAPAS_). */
const FORM_ORIGINAL_TRAMITES = /^(visa-usa|visa-canada|visa-china-e|evisa-tailandia|apec)/;
const PDFJS_URL = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js';
const PDFJS_SRI = 'sha384-/1qUCSGwTur9vjf/z9lmu/eCUYbpOTgSjmpbMQZ1/CtX2v/WcAIKqRv+U1DUCG6e';
const PDFJS_WORKER_URL = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js';
const PDFJS_WORKER_SRI = 'sha384-SnzOobpRMLXZ52iJvZm/C0fYw0OQemTXzTjIsdsfMcrCtCEe9qgzxTd3RSklO5x2';
let cargandoPdfLib = null, cargandoPdfJs = null;
/** Lector de texto de PDF (solo para PDFs aplanados): se carga solo si hace falta. */
function cargarPdfJs() {
  if (window.pdfjsLib && window.pdfjsLib.GlobalWorkerOptions.workerSrc) return Promise.resolve(window.pdfjsLib);
  return cargandoPdfJs || (cargandoPdfJs = new Promise((ok, mal) => {
    const s = document.createElement('script');
    s.src = PDFJS_URL; s.integrity = PDFJS_SRI; s.crossOrigin = 'anonymous';
    s.onload = async () => {
      try {
        const r = await fetch(PDFJS_WORKER_URL, { integrity: PDFJS_WORKER_SRI });
        window.pdfjsLib.GlobalWorkerOptions.workerSrc = URL.createObjectURL(new Blob([await r.text()], { type: 'text/javascript' }));
        ok(window.pdfjsLib);
      } catch (e) { cargandoPdfJs = null; mal(new Error('No pude cargar el lector de texto del PDF (¿hay internet?).')); }
    };
    s.onerror = () => { cargandoPdfJs = null; mal(new Error('No pude cargar el lector de texto del PDF (¿hay internet?).')); };
    document.head.appendChild(s);
  }));
}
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
        const info = {};
        const campos0 = await conLimite(leerCamposPdf(lib, bytes, info), 30000, 'El PDF tardó demasiado en leerse.');
        console.log('[formulario original] diagnóstico', JSON.stringify(info));
        let plano = false, campos = campos0;
        if (!info.conTexto) {
          // PDF aplanado (sin casillas) pero con texto: se intenta leer por posición con el formato de TFM
          let r = null;
          try {
            paso('1/3 Este PDF no tiene casillas: intentando leer su texto por posición…');
            const pj = await conLimite(cargarPdfJs(), 30000, 'No pude cargar el lector de texto en 30 segundos.');
            r = await conLimite(leerTextoPlanoPdf(pj, bytes, PLANTILLAS_PDF), 60000, 'El PDF tardó demasiado en leerse.');
          } catch (e2) { console.warn('[formulario original] lectura por posición', e2); }
          if (r) { campos = r.campos; plano = true; }
          else {
            const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
            est.innerHTML = '';
            const sp = document.createElement('span'); sp.textContent = 'No se pudo: ' + mensajePdfSinDatos(info) + ' ';
            const a = document.createElement('a'); a.href = url; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'Ver el PDF';
            est.append(sp, a); est.style.color = 'var(--rojo)'; e.target.disabled = false; e.target.value = ''; return;
          }
        }
        paso('2/3 Buscando cada respuesta en el servidor (puede tardar hasta un minuto)…');
        const prop = await conLimite(io.lee(campos), 120000, 'El servidor no respondió en 2 minutos. No se guardó nada.');
        paso('3/3 Listo.');
        prop.plano = plano; cerrar({ bytes, campos, prop });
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
    <div class="dialogo-cab"><h2>Revisa lo que leí</h2>${prop.plano ? '<p><b>Este PDF venía aplanado (sin casillas): lo leí por la posición del texto. Revisa cada respuesta contra el PDF</b> (el número de entradas del visado no se alcanza a leer).</p>' : ''}<p>${prop.items.length} respuestas encontradas${dudosas ? `; <b>${dudosas} en amarillo</b> son dudosas: confírmalas o corrígelas` : ''}. ${prop.yaTiene ? 'Este cliente ya tenía un formulario: lo que cambies aquí reemplaza esas respuestas. ' : ''}No se guarda nada hasta que confirmes.</p></div>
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
      if (prop.exigeNombre !== false && !respuestas.nombre) { toast('Falta el nombre completo: escríbelo antes de guardar.', 'error'); return; }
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
if (typeof module !== 'undefined') module.exports = { leerCamposPdf, mensajePdfSinDatos, leerTextoPlanoPdf };
