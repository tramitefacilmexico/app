// Capa de datos única. Las pantallas solo hablan con «Datos».
// Dos modos con la misma interfaz:
//  - local:  prototipo en este navegador (localStorage), datos ficticios, rol simulado.
//  - google: el Apps Script de Operación (App.gs, pestañas «App · …» en su hoja): cuentas, permisos y respaldos reales.
// La dirección del servidor se guarda en este navegador (Ajustes → Conexión) o en config.js.

const Conexion = {
  get modo() { return localStorage.getItem('tfm-modo') || (window.TFM_CONFIG && TFM_CONFIG.modo) || 'local'; },
  get url() {
    const guardada = localStorage.getItem('tfm-url');
    const c = window.TFM_CONFIG || {};
    // Etapa A: la dirección vieja (proyecto aparte de la app) se cambia sola por la de Operación cuando esta ya atiende a la app.
    if (guardada && guardada !== c.urlVieja) return guardada;
    if (!c.urlVieja || localStorage.getItem('tfm-mudada') === '1') return c.url || '';
    return c.urlVieja;
  },
  /** Si Operación ya atiende a la app, se usa desde ahora (la primera llamada copia sola los datos de la hoja vieja). */
  async revisarMudanza() {
    const c = window.TFM_CONFIG || {};
    if (this.modo !== 'google' || !c.urlVieja || this.url !== c.urlVieja) return false;
    try {
      const r = await fetch(c.url, { method: 'POST', body: JSON.stringify({ accion: 'estado' }) }).then((x) => x.json());
      if (r && r.ok && r.app) { localStorage.setItem('tfm-mudada', '1'); localStorage.removeItem('tfm-url'); return true; }
    } catch (e) { /* sigue con la dirección vieja */ }
    return false;
  },
  get directo() { const c = window.TFM_CONFIG || {}; return !c.urlVieja || this.url !== c.urlVieja; }, // sin puente: el servidor ES Operación
  fijar(modo, url) { localStorage.setItem('tfm-modo', modo); if (url !== undefined) localStorage.setItem('tfm-url', url); },
};

const copiaProfunda = (x) => JSON.parse(JSON.stringify(x));

// ---------------- Modo local ----------------
const DatosLocal = (() => {
  const CLAVE = 'tfm-prototipo-v1';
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
    async operacion() { throw new Error('Links y Trámites de Operación solo funcionan conectado a Google (Ajustes → Conexión).'); },
    async sesion() { return { usuario: { nombre: db.ajustes.rol, rol: db.ajustes.rol, simulado: true } }; },
    async listar(col) { return copiaProfunda(db[col] || []); },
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
  let token = localStorage.getItem('tfm-token') || '';
  const mudanza = Conexion.revisarMudanza(); // una vez al abrir; las llamadas esperan a saber qué dirección usar
  let cache = null; // { personas, cotizaciones, tramites, extras, ajustes, usuario }
  let cargadoEn = 0;
  let pendientes = 0;
  let permisoOp = null; // { url, firma, vence }: permiso de unos minutos para llamar a Operación
  const indicador = (d) => { pendientes += d; document.body.classList.toggle('cargando', pendientes > 0); };

  async function api(accion, datos = {}) {
    await mudanza;
    if (!Conexion.url) throw new ErrorServidor('Falta la dirección del servidor (Ajustes → Conexión).', 'config');
    indicador(1);
    try {
      let r;
      try {
        // Sin encabezados: el navegador lo manda como texto simple y no hace la consulta previa (CORS).
        r = await fetch(Conexion.url, { method: 'POST', body: JSON.stringify({ accion, token, ...datos }) });
      } catch (e) { throw new ErrorServidor('Sin conexión con el servidor. Revisa tu internet.', 'red'); }
      let j;
      try { j = await r.json(); } catch (e) { throw new ErrorServidor('El servidor respondió algo inesperado. ¿La dirección es la de la implementación web?', 'red'); }
      if (!j.ok) {
        if (j.codigo === 'sesion') { token = ''; localStorage.removeItem('tfm-token'); cache = null; window.dispatchEvent(new Event('tfm-sesion')); }
        throw new ErrorServidor(j.error || 'Error desconocido', j.codigo);
      }
      return j;
    } finally { indicador(-1); }
  }
  function guardarToken(t) { token = t; localStorage.setItem('tfm-token', t); }
  async function asegurar(forzar = false) {
    if (!token) throw new ErrorServidor('Inicia sesión.', 'sesion');
    if (!cache || forzar || Date.now() - cargadoEn > 120000) {
      const j = await api('todo');
      cache = { personas: j.personas, cotizaciones: j.cotizaciones, tramites: j.tramites, extras: j.extras, flujos: j.flujos || [], casos: j.casos || [], ajustes: j.ajustes, usuario: j.usuario, historial: j.historial || [] };
      if (j.operacion) permisoOp = j.operacion;
      cargadoEn = Date.now();
    }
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
    async salir() { try { await api('salir'); } catch (e) { /* igual se cierra aquí */ } token = ''; localStorage.removeItem('tfm-token'); cache = null; },
    async sesion() { const c = await asegurar(); return { usuario: c.usuario }; },
    async refrescar() { await asegurar(true); },
    async listar(col) { return copiaProfunda((await asegurar())[col] || []); },
    async obtener(col, id) { const x = ((await asegurar())[col] || []).find((o) => o.id === id); return x ? copiaProfunda(x) : null; },
    async guardar(col, obj, descripcion) {
      await asegurar();
      try {
        const j = await api('guardar', { col, obj, descripcion });
        reemplazar(col, j.obj);
        (j.casos || []).forEach((k) => reemplazar('casos', k));
        cache.historial.unshift({ fecha: new Date().toISOString(), quien: cache.usuario.nombre, que: descripcion || `Guardó ${col} ${j.obj.id}` });
        return copiaProfunda(j.obj);
      } catch (e) { if (e.codigo === 'conflicto') await asegurar(true); throw e; }
    },
    async borrar(col, id) { await api('borrar', { col, id }); cache[col] = cache[col].filter((x) => x.id !== id); },
    async ajustes() { const c = await asegurar(); return { ...c.ajustes, rol: c.usuario.rol, usuario: c.usuario }; },
    async guardarAjustes(a) { const j = await api('guardarAjustes', { ajustes: a }); cache.ajustes = j.ajustes; },
    async historial(completo) { if (completo) return (await api('historial', { limite: 100 })).historial; return copiaProfunda((await asegurar()).historial); },
    async exportar() { const c = await asegurar(true); const { usuario, historial, ...datos } = c; return JSON.stringify(datos, null, 2); },
    async usuarios() { return (await api('usuarios')).usuarios; },
    async guardarUsuario(u) { return api('guardarUsuario', { usuario: u }); },
    async nuevoCodigo(id) { return api('nuevoCodigo', { id }); },
    async cambiarClave(actual, nueva) { return api('cambiarClave', { actual, nueva }); },
    async respaldar() { const j = await api('respaldar'); await asegurar(true); return j; },
    /** Llama una función de Operación (las mismas de su página) con el permiso firmado de esta sesión. */
    async operacion(fn, ...args) {
      await asegurar();
      if (Conexion.directo) return (await api('op', { op: fn, args })).data; // etapa A: Operación y la app son el mismo servidor
      if (!permisoOp || permisoOp.vence - Date.now() < 90000) permisoOp = (await api('firmaOperacion')).operacion;
      indicador(1);
      try {
        let j;
        try { j = await (await fetch(permisoOp.url, { method: 'POST', body: JSON.stringify({ fn: 'app', op: fn, args: [permisoOp.firma, ...args] }) })).json(); }
        catch (e) { throw new ErrorServidor('Sin conexión con Operación. Revisa tu internet.', 'red'); }
        if (!j.ok) { if (/venció/.test(j.error || '')) permisoOp = null; throw new ErrorServidor(j.error || 'Error de Operación'); }
        return j.data;
      } finally { indicador(-1); }
    },
    async importarOperacion(aplicar) {
      const j = await api('importarOperacion', { aplicar: !!aplicar });
      if (aplicar && cache) ['personas', 'cotizaciones', 'tramites', 'extras', 'flujos', 'casos'].forEach((k) => { if (j[k]) cache[k] = j[k]; });
      return j;
    },
    async cargarEjemplos() {
      const s = semillaTFM();
      const j = await api('cargarEjemplos', { datos: { personas: s.personas, cotizaciones: s.cotizaciones } });
      cache = { ...cache, personas: j.personas, cotizaciones: j.cotizaciones, ajustes: j.ajustes };
    },
  };
})();

const Datos = Conexion.modo === 'google' ? DatosGoogle : DatosLocal;
