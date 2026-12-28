// La persona en un solo lugar: desde cualquier lista, la ficha, el prospecto o el caso se abren en una ventana encima.
// La lista queda guardada tal cual (filtros, página y posición) y vuelve al cerrar.
(() => {
  const DE_PERSONA = (r, id) => (r === 'ficha' || r === 'caso' || r === 'persona') && id && !String(id).startsWith('nuevo');
  const LISTAS = ['', 'inicio', 'prospectos', 'casos', 'fichas', 'seguimiento', 'tramites', 'links', 'cotizaciones'];
  const parte = (hash) => String(hash || '').replace(/^#/, '').split('/');
  const sinPersona = (n) => String(n || '').replace(/\s*\(persona.*\)$/, '').trim();
  const dibuja = render;
  let abierto = null;   // { main, copia, hash, scroll, sucio, caja, pasos }
  let hashVisto = location.hash;

  // Si desde la ventana se guarda algo, la lista se vuelve a pintar al cerrar.
  const LEE = /^op(Login|Enlaces|Perfil|Ficha|Historial|Seguimiento|PorRevisar|Clientes|Panel|Tramites$|Mensaje|Arch)/;
  const guardar = Datos.guardar.bind(Datos);
  Datos.guardar = (...a) => { if (abierto) abierto.sucio = true; return guardar(...a); };
  const operacion = Datos.operacion.bind(Datos);
  Datos.operacion = (fn, ...a) => { if (abierto && !LEE.test(fn)) abierto.sucio = true; return operacion(fn, ...a); };

  function cerrar() {
    const a = abierto; if (!a) return null;
    abierto = null; document.body.classList.remove('con-persona');
    a.copia.replaceWith(a.main); a.caja.remove();
    return a;
  }

  function abrir() {
    const main0 = document.getElementById('vista');
    const copia = main0.cloneNode(true); copia.removeAttribute('id'); copia.inert = true; copia.querySelectorAll('[id]').forEach((x) => { x.dataset.id0 = x.id; });
    const scroll = window.scrollY;
    main0.replaceWith(copia);
    const caja = document.createElement('div'); caja.className = 'pp-fondo';
    caja.innerHTML = `<section class="pp" role="dialog" aria-label="Persona"><header class="pp-cab"><button type="button" class="boton chico fantasma" id="pp-atras" hidden>${ic('atras')} Volver</button><nav class="pp-tabs" id="pp-tabs"></nav><button type="button" class="boton" id="pp-ancho"></button><button type="button" class="boton" id="pp-cerrar">Cerrar</button><div class="pp-grupo" id="pp-grupo" hidden></div></header><main id="vista"></main></section>`;
    // Va al principio del documento para que las pantallas encuentren sus botones aquí y no en la lista de atrás.
    document.body.prepend(caja);
    document.body.classList.add('con-persona');
    abierto = { main: main0, copia, caja, hash: hashVisto || '#inicio', scroll, sucio: false, pasos: 0 };
    window.scrollTo(0, scroll);
    // Expandir a toda la pantalla (o regresar); se recuerda en este dispositivo.
    const ancho = caja.querySelector('#pp-ancho');
    const ponAncho = (todo) => { caja.classList.toggle('pp-todo', todo); ancho.textContent = todo ? '⤡ Reducir' : '⤢ Expandir'; ancho.setAttribute('aria-pressed', String(todo)); };
    let guardado = false; try { guardado = localStorage.getItem('tfms-persona-ancho') === '1'; } catch (e) { /* sin almacenamiento */ }
    ponAncho(guardado);
    ancho.addEventListener('click', () => { const todo = !caja.classList.contains('pp-todo'); ponAncho(todo); try { localStorage.setItem('tfms-persona-ancho', todo ? '1' : '0'); } catch (e) { /* solo esta vez */ } });
    caja.addEventListener('click', (e) => { if (e.target === caja || e.target.closest('#pp-cerrar')) location.hash = abierto.hash; });
    caja.querySelector('#pp-atras').addEventListener('click', () => history.back());
  }

  /** Pestañas de la ventana: la persona, su prospecto y cada uno de sus casos. */
  async function pestanas(ruta, id) {
    const [personas, casos] = await Promise.all([Datos.listar('personas'), Datos.listar('casos')]);
    let nombre = '';
    if (ruta === 'caso') nombre = (casos.find((c) => c.id === id) || {}).cliente;
    else if (ruta === 'persona') nombre = (personas.find((p) => p.id === id) || {}).nombre;
    else if (id.startsWith('n:')) nombre = id.slice(2);
    else { const g = Datos.operacionGuardada && Datos.operacionGuardada('opEnlaces'); nombre = ((g && g.data.find((x) => x.token === id)) || {}).nombre; }
    nombre = sinPersona(nombre);
    const cg = abierto && document.getElementById('pp-grupo'); if (cg) cg.dataset.pide = normal(nombre);
    const tabs = abierto && document.getElementById('pp-tabs'); if (!tabs) return;
    const mio = (n) => nombre && normal(sinPersona(n)) === normal(nombre);
    const p = personas.find((x) => mio(x.nombre));
    const tab = (href, texto, activo) => `<a href="${h(href)}" class="${activo ? 'activo' : ''}">${h(texto)}</a>`;
    tabs.innerHTML = [
      nombre ? tab('#ficha/n:' + encodeURIComponent(nombre), 'Todo de la persona', ruta === 'ficha') : '',
      p ? tab('#persona/' + p.id, 'Datos y seguimiento', ruta === 'persona') : '',
      ...casos.filter((c) => mio(c.cliente)).map((c) => tab('#caso/' + c.id, `Caso ${c.id} · ${c.tramite}`, ruta === 'caso' && c.id === id)),
    ].join('');
    grupo(nombre).catch(() => { /* sin conexión: no sale el grupo */ });
  }

  /** Quienes van en el mismo grupo, para pasar de uno a otro sin cerrar la ventana. */
  async function grupo(nombre) {
    const limpio = (n) => normal(sinPersona(n));
    const enlaces = nombre ? await enlacesParaGrupo() : [];
    let codigo = (enlaces.find((x) => x.grupo && limpio(x.nombre) === limpio(nombre)) || {}).grupo;
    if (!codigo && nombre) codigo = (((await Datos.operacion('opPerfil', nombre)).tramites || []).find((t) => t.grupo) || {}).grupo;
    const gente = new Map();
    if (codigo) {
      const z = await Datos.operacion('opTramites', { q: String(codigo), pais: '', estatus: '', pagina: 1 });
      [...(z.filas || []), ...enlaces].forEach((x) => { if (x.grupo === codigo && x.nombre) gente.set(limpio(x.nombre), sinPersona(x.nombre)); });
    }
    const caja = abierto && document.getElementById('pp-grupo'); if (!caja) return;
    const [ruta, id] = parte(location.hash);
    if (!DE_PERSONA(ruta, id) || (caja.dataset.pide || '') !== limpio(nombre)) return;
    caja.hidden = gente.size < 2;
    caja.innerHTML = gente.size < 2 ? '' : chipGrupo(codigo) + [...gente].sort((a, b) => a[1].localeCompare(b[1], "es")).map(([k, n]) => `<a href="#ficha/n:${encodeURIComponent(n)}" class="${k === limpio(nombre) ? 'activo' : ''}">${h(n)}</a>`).join('');
  }

  render = async function () {
    const [ruta, crudo] = parte(location.hash);
    const id = crudo ? decodeURIComponent(crudo) : '';
    const antes = parte(hashVisto)[0];
    const esPersona = DE_PERSONA(ruta, id);
    const conectado = !(Datos.modo === 'google' && !Datos.conectado);
    if (abierto) {
      if (esPersona) {
        if (location.hash !== hashVisto) abierto.pasos++;
        hashVisto = location.hash;
        await dibuja();
        if (!abierto) return;
        abierto.caja.querySelector('.pp').scrollTop = 0;
        document.getElementById('pp-atras').hidden = abierto.pasos < 1;
        marcaMenu(); return pestanas(ruta, id);
      }
      const a = cerrar(); const misma = parte(a.hash)[0] === ruta;
      hashVisto = location.hash;
      if (misma && !a.sucio) { titulo([(MENU.find((m) => m[0] === (ruta || 'inicio')) || [0, 'Inicio'])[1]]); setTimeout(() => window.scrollTo(0, a.scroll), 0); return; }
      await dibuja(); if (misma) window.scrollTo(0, a.scroll); return;
    }
    if (esPersona && conectado && LISTAS.includes(antes) && document.getElementById('vista').childElementCount && location.hash !== hashVisto) {
      abrir(); hashVisto = location.hash;
      await dibuja(); if (!abierto) return;
      marcaMenu(); return pestanas(ruta, id);
    }
    hashVisto = location.hash;
    return dibuja();
  };

  /** El menú sigue marcando la lista de atrás. */
  function marcaMenu() {
    const r = parte(abierto.hash)[0] || 'inicio';
    document.querySelectorAll('#menu a, #tabbar a').forEach((a) => a.classList.toggle('activo', a.getAttribute('href') === '#' + r));
  }

  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && abierto && !document.getElementById('dialogo').open && document.getElementById('paleta').hidden) location.hash = abierto.hash; });
})();
