// Avisos de Trami: el robot entra volando y avisa (versión nueva, inactividad, cambios sin guardar, novedades,
// buenos días, celebraciones, pendientes y fechas especiales). Maqueta aprobada por Iván el 28-dic-2026.
// Para quitarlo: borrar este archivo, sus dos imágenes, su <script> en index.html y su nombre en sw.js y publicar-pagina.sh.
// Los cumpleaños y el aniversario NO van aquí (la página es pública): salen del ajuste `tramiFechas` de app_ajustes,
//   { "aniversario": "MM-DD", "cumples": [{ "nombre": "…", "fecha": "MM-DD" }] }
(function trami() {
  const MIN = 60000;
  const INACTIVO_MS = 15 * MIN, SIN_GUARDAR_MS = 3 * MIN, REPETIR_VERSION_MS = 30 * MIN, DIAS_PENDIENTE = 3;
  // Qué cambió en esta versión (una frase para el equipo). Si no coincide con VERSION_APP, solo dice que ya quedó al día.
  const NOVEDAD = { version: 'tfms-app-170', texto: 'Nuevo: soy Trami y voy a salir a avisarte cosas. Si te estorbo, toca «No molestar hoy».' };

  const leer = (k, def) => { try { const v = localStorage.getItem('tfm-trami-' + k); return v === null ? def : JSON.parse(v); } catch (e) { return def; } };
  const guardar = (k, v) => { try { localStorage.setItem('tfm-trami-' + k, JSON.stringify(v)); } catch (e) { /* sin espacio */ } };
  const hoy = () => hoyISO();
  const callado = () => leer('callado', '') === hoy();

  const css = document.createElement('style');
  css.textContent = `
  .trami { position: fixed; right: 2rem; bottom: 1.4rem; z-index: 9998; pointer-events: none; display: flex; align-items: flex-end; gap: .9rem; }
  .trami > * { pointer-events: auto; }
  .trami-robot { border: 0; background: none; padding: 0; cursor: pointer; width: 150px; flex: none; position: relative; animation: trami-vuela 2.4s cubic-bezier(.4,0,.3,1) both; }
  .trami-robot img { display: block; width: 100%; filter: drop-shadow(0 10px 14px rgba(23,35,56,.28)); animation: trami-flota 3s ease-in-out infinite; }
  .trami.dormido .trami-robot img { animation: trami-duerme 3.6s ease-in-out infinite; }
  .trami-zz { position: absolute; right: 0; top: -.4rem; font: 700 1.6rem var(--fuente-t, sans-serif); color: var(--azul); animation: trami-zz 2.2s ease-in-out infinite; }
  .trami-globo { box-sizing: border-box; width: min(320px, calc(100vw - 2rem)); margin-bottom: 4.5rem; background: #fff; color: #172338; border: 2px solid #1F3555; border-radius: 18px 18px 4px 18px; padding: .9rem 1rem; box-shadow: 0 14px 30px rgba(23,35,56,.22); display: flex; flex-direction: column; gap: .5rem; transform-origin: bottom right; animation: trami-globo .35s ease-out 2.1s both; text-align: left; }
  .trami.ya .trami-globo { animation-delay: 0s; }
  .trami-globo b.t { font: 700 1.18rem/1.25 var(--fuente-t, sans-serif); }
  .trami-globo p { margin: 0; color: #4b5a72; font-size: .95rem; line-height: 1.4; }
  .trami-globo ul { margin: 0; padding: 0; list-style: none; }
  .trami-globo li { display: flex; gap: .6rem; border-top: 1px solid #e3e8f0; padding: .25rem 0; font-size: .95rem; }
  .trami-botones { display: flex; flex-wrap: wrap; gap: .5rem; }
  .trami-botones button { min-height: 40px; padding: 0 .9rem; border-radius: 10px; font: 600 .95rem var(--fuente, sans-serif); cursor: pointer; border: 1px solid #bfcbd8; background: #fff; color: #1F3555; }
  .trami-botones button.si { border-color: #1F3555; background: #1F3555; color: #fff; }
  .trami-callar { align-self: flex-start; border: 0; background: none; padding: 0; color: #5f6c80; font-size: .78rem; text-decoration: underline; cursor: pointer; }
  .trami-gorro { position: absolute; pointer-events: none; }
  .trami-confeti { position: fixed; inset: 0; pointer-events: none; overflow: hidden; z-index: 9997; }
  .trami-confeti i { position: absolute; top: -20px; animation: trami-cae linear both; }
  @media (max-width: 820px) { .trami { right: .6rem; bottom: 4.8rem; flex-direction: column; align-items: flex-end; gap: .3rem; } .trami-robot { width: 104px; order: 2; } .trami-globo { margin-bottom: 0; width: min(270px, calc(100vw - 2rem)); } }
  @keyframes trami-vuela { 0% { transform: translate(-70vw,-45vh) rotate(-18deg) scale(.55); } 30% { transform: translate(-46vw,-8vh) rotate(12deg) scale(.8); } 55% { transform: translate(-27vw,-34vh) rotate(-10deg) scale(1.05); } 80% { transform: translate(-7vw,1vh) rotate(8deg); } 100% { transform: none; } }
  @keyframes trami-flota { 0%,100% { transform: translateY(0) rotate(-2deg); } 50% { transform: translateY(-12px) rotate(2deg); } }
  @keyframes trami-duerme { 0%,100% { transform: translateY(12px) rotate(9deg); } 50% { transform: translateY(18px) rotate(11deg); } }
  @keyframes trami-globo { from { opacity: 0; transform: scale(.6); } to { opacity: 1; transform: none; } }
  @keyframes trami-zz { 0% { opacity: 0; transform: none; } 40% { opacity: 1; } 100% { opacity: 0; transform: translate(20px,-40px); } }
  @keyframes trami-cae { to { transform: translateY(110vh) rotate(720deg); } }
  @media (prefers-reduced-motion: reduce) { .trami, .trami * { animation: none !important; } .trami-confeti { display: none; } }
  @media print { .trami, .trami-confeti { display: none; } }`;
  document.head.appendChild(css);

  const GORROS = {
    navidad: '<svg class="trami-gorro" aria-hidden="true" viewBox="0 0 100 70" style="left:30%;top:-4%;width:50%"><path d="M12 56C20 18 50 2 72 12c14 6 20 22 20 34L78 40c-2-6-4-8-6-8l6 24z" fill="#c2362b"/><rect x="6" y="52" width="80" height="15" rx="7.5" fill="#fff" stroke="#1F3555" stroke-width="3"/><circle cx="91" cy="50" r="9" fill="#fff" stroke="#1F3555" stroke-width="3"/></svg>',
    fiesta: '<svg class="trami-gorro" aria-hidden="true" viewBox="0 0 60 80" style="left:39%;top:-13%;width:30%"><path d="M30 8 55 74Q30 82 5 74z" fill="#2F5D8A" stroke="#1F3555" stroke-width="3" stroke-linejoin="round"/><path d="M22 30l18 6M15 49l32 9" stroke="#7EC64E" stroke-width="7" fill="none"/><circle cx="30" cy="8" r="7" fill="#f0b429" stroke="#1F3555" stroke-width="3"/></svg>'
  };

  let caja = null, actual = null, relojes = [], cola = [];
  const luego = (ms, f) => relojes.push(setTimeout(f, ms));

  function quitar() {
    relojes.forEach(clearTimeout); relojes = [];
    caja?.remove(); caja = null; actual = null;
    if (cola.length) setTimeout(() => { if (!actual && cola.length) { const a = cola.shift(); avisar(a); } }, 1500);
  }
  function confeti() {
    const c = document.createElement('div'); c.className = 'trami-confeti'; c.setAttribute('aria-hidden', 'true');
    const color = ['#7EC64E', '#2F5D8A', '#f0b429', '#c2362b', '#5b4bb7'];
    for (let i = 0; i < 80; i++) c.insertAdjacentHTML('beforeend', `<i style="left:${(i * 37) % 100}%;width:${7 + (i % 4) * 2}px;height:${10 + (i % 3) * 4}px;background:${color[i % 5]};animation-duration:${2.4 + (i % 7) * 0.35}s;animation-delay:${(i % 13) * 0.17}s"></i>`);
    ($('#dialogo')?.open ? $('#dialogo') : document.body).appendChild(c);
    setTimeout(() => c.remove(), 7500);
  }
  const ocupado = () => !!$('#dialogo')?.open || !!(document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName));
  const fuera = () => document.hidden || document.body.classList.contains('sin-sesion') || ($('#acceso') && !$('#acceso').hidden);

  /** aviso: { tipo, titulo, texto, lista, si, no, alSi, alNo, gorro, confeti, sinCallar, urgente, ya } */
  function avisar(a) {
    if (callado() && !a.urgente) return;
    if (fuera() || (ocupado() && !a.urgente)) { // nunca tapa lo que se está escribiendo: espera su turno
      if (!cola.some((x) => x.tipo === a.tipo)) cola.push(a);
      return;
    }
    if (actual) {
      if (!a.urgente) { if (actual.tipo !== a.tipo && !cola.some((x) => x.tipo === a.tipo)) cola.push(a); return; }
      relojes.forEach(clearTimeout); relojes = []; caja.remove();
    }
    actual = a;
    caja = document.createElement('div');
    caja.className = 'trami no-imprimir' + (a.ya ? ' ya' : '');
    caja.setAttribute('role', 'status');
    caja.innerHTML = `
      <div class="trami-globo">
        <b class="t">${h(a.titulo)}</b>
        ${a.texto ? `<p>${h(a.texto)}</p>` : ''}
        ${a.lista ? `<ul>${a.lista.map((x) => `<li><b>${h(x.n)}</b><span>${h(x.t)}</span></li>`).join('')}</ul>` : ''}
        ${a.si ? `<div class="trami-botones"><button type="button" class="si">${h(a.si)}</button>${a.no ? `<button type="button" class="no">${h(a.no)}</button>` : ''}</div>` : ''}
        ${a.sinCallar ? '' : '<button type="button" class="trami-callar">No molestar hoy</button>'}
      </div>
      <button type="button" class="trami-robot" aria-label="Ocultar a Trami"${a.ya ? ' style="animation:none"' : ''}><img src="trami.png" alt="Trami, el robot">${GORROS[a.gorro] || ''}</button>`;
    // Un diálogo abierto deja inerte todo lo demás: ahí Trami tiene que ir adentro para poder tocarlo.
    ($('#dialogo')?.open ? $('#dialogo') : document.body).appendChild(caja);
    const en = (sel, f) => caja.querySelector(sel)?.addEventListener('click', (e) => { e.stopPropagation(); quitar(); f?.(); });
    en('.si', a.alSi); en('.no', a.alNo); en('.trami-robot', a.alNo);
    en('.trami-callar', () => { guardar('callado', hoy()); cola = []; });
    if (a.confeti) confeti();
    if (a.dura) luego(a.dura, quitar);
  }
  const despedida = (titulo) => avisar({ tipo: 'gracias', titulo, ya: true, sinCallar: true, urgente: true, dura: 2200 });

  // ---------- Versión nueva: de inmediato ----------
  let versionPospuesta = 0;
  function versionNueva() {
    if (Date.now() < versionPospuesta || actual?.tipo === 'version' || cola.some((x) => x.tipo === 'version')) return;
    avisar({ tipo: 'version', titulo: '¡No te olvides de recargar la app, porfa!', texto: 'Acaba de salir una versión nueva.', si: 'Actualizar', no: 'Al rato', sinCallar: true,
      alSi: () => $('#btn-actualizar')?.click(), alNo: () => { versionPospuesta = Date.now() + REPETIR_VERSION_MS; } });
  }
  window.addEventListener('tfm-version-nueva', versionNueva);

  // ---------- Cambios sin guardar ----------
  let sucio = null, relojSucio = 0;
  const limpio = () => { sucio = null; clearTimeout(relojSucio); if (actual?.tipo === 'guardar') quitar(); };
  const sigueSucio = () => { if (sucio && (!sucio.isConnected || (sucio.id === 'dialogo' && !sucio.open))) limpio(); return !!sucio; };
  function preguntaGuardar(salir) {
    avisar({ tipo: 'guardar', urgente: true, sinCallar: true, ya: !!salir, titulo: 'Oye, no has guardado esto',
      texto: salir ? 'Si sales ahora, lo que escribiste se pierde.' : 'Llevas 3 minutos sin moverte y lo que escribiste se puede perder.',
      si: 'Seguir editando', no: salir ? 'Salir sin guardar' : '', alNo: salir ? () => { limpio(); salir(); } : null });
  }
  /** Un formulario con botón de guardar en el que alguien escribió (las búsquedas y filtros no cuentan). */
  function anota(e) {
    const t = e.target;
    if (!e.isTrusted || !t.matches?.('input, textarea, select') || t.type === 'search' || t.closest('.paleta, .trami')) return;
    const dlg = t.closest('#dialogo'), form = t.closest('form');
    const zona = dlg || form;
    if (!zona || !zona.querySelector('button.primario, button[type="submit"]')) return;
    sucio = zona;
    programaSucio();
  }
  function programaSucio() {
    clearTimeout(relojSucio);
    if (sucio) relojSucio = setTimeout(() => { if (sigueSucio()) preguntaGuardar(); }, SIN_GUARDAR_MS);
  }
  document.addEventListener('input', anota, true);
  document.addEventListener('change', anota, true);
  document.addEventListener('submit', () => limpio(), true);
  document.addEventListener('click', (e) => {
    if (!sigueSucio() || e.target.closest?.('.trami')) return;
    const dlg = sucio.id === 'dialogo' ? sucio : null;
    // Cerrar la ventana (Cancelar o tocar fuera) o cambiar de sección: se pregunta primero.
    const cierra = dlg && (e.target === dlg ? dlg : e.target.closest?.('#dialogo [data-cerrar]'));
    const liga = !dlg && e.target.closest?.('a[href^="#"]');
    if (cierra || liga) {
      e.preventDefault(); e.stopImmediatePropagation();
      preguntaGuardar(cierra ? () => cierra.click() : () => { location.hash = liga.getAttribute('href'); });
      return;
    }
    if (sucio.contains(e.target) && e.target.closest('button.primario, button[type="submit"]')) limpio(); // tocó Guardar
  }, true);
  document.addEventListener('keydown', (e) => {
    const dlg = $('#dialogo');
    if (e.key !== 'Escape' || !sigueSucio() || sucio !== dlg) return;
    e.preventDefault(); e.stopImmediatePropagation();
    preguntaGuardar(() => dlg.close());
  }, true);
  window.addEventListener('hashchange', limpio);
  $('#dialogo')?.addEventListener('close', () => { // lo que estaba dentro del diálogo sale a la página
    if (sucio?.id === 'dialogo') limpio();
    if (caja && caja.parentElement?.id === 'dialogo') document.body.appendChild(caja);
  });
  window.addEventListener('beforeunload', (e) => { if (sigueSucio() && !$('#btn-actualizar')?.disabled) { e.preventDefault(); e.returnValue = ''; } });

  // ---------- Inactividad ----------
  let relojOcio = 0, ultimo = 0;
  function duerme() {
    if (!actual || actual.tipo !== 'inactivo' || !caja) return;
    caja.classList.add('dormido');
    caja.querySelector('img').src = 'trami-dormido.png';
    caja.querySelector('b.t').textContent = 'Me dio sueñito…';
    caja.querySelector('p').textContent = 'Mueve el mouse o toca la pantalla y despierto.';
    caja.querySelector('.trami-robot').insertAdjacentHTML('beforeend', '<span class="trami-zz" aria-hidden="true">z z z</span>');
  }
  function cuentaOcio() {
    clearTimeout(relojOcio);
    relojOcio = setTimeout(() => {
      if (sigueSucio() || actual) return;
      avisar({ tipo: 'inactivo', titulo: '¿Sigues ahí?', texto: 'Llevas 15 minutos sin moverte.', si: 'Aquí estoy', alSi: () => despedida('¡Qué bueno verte!') });
      if (actual?.tipo === 'inactivo') luego(20000, duerme);
    }, INACTIVO_MS);
  }
  function seMovio(e) {
    const t = Date.now();
    if (t - ultimo < 1000) return;
    ultimo = t;
    if (actual?.tipo === 'inactivo' && !e.target.closest?.('.trami')) despedida('¡Aquí estás!');
    cuentaOcio();
    if (sucio && actual?.tipo !== 'guardar') programaSucio();
  }
  ['mousemove', 'keydown', 'pointerdown', 'touchstart', 'wheel', 'scroll'].forEach((ev) => window.addEventListener(ev, seMovio, { passive: true, capture: true }));
  cuentaOcio();

  // ---------- Novedades, buenos días, pendientes, fechas y celebraciones ----------
  const primerNombre = (s) => String(s || '').split(' ')[0];
  const plural = (n, uno, varios) => (n === 1 ? uno : varios);

  function novedades() {
    const vista = leer('version', '');
    if (vista === VERSION_APP) return;
    guardar('version', VERSION_APP);
    avisar({ tipo: 'novedades', titulo: '¡Ya quedaste al día!', texto: NOVEDAD.version === VERSION_APP ? NOVEDAD.texto : 'Ya tienes la versión más nueva.', si: 'Entendido' });
  }

  async function delDia(ajustes) {
    if (leer('dia', '') === hoy()) return;
    const [casos, cots] = await Promise.all([Datos.listar('casos'), Datos.listar('cotizaciones')]);
    let nuevos = [];
    if (Datos.modo === 'google') { try { nuevos = (await Datos.operacionDetras('opArchivosCopias')).nuevos || []; } catch (e) { /* sin archivos */ } }
    guardar('dia', hoy());

    const citas = casos.filter((c) => c.estado === 'Abierto' && [(c.datos || {}).cita, (c.datos || {}).biometricos].includes(hoy())).length;
    const archivos = nuevos.reduce((t, x) => t + x.n, 0);
    const pagos = esAdmin(ajustes.rol) ? cots.filter((c) => estadoEfectivo(c) === 'Por verificar').length : 0;
    const hora = new Date().getHours();
    const saludo = hora < 12 ? '¡Buenos días' : hora < 19 ? '¡Buenas tardes' : '¡Buenas noches';
    const lista = [
      citas && { n: citas, t: plural(citas, 'cita hoy', 'citas hoy') },
      archivos && { n: archivos, t: plural(archivos, 'archivo por revisar', 'archivos por revisar') },
      pagos && { n: pagos, t: plural(pagos, 'pago por verificar', 'pagos por verificar') }
    ].filter(Boolean);
    avisar({ tipo: 'dia', titulo: `${saludo}, ${primerNombre(quienSoy(ajustes))}!`, texto: lista.length ? 'Esto es lo de hoy:' : 'Hoy no hay citas ni nada urgente por revisar.',
      lista: lista.length ? lista : null, si: lista.length ? 'Ver mi día' : 'Entendido', no: lista.length ? 'Al rato' : '', alSi: lista.length ? () => { location.hash = '#inicio'; } : null });

    fechas(ajustes);

    // Pendientes: archivos que llevan DIAS_PENDIENTE o más sin revisar (la fecha llega como dd/mm/aaaa).
    const iso = (f) => String(f || '').split('/').reverse().join('-');
    const viejos = nuevos.filter((x) => iso(x.f) && iso(x.f) <= sumarDias(hoy(), -DIAS_PENDIENTE));
    if (viejos.length) {
      const n = viejos.reduce((t, x) => t + x.n, 0), desde = viejos.map((x) => iso(x.f)).sort()[0].split('-');
      avisar({ tipo: 'pendiente', titulo: `Hay ${n} ${plural(n, 'archivo esperando', 'archivos esperando')}`, texto: `De ${viejos.length} ${plural(viejos.length, 'persona', 'personas')}, sin revisar desde el ${desde[2]}/${desde[1]} o antes.`,
        si: 'Revisarlos', no: 'Mañana', alSi: () => { location.hash = '#archivos'; } });
    }
  }

  function fechas(ajustes) {
    const dia = hoy().slice(5), f = ajustes.tramiFechas || {};
    const fiestas = [];
    if (dia === '12-24' || dia === '12-25') fiestas.push({ titulo: '¡Feliz Navidad!', texto: 'Que disfrutes mucho a los tuyos.', gorro: 'navidad' });
    if (dia === '12-31' || dia === '01-01') fiestas.push({ titulo: '¡Feliz año nuevo!', texto: 'Que vengan muchas visas aprobadas.', gorro: 'fiesta' });
    (f.cumples || []).filter((c) => c.fecha === dia).forEach((c) => fiestas.push({ titulo: `¡Feliz cumple, ${c.nombre}!`, texto: 'Hoy hay pastel. No olvides felicitar.', gorro: 'fiesta' }));
    if (f.aniversario === dia) fiestas.push({ titulo: '¡Trámite Fácil México está de aniversario!', texto: 'Gracias por un año más de trámites fáciles.', gorro: 'fiesta' });
    fiestas.forEach((x, i) => avisar({ tipo: 'fecha' + i, ...x, si: '¡Gracias, Trami!' }));
  }

  // Celebraciones: se compara con lo que este dispositivo ya había visto; la primera vez solo se anota.
  let celebrando = false;
  async function celebra() {
    if (celebrando || fuera()) return;
    celebrando = true;
    try {
      const [cots, casos, personas] = await Promise.all([Datos.listar('cotizaciones'), Datos.listar('casos'), Datos.listar('personas')]);
      const nombre = (id) => personas.find((p) => p.id === id)?.nombre || '';
      const ahora = {};
      cots.filter((c) => c.estado === 'Pagada').forEach((c) => { ahora['p:' + c.id] = { tipo: 'logro' + c.id, titulo: '¡Pago confirmado!', texto: `${nombre(c.personaId) || c.folio} ya pagó (${c.folio}).` }; });
      casos.filter((c) => /^aprobad[ao]$/i.test((c.datos || {}).resultado || '')).forEach((c) => { ahora['c:' + c.id] = { tipo: 'logro' + c.id, titulo: '¡Aprobado!', texto: `${c.cliente}: ${c.tramite || 'trámite'} aprobado. ¡Buen trabajo, equipo!` }; });
      const vistos = leer('logros', null), claves = Object.keys(ahora);
      guardar('logros', [...new Set([...(vistos || []), ...claves])]);
      if (!vistos) return;
      const antes = new Set(vistos), nuevos = claves.filter((k) => !antes.has(k));
      if (nuevos.length && nuevos.length <= 3) nuevos.forEach((k) => avisar({ ...ahora[k], si: '¡Bien!', confeti: true })); // muchos de golpe = importación, no fiesta
    } catch (e) { /* sin datos todavía */ } finally { celebrando = false; }
  }

  async function arranca() {
    if (fuera()) return setTimeout(arranca, 5000);
    let ajustes;
    try { ajustes = await Datos.ajustes(); } catch (e) { return setTimeout(arranca, 30000); }
    novedades();
    try { await delDia(ajustes); } catch (e) { /* se intenta al volver a abrir */ }
    celebra();
  }
  setTimeout(arranca, 4000);
  ['tfms-datos', 'tfms-op-cambio'].forEach((ev) => window.addEventListener(ev, () => setTimeout(celebra, 1500)));
  window.addEventListener('hashchange', () => setTimeout(celebra, 1500));
  setInterval(() => { if (!actual && cola.length && !fuera() && !ocupado()) avisar(cola.shift()); }, 5000);
  // La app puede quedarse abierta de un día para otro.
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && leer('dia', '') !== hoy()) setTimeout(arranca, 1500); });
})();
