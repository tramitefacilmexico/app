// Permite instalar el prototipo y abrirlo sin conexión. Cambia VERSION al modificar archivos.
const VERSION = 'tfms-app-215'; // igual que VERSION_APP en app.js
const ARCHIVOS = ['./', 'index.html', 'estilos.css', 'semilla.js', 'datos.js', 'pruebas.js', 'app.js', 'avisos.js', 'config.js', 'llave.js', 'casos.js', 'pagos.js', 'recordatorios.js', 'plantillas-pdf.js', 'formulario-original.js', 'documentos.js', 'archivos-visor.js', 'seleccion.js', 'miniaturas.js', 'subida.js', 'zip.js', 'operacion.js', 'trami.js', 'persona-panel.js', 'trami.png', 'trami-dormido.png', 'manifest.webmanifest', 'logo.png', 'icono-192.png', 'icono-512.png', 'icono-maskable-512.png', 'apple-touch-icon.png'];
// Al instalar una versión nueva se baja todo sin la copia del navegador (GitHub Pages la guarda ~10 min).
self.addEventListener('install', (e) => e.waitUntil(caches.open(VERSION).then((c) => c.addAll(ARCHIVOS.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION && /^tfms?-app-/.test(k)).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
// Archivos de la app: la copia guardada al momento (abre al instante) y se actualiza detrás; cada versión nueva (VERSION) los renueva todos.
// Lo de otros sitios: primero la red; sin conexión, la copia.
self.addEventListener('fetch', (e) => {
  // sw.js va siempre directo a la red: ahí la página lee si hay versión nueva (una copia guardada la escondería).
  if (e.request.method !== 'GET' || new URL(e.request.url).pathname.endsWith('/sw.js')) return;
  const red = () => fetch(e.request).then((r) => { if (r.ok) { const c = r.clone(); caches.open(VERSION).then((k) => k.put(e.request, c)); } return r; });
  if (new URL(e.request.url).origin !== self.location.origin) { e.respondWith(red().catch(() => caches.match(e.request))); return; }
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((guardada) => {
    const nueva = red().catch(() => guardada);
    if (guardada) { e.waitUntil(nueva.catch(() => null)); return guardada; }
    return nueva;
  }));
});
// Avisos push (Web Push): el servidor manda el texto y este código lo muestra, aunque la app esté cerrada.
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { cuerpo: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((vs) => vs.forEach((v) => v.postMessage({ tfmsAviso: true }))).catch(() => null));
  e.waitUntil(self.registration.showNotification(d.titulo || 'Trámite Fácil México', {
    body: d.cuerpo || '', icon: 'icono-192.png', badge: 'icono-192.png', lang: 'es-MX', data: { url: d.url || '#inicio' },
    ...(d.tag ? { tag: d.tag, renotify: true } : {})
  }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const destino = new URL((e.notification.data && e.notification.data.url) || '#inicio', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (ventanas) => {
    const v = ventanas.find((x) => x.url.startsWith(self.registration.scope));
    if (v) { try { await v.focus(); if (v.navigate) await v.navigate(destino); } catch (err) { /* se queda donde estaba */ } return; }
    return self.clients.openWindow(destino);
  }));
});
