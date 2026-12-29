// Modo pruebas (29-dic, pedido por Iván): un grupo ficticio dentro de la app real que no cuenta en cortes, resumen ni reportes.
// Encendido, este dispositivo ve SOLO lo de pruebas; apagado, solo lo real. El filtro está en datos.js y en la función «app».
MENU.push(['pruebas', 'Pruebas', 'ajustes']);

/** Tarjeta que aparece arriba de un caso de pruebas. */
function herramientasPrueba(c) {
  return `<section class="tarjeta" style="border:2px dashed #d39a1c;margin-bottom:12px;padding:12px 16px">
    <b>Herramientas de prueba</b>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;align-items:center">
      <select id="prueba-paso">${(c.pasos || []).map((p, i) => `<option value="${i}" ${i === c.paso ? 'selected' : ''}>${i + 1}. ${h(p.que)}</option>`).join('')}</select>
      <button type="button" class="boton" id="prueba-ir">Ir a este paso</button>
      <button type="button" class="boton" data-prueba-cita="1">Citas para mañana</button>
      <button type="button" class="boton" data-prueba-cita="3">Citas en 3 días</button>
    </div></section>`;
}

async function vistaPruebas(_, ajustes) {
  titulo(['Pruebas']);
  const activo = Datos.modo === 'google' && Datos.modoPruebas;
  const casos = activo ? (await Datos.listar('casos')) : [];
  const correo = activo ? (((await Datos.listar('personas'))[0] || {}).correo || '') : '';
  const grupos = {};
  casos.forEach((c) => (grupos[c.cliente] = grupos[c.cliente] || []).push(c));
  main().innerHTML = `
    <div class="pagina-cab"><div><h1>Pruebas</h1><p>Un grupo ficticio para probar la app sin afectar a los clientes ni a las cuentas.</p></div>
      <div class="acciones"><button type="button" class="boton" id="prueba-modo">${activo ? 'Salir del modo pruebas' : 'Entrar al modo pruebas'}</button></div></div>
    ${activo ? `
    <section class="tarjeta" style="padding:14px 16px;margin-bottom:12px">
      <label>Correo que recibe las pruebas <input type="email" id="prueba-correo" value="${h(correo)}" placeholder="tu@correo.com"></label>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">
        <button type="button" class="boton" id="prueba-guardar-correo">Guardar correo</button>
        <a class="boton" href="https://tramitefacilmexico.net/formulario/encuesta/?preview" target="_blank" rel="noopener">Ver la encuesta</a>
        <button type="button" class="boton" id="prueba-reiniciar">Dejar como nuevo</button>
      </div>
    </section>
    ${Object.entries(grupos).map(([nombre, l]) => `<section class="tarjeta"><div class="tarjeta-cab"><h2>${h(nombre)}</h2><span class="sub">${l.length} trámite${l.length > 1 ? 's' : ''}</span></div>
      <ul class="filas">${l.map((c) => { const link = urlSegura((c.datos || {}).formLink); return `<li class="fila"><div class="fila-texto"><a href="#caso/${h(c.id)}"><b>${h(c.tramite)}</b></a><small>Paso ${c.paso + 1} de ${c.pasos.length}</small></div>
        ${link ? `<a class="boton" href="${h(link)}" target="_blank" rel="noopener">Formulario</a>` : ''}</li>`; }).join('')}</ul></section>`).join('')}` : ''}`;

  const pide = async (accion, mensaje) => {
    try { await Datos.operacion('opPruebas', accion, $('#prueba-correo')?.value || ''); await Datos.refrescar(); toast(mensaje); render(); }
    catch (e) { toast(e.message, 'error'); }
  };
  $('#prueba-modo').addEventListener('click', async (e) => {
    if (Datos.modo !== 'google') return toast('Solo funciona conectado al servidor.', 'error');
    e.target.disabled = true;
    Datos.cambiaModoPruebas(!activo);
    if (!activo) {
      try { await Datos.operacion('opPruebas', 'asegurar', ''); await Datos.refrescar(); }
      catch (err) { Datos.cambiaModoPruebas(false); toast(err.message, 'error'); }
    }
    marcaPruebas(); render();
  });
  $('#prueba-guardar-correo')?.addEventListener('click', () => pide('correo', 'Correo guardado'));
  $('#prueba-reiniciar')?.addEventListener('click', async () => {
    if (!(await confirmar({ titulo: '¿Dejar el perfil como nuevo?', texto: 'Se borran únicamente los datos, casos y archivos de prueba y se crean otra vez.', boton: 'Dejar como nuevo', peligro: true }))) return;
    pide('reiniciar', 'El perfil de pruebas quedó como nuevo');
  });
}
rutas.pruebas = vistaPruebas;

/** Franja fija mientras el modo está encendido, para no confundirlo con lo real. */
function marcaPruebas() {
  let f = document.getElementById('franja-pruebas');
  const activo = typeof Datos !== 'undefined' && Datos.modo === 'google' && Datos.modoPruebas;
  if (!activo) { f?.remove(); return; }
  if (f) return;
  f = document.createElement('a');
  f.id = 'franja-pruebas'; f.href = '#pruebas';
  f.textContent = 'MODO PRUEBAS';
  f.style.cssText = 'position:fixed;top:0;left:50%;transform:translateX(-50%);z-index:9999;background:#d39a1c;color:#fff;font-weight:700;font-size:12px;padding:3px 14px;border-radius:0 0 8px 8px;text-decoration:none';
  document.body.appendChild(f);
}
marcaPruebas();
