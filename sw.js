// Permite instalar el prototipo y abrirlo sin conexión. Cambia VERSION al modificar archivos.
const VERSION = 'tfms-app-39'; // igual que VERSION_APP en app.js
const ARCHIVOS = ['./', 'index.html', 'estilos.css', 'semilla.js', 'datos.js', 'app.js', 'config.js', 'llave.js', 'casos.js', 'plantillas-pdf.js', 'formulario-original.js', 'documentos.js', 'operacion.js', 'manifest.webmanifest', 'logo.png', 'icono-192.png', 'icono-512.png', 'icono-maskable-512.png', 'apple-touch-icon.png'];
// Al instalar una versión nueva se baja todo sin la copia del navegador (GitHub Pages la guarda ~10 min).
self.addEventListener('install', (e) => e.waitUntil(caches.open(VERSION).then((c) => c.addAll(ARCHIVOS.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION && /^tfms?-app-/.test(k)).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
// Archivos de la app: la copia guardada al momento (abre al instante) y se actualiza detrás; cada versión nueva (VERSION) los renueva todos.
// Lo de otros sitios: primero la red; sin conexión, la copia.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const red = () => fetch(e.request).then((r) => { if (r.ok) { const c = r.clone(); caches.open(VERSION).then((k) => k.put(e.request, c)); } return r; });
  if (new URL(e.request.url).origin !== self.location.origin) { e.respondWith(red().catch(() => caches.match(e.request))); return; }
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((guardada) => {
    const nueva = red().catch(() => guardada);
    if (guardada) { e.waitUntil(nueva.catch(() => null)); return guardada; }
    return nueva;
  }));
});
