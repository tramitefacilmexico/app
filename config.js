// Conexión por defecto. Cada navegador puede cambiarla en Ajustes → Conexión (se guarda ahí mismo).
// modo: 'local' (prototipo con datos ficticios en el navegador) o 'google' (servidor de Apps Script).
// url: implementación web principal de Operación (formulario-tramites, App.gs dentro): desde la etapa A (29-nov-2026)
//      la app y Operación son el mismo servidor y la misma hoja.
// urlVieja: la del proyecto aparte de la app, ya retirado; si un navegador la tiene guardada, se ignora.
window.TFM_CONFIG = {
  modo: 'google',
  // Desde el 4-dic-2026 la app habla con un Worker de Cloudflare que reenvía a Apps Script (reintenta lecturas y mide tiempos).
  // Para volver al servidor directo: poner aquí urlDirecta como url.
  url: 'https://tfm-api.github-settling226.workers.dev/',
  urlDirecta: 'https://script.google.com/macros/s/AKfycbwx1TpslBOPYBrDT7Qxugm62DCowzw2wARndeSVLNFqkpcUtL5lOOh1t24w6WEWSJ11/exec',
  urlVieja: 'https://script.google.com/macros/s/AKfycbwdtHaiRt7KKP42PTPVEGGhp1x5Oi_9V3ZhXAtvf34bNgZj4fS0w2Zp9bvWWltqROba1A/exec',
};
