// Link de pago: elegir cómo paga el cliente, mensajes de WhatsApp, cuentas para cobrar y confirmar o rechazar el pago.
// El servidor es la función `app` (opPago…); lo que ve el cliente es otra página (tramitefacilmexico.net/pago/, función `pago`).
const redondoPago = (n) => Math.round((+n || 0) * 100) / 100;
const conLinkDePago = () => Datos.modo === 'google';
/** El link todavía se puede usar (el cliente no ha pagado o su pago está en revisión). */
const pagoVivo = (c) => !!(c.pago && ['Activo', 'No llegó', 'En revisión'].includes(c.pago.estado));
/** Lo que falta por cobrar. Una cotización pagada sin cobros guardados es de antes de los links: está completa. */
function porCobrar(c) {
  const cobros = c.cobros || [];
  if (c.estado === 'Pagada' && !cobros.length) return 0;
  return Math.max(0, redondoPago(totales(c).total - cobros.reduce((s, x) => s + (+x.base || 0), 0)));
}
/** Lo cobrado en un mes (aaaa-mm). */
const cobradoEn = (c, mes) => ((c.cobros || []).length ? c.cobros.filter((x) => String(x.fecha).slice(0, 7) === mes).reduce((s, x) => s + (+x.base || 0), 0)
  : c.estado === 'Pagada' && String(c.pagadaEl || c.fecha).slice(0, 7) === mes ? totales(c).total : 0);

const CUENTAS_BASE = [['fiscal', 'Cuenta fiscal', 'BBVA'], ['transferencia', 'Cuenta transferencia', 'Nu México'], ['efectivo', 'Cuenta efectivo', 'Spin by OXXO']].map(([id, nombre, banco]) => ({ id, nombre, banco, beneficiario: '', datos: [] }));
const cuentasDe = (ajustes) => (Array.isArray(ajustes.cuentasPago) ? ajustes.cuentasPago : copiaProfunda(CUENTAS_BASE));

// ---------- Mensajes ----------
const VARS_PAGO = ['nombre', 'folio', 'tramites', 'total', 'vigencia', 'monto', 'saldo', 'link'];
const MENSAJES_PAGO = {
  cuenta: ['Cotización con link, paga por transferencia', 'Hola {nombre}, te compartimos tu cotización de Trámite Fácil México.\nFolio: {folio}\n\n{tramites}\n\n{total}\n\n{vigencia}\n\nAquí ves los datos para transferir y subes tu comprobante:\n{link}'],
  tarjeta: ['Cotización con link, paga con tarjeta', 'Hola {nombre}, te compartimos tu cotización de Trámite Fácil México.\nFolio: {folio}\n\n{tramites}\n\n{total}\n\n{vigencia}\n\nAquí puedes pagar con tarjeta:\n{link}'],
  saldo: ['Cobrar lo que falta', 'Hola {nombre}, te compartimos el link para pagar tu saldo pendiente de Trámite Fácil México.\nFolio: {folio}\n\nPago: {monto}\n\nPuedes hacerlo aquí:\n{link}'],
  ok: ['El pago llegó', 'Hola, {nombre}. Recibimos tu pago de {monto}. ¡Gracias! Ya podemos empezar tu trámite.\n\nTe enviaremos por aquí el formulario que sigue.'],
  anticipo: ['El anticipo llegó', 'Hola, {nombre}. Recibimos tu pago de {monto}. ¡Gracias! Ya podemos empezar tu trámite.\n\nTu saldo pendiente es de {saldo}. Te enviaremos un nuevo link para realizar ese pago.\n\nTe enviaremos por aquí el formulario que sigue.'],
  completo: ['Llegó el pago de lo que faltaba', 'Hola, {nombre}. Recibimos tu pago de {monto}. ¡Gracias! Con esto tu trámite queda pagado por completo.'],
  noCuenta: ['La transferencia no llegó', 'Hola, {nombre}. Aún no vemos reflejada tu transferencia de {monto}. Por favor revisa que se haya completado y que la CLABE y el monto sean correctos.\n\nPuedes enviarnos de nuevo tu comprobante aquí:\n{link}'],
  noTarjeta: ['El pago con tarjeta no llegó', 'Hola, {nombre}. Aún no vemos reflejado tu pago con tarjeta de {monto}. Por favor revisa que se haya completado y que tu banco no lo haya rechazado.\n\nPuedes intentarlo de nuevo aquí:\n{link}'],
};
const textoPago = (ajustes, clave) => String((ajustes.pagoMensajes || {})[clave] || MENSAJES_PAGO[clave][1]);
/** Qué mensaje toca según cómo va el pago; '' si no hay nada que mandarle al cliente. */
function claveMensajePago(c) {
  const p = c.pago; if (!p) return '';
  if (p.estado === 'Activo') return (c.cobros || []).length ? 'saldo' : p.forma === 'tarjeta' ? 'tarjeta' : 'cuenta';
  if (p.estado === 'No llegó') return p.forma === 'tarjeta' ? 'noTarjeta' : 'noCuenta';
  if (p.estado === 'Recibido') return porCobrar(c) > 0 ? 'anticipo' : (c.cobros || []).length > 1 ? 'completo' : 'ok';
  return '';
}
function mensajePago(c, persona, ajustes) {
  const p = c.pago, t = totales(c), ct = persona && contactoDe(persona.nombre), corto = (x) => String(x || '').trim().split(' ')[0];
  const total = lineasTotal(c, t);
  if (p.tipo === 'anticipo') total.push('', `Anticipo${p.forma === 'tarjeta' ? ' por transferencia' : ' para empezar'}: ${dinero(p.base)}`);
  if (p.forma === 'tarjeta') {
    if (p.total > p.base) { if (p.tipo !== 'anticipo') total.push('', `Precio por transferencia: ${dinero(p.base)}`); total.push(`${p.tipo === 'anticipo' ? 'Anticipo' : 'Precio'} con tarjeta (incluye la comisión por pagar con tarjeta): ${dinero(p.total)}`); }
    else if (p.tipo === 'anticipo') total[total.length - 1] = `Anticipo con tarjeta: ${dinero(p.base)}`;
  }
  if (p.tipo === 'anticipo') total.push(`Saldo pendiente: ${dinero(p.pendiente)}`);
  const v = { nombre: ct ? corto(ct.contacto) : persona?.esEmpresa ? persona.nombre : corto(persona?.nombre), folio: c.folio + (ct ? ` (${persona.nombre})` : ''), tramites: lineasTramites(c, t).join('\n'), total: total.join('\n'),
    vigencia: `Vigencia: hasta el ${fechaLarga(sumarDias(c.fecha, c.vigenciaDias))}.`, monto: comoPesos(p.total), saldo: comoPesos(porCobrar(c)), link: p.url };
  return textoPago(ajustes, claveMensajePago(c)).replace(/\{([a-z]+)\}/g, (x, k) => (k in v ? v[k] : x));
}

// ---------- ¿Cómo va a pagar? ----------
const esLinkMp = (t) => /^https:\/\/(mpago\.la|([a-z0-9-]+\.)*mercadopago\.com(\.mx)?)\/[^\s"'<>]+$/i.test(String(t || '').trim());
const comoPesos = (n) => dinero(n).replace(' MXN', '');
/** Devuelve lo elegido (para opPagoCrear) o null. */
function pedirFormaPago(c, persona, ajustes) {
  const resta = porCobrar(c), cuentas = cuentasDe(ajustes), saldo = c.estado === 'Pagada', concepto = `HONORARIOS ${persona?.nombre || ''}`.trim();
  const fin = (x) => (x.datos || []).length ? `${x.banco}, ${x.datos[0][0]} que termina en ${String(x.datos[0][1]).replace(/\s/g, '').slice(-4)}` : 'Faltan sus datos: se capturan en Ajustes';
  return abrirDialogo(`
    <form class="dialogo-forma" method="dialog" novalidate>
      <div class="dialogo-cab"><h2>¿Cómo va a pagar?</h2><p>El cliente solo verá lo que elijas aquí.</p></div>
      <div class="dialogo-cuerpo pila pago-dlg" style="gap:.7rem">
        <fieldset class="pago-op dos"><legend>¿Cuánto paga ahora?</legend>
          <label><input type="radio" name="pg-tipo" value="total" checked><span><b>${saldo ? 'Todo lo que falta' : 'Total'}</b><small>${comoPesos(resta)}</small></span></label>
          <label><input type="radio" name="pg-tipo" value="anticipo"><span><b>${saldo ? 'Otra parte' : 'Anticipo'}</b><small>Una parte</small></span></label></fieldset>
        <label class="campo" id="pg-caja-ant" hidden><span>${saldo ? 'Cantidad' : 'Anticipo'} que va a pagar</span><input id="pg-ant" type="number" inputmode="decimal" min="0" step="any"><small id="pg-resta" aria-live="polite"></small></label>
        <fieldset class="pago-op"><legend>¿Dónde paga?</legend>
          ${cuentas.map((x) => `<label class="${(x.datos || []).length ? '' : 'apagada'}"><input type="radio" name="pg-donde" value="${h(x.id)}" ${(x.datos || []).length ? '' : 'disabled'}><span><b>${h(x.nombre)}</b><small>${h(fin(x))}</small></span></label>`).join('')}
          <label><input type="radio" name="pg-donde" value="tarjeta"><span><b>Tarjeta</b><small>Con un link de Mercado Pago</small></span></label></fieldset>
        ${cuentas.some((x) => !(x.datos || []).length) ? '<a class="chico" href="#ajustes" data-cerrar>Capturar los datos de las cuentas</a>' : ''}
        <div class="pila" id="pg-tar" style="gap:.6rem" hidden>
          <label class="campo"><span>Cantidad que pusiste en Mercado Pago, ya con la comisión</span><input id="pg-total" type="number" inputmode="decimal" min="0" step="any"><small id="pg-com" aria-live="polite"></small></label>
          <div class="campo"><span>Concepto</span><div style="display:flex;gap:.5rem;align-items:center"><b style="flex:1;overflow-wrap:anywhere">${h(concepto)}</b><button type="button" class="boton chico" id="pg-copia">${ic('copiar')} Copiar</button></div></div>
          <label class="campo"><span>Pega el link que creaste en Mercado Pago</span><input id="pg-link" type="url" autocomplete="off" placeholder="https://mpago.la/…"><small id="pg-err" class="pago-mal" hidden>Ese link no es de Mercado Pago.</small></label>
        </div>
      </div>
      <div class="dialogo-pie"><button type="button" class="boton fantasma" data-cerrar>Cancelar</button><button class="boton primario" id="pg-ok" disabled>${pagoVivo(c) ? 'Guardar cambio' : 'Crear link de pago'}</button></div>
    </form>`,
  (d, cerrar) => {
    d.onclick = null; // un toque fuera no debe perder lo escrito
    const v = () => {
      const tipo = $('[name=pg-tipo]:checked', d).value, donde = $('[name=pg-donde]:checked', d)?.value || '', parte = tipo === 'anticipo';
      const base = parte ? redondoPago($('#pg-ant', d).value) : resta;
      return { tipo, donde, parte, base, baseOk: base > 0 && (!parte || base < resta), total: redondoPago($('#pg-total', d).value), link: $('#pg-link', d).value.trim() };
    };
    const pinta = () => {
      const x = v(), tar = x.donde === 'tarjeta';
      $('#pg-caja-ant', d).hidden = !x.parte; $('#pg-tar', d).hidden = !tar;
      $('#pg-resta', d).textContent = !$('#pg-ant', d).value ? '' : x.baseOk ? `Quedan pendientes ${comoPesos(redondoPago(resta - x.base))}.` : `Debe ser menor a ${comoPesos(resta)}.`;
      const que = x.parte ? 'La parte que paga' : saldo ? 'Lo que falta' : 'El trámite';
      $('#pg-com', d).textContent = !x.baseOk ? '' : !x.total ? `${que} es de ${comoPesos(x.base)}. Súmale la comisión.` : x.total > x.base ? `${comoPesos(x.base)} + comisión ${comoPesos(redondoPago(x.total - x.base))}. El cliente verá la comisión por separado.`
        : x.total === x.base ? 'No incluye comisión: es la misma cantidad que por transferencia.' : `Es menos de ${comoPesos(x.base)}. Revisa la cantidad.`;
      $('#pg-err', d).hidden = !x.link || esLinkMp(x.link);
      $('#pg-ok', d).disabled = !(x.donde && x.baseOk && (!tar || (x.total >= x.base && esLinkMp(x.link))));
    };
    $$('[name=pg-tipo]', d).forEach((r) => r.addEventListener('change', () => { $('#pg-total', d).value = ''; if (v().parte) setTimeout(() => $('#pg-ant', d).focus()); }));
    $('#pg-ant', d).addEventListener('input', () => { $('#pg-total', d).value = ''; });
    $('form', d).addEventListener('input', pinta); $('form', d).addEventListener('change', pinta);
    $('#pg-copia', d).addEventListener('click', async () => { try { await navigator.clipboard.writeText(concepto); $('#pg-copia', d).textContent = 'Copiado'; } catch (e) { toast('No se pudo copiar', 'error'); } });
    $('form', d).addEventListener('submit', (e) => {
      e.preventDefault(); pinta(); if ($('#pg-ok', d).disabled) return;
      const x = v(), tar = x.donde === 'tarjeta';
      cerrar({ tipo: x.tipo, monto: x.base, forma: tar ? 'tarjeta' : 'cuenta', cuenta: tar ? '' : x.donde, total: tar ? x.total : x.base, link: tar ? x.link : '' });
    });
    pinta();
  });
}

// ---------- Dentro de la cotización ----------
/** El link vigente, con su forma de pago. */
function htmlLinkPago(c) {
  const p = c.pago; if (!p || !['Activo', 'No llegó'].includes(p.estado)) return '';
  return `<div class="pago-link"><small class="tenue">${p.tipo === 'saldo' || (c.cobros || []).length ? 'Link para pagar lo que falta' : 'Link de pago de esta cotización'}</small>
    <div class="pago-caja"><b>${h(p.url.replace(/^https?:\/\//, ''))}</b><button type="button" class="boton chico" id="pg-copiar">${ic('copiar')} Copiar</button></div>
    <p>${p.tipo === 'anticipo' ? `<b>Anticipo de ${dinero(p.base)}.</b> Quedan pendientes ${dinero(p.pendiente)}.<br>` : ''}Paga en: <b>${h(p.banco)}</b>, ${h(p.cuenta.toLowerCase())}${p.total > p.base ? `. Con tarjeta paga <b>${dinero(p.total)}</b>, ya con ${dinero(redondoPago(p.total - p.base))} de comisión` : ''}</p>
    <button type="button" class="boton chico fantasma" id="pg-cambiar">Cambiar forma de pago</button></div>`;
}
/** Lo cobrado y lo que falta, cuando se pagó en partes. */
function htmlCobros(c) {
  const l = c.cobros || [], falta = porCobrar(c); if (!l.length || (l.length === 1 && !falta)) return '';
  return `<div class="pago-link">${l.map((x) => `<div class="linea-total"><span>${x.tipo === 'anticipo' ? 'Anticipo' : 'Pago'} del ${h(fechaLarga(x.fecha))}, ${h(String(x.cuenta || '').toLowerCase())}</span><b>${dinero(x.base)}</b></div>`).join('')}
    <div class="linea-total"><span>Saldo pendiente</span><b>${dinero(falta)}</b></div></div>`;
}
function htmlPorVerificar(c, admin) {
  const p = c.pago, r = c.pagoReporte || {};
  return `<div class="aviso-linea tono-ambar">${ic('info')}<div>${p.estado === 'En revisión' ? (p.forma === 'tarjeta' ? 'El cliente avisó que ya pagó con tarjeta' : 'El cliente subió su comprobante') : `${h(r.por || 'Alguien')} reportó el pago`}: <b>${dinero(p.total)}</b>${p.tipo === 'anticipo' ? ' de anticipo' : ''}. ${admin ? `Revisa en <b>${h(p.banco)}</b> (${h(p.cuenta.toLowerCase())}) que haya llegado antes de confirmar.` : 'Falta que Roxana o Iván lo confirmen.'}</div></div>
    ${admin ? `<button type="button" class="boton exito bloque" id="pg-si">${ic('dinero')} Confirmar pago</button><button type="button" class="boton bloque" id="pg-no">No llegó</button>` : ''}`;
}
/** Conecta los botones del link. `leer` guarda lo que esté escrito; `trasCambio(c)` repinta con la cotización nueva. */
function conectarPago({ cot, persona, ajustes, antes, antesDeConfirmar, trasCambio }) {
  const ocupado = async (b, fn) => { b.disabled = true; try { await fn(); } catch (e) { toast(e.message, 'error'); } finally { b.disabled = false; } };
  const crear = (b) => ocupado(b, async () => {
    if (antes && (await antes()) === null) return;
    const c = cot(), d = await pedirFormaPago(c, persona(), await Datos.ajustes()); if (!d) { await new Promise((ok) => setTimeout(ok)); if (antes && location.hash.startsWith('#cotizacion')) await trasCambio(c, ''); return; }
    const era = c.estado, vivo = pagoVivo(c);
    const r = await Datos.pago('opPagoCrear', { ...d, id: c.id, version: c.version });
    toast(vivo ? 'Forma de pago cambiada' : 'Link de pago creado'); await trasCambio(r.cotizacion, era === 'Borrador' ? 'Enviada' : '');
  });
  $$('#pg-crear, #pg-cambiar').forEach((b) => b.addEventListener('click', () => crear(b)));
  $('#pg-copiar')?.addEventListener('click', async () => { try { await navigator.clipboard.writeText(cot().pago.url); toast('Link copiado'); } catch (e) { toast('No se pudo copiar', 'error'); } });
  $('#pg-si')?.addEventListener('click', (e) => { const b = e.currentTarget; ocupado(b, async () => {
    const c = cot(), p = c.pago;
    if (antesDeConfirmar && !(await antesDeConfirmar())) return;
    if (!(await confirmar({ titulo: `¿Ya viste ${dinero(p.total)} en ${p.banco}?`, texto: p.tipo === 'anticipo' ? `Se registra el anticipo y quedan pendientes ${dinero(p.pendiente)}.` : 'Se registra el pago.', boton: 'Sí, confirmar pago' }))) return;
    const r = await Datos.pago('opPagoConfirmar', c.id); toast('Pago confirmado. Avísale al cliente por WhatsApp.'); await trasCambio(r.cotizacion, '');
  }); });
  $('#pg-no')?.addEventListener('click', (e) => { const b = e.currentTarget; ocupado(b, async () => {
    const r = await Datos.pago('opPagoNoLlego', cot().id); toast('Marcado como no llegó. Avísale al cliente por WhatsApp.'); await trasCambio(r.cotizacion, '');
  }); });
  const caja = $('#pg-comprobante');
  if (caja) Datos.operacion('opPagoComprobante', cot().id).then((r) => {
    if (!caja.isConnected) return;
    if (!r.url) { caja.innerHTML = '<p class="tenue chico" style="margin:0">No se encontró el archivo. Revisa la carpeta del cliente en Archivos.</p>'; return; }
    caja.innerHTML = `${/^image\/(jpeg|png|webp)$/.test(r.mime) ? `<a href="${h(r.url)}" target="_blank" rel="noopener"><img class="pago-foto" alt="Comprobante de pago" src="${h(r.url)}"></a>` : ''}<a class="boton" href="${h(r.url)}" target="_blank" rel="noopener">${ic('bajar')} Abrir comprobante</a>
      <p class="tenue chico" style="margin:0">También quedó en Archivos, en la carpeta de ${h(persona()?.nombre || 'la persona')}.</p>`;
  }).catch((e) => { caja.innerHTML = `<p class="tenue chico" style="margin:0">${h(e.message)}</p>`; });
}

// ---------- Ajustes: cuentas para cobrar ----------
const clabeCorrecta = (t) => { const d = String(t || '').replace(/\D/g, ''); if (d.length !== 18) return false; let s = 0; for (let i = 0; i < 17; i++) s += (+d[i] * [3, 7, 1][i % 3]) % 10; return (10 - (s % 10)) % 10 === +d[17]; };
function pintaCuentasPago(caja, ajustes) {
  const lista = cuentasDe(ajustes), admin = esAdmin(ajustes.rol);
  caja.innerHTML = `<div class="tarjeta-cab"><h2>Cuentas para cobrar</h2>${admin ? `<button type="button" class="boton chico fantasma" id="cta-nueva">${ic('mas')} Otra cuenta</button>` : ''}</div>
    <div class="tarjeta-cuerpo pila" style="gap:.5rem">
      <p class="tenue chico" style="margin:0">Salen en el link de pago que ve el cliente. El nombre de la cuenta solo lo ve el equipo. ${admin ? 'Cada cambio queda en el historial.' : 'Solo Roxana e Iván las cambian.'}</p>
      ${lista.map((x, i) => `<div class="pago-cuenta"><div><b>${h(x.nombre)}</b><small>${(x.datos || []).length ? `${h(x.banco)} · ${h(x.beneficiario)} · ${x.datos.map((y) => `${h(y[0])} …${h(String(y[1]).replace(/\s/g, '').slice(-4))}`).join(', ')}` : `${h(x.banco)} · faltan sus datos`}</small></div>${admin ? `<button type="button" class="boton chico" data-i="${i}">${(x.datos || []).length ? 'Editar' : 'Capturar datos'}</button>` : ''}</div>`).join('')}
    </div>`;
  const guarda = async (l) => { const r = await Datos.pago('opCuentasPago', l); ajustes.cuentasPago = r.cuentas; pintaCuentasPago(caja, ajustes); };
  const edita = (i) => {
    const x = lista[i] || { id: '', nombre: '', banco: '', beneficiario: '', datos: [] }, de = (re) => ((x.datos || []).find((y) => re.test(y[0])) || [])[1] || '';
    return abrirDialogo(`<form class="dialogo-forma" method="dialog" novalidate>
      <div class="dialogo-cab"><h2>${lista[i] ? h(x.nombre) : 'Cuenta nueva'}</h2><p>El cliente verá el banco, el beneficiario y los números que llenes.</p></div>
      <div class="dialogo-cuerpo rejilla">
        <label class="campo"><span>Nombre para el equipo</span><input id="ct-n" maxlength="60" autocomplete="off" value="${h(x.nombre)}"></label>
        <label class="campo"><span>Banco</span><input id="ct-b" maxlength="60" autocomplete="off" value="${h(x.banco)}"></label>
        <label class="campo ancho"><span>Beneficiario</span><input id="ct-p" maxlength="100" autocomplete="off" value="${h(x.beneficiario)}"></label>
        <label class="campo ancho"><span>CLABE (18 dígitos)</span><input id="ct-c" inputmode="numeric" maxlength="24" autocomplete="off" value="${h(de(/^clabe/i))}"></label>
        <label class="campo"><span>Número de cuenta (opcional)</span><input id="ct-u" inputmode="numeric" maxlength="24" autocomplete="off" value="${h(de(/^cuenta/i))}"></label>
        <label class="campo"><span>Tarjeta para depósito (opcional)</span><input id="ct-t" inputmode="numeric" maxlength="24" autocomplete="off" value="${h(de(/^tarjeta/i))}"></label>
        <p class="ancho pago-mal" id="ct-err" role="alert" style="margin:0" hidden></p>
      </div>
      <div class="dialogo-pie">${lista[i] ? '<button type="button" class="boton peligro" id="ct-q">Quitar</button>' : ''}<button type="button" class="boton fantasma" data-cerrar>Cancelar</button><button class="boton primario">Guardar</button></div></form>`,
    (d, cerrar) => {
      d.onclick = null;
      const mal = (t) => { $('#ct-err', d).textContent = t; $('#ct-err', d).hidden = !t; };
      const val = (id) => $(id, d).value.replace(/\s+/g, ' ').trim();
      const va = async (l, aviso) => { try { await guarda(l); cerrar(true); toast(aviso); } catch (e) { mal(e.message); } };
      $('#ct-q', d)?.addEventListener('click', (e) => { const b = e.currentTarget; if (!b.dataset.seguro) { b.dataset.seguro = '1'; b.textContent = 'Toca otra vez para quitarla'; return; } va(lista.filter((y) => y !== x), 'Cuenta quitada'); });
      $('form', d).addEventListener('submit', (e) => {
        e.preventDefault(); mal('');
        const banco = val('#ct-b'), clabe = val('#ct-c').replace(/\D/g, ''), cuenta = val('#ct-u'), tarjeta = val('#ct-t');
        if (!val('#ct-n')) return mal('Falta el nombre.');
        if (clabe && !clabeCorrecta(clabe)) return mal('La CLABE no es correcta: revisa sus 18 dígitos.');
        const datos = [];
        if (clabe) datos.push(['CLABE', clabe.replace(/(\d{3})(\d{3})(\d{11})(\d)/, '$1 $2 $3 $4')]);
        if (cuenta) datos.push([`Cuenta, si también tienes ${banco}`, cuenta]);
        if (tarjeta) datos.push(['Tarjeta', tarjeta]);
        if (datos.length && (!banco || !val('#ct-p'))) return mal('Faltan el banco o el beneficiario.');
        const n = { id: x.id || 'cta-' + Date.now(), nombre: val('#ct-n'), banco, beneficiario: val('#ct-p'), datos };
        va(lista[i] ? lista.map((y) => (y === x ? n : y)) : lista.concat(n), 'Cuenta guardada');
      });
    });
  };
  $('#cta-nueva', caja)?.addEventListener('click', () => edita(-1));
  $$('[data-i]', caja).forEach((b) => b.addEventListener('click', () => edita(+b.dataset.i)));
}

// ---------- Administración → Plantillas: mensajes del link de pago ----------
function pintaMensajesPago(caja, ajustes) {
  caja.innerHTML = `<h3 style="margin:.2rem 0 .4rem">Link de pago</h3><p class="tenue chico" style="margin:0 0 .5rem">${admSoloVer ? 'Aquí los consultas y los copias.' : 'Los cambios se usan desde que guardas.'} Se llenan solos: ${VARS_PAGO.map((v) => `<code>{${v}}</code>`).join(' ')}</p>
    ${Object.entries(MENSAJES_PAGO).map(([k, [nombre]]) => `<details class="tarjeta" style="padding:.6rem .9rem;margin-bottom:.5rem" data-k="${k}"><summary style="cursor:pointer"><b>${h(nombre)}</b>${(ajustes.pagoMensajes || {})[k] ? ' <small class="tenue">editado</small>' : ''}${admSoloVer ? '' : `<button type="button" class="boton icono chico fantasma" data-e style="float:right;margin:-.3rem 0 0 .5rem" title="Editar" aria-label="Editar ${h(nombre)}">${ic('editar')}</button>`}</summary>
      <textarea rows="9" maxlength="1500"${admSoloVer ? ' readonly' : ''} aria-label="${h(nombre)}" style="margin-top:.6rem">${h(textoPago(ajustes, k))}</textarea>
      <div class="acciones" style="margin-top:.5rem">${admSoloVer ? `<button type="button" class="boton chico fantasma" data-c>${ic('copiar')} Copiar</button>` : '<button type="button" class="boton primario chico" data-g>Guardar</button><button type="button" class="boton fantasma chico" data-o>Volver al original</button>'}</div></details>`).join('')}`;
  $$('details', caja).forEach((det) => {
    const k = det.dataset.k, area = $('textarea', det);
    const va = async (t, aviso) => { try { ajustes.pagoMensajes = (await Datos.pago('opPagoMensaje', k, t)).mensajes; area.value = textoPago(ajustes, k); toast(aviso); } catch (e) { toast(e.message, 'error'); } };
    if (admSoloVer) { $('[data-c]', det).addEventListener('click', () => copiarTexto(area.value)); return; }
    $('[data-e]', det).addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); det.open = true; area.focus(); });
    $('[data-g]', det).addEventListener('click', () => (area.value.trim() ? va(area.value.trim() === MENSAJES_PAGO[k][1] ? '' : area.value, 'Mensaje guardado') : toast('El mensaje no puede quedar vacío.', 'error')));
    $('[data-o]', det).addEventListener('click', () => va('', 'Mensaje original de vuelta'));
  });
}
