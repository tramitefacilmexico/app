// Etapa 2: casos (operación). Un caso nace por persona y trámite al registrar el pago de una cotización.
// Usa los mismos pasos, plazos y reglas que los tableros de Operación (Tableros.gs / Logistica.gs).

const SEDES_USA = ['Ciudad Juárez', 'Guadalajara', 'Hermosillo', 'Matamoros', 'Mérida', 'Ciudad de México', 'Monterrey', 'Nogales', 'Nuevo Laredo', 'Tijuana'];
// Direcciones completas de las sedes de visa de EE. UU.: [CAS (biométricos), embajada o consulado (entrevista)]. Fuente: sistema oficial de citas, 29-dic-2026.
const DIRECCIONES_USA_ = {
  'Ciudad de México': ['Centro de Atención a Solicitantes (CAS), Hamburgo 213, PB anexo, Col. Juárez, Alcaldía Cuauhtémoc, C.P. 06600, Ciudad de México', 'Embajada de EE. UU., entrada de visas: esquina de Av. Casa de la Moneda y Calz. Legaria, Col. Irrigación, Alcaldía Miguel Hidalgo, C.P. 11500, Ciudad de México'],
  'Ciudad Juárez': ['Centro de Atención a Solicitantes (CAS), Av. Paseo de la Victoria 3640, local 2, Col. Partido Senecú, C.P. 32543, Ciudad Juárez, Chih.', 'Consulado de EE. UU., Paseo de la Victoria 3650, Fracc. Partido Senecú, C.P. 32543, Ciudad Juárez, Chih.'],
  'Guadalajara': ['Centro de Atención a Solicitantes (CAS), Av. Unión 210, esq. Av. La Paz, Col. Obrera Centro, C.P. 44100, Guadalajara, Jal.', 'Consulado de EE. UU., Manuel Acuña 3410, Col. Monraz, C.P. 44670, Guadalajara, Jal.'],
  'Hermosillo': ['Centro de Atención a Solicitantes (CAS), La Gran Plaza, Paseo Río Sonora Norte 76, int. 201, Col. Proyecto Río Sonora, C.P. 83260, Hermosillo, Son.', 'Consulado de EE. UU., Blvd. Navarrete 291, Col. Raquet Club, C.P. 83204, Hermosillo, Son.'],
  'Matamoros': ['Centro de Atención a Solicitantes (CAS), Plaza Jardín, Av. Las Rosas 70, Col. Jardín, C.P. 87330, Matamoros, Tamps.', 'Consulado de EE. UU., Calle Constitución 1, Col. Jardín, C.P. 87330, Matamoros, Tamps.'],
  'Mérida': ['Centro de Atención a Solicitantes (CAS), Gran Plaza fase II, planta baja, local 214, Calle 75, Col. Montes de Amé, C.P. 97115, Mérida, Yuc.', 'Consulado de EE. UU., Calle 60 Prolongación 01, depto. VM01-D, Vía Montejo (detrás de The Harbor), C.P. 97204, Mérida, Yuc.'],
  'Monterrey': ['Centro de Atención a Solicitantes (CAS), Av. Hidalgo 400 Pte., Col. Centro, C.P. 64000, Monterrey, N.L.', 'Consulado de EE. UU., Prol. Alfonso Reyes 150, Col. Valle Poniente, C.P. 66196, Santa Catarina, N.L.'],
  'Nogales': ['Centro de Atención a Solicitantes (CAS), Centro Corporativo Norte, Reforma esq. Periférico Luis Donaldo Colosio, Col. del Rosario, C.P. 84000, Nogales, Son.', 'Consulado de EE. UU., Kalamata 99, Col. Kalitea, C.P. 84066, Nogales, Son.'],
  'Nuevo Laredo': ['Centro de Atención a Solicitantes (CAS), Av. Álvaro Obregón 3434, Col. Jardín, C.P. 88260, Nuevo Laredo, Tamps.', 'Consulado de EE. UU., Paseo Colón 1901, Col. Madero, C.P. 88260, Nuevo Laredo, Tamps.'],
  'Tijuana': ['Centro de Atención a Solicitantes (CAS), Centro Comercial Barranquita, Blvd. Agua Caliente 10470, local A, Col. Revolución, C.P. 22015, Tijuana, B.C.', 'Consulado de EE. UU., Paseo de las Culturas s/n, Mesa de Otay, Del. Centenario, C.P. 22425, Tijuana, B.C.'],
};
/** La sede con su dirección completa (solo visas de EE. UU.; lo demás se queda como está). tipo: 'bio' o 'cita'. */
const direccionSede_ = (c, tipo, sede) => (/^visa-usa/.test((c && c.tramiteId) || '') && DIRECCIONES_USA_[sede] ? DIRECCIONES_USA_[sede][tipo === 'bio' ? 0 : 1] : sede || '');
const RESPONSABLES = ['Roxana', 'Alex', 'Iván', 'Amelia', 'Alex o Amelia', 'Cliente'];
/** Lisette y Alex son la misma persona: todo se muestra y se compara como «Alex» (los datos viejos aún dicen Lisette). */
const nombreResp = (r) => String(r || '').replace(/Lisette/g, 'Alex').replace(/^Amelia o Alex$/, 'Alex o Amelia');
const HORARIO = { ini: 9, fin: 18, corte: 15 }; // lunes a viernes, 9 a 18 h, corte 15 h

// ---------- Plazos (misma notación que Operación) ----------
const esHabil = (d) => d.getDay() >= 1 && d.getDay() <= 5;
const sigHabil = (d) => { const x = new Date(d); do { x.setDate(x.getDate() + 1); } while (!esHabil(x)); return x; };
function ajustarHorario(d) {
  let x = new Date(d);
  if (!esHabil(x) || x.getHours() >= HORARIO.fin) { x = sigHabil(x); x.setHours(HORARIO.ini, 0, 0, 0); }
  else if (x.getHours() < HORARIO.ini) x.setHours(HORARIO.ini, 0, 0, 0);
  return x;
}
function sumarHorasHabiles(desde, horas) {
  let x = ajustarHorario(desde); let resto = horas * 60;
  for (let i = 0; i < 400; i++) {
    const quedan = HORARIO.fin * 60 - (x.getHours() * 60 + x.getMinutes());
    if (resto <= quedan) return new Date(x.getTime() + resto * 60000);
    resto -= quedan; x = sigHabil(x); x.setHours(HORARIO.ini, 0, 0, 0);
  }
  return x;
}
function calcularLimite(spec, desdeISO, citaISO, datos) {
  const [t, v0] = String(spec || '').trim().toLowerCase().split(/\s+/); const v = Number(v0);
  const desde = desdeISO ? new Date(desdeISO) : new Date();
  if (t === 'hab') return sumarHorasHabiles(desde, v || 1);
  if (t === 'reloj') return ajustarHorario(new Date(desde.getTime() + (v || 24) * 36e5));
  if (t === 'diasreloj') return ajustarHorario(new Date(desde.getTime() + (v || 1) * 864e5));
  if (t === 'diashab') { let x = ajustarHorario(desde); for (let i = 0; i < (v || 1); i++) x = sigHabil(x); return x; }
  if (t === 'mismodia') {
    const b = ajustarHorario(desde);
    if (b.getHours() + b.getMinutes() / 60 < HORARIO.corte) { const x = new Date(b); x.setHours(HORARIO.fin, 0, 0, 0); return x; }
    const x = sigHabil(b); x.setHours(11, 0, 0, 0); return x;
  }
  if (t === 'diaria') {
    const hora = v >= 0 && v <= 23 ? v : 11; const x = new Date(desde);
    for (let i = 0; i < 14; i++) { const c = new Date(x); c.setHours(hora, 0, 0, 0); if (esHabil(c) && c > desde) return c; x.setDate(x.getDate() + 1); }
  }
  if (t === 'fecha') {   // el día de la cita (o el día en que el pasaporte está listo), a mediodía
    const dia = String(v0 === 'listo' ? ((datos || {}).listoPas || '') : (citaISO || '')).slice(0, 10);
    return dia ? new Date(dia + 'T12:00:00') : null;
  }
  if (t === 'antes') {
    if (!citaISO) return null;
    const x = new Date(citaISO + 'T12:00:00'); x.setDate(x.getDate() - (v || 1)); x.setHours(HORARIO.ini, 0, 0, 0); return x;
  }
  return sumarHorasHabiles(desde, 8);
}
function describirPlazo(spec) {
  if (/^fecha\s+cita/i.test(String(spec || ''))) return 'el día de la cita'; if (/^fecha\s+listo/i.test(String(spec || ''))) return 'el día en que el pasaporte esté listo';
  const [t, v0] = String(spec || '').trim().toLowerCase().split(/\s+/); const v = Number(v0) || 1;
  return ({ hab: `${v} hora${v > 1 ? 's' : ''} hábil${v > 1 ? 'es' : ''}`, reloj: `${v} horas`, diasreloj: `${v} día${v > 1 ? 's' : ''}`, diashab: `${v} día${v > 1 ? 's' : ''} hábil${v > 1 ? 'es' : ''}`,
    mismodia: 'el mismo día (si llega antes de las 15 h)', diaria: `revisión diaria a las ${v0 || 11} h`, antes: `${v} días antes de la cita` })[t] || spec;
}
const TIPOS_PLAZO = [['hab', 'Horas hábiles'], ['reloj', 'Horas corridas'], ['diashab', 'Días hábiles'], ['diasreloj', 'Días corridos'], ['mismodia', 'El mismo día'], ['diaria', 'Revisión diaria (hora)'], ['antes', 'Días antes de la cita']];

// ---------- Reglas de avance (como tbSiguiente_ / tbFalta_ de Operación) ----------
const nombrePaso = (clave) => String(clave || '').replace(/^\d+[a-z]?_/, '');
const esUSA = (c) => /^visa-usa/.test(c.tramiteId || '');
const esIntegral = (c) => c.tramiteId === 'visa-china-i';
const tipoCaso = (c) => (c.tramiteId === 'visa-usa-r' ? 'Renovación' : 'Primera vez');
const pasoDe = (c) => c.pasos[c.paso] || {};
/** Como tbEsEspera_ de Operación: en «seguimiento» se espera la respuesta de la embajada o autoridad, así que el paso no vence. */
const enEspera = (c) => /^\d+[a-z]?_seguimiento$/.test(String(pasoDe(c).clave || ''));
function limiteDe(c) {
  if (c.estado !== 'Abierto' || enEspera(c)) return null;
  const l = calcularLimite(pasoDe(c).plazo, c.inicioPaso, (c.datos || {}).cita, c.datos);
  return l ? l.toISOString() : null;
}
/** China integral (15 pasos, rehechos el 16-dic-2026): a dónde sigue según lo que se anotó. -1 = terminar. */
function siguienteIntegral(c) {
  const i = c.paso, f = c.datos || {}, n = c.pasos[i].clave;
  const a = (k) => { const j = c.pasos.findIndex((p) => p.clave === k); return j >= 0 ? j : i + 1; };
  const sig = (j) => (j >= c.pasos.length ? -1 : j);
  switch (n) {
    case '0_pago': return f.formRecibido ? a('2_revisa') : a('1_form');   // si el cliente ya envió el formulario antes de confirmar el pago, se salta el paso 1
    case '2_revisa': return f.docsOk === 'No' ? a('1_form') : a('3_captura');
    case '5_entrega': return f.entrega === 'Oficina TFM' ? a('7_espera') : a('6_guia');
    case '9_seguimiento': return f.resultado === 'Aprobado' ? a('10_cobro') : i;   // En revisión o Rechazado: sigue aquí (si rechazan, se pide la información y se vuelve a anotar el resultado)
    default: return sig(i + 1);
  }
}
function faltaIntegral(c) {
  const n = pasoDe(c).clave, f = c.datos || {}, vacio = (k) => !String(f[k] || '').trim();
  if (n === '2_revisa' && !f.docsOk) return ['docsOk', 'Elige Sí o No en «¿Documentos completos y correctos?».'];
  if (n === '2_revisa' && f.docsOk === 'No' && vacio('faltante')) return ['faltante', 'Escribe qué hay que corregir o qué falta; es lo que se le pide al cliente.'];
  if (n === '5_entrega' && !f.entrega) return ['entrega', 'Elige cómo nos llegan los documentos (mensajería u oficina).'];
  if (n === '6_guia' && (vacio('prov') || vacio('guia'))) return [vacio('prov') ? 'prov' : 'guia', 'Anota el proveedor de guías y el número de guía.'];
  if (n === '6_guia' && vacio('llegaDocs')) return ['llegaDocs', 'Anota la fecha estimada en que llegan los documentos a TFM.'];
  if (n === '9_seguimiento' && !f.resultado) return ['resultado', 'Anota el resultado (En revisión, Aprobado o Rechazado).'];
  if (n === '11_coordina' && vacio('cita')) return ['cita', 'Anota la fecha para ir al centro de visado.'];
  if (n === '12_deja' && vacio('listoPas')) return ['listoPas', 'Anota la fecha de recoger el pasaporte (la trae el pickup form).'];
  if (n === '14_entrega' && !f.recibe) return ['recibe', 'Elige cómo recibe el cliente su pasaporte (envío u oficina).'];
  if (n === '14_entrega' && f.recibe === 'Envío' && vacio('guiaReg')) return ['guiaReg', 'Anota la guía de regreso.'];
  if (n === '14_entrega' && f.recibe === 'Envío' && vacio('llegaPas')) return ['llegaPas', 'Anota la fecha estimada de entrega del pasaporte al cliente.'];
  return null;
}
function camposIntegral() {
  return [
    { k: 'docsOk', t: '¿Documentos completos y correctos?', tipo: 'sel', ops: ['Sí', 'No'] },
    { k: 'faltante', t: 'Qué hay que corregir o qué falta', tipo: 'area', si: (f) => f.docsOk === 'No' || !!f.faltante },
    { k: 'entrega', t: 'Entrega de documentos', tipo: 'sel', ops: ['Mensajería', 'Oficina TFM'] },
    { k: 'prov', t: 'Proveedor de guías', tipo: 'texto' }, { k: 'guia', t: 'Guía de ida', tipo: 'texto' }, { k: 'rastreo', t: 'Link de rastreo', tipo: 'texto' },
    { k: 'llegaDocs', t: 'Llegada estimada de los documentos a TFM', tipo: 'fecha' },
    { k: 'resultado', t: 'Resultado de la solicitud', tipo: 'sel', ops: ['En revisión', 'Aprobado', 'Rechazado'] },
    { k: 'cita', t: 'Fecha para dejar el pasaporte en el centro de visado', tipo: 'fecha' }, { k: 'horaCita', t: 'Hora', tipo: 'hora', si: (f) => !!f.cita },
    { k: 'listoPas', t: 'Fecha para recoger el pasaporte (pickup form)', tipo: 'fecha' },
    { k: 'recibe', t: 'Cómo lo recibe el cliente', tipo: 'sel', ops: ['Envío', 'Oficina'] }, { k: 'guiaReg', t: 'Guía de regreso', tipo: 'texto' },
    { k: 'llegaPas', t: 'Entrega estimada del pasaporte al cliente', tipo: 'fecha' },
    { k: 'viaje', t: 'Fecha de viaje del cliente', tipo: 'fecha' },
    { k: 'calle', t: 'Domicilio para guías · calle y número', tipo: 'texto' }, { k: 'colonia', t: 'Colonia', tipo: 'texto' }, { k: 'cp', t: 'C.P.', tipo: 'texto' },
    { k: 'ciudad', t: 'Ciudad o municipio', tipo: 'texto' }, { k: 'estado', t: 'Estado', tipo: 'texto' },
  ];
}
function siguientePaso(c) {
  if (esIntegral(c)) return siguienteIntegral(c);
  const pasos = c.pasos; const i = c.paso; const f = c.datos || {}; const n = nombrePaso(pasos[i].clave);
  const idx = (clave) => pasos.findIndex((p) => p.clave === clave);
  const usa = idx('5_redacta') >= 0;
  if (n === 'revisa') { if (f.docsOk === 'No') return usa ? idx('5_redacta') : 0; if (usa && idx('7_perfil') >= 0) return idx('7_perfil'); }
  if (n === 'faltantes' && idx('4_revisa') >= 0) return idx('4_revisa');
  let j = i + 1;
  while (j < pasos.length && ((nombrePaso(pasos[j].clave) === 'dhl' && f.dhl !== 'Sí') || (nombrePaso(pasos[j].clave) === 'prepara' && tipoCaso(c) === 'Renovación'))) j++;
  if (n === 'seguimiento') { if (f.resultado === 'Negada') return -1; if (f.resultado !== 'Aprobada') return i; }
  if (f.formRecibido && j < pasos.length && ['requisitos', 'form'].includes(nombrePaso(pasos[j].clave)) && idx('4_revisa') >= 0) return idx('4_revisa'); // el formulario ya había llegado
  return j < pasos.length ? j : -1;
}
function faltaParaAvanzar(c) {
  if (esIntegral(c)) return faltaIntegral(c);
  const n = nombrePaso(pasoDe(c).clave); const f = c.datos || {}; const usa = esUSA(c);
  if (n === 'revisa' && !f.docsOk) return ['docsOk', 'Elige Sí o No en «¿Documentos completos y correctos?».'];
  if ((n === 'redacta' || (!usa && n === 'revisa' && f.docsOk === 'No')) && !String(f.faltante || '').trim()) return ['faltante', 'Escribe qué hay que corregir o qué falta; es lo que se le pide al cliente.'];
  if (n === 'grupo' && !f.grupo) return ['grupo', 'Elige cómo van las citas del grupo.'];
  if (n === 'info' && c.pasos.some((x) => nombrePaso(x.clave) === 'dhl') && !f.dhl) return ['dhl', 'Anota si el cliente contrata DHL.'];
  if ((n === 'pago' || n === 'ficha') && !f.pago) return ['pago', `Anota cómo se paga la tarifa ${usa ? 'consular' : 'oficial'}.`];
  if (n === 'cita' && !f.cita) return ['cita', 'Anota la fecha de la cita.'];
  if (n === 'seguimiento' && !f.resultado) return ['resultado', 'Anota el resultado.'];
  return null;
}
function camposDelCaso(c) {
  if (esIntegral(c)) return camposIntegral();
  const nombres = new Set(c.pasos.map((p) => nombrePaso(p.clave)));
  const usaCitas = nombres.has('agenda') || nombres.has('info');
  const conCita = usaCitas || nombres.has('cita') || nombres.has('prepara') || c.pasos.some((p) => /\{cita\}/.test(p.msg || ''));
  const C = [];
  if (nombres.has('revisa')) C.push({ k: 'docsOk', t: '¿Documentos completos y correctos?', tipo: 'sel', ops: ['Sí', 'No'] });
  if (nombres.has('revisa') || nombres.has('redacta')) C.push({ k: 'faltante', t: 'Qué hay que corregir o qué falta', tipo: 'area', si: (f) => f.docsOk === 'No' || !!f.faltante });
  if (nombres.has('grupo')) C.push({ k: 'grupo', t: 'Citas del grupo', tipo: 'sel', ops: ['Juntas', 'Separadas', 'No va en grupo'] });
  if (nombres.has('pago') || nombres.has('ficha')) C.push({ k: 'pago', t: `Pago de la tarifa ${esUSA(c) ? 'consular' : 'oficial'}`, tipo: 'sel', ops: ['La paga el cliente directo', 'La gestiona TFM'] });
  if (usaCitas) C.push({ k: 'biometricos', t: 'Fecha', tipo: 'fecha', bloque: 'Biométricos' }, { k: 'horaBio', t: 'Hora', tipo: 'hora', bloque: 'Biométricos' }, { k: 'sedeBio', t: 'Sede', tipo: 'sel', ops: SEDES_USA, bloque: 'Biométricos' });
  if (conCita) C.push({ k: 'cita', t: usaCitas ? 'Fecha' : 'Fecha de la cita', tipo: 'fecha', bloque: usaCitas ? 'Entrevista' : '' });
  if (conCita && !usaCitas && /canada|usa/.test(c.tramiteId || '')) C.push({ k: 'horaCita', t: 'Hora de la cita', tipo: 'hora' });
  if (usaCitas) C.push({ k: 'horaCita', t: 'Hora', tipo: 'hora', bloque: 'Entrevista' }, { k: 'sedeCita', t: 'Sede', tipo: 'sel', ops: SEDES_USA, bloque: 'Entrevista' });
  if (nombres.has('dhl')) C.push({ k: 'dhl', t: '¿Contrata envío por DHL?', tipo: 'sel', ops: ['Sí', 'No'] });
  if (nombres.has('seguimiento')) C.push({ k: 'resultado', t: 'Resultado', tipo: 'sel', ops: esUSA(c) ? ['Aprobada', 'Negada', 'Proceso administrativo'] : ['Aprobada', 'Negada', 'En proceso'] });
  return C;
}
/** El paso de formulario usa el mismo texto que «Falta enviar el formulario» de Mensajes (ya con servicio, link y vigencia llenos por el servidor); los demás pasos usan el texto vigente del flujo (el que se edita en Mensajes), no la copia que el caso guardó al crearse. */
const esPasoForm = (c) => nombrePaso(pasoDe(c).clave) === 'form';
// Mismos nombres de servicio que usa el servidor al crear los links.
const SERVICIO_GRUPO = { USA: 'visa de USA', Canada: 'visa de Canadá', 'eTA Canada': 'eTA de Canadá', China: 'visa de China', Tailandia: 'e-Visa de Tailandia', ESTA: 'ESTA de USA', SAM: 'Formato SAM (salida de menores)', 'Rep. Dominicana': 'Eticket de República Dominicana', Indonesia: 'e-Visa de Indonesia', Vietnam: 'e-Visa de Vietnam', Israel: 'ETA-IL de Israel', 'Sudáfrica': 'ETA de Sudáfrica', 'Reino Unido': 'ETA de Reino Unido', 'Turquía': 'visa de Turquía', 'Global Entry': 'Global Entry', India: 'e-Visa de India', 'Extravío': 'reporte de robo o extravío', Rusia: 'e-Visa de Rusia', Camboya: 'e-Visa de Camboya', Pasaporte: 'pasaporte mexicano', SENTRI: 'SENTRI', Egipto: 'e-Visa de Egipto', APEC: 'Tarjeta APEC (ABTC)' };
/** Llena las plantillas «Para cada persona» y «Para un grupo» (en la de grupo {nombre} va vacío). */
function mensajeDeLink(plantilla, d) {
  const servicio = SERVICIO_GRUPO[d.pais] || d.pais, v = { nombre: d.personas ? '' : d.nombre, link: d.link, tramite: servicio, servicio, personas: d.personas, dias: d.dias };
  return ponPrecios(String(plantilla)).replace(/\{(nombre|link|tramite|servicio|personas|dias)\}/gi, (_, k) => String(v[k.toLowerCase()]));
}
const tokenDeLink = (c) => ((/[?&]t=([a-f0-9]{40})/.exec(String((c.datos || {}).formLink || '')) || [])[1] || '');
/** Cierre de cada mensaje del caso: el folio con el que el cliente consulta su avance en /estatus. La consulta pide los últimos 4 dígitos del WhatsApp del caso: sin él no se agrega, porque no le serviría. */
function lineaSeguimiento(c, texto, ct) {
  const ult4 = (t) => String(t || '').replace(/\D/g, '').slice(-4);
  const suyo = ult4(c.whatsapp);
  if (suyo.length < 4 || !/^K\d+$/.test(c.id || '') || texto.includes(c.id)) return '';
  const nombre = String(c.cliente || '').replace(/\s*\(persona.*\)$/, '').replace(/^(acompañante|persona) \d+ de /i, '').split(' ')[0];
  const deQuien = ct && ct.whatsapp && ult4(ct.whatsapp) !== suyo ? `del WhatsApp de ${nombre}` : 'de tu WhatsApp';
  return `\n\nTu folio de seguimiento es ${c.id}. Puedes ver cómo va tu trámite en https://tramitefacilmexico.net/estatus con ese folio y los últimos 4 dígitos ${deQuien}.`;
}
function llenarMensaje(c, ctx) {
  ctx = ctx || {};
  const vivo = ctx.flujo && (ctx.flujo.pasos || []).find((x) => x.clave === pasoDe(c).clave);
  let msg = (esPasoForm(c) && ctx.textoForm) || (vivo ? vivo.msg : pasoDe(c).msg) || ''; if (!msg) return '';
  const f = c.datos || {};
  if (msg.includes('||OFICINA||')) { const [env, ofi] = msg.split('||OFICINA||'); msg = (f.recibe === 'Oficina' ? ofi : env).trim(); }   // un paso con dos textos: el de envío y, tras «||OFICINA||», el de recoger en oficina
  msg = ponPrecios(msg);
  // Las citas son opcionales: si solo hay datos de una (biométricos o entrevista), el bloque de la otra no se incluye.
  const hayBio = !!(f.biometricos || f.horaBio || f.sedeBio), hayEnt = !!(f.cita || f.horaCita || f.sedeCita);
  if (hayBio !== hayEnt && /\{biometricos\}/.test(msg) && /\{cita\}/.test(msg)) {
    const sobra = hayBio ? /\{(cita|horaCita|sedeCita)\}/ : /\{(biometricos|horaBio|sedeBio)\}/;
    msg = msg.split('\n\n').filter((b) => !sobra.test(b)).join('\n\n');
  }
  const valores = { nombre: String(c.cliente || '').replace(/\s*\(persona.*\)$/, '').replace(/^(acompañante|persona) \d+ de /i, '').split(' ')[0], cita: f.cita ? fechaLarga(f.cita) : '', biometricos: f.biometricos ? fechaLarga(f.biometricos) : '',
    horaBio: f.horaBio, sedeBio: direccionSede_(c, 'bio', f.sedeBio), horaCita: f.horaCita, sedeCita: direccionSede_(c, 'cita', f.sedeCita), faltante: f.faltante, link: urlSegura(f.formLink), proveedor: f.prov, guia: f.guia, rastreo: f.rastreo, guiaReg: f.guiaReg, llegaPas: f.llegaPas ? fechaLarga(f.llegaPas) : '', llegaDocs: f.llegaDocs ? fechaLarga(f.llegaDocs) : '' };
  const etiquetas = { llegaPas: 'fecha estimada de entrega', llegaDocs: 'fecha estimada de llegada', cita: 'fecha de la cita', biometricos: 'fecha de biométricos', horaBio: 'hora', sedeBio: 'sede', horaCita: 'hora', sedeCita: 'sede', faltante: 'lo que falta', link: 'link del formulario', proveedor: 'proveedor de guías', guia: 'guía', rastreo: 'link de rastreo', guiaReg: 'guía de regreso' };
  const texto = msg.replace(/\{(\w+)\}/g, (_, k) => (valores[k] ? valores[k] : `[${etiquetas[k] || k}]`));
  const ct = contactoDe(c.cliente);
  const cierre = lineaSeguimiento(c, texto, ct);
  if (!ct) return texto + cierre;
  // Si quien nos escribe es otra persona, el mensaje va dirigido a ella y dice de quién es el trámite.
  const sinSaludo = texto.replace(/^\s*Hola\s+[^,\n.!]*[,.!]?\s*/i, '');
  return `Hola ${String(ct.contacto).split(' ')[0]}, te escribimos por el trámite de ${valores.nombre}.\n\n${sinSaludo.charAt(0).toUpperCase()}${sinSaludo.slice(1)}${cierre}`;
}
/** El WhatsApp al que se escribe por este caso: el del contacto si lo hay; si no, el del caso. */
const telDeCaso = (c) => { const ct = contactoDe(c.cliente); return (ct && ct.whatsapp) || c.whatsapp || ''; };
/** «Viaja otra persona»: pasa el caso (con su link, su fila de Trámites y sus archivos) a quien viaja, sin renombrar a quien cotizó, que queda como contacto (opViajaOtro). Devuelve true si cambió. */
async function viajaOtraPersona(c) {
  const sinSuf = (t) => String(t || '').replace(/\s*\(persona[^)]*\)\s*$/, '').trim();
  const [personas, casos] = await Promise.all([Datos.listar('personas'), Datos.listar('casos')]);
  const otros = casos.filter((k) => k.id !== c.id && c.cotizacionId && k.cotizacionId === c.cotizacionId && normal(sinSuf(k.cliente)) === normal(sinSuf(c.cliente)));
  const d = await abrirDialogo(`
    <form id="f-vo"><div class="dialogo-cab"><h2>Viaja otra persona</h2><p>El caso y su link quedarán a nombre de quien viaja. ${h(sinSuf(c.cliente))} conserva su nombre y su ficha, y queda como contacto si fue quien cotizó.</p></div>
    <div class="dialogo-cuerpo pila" style="gap:.7rem">
      <p class="tenue chico" style="margin:0">Escribe su nombre como aparece en el pasaporte, o elige a alguien ya registrado.</p>
      <label class="campo"><span>Nombres</span><input name="nombres" maxlength="80" autocomplete="off"></label>
      <label class="campo"><span>Apellidos</span><input name="apellidos" maxlength="80" autocomplete="off"></label>
      <label class="campo"><span>Quien cotizó es su… (opcional)</span><input name="parentesco" maxlength="60" autocomplete="off" placeholder="Por ejemplo: madre"></label>
      <div><button type="button" class="boton bloque" id="vo-elegir">${ic('buscar')} Elegir a alguien ya registrado</button></div>
      ${otros.map((k) => `<label class="extra-op activo" style="align-self:flex-start"><input type="checkbox" name="otro" value="${h(k.id)}" checked> También ${h(k.id)} · ${h(k.tramite)}</label>`).join('')}
    </div>
    <div class="dialogo-pie"><button type="button" class="boton fantasma" data-cerrar>Cancelar</button><button class="boton primario">Cambiar</button></div></form>`,
  (dlg, cerrar) => {
    const f = $('#f-vo', dlg), mas = () => $$('[name=otro]:checked', dlg).map((x) => x.value), par = () => f.elements.parentesco.value.trim();
    $('#vo-elegir', dlg).addEventListener('click', () => cerrar({ elegir: true, casos: mas(), parentesco: par() }));
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      const nombres = f.elements.nombres.value.trim(), apellidos = f.elements.apellidos.value.trim();
      if (!nombres || !apellidos) return toast('Escribe los nombres y los apellidos, o elige a la persona.', 'error');
      cerrar({ nombres, apellidos, casos: mas(), parentesco: par() });
    });
  });
  if (!d) return false;
  if (d.elegir) {
    const p = await elegirPersona(personas.filter((x) => !x.esEmpresa && x.id !== c.personaId));
    if (!p || !(await confirmar({ titulo: 'Viaja otra persona', texto: `El caso ${c.id} quedará a nombre de ${p.nombre}.`, boton: 'Cambiar' }))) return false;
    delete d.elegir; d.personaId = p.id;
  }
  try {
    toast('Cambiando…');
    const r = await Datos.operacion('opViajaOtro', c.id, d);
    if (r && r.ok === false) throw new Error(r.error || 'No se pudo.');
    try { await Datos.refrescar(); await cargaContactos(); } catch (e) { /* se verá al actualizar */ }
    toast(r.msg, r.avisos && r.avisos.length ? 'error' : undefined);
    return true;
  } catch (err) { toast(err.message, 'error'); return false; }
}

function quienSoy(ajustes) {
  return NOMBRE_ROL[ajustes.rol] || (ajustes.usuario && ajustes.usuario.nombre) || ajustes.rol; // las tareas se reparten por rol
}
const esMio = (resp, yo) => { const p = normal(nombreResp(String(yo)).split(' ')[0]); return !!p && normal(nombreResp(resp)).split(/\s+o\s+|\s+/).includes(p); };
/** El nombre propio y el de quienes estén ausentes y esta persona cubre (Seguimiento → Ausencias). */
function misNombres(ajustes) {
  const x = Datos.operacionGuardada && Datos.operacionGuardada('opLogin');
  return [quienSoy(ajustes), ...((x && x.data && x.data.cubre) || []).map((r) => NOMBRE_ROL[r] || r)];
}
const tocaA = (resp, nombres) => nombres.some((n) => esMio(resp, n));
function resumirCaso(c) { c.pasoActual = c.estado === 'Abierto' ? pasoDe(c).que : c.estado; c.responsable = c.estado === 'Abierto' ? pasoDe(c).resp : ''; c.limite = limiteDe(c) || ''; return c; }
const pildoraCierre = (estado) => `<span class="etq ${estado === 'Terminado' ? 'etq-pagada' : 'etq-perdido'}">${h(estado)}</span>`;
function pildoraLimite(c) {
  if (c.estado !== 'Abierto') return pildoraCierre(c.estado);
  const l = limiteDe(c);
  if (!l) return enEspera(c) ? '<span class="pildora">En espera de respuesta</span>' : '<span class="pildora">Sin fecha de cita</span>';
  const d = new Date(l); const ahora = new Date();
  const txt = d.toDateString() === ahora.toDateString() ? `Hoy ${d.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })}` : `${fechaCorta(isoLocal(d))} ${d.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })}`;
  return `<span class="pildora ${d < ahora ? 'rojo' : d.toDateString() === ahora.toDateString() ? 'ambar' : ''}">${ic('reloj')}${d < ahora ? 'Atrasado · ' : ''}${txt}</span>`;
}
// ---------- Etapa 3: formulario y documentos (se conectan los formularios actuales de Operación) ----------
const ESTADOS_DOC = ['Falta', 'Recibido', 'No aplica'];
const urlSegura = (u) => (/^https:\/\/[^\s"'<>]+$/i.test(String(u || '').trim()) ? String(u).trim() : '');
/** Lo que piden las plantillas «Requisitos …» de Roxana y el formulario no exige siempre. Solo cambia lo que la app marca como faltante; el formulario del cliente es el mismo. */
const REQUISITOS_SIEMPRE = {
  'eTA Canada': ['Visa de Estados Unidos (ambos lados)'],
  'Global Entry': ['Licencia de conducir vigente'],
  SENTRI: ['Licencia de conducir vigente'],
  China: ['INE'],
  Tailandia: ['Reservas de hotel'],
  Pasaporte: ['Acta de nacimiento', 'CURP', 'Identificación oficial'],
};
/* Cuando el cliente ya envió su formulario, el servidor sabe qué documentos le pidió según sus respuestas (p. ej. visa de negocios no lleva
   la carta de autorización de periodista). Se guarda por link; sin respuestas (o sin conexión) queda la lista completa. */
const docsForm = new Map(); // token -> { en, docs: Map(nombre -> { obligatorio, subido }) | null }
async function cargaDocsFormulario(casos) {
  const cfg = window.TFM_CONFIG || {};
  if (Datos.modo === 'local' || !cfg.url) return;
  await Promise.all(casos.map(async (c) => {
    const t = tokenDeLink(c), ya = docsForm.get(t);
    if (!t || (ya && Date.now() - ya.en < 15000)) return;
    try {
      const corta = new AbortController(), reloj = setTimeout(() => corta.abort(), 4000);
      const r = await fetch(`${cfg.url.replace(/\/app$/, '/formulario')}?t=${t}`, { signal: corta.signal, headers: cfg.apikey ? { apikey: cfg.apikey, Authorization: 'Bearer ' + cfg.apikey } : {} });
      const j = await r.json(); clearTimeout(reloj);
      if (!j || !j.ok) return;
      docsForm.set(t, { en: Date.now(), docs: j.data.docs ? new Map(j.data.docs.map((d) => [d.label, { obligatorio: !!d.req, subido: !!d.subido }])) : null });
    } catch (e) { /* se queda con lo que ya se sabía */ }
  }));
}
function documentosDelCaso(c) {
  const f = typeof FORMULARIO_DE_TRAMITE !== 'undefined' ? FORMULARIO_DE_TRAMITE[c.tramiteId] : null;
  if (!f) return [];
  const siempre = REQUISITOS_SIEMPRE[f] || [];
  const docs = (DOCUMENTOS_POR_FORMULARIO[f] || []).map((d) => (siempre.includes(d.doc) ? { ...d, obligatorio: true, depende: false } : d));
  // Lo que el formulario no pide va al final, para no mover las posiciones de los demás.
  siempre.filter((n) => !docs.some((d) => d.doc === n)).forEach((n) => docs.push({ doc: n, obligatorio: true, depende: false, nota: '' }));
  const pedidos = (docsForm.get(tokenDeLink(c)) || {}).docs;
  if (!pedidos) return docs;
  const est = (c.datos && c.datos.docs) || {};
  // Lo que sus respuestas no piden no se muestra (salvo que ya se haya marcado Recibido); lo que sí piden deja de ser «según sus respuestas».
  const suyos = docs.flatMap((d) => {
    const p = pedidos.get(d.doc);
    if (p) return [{ ...d, obligatorio: p.obligatorio || siempre.includes(d.doc), depende: false, subido: p.subido }];
    return d.depende && est[d.doc] !== 'Recibido' ? [] : [d];
  });
  pedidos.forEach((p, doc) => { if (!docs.some((d) => d.doc === doc)) suyos.push({ doc, ...p, depende: false, nota: '' }); });
  return suyos;
}
function avanceDocumentos(c) {
  const docs = documentosDelCaso(c); const est = (c.datos && c.datos.docs) || {};
  const exigidos = docs.filter((d) => d.obligatorio && !d.depende);
  const listos = exigidos.filter((d) => est[d.doc] === 'Recibido' || est[d.doc] === 'No aplica').length;
  return { docs, est, exigidos: exigidos.length, listos };
}
const atrasado = (c) => { const l = limiteDe(c); return !!l && new Date(l) < new Date(); };

// ---------- Lista de casos ----------
ui.casoFiltro = 'Abiertos'; ui.casoTexto = ''; ui.casoTramite = '';
async function vistaCasos(_, ajustes) {
  const gente = await Datos.listar('personas');
  const empresaCaso = (c) => empresaDe(c, gente.find((p) => p.id === c.personaId), gente)?.nombre || '';
  titulo(['Casos']);
  const casos = await Datos.listar('casos');
  await cargaContactos();
  const yo = quienSoy(ajustes);
  const yos = misNombres(ajustes);
  // si todavía no se sabe a quién cubre, se pregunta detrás y se repinta
  if (Datos.operacionGuardada && !Datos.operacionGuardada('opLogin')) Datos.operacion('opLogin').then((r) => { if ((r.cubre || []).length && location.hash === '#casos' && document.activeElement?.tagName !== 'INPUT') vistaCasos(_, ajustes); }).catch(() => {});
  const abiertos = casos.filter((c) => c.estado === 'Abierto');
  // un solo filtro: estado (Abiertos, Atrasados…) o persona (casos abiertos cuyo paso toca a esa persona; «Cliente» = esperan al cliente)
  const personas = [...new Set(RESPONSABLES.flatMap((r) => r.split(/\s+o\s+/)))];
  const delPaso = (c, n) => c.estado === 'Abierto' && esMio(pasoDe(c).resp, n);
  const filtros = {
    'Abiertos': (c) => c.estado === 'Abierto',
    'Atrasados': (c) => atrasado(c),
    ...Object.fromEntries(personas.map((n) => [n, (c) => delPaso(c, n)])),
    'Terminados': (c) => c.estado !== 'Abierto',
    'Todos': () => true,
  };
  const tramites = [...new Set(casos.map((c) => c.tramite))].sort();
  main().innerHTML = `
    <div class="pagina-cab">
      <div><h1>Casos</h1><p>${abiertos.length} abiertos · ${abiertos.filter(atrasado).length} atrasados · ${abiertos.filter((c) => tocaA(pasoDe(c).resp, yos)).length} te tocan a ti (${h(yo)}${yos.length > 1 ? `, y cubres a ${h(yos.slice(1).join(', '))}` : ''})</p></div>
      <div class="acciones"><a class="boton" href="#flujos">${ic('lista')} Pasos por trámite</a><button class="boton primario" id="caso-nuevo">${ic('mas')} Nuevo caso</button></div>
    </div>
    <div class="herramientas">
      <div class="campo-busqueda">${ic('buscar')}<input id="buscar" type="search" placeholder="Cliente, caso, folio o grupo" value="${h(ui.casoTexto)}"></div>
      <select id="f-tramite" style="width:auto"><option value="">Todos los trámites</option>${tramites.map((t) => `<option ${t === ui.casoTramite ? 'selected' : ''}>${h(t)}</option>`).join('')}</select>
      <div class="segmentos" id="filtro" style="flex-wrap:wrap"></div>
    </div>
    <section class="tarjeta" id="tabla-casos"></section>`;
  const pinta = () => {
    const base = casos.filter(filtros[ui.casoFiltro] || filtros.Abiertos).filter((c) => !ui.casoTramite || c.tramite === ui.casoTramite);
    $('#filtro').innerHTML = Object.keys(filtros).map((e) => {
      const lista = casos.filter(filtros[e]);
      const tarde = personas.includes(e) ? lista.filter(atrasado).length : 0; // de cada persona se ve cuántos van atrasados
      return `<button data-e="${h(e)}" class="${e === ui.casoFiltro ? 'activo' : ''}">${h(e)} <small>${lista.length}</small>${tarde ? ` <small style="color:#ef4444" title="atrasados">· ${tarde} atr.</small>` : ''}</button>`;
    }).join('');
    const q = consultaBusca(ui.casoTexto);
    const lista = base
      .filter((c) => coincide([c.cliente, empresaCaso(c), c.id, c.folio, c.tramite, (contactoDe(c.cliente) || {}).contacto, (contactoDe(c.cliente) || {}).whatsapp].join(' '), q) || (ui.casoGrupo && ui.casoGrupo.has(normal(String(c.cliente || '').replace(/\s*\(persona[^)]*\)\s*$/, '').trim()))))
      .sort((a, b) => (limiteDe(a) || '9999').localeCompare(limiteDe(b) || '9999'));
    $('#tabla-casos').innerHTML = lista.length ? `<div class="tabla-envoltura"><table class="tabla-movil"><thead><tr><th>Caso</th><th>Cliente</th><th>Paso actual</th><th>Responsable</th><th>Límite</th>${esAdmin(ajustes.rol) ? '<th></th>' : ''}</tr></thead><tbody>
      ${lista.map((c) => `<tr class="clic" data-ir="#caso/${c.id}">
        <td><b>${h(c.id)}</b><br><small class="tenue">${h(c.tramite)}</small></td>
        <td><div class="persona-celda">${avatar(c.cliente, 'chico')}<div><b>${h(c.cliente)}</b><small>${h([empresaCaso(c), c.folio, textoContacto(contactoDe(c.cliente))].filter(Boolean).join(' · '))}</small></div></div></td>
        <td class="ocultar-movil">${c.estado === 'Abierto' ? `<span class="paso-num">${c.paso + 1}/${c.pasos.length}</span> ${h(pasoDe(c).que)}` : `<span class="tenue">${h(c.estado)}</span>`}</td>
        <td class="ocultar-movil">${c.estado === 'Abierto' ? `<span class="pildora ${tocaA(pasoDe(c).resp, yos) ? 'mio' : ''}">${h(nombreResp(pasoDe(c).resp))}</span>` : ''}</td>
        <td>${pildoraLimite(c)}</td>${esAdmin(ajustes.rol) ? `<td><button class="boton chico peligro fantasma" data-elimina="${h(c.id)}" title="Eliminar el caso y todo lo que se creó con él">Eliminar</button></td>` : ''}</tr>`).join('')}
      </tbody></table></div>` : `<div class="vacio">${ic('check')}<div>${casos.length ? 'Nada con este filtro.' : 'Todavía no hay casos. Nacen al registrar el pago de una cotización, cuando un cliente envía su formulario o con «Nuevo caso».'}</div></div>`;
    $$('#tabla-casos tr[data-ir]').forEach((tr) => {
      tr.addEventListener('click', () => (location.hash = tr.dataset.ir));
      const c = lista.find((x) => '#caso/' + x.id === tr.dataset.ir);
      // clic derecho sobre el caso: opciones propias, además de las generales (archivos-visor.js)
      if (c && Datos.operacionGuardada) tr._menu = () => [['Abrir caso', () => (location.hash = tr.dataset.ir)], c.cliente && ['Corregir nombre…', async () => {
        const r = await corregirNombreFicha(String(c.cliente).replace(/\s*\(persona[^)]*\)\s*$/, '').trim(), c.id);
        if (!r) return;
        try { await Datos.refrescar(); } catch (e) { /* se verá al actualizar */ }
        if (location.hash.replace(/\/$/, '') === '#casos') vistaCasos(_, ajustes);
      }], c.cliente && ['Viaja otra persona…', async () => {
        if ((await viajaOtraPersona(c)) && location.hash.replace(/\/$/, '') === '#casos') vistaCasos(_, ajustes);
      }]];
    });
    $$('#tabla-casos [data-elimina]').forEach((b) => b.addEventListener('click', async (e) => { e.stopPropagation(); if (await eliminarCaso(b.dataset.elimina, casos)) vistaCasos(_, ajustes); }));
  };
  $('#caso-nuevo').addEventListener('click', () => nuevoCaso());
  $('#buscar').addEventListener('input', (e) => { ui.casoTexto = e.target.value; ui.casoGrupo = null; pinta(); clearTimeout(ui._tg); ui._tg = setTimeout(async () => { const t = ui.casoTexto; const n = await nombresPorGrupo(t); if (t === ui.casoTexto && n.size) { ui.casoGrupo = n; pinta(); } }, 450); });
  $('#f-tramite').addEventListener('change', (e) => { ui.casoTramite = e.target.value; pinta(); });
  $('#filtro').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; ui.casoFiltro = b.dataset.e; pinta(); });
  pinta();
  // Al volver a entrar o repintarse con una búsqueda puesta, los nombres del grupo se piden de nuevo (pudo corregirse alguno).
  if (ui.casoTexto) { const t = ui.casoTexto, campo = $('#buscar'); nombresPorGrupo(t).then((n) => { if (t === ui.casoTexto && campo.isConnected) { ui.casoGrupo = n.size ? n : null; pinta(); } }); }
}

// ---------- Eliminar un caso por completo (solo Roxana e Iván) ----------
async function eliminarCaso(id, casos) {
  const k = (casos || []).find((x) => x.id === id);
  try {
    const v = await Datos.casoElimina(id, false);
    const cosas = [v.link ? 'su link del formulario y las respuestas que haya enviado' : '', v.filaTramites ? 'su fila en Trámites' : '', v.ficha ? 'su ficha de cliente' : '', 'su bitácora y sus pasos'].filter(Boolean);
    if (!(await confirmar({ titulo: `¿Eliminar el caso ${id}?`, texto: `Vas a borrar el caso de ${(k && k.cliente) || v.cliente} y TODO lo que se creó con él: ${cosas.join(', ')}. Esto no se puede deshacer en la app. Sus archivos guardados en la app no se borran.`, boton: 'Eliminar todo', peligro: true }))) return false;
    const r = await Datos.casoElimina(id, true);
    if (r.fallos && r.fallos.length) toast(`Caso eliminado, pero no pude borrar: ${r.fallos.join('; ')}`, 'error'); else toast('Caso eliminado por completo');
    return true;
  } catch (e) { toast(e.message, 'error'); return false; }
}

// ---------- Nuevo caso a mano ----------
/** pre = { cliente, whatsapp }: datos de la persona cuando se abre desde su ficha. */
async function nuevoCaso(pre = {}) {
  const flujos = (await Datos.listar('flujos')).filter((x) => x.activo !== false && (x.pasos || []).length).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  const d = await abrirDialogo(`
    <form class="dialogo-forma" id="f-caso">
      <div class="dialogo-cab"><h2>Nuevo caso</h2><p>Para un cliente que no viene de una cotización.</p></div>
      <div class="dialogo-cuerpo pila" style="gap:.8rem">
        <label class="campo"><span>Trámite</span><select name="tramiteId" required><option value="">Elige…</option>${flujos.map((x) => `<option value="${h(x.id)}">${h(x.nombre)}</option>`).join('')}</select></label>
        <label class="campo"><span>Nombre del cliente</span><input name="cliente" required maxlength="120" autocomplete="off" value="${h(pre.cliente || '')}"></label>
        <label class="campo"><span>WhatsApp (opcional)</span><input name="whatsapp" type="tel" maxlength="40" autocomplete="off" value="${h(pre.whatsapp || '')}"></label>
        <label class="casilla"><input type="checkbox" name="yaEnvio"> El cliente ya envió su formulario (empieza en la revisión)</label>
      </div>
      <div class="dialogo-pie"><button type="button" class="boton fantasma" data-cerrar>Cancelar</button><button type="submit" class="boton primario">Crear caso</button></div>
    </form>`,
  (dlg, cerrar) => {
    $('#f-caso', dlg).addEventListener('submit', (e) => { e.preventDefault(); const x = e.target.elements; cerrar({ tramiteId: x.tramiteId.value, cliente: x.cliente.value.trim(), whatsapp: x.whatsapp.value.trim(), yaEnvio: x.yaEnvio.checked }); }); });
  if (!d || !d.cliente) return;
  try {
    toast('Creando el caso…');
    let r = await Datos.casoNuevo(d);
    if (r.repetido) {
      if (!(await confirmar({ titulo: 'Ya hay un caso abierto', texto: `${d.cliente} ya tiene el caso ${r.repetido} de ese trámite. ¿Crear otro?`, boton: 'Crear otro' }))) { location.hash = `#caso/${r.repetido}`; return; }
      r = await Datos.casoNuevo({ ...d, repetir: true });
    }
    // Si la persona ya tenía link de formulario (ficha del cliente), el caso lo trae; si hay duda entre países, no pone ninguno.
    try {
      const nombreT = normal((flujos.find((x) => x.id === d.tramiteId) || {}).nombre);
      const elige = (lista, texto) => { const pais = lista.filter((x) => normal(texto(x)).split(/[^a-z]+/).some((w) => w.length > 3 && nombreT.includes(w))); return (pais.length ? pais : lista.length === 1 ? lista : [])[0]; };
      const l = elige(pre.links || [], (x) => x.pais);
      if (l) {
        const k = await Datos.obtener('casos', r.id);
        k.datos = Object.assign({}, k.datos, { formLink: l.url });
        k.bitacora = (k.bitacora || []).concat({ fecha: new Date().toISOString(), quien: 'App', que: 'Traje el link que la persona ya tenía' });
        await Datos.guardar('casos', k, 'Link de la ficha');
      }
    } catch (e) { toast('Caso creado, pero no pude traer el link: ' + e.message, 'error'); }
    toast(`Caso ${r.id} creado`); location.hash = `#caso/${r.id}`;
  } catch (e) { toast(e.message, 'error'); }
}
const SIN_FORMULARIO_PROPIO = []; // todos los trámites con formulario crean su link desde el caso

// ---------- Un caso ----------
async function vistaCaso(id, ajustes) {
  let c = await Datos.obtener('casos', id);
  await cargaContactos();
  const personas = await Datos.listar('personas');
  if (!c) { titulo(['Casos', '#casos'], ['No encontrado']); main().innerHTML = `<div class="tarjeta vacio">${ic('cotizacion')}<div>Ese caso no existe.</div></div>`; return; }
  titulo(['Casos', '#casos'], [`${c.id} · ${c.cliente}`]);
  const yo = quienSoy(ajustes);
  c.datos = c.datos || {}; c.pila = c.pila || []; c.bitacora = c.bitacora || [];
  await cargaDocsFormulario([c]);
  let sucio = false;
  let perfilId = null;
  const ctxMsg = { flujo: null, textoForm: '', pedido: '' };
  let cotCaso = null; if (c.cotizacionId) try { cotCaso = await Datos.obtener('cotizaciones', c.cotizacionId); } catch (e) { /* sin ella no se avisa del saldo */ }
  await cargaPrecios();
  try { ctxMsg.flujo = (await Datos.listar('flujos')).find((x) => x.id === c.tramiteId) || null; } catch (e) { /* sin flujo vivo: se usa el texto del caso */ }
  // El texto de «Falta enviar el formulario» sale del servidor (lleva servicio, link y vigencia); se pide una vez por link.
  const pideTextoForm = () => {
    const t = tokenDeLink(c);
    if (!t || ctxMsg.pedido === t || !esPasoForm(c) || c.estado !== 'Abierto') return;
    ctxMsg.pedido = t;
    Datos.operacion('opMensajeCaso', t).then((r) => { if (r && r.texto) { ctxMsg.textoForm = r.texto; pinta(); } }).catch(() => {});
  };

  const pinta = (resaltar) => {
    const p = pasoDe(c); const abierto = c.estado === 'Abierto';
    pideTextoForm();
    const msg = abierto ? llenarMensaje(c, { flujo: ctxMsg.flujo, textoForm: ctxMsg.pedido === tokenDeLink(c) ? ctxMsg.textoForm : '' }) : '';
    const campos = camposDelCaso(c).filter((x) => !x.si || x.si(c.datos));
    const falta = abierto ? faltaParaAvanzar(c) : null;
    const sig = abierto ? siguientePaso(c) : null;
    const av = avanceDocumentos(c);
    const enlaceForm = urlSegura(c.datos.formLink);
    // Atajo a las respuestas del formulario: el token sale del ?t= del link; si es un link de grupo (sin ?t=), lleva a la ficha de la persona.
    const tokForm = (() => { try { return new URL(enlaceForm).searchParams.get('t') || ''; } catch (e) { return ''; } })();
    const hrefRespuestas = tokForm ? '#ficha/' + encodeURIComponent(tokForm) : (enlaceForm && c.cliente ? '#ficha/n:' + encodeURIComponent(String(c.cliente).trim()) : '');
    const textoSig = sig === -1 ? 'Terminar caso' : sig === c.paso ? 'Hecho por hoy (sigue en seguimiento)' : 'Hecho · siguiente paso';
    main().innerHTML = `
      ${c.prueba ? herramientasPrueba(c) : ''}
      <div class="pagina-cab">
        <div><h1>${h(c.cliente)} ${c.estado === 'Abierto' ? '' : pildoraCierre(c.estado)}</h1>${contactoDe(c.cliente) ? `<p style="margin:0 0 .2rem"><b>${h(textoContacto(contactoDe(c.cliente)))}</b> · <a href="${h(hrefPersona(c.cliente))}">ver o cambiar</a></p>` : ''}
          ${(() => { const e = empresaDe(c, personas.find((x) => x.id === c.personaId), personas); return e ? `<p style="margin:0 0 .2rem">${ic('maletin')} <a href="#persona/${h(e.id)}"><b>${h(e.nombre)}</b></a></p>` : ''; })()}
          <p>${h(c.id)} · ${h(c.tramite)}${esUSA(c) ? ` · ${tipoCaso(c)}` : ''}${c.cotizacionId ? ` · <a href="#cotizacion/${h(c.cotizacionId)}">${h(c.folio)}</a>` : c.folio ? ` · ${h(c.folio)} (borrada)` : ''} · <a href="#persona/${h(c.personaId)}">ficha del prospecto</a>${Datos.operacionGuardada ? ` · <a href="${h(hrefPersona(String(c.cliente).replace(/\s*\(persona.*\)$/, '')))}">ficha del cliente</a>` : ''}</p></div>
        <div class="acciones"><a class="boton fantasma" href="#casos">${ic('atras')} Casos</a>
          ${Datos.operacionGuardada && c.cliente ? `<button type="button" class="boton" id="viaja-otra">${ic('personas')} Viaja otra persona</button>` : ''}
          ${puedeCorreo(ajustes.rol) && Datos.operacionGuardada ? `<button type="button" class="boton" data-correo="${h(c.cliente)}" data-caso="${h(c.id)}">${ic('correo')} Correo</button>` : ''}
          ${telDeCaso(c) ? `<a class="boton" target="_blank" rel="noopener" href="${linkWhatsApp(telDeCaso(c))}">${ic('chat')} WhatsApp${contactoDe(c.cliente) ? ' del contacto' : ''}</a>` : ''}</div>
      </div>
      ${cotCaso && porCobrar(cotCaso) > 0 ? `<div class="aviso-linea tono-ambar" style="margin-bottom:.8rem">${ic('dinero')}<div>Pagó un anticipo. <b>Faltan ${dinero(porCobrar(cotCaso))}</b> por cobrar. <a href="#cotizacion/${h(cotCaso.id)}">Cobrar en ${h(cotCaso.folio)}</a></div></div>` : ''}
      ${puedeCorreo(ajustes.rol) && Datos.operacionGuardada ? tarjetaRecordatorios(c) : ''}
      <div id="caso-id"></div>
      <div class="columnas">
        <div class="pila">
          ${abierto ? `<section class="tarjeta paso-actual">
            <div class="tarjeta-cab"><h2><span class="paso-num">Paso ${c.paso + 1} de ${c.pasos.length}</span></h2>${pildoraLimite(c)}</div>
            <div class="tarjeta-cuerpo pila" style="gap:.9rem">
              <div class="que-hacer">${h(p.que)}</div>
              <div class="contactos"><span class="pildora ${tocaA(p.resp, misNombres(ajustes)) ? 'mio' : ''}">${ic('personas')}${h(nombreResp(p.resp))}</span><span class="pildora">${ic('reloj')}${h(describirPlazo(p.plazo))}</span></div>
              ${msg ? `<div>${mensajePlegable('caso', 'Mensaje para el cliente', msg, `<div class="chat-fondo"><div class="burbuja-chat" id="msg">${h(msg)}</div></div>`)}
                <div class="acciones" style="margin-top:.6rem"><button class="boton" id="copiar">${ic('copiar')} Copiar mensaje</button>
                ${telDeCaso(c) ? `<a class="boton fantasma" target="_blank" rel="noopener" href="${linkWhatsApp(telDeCaso(c), msg)}">${ic('chat')} Abrir en WhatsApp</a>` : ''}</div>
                ${/\[[^\]]+\]/.test(msg) ? '<p class="tenue chico" style="margin:.4rem 0 0">Lo que está entre corchetes falta en los datos del caso.</p>' : ''}</div>` : ''}
              ${falta ? `<div class="aviso-linea tono-ambar">${ic('info')}<span>${h(falta[1])}</span></div>` : ''}
              ${nombrePaso(p.clave) === 'revisa' && av.exigidos > av.listos ? `<div class="aviso-linea tono-info">${ic('cotizacion')}<span>Faltan ${av.exigidos - av.listos} de ${av.exigidos} documentos obligatorios por marcar como recibidos (abajo).</span></div>` : ''}
              <div class="acciones">
                <button class="boton primario" id="avanzar" ${falta ? 'disabled' : ''}>${ic(sig === -1 ? 'check' : 'posponer')} ${textoSig}</button>
                ${c.pila.length ? `<button class="boton fantasma" id="regresar">${ic('atras')} Regresar un paso</button>` : ''}
                <button class="boton fantasma" id="finalizar" title="Cierra el caso estés en el paso que estés">${ic('check')} Finalizar caso</button>
              </div>
            </div>
          </section>` : `<section class="tarjeta"><div class="tarjeta-cuerpo"><div class="nota-etapa">${ic('info')}<span>Caso ${c.estado.toLowerCase()}${c.cerrado ? ` el ${fechaLarga(c.cerrado.slice(0, 10))}` : ''}.</span></div>
            ${(esAdmin(ajustes.rol) || ajustes.rol === 'Lisette' || ajustes.rol === 'Amelia') ? `<div class="acciones" style="margin-top:.8rem"><button class="boton" id="reabrir">${ic('renovar')} Reabrir</button></div>` : ''}</div></section>`}
          <div id="rec-caso"></div>
          <section class="tarjeta">
            <div class="tarjeta-cab"><h2>Formulario y documentos</h2>${av.docs.length ? `<span class="sub">${av.listos} de ${av.exigidos} obligatorios listos</span>` : ''}</div>
            <div class="tarjeta-cuerpo pila" style="gap:.9rem">
              <div class="rejilla">
                <label class="campo"><span>Link del formulario del cliente</span><span class="con-boton"><input data-campo="formLink" type="url" inputmode="url" placeholder="https://…" value="${h(c.datos.formLink || '')}">${enlaceForm ? `<a class="boton icono" target="_blank" rel="noopener" href="${h(enlaceForm)}" title="Abrir el formulario">${ic('posponer')}</a><button type="button" class="boton icono" id="copiar-link" title="Copiar link" aria-label="Copiar link">${ic('copiar')}</button>` : ''}</span></label>
              </div>
              <div id="msg-grupo"></div>
              ${hrefRespuestas ? `<div><a class="boton" id="ver-respuestas" href="${h(hrefRespuestas)}" style="max-width:100%">${ic('info')} ${tokForm ? 'Ver respuestas del formulario' : 'Ver ficha del cliente'}</a></div>` : ''}
              ${c.cliente ? `<div><a class="boton" id="ver-carpeta" href="${h(hrefCarpeta(c.cliente))}">${ic('carpeta')} Abrir su carpeta de archivos</a></div>` : ''}
              ${abierto && !c.datos.formLink && !SIN_FORMULARIO_PROPIO.includes(c.tramiteId) ? `<div><button type="button" class="boton primario" id="crear-link">${ic('enviar')} Crear link del formulario</button></div>` : ''}
              ${abierto ? `<div><button type="button" class="boton" id="subir-original">${ic('subir')} Subir formulario original</button> <small class="tenue">Para cuando el cliente mandó el PDF y no se le dio link.</small></div>` : ''}
              ${esIntegral(c) && linkCartasCI(ajustes) ? `<div><button type="button" class="boton" id="copiar-cartas">${ic('copiar')} Copiar link de cartas de China</button> <small class="tenue">Itinerario, hotel y carta poder.</small></div>` : ''}
              <p class="tenue chico" style="margin:0">Al crear el link se hace también su fila en Trámites. El link sale en los mensajes donde va {link}.${(c.datos.formLink && !enlaceForm) ? ' <b class="rojo">Revisa: el link debe empezar con https://</b>' : ''}</p>
              ${av.docs.length ? (() => {
                const fila = (d, i) => { const e = av.est[d.doc] || 'Falta'; return `<li>
                <div class="doc-texto"><b>${h(d.doc)}</b>${!d.obligatorio ? ' <span class="pildora">Opcional</span>' : ''}${d.depende ? ' <span class="pildora">Según sus respuestas</span>' : ''}${d.nota ? `<small>${h(d.nota)}</small>` : ''}</div>
                <div class="segmentos doc-estado" data-doc="${i}">${ESTADOS_DOC.map((x) => `<button type="button" data-e="${x}" class="${x === e ? 'activo' : ''} ${x === 'Recibido' ? 'ok' : ''}">${x}</button>`).join('')}</div></li>`; };
                const grupo = (est) => av.docs.map((d, i) => ({ d, i })).filter((x) => (av.est[x.d.doc] || 'Falta') === est);
                const faltan = grupo('Falta'), recib = grupo('Recibido'), noap = grupo('No aplica');
                const plegado = (clave, titulo, lista) => lista.length ? `<details class="plegable-docs" data-grupo="${clave}" ${(ui.docsAbiertos && clave in ui.docsAbiertos ? ui.docsAbiertos[clave] : clave === 'Falta') ? 'open' : ''}><summary>${titulo} (${lista.length})</summary><ul class="docs">${lista.map((x) => fila(x.d, x.i)).join('')}</ul></details>` : '';
                return plegado('Falta', 'Faltan', faltan) + (faltan.length ? '' : '<p class="tenue" style="margin:0">No falta ningún documento.</p>') + plegado('Recibido', 'Recibidos', recib) + plegado('No aplica', 'No aplican', noap);
              })()
                : '<p class="tenue" style="margin:0">Este trámite no tiene formulario de cliente.</p>'}
            </div>
          </section>
          <section class="tarjeta">
            <div class="tarjeta-cab"><h2>Datos del caso</h2><button class="boton chico ${sucio ? 'primario' : ''}" id="guardar-datos" ${sucio ? '' : 'disabled'}>${ic('check')} Guardar</button></div>
            <div class="tarjeta-cuerpo rejilla">
              <label class="campo ancho"><span>Nombre del viajero</span><input data-campo="_cliente" value="${h(c.cliente)}"></label>
              <label class="campo ancho"><span>WhatsApp del cliente</span><input data-campo="_whatsapp" type="tel" maxlength="40" value="${h(c.whatsapp || '')}"></label>
              ${(() => { const uno = (x) => `<label class="campo ${x.tipo === 'area' ? 'ancho' : ''} ${resaltar === x.k || (falta && falta[0] === x.k) ? 'resaltado' : ''}"><span>${h(x.t)}</span>${
                x.tipo === 'sel' ? `<select data-campo="${x.k}"><option value="">—</option>${x.ops.map((o) => `<option ${c.datos[x.k] === o ? 'selected' : ''}>${h(o)}</option>`).join('')}</select>`
                : x.tipo === 'area' ? `<textarea data-campo="${x.k}" rows="3">${h(c.datos[x.k] || '')}</textarea>`
                : `<input data-campo="${x.k}" type="${x.tipo === 'fecha' ? 'date' : x.tipo === 'hora' ? 'time' : 'text'}" value="${h(c.datos[x.k] || '')}">`}</label>`;
                let out = ''; let i = 0;
                while (i < campos.length) { const b = campos[i].bloque; if (!b) { out += uno(campos[i++]); continue; }
                  let g = ''; while (i < campos.length && campos[i].bloque === b) g += uno(campos[i++]);
                  out += `<fieldset class="bloque-cita ${b === 'Entrevista' ? 'entrevista' : 'biometricos'}"><legend>${h(b)}</legend>${g}</fieldset>`; }
                return out; })()}
              <label class="campo ancho"><span>Notas</span><textarea data-campo="notas" rows="2">${h(c.datos.notas || '')}</textarea></label>
            </div>
          </section>
        </div>
        <div class="pila pegajoso">
          <section class="tarjeta">
            <div class="tarjeta-cab"><h2>Pasos</h2><span class="sub">${c.pasos.length} en total</span></div>
            <ol class="lista-pasos">${c.pasos.map((x, i) => {
              const hecho = c.estado === 'Terminado' || c.pila.includes(i) || (abierto && i < c.paso && !c.pila.length);
              const estado = abierto && i === c.paso ? 'actual' : c.pila.includes(i) || c.estado === 'Terminado' ? 'hecho' : '';
              return `<li class="${estado}" title="${h(nombreResp(x.resp))} · ${h(describirPlazo(x.plazo))}"><i>${estado === 'hecho' || hecho ? ic('check') : i + 1}</i><span>${h(x.que)}<small>${h(nombreResp(x.resp))}</small></span></li>`; }).join('')}</ol>
          </section>
          <section class="tarjeta">
            <div class="tarjeta-cab"><h2>Bitácora</h2>${c.estado === 'Abierto' ? `<button class="boton chico peligro fantasma" id="cancelar">Cancelar caso</button>` : ''}</div>
            <form id="f-nota" class="compositor"><input name="texto" placeholder="Anota algo y pulsa Enter" required><button class="boton primario icono" title="Anotar">${ic('enviar')}</button></form>
            <ul class="linea-tiempo">${[...c.bitacora].reverse().map((b) => `<li><small>${new Date(b.fecha).toLocaleString('es-MX', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} · ${h(b.quien)}</small>${h(b.que)}</li>`).join('')}</ul>
          </section>
        </div>
      </div>`;
    conectar();
    recPintaCaso($('#rec-caso'), c, ajustes, (g) => { c.version = g.version; c.datos.recordatorios = (g.datos && g.datos.recordatorios) || []; c.bitacora = g.bitacora || c.bitacora; pinta(); });
    // «ID / correo» como en Fichas (misma barra y misma ruta de guardado); el perfil se pide una sola vez.
    barraIdCorreo($('#caso-id'), c.cliente, () => (perfilId || (perfilId = Datos.operacion('opPerfil', c.cliente))), { pais: c.tramite });
    pintaGrupo();
    buscaMsgLink();
  };

  // Mensaje con el link del formulario, siempre a la mano en el caso: el del grupo si el link es parte de uno; si no, el individual (plantilla «Para cada persona»).
  let msgLink = null, msgLinkPedido = '';
  const pintaMsgLink = () => {
    const caja = $('#msg-grupo'); if (!caja || !msgLink || msgLink.llave !== llaveMsgLink()) return;
    const tel = telDeCaso(c), g = msgLink.personas > 0;
    caja.innerHTML = `${mensajePlegable('grupo', g ? `Mensaje para el grupo (${msgLink.personas} personas)` : 'Mensaje con el link del formulario', msgLink.texto, `<div class="chat-fondo"><div class="burbuja-chat">${h(msgLink.texto)}</div></div>`)}
      <div class="acciones" style="margin-top:.6rem"><button type="button" class="boton" id="copiar-msg-grupo">${ic('copiar')} ${g ? 'Copiar mensaje del grupo' : 'Copiar mensaje del formulario'}</button>
      ${tel ? `<a class="boton fantasma" target="_blank" rel="noopener" href="${linkWhatsApp(tel, msgLink.texto)}">${ic('chat')} Abrir en WhatsApp</a>` : ''}</div>
      ${msgLink.inactivo ? `<p class="chico rojo" style="margin:.4rem 0 0">Este link está ${msgLink.inactivo}. Renuévalo o reactívalo antes de enviar el mensaje.</p>` : ''}`;
    $('#copiar-msg-grupo').addEventListener('click', () => copiarTexto(msgLink.texto, g ? 'Mensaje del grupo copiado' : 'Mensaje del formulario copiado'));
  };
  const llaveMsgLink = () => `${c.datos.formLink || ''}|${c.cliente}`;
  const buscaMsgLink = async () => {
    const t = tokenDeLink(c); if (!t || !Datos.operacionGuardada || c.estado !== 'Abierto') return;
    const llave = llaveMsgLink();
    if (msgLinkPedido === llave) return pintaMsgLink();
    msgLinkPedido = llave;
    try {
      const [lista, secciones, sesion] = await Promise.all([enlacesParaGrupo(), Datos.operacion('opMensajes'), Datos.operacion('opLogin')]);
      const mio = (lista || []).find((x) => x.token === t), grupo = !!(mio && mio.gl);
      const plantilla = (secciones.secciones || []).flatMap((s) => s.items || []).find((x) => x.id === (grupo ? 'cl:grupo' : 'cl:persona'));
      if (!plantilla) return;
      const personas = grupo ? lista.filter((x) => x.grupo === mio.grupo && x.estado !== 'Cancelado').length : 0;
      const nombre = String(c.cliente || '').replace(/\s*\(persona.*\)$/, '').replace(/^(acompañante|persona) \d+ de /i, '').split(' ')[0];
      msgLink = { llave, personas, inactivo: !grupo && mio && /^(Vencido|Cancelado)$/.test(mio.estado) ? mio.estado.toLowerCase() : '',
        texto: mensajeDeLink(plantilla.texto || plantilla.defecto, { nombre, pais: mio ? mio.clave.split('|')[0] : c.tramite, link: grupo ? mio.gl : urlSegura(c.datos.formLink), personas, dias: (sesion && sesion.dias) || 60 }) };
      pintaMsgLink();
    } catch (e) { msgLinkPedido = ''; /* sin conexión: se intenta al volver a pintar */ }
  };

  // «Ir al grupo»: si la persona del caso tiene código de grupo en Trámites, un botón lleva a Casos con ese grupo buscado (los casos de todos los del grupo). Sin grupo, no sale.
  let grupoCaso = null, grupoPedido = false;
  const pintaGrupo = () => {
    const ac = $('.pagina-cab .acciones'); if (!ac) return;
    const viejo = $('#ir-grupo'); if (viejo) viejo.remove();
    if (!grupoCaso) return;
    const b = document.createElement('button'); b.className = 'boton'; b.id = 'ir-grupo'; b.type = 'button';
    conectaIrGrupo(b, grupoCaso);
    ac.insertBefore(b, ac.children[1] || null);
  };
  const buscaGrupo = async () => {
    if (grupoPedido) return; grupoPedido = true;
    try {
      const nom = String(c.cliente || '').replace(/\s*\(persona[^)]*\)\s*$/, '').trim(); if (!nom) return;
      const z = await Datos.operacion('opTramites', { q: nom, pais: '', estatus: '', pagina: 1 });
      const fila = (z.filas || []).find((x) => x.grupo && normal(String(x.nombre || '').replace(/\s*\(persona[^)]*\)\s*$/, '').trim()) === normal(nom));
      if (fila) { grupoCaso = String(fila.grupo); pintaGrupo(); return; }
      // Aún no está en Trámites (se sumó desde el link del grupo): el código se toma de Enlaces.
      const en = (await enlacesParaGrupo() || []).find((x) => x.grupo && normal(String(x.nombre || '').replace(/\s*\(persona[^)]*\)\s*$/, '').trim()) === normal(nom));
      if (en) { grupoCaso = String(en.grupo); pintaGrupo(); }
    } catch (e) { /* sin conexión: simplemente no sale el botón */ }
  };

  const anotar = (que) => c.bitacora.push({ fecha: new Date().toISOString(), quien: yo, que });
  async function guardar(descripcion) {
    resumirCaso(c);
    try { c = await Datos.guardar('casos', c, descripcion); }
    catch (e) {
      // Conflicto: Datos ya trajo lo último del servidor; se carga aquí también para que el siguiente intento no choque con la copia vieja.
      if (e && e.codigo === 'conflicto') { const fresco = await Datos.obtener('casos', c.id); if (fresco) { c = fresco; c.datos = c.datos || {}; c.pila = c.pila || []; c.bitacora = c.bitacora || []; sucio = false; pinta(); throw new Error('Alguien más cambió este caso. Ya se cargó la última versión: revisa y vuelve a intentarlo.'); } }
      throw e;
    }
    c.datos = c.datos || {}; sucio = false;
  }
  function leerCampos() {
    $$('[data-campo]').forEach((el) => { const k = el.dataset.campo; if (k === '_cliente') c.cliente = el.value.trim() || c.cliente; else if (k === '_whatsapp') c.whatsapp = el.value.trim(); else c.datos[k] = el.value.trim(); });
  }
  function conectar() {
    $$('[data-campo]').forEach((el) => el.addEventListener('change', () => {
      leerCampos(); sucio = true;
      const pos = el.dataset.campo; pinta(); const nuevo = $(`[data-campo="${pos}"]`); nuevo?.focus();
    }));
    $$('.plegable-docs').forEach((dt) => dt.addEventListener('toggle', () => { ui.docsAbiertos = { ...(ui.docsAbiertos || {}), [dt.dataset.grupo]: dt.open }; }));
    $$('.doc-estado').forEach((g) => g.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-e]'); if (!b) return;
      leerCampos(); const d = documentosDelCaso(c)[+g.dataset.doc];
      c.datos.docs = { ...(c.datos.docs || {}), [d.doc]: b.dataset.e }; sucio = true; pinta();
    }));
    $('#copiar-link')?.addEventListener('click', () => copiarTexto(urlSegura(c.datos.formLink), 'Link copiado'));
    $('#copiar-cartas')?.addEventListener('click', () => copiarTexto(linkCartasCI(ajustes), 'Link de cartas copiado'));
    $('#crear-link')?.addEventListener('click', async (e) => {
      const boton = e.currentTarget;
      if (!(await confirmar({ titulo: 'Crear link del formulario', texto: `Se crea el link del formulario de ${c.cliente}. Su fila en Trámites aparece cuando envíe el formulario.`, boton: 'Crear link' }))) return;
      boton.disabled = true;
      try {
        leerCampos(); if (sucio) await guardar(`Datos del caso ${c.id}`);
        toast('Creando el link…');
        await Datos.casoLink(c.id); c = await Datos.obtener('casos', c.id);
        toast('Link creado'); pinta();
      } catch (err) { boton.disabled = false; toast(err.message, 'error'); }
    });
    $('#subir-original')?.addEventListener('click', async () => {
      leerCampos(); if (sucio) await guardar(`Datos del caso ${c.id}`);
      if (await subirFormularioOriginal({ lee: (campos) => Datos.formLee(c.id, campos), guarda: (d) => Datos.formGuarda({ id: c.id, ...d }) })) { c = await Datos.obtener('casos', c.id); pinta(); }
    });
    // Solo en casos del modo pruebas: ir a cualquier paso y poner las citas cerca, para probar avisos y correos.
    $('#prueba-ir')?.addEventListener('click', async () => {
      leerCampos(); const n = +$('#prueba-paso').value;
      c.pila = Array.from({ length: n }, (_, i) => i); c.paso = n; c.estado = 'Abierto'; delete c.cerrado; c.inicioPaso = new Date().toISOString();
      anotar(`Modo pruebas: saltó al paso ${n + 1}`); await guardar(`${c.id}: paso ${n + 1} (pruebas)`); toast('Listo'); pinta();
    });
    main().querySelectorAll('[data-prueba-cita]').forEach((b) => b.addEventListener('click', async () => {
      leerCampos(); const n = +b.dataset.pruebaCita;
      Object.assign(c.datos, { biometricos: sumarDias(hoyISO(), n), horaBio: '09:00', cita: sumarDias(hoyISO(), n), horaCita: '11:00' });
      delete c.datos.recordCorreo; delete c.datos.recordProg;
      anotar(`Modo pruebas: citas en ${n} día(s)`); await guardar(`${c.id}: citas de prueba`); toast('Citas puestas. Ya puedes revisar y enviar el recordatorio.'); pinta();
    }));
    $('#guardar-datos').addEventListener('click', async () => { leerCampos(); await guardar(`Datos del caso ${c.id}`); toast('Datos guardados'); pinta(); });
    $('#copiar')?.addEventListener('click', async () => { try { await navigator.clipboard.writeText($('#msg').textContent); toast('Mensaje copiado'); } catch { toast('Selecciona el texto y cópialo', 'error'); } });
    $('#avanzar')?.addEventListener('click', async () => {
      leerCampos();
      const falta = faltaParaAvanzar(c); if (falta) { pinta(falta[0]); toast(falta[1], 'error'); return; }
      const p = pasoDe(c); const sig = siguientePaso(c); const ahora = new Date().toISOString(); const antes = c.paso;
      anotar(`Hecho: ${p.que}`);
      if (nombrePaso(p.clave) === 'faltantes') delete c.datos.docsOk; // vuelve a revisión: se contesta otra vez
      if (esIntegral(c)) { if (p.clave === '2_revisa' && c.datos.docsOk === 'No') delete c.datos.docsOk; }
      if (sig === -1) { c.estado = 'Terminado'; c.cerrado = ahora; anotar('Caso terminado'); }
      else if (sig === c.paso) { c.inicioPaso = ahora; }
      else { c.pila.push(c.paso); c.paso = sig; c.inicioPaso = ahora; }
      await guardar(`${c.id}: ${sig === -1 ? 'terminado' : `paso ${c.paso + 1}`}`);
      toast(sig === -1 ? 'Caso terminado' : sig === antes ? 'Anotado; sigue en seguimiento' : `Siguiente: ${pasoDe(c).que}`); pinta();
    });
    $('#regresar')?.addEventListener('click', async () => {
      if (!(await confirmar({ titulo: '¿Regresar un paso?', texto: `Vuelve a «${c.pasos[c.pila[c.pila.length - 1]].que}».`, boton: 'Regresar' }))) return;
      leerCampos(); c.paso = c.pila.pop(); c.inicioPaso = new Date().toISOString(); anotar(`Regresó al paso: ${pasoDe(c).que}`);
      await guardar(`${c.id}: regresó un paso`); toast('Regresó un paso'); pinta();
    });
    $('#finalizar')?.addEventListener('click', async () => {
      if (!(await confirmar({ titulo: `¿Finalizar el caso ${c.id}?`, texto: `Se cierra el caso como terminado desde el paso «${pasoDe(c).que}», sin importar qué pasos falten.`, boton: 'Finalizar caso' }))) return;
      leerCampos(); anotar(`Caso finalizado a mano desde el paso: ${pasoDe(c).que}`); c.estado = 'Terminado'; c.cerrado = new Date().toISOString();
      await guardar(`${c.id}: finalizado`); toast('Caso finalizado'); pinta();
    });
    $('#cancelar')?.addEventListener('click', async () => {
      if (!(await confirmar({ titulo: `¿Cancelar el caso ${c.id}?`, texto: 'Queda en la lista de terminados como cancelado.', boton: 'Cancelar caso', peligro: true }))) return;
      leerCampos(); c.estado = 'Cancelado'; c.cerrado = new Date().toISOString(); anotar('Caso cancelado');
      await guardar(`${c.id}: cancelado`); toast('Caso cancelado'); pinta();
    });
    $('#viaja-otra')?.addEventListener('click', async () => {
      if (sucio) return toast('Guarda primero los datos del caso.', 'error');
      if (await viajaOtraPersona(c)) vistaCaso(c.id, ajustes);
    });
    $('#reabrir')?.addEventListener('click', async () => {
      c.estado = 'Abierto'; c.inicioPaso = new Date().toISOString(); delete c.cerrado; anotar('Caso reabierto');
      await guardar(`${c.id}: reabierto`); toast('Caso reabierto'); pinta();
    });
    $('#f-nota').addEventListener('submit', async (e) => {
      e.preventDefault(); leerCampos(); anotar(e.target.texto.value.trim());
      await guardar(`Nota en ${c.id}`); toast('Anotado'); pinta();
    });
  }
  pinta();
  buscaGrupo();
}

/** «Ir al grupo» (detalle del caso y ficha): lleva a Casos con el grupo buscado. */
function conectaIrGrupo(b, grupo) {
  b.title = 'Ver los casos de todos los del grupo ' + grupo;
  b.innerHTML = `${ic('personas')} Ir al grupo ${h(grupo)}`;
  b.addEventListener('click', async () => {
    b.disabled = true;
    ui.casoTexto = grupo; ui.casoFiltro = 'Todos'; ui.casoTramite = ''; ui.casoGrupo = null;
    try { const n = await nombresPorGrupo(grupo); if (n.size) ui.casoGrupo = n; } catch (e) { /* queda la búsqueda por texto */ }
    location.hash = '#casos';
  });
}

/** El caso está abierto y justo en su paso de captura («Capturar la solicitud…»). */
const enCaptura = (c) => c.estado === 'Abierto' && nombrePaso(pasoDe(c).clave) === 'captura';

// ---------- Pasos por trámite (flujos) ----------
ui.flujoSel = '';
async function vistaFlujos(_, ajustes) {
  titulo(['Casos', '#casos'], ['Pasos por trámite']);
  const puede = esAdmin(ajustes.rol);
  const flujos = await Datos.listar('flujos');
  await cargaPrecios();
  if (!flujos.length) { main().innerHTML = `<div class="tarjeta vacio">${ic('lista')}<div>Todavía no hay pasos definidos.</div></div>`; return; }
  if (!flujos.some((f) => f.id === ui.flujoSel)) ui.flujoSel = flujos[0].id;
  let f = flujos.find((x) => x.id === ui.flujoSel);
  let sucio = false;
  const pinta = () => {
    main().innerHTML = `
      <div class="pagina-cab">
        <div><h1>Pasos por trámite</h1><p>Los casos nuevos usan estos pasos; los que ya existen conservan los suyos.${puede ? '' : ' Solo Roxana o Iván pueden cambiarlos.'}</p></div>
        <div class="acciones"><a class="boton fantasma" href="#casos">${ic('atras')} Casos</a>${puede ? `<button class="boton ${sucio ? 'primario' : ''}" id="guardar" ${sucio ? '' : 'disabled'}>${ic('check')} Guardar cambios</button>` : ''}</div>
      </div>
      <div class="columnas flujos">
        <section class="tarjeta"><ul class="filas">${flujos.map((x) => `<li class="fila clic ${x.id === f.id ? 'sel' : ''}" data-f="${x.id}"><div class="fila-texto"><b>${h(x.nombre)}</b><small>${x.pasos.length} pasos${x.activo === false ? ' · no crea casos' : ''}</small></div></li>`).join('')}</ul></section>
        <section class="tarjeta">
          <div class="tarjeta-cab"><h2>${h(f.nombre)}</h2>
            <label class="extra-op ${f.activo !== false ? 'activo' : ''}"><input type="checkbox" id="activo" ${f.activo !== false ? 'checked' : ''} ${puede ? '' : 'disabled'}> Crea casos al pagarse</label></div>
          <ol class="editor-pasos">${f.pasos.map((p, i) => `
            <li data-i="${i}">
              <div class="editor-cab"><span class="paso-num">${i + 1}</span>
                <input class="e-que" value="${h(p.que)}" ${puede ? '' : 'disabled'} aria-label="Qué hacer">
                ${puede ? `<div class="acciones"><button class="boton icono fantasma e-sube" title="Subir" ${i === 0 ? 'disabled' : ''}>↑</button><button class="boton icono fantasma e-baja" title="Bajar" ${i === f.pasos.length - 1 ? 'disabled' : ''}>↓</button><button class="boton icono fantasma peligro e-quita" title="Quitar">${ic('x')}</button></div>` : ''}
              </div>
              <div class="rejilla tres">
                <label class="campo"><span>Responsable</span><select class="e-resp" ${puede ? '' : 'disabled'}>${[...new Set([...RESPONSABLES, nombreResp(p.resp)])].map((r) => `<option ${r === nombreResp(p.resp) ? 'selected' : ''}>${h(r)}</option>`).join('')}</select></label>
                <label class="campo"><span>Plazo</span><select class="e-tplazo" ${puede ? '' : 'disabled'}>${TIPOS_PLAZO.map(([k, t]) => `<option value="${k}" ${String(p.plazo).split(' ')[0] === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
                <label class="campo"><span>${String(p.plazo).startsWith('diaria') ? 'Hora' : 'Cantidad'}</span><input class="e-nplazo" type="number" min="0" value="${h(String(p.plazo).split(' ')[1] || '')}" ${puede && !String(p.plazo).startsWith('mismodia') ? '' : 'disabled'}></label>
                <label class="campo ancho"><span>Mensaje de WhatsApp (opcional) · {nombre}, {cita}, {faltante}…</span><textarea class="e-msg" rows="${p.msg ? 3 : 1}" ${puede ? '' : 'disabled'}>${h(p.msg || '')}</textarea></label>
              </div>
            </li>`).join('')}</ol>
          ${puede ? `<div class="tarjeta-cuerpo"><button class="agregar" id="agregar">${ic('mas')} Agregar paso</button></div>` : ''}
        </section>
      </div>`;
    $$('[data-f]').forEach((li) => li.addEventListener('click', async () => {
      if (sucio && !(await confirmar({ titulo: '¿Descartar los cambios?', texto: `Hay cambios sin guardar en ${f.nombre}.`, boton: 'Descartar' }))) return;
      ui.flujoSel = li.dataset.f; vistaFlujos(_, ajustes);
    }));
    if (!puede) return;
    const marcar = () => { sucio = true; const b = $('#guardar'); b.disabled = false; b.classList.add('primario'); };
    $('#activo').addEventListener('change', (e) => { f.activo = e.target.checked; marcar(); });
    $$('.editor-pasos li').forEach((li) => {
      const p = f.pasos[+li.dataset.i];
      $('.e-que', li).addEventListener('input', (e) => { p.que = e.target.value; marcar(); });
      $('.e-resp', li).addEventListener('change', (e) => { p.resp = e.target.value; marcar(); });
      $('.e-msg', li).addEventListener('input', (e) => { p.msg = e.target.value; marcar(); });
      const sp = selectorPrecio($('.e-msg', li)); if (sp) $('.e-msg', li).after(sp);
      const plazo = () => { const t = $('.e-tplazo', li).value; const n = $('.e-nplazo', li).value; p.plazo = t === 'mismodia' ? t : `${t} ${n || (t === 'diaria' ? 11 : 1)}`; marcar(); };
      $('.e-tplazo', li).addEventListener('change', () => { plazo(); pinta(); });
      $('.e-nplazo', li).addEventListener('change', plazo);
      const mover = (d) => { const i = +li.dataset.i; const [x] = f.pasos.splice(i, 1); f.pasos.splice(i + d, 0, x); marcar(); pinta(); };
      $('.e-sube', li).addEventListener('click', () => mover(-1));
      $('.e-baja', li).addEventListener('click', () => mover(1));
      $('.e-quita', li).addEventListener('click', async () => {
        if (!(await confirmar({ titulo: '¿Quitar este paso?', texto: p.que, boton: 'Quitar', peligro: true }))) return;
        f.pasos.splice(+li.dataset.i, 1); marcar(); pinta();
      });
    });
    $('#agregar').addEventListener('click', () => { f.pasos.push({ clave: `${f.pasos.length + 1}_nuevo${Date.now() % 1000}`, resp: 'Roxana', que: 'Nuevo paso', plazo: 'hab 2', msg: '' }); marcar(); pinta(); $$('.e-que').pop()?.select(); });
    $('#guardar').addEventListener('click', async () => {
      if (f.pasos.some((p) => !p.que.trim())) { toast('Cada paso necesita «qué hacer».', 'error'); return; }
      f = await Datos.guardar('flujos', f, `Cambió los pasos de ${f.nombre}`); sucio = false; toast('Pasos guardados'); vistaFlujos(_, ajustes);
    });
  };
  pinta();
}

Object.assign(rutas, { casos: vistaCasos, caso: vistaCaso, flujos: vistaFlujos });
