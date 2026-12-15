// Avisos en el dispositivo (Web Push, gratis). Cada persona los activa en su computadora o celular desde Ajustes → «Avisos».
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
    const cab = (sub) => `<div class="tarjeta-cab"><h2>Avisos en este dispositivo</h2><span class="sub">${sub}</span></div>`;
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
      dentro(cab('Apagados en este dispositivo') + `<div class="tarjeta-cuerpo pila" style="gap:.6rem">
        <p style="margin:0">Recibe un aviso en este dispositivo cuando un cliente envíe su formulario, alguien avance un caso, se capture una solicitud o un caso se atrase, aunque la app esté cerrada.</p>
        ${bloqueado ? '<p class="tenue chico" style="margin:0">Los avisos están <b>bloqueados</b> para este sitio. Permítelos en los ajustes del navegador (el candado junto a la dirección) y vuelve a intentar.</p>' : ''}
        <div class="acciones"><button class="boton primario" id="av-activar">Activar avisos</button></div>
        <p class="tenue chico" style="margin:0">Se activa dispositivo por dispositivo: hazlo en tu computadora y en tu celular. En iPhone la app debe estar en la pantalla de inicio.</p></div>`);
      caja.querySelector('#av-activar').addEventListener('click', async (e) => {
        e.target.disabled = true;
        try { await activar(); toast('Avisos activados en este dispositivo'); } catch (err) { toast(err.message, 'error'); }
        pintar(caja, toast);
      });
      return;
    }
    const grupos = {}; est.tipos.forEach((t) => { (grupos[t.grupo] = grupos[t.grupo] || []).push(t); });
    dentro(cab(`Activos en este dispositivo${est.aparatos > 1 ? ' · ' + est.aparatos + ' dispositivos tuyos' : ''}`) + `<div class="tarjeta-cuerpo pila" style="gap:.7rem">
      <p style="margin:0">Elige cuáles avisos quieres recibir (vale para todos tus dispositivos):</p>
      ${Object.keys(grupos).map((g) => `<div class="pila" style="gap:.35rem"><b>${h(g)}</b>${grupos[g].map((t) => `<label class="acciones" style="gap:.5rem;align-items:center"><input type="checkbox" data-tipo="${h(t.id)}" ${t.activo ? 'checked' : ''}> <span>${h(t.texto)}</span></label>`).join('')}</div>`).join('')}
      <div class="acciones"><button class="boton" id="av-prueba">Enviarme un aviso de prueba</button><button class="boton fantasma" id="av-apagar">Desactivar en este dispositivo</button></div></div>`);
    caja.querySelectorAll('input[data-tipo]').forEach((c) => c.addEventListener('change', async () => {
      const prefs = {}; caja.querySelectorAll('input[data-tipo]').forEach((x) => { prefs[x.dataset.tipo] = x.checked; });
      try { await llama('prefs', { prefs }); toast('Avisos guardados'); } catch (err) { toast(err.message, 'error'); c.checked = !c.checked; }
    }));
    caja.querySelector('#av-prueba').addEventListener('click', async (e) => { e.target.disabled = true; try { await llama('prueba'); toast('Aviso de prueba enviado'); } catch (err) { toast(err.message, 'error'); } e.target.disabled = false; });
    caja.querySelector('#av-apagar').addEventListener('click', async () => { try { await desactivar(); toast('Avisos desactivados en este dispositivo'); } catch (err) { toast(err.message, 'error'); } pintar(caja, toast); });
  }
  // ---------- La campanita: lista de avisos dentro de la app ----------
  const E = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const linkOk = (u) => (/^https:\/\/[^\s"'<>]+$/i.test(String(u || '')) ? String(u) : '');
  const ICONO = { cliente_envio: '📥', cliente_docs: '📎', cliente_corrige: '✏️', caso_avanza: '➡️', caso_retrocede: '↩️', solicitud_capturada: '✅', caso_atrasado: '⏰', cita_proxima: '📅', chat_nuevo: '💬', chat_asesor: '🙋', resumen_dia: '📋', logistica_china: '📦', sistema: '⚠️' };
  const cuando = (iso) => { const d = new Date(iso), seg = (Date.now() - d) / 1000; if (seg < 60) return 'ahora'; if (seg < 3600) return 'hace ' + Math.floor(seg / 60) + ' min'; if (seg < 86400) return 'hace ' + Math.floor(seg / 3600) + ' h'; return d.toLocaleString('es-MX', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); };
  const completo = (iso) => new Date(iso).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' });
  let noLeidas = 0, iniciada = false, temporizador = 0;
  function pintaNumero() {
    const b = document.getElementById('campana-num'); if (!b) return;
    b.textContent = noLeidas > 99 ? '99+' : String(noLeidas); b.hidden = !noLeidas;
    const btn = document.getElementById('campana'); if (btn) btn.setAttribute('aria-label', noLeidas ? 'Avisos: ' + noLeidas + ' sin leer' : 'Avisos');
  }
  async function contar() {
    if (!token() || document.visibilityState === 'hidden') return;
    try { noLeidas = (await llama('notifs', { soloContar: true })).noLeidas || 0; pintaNumero(); } catch (e) { /* sin red o sin servidor de avisos: la campanita queda como estaba */ }
  }
  const fila = (k, v) => (v ? `<tr><td style="padding:.3rem .8rem .3rem 0;color:var(--texto-2);vertical-align:top;white-space:nowrap">${E(k)}</td><td style="padding:.3rem 0">${v}</td></tr>` : '');
  const lis = (a) => `<ul style="margin:.2rem 0;padding-left:1.2rem">${a.map((x) => `<li>${E(x)}</li>`).join('')}</ul>`;
  const enlaces = (d) => `<div class="acciones" style="margin-top:.6rem;gap:.6rem">${linkOk(d.carpeta) ? `<a class="boton" target="_blank" rel="noopener" href="${E(linkOk(d.carpeta))}">Carpeta en Drive</a>` : ''}${linkOk(d.formUrl) ? `<a class="boton" target="_blank" rel="noopener" href="${E(linkOk(d.formUrl))}">Su formulario</a>` : ''}</div>`;
  /** El contenido de un aviso: lo mismo que decían los correos. */
  function detalleHtml(a) {
    const d = a.detalle || {}, t = a.tipo;
    if (['chat_nuevo', 'chat_asesor', 'resumen_dia', 'logistica_china', 'sistema'].includes(t)) return `${d.texto ? `<p style="white-space:pre-wrap;margin:.2rem 0">${E(d.texto)}</p>` : ''}${(d.filas || []).length ? `<table style="width:100%;border-collapse:collapse">${d.filas.map((f) => `<tr><td style="padding:.3rem .6rem .3rem 0;border-top:1px solid var(--linea);vertical-align:top"><b>${E(f[0])}</b></td><td style="padding:.3rem 0;border-top:1px solid var(--linea)">${E(f[1])}</td></tr>`).join('')}</table>` : ''}${d.enlace && linkOk(d.enlace.url) ? `<div class="acciones" style="margin-top:.6rem"><a class="boton" target="_blank" rel="noopener" href="${E(linkOk(d.enlace.url))}">${E(d.enlace.texto || 'Abrir')}</a></div>` : ''}`;
    if (t === 'cliente_envio') return `<table>${fila('Persona', `<b>${E(d.nombre)}</b>`)}${fila('Trámite', E(d.paisTxt))}${fila('Pedido o grupo', E(d.pedido))}${fila('Documentos', (d.faltan || []).length ? `<b style="color:var(--peligro,#b3261e)">Faltan:</b>${lis(d.faltan)}` : '<b style="color:var(--exito,#2f7a1f)">Completos</b>')}</table>${enlaces(d)}`;
    if (t === 'cliente_docs') return `<table>${fila('Persona', `<b>${E(d.nombre)}</b>`)}${fila('Trámite', E(d.paisTxt))}${(d.archivos || []).length ? fila('Subió', lis(d.archivos)) : ''}${fila('Otros documentos (lo que escribió)', E(d.otros))}${fila('Aún faltan', (d.faltan || []).length ? lis(d.faltan) : '<span style="color:var(--exito,#2f7a1f)">ninguno, ya están todos</span>')}</table>${enlaces(d)}`;
    if (t === 'cliente_corrige') {
      const vacio = (x) => (x ? E(x) : '<i style="color:var(--texto-2)">(vacío)</i>');
      return `<table>${fila('Persona', `<b>${E(d.nombre)}</b>`)}${fila('Trámite', E(d.paisTxt))}</table>${(d.cambios || []).length
        ? `<table style="width:100%;margin-top:.5rem;border-collapse:collapse"><tr style="text-align:left"><th style="padding:.3rem .5rem">Campo</th><th style="padding:.3rem .5rem">Antes</th><th style="padding:.3rem .5rem">Ahora</th></tr>${d.cambios.map((c) => `<tr><td style="padding:.3rem .5rem;border-top:1px solid var(--linea)"><b>${E(c.titulo)}</b></td><td style="padding:.3rem .5rem;border-top:1px solid var(--linea);color:var(--peligro,#b3261e)">${vacio(c.antes)}</td><td style="padding:.3rem .5rem;border-top:1px solid var(--linea);color:var(--exito,#2f7a1f)"><b>${vacio(c.ahora)}</b></td></tr>`).join('')}</table>`
        : '<p>Guardó las secciones sin modificar ninguna respuesta.</p>'}${enlaces(d)}`;
    }
    if (t === 'cita_proxima') return `<table style="width:100%;border-collapse:collapse"><tr style="text-align:left"><th style="padding:.3rem .5rem">Persona</th><th style="padding:.3rem .5rem">Cita</th><th style="padding:.3rem .5rem">Fecha</th><th style="padding:.3rem .5rem">Sede</th></tr>${(d.citas || []).map((c) => `<tr><td style="padding:.3rem .5rem"><a href="#caso/${E(c.id)}">${E(c.cliente)}</a></td><td style="padding:.3rem .5rem">${E(c.que)}</td><td style="padding:.3rem .5rem">${E(String(c.fecha || '').split('-').reverse().join('/'))} ${E(c.hora || '')}</td><td style="padding:.3rem .5rem">${E(c.sede || '')}</td></tr>`).join('')}</table>`;
    if (t === 'caso_atrasado') return `<table style="width:100%;border-collapse:collapse"><tr style="text-align:left"><th style="padding:.3rem .5rem">Caso</th><th style="padding:.3rem .5rem">Paso</th><th style="padding:.3rem .5rem">Le toca a</th><th style="padding:.3rem .5rem">Límite</th></tr>${(d.casos || []).map((c) => `<tr><td style="padding:.3rem .5rem;border-top:1px solid var(--linea)"><a href="#caso/${E(c.id)}" data-abrir>${E(c.cliente)}</a> · ${E(c.pais)}</td><td style="padding:.3rem .5rem;border-top:1px solid var(--linea)">${E(c.paso)}</td><td style="padding:.3rem .5rem;border-top:1px solid var(--linea)">${E(c.responsable)}</td><td style="padding:.3rem .5rem;border-top:1px solid var(--linea)">${c.limite ? E(completo(c.limite)) : ''}</td></tr>`).join('')}</table>`;
    const c = d.caso || {};
    return `<table>${fila('Quién', `<b>${E(d.actor)}</b>`)}${fila('Persona', `<b>${E(c.cliente)}</b>`)}${fila('Trámite', E(c.tramite) + (c.pais ? ' · ' + E(c.pais) : ''))}${fila('Caso', E(c.id))}${d.terminado ? fila('Resultado', '<b>Caso terminado</b>') : t === 'caso_retrocede' ? fila('Volvió de', E(c.pasoAntes)) + fila('Paso actual', `<b>${E(c.paso)}</b>`) : t === 'solicitud_capturada' ? fila('Paso que se pasó', E(c.pasoAntes)) + fila('Paso actual', `<b>${E(c.paso)}</b>`) : fila('Paso anterior', E(c.pasoAntes)) + fila('Paso actual', `<b>${E(c.paso)}</b>`)}${fila('Le toca a', E(c.responsable))}</table>`;
  }
  async function abrirLista() {
    const d = document.getElementById('dialogo');
    const lista = async () => { try { return await llama('notifs'); } catch (e) { return { error: e.message }; } };
    const vista = (j, cerrar) => {
      d.classList.add('dialogo-ancho');
      d.innerHTML = `<div class="dialogo-cab" style="display:flex;justify-content:space-between;align-items:center;gap:.6rem;flex-wrap:wrap"><h2 style="margin:0">Avisos${j.noLeidas ? ` <span class="pildora" style="background:#d93025;color:#fff;border-color:transparent">${j.noLeidas} sin leer</span>` : ''}</h2><span class="acciones"><button class="boton fantasma" id="av-todas" ${j.noLeidas ? '' : 'disabled'}>Marcar todas como leídas</button><button class="boton fantasma" data-cerrar>Cerrar</button></span></div>
        <div class="dialogo-cuerpo" style="max-height:65vh;overflow-y:auto;padding-top:.4rem">${j.error ? `<p>${E(j.error)}</p>` : !(j.items || []).length ? '<p class="tenue">Todavía no hay avisos. Aquí aparecerán lo que hagan los clientes y los movimientos de los casos.</p>'
          : j.items.map((a) => `<button type="button" class="aviso-fila ${a.leida_en ? '' : 'sin-leer'}" data-id="${a.id}"><span class="aviso-punto"></span><span class="aviso-ico">${ICONO[a.tipo] || '🔔'}</span><span class="aviso-txt"><b>${E(a.titulo)}</b><span>${E(a.cuerpo)}</span></span><span class="aviso-hora">${E(cuando(a.creado))}</span></button>`).join('')}</div>`;
      d.querySelectorAll('[data-cerrar]').forEach((b) => b.addEventListener('click', () => cerrar(null)));
      d.querySelector('#av-todas')?.addEventListener('click', async () => { try { await llama('leer', { todas: true }); } catch (e) { return; } noLeidas = 0; pintaNumero(); vista(await lista(), cerrar); });
      d.querySelectorAll('.aviso-fila').forEach((b) => b.addEventListener('click', async () => {
        let a; try { a = (await llama('aviso', { id: b.dataset.id })).aviso; } catch (e) { toastSeguro(e.message); return; }
        contar();
        d.innerHTML = `<div class="dialogo-cab"><button class="boton fantasma chico" id="av-volver">← Avisos</button><h2 style="margin:.5rem 0 0">${ICONO[a.tipo] || '🔔'} ${E(a.titulo)}</h2><p>${E(a.cuerpo)}</p><p class="tenue chico" style="margin:.2rem 0 0">${E(completo(a.creado))}</p></div>
          <div class="dialogo-cuerpo" style="max-height:60vh;overflow-y:auto">${detalleHtml(a)}</div>
          <div class="dialogo-pie"><button class="boton fantasma" data-cerrar>Cerrar</button>${a.url && a.url !== '#casos' && a.url !== '#inicio' ? '<button class="boton primario" id="av-abrir">Abrir caso</button>' : ''}</div>`;
        d.querySelectorAll('[data-cerrar]').forEach((x) => x.addEventListener('click', () => cerrar(null)));
        d.querySelectorAll('[data-abrir]').forEach((x) => x.addEventListener('click', () => cerrar(null)));
        d.querySelector('#av-abrir')?.addEventListener('click', () => { cerrar(null); location.hash = a.url; });
        d.querySelector('#av-volver').addEventListener('click', async () => vista(await lista(), cerrar));
      }));
    };
    const j = await lista(); noLeidas = j.noLeidas || 0; pintaNumero();
    await abrirDialogo('<div class="dialogo-cab"><h2>Avisos</h2></div>', async (_d, cerrar) => { vista(j, cerrar); });
    d.classList.remove('dialogo-ancho'); contar();
  }
  const toastSeguro = (m) => { try { toast(m, 'error'); } catch (e) { /* sin toast */ } };
  /** Enciende la campanita (una sola vez): número rojo, lista y revisión cada minuto. */
  function campana() {
    const btn = document.getElementById('campana'); if (!btn || iniciada) return;
    if (typeof Datos === 'undefined' || Datos.modo !== 'google' || !token()) return;
    iniciada = true; btn.hidden = false;
    btn.addEventListener('click', abrirLista);
    contar(); temporizador = setInterval(contar, 60000);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') contar(); });
    window.addEventListener('focus', contar);
    if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', (e) => { if (e.data && e.data.tfmsAviso) contar(); });
    window.addEventListener('tfms-sesion', () => { noLeidas = 0; pintaNumero(); btn.hidden = true; iniciada = false; clearInterval(temporizador); });
  }
  return { pintar, campana };
})();
