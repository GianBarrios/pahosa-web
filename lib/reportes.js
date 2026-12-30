// Reportes de la Reportería: de qué tabla sale cada uno y qué columnas lleva su Excel.
// Para agregar un formato nuevo basta con sumarlo a REPORTES.
import { supabase } from './supabase';
import { traerTodo } from './traerTodo';
import { ITEMS_LIMPIEZA, ITEMS_SALA } from './revisiones';
import { COLUMNAS as COLS_ACTIVACION, estadoDe as estadoActivacion } from './activaciones';
import { estadoVisible } from './prestamos';

const HEADERS_BAJAS = [
  'ACTIVO', 'AREA', 'FECHA', 'ESTADO BAJA',
  'COD. RESPONSABLE', 'RESPONSABLE', 'COD EMPRESA', 'EMPRESA',
  'PUESTO', 'AREA LABORAL', 'DESCRIPCIÓN EQUIPO',
  'PROCESADOR', 'RAM', 'MARCA', 'MODELO', 'SERIE', 'TARJETA MADRE',
  'SISTEMA OPERATIVO', 'DISCO USADO', 'DISCO LIBRE',
  'FALLA', 'CAUSA', 'SOLUCIÓN', 'OBSERVACIONES',
  'EVALUADOR', 'GESTOR ACTIVOS', 'GERENTE DE AREA', 'COD GERENTE', 'PUESTO GERENTE',
  'TICKET BAJA', 'TIPO',
];

const HEADERS_INV = [
  'N°', 'Activo', 'Localidad', 'Fecha', 'Técnico', 'Ubicación',
  'Responsable Activo', 'Empresa', 'Orden C', 'Estado', 'Garantía',
  'Tipo', 'Marca', 'Modelo', 'Serie',
  'Host', 'MAC', 'IP',
  'Almacenamiento', 'RAM', 'Arquitectura', 'Familia', 'Generación/SKU', 'Frecuencia',
  'Observaciones',
];

const HEADERS_AC = [
  'N°', 'Activo', 'Responsable', 'Empresa', 'Unidad de Negocio',
  'Ubicación', 'Año de Servicio', 'Marca', 'Capacidad (BTU)',
  'Refrigerante', 'Refrigerante (grs)', 'Cultivo', 'Área',
];

const HEADERS_ANTENAS = [
  'N°', 'Nombre', 'Tipo', 'Modelo', 'IP', 'Ubicación',
];

const HEADERS_UPS = [
  'N°', 'Activo', 'Nombre', 'Serie', 'Antigüedad', 'Estado',
];

const HEADERS_IMP = [
  'N°', 'Activo', 'Empresa', 'Ubicación', 'Modelo', 'Serie',
  'IP', 'Modelo Tóner', 'Estado',
];

const HEADERS_ENERGIA = [
  'N°', 'Fecha', 'Localidad / Finca',
  'Inicio Corte', 'Fin Corte', 'Minutos Corte Energía',
  'Servidores Apagados', 'Inicio Apagado', 'Fin Apagado', 'Minutos Corte Red',
];


function bajaAFila(reg) {
  const d = reg.diagnostico || {};
  const b = reg.bajas       || {};

  const fechaCreacion = reg.created_at
    ? new Date(reg.created_at).toLocaleDateString('es-GT', { day:'2-digit', month:'2-digit', year:'numeric' })
    : '';

  // "Marca y Modelo" se captura hoy como un solo campo de texto; se separa
  // de forma heurística: la primera palabra como marca, el resto como modelo.
  const marcaModelo = (d.marcaModelo || '').trim();
  const espacio = marcaModelo.indexOf(' ');
  const marca  = espacio === -1 ? marcaModelo : marcaModelo.slice(0, espacio);
  const modelo = espacio === -1 ? ''          : marcaModelo.slice(espacio + 1);

  return [
    d.codigoActivo      || '',
    '', // Área (ubicación física del equipo) — aún no se captura en el formulario
    b.fechaBaja         || fechaCreacion,
    reg.estado          || 'Pendiente de firmar',
    d.codigo            || '',
    d.nombre            || '',
    b.numCompania       || '',
    d.empresa           || '',
    d.puesto            || '',
    d.area              || '',
    d.equipo            || '',
    d.procesador        || '',
    d.memoriaRam        || '',
    marca,
    modelo,
    '', // Serie — aún no se captura en el formulario
    d.tarjetaMadre      || '',
    d.sistemaOperativo  || '',
    d.discoUsado        || '',
    d.discoLibre        || '',
    d.descripcionFalla  || '',
    d.causaFalla        || '',
    d.solucion          || '',
    d.observaciones     || '',
    '', // Evaluador — aún no se captura en el formulario
    '', // Gestor Activos — aún no se captura en el formulario
    '', // Gerente de Área — aún no se captura en el formulario
    '', // Cod Gerente — aún no se captura en el formulario
    '', // Puesto Gerente — aún no se captura en el formulario
    '', // Ticket Baja — aún no se captura en el formulario
    '', // Tipo — aún no se captura en el formulario
  ];
}

function equipoAFila(eq, seq) {
  return [
    String(seq).padStart(4, '0'),
    eq.activo             || '',
    eq.localidad          || '',
    eq.fecha              || '',
    eq.tecnico_nombre     || '',
    eq.ubicacion          || '',
    eq.responsable_activo || '',
    eq.empresa            || '',
    eq.orden_c            || '',
    eq.estado             || '',
    eq.garantia           || '',
    eq.tipo               || '',
    eq.marca              || '',
    eq.modelo             || '',
    eq.serie              || '',
    eq.host               || '',
    eq.mac                || '',
    eq.ip                 || '',
    eq.almacenamiento     || '',
    eq.ram                || '',
    eq.arq                || '',
    eq.familia            || '',
    eq.generacion_sku     || '',
    eq.frec               || '',
    eq.otros              || '',
  ];
}

function acAFila(r, seq) {
  return [
    String(seq).padStart(4, '0'),
    r.activo          || '',
    r.responsable     || '',
    r.empresa         || '',
    r.unidad_negocio  || '',
    r.ubicacion       || '',
    r.anio_servicio   || '',
    r.marca           || '',
    r.capacidad       || '',
    r.refrigerante    || '',
    String(r.refrigerante_grs || ''),
    r.cultivo         || '',
    r.area            || '',
  ];
}

function antenaAFila(r, seq) {
  return [
    String(seq).padStart(4, '0'),
    r.nombre    || '',
    r.tipo      || '',
    r.modelo    || '',
    r.ip        || '',
    r.ubicacion || '',
  ];
}

function upsAFila(r, seq) {
  return [
    String(seq).padStart(4, '0'),
    r.activo     || '',
    r.nombre     || '',
    r.serie      || '',
    r.antiguedad || '',
    r.estado     || '',
  ];
}

function impresoraAFila(r, seq) {
  return [
    String(seq).padStart(4, '0'),
    r.activo       || '',
    r.empresa      || '',
    r.ubicacion    || '',
    r.modelo       || '',
    r.serie        || '',
    r.ip           || '',
    r.modelo_toner || '',
    r.estado       || '',
  ];
}

function energiaAFila(r, seq) {
  return [
    String(seq).padStart(4, '0'),
    r.fecha             || '',
    r.localidad         || '',
    r.inicio_corte      || '',
    r.fin_corte         || '',
    r.minutos_corte_energia != null ? String(r.minutos_corte_energia) : '',
    r.servidores_apagados ? 'Sí' : 'No',
    r.inicio_apagado    || '',
    r.fin_apagado       || '',
    r.minutos_corte_red != null ? String(r.minutos_corte_red) : '',
  ];
}

// ── Columnas de los demás formatos ────────────────────────────────────────────
// Cada columna es [título, valor(registro, contexto, renglón)], o [título, 'campo'].

const dos = n => String(n).padStart(2, '0');
const isoLocal = d => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
const siNo = v => (v === true ? 'Sí' : v === false ? 'No' : '');
const lista = v => (Array.isArray(v) ? v.filter(Boolean).join(', ') : v || '');
const numero = v => (v === '' || v == null || Number.isNaN(Number(v)) ? v ?? '' : Number(v));

/** Día en formato 31/12/2026. Una fecha sin hora no se convierte de zona horaria. */
function dia(v) {
  if (!v) return '';
  const solo = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
  if (solo) return `${solo[3]}/${solo[2]}/${solo[1]}`;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? String(v) : `${dos(d.getDate())}/${dos(d.getMonth() + 1)}/${d.getFullYear()}`;
}
const fecha = campo => r => dia(r[campo]);

const REGISTRADO  = ['Registrado', fecha('created_at')];
const TECNICO     = ['Técnico', (r, c) => r.tecnico_nombre || c.nombres[r.tecnico_id] || ''];
const COMENTARIOS = ['Seguimiento', (r, c) => (c.comentarios[r.id] || []).map(x => `${dia(x.created_at)}: ${x.comentario}`).join('\n')];
const CASO        = r => (r.estado === 'cerrado' ? 'Cerrado' : 'Abierto');
const revision = items => [
  REGISTRADO, ['Fecha', fecha('fecha')], ['Técnico', 'tecnico'], ['Finca', 'finca'], ['Atiende', 'nombre_atiende'],
  ...items.map(i => [i.label, r => siNo(r.checklist?.[i.key])]),
  ['Observaciones', 'observaciones'],
];

const DANOS = { garantia: 'Garantía', equipo_quemado: 'Equipo quemado' };
const PROGRAMAS_ENTREGA = [
  ['Dominio', 'dominio'], ['Correo', 'correo'], ['Drivers', 'drivers'], ['SO actualizado', 'so_actualizado'],
  ['Usuario administrador', 'usuario_admin'], ['Usuario soporte', 'usuario_soporte'], ['Software de inventario', 'software_inventario'],
  ['Antivirus', 'antivirus'], ['Cifrado', 'cifrado'], ['Adobe Reader', 'adobe_reader'], ['TeamViewer', 'team_viewer'],
  ['Backup', 'backup'], ['Impresoras', 'impresoras'], ['Team Mate', 'team_mate'], ['Office', 'office'],
];
const ENTREGA = [
  ['Colaborador', 'nombre_colaborador'], ['Lugar y fecha', 'lugar_fecha'], ['Localidad', 'localidad'], ['Empresa', 'empresa'],
  ['Activo', 'no_activo'], ['Marca', 'marca'], ['Modelo', 'modelo'], ['Serie', 'no_serie'],
  ['Arquitectura', 'procesador_arquitectura'], ['Familia', 'procesador_familia'], ['Generación', 'procesador_generacion'], ['Frecuencia', 'procesador_frecuencia'],
  ['Disco duro', 'disco_duro'], ['RAM', 'memoria_ram'], ['Sistema operativo', 'software_so'], ['Orden de compra', 'no_orden_compra'],
  ['Estado físico', 'estado_fisico'], ['Detalle del estado', 'estado_fisico_entrega'],
];

/** Una hoja de Excel. renglones: r => lista, cuando un registro ocupa varias filas (sus equipos o artículos). */
function hoja(nombre, tabla, columnas, { renglones, ...resto } = {}) {
  const valor = ([, v], r, c, x) => (typeof v === 'function' ? v(r, c, x) : r[v]) ?? '';
  return {
    nombre, tabla, campos: '*', ...resto,
    encabezados: ['N°', ...columnas.map(([t]) => t)],
    filas: (regs, c) => regs.flatMap((r, i) => {
      const partes = renglones ? renglones(r) || [] : [null];
      return (partes.length ? partes : [{}]).map(x => [String(i + 1).padStart(4, '0'), ...columnas.map(col => valor(col, r, c, x))]);
    }),
  };
}
/** Hojas que ya existían: conservan sus columnas tal como estaban. */
const hojaFija = (nombre, tabla, encabezados, fila, resto = {}) =>
  ({ nombre, tabla, campos: '*', encabezados, filas: regs => regs.map((r, i) => fila(r, i + 1)), ...resto });

// campoFecha: por cuál fecha se filtra el período (si no se indica, cuándo se registró).
// sinPeriodo: muestra cómo está hoy, no lo que se hizo en un período.
export const REPORTES = [
  { grupo: 'Formatos', titulo: 'Bajas de Activos', archivo: 'Reporte_Bajas', detalle: 'Diagnóstico, motivo, documentación y estado.',
    hojas: [hojaFija('Bajas', 'registros', HEADERS_BAJAS, bajaAFila, { campos: 'id, created_at, estado, diagnostico, bajas' })] },
  { grupo: 'Formatos', titulo: 'Entrega de Equipo', archivo: 'Reporte_Entregas', detalle: 'Colaborador, equipo, características y programas instalados.',
    hojas: [hoja('Entregas', 'entregas', [REGISTRADO, TECNICO, ...ENTREGA, ...PROGRAMAS_ENTREGA.map(([t, k]) => [t, r => siNo(r[k])]), ['Observaciones', 'observaciones']],
      { campos: ['id, created_at, tecnico_id, observaciones', ...ENTREGA.map(c => c[1]), ...PROGRAMAS_ENTREGA.map(c => c[1])].join(', ') })] },
  { grupo: 'Formatos', titulo: 'Préstamo de Equipo', archivo: 'Reporte_Prestamos', detalle: 'Quién lo tiene, fechas de entrega y devolución, y los vencidos.',
    hojas: [hoja('Préstamos', 'prestamos_equipo', [
      REGISTRADO, TECNICO, ['Estado', (r, c) => estadoVisible(r, c.hoy)], ['Equipo solicitado', 'solicitud'], ['Activo', 'codigo_activo'],
      ['Cód. colaborador', 'codigo_colaborador'], ['Colaborador', 'nombre_colaborador'], ['Puesto', 'puesto'], ['Área', 'area'], ['Empresa', 'empresa'],
      ['Lugar de trabajo', 'lugar_trabajo'], ['Correo', 'correo'], ['Jefe inmediato', 'jefe_inmediato'], ['Ticket', 'ticket'], ['Motivo', 'motivo'],
      ['Técnico que entrega', 'tecnico_entrega'], ['Fecha de entrega', fecha('fecha_entrega')], ['Devolución acordada', fecha('fecha_devolucion')],
      ['Devuelto el', fecha('devuelto_el')], ['Observaciones', 'observaciones'],
    ], { campos: 'id, created_at, tecnico_id, tecnico_nombre, estado, solicitud, codigo_activo, codigo_colaborador, nombre_colaborador, puesto, area, empresa, lugar_trabajo, correo, jefe_inmediato, ticket, motivo, tecnico_entrega, fecha_entrega, fecha_devolucion, devuelto_el, observaciones' })] },
  { grupo: 'Formatos', titulo: 'Traslado de Activos', archivo: 'Reporte_Traslados', detalle: 'Quién entrega, quién recibe, ubicación y autorizaciones.',
    hojas: [hoja('Traslados', 'traslados_activos', [
      REGISTRADO, TECNICO, ['Estado', 'estado'], ['Fecha', fecha('fecha')], ['Activo', 'codigo_activo'], ['Descripción', 'descripcion'],
      ['Compañía', 'compania'], ['N° compañía', 'no_compania'], ['Motivo cambio de responsable', 'motivo_responsable'], ['Cambio de ubicación', 'ubicacion'], ['Tiempo de préstamo', 'tiempo_prestamo'],
      ['Entrega', 'entrega_nombre'], ['Cód. entrega', 'entrega_codigo'], ['Unidad que entrega', 'entrega_unidad'], ['Cód. unidad entrega', 'entrega_codigo_unidad'],
      ['Recibe', 'recibe_nombre'], ['Cód. recibe', 'recibe_codigo'], ['Unidad que recibe', 'recibe_unidad'], ['Cód. unidad recibe', 'recibe_codigo_unidad'],
      ['Autoriza envío', 'envia_autoriza'], ['Puesto autoriza envío', 'envia_puesto'], ['Gestor que envía', 'envia_gestor'],
      ['Autoriza recepción', 'recibe_autoriza'], ['Puesto autoriza recepción', 'recibe_puesto'], ['Gestor que recibe', 'recibe_gestor'],
    ], { campos: 'id, created_at, tecnico_id, tecnico_nombre, estado, fecha, codigo_activo, descripcion, compania, no_compania, motivo_responsable, ubicacion, tiempo_prestamo, entrega_nombre, entrega_codigo, entrega_unidad, entrega_codigo_unidad, recibe_nombre, recibe_codigo, recibe_unidad, recibe_codigo_unidad, envia_autoriza, envia_puesto, envia_gestor, recibe_autoriza, recibe_puesto, recibe_gestor' })] },
  { grupo: 'Formatos', titulo: 'Diagnóstico Técnico', archivo: 'Reporte_Diagnosticos', detalle: 'Equipo, responsable, falla, causa y solución.',
    hojas: [hoja('Diagnósticos', 'diagnosticos_tecnicos', [
      REGISTRADO, TECNICO, ['Estado', 'estado'], ['Fecha', fecha('fecha')], ['Activo', 'codigo_activo'], ['Equipo', 'equipo'], ['Marca y modelo', 'marca_modelo'],
      ['Procesador', 'procesador'], ['RAM', 'memoria_ram'], ['Tarjeta madre', 'tarjeta_madre'], ['Sistema operativo', 'sistema_operativo'], ['Disco usado', 'disco_usado'], ['Disco libre', 'disco_libre'],
      ['Cód. responsable', 'codigo_empleado'], ['Responsable del equipo', 'nombre'], ['Empresa', 'empresa'], ['Puesto', 'puesto'], ['Área', 'area'],
      ['Falla', 'descripcion_falla'], ['Causa', 'causa_falla'], ['Solución', 'solucion'], ['Observaciones', 'observaciones'],
      ['Evaluador', 'evaluador'], ['Responsable que firma', 'responsable'], ['Gestor de activos', 'gestor'],
    ], { campos: 'id, created_at, tecnico_id, tecnico_nombre, estado, fecha, codigo_activo, equipo, marca_modelo, procesador, memoria_ram, tarjeta_madre, sistema_operativo, disco_usado, disco_libre, codigo_empleado, nombre, empresa, puesto, area, descripcion_falla, causa_falla, solucion, observaciones, evaluador, responsable, gestor' })] },
  { grupo: 'Formatos', titulo: 'Eliminación de Información', archivo: 'Reporte_Eliminacion', detalle: 'Equipo, motivo, tipo de eliminación y las que faltan por realizar.',
    hojas: [hoja('Eliminación', 'eliminacion_informacion', [
      REGISTRADO, TECNICO, ['Estado', 'estado'], ['Fecha', fecha('fecha')], ['Activo', 'codigo_activo'], ['Tipo de activo', 'tipo_activo'],
      ['Marca', 'marca'], ['Modelo', 'modelo'], ['Serie', 'numero_serie'], ['Motivo', 'motivo'], ['Otro motivo', 'motivo_otro'],
      ['Tipo de eliminación', r => lista(r.tipos)], ['Otro tipo', 'tipo_otro'],
      ['Viene de una baja', r => (r.baja_id ? 'Sí' : 'No')], ['Elaborado por', 'elaborado_por'], ['Observaciones', 'observaciones'],
    ], { campos: 'id, created_at, tecnico_id, tecnico_nombre, estado, fecha, codigo_activo, tipo_activo, marca, modelo, numero_serie, motivo, motivo_otro, tipos, tipo_otro, baja_id, elaborado_por, observaciones' })] },
  { grupo: 'Formatos', titulo: 'Activación de Office', archivo: 'Reporte_Activaciones_Office', detalle: 'Usuario, producto, equipo, cuenta contable y autorización.',
    hojas: [hoja('Activaciones Office', 'activaciones_office', [
      REGISTRADO, TECNICO, ['Estado', estadoActivacion],
      ...COLS_ACTIVACION.map(([campo, titulo]) => [titulo, campo.startsWith('fecha') ? fecha(campo) : campo]),
    ])] },

  { grupo: 'Reciclaje', titulo: 'Envío Desechos Informáticos', archivo: 'Reporte_Desechos_Informaticos', detalle: 'Una fila por cada equipo enviado en las actas.',
    hojas: [hoja('Desechos informáticos', 'reciclaje', [
      REGISTRADO, TECNICO, ['Fecha', fecha('fecha')], ['Empresa destino', 'destinatario_empresa'], ['Dirección', 'destinatario_direccion'], ['Destinatario', 'destinatario_nombre'],
      ['Recibido por', 'recibido_por'], ['Motivos', r => lista(r.motivos)], ['Otro motivo', 'motivo_envio'],
      ['Cantidad', (r, c, x) => numero(x.cantidad)], ['U.M.', (r, c, x) => x.um], ['Código', (r, c, x) => x.codigo || x.codigoActivo], ['Serie', (r, c, x) => x.noSerie], ['Descripción', (r, c, x) => x.descripcion],
      ['Observaciones', 'observaciones'],
    ], { renglones: r => r.equipos })] },
  { grupo: 'Reciclaje', titulo: 'Control de Desechos Ordinarios', archivo: 'Reporte_Desechos_Ordinarios', detalle: 'Una fila por cada registro, con sus cantidades por tipo de desecho.',
    hojas: [hoja('Desechos ordinarios', 'control_desechos', [
      REGISTRADO, TECNICO, ['Empresa', 'empresa'], ['Área', 'area'], ['Fecha', (r, c, x) => dia(x.fecha)], ['Descripción', (r, c, x) => x.descripcion],
      ...[['Orgánico', 'organico'], ['Papel y cartón', 'papelCarton'], ['Plástico', 'plastico'], ['Metal', 'metal'], ['Vidrio', 'vidrio'], ['Inorgánico', 'inorganico']].map(([t, k]) => [t, (r, c, x) => numero(x[k])]),
      ['Tipo de manejo', (r, c, x) => x.tipoManejo], ['Disposición final', (r, c, x) => x.disposicionFinal],
      ['Responsable', 'responsable'], ['Revisó', 'reviso'], ['Observaciones', 'observaciones'],
    ], { renglones: r => r.registros })] },

  { grupo: 'Informes', titulo: 'Sala de Reuniones', archivo: 'Reporte_Sala_Reuniones', detalle: 'Resultado de cada punto revisado en la sala.',
    hojas: [hoja('Sala de reuniones', 'sala_reuniones', revision(ITEMS_SALA))] },
  { grupo: 'Informes', titulo: 'Limpieza Gabinetes', archivo: 'Reporte_Limpieza_Gabinetes', detalle: 'Resultado de cada punto revisado en el gabinete.',
    hojas: [hoja('Limpieza gabinetes', 'limpieza_biometricos', revision(ITEMS_LIMPIEZA))] },

  { grupo: 'Seguimiento', titulo: 'Incidencias de Energía Eléctrica', archivo: 'Reporte_Incidencias_Energia', detalle: 'Localidad, duración del corte, servidores afectados y tiempos de red.',
    hojas: [hojaFija('Energía Eléctrica', 'incidencias_energia', HEADERS_ENERGIA, energiaAFila, { orden: 'fecha' })] },
  { grupo: 'Seguimiento', titulo: 'Incidencias de Red y Equipos', archivo: 'Reporte_Incidencias', detalle: '5 hojas: Red, Equipos, Aires, UPS e Impresoras, con el seguimiento de cada caso.',
    hojas: [
      hoja('Inc. Red', 'incidencias_red', [
        REGISTRADO, TECNICO, ['Estado', CASO], ['Enlace', r => (r.tipo ? r.tipo[0].toUpperCase() + r.tipo.slice(1) : '')], ['Ticket', 'numero_ticket'],
        ['Fecha inicio', fecha('fecha_inicio')], ['Hora inicio', 'hora_inicio'], ['Fecha fin', fecha('fecha_fin')], ['Hora fin', 'hora_fin'], COMENTARIOS,
      ], { comentarios: 'comentarios_red' }),
      hoja('Inc. Equipos', 'incidencias_equipos', [
        REGISTRADO, TECNICO, ['Estado', CASO], ['Fecha', fecha('fecha')], ['Equipo', r => (r.equipo || '').toUpperCase()], ['Activo', 'numero_activo'],
        ['Tipo de daño', r => DANOS[r.tipo_dano] || r.tipo_dano], ['Falla', 'detalle_falla'], ['Fecha fin', fecha('fecha_fin')], ['Cómo se resolvió', 'comentario_fin'], COMENTARIOS,
      ], { comentarios: 'comentarios_equipo' }),
      hoja('Inc. Aires', 'incidencias_ac', [
        REGISTRADO, TECNICO, ['Estado', CASO], ['Fecha', fecha('fecha')], ['Ticket', 'numero_ticket'], ['Activo', 'codigo_activo'], ['Ubicación', 'ubicacion'], ['Área', 'area'],
        ['Capacidad (BTU)', 'capacidad'], ['Falla', 'comentarios'], ['Fecha fin', fecha('fecha_fin')], COMENTARIOS,
      ], { comentarios: 'comentarios_ac' }),
      hoja('Inc. UPS', 'incidencias_ups', [
        REGISTRADO, TECNICO, ['Estado', CASO], ['Fecha', fecha('fecha')], ['UPS', 'ups_nombre'], ['Serie', 'ups_serie'], ['Falla', 'comentarios'], ['Fecha fin', fecha('fecha_fin')], COMENTARIOS,
      ], { comentarios: 'comentarios_ups' }),
      hoja('Inc. Impresoras', 'incidencias_impresoras', [
        REGISTRADO, TECNICO, ['Estado', CASO], ['Fecha', fecha('fecha')], ['Modelo', 'impresora_modelo'], ['Activo', 'impresora_activo'], ['Falla', 'comentarios'], ['Fecha fin', fecha('fecha_fin')], COMENTARIOS,
      ], { comentarios: 'comentarios_impresora' }),
    ] },
  { grupo: 'Seguimiento', titulo: 'Escalamientos', archivo: 'Reporte_Escalamientos', detalle: 'Prioridad, servicio afectado, pruebas realizadas y estado.',
    hojas: [hoja('Escalamientos', 'escalamientos', [
      REGISTRADO, TECNICO, ['Estado', 'estado'], ['Prioridad', 'prioridad'], ['Sede', 'sede'], ['Ticket', 'ticket'], ['Fecha', fecha('fecha')], ['Hora', 'hora_escalamiento'],
      ['Tipo de requerimiento', 'tipo_requerimiento'], ['Técnico asignado', 'tecnico_asignado'], ['Teléfono', 'telefono'], ['Área afectada', 'area_afectada'],
      ['Equipo afectado', 'equipo_afectado'], ['IP', 'ip_equipo'], ['Servicio afectado', 'servicio_afectado'], ['Descripción', 'descripcion'], ['Pruebas realizadas', 'pruebas'],
    ])] },
  { grupo: 'Seguimiento', titulo: 'Mantenimientos', archivo: 'Reporte_Mantenimientos', detalle: 'Computadoras, aires, UPS e impresoras. El período usa la fecha del mantenimiento.',
    hojas: [hoja('Mantenimientos', 'mantenimientos', [
      ['Fecha', fecha('fecha')], ['Tipo', 'tipo'], ['Equipo', r => (Array.isArray(r.equipos) && r.equipos.length ? lista(r.equipos) : r.equipo)], ['Ubicación', 'finca'],
      ['Cantidad', 'cantidad'], ['Costo', r => numero(r.costo)], ['Refrigerante (grs)', r => numero(r.gramos_refrigerante)], ['Estado', 'estado'],
      ['Técnico asignado', 'tecnico_asignado'], ['Descripción', 'descripcion'], ['Observaciones', 'observaciones'], TECNICO, REGISTRADO,
    ], { campoFecha: 'fecha', orden: 'fecha' })] },
  { grupo: 'Seguimiento', titulo: 'Requerimientos', archivo: 'Reporte_Requerimientos', detalle: '2 hojas: equipo y tóner. Una fila por cada artículo solicitado.',
    hojas: [
      hoja('Requerimientos', 'requerimientos', [
        REGISTRADO, TECNICO, ['Estado', r => (r.estado === 'completado' ? 'Completado' : 'Pendiente')], ['Fecha', fecha('fecha')], ['N° requerimiento', 'numero_requerimiento'], ['Autoriza', 'nombre_autoriza'],
        ['Artículo', (r, c, x) => x.tipo || r.tipo], ['Cód. artículo', (r, c, x) => x.codigo_articulo], ['Categoría', (r, c, x) => x.categoria], ['Cantidad', (r, c, x) => numero(x.cantidad ?? 1)],
        ['Responsable', (r, c, x) => x.nombre_responsable], ['Cód. responsable', (r, c, x) => x.codigo_responsable], ['Unidad de negocio', (r, c, x) => x.unidad_negocio],
        ['Activo principal', (r, c, x) => x.codigo_principal], ['Activo secundario', (r, c, x) => x.codigo_secundario],
      // Las solicitudes de antes traían un solo artículo, en las columnas del registro
      ], { renglones: r => (r.items?.length ? r.items : [{ ...r, cantidad: 1, codigo_principal: r.codigo_activo_principal, codigo_secundario: r.codigo_activo_secundario }]) }),
      hoja('Req. Tóner', 'requerimientos_toner', [
        REGISTRADO, TECNICO, ['Estado', r => (r.estado === 'completado' ? 'Completado' : 'Pendiente de recibir')], ['Fecha', fecha('fecha')],
        ['Impresora', (r, c, x) => x.modelo], ['Activo', (r, c, x) => x.activo], ['Empresa', (r, c, x) => x.empresa], ['Modelo tóner', (r, c, x) => x.modelo_toner], ['Cantidad', (r, c, x) => numero(x.cantidad)],
        ['N° de caso', (r, c, x) => x.numero_caso], ['Recibido el', (r, c, x) => dia(x.fecha_recepcion)],
      ], { renglones: r => r.items }),
    ] },
  { grupo: 'Seguimiento', titulo: 'Proyectos', archivo: 'Reporte_Proyectos', detalle: 'Avance, fechas, estado y notas de todos los proyectos.', sinPeriodo: true,
    hojas: [hoja('Proyectos', 'proyectos', [
      ['Proyecto', 'nombre'], ['Estado', 'estado'], ['Avance (%)', r => numero(r.porcentaje_avance)], ['Área', 'area'], ['Inicio', fecha('fecha_inicio')], ['Fin', fecha('fecha_fin')],
      ['Notas', r => (Array.isArray(r.notas) ? r.notas : []).map(n => `${dia(n.fecha)}: ${n.texto}`).join('\n')], TECNICO, REGISTRADO,
    ])] },

  { grupo: 'Inventario', titulo: 'Inventario de Equipos', archivo: 'Reporte_Inventario', detalle: '5 hojas: Cómputo, Aire Acondicionado, Antenas, UPS e Impresoras.', sinPeriodo: true,
    hojas: [
      hojaFija('Cómputo', 'inventario', HEADERS_INV, equipoAFila),
      hojaFija('Aire Acondicionado', 'inventario_ac', HEADERS_AC, acAFila),
      hojaFija('Antenas', 'inventario_antenas', HEADERS_ANTENAS, antenaAFila),
      hojaFija('UPS', 'ups', HEADERS_UPS, upsAFila),
      hojaFija('Impresoras', 'impresoras', HEADERS_IMP, impresoraAFila),
    ] },
];
export const GRUPOS = [...new Set(REPORTES.map(r => r.grupo))];

// ── Lectura ───────────────────────────────────────────────────────────────────

const filtroDe = (reporte, h, rango) => q => {
  if (!rango || reporte.sinPeriodo) return q;
  const campo = h.campoFecha || 'created_at';
  const v = d => (h.campoFecha ? isoLocal(d) : d.toISOString());
  return q.gte(campo, v(rango.desde)).lt(campo, v(rango.hasta));
};

/** Hace las tareas de a pocas a la vez, para no saturar la conexión. */
async function dePocas(tareas, cuantas = 6) {
  const listas = [];
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(cuantas, tareas.length) }, async () => {
    while (i < tareas.length) { const n = i; i += 1; listas[n] = await tareas[n](); }
  }));
  return listas;
}

/** { archivo: [registros de cada hoja] }, sin descargar los datos. null donde no se pudo contar. */
export async function contarReportes(rango) {
  const tareas = REPORTES.flatMap(rep => rep.hojas.map(h => async () => {
    const { count, error } = await filtroDe(rep, h, rango)(supabase.from(h.tabla).select('id', { count: 'exact', head: true }));
    return [rep.archivo, error ? null : count];
  }));
  const n = {};
  (await dePocas(tareas)).forEach(([archivo, cuenta]) => { (n[archivo] ||= []).push(cuenta); });
  return n;
}

/** Hojas listas para Excel de los reportes pedidos. Lanza un error si alguna tabla no se pudo leer. */
export async function armarHojas(reportes, rango) {
  const { data: perfiles } = await supabase.from('profiles').select('id, nombre');
  const nombres = Object.fromEntries((perfiles || []).map(p => [p.id, p.nombre]));
  const hoy = isoLocal(new Date());
  return dePocas(reportes.flatMap(rep => rep.hojas.map(h => async () => {
    const [regs, com] = await Promise.all([
      traerTodo(h.tabla, h.campos, filtroDe(rep, h, rango)),
      h.comentarios ? traerTodo(h.comentarios, 'id, incidencia_id, created_at, comentario') : [],
    ]);
    if (!regs || !com) throw new Error(`No se pudo leer ${rep.titulo}${rep.hojas.length > 1 ? ` (${h.nombre})` : ''}.`);
    regs.reverse(); // del más antiguo al más reciente
    if (h.orden) regs.sort((a, b) => String(a[h.orden] || '').localeCompare(String(b[h.orden] || '')));
    const comentarios = {};
    com.reverse().forEach(x => { (comentarios[x.incidencia_id] ||= []).push(x); });
    return { sheetName: h.nombre, headers: h.encabezados, rows: h.filas(regs, { nombres, hoy, comentarios }) };
  })), 4);
}
