// Capa de datos única. Las pantallas solo hablan con «Datos».
// Dos modos con la misma interfaz:
//  - local:  prototipo en este navegador (localStorage), datos ficticios, rol simulado.
//  - google: el Apps Script de Operación (App.gs, pestañas «App · …» en su hoja): cuentas, permisos y respaldos reales.
// La dirección del servidor se guarda en este navegador (Ajustes → Conexión) o en config.js.

const Conexion = {
  get modo() { return localStorage.getItem('tfms-modo') || (window.TFM_CONFIG && TFM_CONFIG.modo) || 'local'; },
  get url() {
    const guardada = localStorage.getItem('tfms-url');
    const c = window.TFM_CONFIG || {};
    // La dirección del proyecto viejo de la app (retirado en la etapa A) nunca se usa, aunque esté guardada.
    return guardada && guardada !== c.urlVieja ? guardada : c.url || '';
  },
  fijar(modo, url) { localStorage.setItem('tfms-modo', modo); if (url !== undefined) localStorage.setItem('tfms-url', url); },
};

const copiaProfunda = (x) => JSON.parse(JSON.stringify(x));

// ---------------- Modo local ----------------
const DatosLocal = (() => {
  const CLAVE = 'tfms-prototipo-v1';
  let db = cargar();
  function cargar() {
    try {
      const t = localStorage.getItem(CLAVE);
      if (t) { const d = JSON.parse(t); if (!d.flujos) { const s = semillaTFM(); d.flujos = s.flujos; d.casos = s.casos; } d.ajustes.rol = { 'Dueña': 'Rox', Administrador: 'Iván', Equipo: 'Lisette' }[d.ajustes.rol] || d.ajustes.rol; return d; }
    } catch (e) { /* dañado: se recarga la semilla */ }
    const s = semillaTFM(); localStorage.setItem(CLAVE, JSON.stringify(s)); return s;
  }
  const persistir = () => localStorage.setItem(CLAVE, JSON.stringify(db));
  const prefijo = { personas: 'P', cotizaciones: 'C', tramites: 'T', extras: 'E', casos: 'K', flujos: 'F' };
  function nuevoId(col) {
    const n = db[col].reduce((m, x) => Math.max(m, parseInt(String(x.id).replace(/\D/g, ''), 10) || 0), 0) + 1;
    return (prefijo[col] || 'X') + String(n).padStart(4, '0');
  }
  function anotar(que) {
    db.historial.unshift({ fecha: new Date().toISOString(), quien: db.ajustes.rol, que });
    db.historial = db.historial.slice(0, 300);
  }
  return {
    modo: 'local',
    async operacion() { throw new Error('Esta pantalla solo funcionan conectado al servidor.'); },
    async casoNuevo() { throw new Error('Crear un caso a mano solo funciona conectado al servidor.'); },
    async contactoGuardar() { throw new Error('El contacto solo se guarda conectado al servidor.'); },
    async casoLink() { throw new Error('Crear el link solo funciona conectado al servidor.'); },
    async casoElimina() { throw new Error('Eliminar un caso solo funciona conectado al servidor.'); },
    async formLee() { throw new Error('Subir el formulario original solo funciona conectado al servidor.'); },
    async formGuarda() { throw new Error('Subir el formulario original solo funciona conectado al servidor.'); },
    async sesion() { return { usuario: { nombre: db.ajustes.rol, rol: db.ajustes.rol, simulado: true } }; },
    async listar(col) { return copiaProfunda(db[col] || []); },
    copia(col) { return copiaProfunda(db[col] || []); },
    miRol() { return db.ajustes.rol; },
    async recordatoriosLigero() { return null; },
    async obtener(col, id) { const x = (db[col] || []).find((o) => o.id === id); return x ? copiaProfunda(x) : null; },
    async guardar(col, obj, descripcion) {
      const o = copiaProfunda(obj);
      const nuevo = !o.id;
      if (nuevo) {
        o.id = nuevoId(col);
        if (col === 'cotizaciones') { const n = db.ajustes.siguienteFolio++; o.folio = `COT-${new Date().getFullYear()}-${String(n).padStart(4, '0')}`; }
      }
      o.version = (o.version || 0) + 1;
      const i = db[col].findIndex((x) => x.id === o.id);
      if (i >= 0) db[col][i] = o; else db[col].push(o);
      anotar(descripcion || `${nuevo ? 'Creó' : 'Editó'} ${col} ${o.id}`);
      if (col === 'cotizaciones' && o.estado === 'Pagada' && !db.casos.some((k) => k.cotizacionId === o.id)) {
        const n = crearCasosLocal(db, o, db.ajustes.rol);
        if (n) anotar(`Se crearon ${n} caso(s) por el pago de ${o.folio}`);
      }
      persistir();
      return copiaProfunda(o);
    },
    async borrar(col, id, descripcion) { db[col] = db[col].filter((x) => x.id !== id); anotar(descripcion || `Borró ${col} ${id}`); persistir(); },
    async ajustes() { return copiaProfunda(db.ajustes); },
    async guardarAjustes(a) { db.ajustes = { ...db.ajustes, ...a }; persistir(); },
    async notaPlantilla(nombre, texto, anterior) {
      const lista = (db.ajustes.notaPlantillas || []).filter((p) => p.nombre !== nombre && p.nombre !== anterior);
      if (texto.trim()) lista.push({ nombre, texto: texto.trim() });
      db.ajustes.notaPlantillas = lista.sort((x, y) => x.nombre.localeCompare(y.nombre)); persistir(); return copiaProfunda(lista);
    },
    async historial() { return copiaProfunda(db.historial); },
    async reiniciar() { db = semillaTFM(); persistir(); },
    async exportar() { return JSON.stringify(db, null, 2); },
    async importar(texto) {
      const d = JSON.parse(texto);
      if (!d.personas || !d.tramites || !d.cotizaciones) throw new Error('El archivo no es un respaldo del prototipo.');
      db = d; persistir();
    },
    async refrescar() {},
  };
})();

// ---------------- Modo Google (Apps Script) ----------------
class ErrorServidor extends Error { constructor(m, codigo) { super(m); this.codigo = codigo; } }

const DatosGoogle = (() => {
  let token = localStorage.getItem('tfms-token') || '';
  let cache = null; // { personas, cotizaciones, tramites, extras, ajustes, usuario }
  let cargadoEn = 0;
  let pendientes = 0;
  const indicador = (d) => { pendientes += d; document.body.classList.toggle('cargando', pendientes > 0); };

  // reintentar: solo lecturas (no cambian nada): Google a veces corta una llamada sin respuesta («Failed to fetch»).
  // Modo pruebas (por dispositivo): encendido se ve SOLO el grupo ficticio; apagado, solo lo real. Así nunca se mezclan ni se suman.
  const modoPruebas = () => localStorage.getItem('tfms-modo-pruebas') === '1';
  const COLS_PRUEBA = ['personas', 'cotizaciones', 'casos', 'contactos'];
  const delModo = (col, l) => (COLS_PRUEBA.includes(col) ? l.filter((x) => (x.prueba === true) === modoPruebas()) : l);

  async function api(accion, datos = {}, { reintentar = false, silencioso = false } = {}) {
    if (modoPruebas()) datos = { ...datos, pruebas: true };
    if (!Conexion.url) throw new ErrorServidor('Falta la dirección del servidor (Ajustes → Conexión).', 'config');
    // La línea verde solo acompaña lo que se espera en pantalla: si Google no contesta en 25 s se apaga (la llamada sigue).
    let visible = !silencioso, tope = 0;
    if (visible) { indicador(1); tope = setTimeout(() => { if (visible) { visible = false; indicador(-1); } }, 25000); }
    try {
      let j;
      for (let intento = 0; ; intento++) {
        let r;
        try {
          // Sin encabezados: el navegador lo manda como texto simple y no hace la consulta previa (CORS).
          // Las lecturas que fallan por el Worker se repiten directo a Apps Script (por si el Worker estuviera caído).
          const directa = (window.TFM_CONFIG || {}).urlDirecta;
          const destino = intento > 0 && reintentar && directa ? directa : Conexion.url;
          const llave = (window.TFM_CONFIG || {}).apikey;   // Supabase: la llave pública (anon) acompaña cada llamada; sin ella no se manda ningún encabezado
          r = await fetch(destino, llave ? { method: 'POST', headers: { 'Content-Type': 'text/plain', Authorization: 'Bearer ' + llave, apikey: llave }, body: JSON.stringify({ accion, token, ...datos }) } : { method: 'POST', body: JSON.stringify({ accion, token, ...datos }) });
        } catch (e) {
          if (!reintentar || intento >= 1) throw new ErrorServidor('Sin conexión con el servidor. Revisa tu internet.', 'red');
          await new Promise((ok) => setTimeout(ok, 800));
          continue;
        }
        try { j = await r.json(); break; } catch (e) {
          // Google a veces contesta una página de error (saturado o sin tiempo) en vez de datos: una lectura se repite una vez.
          if (reintentar && intento < 1) { await new Promise((ok) => setTimeout(ok, 1500)); continue; }
          throw new ErrorServidor('El servidor tardó demasiado o estaba saturado y no respondió datos. Vuelve a intentarlo en unos segundos.', 'red');
        }
      }
      if (!j.ok) {
        if (j.codigo === 'sesion') { token = ''; localStorage.removeItem('tfms-token'); olvidarTodo(); window.dispatchEvent(new Event('tfms-sesion')); }
        throw new ErrorServidor(j.error || 'Error desconocido', j.codigo);
      }
      return j;
    } finally { clearTimeout(tope); if (visible) { visible = false; indicador(-1); } }
  }
  function guardarToken(t) { token = t; localStorage.setItem('tfms-token', t); olvidarTodo(); }

  // ---- Velocidad (30-nov): copias guardadas en este dispositivo ----
  // «todo» (prospectos, cotizaciones, casos…) y las lecturas de Operación se guardan aquí, ligadas a la sesión: la pantalla
  // se pinta al momento con lo guardado y se actualiza detrás. Al salir, al cambiar de cuenta o si la sesión vence, se borran.
  const LLAVE_TODO = 'tfms-copia-todo', LLAVE_OP = 'tfms-copia-op';
  const huella = () => (token ? token.slice(-12) : '');
  const leerLS = (k) => { try { const x = JSON.parse(localStorage.getItem(k) || 'null'); return x && x.h === huella() ? x : null; } catch (e) { return null; } };
  const escribirLS = (k, v) => { try { localStorage.setItem(k, JSON.stringify({ h: huella(), ...v })); } catch (e) { /* sin espacio: solo en memoria */ } };
  let opCopia = null; // { llave: { en, data } }
  function olvidarTodo() { cache = null; cargadoEn = 0; opCopia = {}; enVuelo.clear(); try { localStorage.removeItem(LLAVE_TODO); localStorage.removeItem(LLAVE_OP); } catch (e) { /* nada */ } }
  { const x = leerLS(LLAVE_TODO); if (x) { cache = x.c; cargadoEn = x.en; } }
  const copiasOp = () => opCopia || (opCopia = (leerLS(LLAVE_OP) || {}).m || {});
  let guardarOpPendiente = 0;
  const guardarCopiasOp = () => { clearTimeout(guardarOpPendiente); guardarOpPendiente = setTimeout(() => escribirLS(LLAVE_OP, { m: copiasOp() }), 300); };
  let generacionOp = 0;
  const enVuelo = new Map(); // la misma lectura pedida dos veces a la vez viaja una sola vez
  // Funciones de Operación que solo leen (se pueden guardar, repetir y precargar). opPaginaVieja y opResumenAnio solo leen sin su último dato.
  const LECTURAS_OP = ['opLogin', 'opEnlaces', 'opTramites', 'opSeguimiento', 'opPorRevisar', 'opCarpetasPendientes', 'opAusencias', 'opCorte', 'opCorteOtros', 'opResumen', 'opCobros',
    'opTarifas', 'opActividad', 'opMensajes', 'opPlantillas', 'opPlantillasNota', 'opClientes', 'opBorrados'];
  // Ni se guardan ni borran lo guardado: la ficha de una persona (cada apertura queda en la bitácora) y sus partes (incluido editar un archivo).
  const NEUTRAS_OP = ['opFicha', 'opPerfil', 'opArchivos', 'opArchivosVisor', 'opArchivosCopias', 'opNegocio', 'opArchivoBaja', 'opArchivoCambia', 'opHistorial', 'opVersion', 'opMiniatura', 'opArchivosPapelera', 'opArchivoHistorial', 'opPagoComprobante'];
  const PANEL_LECTURAS = ['panelCasos', 'panelHistorial'];
  const esLecturaOp = (fn, args) => LECTURAS_OP.includes(fn) || (fn === 'opPaginaVieja' && typeof args[0] !== 'boolean') || (fn === 'opPanel' && PANEL_LECTURAS.includes(args[0]));
  const llaveOp = (fn, args) => fn + JSON.stringify(args);
  // Lecturas que solo cambian con ciertas funciones; todas las demás (casi todo lee la pestaña Trámites o Enlaces) se olvidan tras cualquier cambio.
  const SOLO_CAMBIAN_CON = { opLogin: ['opCobertura'], opTarifas: ['opTarifaAgrega'], opMensajes: ['opMensajeGuarda'], opPlantillas: ['opPlantillaGuarda', 'opPlantillaBorra', 'opPlantillaNombre'], opPlantillasNota: ['opPlantillaGuarda', 'opPlantillaBorra', 'opPlantillaNombre'],
    opAusencias: ['opCobertura', 'opCorreoAtrasados'], opPaginaVieja: ['opPaginaVieja'] };
  function olvidarAfectadas(fn) {
    const m = copiasOp();
    Object.keys(m).forEach((k) => { const lect = k.slice(0, k.indexOf('[')); const solo = SOLO_CAMBIAN_CON[lect]; if (!solo || solo.includes(fn)) delete m[k]; });
    guardarCopiasOp();
  }

  async function operacionCon(silencioso, fn, args) {
      if (!token) throw new ErrorServidor('Inicia sesión.', 'sesion');
      const lectura = esLecturaOp(fn, args);
      if (!lectura && NEUTRAS_OP.includes(fn)) return (await api('op', { op: fn, args }, { reintentar: true, silencioso })).data; // solo leen: si Google contesta mal se repite una vez
      if (!lectura) {
        generacionOp++; enVuelo.clear();
        try { return (await api('op', { op: fn, args }, { silencioso })).data; }
        finally { generacionOp++; olvidarAfectadas(fn); window.dispatchEvent(new Event('tfms-op-cambio')); }
      }
      const llave = llaveOp(fn, args);
      if (enVuelo.has(llave)) return enVuelo.get(llave);
      const gen = generacionOp;
      const p = api('op', { op: fn, args }, { reintentar: true, silencioso }).then((j) => { if (gen === generacionOp) { copiasOp()[llave] = { en: Date.now(), data: j.data }; guardarCopiasOp(); } return j.data; })
        .finally(() => enVuelo.delete(llave));
      enVuelo.set(llave, p);
      return p;
  }
  /** «Nuevo caso» y «Crear link»: el servidor cambia casos, Links y Trámites y devuelve todo al día. */
  async function accionCaso(accion, datos) {
    await asegurar();
    generacionOp++; enVuelo.clear();
    try {
      const j = await api(accion, datos);
      if (cache) ['personas', 'casos', 'contactos'].forEach((k) => { if (j[k]) cache[k] = j[k]; });
      return j;
    } finally { generacionOp++; olvidarAfectadas(accion); }
  }

  const VIGENCIA_TODO = 60000; // pasado esto se muestra lo guardado y se pide lo nuevo detrás
  let refrescando = null;
  function pedirTodo(silencioso) {
    if (refrescando) return refrescando;
    refrescando = api('todo', {}, { reintentar: true, silencioso }).then((j) => {
      const antes = cache ? JSON.stringify(cache) : '';
      cache = { personas: j.personas, cotizaciones: j.cotizaciones, tramites: j.tramites, extras: j.extras, flujos: j.flujos || [], casos: j.casos || [], contactos: j.contactos || [], ajustes: j.ajustes, usuario: j.usuario, historial: j.historial || [] };
      cargadoEn = Date.now();
      escribirLS(LLAVE_TODO, { en: cargadoEn, c: cache });
      if (antes && antes !== JSON.stringify(cache)) window.dispatchEvent(new Event('tfms-datos')); // la pantalla puede repintarse
      return cache;
    }).finally(() => { refrescando = null; });
    return refrescando;
  }
  async function asegurar(forzar = false) {
    if (!token) throw new ErrorServidor('Inicia sesión.', 'sesion');
    if (!cache || forzar) return pedirTodo(false);
    if (Date.now() - cargadoEn > VIGENCIA_TODO) pedirTodo(true).catch(() => { /* se reintenta en la próxima pantalla */ });
    return cache;
  }
  const reemplazar = (col, obj) => { const i = cache[col].findIndex((x) => x.id === obj.id); if (i >= 0) cache[col][i] = obj; else cache[col].push(obj); };

  return {
    modo: 'google',
    get conectado() { return !!token; },
    async estadoServidor() { return api('estado'); },
    async instalar(d) { const j = await api('instalar', d); guardarToken(j.token); cache = null; return j.usuario; },
    async entrar(correo, clave) { const j = await api('entrar', { correo, clave }); guardarToken(j.token); cache = null; return j.usuario; },
    async activar(correo, codigo, clave) { const j = await api('activar', { correo, codigo, clave }); guardarToken(j.token); cache = null; return j.usuario; },
    async cerrarSesiones() { await api('cerrarSesiones'); token = ''; localStorage.removeItem('tfms-token'); olvidarTodo(); },
    async salir() { try { await api('salir'); } catch (e) { /* igual se cierra aquí */ } token = ''; localStorage.removeItem('tfms-token'); olvidarTodo(); },
    async sesion() { const c = await asegurar(); return { usuario: c.usuario }; },
    // Si ya había una carga en camino (empezó antes del cambio), se espera y se vuelve a pedir: así no se queda con datos viejos.
    async refrescar() { if (refrescando) { try { await refrescando; } catch (e) { /* se pide de nuevo */ } } await pedirTodo(false); },
    async listar(col) { return copiaProfunda(delModo(col, (await asegurar())[col] || [])); },
    /** Lo que ya está en memoria, sin pedir nada al servidor (para revisiones frecuentes que no deben gastar datos). */
    copia(col) { return cache ? copiaProfunda(delModo(col, cache[col] || [])) : []; },
    get modoPruebas() { return modoPruebas(); },
    cambiaModoPruebas(si) { if (si) localStorage.setItem('tfms-modo-pruebas', '1'); else localStorage.removeItem('tfms-modo-pruebas'); olvidarTodo(); },
    miRol() { return cache && cache.usuario ? cache.usuario.rol : ''; },
    /** Solo los casos con recordatorios (consulta ligera del servidor); lanza error si el servidor aún no la tiene. */
    async recordatoriosLigero() {
      const l = (await api('recordatorios', {}, { silencioso: true })).casos || [], c = await asegurar(), de = new Set(delModo('casos', c.casos || []).map((k) => k.id));
      return l.filter((k) => de.has(k.id));
    },
    async obtener(col, id) { const x = delModo(col, (await asegurar())[col] || []).find((o) => o.id === id); return x ? copiaProfunda(x) : null; },
    async guardar(col, obj, descripcion) {
      await asegurar();
      if (modoPruebas() && !obj.id && COLS_PRUEBA.includes(col)) obj = { ...obj, prueba: true };
      try {
        const j = await api('guardar', { col, obj, descripcion });
        reemplazar(col, j.obj);
        if (col === 'casos') { generacionOp++; enVuelo.clear(); olvidarAfectadas('guardarCaso'); }
        (j.casos || []).forEach((k) => reemplazar('casos', k));
        (j.personas || []).forEach((k) => reemplazar('personas', k)); // su etapa la mueven sus casos
        cache.historial.unshift({ fecha: new Date().toISOString(), quien: cache.usuario.nombre, que: descripcion || `Guardó ${col} ${j.obj.id}` });
        return copiaProfunda(j.obj);
      } catch (e) { if (e.codigo === 'conflicto') await asegurar(true); throw e; }
    },
    async borrar(col, id) {
      const j = await api('borrar', { col, id });
      cache[col] = cache[col].filter((x) => x.id !== id);
      (j.casos || []).forEach((k) => reemplazar('casos', k));
    },
    async casoNuevo(datos) { if (modoPruebas()) throw new ErrorServidor('En modo pruebas los casos ya están creados.'); return accionCaso('casoNuevo', datos); },
    async casoLink(id) { return accionCaso('casoLink', { id }); },
    /** Sin confirmar solo dice qué se borraría; con confirmar borra el caso y todo lo que nació con él. */
    async casoElimina(id, confirmar) { return accionCaso('casoElimina', { id, confirmar: !!confirmar }); },
    /** Formulario original subido a mano: formLee solo propone (no cambia nada); formGuarda escribe lo revisado. */
    async formLee(id, campos) { await asegurar(); return api('formLee', { id, campos }); },
    async formGuarda(d) { return accionCaso('formGuarda', d); },
    /** Pone o quita el contacto de un solicitante: { solicitante, contacto, whatsapp, parentesco } (sin «contacto» lo quita). */
    async contactoGuardar(d) { return accionCaso('contactoGuardar', d); },
    async ajustes() { const c = await asegurar(); return { ...c.ajustes, rol: c.usuario.rol, usuario: c.usuario }; },
    async guardarAjustes(a) { const j = await api('guardarAjustes', { ajustes: a }); cache.ajustes = j.ajustes; },
    /** Plantillas de la nota de cotización (solo Roxana e Iván). Con texto vacío la quita; devuelve la lista nueva. */
    async notaPlantilla(nombre, texto, anterior) {
      const lista = (await this.operacion('opNotaPlantilla', nombre, texto, anterior || '')).plantillas;
      if (cache) cache.ajustes.notaPlantillas = lista;
      return lista;
    },
    /** Funciones del link de pago: además de la respuesta, deja al día lo guardado (cotización, casos, persona, cuentas y mensajes). */
    async pago(fn, ...args) {
      const r = await operacionCon(false, fn, args);
      if (cache) {
        if (r.cotizacion) reemplazar('cotizaciones', r.cotizacion);
        (r.casos || []).forEach((k) => reemplazar('casos', k)); (r.personas || []).forEach((k) => reemplazar('personas', k));
        if (r.cuentas) cache.ajustes.cuentasPago = r.cuentas; if (r.mensajes) cache.ajustes.pagoMensajes = r.mensajes;
      }
      return r;
    },
    async historial(completo) { if (completo) return (await api('historial', { limite: 100 }, { reintentar: true, silencioso: true })).historial; return copiaProfunda((await asegurar()).historial); },
    async exportar() { const c = await asegurar(true); const { usuario, historial, ...datos } = c; return JSON.stringify(datos, null, 2); },
    async usuarios() { return (await api('usuarios', {}, { reintentar: true })).usuarios; },
    async guardarUsuario(u) { return api('guardarUsuario', { usuario: u }); },
    async nuevoCodigo(id) { return api('nuevoCodigo', { id }); },
    async cambiarClave(actual, nueva) { return api('cambiarClave', { actual, nueva }); },
    /** Llama una función de Operación (las mismas de su página): la app y Operación son el mismo servidor (App.gs). */
    // Ya no espera a «todo»: solo hace falta la sesión. Las lecturas se guardan (ver operacionGuardada) y se reintentan una vez;
    // cualquier otra función cambia algo en Operación, así que después se olvidan las lecturas guardadas.
    async operacion(fn, ...args) { return operacionCon(false, fn, args); },
    /** Igual que operacion, pero sin la línea verde: para renovar detrás lo que ya se ve en pantalla. */
    async operacionDetras(fn, ...args) { return operacionCon(true, fn, args); },
    /** Lo último que se leyó de esa función con esos datos (o undefined), y hace cuánto (ms). */
    /** Sube con cada cambio hecho en Operación: una lectura que empezó antes ya no debe pintarse encima. */
    get generacionOp() { return generacionOp; },
    operacionGuardada(fn, ...args) { const x = copiasOp()[llaveOp(fn, args)]; return x ? { data: x.data, edad: Date.now() - x.en } : undefined; },
    /** Precarga en segundo plano varias lecturas: una sola llamada («lote»); si el servidor aún no la tiene, una por una. */
    async precargar(lista) {
      if (!token) return;
      const faltan = lista.filter(([fn, ...args]) => { const x = copiasOp()[llaveOp(fn, args)]; return !x || Date.now() - x.en > 30000; });
      if (!faltan.length) return;
      try {
        const gen = generacionOp;
        const j = await api('lote', { ops: faltan.map(([op, ...args]) => ({ op, args })) }, { reintentar: true, silencioso: true });
        if (gen !== generacionOp) return;
        (j.res || []).forEach((r, i) => { if (r && r.ok) copiasOp()[llaveOp(faltan[i][0], faltan[i].slice(1))] = { en: Date.now(), data: r.data }; });
        guardarCopiasOp();
      } catch (e) {
        if (e.codigo === 'sesion') return;
        // servidor sin «lote» (versión anterior): de una en una, a la vez
        const gen = generacionOp, cola = faltan.slice();
        const uno = async () => { for (let x; (x = cola.shift());) { const [op, ...args] = x; try { const j = await api('op', { op, args }, { silencioso: true }); if (gen === generacionOp) copiasOp()[llaveOp(op, args)] = { en: Date.now(), data: j.data }; } catch (e2) { /* nada */ } } };
        await Promise.all([uno(), uno(), uno()]); // de 3 en 3 para no cargar al servidor
        guardarCopiasOp();
      }
    },
  };
})();

const Datos = Conexion.modo === 'google' ? DatosGoogle : DatosLocal;
