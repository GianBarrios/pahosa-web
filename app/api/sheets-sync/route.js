// POST /api/sheets-sync
// Sincroniza un registro de baja con Google Sheets.
// Acciones: 'crear' (nueva fila) | 'actualizar_estado' (actualiza columna Estado)
// Soporta CORS para llamadas desde la app móvil.

import { google } from 'googleapis';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin':  '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

// ── Columnas del Sheet (fila 1 = encabezados) ──────────────────────────────
const HEADERS = [
  'N°', 'Fecha Creación', 'Estado', 'Técnico',
  'N° Compañía', 'Empresa', 'Nombre Responsable', 'Código Responsable', 'Área',
  'Código de Activo', 'Equipo', 'Marca y Modelo', 'Procesador',
  'Memoria RAM', 'Sistema Operativo', 'Disco Usado', 'Disco Libre', 'Tarjeta Madre',
  'Fecha de Baja', 'Motivo de Baja', 'Procede Cobro',
  'Colaborador a Cobrar', 'Código Colaborador',
  'Descripción de Falla', 'Causa de Falla', 'Solución', 'Observaciones',
  'Denuncia MP', 'Reclamo Seguro', 'Acta Notarial',
  'Factura Venta', 'Diagnóstico Técnico', 'Fotografía',
  'Foto 1 (Drive)', 'Foto 2 (Drive)',
  'UUID', // columna interna para actualizaciones de estado (no visible en reportes)
];

const HOJA = 'Bajas'; // Nombre de la pestaña en el Sheet

// ── Cliente Google Sheets ──────────────────────────────────────────────────
function getSheetsClient() {
  const oauth2Client = new google.auth.OAuth2(
    process.env.GOOGLE_OAUTH_CLIENT_ID,
    process.env.GOOGLE_OAUTH_CLIENT_SECRET,
  );
  oauth2Client.setCredentials({ refresh_token: process.env.GOOGLE_OAUTH_REFRESH_TOKEN });
  return google.sheets({ version: 'v4', auth: oauth2Client });
}

// ── Asegurar que la pestaña "Bajas" existe; si no, crearla ─────────────────
async function asegurarHoja(sheets, spreadsheetId) {
  const meta = await sheets.spreadsheets.get({ spreadsheetId });
  const existe = meta.data.sheets?.some(s => s.properties?.title === HOJA);

  if (!existe) {
    await sheets.spreadsheets.batchUpdate({
      spreadsheetId,
      requestBody: {
        requests: [{
          addSheet: { properties: { title: HOJA } },
        }],
      },
    });
  }
}

// ── Inicializar encabezados si la hoja está vacía ──────────────────────────
async function initHeaders(sheets, spreadsheetId) {
  await asegurarHoja(sheets, spreadsheetId);

  const res = await sheets.spreadsheets.values.get({
    spreadsheetId,
    range: `${HOJA}!A1:A1`,
  });
  if (!res.data.values || res.data.values.length === 0) {
    await sheets.spreadsheets.values.update({
      spreadsheetId,
      range:            `${HOJA}!A1`,
      valueInputOption: 'RAW',
      requestBody: { values: [HEADERS] },
    });
  }
}

// ── Buscar fila por UUID (columna AJ — columna 36) ────────────────────────
async function findRowByUUID(sheets, spreadsheetId, uuid) {
  // El UUID se guarda en la última columna (AJ) para que columna A muestre N° secuencial
  const res = await sheets.spreadsheets.values.get({
    spreadsheetId,
    range: `${HOJA}!AJ:AJ`,
  });
  const rows = res.data.values || [];
  for (let i = 1; i < rows.length; i++) {
    if (rows[i][0] === String(uuid)) return i + 1; // número de fila (base 1)
  }
  return null;
}

// ── Convertir registro a fila del Sheet ───────────────────────────────────
// seqId: número secuencial formateado "0001", "0002", etc.
function registroAFila(registro, seqId) {
  const d = registro.diagnostico || {};
  const b = registro.bajas       || {};
  const f = registro.fotos       || {};

  // Construir texto del motivo
  const motivos = [
    b.motivoFuncionalidad && 'Funcionalidad',
    b.motivoDeterioro     && 'Deterioro',
    b.motivoVenta         && 'Venta',
    b.motivoRobo          && 'Robo',
    b.motivoCatastrofe    && 'Catástrofe natural',
    b.motivoMalUso        && 'Mal uso',
  ].filter(Boolean).join(', ');

  // Links de Drive (clickeables en Sheets)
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
    seqId || '',              // N° secuencial (0001, 0002…)
    fecha,
    b.estado || 'Pendiente de firmar',
    registro.tecnicoNombre || '',
    b.numCompania        || '',
    d.empresa            || '',
    d.nombre             || '',
    d.codigo             || '',
    d.area               || '',
    d.codigoActivo       || '',
    d.equipo             || '',
    d.marcaModelo        || '',
    d.procesador         || '',
    d.memoriaRam         || '',
    d.sistemaOperativo   || '',
    d.discoUsado         || '',
    d.discoLibre         || '',
    d.tarjetaMadre       || '',
    b.fechaBaja          || '',
    motivos,
    b.procedeSI ? 'Sí' : b.procedeNO ? 'No' : '',
    b.colaboradorCobrar  || '',
    b.codigoColaborador  || '',
    d.descripcionFalla   || '',
    d.causaFalla         || '',
    d.solucion           || '',
    d.observaciones      || '',
    b.denunciaMP         ? 'Sí' : 'No',
    b.reclamoSeguro      ? 'Sí' : 'No',
    b.actaNotarial       ? 'Sí' : 'No',
    b.facturaVenta       ? 'Sí' : 'No',
    b.diagnosticoTecnico ? 'Sí' : 'No',
    b.fotografia         ? 'Sí' : 'No',
    foto1Link,
    foto2Link,
    String(registro.id || ''), // UUID — columna AJ (interna, para actualizaciones de estado)
  ];
}

// ── Handler principal ──────────────────────────────────────────────────────
export async function POST(req) {
  try {
    const spreadsheetId = process.env.GOOGLE_SHEETS_ID;
    if (!spreadsheetId) {
      return Response.json(
        { error: 'Falta GOOGLE_SHEETS_ID en .env.local' },
        { status: 500, headers: CORS_HEADERS }
      );
    }

    const { registro, accion } = await req.json();
    if (!registro || !accion) {
      return Response.json(
        { error: 'Faltan campos: registro y accion' },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    const sheets = getSheetsClient();
    await initHeaders(sheets, spreadsheetId);

    if (accion === 'crear') {
      // Calcular N° secuencial: contar filas de datos existentes + 1
      const countRes = await sheets.spreadsheets.values.get({
        spreadsheetId,
        range: `${HOJA}!A:A`,
      });
      const filasDatos = Math.max(0, (countRes.data.values || []).length - 1); // excluir encabezado
      const seqId = String(filasDatos + 1).padStart(4, '0'); // "0001", "0002"…

      // Agregar nueva fila al final
      await sheets.spreadsheets.values.append({
        spreadsheetId,
        range: `${HOJA}!A:AJ`,
        valueInputOption: 'RAW',
        insertDataOption: 'INSERT_ROWS',
        requestBody: { values: [registroAFila(registro, seqId)] },
      });

    } else if (accion === 'actualizar_estado') {
      // Buscar la fila por UUID (columna AJ) y actualizar solo la columna Estado (C)
      const rowNum = await findRowByUUID(sheets, spreadsheetId, registro.id);
      if (rowNum) {
        await sheets.spreadsheets.values.update({
          spreadsheetId,
          range:            `${HOJA}!C${rowNum}`,
          valueInputOption: 'RAW',
          requestBody: { values: [[registro.estado]] },
        });
      }
    }

    console.log(`[sheets-sync] ✓ accion=${accion} id=${registro.id}`);
    return Response.json({ ok: true }, { headers: CORS_HEADERS });

  } catch (err) {
    console.error('[sheets-sync] ✗ Error:', err.message);
    return Response.json({ error: err.message }, { status: 500, headers: CORS_HEADERS });
  }
}
