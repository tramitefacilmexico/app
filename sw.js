// Permite instalar el prototipo y abrirlo sin conexión. Cambia VERSION al modificar archivos.
const VERSION = 'tfm-app-16';
const ARCHIVOS = ['./', 'index.html', 'estilos.css', 'semilla.js', 'datos.js', 'app.js', 'config.js', 'casos.js', 'documentos.js', 'operacion.js', 'manifest.webmanifest', 'icono.svg'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(VERSION).then((c) => c.addAll(ARCHIVOS)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
// Primero la red (para ver cambios al momento); si no hay conexión, la copia guardada.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request).then((r) => { const c = r.clone(); caches.open(VERSION).then((k) => k.put(e.request, c)); return r; }).catch(() => caches.match(e.request)));
});
