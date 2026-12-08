// GENERADO por app-tfm/herramientas/generar-documentos.js a partir de formulario-tramites/Campos.gs.
// No editar a mano: cambiar Campos.gs y volver a correr el generador.
// doc = nombre del documento · obligatorio = el formulario lo exige · depende = solo se pide según las respuestas del cliente.
const FORMULARIO_DE_TRAMITE = {
 "visa-usa-1": "USA",
 "visa-usa-r": "USA",
 "visa-canada": "Canada",
 "eta-canada": "eTA Canada",
 "visa-china-e": "China",
 "visa-china-i": "China",
 "evisa-turquia": "Turquía",
 "evisa-rusia": "Rusia",
 "evisa-vietnam": "Vietnam",
 "evisa-indonesia": "Indonesia",
 "evisa-egipto": "Egipto",
 "evisa-india": "India",
 "eta-sudafrica": "Sudáfrica",
 "evisa-camboya": "Camboya",
 "evisa-tailandia": "Tailandia",
 "evisa-tailandia-multiple": "Tailandia",
 "T0011": "Tailandia",
 "eta-uk": "Reino Unido",
 "eta-israel": "Israel",
 "eticket-rd": "Rep. Dominicana",
 "global-entry": "Global Entry",
 "sentri": "SENTRI",
 "apec-doc": "APEC",
 "apec-full": "APEC",
 "pasaporte-3": "Pasaporte",
 "pasaporte-6": "Pasaporte",
 "pasaporte-10": "Pasaporte",
 "reporte-robo": "Extravío",
 "formato-sam": "SAM",
 "adelanto-cita": "Adelanto"
};
const DOCUMENTOS_POR_FORMULARIO = {
 "USA": [
  {
   "doc": "Pasaporte",
   "obligatorio": true,
   "depende": false,
   "nota": "Vigente y legible, con vigencia mayor a 6 meses"
  },
  {
   "doc": "Visa anterior",
   "obligatorio": true,
   "depende": true,
   "nota": ""
  },
  {
   "doc": "Otros documentos",
   "obligatorio": false,
   "depende": false,
   "nota": "Opcional: cualquier otro documento que quieras enviarnos"
  }
 ],
 "Canada": [
  {
   "doc": "INE",
   "obligatorio": true,
   "depende": false,
   "nota": ""
  },
  {
   "doc": "Pasaporte",
   "obligatorio": true,
   "depende": false,
   "nota": ""
  },
  {
   "doc": "Fotografía",
   "obligatorio": true,
   "depende": true,
   "nota": "Solo aplica para menores de 14 años"
  },
  {
   "doc": "Visa de USA (ambos lados)",
   "obligatorio": true,
   "depende": true,
   "nota": ""
  },
  {
   "doc": "Otro pasaporte (con el que se solicitó la visa de USA)",
   "obligatorio": true,
   "depende": true,
   "nota": "La hoja con los datos del pasaporte anterior, que es con el que se sacó la visa"
  },
  {
   "doc": "Acta de matrimonio",
   "obligatorio": false,
   "depende": true,
   "nota": "Opcional. Solo si estás casado(a)"
  },
  {
   "doc": "Carta de la escuela",
   "obligatorio": true,
   "depende": true,
   "nota": ""
  },
  {
   "doc": "Comprobantes de ingresos y recursos",
   "obligatorio": true,
   "depende": false,
   "nota": "Estados de cuenta bancarios de los últimos 4 meses, cheque certificado, giro bancario o inversión que cubra los gastos del viaje"
  },
  {
   "doc": "Carta de autorización para menor",
   "obligatorio": true,
   "depende": true,
   "nota": "Porque el menor viaja sin alguno de sus padres"
  },
  {
   "doc": "Otros documentos",
   "obligatorio": false,
   "depende": false,
   "nota": "Opcional: cualquier otro documento que quieras enviarnos"
  }
 ],
 "eTA Canada": [
  {
   "doc": "Pasaporte",
   "obligatorio": true,
   "depende": false,
   "nota": "La página de tu pasaporte con tu foto y tus datos. Vigente y legible"
  },
  {
   "doc": "Visa de Estados Unidos (ambos lados)",
   "obligatorio": true,
   "depende": true,
   "nota": "Es obligatorio subir ambos lados de la visa (frente y reverso)."
  },
  {
   "doc": "Otros documentos",
   "obligatorio": false,
   "depende": false,
   "nota": "Opcional: cualquier otro documento que quieras enviarnos"
  }
 ],
 "China": [
  {
   "doc": "Pasaporte",
   "obligatorio": true,
   "depende": false,
   "nota": "La hoja con tus datos y las hojas con sellos o visas. Debe tener vigencia mínima de 6 meses y al menos 2 hojas libres"
  },
  {
   "doc": "INE",
   "obligatorio": true,
   "depende": true,
   "nota": "Frente y reverso (ambos lados) en el mismo archivo"
  },
  {
   "doc": "Acta de nacimiento",
   "obligatorio": true,
   "depende": true,
   "nota": "Completa y legible"
  },
  {
   "doc": "Pasaporte de la madre",
   "obligatorio": true,
   "depende": true,
   "nota": "La hoja con sus datos y su foto"
  },
  {
   "doc": "Pasaporte del padre",
   "obligatorio": true,
   "depende": true,
   "nota": "La hoja con sus datos y su foto"
  },
  {
   "doc": "Foto digital",
   "obligatorio": true,
   "depende": false,
   "nota": "Fondo blanco, de frente, sin lentes"
  },
  {
   "doc": "Documento de la otra nacionalidad",
   "obligatorio": true,
   "depende": true,
   "nota": "El pasaporte de ese país o, si no tiene, su identificación oficial"
  },
  {
   "doc": "Tarjeta de residente en México",
   "obligatorio": true,
   "depende": true,
   "nota": "Frente y reverso, vigente"
  },
  {
   "doc": "Visa anterior",
   "obligatorio": true,
   "depende": true,
   "nota": "Debe incluir la imagen de la visa y de las páginas con los sellos de entrada y salida"
  },
  {
   "doc": "Boletos de avión completos",
   "obligatorio": true,
   "depende": true,
   "nota": "Itinerario de vuelos directo de la aerolínea, de entrada y salida de China, desde que sales de México hasta que regresas. No capturas de pantalla ni recibos de pago"
  },
  {
   "doc": "Reservas de hotel",
   "obligatorio": true,
   "depende": true,
   "nota": "De toda la estancia en China. No capturas de pantalla ni recibos de pago. Si alguna no está a tu nombre, contesta las preguntas de «Datos del viaje» y te armamos la responsiva para que quien reservó la firme"
  },
  {
   "doc": "Declaración complementaria de itinerario, firmada",
   "obligatorio": true,
   "depende": true,
   "nota": "La que armaste en «Datos del viaje», impresa y firmada. Puede ser una foto clara"
  },
  {
   "doc": "Responsiva de hotel, firmada por quien reservó",
   "obligatorio": true,
   "depende": true,
   "nota": "La que armaste en «Datos del viaje», impresa y firmada por quien reservó el hotel. Puede ser una foto clara"
  },
  {
   "doc": "Pasaporte de quien reservó el hotel",
   "obligatorio": true,
   "depende": true,
   "nota": "La hoja de su pasaporte donde viene su foto. Una foto clara de cada persona que reservó"
  },
  {
   "doc": "Carta de invitación de la empresa (firmada y sellada)",
   "obligatorio": true,
   "depende": true,
   "nota": ""
  },
  {
   "doc": "Licencia de marca de la empresa que invita",
   "obligatorio": true,
   "depende": true,
   "nota": ""
  },
  {
   "doc": "Identificación oficial china de quien firmó la carta de invitación (ambas caras)",
   "obligatorio": true,
   "depende": true,
   "nota": "Debe ser el ID chino (credencial de identidad de China) por ambos lados, no el pasaporte"
  },
  {
   "doc": "Carta de admisión (firmada y sellada)",
   "obligatorio": true,
   "depende": true,
   "nota": ""
  },
  {
   "doc": "Formulario de confirmación de ingreso de estudiantes extranjeros a China (JW201 o JW202)",
   "obligatorio": true,
   "depende": true,
   "nota": ""
  },
  {
   "doc": "Licencia de la institución",
   "obligatorio": true,
   "depende": true,
   "nota": ""
  },
  {
   "doc": "Identificación oficial china de quien firma la carta de aceptación (ambas caras)",
   "obligatorio": true,
   "depende": true,
   "nota": "Debe ser el ID chino por ambos lados, no el pasaporte"
  },
  {
   "doc": "Carta de autorización de la empresa o medio",
   "obligatorio": true,
   "depende": true,
   "nota": "Debe incluir: datos de la empresa, tu nombre y pasaporte, tu puesto, motivo y fechas de la misión periodística, indicar visa J2, datos de la organización china invitante (si aplica), respaldo de la empresa, firma y sello oficial"
  },
  {
   "doc": "Carta de autoridad china",
   "obligatorio": true,
   "depende": true,
   "nota": "Debe indicar: tu nombre, pasaporte, visa J2, medio para el que trabajas, entidad china invitante, fechas aproximadas de estancia o cobertura, además de firma, sello, contacto y fecha de emisión"
  },
  {
   "doc": "Otros documentos",
   "obligatorio": false,
   "depende": false,
   "nota": "Opcional: cualquier otro documento que quieras enviarnos"
  }
 ],
 "Tailandia": [
  {
   "doc": "Pasaporte",
   "obligatorio": true,
   "depende": false,
   "nota": "Vigente, escaneado y legible: la hoja con tus datos"
  },
  {
   "doc": "INE (o acta de nacimiento si eres menor de edad)",
   "obligatorio": true,
   "depende": false,
   "nota": "Frente y reverso en el mismo archivo"
  },
  {
   "doc": "Foto digital",
   "obligatorio": true,
   "depende": false,
   "nota": "Reciente. Fondo blanco, de frente, sin lentes"
  },
  {
   "doc": "Estados de cuenta",
   "obligatorio": true,
   "depende": false,
   "nota": "Los últimos 3 meses, con un saldo mínimo aproximado de $11,600 MXN"
  },
  {
   "doc": "Boletos de avión",
   "obligatorio": true,
   "depende": false,
   "nota": "Reserva de los vuelos desde que sales de México hasta Tailandia y de Tailandia de regreso a México"
  },
  {
   "doc": "Reservas de hotel",
   "obligatorio": true,
   "depende": true,
   "nota": ""
  },
  {
   "doc": "Otros documentos",
   "obligatorio": false,
   "depende": false,
   "nota": "Opcional: cualquier otro documento que quieras enviarnos"
  }
 ],
 "ESTA": [
  {
   "doc": "Pasaporte",
   "obligatorio": true,
   "depende": false,
   "nota": "Vigente y legible: la hoja con tus datos"
  },
  {
   "doc": "Pasaporte de la otra nacionalidad",
   "obligatorio": true,
   "depende": true,
   "nota": ""
  },
  {
   "doc": "Otros documentos",
   "obligatorio": false,
   "depende": false,
   "nota": "Opcional: cualquier otro documento que quieras enviarnos"
  }
 ],
 "SAM": [
  {
   "doc": "Pasaporte vigente del menor",
   "obligatorio": true,
   "depende": false,
   "nota": "La hoja con sus datos"
  },
  {
   "doc": "Acta de nacimiento del menor",
   "obligatorio": true,
   "depende": false,
   "nota": "Completa y legible"
  },
  {
   "doc": "Identificación oficial vigente del padre, madre o tutor que autoriza",
   "obligatorio": true,
   "depende": false,
   "nota": "Frente y reverso"
  },
  {
   "doc": "Pasaporte vigente de la persona que acompañará al menor",
   "obligatorio": true,
   "depende": true,
   "nota": ""
  },
  {
   "doc": "Otros documentos",
   "obligatorio": false,
   "depende": false,
   "nota": "Opcional: cualquier otro documento que quieras enviarnos"
  }
 ],
 "Rep. Dominicana": [
  {
   "doc": "Pasaporte",
   "obligatorio": true,
   "depende": false,
   "nota": "Vigente y legible: la hoja con tus datos"
  },
  {
   "doc": "Pasaporte de la otra nacionalidad",
   "obligatorio": true,
   "depende": true,
   "nota": ""
  },
  {
   "doc": "Otros documentos",
   "obligatorio": false,
   "depende": false,
   "nota": "Opcional: cualquier otro documento que quieras enviarnos"
  }
 ],
 "Indonesia": [
  {
   "doc": "Foto digital",
   "obligatorio": true,
   "depende": false,
   "nota": "Reciente. Formato JPEG, fondo blanco, de frente, sin lentes"
  },
  {
   "doc": "Pasaporte",
   "obligatorio": true,
   "depende": false,
   "nota": "Vigente y legible. Formato JPEG o PDF"
  },
  {
   "doc": "Boletos de avión de ida y vuelta",
   "obligatorio": false,
   "depende": false,
   "nota": "Si ya los tienes"
  },
  {
   "doc": "Otros documentos",
   "obligatorio": false,
   "depende": false,
   "nota": "Opcional: cualquier otro documento que quieras enviarnos"
  }
 ],
 "Vietnam": [
  {
   "doc": "Pasaporte",
   "obligatorio": true,
   "depende": false,
   "nota": "Vigente y legible, con vigencia mayor a 6 meses"
  },
  {
   "doc": "Foto digital",
   "obligatorio": true,
   "depende": false,
   "nota": "Reciente, tomada dentro de los últimos 6 meses"
  },
  {
   "doc": "Pasaporte de la otra nacionalidad",
   "obligatorio": true,
   "depende": true,
   "nota": ""
  },
  {
   "doc": "Otros documentos",
   "obligatorio": false,
   "depende": false,
   "nota": "Opcional: cualquier otro documento que quieras enviarnos"
  }
 ],
 "Israel": [
  {
   "doc": "Pasaporte",
   "obligatorio": true,
   "depende": false,
   "nota": "Vigente y legible, al menos 3 meses después de la fecha de llegada"
  },
  {
   "doc": "Pasaporte de la otra nacionalidad",
   "obligatorio": true,
   "depende": true,
   "nota": ""
  },
  {
   "doc": "Otros documentos",
   "obligatorio": false,
   "depende": false,
   "nota": "Opcional: cualquier otro documento que quieras enviarnos"
  }
 ],
 "Sudáfrica": [
  {
   "doc": "Pasaporte",
   "obligatorio": true,
   "depende": false,
   "nota": "Vigente y legible: la hoja con tus datos"
  },
  {
   "doc": "Pasaporte de la otra nacionalidad",
   "obligatorio": true,
   "depende": true,
   "nota": ""
  },
  {
   "doc": "Otros documentos",
   "obligatorio": false,
   "depende": false,
   "nota": "Opcional: cualquier otro documento que quieras enviarnos"
  }
 ],
 "Reino Unido": [
  {
   "doc": "Foto digital",
   "obligatorio": true,
   "depende": false,
   "nota": "Reciente. Fondo blanco, de frente, sin lentes"
  },
  {
   "doc": "Pasaporte",
   "obligatorio": true,
   "depende": false,
   "nota": "Vigente y legible: la hoja con tus datos"
  },
  {
   "doc": "Pasaporte de la otra nacionalidad",
   "obligatorio": true,
   "depende": true,
   "nota": ""
  },
  {
   "doc": "Otros documentos",
   "obligatorio": false,
   "depende": false,
   "nota": "Opcional: cualquier otro documento que quieras enviarnos"
  }
 ],
 "Turquía": [
  {
   "doc": "Pasaporte",
   "obligatorio": true,
   "depende": false,
   "nota": "Vigente y legible, con vigencia mayor a 6 meses"
  },
  {
   "doc": "Otros documentos",
   "obligatorio": false,
   "depende": false,
   "nota": "Opcional: cualquier otro documento que quieras enviarnos"
  }
 ],
 "Global Entry": [
  {
   "doc": "Pasaporte",
   "obligatorio": true,
   "depende": false,
   "nota": "Vigente y legible, con una vigencia mínima de 6 meses"
  },
  {
   "doc": "Visa de Estados Unidos (ambos lados)",
   "obligatorio": true,
   "depende": false,
   "nota": ""
  },
  {
   "doc": "Licencia de conducir vigente",
   "obligatorio": true,
   "depende": true,
   "nota": "Frente y reverso"
  },
  {
   "doc": "Licencia de conducir (si tiene)",
   "obligatorio": false,
   "depende": true,
   "nota": "Solo si ya tiene licencia. Frente y reverso"
  },
  {
   "doc": "Pasaporte de la otra nacionalidad",
   "obligatorio": true,
   "depende": true,
   "nota": ""
  },
  {
   "doc": "Otros documentos",
   "obligatorio": false,
   "depende": false,
   "nota": "Opcional: cualquier otro documento que quieras enviarnos"
  }
 ],
 "India": [
  {
   "doc": "Foto digital",
   "obligatorio": true,
   "depende": false,
   "nota": "Reciente. Fondo blanco, de frente, sin lentes"
  },
  {
   "doc": "Pasaporte",
   "obligatorio": true,
   "depende": false,
   "nota": "Vigente y legible: la hoja con tus datos"
  },
  {
   "doc": "Pasaporte de la otra nacionalidad",
   "obligatorio": true,
   "depende": true,
   "nota": ""
  },
  {
   "doc": "Otros documentos",
   "obligatorio": false,
   "depende": false,
   "nota": "Opcional: cualquier otro documento que quieras enviarnos"
  }
 ],
 "Extravío": [
  {
   "doc": "Copia o foto del documento",
   "obligatorio": false,
   "depende": true,
   "nota": ""
  },
  {
   "doc": "Identificación oficial vigente de la madre, el padre o el tutor",
   "obligatorio": true,
   "depende": true,
   "nota": "Frente y reverso"
  },
  {
   "doc": "Otros documentos",
   "obligatorio": false,
   "depende": false,
   "nota": "Opcional: cualquier otro documento que quieras enviarnos"
  }
 ],
 "Rusia": [
  {
   "doc": "Pasaporte",
   "obligatorio": true,
   "depende": false,
   "nota": "Vigente y legible, con vigencia mayor a 6 meses"
  },
  {
   "doc": "Foto digital",
   "obligatorio": true,
   "depende": false,
   "nota": "Reciente, tomada dentro de los últimos 6 meses"
  },
  {
   "doc": "Pasaporte de la otra nacionalidad",
   "obligatorio": true,
   "depende": true,
   "nota": ""
  },
  {
   "doc": "Otros documentos",
   "obligatorio": false,
   "depende": false,
   "nota": "Opcional: cualquier otro documento que quieras enviarnos"
  }
 ],
 "Camboya": [
  {
   "doc": "Pasaporte",
   "obligatorio": true,
   "depende": false,
   "nota": "Vigente y legible: la hoja con tus datos"
  },
  {
   "doc": "Pasaporte de la otra nacionalidad",
   "obligatorio": true,
   "depende": true,
   "nota": ""
  },
  {
   "doc": "Otros documentos",
   "obligatorio": false,
   "depende": false,
   "nota": "Opcional: cualquier otro documento que quieras enviarnos"
  }
 ],
 "Pasaporte": [
  {
   "doc": "Pasaporte anterior",
   "obligatorio": true,
   "depende": true,
   "nota": "La hoja con tus datos"
  },
  {
   "doc": "Otros documentos",
   "obligatorio": false,
   "depende": false,
   "nota": "Opcional: cualquier otro documento que quieras enviarnos"
  }
 ],
 "SENTRI": [
  {
   "doc": "Pasaporte",
   "obligatorio": true,
   "depende": false,
   "nota": "Vigente y legible, con una vigencia mínima de 6 meses"
  },
  {
   "doc": "Visa de Estados Unidos (ambos lados)",
   "obligatorio": true,
   "depende": false,
   "nota": ""
  },
  {
   "doc": "Licencia de conducir vigente",
   "obligatorio": true,
   "depende": true,
   "nota": "Frente y reverso"
  },
  {
   "doc": "Licencia de conducir (si tiene)",
   "obligatorio": false,
   "depende": true,
   "nota": "Solo si ya tiene licencia. Frente y reverso"
  },
  {
   "doc": "Pasaporte de la otra nacionalidad",
   "obligatorio": true,
   "depende": true,
   "nota": ""
  },
  {
   "doc": "Otros documentos",
   "obligatorio": false,
   "depende": false,
   "nota": "Opcional: cualquier otro documento que quieras enviarnos"
  }
 ],
 "Egipto": [
  {
   "doc": "Pasaporte",
   "obligatorio": true,
   "depende": false,
   "nota": "Vigente por al menos 6 meses y legible: la hoja con tus datos"
  },
  {
   "doc": "Foto digital",
   "obligatorio": true,
   "depende": false,
   "nota": "Reciente. Fondo blanco, de frente, sin lentes"
  },
  {
   "doc": "Pasaporte de la otra nacionalidad",
   "obligatorio": true,
   "depende": true,
   "nota": ""
  },
  {
   "doc": "Otros documentos",
   "obligatorio": false,
   "depende": false,
   "nota": "Opcional: cualquier otro documento que quieras enviarnos"
  }
 ],
 "APEC": [
  {
   "doc": "Pasaporte",
   "obligatorio": true,
   "depende": false,
   "nota": "Pasaporte mexicano vigente y legible: la hoja con tus datos"
  },
  {
   "doc": "Foto digital",
   "obligatorio": true,
   "depende": false,
   "nota": "Reciente. Fondo blanco, de frente, sin lentes"
  },
  {
   "doc": "Pasaporte de la otra nacionalidad",
   "obligatorio": true,
   "depende": true,
   "nota": ""
  },
  {
   "doc": "Carta de la empresa que justifica la tarjeta",
   "obligatorio": true,
   "depende": true,
   "nota": "En hoja membretada, firmada por el dueño o el representante legal"
  },
  {
   "doc": "Oficio de la dependencia que justifica la tarjeta",
   "obligatorio": true,
   "depende": true,
   "nota": ""
  },
  {
   "doc": "Comprobantes de viajes de negocios recientes",
   "obligatorio": false,
   "depende": false,
   "nota": "Opcional, pero ayuda: al menos 2 viajes (boletos, pases de abordar o sellos)"
  },
  {
   "doc": "Otros documentos",
   "obligatorio": false,
   "depende": false,
   "nota": "Opcional: cualquier otro documento que quieras enviarnos"
  }
 ],
 "Adelanto": []
};
