// Avisos en el aparato (Web Push, gratis). Cada persona los activa en su computadora o celular desde Ajustes → «Avisos».
// El servidor es la función `push` de Supabase (`migracion/push/`); el aviso lo muestra el service worker (sw.js), incluso con la app cerrada.
const Avisos = (() => {
  const urlPush = () => String((window.TFM_CONFIG || {}).url || '').replace(/\/functions\/v1\/app\/?$/, '/functions/v1/push');
  const esIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const instalada = () => !!(window.navigator.standalone || (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches));
  const hayPush = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  const aparato = () => { const u = navigator.userAgent; const so = /iPhone|iPad|iPod/.test(u) ? 'iPhone/iPad' : /Android/.test(u) ? 'Android' : /Windows/.test(u) ? 'Windows' : /Mac/.test(u) ? 'Mac' : /Linux/.test(u) ? 'Linux' : 'Otro'; const nav = /Edg\//.test(u) ? 'Edge' : /Brave/.test(u) ? 'Brave' : /Chrome\//.test(u) ? 'Chrome' : /Firefox\//.test(u) ? 'Firefox' : /Safari\//.test(u) ? 'Safari' : 'navegador'; return so + ' · ' + nav + (instalada() ? ' (app instalada)' : ''); };
  const aBytes = (t) => { const p = '='.repeat((4 - (t.length % 4)) % 4), b = atob((t + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(b, (c) => c.charCodeAt(0)); };
  const token = () => localStorage.getItem('tfms-token') || '';
  async function llama(accion, datos) {
    const llave = (window.TFM_CONFIG || {}).apikey, url = urlPush();
    if (!url) throw new Error('La app no está conectada al servidor.');
    let r; try { r = await fetch(url, { method: 'POST', headers: llave ? { 'Content-Type': 'text/plain', Authorization: 'Bearer ' + llave, apikey: llave } : { 'Content-Type': 'text/plain' }, body: JSON.stringify({ accion, token: token(), ...datos }) }); }
    catch (e) { throw new Error('Sin conexión con el servidor. Revisa tu internet.'); }
    const j = await r.json().catch(() => null);
    if (!j) throw new Error('El servidor de avisos no respondió. ¿Ya está desplegado?');
    if (!j.ok) throw new Error(j.error || 'No se pudo.');
    return j;
  }
  const registro = async () => (await navigator.serviceWorker.getRegistration()) || navigator.serviceWorker.ready;
  const suscripcionActual = async () => { const r = await registro(); return r ? r.pushManager.getSubscription() : null; };

  async function activar() {
    if (!hayPush()) throw new Error('Este navegador no permite avisos.');
    const permiso = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();   // debe venir de un toque
    if (permiso !== 'granted') throw new Error('No se dio permiso para los avisos. Si lo bloqueaste, permítelo en los ajustes del navegador para este sitio.');
    const { llave } = await llama('llave');
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (sub && sub.options && sub.options.applicationServerKey && b64u(sub.options.applicationServerKey) !== llave) { await sub.unsubscribe(); sub = null; }   // llaves cambiadas
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: aBytes(llave) });
    await llama('suscribir', { sub: sub.toJSON(), aparato: aparato() });
  }
  const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  async function desactivar() {
    const sub = await suscripcionActual();
    if (sub) { const endpoint = sub.endpoint; try { await llama('baja', { endpoint }); } catch (e) { /* si no hay red, igual se quita de aquí */ } await sub.unsubscribe(); }
  }

  /** Pinta la tarjeta dentro de #avisos-push. `toast` es el de la app. */
  async function pintar(caja, toast) {
    const h = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const cab = (sub) => `<div class="tarjeta-cab"><h2>Avisos en este aparato</h2><span class="sub">${sub}</span></div>`;
    const dentro = (html) => { caja.innerHTML = html; };
    if (esIOS() && !instalada()) {
      dentro(cab('iPhone / iPad') + `<div class="tarjeta-cuerpo pila" style="gap:.6rem"><p style="margin:0">En iPhone y iPad los avisos solo funcionan con la app agregada a la <b>pantalla de inicio</b> (iOS 16.4 o más nuevo):</p>
        <ol style="margin:0;padding-left:1.2rem"><li>Abre esta página en <b>Safari</b>.</li><li>Toca <b>Compartir</b> (el cuadro con la flecha) → <b>Agregar a pantalla de inicio</b>.</li><li>Abre la app desde el ícono nuevo, entra a <b>Ajustes → Avisos</b> y toca <b>Activar avisos</b>.</li></ol></div>`);
      return;
    }
    if (!hayPush()) { dentro(cab('No disponible') + '<div class="tarjeta-cuerpo"><p class="tenue" style="margin:0">Este navegador no permite avisos. Prueba con Chrome, Edge o Firefox en la computadora, o Chrome en Android.</p></div>'); return; }
    dentro(cab('Cargando…') + '<div class="tarjeta-cuerpo"><p class="tenue" style="margin:0">Revisando…</p></div>');
    let sub = null, est = null, error = '';
    try { sub = await suscripcionActual(); est = await llama('estado', { endpoint: sub ? sub.endpoint : '' }); } catch (e) { error = e.message; }
    const suscrito = !!(sub && est && est.suscrito);
    if (error) { dentro(cab('Sin conexión') + `<div class="tarjeta-cuerpo pila" style="gap:.6rem"><p style="margin:0">${h(error)}</p><div class="acciones"><button class="boton" id="av-reintentar">Reintentar</button></div></div>`); caja.querySelector('#av-reintentar').addEventListener('click', () => pintar(caja, toast)); return; }
    if (!suscrito) {
      const bloqueado = Notification.permission === 'denied';
      dentro(cab('Apagados en este aparato') + `<div class="tarjeta-cuerpo pila" style="gap:.6rem">
        <p style="margin:0">Recibe un aviso en este aparato cuando un cliente envíe su formulario, alguien avance un caso, se capture una solicitud o un caso se atrase, aunque la app esté cerrada.</p>
        ${bloqueado ? '<p class="tenue chico" style="margin:0">Los avisos están <b>bloqueados</b> para este sitio. Permítelos en los ajustes del navegador (el candado junto a la dirección) y vuelve a intentar.</p>' : ''}
        <div class="acciones"><button class="boton primario" id="av-activar">Activar avisos</button></div>
        <p class="tenue chico" style="margin:0">Se activa aparato por aparato: hazlo en tu computadora y en tu celular. En iPhone la app debe estar en la pantalla de inicio.</p></div>`);
      caja.querySelector('#av-activar').addEventListener('click', async (e) => {
        e.target.disabled = true;
        try { await activar(); toast('Avisos activados en este aparato'); } catch (err) { toast(err.message, 'error'); }
        pintar(caja, toast);
      });
      return;
    }
    const grupos = {}; est.tipos.forEach((t) => { (grupos[t.grupo] = grupos[t.grupo] || []).push(t); });
    dentro(cab(`Activos en este aparato${est.aparatos > 1 ? ' · ' + est.aparatos + ' aparatos tuyos' : ''}`) + `<div class="tarjeta-cuerpo pila" style="gap:.7rem">
      <p style="margin:0">Elige cuáles avisos quieres recibir (vale para todos tus aparatos):</p>
      ${Object.keys(grupos).map((g) => `<div class="pila" style="gap:.35rem"><b>${h(g)}</b>${grupos[g].map((t) => `<label class="acciones" style="gap:.5rem;align-items:center"><input type="checkbox" data-tipo="${h(t.id)}" ${t.activo ? 'checked' : ''}> <span>${h(t.texto)}</span></label>`).join('')}</div>`).join('')}
      <div class="acciones"><button class="boton" id="av-prueba">Enviarme un aviso de prueba</button><button class="boton fantasma" id="av-apagar">Desactivar en este aparato</button></div></div>`);
    caja.querySelectorAll('input[data-tipo]').forEach((c) => c.addEventListener('change', async () => {
      const prefs = {}; caja.querySelectorAll('input[data-tipo]').forEach((x) => { prefs[x.dataset.tipo] = x.checked; });
      try { await llama('prefs', { prefs }); toast('Avisos guardados'); } catch (err) { toast(err.message, 'error'); c.checked = !c.checked; }
    }));
    caja.querySelector('#av-prueba').addEventListener('click', async (e) => { e.target.disabled = true; try { await llama('prueba'); toast('Aviso de prueba enviado'); } catch (err) { toast(err.message, 'error'); } e.target.disabled = false; });
    caja.querySelector('#av-apagar').addEventListener('click', async () => { try { await desactivar(); toast('Avisos desactivados en este aparato'); } catch (err) { toast(err.message, 'error'); } pintar(caja, toast); });
  }
  return { pintar };
})();
