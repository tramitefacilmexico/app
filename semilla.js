// Datos de arranque del prototipo (etapa 0).
// Catálogo: precios públicos del sitio al 29-nov-2026 (base-chatbot, sección 2.0). Verificar antes de usar en serio.
// Personas y cotizaciones: TODO es ficticio (teléfonos 55 0000 00xx, correos @ejemplo.com).

function semillaTFM() {
  const hoy = new Date();
  const dia = (n) => { const d = new Date(hoy); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const vig = '2026-11-29';

  // [id, nombre, honorarios MXN, tarifa oficial, moneda, ¿oficial incluida en honorarios?, nota, extras aplicables]
  const cat = [
    ['visa-usa-1', 'Visa EE. UU. · primera vez', 1300, 185, 'USD', false, 'Tarifa consular por persona, se paga aparte.', ['urgente']],
    ['visa-usa-r', 'Visa EE. UU. · renovación', 1000, 185, 'USD', false, 'Solo si está vigente o venció hace menos de 12 meses.', ['urgente']],
    ['adelanto-cita', 'Adelanto de cita EE. UU.', 500, 0, 'MXN', true, 'Primer pago; más $7 MXN por cada día adelantado (solo si se logra).', ['dias-adelanto']],
    ['visa-canada', 'Visa Canadá', 1800, 185, 'CAD', false, 'Pago a la embajada aparte.', ['urgente']],
    ['eta-canada', 'eTA Canadá', 900, 0, 'MXN', true, 'Solo para viajar por avión. Incluye el pago oficial.', []],
    ['visa-china-e', 'Visa China · estándar', 1600, 0, 'MXN', false, 'Tarifa consular aparte (monto por confirmar).', ['urgente']],
    ['visa-china-i', 'Visa China · integral', 3100, 0, 'MXN', false, 'Sin acudir al centro de visado. No incluye tarifa consular ni envíos.', []],
    ['evisa-turquia', 'E-Visa Turquía', 650, 0, 'MXN', true, 'Incluye seguro de viaje obligatorio.', []],
    ['evisa-rusia', 'Visa electrónica Rusia', 1959, 0, 'MXN', true, 'Incluye pago a la embajada.', []],
    ['evisa-vietnam', 'E-Visa Vietnam', 1300, 0, 'MXN', true, 'Incluye pago a la embajada.', []],
    ['evisa-indonesia', 'Visa electrónica Indonesia', 1500, 0, 'MXN', true, 'Incluye pago a la embajada.', []],
    ['evisa-egipto', 'e-Visa Egipto', 1300, 0, 'MXN', true, 'Incluye pago oficial.', []],
    ['evisa-india', 'e-Visa India', 1500, 0, 'MXN', true, 'Incluye tarifa consular.', []],
    ['eta-sudafrica', 'ETA Sudáfrica', 1450, 0, 'MXN', true, 'Incluye tarifa oficial. Solo puertos habilitados.', []],
    ['evisa-camboya', 'e-Visa Camboya', 1475, 0, 'MXN', true, 'Incluye tarifa oficial.', []],
    ['evisa-tailandia', 'e-Visa Tailandia · una entrada', 2300, 0, 'MXN', true, 'Precio final; incluye la tarifa oficial del portal (40 USD).', []],
    ['evisa-tailandia-multiple', 'e-Visa Tailandia · entradas múltiples', 4870, 0, 'MXN', true, 'Precio final; incluye la tarifa oficial del portal (180 USD).', []],
    ['eta-uk', 'ETA Reino Unido', 1200, 0, 'MXN', true, 'Incluye pago oficial.', []],
    ['eta-israel', 'ETA-IL Israel', 900, 0, 'MXN', true, 'Incluye pago oficial.', []],
    ['eticket-rd', 'E-Ticket República Dominicana', 900, 0, 'MXN', true, 'Incluye entrada y salida.', []],
    ['global-entry', 'Global Entry', 1200, 120, 'USD', false, 'Costo del programa (5 años) aparte.', []],
    ['sentri', 'SENTRI', 1200, 120, 'USD', false, 'Costo del programa (5 años) aparte.', []],
    ['apec-doc', 'Tarjeta APEC · el cliente entrega', 2000, 5339, 'MXN', false, 'Tarifa del INM aparte.', []],
    ['apec-full', 'Tarjeta APEC · gestión completa', 4500, 5339, 'MXN', false, 'Tarifa del INM aparte.', []],
    ['pasaporte-3', 'Pasaporte mexicano · 3 años', 400, 1795, 'MXN', false, 'Derechos 2026 aparte.', []],
    ['pasaporte-6', 'Pasaporte mexicano · 6 años', 400, 2440, 'MXN', false, 'Derechos 2026 aparte.', []],
    ['pasaporte-10', 'Pasaporte mexicano · 10 años', 400, 4280, 'MXN', false, 'Derechos 2026 aparte.', []],
    ['reporte-robo', 'Reporte de robo o extravío', 650, 0, 'MXN', true, 'Incluye el costo del reporte.', []],
    ['formato-sam', 'Formato SAM (salida de menores)', 800, 0, 'MXN', true, 'Incluye derechos gubernamentales.', []],
  ];
  const tramites = cat.map(([id, nombre, honorarios, oficial, moneda, incluida, nota, extras]) => ({
    id, nombre, honorarios, oficial, moneda, incluida, nota, extras, activo: true, vigenteDesde: vig, historialPrecios: [],
  }));

  const extras = [
    { id: 'urgente', nombre: 'Trámite urgente', monto: 650, porDia: false },
    { id: 'dias-adelanto', nombre: 'Días adelantados de cita', monto: 7, porDia: true },
  ];

  const p = (id, nombre, tel, correo, origen, estado, siguiente, motivo, notas) =>
    ({ id, nombre, whatsapp: tel, correo, origen, estado, siguiente, motivo, notas, creado: dia(-10) });
  const personas = [
    p('P0001', 'Ana Ficticia Pérez', '5500000001', 'ana@ejemplo.com', 'Chatbot', 'Prospecto', dia(0), 'Primer contacto', []),
    p('P0002', 'Bruno Prueba López', '5500000002', 'bruno@ejemplo.com', 'WhatsApp', 'Prospecto', dia(-1), 'Mandar cotización de Canadá', [{ fecha: dia(-3), texto: 'Viaja en marzo con su esposa.' }]),
    p('P0003', 'Carla Ejemplo Ruiz', '5500000003', 'carla@ejemplo.com', 'Sitio (pedido)', 'Prospecto', dia(2), 'Preguntar si ya pagó', []),
    p('P0004', 'Diego Demo Torres', '5500000004', '', 'Recomendación', 'Trámite pagado', '', '', [{ fecha: dia(-6), texto: 'Pagó por transferencia (ficticio).' }]),
    p('P0005', 'Elena Simulada Gómez', '5500000005', 'elena@ejemplo.com', 'Chatbot', 'Perdido', '', '', [{ fecha: dia(-8), texto: 'Decidió hacerlo por su cuenta.' }]),
    p('P0006', 'Fernando Inventado Díaz', '5500000006', 'fer@ejemplo.com', 'WhatsApp', 'Prospecto', dia(1), 'Llamar por la tarde', []),
    p('P0007', 'Gabriela Muestra Cruz', '5500000007', 'gaby@ejemplo.com', 'Redes sociales', 'Prospecto', dia(-2), 'Seguimiento cotización China', []),
  ];

  const r = (tramiteId, personasN, extrasSel = []) => {
    const t = tramites.find((x) => x.id === tramiteId);
    return { tramiteId, nombre: t.nombre, personas: personasN, honorarios: t.honorarios, oficial: t.oficial, moneda: t.moneda, incluida: t.incluida, nota: t.nota,
      extras: extrasSel.map(([eid, cant]) => { const e = extras.find((x) => x.id === eid); return { id: eid, nombre: e.nombre, monto: e.monto, cantidad: cant || 1 }; }) };
  };
  const cotizaciones = [
    { id: 'C0001', folio: 'COT-2026-0001', personaId: 'P0003', fecha: dia(-3), vigenciaDias: 7, estado: 'Enviada', renglones: [r('visa-usa-1', 2)], descuento: 0, notas: '' },
    { id: 'C0002', folio: 'COT-2026-0002', personaId: 'P0004', fecha: dia(-7), vigenciaDias: 7, estado: 'Pagada', renglones: [r('visa-canada', 1, [['urgente', 1]])], descuento: 0, notas: '' },
    { id: 'C0003', folio: 'COT-2026-0003', personaId: 'P0007', fecha: dia(-12), vigenciaDias: 7, estado: 'Enviada', renglones: [r('visa-china-e', 3)], descuento: 200, notas: 'Familia de 3.' },
  ];

  const flujos = flujosLocales_(tramites);
  const db = { personas, cotizaciones, flujos, casos: [] };
  crearCasosLocal(db, cotizaciones[1], 'Roxana');
  // Ejemplo: el caso de la cotización pagada va en el paso 3 y lleva 2 días ahí (atrasado).
  const k = db.casos[0]; k.paso = 2; k.pila = [0, 1]; k.inicioPaso = new Date(Date.now() - 2 * 864e5).toISOString();
  k.datos = { docsOk: 'Sí' }; k.bitacora.push({ fecha: k.inicioPaso, quien: 'Lisette', que: 'Hecho: Revisar los documentos y datos del cliente' });
  return {
    version: 1,
    personas, tramites, extras, cotizaciones, flujos, casos: db.casos,
    historial: [{ fecha: new Date().toISOString(), quien: 'Sistema', que: 'Datos ficticios cargados' }],
    ajustes: { rol: 'Iván', vigenciaDias: 7, siguienteFolio: 4 },
  };
}

// ---------- Etapa 2 (modo local): pasos por trámite y casos ----------
// Misma lógica que formulario-tramites/App.gs. EE. UU. sin los textos de WhatsApp internos (viven solo en el servidor).
const PASOS_USA_LOCAL_ = [["1_verifica","Roxana","Confirmar el pago del cliente","hab 2",""],["2_requisitos","Amelia o Alex","Enviar el link del formulario y los requisitos al cliente","hab 2","Hola {nombre}, para tu visa de Estados Unidos necesitamos:\n• Pasaporte vigente y legible (con vigencia mayor a 6 meses)\n• Visa anterior (si tienes)\n\nEste es tu formulario: {link}\nPuedes guardar tu avance y continuar después con el mismo link."],["3_form","Cliente","El cliente envía sus archivos y llena el formulario","reloj 24","Hola {nombre}, te recordamos llenar tu formulario para tu visa de Estados Unidos. Entra aquí: {link}\nPuedes guardar tu avance y continuar después con el mismo link."],["4_revisa","Lisette","Revisar los datos del formulario y que los documentos estén completos (si falta algo, marca \"No\")","hab 4",""],["5_redacta","Lisette","Redactar el mensaje con lo que falta (escríbelo en «Qué hay que corregir o qué falta»)","hab 2",""],["6_envia","Roxana","Enviar al cliente el mensaje con lo que falta","hab 2","Hola {nombre}, revisamos tu información y para continuar necesitamos:\n{faltante}"],["7_perfil","Roxana","Revisar y validar el perfil del cliente (sin esta validación no pasa a captura)","diashab 1",""],["8_captura","Iván","Capturar la solicitud DS-160","mismodia",""],["9_cuenta","Lisette","Crear la cuenta del cliente en el sistema de citas","hab 4",""],["10_ficha","Lisette","Generar la ficha de pago, ofrecer las formas de pago y esperar el pago del cliente","hab 2","¡Buenas noticias! \nTu trámite sigue avanzando. ✅\n\nEl siguiente paso es realizar el pago de la tarifa consular a la Embajada de Estados Unidos por un monto en pesos de $3,515 MXN.\n\n💳 Opciones de pago disponibles:\n\n1️⃣ Depósito en efectivo en Scotiabank.\n2️⃣ Depósito en efectivo en BanBajío.\n3️⃣ Transferencia bancaria a mi cuenta para que yo realice el pago por ti. (Costo adicional: $100 MXN).\n4️⃣ Pago con tarjeta de crédito. (Comisión: $275 MXN).\n\n📩 Por favor, indícame cuál opción prefieres para enviarte la ficha de pago o los datos correspondientes.\n\nQuedo atenta para ayudarte y dar continuidad a tu trámite. 😊"],["11_pago","Roxana","Confirmar el pago","hab 2",""],["12_agenda","Roxana","Agendar las citas (anota biométricos y entrevista)","diashab 1","Hola {nombre}, ya podemos agendar tus citas. ¿Nos llamas para hacerlo juntos? Dinos a qué hora te queda bien."],["13_info","Roxana","Descargar la información de la cita y enviarla al cliente","hab 2","Hola {nombre}, tus citas quedaron así:\n\n📌 Biométricos\n📅 Fecha: {biometricos}\n🕒 Hora: {horaBio}\n📍 Sede: {sedeBio}\n\n📌 Entrevista consular\n📅 Fecha: {cita}\n🕒 Hora: {horaCita}\n📍 Sede: {sedeCita}\n\nTe comparto la información."],["14_encuesta","Roxana","Enviar la encuesta de satisfacción","diashab 1","Hola {nombre}, tu opinión nos importa mucho. ¿Nos ayudas respondiendo esta breve encuesta?\nhttps://tramite-facil-mexico.odoo.com/survey/start/515a8b2a-2576-492e-813b-110d92824c25"]].map(([clave, resp, que, plazo, msg]) => ({ clave, resp, que, plazo, msg }));
const FAMILIAS_LOCAL_ = {
  'visa-usa-1': { fam: 'usa' }, 'visa-usa-r': { fam: 'usa' },
  'visa-canada': { fam: 'cita', serv: 'visa de Canadá', cita: 'cita de biometría' },
  'visa-china-e': { fam: 'cita', serv: 'visa de China', cita: 'cita en el centro de visas' },
  'visa-china-i': { fam: 'portal', serv: 'visa de China (integral)' },
  'global-entry': { fam: 'cita', serv: 'Global Entry', cita: 'cita de entrevista' },
  'sentri': { fam: 'cita', serv: 'SENTRI', cita: 'cita de entrevista' },
  'pasaporte-3': { fam: 'gestion', serv: 'pasaporte mexicano', obj: 'la solicitud de pasaporte', cita: 'cita para tu pasaporte' },
  'pasaporte-6': { fam: 'gestion', serv: 'pasaporte mexicano', obj: 'la solicitud de pasaporte', cita: 'cita para tu pasaporte' },
  'pasaporte-10': { fam: 'gestion', serv: 'pasaporte mexicano', obj: 'la solicitud de pasaporte', cita: 'cita para tu pasaporte' },
  'formato-sam': { fam: 'gestion', serv: 'formato SAM (salida de menores)', obj: 'el formato SAM' },
  'reporte-robo': { fam: 'gestion', serv: 'reporte de robo o extravío', obj: 'el reporte' },
  'adelanto-cita': { fam: 'adelanto' },
};
const NOMBRE_RESP_LOCAL_ = { Rox: 'Roxana', Equipo: 'Lisette o Amelia' };

function pasosDeFamiliaLocal_(d) {
  const P = (clave, resp, que, plazo, msg) => ({ clave, resp: NOMBRE_RESP_LOCAL_[resp] || resp, que, plazo, msg: msg || '' });
  if (d.fam === 'usa') return PASOS_USA_LOCAL_.map((x) => ({ ...x }));
  if (d.fam === 'adelanto') return [
    P("1_form", "Cliente", "El cliente llena su formulario (cuenta del sistema de citas, consulados y fechas que sí o no)", "reloj 24", "Hola {nombre}, te recordamos llenar tu formulario para el adelanto de tu cita. Entra aquí: {link}\nPuedes guardar tu avance y continuar después con el mismo link."),
    P("2_revisa", "Equipo", "Revisar el formulario y confirmar que el cliente pagó el primer pago de $500 MXN por persona (si falta algo, marca \"No\" y escribe qué falta)", "hab 4", ""),
    P("3_activa", "Rox", "Confirmar al cliente que el servicio quedó activado", "hab 2", "✅ Servicio activado\n\n💲 Costo: $7.00 MXN por cada día adelantado (por persona).\n\n📌 Cuando logremos adelantar tu cita, recibirás un correo oficial con la nueva fecha.\nEn ese momento te diré el monto exacto a pagar.\nLas fechas disponibles dependen únicamente de los espacios que la Embajada de EE. UU. vaya liberando, por lo que no se puede asegurar la obtención de una cita en un periodo garantizado.\nNO te voy a avisar antes de agendar, te avisaré en cuanto quede agendada la cita.\nTendrás 2 días para hacer el pago; de no hacerlo, la cita será cancelada.\nSi tus citas cumplen con los lineamientos y condiciones del servicio, la cita se agendará.\n⚠️ Desde este momento no puedes entrar a tu cuenta, hasta que nos des instrucciones de la baja del servicio.\n\nQuedo a tus órdenes."),
    P("4_busca", "Lisette", "Buscar a diario fechas más cercanas, solo en los consulados y fechas que eligió el cliente (no se le avisa mientras no haya cita)", "diaria 11", ""),
    P("5_agendada", "Rox", "Cuando quede agendada la cita nueva: anotar su fecha y días adelantados, y avisar al cliente con el resumen de pago (tiene 2 días para pagar)", "mismodia", "📢 ¡Tengo noticias! Tu cita fue adelantada para el {cita}.\n\nEn este mensaje te comparto el resumen de pago:\nPrecio por día adelantado, por persona: $7.00 MXN\n\n⚠️ Tienes 2 días para realizar el pago, de lo contrario la cita será cancelada automáticamente.\nQuedo a tus órdenes. 😊"),
    P("6_cobro", "Rox", "Esperar y verificar el pago (2 días); si no paga, la cita se cancela", "reloj 48", "Hola {nombre}, te recuerdo que tu pago del adelanto de cita vence hoy. Si no se realiza, la cita será cancelada automáticamente."),
    P("7_sigue", "Rox", "Preguntar si quiere seguir buscando una fecha aún más cercana; si no, darlo de baja y avisarle que ya puede entrar a su cuenta", "hab 2", "Hola {nombre}, ¡gracias por tu pago! ¿Quieres que sigamos buscando una fecha aún más cercana, o prefieres dar por terminado el servicio? Cuando lo terminemos podrás volver a entrar a tu cuenta."),
  ];
  const s = d.serv;
  const pasos = [
    P('1_form', 'Cliente', 'El cliente llena su formulario en línea', 'reloj 24', `Hola {nombre}, te recordamos llenar tu formulario para tu trámite de ${s}. Entra aquí: {link}\nPuedes guardar tu avance y continuar después con el mismo link.`),
    P('2_revisa', 'Equipo', 'Revisar los documentos y datos del cliente (si falta algo, anótalo en «Qué falta»)', 'hab 4', ''),
  ];
  if (d.fam === 'gestion') {
    pasos.push(P('3_elabora', 'Iván', `Elaborar ${d.obj} con los datos del cliente`, 'mismodia'));
    if (d.cita) pasos.push(P('4_cita', 'Lisette', 'Agendar la cita y anotar su fecha', 'diashab 1', `Hola {nombre}, tu ${d.cita} quedó para el {cita}. Te comparto qué llevar y cómo prepararte.`));
    pasos.push(P((d.cita ? '5' : '4') + '_entrega', 'Rox', `Entregar al cliente su ${d.obj.replace(/^(la|el) /, '')} y cerrar el caso`, 'hab 2', `Hola {nombre}, ya está listo tu trámite de ${s}. Te lo compartimos por este medio. Cualquier duda, aquí estamos.`));
    return pasos;
  }
  pasos.push(P('3_captura', 'Iván', 'Capturar la solicitud en el portal oficial', 'mismodia'));
  pasos.push(P('4_pago', 'Rox', 'Coordinar el pago de la tarifa oficial (anotar si la paga el cliente directo o la gestiona TFM)', 'hab 2', `Hola {nombre}, ya capturamos tu solicitud de ${s}. El siguiente paso es el pago de la tarifa oficial; te explico cómo hacerlo.`));
  if (d.fam === 'cita') {
    pasos.push(P('5_cita', 'Lisette', 'Agendar la cita y anotar su fecha', 'diashab 1', `Hola {nombre}, tu ${d.cita} quedó para el {cita}. Te comparto qué llevar y cómo prepararte.`));
    pasos.push(P('6_seguimiento', 'Rox', 'Dar seguimiento hasta el resultado (anotar el resultado)', 'diaria 11'));
  } else {
    pasos.push(P('5_seguimiento', 'Rox', 'Dar seguimiento hasta la respuesta (anotar el resultado)', 'diaria 11'));
    pasos.push(P('6_entrega', 'Rox', 'Entregar al cliente su documento aprobado y cerrar el caso', 'hab 2', `Hola {nombre}, ¡tu trámite de ${s} fue aprobado! Te comparto tu documento. Revisa que tus datos estén correctos.`));
  }
  return pasos;
}

function flujosLocales_(tramites) {
  return tramites.map((t) => ({ id: t.id, nombre: t.nombre, activo: true, version: 1, pasos: pasosDeFamiliaLocal_(FAMILIAS_LOCAL_[t.id] || { fam: 'portal', serv: t.nombre }) }));
}
/** Crea los casos de una cotización pagada (modo local). Devuelve cuántos creó. */
function crearCasosLocal(db, c, quien) {
  const persona = db.personas.find((x) => x.id === c.personaId) || {};
  const empresa = persona.esEmpresa ? persona : db.personas.find((x) => x.esEmpresa && x.id === (c.empresaId !== undefined ? c.empresaId : persona.empresaId));
  let n = 0;
  (c.renglones || []).forEach((r) => {
    const f = db.flujos.find((x) => x.id === r.tramiteId);
    if (!f || f.activo === false || !f.pasos.length) return;
    for (let i = 0; i < (r.personas || 1); i++) {
      const num = db.casos.reduce((m, x) => Math.max(m, parseInt(String(x.id).replace(/\D/g, ''), 10) || 0), 0) + 1;
      const ahora = new Date().toISOString();
      const v = persona.esEmpresa && (r.viajeros || [])[i], via = v ? db.personas.find((x) => x.id === v.id && !x.esEmpresa) : null;
      db.casos.push({ id: 'K' + String(num).padStart(4, '0'), version: 1, cotizacionId: c.id, folio: c.folio, personaId: via ? via.id : c.personaId, whatsapp: (via && via.whatsapp) || persona.whatsapp || '',
        empresaId: empresa ? empresa.id : '', empresa: empresa ? empresa.nombre : '',
        tramiteId: r.tramiteId, tramite: r.nombre, cliente: via ? via.nombre : (persona.nombre || 'Cliente') + (r.personas > 1 ? ` (persona ${i + 1} de ${r.personas})` : ''),
        pasos: JSON.parse(JSON.stringify(f.pasos)), paso: 0, pila: [], estado: 'Abierto', inicioPaso: ahora, limite: '', datos: {}, creado: ahora,
        bitacora: [{ fecha: ahora, quien, que: `Caso creado por el pago de ${c.folio}` }] });
      n++;
    }
  });
  return n;
}
