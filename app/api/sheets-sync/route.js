// POST /api/sheets-sync
// Sincroniza registros con Google Sheets usando las credenciales OAuth existentes.
// Acciones soportadas:
//   Bajas      → crear | actualizar_estado
//   Inventario → crear_inventario | actualizar_inventario | eliminar_inventario
//   A/C        → crear_ac | actualizar_ac | eliminar_ac

import { google } from 'googleapis';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin':  '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

// ── Cliente Sheets ─────────────────────────────────────────────────────────────

function getSheetsClient() {
  const { GOOGLE_OAUTH_CLIENT_ID, GOOGLE_OAUTH_CLIENT_SECRET, GOOGLE_OAUTH_REFRESH_TOKEN } = process.env;
  if (!GOOGLE_OAUTH_CLIENT_ID || !GOOGLE_OAUTH_CLIENT_SECRET || !GOOGLE_OAUTH_REFRESH_TOKEN) {
    throw new Error('Faltan credenciales OAuth de Google en las variables de entorno.');
  }
  const auth = new google.auth.OAuth2(GOOGLE_OAUTH_CLIENT_ID, GOOGLE_OAUTH_CLIENT_SECRET);
  auth.setCredentials({ refresh_token: GOOGLE_OAUTH_REFRESH_TOKEN });
  return google.sheets({ version: 'v4', auth });
}

function getSpreadsheetId() {
  const id = process.env.GOOGLE_SHEETS_ID;
  if (!id) throw new Error('Falta GOOGLE_SHEETS_ID en las variables de entorno.');
  return id;
}

// ── Nombres de hojas ──────────────────────────────────────────────────────────

const HOJA_BAJAS    = 'Bajas';
const HOJA_INV      = 'Inventario';
const HOJA_AC       = 'Inventario AC';
const HOJA_ANTENAS  = 'Inventario Antenas';
const HOJA_ENTREGAS = 'Entregas';

// ── Encabezados ───────────────────────────────────────────────────────────────

const HEADERS_BAJAS = [
  'N°', 'Fecha Creación', 'Estado', 'Técnico',
  'N° Compañía', 'Empresa', 'Nombre Responsable', 'Código Responsable', 'Área',
  'Código de Activo', 'Equipo', 'Marca y Modelo', 'Procesador',
  'Memoria RAM', 'Sistema Operativo', 'Disco Usado', 'Disco Libre', 'Tarjeta Madre',
  'Fecha de Baja', 'Motivo de Baja', 'Procede Cobro',
  'Colaborador a Cobrar', 'Código Colaborador',
  'Descripción de Falla', 'Causa de Falla', 'Solución', 'Observaciones',
  'Denuncia MP', 'Reclamo Seguro', 'Acta Notarial',
  'Factura Venta', 'Diagnóstico Técnico', 'Fotografía',
  'Foto 1', 'Foto 2',
  'UUID',
];

const HEADERS_INV = [
  'N°', 'Activo', 'Localidad', 'Fecha', 'Técnico', 'Ubicación',
  'Responsable Activo', 'Empresa', 'Orden C', 'Estado', 'Garantía',
  'Tipo', 'Marca', 'Modelo', 'Serie',
  'Host', 'MAC', 'IP',
  'Almacenamiento', 'RAM', 'Arquitectura', 'Familia', 'Generación/SKU', 'Frecuencia',
  'Observaciones',
  'UUID',
];

const HEADERS_AC = [
  'N°', 'Activo', 'Responsable', 'Ubicación', 'Año en Servicio',
  'Empresa', 'Unidad de Negocio', 'Marca', 'Capacidad (BTU)',
  'Cultivo', 'Refrigerante', 'Refrigerante (GRS)',
  'UUID',
];

const HEADERS_ANTENAS = [
  'N°', 'Nombre', 'Ubicación', 'Modelo', 'IP', 'Tipo',
  'UUID',
];

const HEADERS_ENTREGAS = [
  'N°', 'Fecha', 'Colaborador', 'Localidad', 'Lugar y Fecha Entrega',
  'No. Envío', 'Marca', 'Modelo', 'No. Serie', 'No. Activo',
  'Procesador Arq.', 'Procesador Familia', 'Generación/SKU', 'Frecuencia',
  'Disco Duro', 'RAM', 'S.O./Software',
  'Dominio', 'Correo', 'Drivers', 'S.O. Actualizado', 'Usuario Admin',
  'Usuario Soporte', 'Inv. Software', 'Antivirus', 'Cifrado',
  'Adobe Reader', 'Team Viewer', 'Backup', 'Impresoras', 'Team Mate', 'Office',
  'No. OC', 'Empresa', 'Observaciones',
  'Estado Físico', 'Estado Físico Entregado', 'Técnico',
  'UUID',
];

// ── Asegurar que la hoja exista con sus encabezados ───────────────────────────

async function ensureSheet(sheets, spreadsheetId, nombre, headers) {
  const meta  = await sheets.spreadsheets.get({ spreadsheetId, fields: 'sheets.properties' });
  const hojas = meta.data.sheets || [];
  const existe = hojas.some(s => s.properties.title === nombre);

  if (!existe) {
    await sheets.spreadsheets.batchUpdate({
      spreadsheetId,
      requestBody: { requests: [{ addSheet: { properties: { title: nombre } } }] },
    });
    await sheets.spreadsheets.values.update({
      spreadsheetId,
      range: `${nombre}!A1`,
      valueInputOption: 'USER_ENTERED',
      requestBody: { values: [headers] },
    });
  }
}

// ── Contar filas de datos (sin encabezado) ────────────────────────────────────

async function contarFilas(sheets, spreadsheetId, nombre) {
  try {
    const res  = await sheets.spreadsheets.values.get({ spreadsheetId, range: `${nombre}!A:A` });
    const rows = res.data.values || [];
    return Math.max(0, rows.length - 1);
  } catch { return 0; }
}

// ── Buscar número de fila (1-based) por UUID (última columna) ─────────────────

async function findRowNumber(sheets, spreadsheetId, nombre, uuid) {
  const res  = await sheets.spreadsheets.values.get({ spreadsheetId, range: `${nombre}!A:ZZ` });
  const rows = res.data.values || [];
  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    if (String(row[row.length - 1]) === String(uuid)) return i + 1; // 1-based
  }
  return -1;
}

// ── Obtener sheetId numérico por nombre ───────────────────────────────────────

async function getSheetId(sheets, spreadsheetId, nombre) {
  const meta = await sheets.spreadsheets.get({ spreadsheetId, fields: 'sheets.properties' });
  const hoja = (meta.data.sheets || []).find(s => s.properties.title === nombre);
  return hoja?.properties?.sheetId ?? null;
}

// ── Conversión registro → fila (Bajas) ───────────────────────────────────────

function registroAFila(registro, seqId) {
  const d = registro.diagnostico || {};
  const b = registro.bajas       || {};
  const f = registro.fotos       || {};

  const motivos = [
    b.motivoFuncionalidad && 'Funcionalidad',
    b.motivoDeterioro     && 'Deterioro',
    b.motivoVenta         && 'Venta',
    b.motivoRobo          && 'Robo',
    b.motivoCatastrofe    && 'Catástrofe natural',
    b.motivoMalUso        && 'Mal uso',
  ].filter(Boolean).join(', ');

  const foto1Link = f.foto1?.driveId
    ? `https://drive.google.com/file/d/${f.foto1.driveId}/view` : '';
  const foto2Link = f.foto2?.driveId
    ? `https://drive.google.com/file/d/${f.foto2.driveId}/view` : '';

  const fecha = registro.fechaCreacion
    ? new Date(registro.fechaCreacion).toLocaleDateString('es-GT', {
        day: '2-digit', month: '2-digit', year: 'numeric',
      })
    : '';

  return [
    seqId || '',
    fecha,
    b.estado || 'Pendiente de firmar',
    registro.tecnicoNombre  || '',
    b.numCompania           || '',
    d.empresa               || '',
    d.nombre                || '',
    d.codigo                || '',
    d.area                  || '',
    d.codigoActivo          || '',
    d.equipo                || '',
    d.marcaModelo           || '',
    d.procesador            || '',
    d.memoriaRam            || '',
    d.sistemaOperativo      || '',
    d.discoUsado            || '',
    d.discoLibre            || '',
    d.tarjetaMadre          || '',
    b.fechaBaja             || '',
    motivos,
    b.procedeSI ? 'Sí' : b.procedeNO ? 'No' : '',
    b.colaboradorCobrar     || '',
    b.codigoColaborador     || '',
    d.descripcionFalla      || '',
    d.causaFalla            || '',
    d.solucion              || '',
    d.observaciones         || '',
    b.denunciaMP         ? 'Sí' : 'No',
    b.reclamoSeguro      ? 'Sí' : 'No',
    b.actaNotarial       ? 'Sí' : 'No',
    b.facturaVenta       ? 'Sí' : 'No',
    b.diagnosticoTecnico ? 'Sí' : 'No',
    b.fotografia         ? 'Sí' : 'No',
    foto1Link,
    foto2Link,
    String(registro.id || ''),
  ];
}

// ── Conversión equipo → fila (Inventario Cómputo) ────────────────────────────

function equipoAFila(equipo, seqId) {
  return [
    seqId || '',
    equipo.activo            || '',
    equipo.localidad         || '',
    equipo.fecha             || '',
    equipo.tecnico           || '',
    equipo.ubicacion         || '',
    equipo.responsableActivo || '',
    equipo.empresa           || '',
    equipo.ordenC            || '',
    equipo.estado            || '',
    equipo.garantia          || '',
    equipo.tipo              || '',
    equipo.marca             || '',
    equipo.modelo            || '',
    equipo.serie             || '',
    equipo.host              || '',
    equipo.mac               || '',
    equipo.ip                || '',
    equipo.almacenamiento    || '',
    equipo.ram               || '',
    equipo.arq               || '',
    equipo.familia           || '',
    equipo.generacionSKU     || '',
    equipo.frec              || '',
    equipo.otros             || '',
    String(equipo.id || ''),
  ];
}

// ── Conversión AC → fila (Inventario AC) ─────────────────────────────────────

function acAFila(ac, seqId) {
  return [
    seqId || '',
    ac.activo        || '',
    ac.responsable   || '',
    ac.ubicacion     || '',
    ac.anioServicio  || '',
    ac.empresa       || '',
    ac.unidadNegocio || '',
    ac.marca         || '',
    ac.capacidad     || '',
    ac.cultivo       || '',
    ac.refrigerante  || '',
    ac.refrigeranteGrs ?? 0,
    String(ac.id || ''),
  ];
}

// ── Conversión entrega → fila ─────────────────────────────────────────────────

function bool(v) { return v ? 'SI' : 'NO'; }

function entregaAFila(e, seqId) {
  const fecha = e.created_at
    ? new Date(e.created_at).toLocaleDateString('es-MX', { day: '2-digit', month: '2-digit', year: 'numeric' })
    : '';
  return [
    seqId || '',
    fecha,
    e.nombre_colaborador      || '',
    e.localidad               || '',
    e.lugar_fecha             || '',
    e.no_envio                || '',
    e.marca                   || '',
    e.modelo                  || '',
    e.no_serie                || '',
    e.no_activo               || '',
    e.procesador_arquitectura || '',
    e.procesador_familia      || '',
    e.procesador_generacion   || '',
    e.procesador_frecuencia   || '',
    e.disco_duro              || '',
    e.memoria_ram             || '',
    e.software_so             || '',
    bool(e.dominio),
    bool(e.correo),
    bool(e.drivers),
    bool(e.so_actualizado),
    bool(e.usuario_admin),
    bool(e.usuario_soporte),
    bool(e.software_inventario),
    bool(e.antivirus),
    bool(e.cifrado),
    bool(e.adobe_reader),
    bool(e.team_viewer),
    bool(e.backup),
    bool(e.impresoras),
    bool(e.team_mate),
    bool(e.office),
    e.no_orden_compra         || '',
    e.empresa                 || '',
    e.observaciones           || '',
    e.estado_fisico           || '',
    e.estado_fisico_entrega   || '',
    e.nombre_tecnico          || '',
    String(e.id || ''),
  ];
}

// ── Handler principal ─────────────────────────────────────────────────────────

export async function POST(req) {
  try {
    const body = await req.json();
    const { registro, accion, entrega } = body;

    if (!accion) {
      return Response.json(
        { error: 'Falta campo: accion' },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    // Para acciones de entrega, el campo se llama "entrega"; para las demás, "registro"
    if (accion !== 'crear_entrega' && !registro) {
      return Response.json(
        { error: 'Falta campo: registro' },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    const sheets        = getSheetsClient();
    const spreadsheetId = getSpreadsheetId();

    // ── Bajas ────────────────────────────────────────────────────────────────

    if (accion === 'crear') {
      await ensureSheet(sheets, spreadsheetId, HOJA_BAJAS, HEADERS_BAJAS);
      const total = await contarFilas(sheets, spreadsheetId, HOJA_BAJAS);
      const seqId = String(total + 1).padStart(4, '0');
      await sheets.spreadsheets.values.append({
        spreadsheetId,
        range: `${HOJA_BAJAS}!A:A`,
        valueInputOption: 'USER_ENTERED',
        requestBody: { values: [registroAFila(registro, seqId)] },
      });

    } else if (accion === 'actualizar_estado') {
      await ensureSheet(sheets, spreadsheetId, HOJA_BAJAS, HEADERS_BAJAS);
      const rowNum = await findRowNumber(sheets, spreadsheetId, HOJA_BAJAS, registro.id);
      if (rowNum > 0) {
        const cur  = await sheets.spreadsheets.values.get({
          spreadsheetId, range: `${HOJA_BAJAS}!A${rowNum}:ZZ${rowNum}`,
        });
        const vals = cur.data.values?.[0] || [];
        vals[2] = registro.estado;
        await sheets.spreadsheets.values.update({
          spreadsheetId,
          range: `${HOJA_BAJAS}!A${rowNum}`,
          valueInputOption: 'USER_ENTERED',
          requestBody: { values: [vals] },
        });
      }

    // ── Inventario Cómputo ───────────────────────────────────────────────────

    } else if (accion === 'crear_inventario') {
      await ensureSheet(sheets, spreadsheetId, HOJA_INV, HEADERS_INV);
      const total = await contarFilas(sheets, spreadsheetId, HOJA_INV);
      const seqId = String(total + 1).padStart(4, '0');
      await sheets.spreadsheets.values.append({
        spreadsheetId,
        range: `${HOJA_INV}!A:A`,
        valueInputOption: 'USER_ENTERED',
        requestBody: { values: [equipoAFila(registro, seqId)] },
      });

    } else if (accion === 'actualizar_inventario') {
      await ensureSheet(sheets, spreadsheetId, HOJA_INV, HEADERS_INV);
      const rowNum = await findRowNumber(sheets, spreadsheetId, HOJA_INV, registro.id);
      if (rowNum > 0) {
        const cur   = await sheets.spreadsheets.values.get({
          spreadsheetId, range: `${HOJA_INV}!A${rowNum}:A${rowNum}`,
        });
        const seqId = cur.data.values?.[0]?.[0] || '';
        await sheets.spreadsheets.values.update({
          spreadsheetId,
          range: `${HOJA_INV}!A${rowNum}`,
          valueInputOption: 'USER_ENTERED',
          requestBody: { values: [equipoAFila(registro, seqId)] },
        });
      }

    } else if (accion === 'eliminar_inventario') {
      await ensureSheet(sheets, spreadsheetId, HOJA_INV, HEADERS_INV);
      const rowNum = await findRowNumber(sheets, spreadsheetId, HOJA_INV, registro.id);
      if (rowNum > 0) {
        const sheetId = await getSheetId(sheets, spreadsheetId, HOJA_INV);
        await sheets.spreadsheets.batchUpdate({
          spreadsheetId,
          requestBody: {
            requests: [{ deleteDimension: {
              range: { sheetId, dimension: 'ROWS', startIndex: rowNum - 1, endIndex: rowNum },
            }}],
          },
        });
      }

    // ── Inventario AC ────────────────────────────────────────────────────────

    } else if (accion === 'crear_ac') {
      await ensureSheet(sheets, spreadsheetId, HOJA_AC, HEADERS_AC);
      const total = await contarFilas(sheets, spreadsheetId, HOJA_AC);
      const seqId = String(total + 1).padStart(4, '0');
      await sheets.spreadsheets.values.append({
        spreadsheetId,
        range: `${HOJA_AC}!A:A`,
        valueInputOption: 'USER_ENTERED',
        requestBody: { values: [acAFila(registro, seqId)] },
      });

    } else if (accion === 'actualizar_ac') {
      await ensureSheet(sheets, spreadsheetId, HOJA_AC, HEADERS_AC);
      const rowNum = await findRowNumber(sheets, spreadsheetId, HOJA_AC, registro.id);
      if (rowNum > 0) {
        const cur   = await sheets.spreadsheets.values.get({
          spreadsheetId, range: `${HOJA_AC}!A${rowNum}:A${rowNum}`,
        });
        const seqId = cur.data.values?.[0]?.[0] || '';
        await sheets.spreadsheets.values.update({
          spreadsheetId,
          range: `${HOJA_AC}!A${rowNum}`,
          valueInputOption: 'USER_ENTERED',
          requestBody: { values: [acAFila(registro, seqId)] },
        });
      }

    } else if (accion === 'eliminar_ac') {
      await ensureSheet(sheets, spreadsheetId, HOJA_AC, HEADERS_AC);
      const rowNum = await findRowNumber(sheets, spreadsheetId, HOJA_AC, registro.id);
      if (rowNum > 0) {
        const sheetId = await getSheetId(sheets, spreadsheetId, HOJA_AC);
        await sheets.spreadsheets.batchUpdate({
          spreadsheetId,
          requestBody: {
            requests: [{ deleteDimension: {
              range: { sheetId, dimension: 'ROWS', startIndex: rowNum - 1, endIndex: rowNum },
            }}],
          },
        });
      }

    // ── Inventario Antenas ───────────────────────────────────────────────────

    } else if (accion === 'crear_antena') {
      await ensureSheet(sheets, spreadsheetId, HOJA_ANTENAS, HEADERS_ANTENAS);
      const total = await contarFilas(sheets, spreadsheetId, HOJA_ANTENAS);
      const seqId = String(total + 1).padStart(4, '0');
      await sheets.spreadsheets.values.append({
        spreadsheetId,
        range: `${HOJA_ANTENAS}!A:A`,
        valueInputOption: 'USER_ENTERED',
        requestBody: { values: [[
          seqId,
          registro.nombre    || '',
          registro.ubicacion || '',
          registro.modelo    || '',
          registro.ip        || '',
          registro.tipo      || '',
          String(registro.id || ''),
        ]]},
      });

    } else if (accion === 'actualizar_antena') {
      await ensureSheet(sheets, spreadsheetId, HOJA_ANTENAS, HEADERS_ANTENAS);
      const rowNum = await findRowNumber(sheets, spreadsheetId, HOJA_ANTENAS, registro.id);
      if (rowNum > 0) {
        const cur   = await sheets.spreadsheets.values.get({ spreadsheetId, range: `${HOJA_ANTENAS}!A${rowNum}:A${rowNum}` });
        const seqId = cur.data.values?.[0]?.[0] || '';
        await sheets.spreadsheets.values.update({
          spreadsheetId,
          range: `${HOJA_ANTENAS}!A${rowNum}`,
          valueInputOption: 'USER_ENTERED',
          requestBody: { values: [[
            seqId,
            registro.nombre    || '',
            registro.ubicacion || '',
            registro.modelo    || '',
            registro.ip        || '',
            registro.tipo      || '',
            String(registro.id || ''),
          ]]},
        });
      }

    } else if (accion === 'eliminar_antena') {
      await ensureSheet(sheets, spreadsheetId, HOJA_ANTENAS, HEADERS_ANTENAS);
      const rowNum = await findRowNumber(sheets, spreadsheetId, HOJA_ANTENAS, registro.id);
      if (rowNum > 0) {
        const sheetId = await getSheetId(sheets, spreadsheetId, HOJA_ANTENAS);
        await sheets.spreadsheets.batchUpdate({
          spreadsheetId,
          requestBody: { requests: [{ deleteDimension: { range: { sheetId, dimension: 'ROWS', startIndex: rowNum - 1, endIndex: rowNum } } }] },
        });
      }

    // ── Entregas de Equipo ───────────────────────────────────────────────────

    } else if (accion === 'crear_entrega') {
      if (!entrega) throw new Error('Falta campo: entrega');
      await ensureSheet(sheets, spreadsheetId, HOJA_ENTREGAS, HEADERS_ENTREGAS);
      const total = await contarFilas(sheets, spreadsheetId, HOJA_ENTREGAS);
      const seqId = String(total + 1).padStart(4, '0');
      await sheets.spreadsheets.values.append({
        spreadsheetId,
        range: `${HOJA_ENTREGAS}!A:A`,
        valueInputOption: 'USER_ENTERED',
        requestBody: { values: [entregaAFila(entrega, seqId)] },
      });
    }

    const logId = registro?.id || entrega?.id || '—';
    console.log(`[sheets-sync] ✓ accion=${accion} id=${logId}`);
    return Response.json({ ok: true }, { headers: CORS_HEADERS });

  } catch (err) {
    console.error('[sheets-sync] ✗ Error:', err.message);
    return Response.json({ error: err.message }, { status: 500, headers: CORS_HEADERS });
  }
}
