// Avisos de Trami: el robot entra volando y avisa (versión nueva, inactividad, cambios sin guardar, novedades,
// buenos días, celebraciones, pendientes y fechas especiales). Maqueta aprobada por Iván el 28-dic-2026.
// Para quitarlo: borrar este archivo, sus dos imágenes, su <script> en index.html y su nombre en sw.js y publicar-pagina.sh.
// Los cumpleaños y el aniversario NO van aquí (la página es pública): salen del ajuste `tramiFechas` de app_ajustes,
//   { "aniversario": "MM-DD", "cumples": [{ "nombre": "…", "fecha": "MM-DD" }] }
(function trami() {
  const MIN = 60000;
  const INACTIVO_MS = 15 * MIN, SIN_GUARDAR_MS = 3 * MIN, REPETIR_VERSION_MS = 30 * MIN, DIAS_PENDIENTE = 3;
  // Qué cambió en esta versión (una frase para el equipo). Si no coincide con VERSION_APP, solo dice que ya quedó al día.
  // En cada versión con cambios visibles, AGREGAR arriba una entrada (no reemplazar las anteriores): quien se saltó
  // versiones ve todo lo que no ha visto. Cada frase se entiende sola (qué cambió y dónde), en tono formal y hablando de tú.
  const NOVEDADES = [
    { v: 217, cambios: ['En la ficha de cada persona hay un campo nuevo, «Prefiere que le llamen». Si tiene un nombre, los mensajes y correos la saludan así; el nombre completo de la ficha, los formularios y los trámites no cambian.'] },
    { v: 216, cambios: ['En Administración hay una pestaña nueva, «Cobros» (solo Roxana e Iván): muestra lo cobrado a los clientes por año y por mes, la comparación con el año anterior y el desglose por trámite.'] },
    { v: 215, cambios: ['En Administración → Corte de pago → Historial (solo Roxana e Iván), el comprobante muestra el concepto y el monto de cada descuento y reembolso, también en los cortes hechos de noche.'] },
    { v: 213, cambios: ['Administración → Corte de pago (solo Roxana e Iván) tiene un diseño nuevo: trámites, reembolsos y descuentos con su subtotal, el total a pagar a un lado con «Cerrar corte», y en «Historial» el comprobante de cada corte.'] },
    { v: 212, cambios: ['En Administración → Resumen (solo Roxana e Iván) hay un reporte de pagos nuevo: promedio al mes, total del periodo y comparación con el anterior, una gráfica mes por mes, el detalle de cada mes y los trámites por país. Las demás tablas quedaron abajo, en «Prospectos, tiempos de trámite y otras tablas».'] },
    { v: 211, cambios: ['Cuando quien cotiza no es quien viaja, ahora puedes indicarlo en la cotización, en la sección «¿Quién viaja?». El caso y el link del formulario salen a nombre de quien viaja, y quien cotizó queda como su contacto.', 'Si ya existe el caso, ábrelo y pulsa «Viaja otra persona». No uses «Corregir nombre» para este cambio, porque renombra a quien cotizó.'] },
    { v: 210, cambios: ['En una cotización enviada o aceptada ahora aparecen los botones «Agregar trámite» y «Modificar cantidades, extras o descuento». Al confirmar el cambio, la cotización vuelve a borrador y, si tenía link de pago, este se cancela.'] },
    { v: 209, cambios: ['En una cotización enviada o aceptada ahora puedes quitar un trámite con el botón «✕» que aparece junto a él. Al confirmar, la cotización vuelve a borrador y, si tenía link de pago, este se cancela.'] },
    { v: 208, cambios: ['Al entrar a la aplicación, en un día nuevo o al iniciar sesión, Trami muestra un solo aviso con todo lo pendiente por revisar, en lugar de varios seguidos.'] },
    { v: 207, cambios: ['«Prospectos y contactos» abre siempre en la lista, en la pestaña «Todos». Junto al buscador puedes ordenar por más recientes, más antiguos o fecha de seguimiento, y cada persona muestra su fecha de registro.'] },
    { v: 206, cambios: ['Hay una sección nueva, «Pruebas», al final del menú. Al encender el modo pruebas se ve únicamente un grupo ficticio, con un enlace de formulario por cada trámite, sin que cuente en cortes ni reportes. En sus casos puedes saltar a cualquier paso y poner las citas a 1 o 3 días para probar los recordatorios.'] },
    { v: 205, cambios: ['Los correos que envía la app tienen un diseño nuevo: el asunto aparece en una franja azul, las citas van numeradas y los documentos se muestran en una lista. En las visas de EE. UU., el correo y el mensaje de la cita incluyen la dirección completa de la sede.'] },
    { v: 204, cambios: ['En los casos que no son de grupo, en «Formulario y documentos» ahora aparece siempre el «Mensaje con el link del formulario», con los botones «Copiar mensaje del formulario» y «Abrir en WhatsApp». En los casos de grupo continúa el mensaje para el grupo.'] },
    { v: 203, cambios: ['En Administración → Mensajes y plantillas, al abrir o editar una plantilla de correo ya no se abre sola la ventana para enviar un correo.'] },
    { v: 202, cambios: ['Los correos de cita por aprobar y programar aparecen únicamente en los trámites de Estados Unidos (visas, Global Entry y SENTRI). En Canadá, China, Tailandia y los demás ya no se muestran.'] },
    { v: 201, cambios: ['El asunto de los recordatorios de citas de visa de EE. UU. ahora dice «Recordatorio de tus citas para el trámite de visa EE. UU.», o «Recordatorio de tu cita para el trámite de visa EE. UU.» cuando es una sola.'] },
    { v: 200, cambios: ['En las visas de EE. UU. con las dos citas, el recordatorio es un solo correo: se revisa y aprueba una vez, y sale 3 días y 1 día antes de cada cita. El asunto dice «Recordatorio de tus citas», o «Recordatorio de tu cita» cuando es una sola.'] },
    { v: 199, cambios: ['En los casos de visa de EE. UU., incluidas las renovaciones, «Datos del caso» muestra siempre «Biométricos» y «Entrevista». Ambas citas son opcionales para avanzar de paso, y el mensaje para el cliente incluye únicamente las que tengan datos.'] },
    { v: 198, cambios: ['En «Casos», al hacer clic derecho sobre un caso aparece «Corregir nombre…». El cambio se aplica a la ficha, sus casos, su link, su fila de Trámites, sus contactos y su carpeta de archivos; también sirve para un acompañante que todavía no tiene nombre.'] },
    { v: 197, cambios: ['Los mensajes para el cliente (en casos, grupos, cotizaciones, link de pago y al crear links) se pueden plegar pulsando su barra verde. Plegado, la barra sigue indicando que ahí hay un mensaje, y cada dispositivo recuerda cómo lo dejaste.'] },
    { v: 196, cambios: ['En un caso cuyo link forma parte de un grupo, en «Formulario y documentos» aparece el mensaje para el grupo, con su link y los botones «Copiar mensaje del grupo» y «Abrir en WhatsApp».'] },
    { v: 195, cambios: ['Al confirmar el pago de una cotización, el link del formulario de cada persona se crea solo y aparece en su caso; si son varias personas, también se crea el link de grupo en «Links». Quien todavía no tiene nombre aparece como «Acompañante 2 de …» y su nombre se corrige solo cuando envía su formulario.'] },
    { v: 194, cambios: ['En Archivos, al arrastrar un solo archivo al escritorio, Brave ya no debe bloquearlo. Acerca el mouse a su miniatura o nombre un momento antes de arrastrarlo.'] },
    { v: 193, cambios: ['En Archivos, con Brave, Chrome o Edge en computadora, puedes descargar un archivo arrastrando su miniatura o su nombre al escritorio o a una carpeta. Si seleccionas varios, acerca el mouse a uno de ellos, espera el aviso «ZIP listo» y arrástralo: se descargan juntos en un ZIP.'] },
    { v: 192, cambios: ['En las respuestas de un formulario de China de una persona de BYD, al final aparece «Datos de la invitación (BYD)», listos para copiar. El cliente no los ve.'] },
    { v: 191, cambios: ['En las respuestas del formulario de cada persona, lo que escribió el cliente ahora se muestra y se copia sin acentos ni eñes, listo para las páginas de captura. En los formularios de China, cada domicilio aparece completo en un solo campo.'] },
    { v: 190, cambios: ['En Archivos ya puedes seleccionar varios a la vez: con la casilla de cada archivo, arrastrando un recuadro con el mouse, o con Ctrl y Mayús como en Windows. Después puedes descargarlos, moverlos, marcarlos como revisados o eliminarlos juntos.'] },
    { v: 189, cambios: ['En Archivos hay un tipo de documento nuevo, «Carta de invitación», para las cartas de invitación a China. «Falta pedir» se actualiza en cuanto cambias el tipo de un archivo.'] },
    { v: 188, cambios: ['Los avisos de cambios, los mensajes de la aplicación y los textos para clientes ahora hablan de tú y ya no de usted, en el mismo tono formal.'] },
    { v: 187, cambios: [
      'En la ventana «Correo» ahora puedes adjuntar la cotización de la persona en PDF, con la casilla «Adjuntar la cotización en PDF». Antes de enviar, puedes revisarla con «Ver el PDF».',
      'En cada cotización hay un botón «Correo», junto a «PDF», que abre el correo con esa cotización ya adjunta.',
    ] },
    { v: 186, cambios: ['Si pasaron varias actualizaciones, este aviso ahora muestra todos los cambios que todavía no has visto, y no solo el último.'] },
    { v: 185, cambios: [
      'En Administración → Mensajes y plantillas, los mensajes de Link de pago tienen ahora su propio filtro, separado de «Para copiar».',
      'En ese mismo apartado, el filtro de los mensajes automáticos se llama «Automáticos (Casos)».',
      'En los mensajes de los casos, el número de paso aparece resaltado antes del título.'
    ] },
    { v: 184, cambios: ['En Administración, los apartados Mensajes, Plantillas y Correos se reunieron en «Mensajes y plantillas», con un buscador y filtros.'] },
    { v: 183, cambios: ['En Precios se retiró «Tipo de cambio consular». Los mensajes y plantillas muestran el pago oficial únicamente en su moneda, sin convertirlo a pesos.'] },
    { v: 182, cambios: ['En la ventana de una persona, el botón «Expandir» la muestra a toda la pantalla y «Reducir» le devuelve su tamaño.'] },
    { v: 180, cambios: [
      'La ficha, el prospecto y el caso de una persona se abren en una ventana sobre la lista.',
      'Desde la ficha puedes crear, renovar, cancelar y reactivar su link.',
      'En el buscador (Ctrl K), cada persona aparece una sola vez.'
    ] }
  ];
  const MAX_CAMBIOS = window.innerWidth <= 820 ? 3 : 6; // en celular caben menos sin desplazarse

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
  .trami-globo ul { margin: 0; padding: 0; list-style: none; max-height: 45vh; overflow-y: auto; }
  .trami-globo li.sec { font-weight: 700; color: #172338; }
  .trami-globo li { display: flex; gap: .6rem; border-top: 1px solid #e3e8f0; padding: .25rem 0; font-size: .95rem; }
  .tf-forma { padding: 1.1rem 1.3rem; margin-bottom: 1rem; max-width: 40rem; }
  .tf-fila { display: flex; flex-wrap: wrap; gap: .5rem; margin-bottom: .5rem; }
  .tf-fila input, .tf-fila select { padding: .5rem .6rem; border: 1px solid var(--linea-2); border-radius: var(--radio-ch); background: var(--superficie); color: var(--texto); font: inherit; }
  .tf-fila input { flex: 1; min-width: 9rem; width: auto; }
  .tf-fila select { width: auto; min-width: 7rem; }
  .tf-temas { display: flex; flex-wrap: wrap; gap: .5rem; }
  .trami-botones { display: flex; flex-wrap: wrap; gap: .5rem; }
  .trami-botones button { min-height: 40px; padding: 0 .9rem; border-radius: 10px; font: 600 .95rem var(--fuente, sans-serif); cursor: pointer; border: 1px solid #bfcbd8; background: #fff; color: #1F3555; }
  .trami-botones button.si { border-color: #1F3555; background: #1F3555; color: #fff; }
  .trami-callar { align-self: flex-start; border: 0; background: none; padding: 0; color: #5f6c80; font-size: .78rem; text-decoration: underline; cursor: pointer; }
  .trami-robot svg.trami-gorro { position: absolute; pointer-events: none; height: auto; fill: none; stroke: none; max-width: none; }
  .trami-confeti { position: fixed; inset: 0; pointer-events: none; overflow: hidden; z-index: 9997; }
  .trami-confeti i { position: absolute; top: -20px; animation: trami-cae linear both; }
  .trami-confeti i.globo { top: auto; bottom: -90px; width: 34px; height: 42px; border-radius: 50%; opacity: .92; animation-name: trami-sube; }
  .trami-confeti i.globo::after { content: ''; position: absolute; left: 50%; top: 100%; width: 1px; height: 34px; background: #8391a8; }
  .trami-confeti .fuego { position: absolute; width: 0; height: 0; opacity: 0; animation: trami-fuego 1.6s ease-out 2 both; }
  .trami-confeti .fuego b { position: absolute; left: -2px; top: -80px; width: 4px; height: 26px; border-radius: 2px; background: currentColor; transform-origin: 2px 80px; }
  @media (max-width: 820px) { .trami { right: .6rem; bottom: 4.8rem; flex-direction: column; align-items: flex-end; gap: .3rem; } .trami-robot { width: 104px; order: 2; } .trami-globo { margin-bottom: 0; width: min(270px, calc(100vw - 2rem)); } }
  @keyframes trami-vuela { 0% { transform: translate(-70vw,-45vh) rotate(-18deg) scale(.55); } 30% { transform: translate(-46vw,-8vh) rotate(12deg) scale(.8); } 55% { transform: translate(-27vw,-34vh) rotate(-10deg) scale(1.05); } 80% { transform: translate(-7vw,1vh) rotate(8deg); } 100% { transform: none; } }
  @keyframes trami-flota { 0%,100% { transform: translateY(0) rotate(-2deg); } 50% { transform: translateY(-12px) rotate(2deg); } }
  @keyframes trami-duerme { 0%,100% { transform: translateY(12px) rotate(9deg); } 50% { transform: translateY(18px) rotate(11deg); } }
  @keyframes trami-globo { from { opacity: 0; transform: scale(.6); } to { opacity: 1; transform: none; } }
  @keyframes trami-zz { 0% { opacity: 0; transform: none; } 40% { opacity: 1; } 100% { opacity: 0; transform: translate(20px,-40px); } }
  @keyframes trami-cae { to { transform: translateY(110vh) rotate(720deg); } }
  @keyframes trami-sube { to { transform: translate(20px,-125vh); } }
  @keyframes trami-fuego { 0% { opacity: 0; transform: scale(.1); } 15% { opacity: 1; } 100% { opacity: 0; transform: scale(1.2); } }
  @media (prefers-reduced-motion: reduce) { .trami, .trami * { animation: none !important; } .trami-confeti { display: none; } }
  @media print { .trami, .trami-confeti { display: none; } }`;
  document.head.appendChild(css);

  // Cada fecha tiene su tema: lo que Trami se pone y lo que se mueve por la pantalla.
  const svg = (vista, estilo, cuerpo) => `<svg class="trami-gorro" aria-hidden="true" viewBox="${vista}" style="${estilo}">${cuerpo}</svg>`;
  const GORROS = {
    navidad: svg('0 0 100 70', 'left:30%;top:-4%;width:50%', '<path d="M12 56C20 18 50 2 72 12c14 6 20 22 20 34L78 40c-2-6-4-8-6-8l6 24z" fill="#c2362b"/><rect x="6" y="52" width="80" height="15" rx="7.5" fill="#fff" stroke="#1F3555" stroke-width="3"/><circle cx="91" cy="50" r="9" fill="#fff" stroke="#1F3555" stroke-width="3"/>'),
    nuevo: svg('0 0 80 70', 'left:32%;top:-9%;width:43%', '<rect x="18" y="6" width="44" height="48" rx="5" fill="#172338" stroke="#f0b429" stroke-width="3"/><rect x="18" y="36" width="44" height="10" fill="#f0b429"/><rect x="4" y="52" width="72" height="11" rx="5.5" fill="#172338" stroke="#f0b429" stroke-width="3"/>'),
    cumple: svg('0 0 60 80', 'left:39%;top:-13%;width:30%', '<path d="M30 8 55 74Q30 82 5 74z" fill="#2F5D8A" stroke="#1F3555" stroke-width="3" stroke-linejoin="round"/><path d="M22 30l18 6M15 49l32 9" stroke="#7EC64E" stroke-width="7" fill="none"/><circle cx="30" cy="8" r="7" fill="#f0b429" stroke="#1F3555" stroke-width="3"/>')
      + svg('0 0 70 60', 'left:-6%;bottom:12%;width:40%', '<rect x="33" y="6" width="5" height="16" fill="#2F5D8A"/><path d="M35.500 0q6 6 0 9q-6-3 0-9z" fill="#f0b429"/><rect x="8" y="22" width="55" height="30" rx="7" fill="#f2a7b8" stroke="#1F3555" stroke-width="3"/><path d="M9 32q7 9 14 0t14 0t14 0t11 0" stroke="#fff" stroke-width="5" fill="none"/><rect x="2" y="51" width="66" height="7" rx="3.500" fill="#1F3555"/>'),
    aniversario: svg('0 0 80 50', 'left:32%;top:-4%;width:43%', '<path d="M8 44 4 10l20 16L40 4l16 22 20-16-4 34z" fill="#f0b429" stroke="#1F3555" stroke-width="3" stroke-linejoin="round"/><circle cx="40" cy="33" r="5" fill="#c2362b"/><circle cx="21" cy="34" r="3.500" fill="#2F5D8A"/><circle cx="59" cy="34" r="3.500" fill="#2F5D8A"/>')
  };
  const COLORES = ['#7EC64E', '#2F5D8A', '#f0b429', '#c2362b', '#5b4bb7'];
  const EFECTOS = {
    confeti: (i) => `<i style="left:${(i * 37) % 100}%;width:${7 + (i % 4) * 2}px;height:${10 + (i % 3) * 4}px;background:${COLORES[i % 5]};animation-duration:${2.4 + (i % 7) * 0.35}s;animation-delay:${(i % 13) * 0.17}s"></i>`,
    dorado: (i) => `<i style="left:${(i * 37) % 100}%;width:${7 + (i % 4) * 2}px;height:${10 + (i % 3) * 4}px;background:${['#f0b429', '#ffd873', '#b8860b', '#1F3555'][i % 4]};animation-duration:${2.8 + (i % 7) * 0.35}s;animation-delay:${(i % 13) * 0.17}s"></i>`,
    nieve: (i) => `<i style="left:${(i * 37) % 100}%;width:${6 + (i % 4) * 3}px;height:${6 + (i % 4) * 3}px;border-radius:50%;background:#fff;box-shadow:0 0 0 1px #9db8d6;animation-duration:${4.5 + (i % 6) * 0.5}s;animation-delay:${(i % 16) * 0.2}s"></i>`,
    globos: (i) => (i < 18 ? `<i class="globo" style="left:${(i * 29) % 96}%;background:${COLORES[i % 5]};animation-duration:${4.5 + (i % 5) * 0.6}s;animation-delay:${(i % 9) * 0.25}s"></i>` : ''),
    fuegos: (i) => (i < 8 ? `<span class="fuego" style="left:${10 + (i * 31) % 80}%;top:${8 + (i * 23) % 45}%;color:${COLORES[(i + 2) % 5]};animation-delay:${i * 0.55}s">${Array.from({ length: 12 }, (_, k) => `<b style="transform:rotate(${k * 30}deg)"></b>`).join('')}</span>` : '')
  };
  const TEMAS = { navidad: { gorro: 'navidad', efecto: 'nieve' }, nuevo: { gorro: 'nuevo', efecto: 'fuegos' }, cumple: { gorro: 'cumple', efecto: 'globos' }, aniversario: { gorro: 'aniversario', efecto: 'dorado' }, logro: { efecto: 'confeti' } };

  let caja = null, actual = null, relojes = [], cola = [];
  const luego = (ms, f) => relojes.push(setTimeout(f, ms));

  function quitar() {
    relojes.forEach(clearTimeout); relojes = [];
    caja?.remove(); caja = null; actual = null;
    if (cola.length) setTimeout(() => { if (!actual && cola.length) { const a = cola.shift(); avisar(a); } }, 1500);
  }
  function efecto(nombre) {
    const c = document.createElement('div'); c.className = 'trami-confeti'; c.setAttribute('aria-hidden', 'true');
    c.innerHTML = Array.from({ length: 80 }, (_, i) => EFECTOS[nombre](i)).join('');
    ($('#dialogo')?.open ? $('#dialogo') : document.body).appendChild(c);
    setTimeout(() => c.remove(), 9000);
  }
  const ocupado = () => !!$('#dialogo')?.open || !!(document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName));
  const fuera = () => document.hidden || document.body.classList.contains('sin-sesion') || ($('#acceso') && !$('#acceso').hidden);

  /** aviso: { tipo, titulo, texto, lista, si, no, alSi, alNo, tema, sinCallar, urgente, ya } */
  function avisar(a) {
    if (callado() && !a.urgente && !a.primero) return;
    if (fuera() || (ocupado() && !a.urgente)) { // nunca tapa lo que se está escribiendo: espera su turno
      if (!cola.some((x) => x.tipo === a.tipo)) cola.push(a);
      return;
    }
    if (actual) {
      if (!a.urgente && !(a.primero && actual.tipo !== 'guardar' && actual.tipo !== a.tipo)) { if (actual.tipo !== a.tipo && !cola.some((x) => x.tipo === a.tipo)) cola.push(a); return; }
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
        ${a.lista ? `<ul>${a.lista.map((x) => (x.sec ? `<li class="sec">${h(x.sec)}</li>` : `<li><b>${h(x.n)}</b><span>${h(x.t)}</span></li>`)).join('')}</ul>` : ''}
        ${a.si ? `<div class="trami-botones"><button type="button" class="si">${h(a.si)}</button>${a.no ? `<button type="button" class="no">${h(a.no)}</button>` : ''}</div>` : ''}
        ${a.sinCallar ? '' : '<button type="button" class="trami-callar">No molestar hoy</button>'}
      </div>
      <button type="button" class="trami-robot" aria-label="Ocultar a Trami"${a.ya ? ' style="animation:none"' : ''}><img src="trami.png" alt="Trami, el robot">${GORROS[TEMAS[a.tema]?.gorro] || ''}</button>`;
    // Un diálogo abierto deja inerte todo lo demás: ahí Trami tiene que ir adentro para poder tocarlo.
    ($('#dialogo')?.open ? $('#dialogo') : document.body).appendChild(caja);
    const en = (sel, f) => caja.querySelector(sel)?.addEventListener('click', (e) => { e.stopPropagation(); quitar(); f?.(); });
    en('.si', a.alSi); en('.no', a.alNo); en('.trami-robot', a.alNo);
    en('.trami-callar', () => { guardar('callado', hoy()); cola = []; });
    if (TEMAS[a.tema]) efecto(TEMAS[a.tema].efecto);
    if (a.dura) luego(a.dura, quitar);
  }
  const despedida = (titulo) => avisar({ tipo: 'gracias', titulo, ya: true, sinCallar: true, urgente: true, dura: 2200 });

  // ---------- Versión nueva: de inmediato ----------
  // Al entrar todo va en un solo aviso: si la versión nueva se detecta antes de mostrarlo, se incluye ahí.
  let versionPospuesta = 0, entradaHecha = false, hayVersion = false;
  function versionNueva() {
    if (!entradaHecha) { hayVersion = true; return; }
    if (actual?.tipo === 'entrada') { versionPospuesta = Date.now() + REPETIR_VERSION_MS; return; } // no sale un segundo aviso encima
    if (Date.now() < versionPospuesta || actual?.tipo === 'version' || cola.some((x) => x.tipo === 'version')) return;
    avisar({ tipo: 'version', titulo: '¡No te olvides de recargar la app, porfa!', texto: 'Acaba de salir una versión nueva.', si: 'Actualizar', no: 'Al rato', sinCallar: true,
      alSi: () => $('#btn-actualizar')?.click(), alNo: () => { versionPospuesta = Date.now() + REPETIR_VERSION_MS; }, primero: true });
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

  // La versión se anota como vista hasta que la persona cierra el aviso: con «No molestar hoy», o si no llegó a salir,
  // vuelve a aparecer la próxima vez.
  function novedades() {
    const num = (x) => +String(x || '').split('-').pop() || 0;
    const vista = num(leer('version', '')), actual = num(VERSION_APP);
    if (vista >= actual) return null;
    // En un equipo que nunca había visto avisos, solo lo último.
    const nuevas = NOVEDADES.filter((n) => n.v <= actual && n.v > vista).slice(0, vista ? undefined : 1);
    const cambios = nuevas.flatMap((n) => n.cambios), faltan = cambios.length - MAX_CAMBIOS;
    const lista = cambios.slice(0, MAX_CAMBIOS).map((t) => ({ n: '•', t }));
    if (faltan > 0) lista.push({ n: '+', t: faltan === 1 ? 'Y 1 cambio anterior.' : `Y ${faltan} cambios anteriores.` });
    return { lista, visto: () => guardar('version', VERSION_APP) };
  }

  /** Lo de hoy (una vez al día, y otra al iniciar sesión): citas, archivos, pagos y fechas. */
  async function delDia(ajustes) {
    if (leer('dia', '') === hoy()) return null;
    const [casos, cots] = await Promise.all([Datos.listar('casos'), Datos.listar('cotizaciones')]);
    let nuevos = [];
    if (Datos.modo === 'google') { try { nuevos = (await Datos.operacionDetras('opArchivosCopias')).nuevos || []; } catch (e) { /* sin archivos */ } }
    guardar('dia', hoy());

    const citas = casos.filter((c) => c.estado === 'Abierto' && [(c.datos || {}).cita, (c.datos || {}).biometricos].includes(hoy())).length;
    const archivos = nuevos.reduce((t, x) => t + x.n, 0);
    const pagos = esAdmin(ajustes.rol) ? cots.filter((c) => estadoEfectivo(c) === 'Por verificar').length : 0;
    // Archivos que llevan DIAS_PENDIENTE o más sin revisar (la fecha llega como dd/mm/aaaa).
    const iso = (f) => String(f || '').split('/').reverse().join('-');
    const viejos = nuevos.filter((x) => iso(x.f) && iso(x.f) <= sumarDias(hoy(), -DIAS_PENDIENTE));
    const desde = viejos.map((x) => iso(x.f)).sort()[0]?.split('-');
    const lista = [
      citas && { n: citas, t: plural(citas, 'cita hoy', 'citas hoy') },
      archivos && { n: archivos, t: plural(archivos, 'archivo por revisar', 'archivos por revisar') + (desde ? `, algunos sin revisar desde el ${desde[2]}/${desde[1]} o antes` : '') },
      pagos && { n: pagos, t: plural(pagos, 'pago por verificar', 'pagos por verificar') }
    ].filter(Boolean);
    return { lista, soloArchivos: !!archivos && !citas && !pagos, fiestas: fechas(ajustes) };
  }

  /** El único aviso al entrar: junta lo de hoy, las fechas, lo que se logró y lo que cambió en la aplicación. */
  async function entrada(ajustes) {
    let dia = null;
    try { dia = await delDia(ajustes); } catch (e) { /* se intenta al volver a abrir */ }
    const logros = await logrosNuevos(), nov = novedades(), version = hayVersion;
    entradaHecha = true; hayVersion = false;
    const lista = [...(dia?.lista || [])];
    (dia?.fiestas || []).forEach((x) => lista.push({ sec: x.titulo }));
    logros.forEach((x) => lista.push({ n: '✓', t: x.texto }));
    if (nov?.lista.length) lista.push({ sec: 'Cambios en la aplicación' }, ...nov.lista);
    if (version) lista.push({ sec: 'Hay una versión nueva por actualizar' });
    if (!dia && !lista.length) return;
    const hora = new Date().getHours();
    const saludo = hora < 12 ? '¡Buenos días' : hora < 19 ? '¡Buenas tardes' : '¡Buenas noches';
    const pendiente = !!dia?.lista.length, visto = nov?.visto;
    avisar({ tipo: 'entrada', titulo: `${saludo}, ${primerNombre(quienSoy(ajustes))}!`, texto: lista.length ? 'Esto es lo que hay por revisar:' : 'Hoy no hay citas ni nada urgente por revisar.',
      lista: lista.length ? lista : null, tema: dia?.fiestas[0]?.tema || (logros.length ? 'logro' : ''),
      si: version ? 'Actualizar' : pendiente ? (dia.soloArchivos ? 'Revisarlos' : 'Ver mi día') : 'Entendido', no: version || pendiente ? 'Al rato' : '',
      alSi: () => { visto?.(); if (version) $('#btn-actualizar')?.click(); else if (pendiente) location.hash = dia.soloArchivos ? '#archivos' : '#inicio'; },
      alNo: () => { visto?.(); if (version) versionPospuesta = Date.now() + REPETIR_VERSION_MS; } });
  }

  const FIESTAS = {
    navidad: { tema: 'navidad', titulo: '¡Feliz Navidad!', texto: 'Que disfrutes mucho a los tuyos.' },
    nuevo: { tema: 'nuevo', titulo: '¡Feliz año nuevo!', texto: 'Que vengan muchas visas aprobadas.' },
    aniversario: { tema: 'aniversario', titulo: '¡Trámite Fácil México está de aniversario!', texto: 'Gracias por un año más de trámites fáciles.' }
  };
  const cumple = (nombre, propio) => ({ tema: 'cumple', titulo: propio ? `¡Feliz cumpleaños, ${nombre}!` : `¡Feliz cumple, ${nombre}!`, texto: propio ? 'Que lo pases increíble hoy.' : 'Hoy hay pastel. No olvides felicitar.' });
  const parecido = (a, b) => { const x = normal(primerNombre(a)), y = normal(primerNombre(b)); return !!x && !!y && (x.startsWith(y) || y.startsWith(x)); };
  /** Lisette y Alex son la misma persona (la app la muestra como «Alex»): un solo renglón, el que tenga fecha. */
  const cumpleaneros = (f) => {
    const lista = (f.cumples || []).map((c) => ({ ...c, nombre: nombreResp(c.nombre) }));
    return lista.filter((c, i) => !lista.some((o, k) => k !== i && o.nombre === c.nombre && o.fecha && (!c.fecha || k < i)));
  };
  function fechas(ajustes) {
    const dia = hoy().slice(5), f = ajustes.tramiFechas || {}, yo = quienSoy(ajustes);
    const fiestas = [];
    if (dia === '12-24' || dia === '12-25') fiestas.push(FIESTAS.navidad);
    if (dia === '12-31' || dia === '01-01') fiestas.push(FIESTAS.nuevo);
    cumpleaneros(f).filter((c) => c.fecha === dia).forEach((c) => fiestas.push(cumple(c.nombre, parecido(c.nombre, yo))));
    if (f.aniversario === dia) fiestas.push(FIESTAS.aniversario);
    return fiestas;
  }

  // ---------- Administración → Trami (solo Roxana e Iván): las fechas y una prueba de cada tema ----------
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const dos = (n) => String(n).padStart(2, '0');
  const opciones = (lista, valor) => '<option value="">—</option>' + lista.map(([v, t]) => `<option value="${v}"${v === valor ? ' selected' : ''}>${t}</option>`).join('');
  const selects = (fecha) => {
    const [m, d] = String(fecha || '').split('-');
    return `<select class="tf-d" aria-label="Día">${opciones(Array.from({ length: 31 }, (_, i) => [dos(i + 1), i + 1]), d)}</select>
      <select class="tf-m" aria-label="Mes">${opciones(MESES.map((n, i) => [dos(i + 1), n]), m)}</select>`;
  };
  const filaCumple = (c) => `<div class="tf-fila"><input class="tf-n" aria-label="Nombre" maxlength="40" placeholder="Nombre" value="${h(c.nombre || '')}">${selects(c.fecha)}</div>`;
  window.admTrami = async function admTrami(cuerpo) {
    const ajustes = await Datos.ajustes(), f = ajustes.tramiFechas || {};
    cuerpo.innerHTML = `
      <form class="tarjeta tf-forma">
        <h2>Fechas de Trami</h2>
        <p class="tenue chico">Ese día Trami felicita a todo el equipo. Navidad y año nuevo salen solos.</p>
        <h3>Cumpleaños</h3>
        <div id="tf-lista">${cumpleaneros(f).map(filaCumple).join('')}</div>
        <p><button type="button" class="boton chico" id="tf-mas">${ic('mas')} Agregar persona</button></p>
        <h3>Aniversario de Trámite Fácil México</h3>
        <div class="tf-fila" id="tf-aniv">${selects(f.aniversario)}</div>
        <p><button type="submit" class="boton primario">Guardar fechas</button></p>
      </form>
      <section class="tarjeta tf-forma"><h2>Ver cada tema</h2>
        <p class="tf-temas">${[['navidad', 'Navidad'], ['nuevo', 'Año nuevo'], ['cumple', 'Cumpleaños'], ['aniversario', 'Aniversario'], ['logro', 'Celebración']].map(([k, t]) => `<button type="button" class="boton" data-tema-trami="${k}">${t}</button>`).join('')}</p>
      </section>`;
    const forma = $('form', cuerpo);
    $('#tf-mas', cuerpo).addEventListener('click', () => $('#tf-lista', cuerpo).insertAdjacentHTML('beforeend', filaCumple({})));
    const fechaDe = (fila) => { const d = $('.tf-d', fila).value, m = $('.tf-m', fila).value; return d && m ? `${m}-${d}` : ''; };
    forma.addEventListener('submit', async (e) => {
      e.preventDefault();
      const cumples = $$('#tf-lista .tf-fila', cuerpo).map((x) => ({ nombre: $('.tf-n', x).value.trim(), fecha: fechaDe(x) })).filter((x) => x.nombre);
      try { await Datos.guardarAjustes({ tramiFechas: { cumples, aniversario: fechaDe($('#tf-aniv', cuerpo)) } }); toast('Fechas guardadas'); }
      catch (err) { toast(err.message || 'No se pudo guardar', 'error'); }
    });
    $$('[data-tema-trami]', cuerpo).forEach((b) => b.addEventListener('click', () => {
      const k = b.dataset.temaTrami;
      const x = k === 'cumple' ? cumple(primerNombre(quienSoy(ajustes)), true) : k === 'logro' ? { tema: 'logro', titulo: '¡Pago confirmado!', texto: 'Así se celebra un pago o una visa aprobada.' } : FIESTAS[k];
      cola = []; document.querySelectorAll('.trami-confeti').forEach((n) => n.remove());
      avisar({ tipo: 'prueba-' + k, ...x, si: 'Cerrar', urgente: true, sinCallar: true });
    }));
  };

  // Celebraciones: se compara con lo que este dispositivo ya había visto; la primera vez solo se anota.
  let celebrando = false;
  async function logrosNuevos() {
    if (celebrando) return [];
    celebrando = true;
    try {
      const [cots, casos, personas] = await Promise.all([Datos.listar('cotizaciones'), Datos.listar('casos'), Datos.listar('personas')]);
      const nombre = (id) => personas.find((p) => p.id === id)?.nombre || '';
      const ahora = {};
      cots.filter((c) => c.estado === 'Pagada').forEach((c) => { ahora['p:' + c.id] = { tipo: 'logro' + c.id, titulo: '¡Pago confirmado!', texto: `${nombre(c.personaId) || c.folio} ya pagó (${c.folio}).` }; });
      casos.filter((c) => /^aprobad[ao]$/i.test((c.datos || {}).resultado || '')).forEach((c) => { ahora['c:' + c.id] = { tipo: 'logro' + c.id, titulo: '¡Aprobado!', texto: `${c.cliente}: ${c.tramite || 'trámite'} aprobado. ¡Buen trabajo, equipo!` }; });
      const vistos = leer('logros', null), claves = Object.keys(ahora);
      guardar('logros', [...new Set([...(vistos || []), ...claves])]);
      if (!vistos) return [];
      const antes = new Set(vistos), nuevos = claves.filter((k) => !antes.has(k));
      return nuevos.length <= 3 ? nuevos.map((k) => ahora[k]) : []; // muchos de golpe = importación, no fiesta
    } catch (e) { return []; /* sin datos todavía */ } finally { celebrando = false; }
  }
  async function celebra() {
    if (!entradaHecha || fuera()) return;
    (await logrosNuevos()).forEach((x) => avisar({ ...x, si: '¡Bien!', tema: 'logro' }));
  }

  let entrando = false;
  async function arranca() {
    // En la pantalla de acceso: al iniciar sesión se vuelve a mostrar lo de hoy.
    if (document.body.classList.contains('sin-sesion')) guardar('dia', '');
    if (fuera()) return setTimeout(arranca, 5000);
    if (entrando) return;
    let ajustes;
    try { ajustes = await Datos.ajustes(); } catch (e) { return setTimeout(arranca, 30000); }
    entrando = true;
    try { await entrada(ajustes); } finally { entrando = false; entradaHecha = true; }
  }
  setInterval(() => { // sesión cerrada sin recargar la página
    if (entradaHecha && document.body.classList.contains('sin-sesion')) { entradaHecha = false; cola = []; if (actual) quitar(); arranca(); }
  }, 2000);
  setTimeout(arranca, 4000);
  ['tfms-datos', 'tfms-op-cambio'].forEach((ev) => window.addEventListener(ev, () => setTimeout(celebra, 1500)));
  window.addEventListener('hashchange', () => setTimeout(celebra, 1500));
  setInterval(() => { if (!actual && cola.length && !fuera() && !ocupado()) avisar(cola.shift()); }, 5000);
  // La app puede quedarse abierta de un día para otro.
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && leer('dia', '') !== hoy()) { entradaHecha = false; setTimeout(arranca, 1500); } });
})();
