// POST /api/sheets-sync
// Sincroniza registros de baja e inventario con Excel Online (Office 365)
// usando Microsoft Graph API.
// Misma interfaz que antes — la app móvil y el web no necesitan cambios.
// Acciones: crear | actualizar_estado | crear_inventario | actualizar_inventario | eliminar_inventario

const CORS_HEADERS = {
  'Access-Control-Allow-Origin':  '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

// ── Nombres de hojas y tablas ──────────────────────────────────────────────

const HOJA_BAJAS = 'Bajas';
const TABLA_BAJAS = 'TablaBajas';

const HOJA_INV = 'Inventario';
const TABLA_INV = 'TablaInventario';

// ── Encabezados ────────────────────────────────────────────────────────────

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
  'UUID', // columna interna — no borrar
];

const HEADERS_INV = [
  'N°', 'Activo', 'Localidad', 'Fecha', 'Técnico', 'Ubicación',
  'Responsable Activo', 'Empresa', 'Orden C', 'Estado', 'Garantía',
  'Tipo', 'Marca', 'Modelo', 'Serie',
  'Host', 'MAC', 'IP',
  'Almacenamiento', 'RAM', 'Arquitectura', 'Familia', 'Generación/SKU', 'Frecuencia',
  'Observaciones',
  'UUID', // columna interna — no borrar
];

// ── Autenticación Microsoft Graph (client credentials) ─────────────────────

async function getAccessToken() {
  const { MS_TENANT_ID, MS_CLIENT_ID, MS_CLIENT_SECRET } = process.env;

  if (!MS_TENANT_ID || !MS_CLIENT_ID || !MS_CLIENT_SECRET) {
    throw new Error(
      'Faltan variables de entorno: MS_TENANT_ID, MS_CLIENT_ID o MS_CLIENT_SECRET'
    );
  }

  const res = await fetch(
    `https://login.microsoftonline.com/${MS_TENANT_ID}/oauth2/v2.0/token`,
    {
      method:  'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type:    'client_credentials',
        client_id:     MS_CLIENT_ID,
        client_secret: MS_CLIENT_SECRET,
        scope:         'https://graph.microsoft.com/.default',
      }).toString(),
    }
  );

  const data = await res.json();
  if (!res.ok || !data.access_token) {
    throw new Error(
      `Error al obtener token de Microsoft: ${data.error_description || JSON.stringify(data)}`
    );
  }
  return data.access_token;
}

// ── URL base del workbook ──────────────────────────────────────────────────

function workbookBase() {
  const { MS_DRIVE_ID, MS_WORKBOOK_ID } = process.env;
  if (!MS_DRIVE_ID || !MS_WORKBOOK_ID) {
    throw new Error('Faltan variables de entorno: MS_DRIVE_ID o MS_WORKBOOK_ID');
  }
  return `https://graph.microsoft.com/v1.0/drives/${MS_DRIVE_ID}/items/${MS_WORKBOOK_ID}/workbook`;
}

// ── Fetch genérico a Graph API ─────────────────────────────────────────────

async function gFetch(token, method, path, body = null) {
  const opts = {
    method,
    headers: {
      Authorization:  `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  };
  if (body !== null) opts.body = JSON.stringify(body);

  const res = await fetch(`${workbookBase()}/${path}`, opts);

  if (res.status === 204) return null; // DELETE exitoso
  const json = await res.json();

  if (!res.ok) {
    throw new Error(
      `Graph API ${res.status} en ${path}: ${json.error?.message || JSON.stringify(json)}`
    );
  }
  return json;
}

// ── Letra de columna (1 → A, 26 → Z, 27 → AA …) ──────────────────────────

function colLetra(n) {
  let result = '';
  while (n > 0) {
    n--;
    result = String.fromCharCode(65 + (n % 26)) + result;
    n = Math.floor(n / 26);
  }
  return result;
}

// ── Asegurar que la hoja y la tabla existen ────────────────────────────────

async function ensureTable(token, hoja, tabla, headers) {
  // 1. Verificar si la hoja existe
  const hojas = await gFetch(token, 'GET', 'worksheets');
  const hojaExiste = hojas.value?.some(s => s.name === hoja);

  if (!hojaExiste) {
    await gFetch(token, 'POST', 'worksheets/add', { name: hoja });
  }

  // 2. Verificar si la tabla existe
  const tablas = await gFetch(
    token, 'GET', `worksheets/${encodeURIComponent(hoja)}/tables`
  );
  const tablaExiste = tablas.value?.some(t => t.name === tabla);

  if (!tablaExiste) {
    const colFin = colLetra(headers.length);

    // Escribir encabezados en A1:colFin1
    await gFetch(
      token, 'PATCH',
      `worksheets/${encodeURIComponent(hoja)}/range(address='A1:${colFin}1')`,
      { values: [headers] }
    );

    // Crear tabla sobre ese rango
    const nuevaTabla = await gFetch(
      token, 'POST',
      `worksheets/${encodeURIComponent(hoja)}/tables/add`,
      { address: `${hoja}!A1:${colFin}1`, hasHeaders: true }
    );

    // Renombrar la tabla recién creada
    if (nuevaTabla?.id) {
      await gFetch(token, 'PATCH', `tables/${nuevaTabla.id}`, { name: tabla });
    }
  }
}

// ── Contar filas de datos en una tabla (sin encabezado) ───────────────────

async function contarFilas(token, hoja, tabla) {
  try {
    const rng = await gFetch(
      token, 'GET',
      `worksheets/${encodeURIComponent(hoja)}/tables/${tabla}/dataBodyRange`
    );
    // rowCount = número de filas de datos (sin encabezado)
    // Si la tabla está vacía, Graph lanza error → catch retorna 0
    return rng?.rowCount ?? 0;
  } catch {
    return 0; // tabla vacía
  }
}

// ── Buscar índice (0-based) de una fila por su UUID (última columna) ───────

async function findRowIndex(token, hoja, tabla, uuid) {
  // Paginamos de 200 en 200 para soportar tablas grandes
  const BATCH = 200;
  let skip = 0;
  let absoluteIdx = 0;

  while (true) {
    const data = await gFetch(
      token, 'GET',
      `worksheets/${encodeURIComponent(hoja)}/tables/${tabla}/rows?$top=${BATCH}&$skip=${skip}`
    );
    const rows = data.value || [];
    if (rows.length === 0) break;

    for (const row of rows) {
      const cols = row.values[0];
      if (String(cols[cols.length - 1]) === String(uuid)) return absoluteIdx;
      absoluteIdx++;
    }

    if (rows.length < BATCH) break; // última página
    skip += BATCH;
  }

  return -1; // no encontrado
}

// ── Conversión registro → fila (Bajas) ────────────────────────────────────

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
    String(registro.id || ''), // UUID — última columna
  ];
}

// ── Conversión equipo → fila (Inventario) ─────────────────────────────────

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
    String(equipo.id || ''), // UUID — última columna
  ];
}

// ── Handler principal ──────────────────────────────────────────────────────

export async function POST(req) {
  try {
    const { registro, accion } = await req.json();

    if (!registro || !accion) {
      return Response.json(
        { error: 'Faltan campos: registro y accion' },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    const token = await getAccessToken();

    // ── Acciones de Bajas ─────────────────────────────────────────────────

    if (accion === 'crear') {
      await ensureTable(token, HOJA_BAJAS, TABLA_BAJAS, HEADERS_BAJAS);

      const total = await contarFilas(token, HOJA_BAJAS, TABLA_BAJAS);
      const seqId = String(total + 1).padStart(4, '0');

      await gFetch(
        token, 'POST',
        `worksheets/${encodeURIComponent(HOJA_BAJAS)}/tables/${TABLA_BAJAS}/rows/add`,
        { values: [registroAFila(registro, seqId)] }
      );

    } else if (accion === 'actualizar_estado') {
      await ensureTable(token, HOJA_BAJAS, TABLA_BAJAS, HEADERS_BAJAS);

      const idx = await findRowIndex(token, HOJA_BAJAS, TABLA_BAJAS, registro.id);
      if (idx >= 0) {
        // Leer la fila actual para no pisar los demás campos
        const rowActual = await gFetch(
          token, 'GET',
          `worksheets/${encodeURIComponent(HOJA_BAJAS)}/tables/${TABLA_BAJAS}/rows/itemAt(index=${idx})`
        );
        const vals = rowActual.values[0];
        vals[2] = registro.estado; // columna 3 = Estado (índice 2)

        await gFetch(
          token, 'PATCH',
          `worksheets/${encodeURIComponent(HOJA_BAJAS)}/tables/${TABLA_BAJAS}/rows/itemAt(index=${idx})`,
          { values: [vals] }
        );
      }

    // ── Acciones de Inventario ────────────────────────────────────────────

    } else if (accion === 'crear_inventario') {
      await ensureTable(token, HOJA_INV, TABLA_INV, HEADERS_INV);

      const total = await contarFilas(token, HOJA_INV, TABLA_INV);
      const seqId = String(total + 1).padStart(4, '0');

      await gFetch(
        token, 'POST',
        `worksheets/${encodeURIComponent(HOJA_INV)}/tables/${TABLA_INV}/rows/add`,
        { values: [equipoAFila(registro, seqId)] }
      );

    } else if (accion === 'actualizar_inventario') {
      await ensureTable(token, HOJA_INV, TABLA_INV, HEADERS_INV);

      const idx = await findRowIndex(token, HOJA_INV, TABLA_INV, registro.id);
      if (idx >= 0) {
        // Conservar el N° secuencial original
        const rowActual = await gFetch(
          token, 'GET',
          `worksheets/${encodeURIComponent(HOJA_INV)}/tables/${TABLA_INV}/rows/itemAt(index=${idx})`
        );
        const seqId = rowActual.values[0][0];

        await gFetch(
          token, 'PATCH',
          `worksheets/${encodeURIComponent(HOJA_INV)}/tables/${TABLA_INV}/rows/itemAt(index=${idx})`,
          { values: [equipoAFila(registro, seqId)] }
        );
      }

    } else if (accion === 'eliminar_inventario') {
      await ensureTable(token, HOJA_INV, TABLA_INV, HEADERS_INV);

      const idx = await findRowIndex(token, HOJA_INV, TABLA_INV, registro.id);
      if (idx >= 0) {
        await gFetch(
          token, 'DELETE',
          `worksheets/${encodeURIComponent(HOJA_INV)}/tables/${TABLA_INV}/rows/itemAt(index=${idx})`
        );
      }
    }

    console.log(`[excel-sync] ✓ accion=${accion} id=${registro.id}`);
    return Response.json({ ok: true }, { headers: CORS_HEADERS });

  } catch (err) {
    console.error('[excel-sync] ✗ Error:', err.message);
    return Response.json({ error: err.message }, { status: 500, headers: CORS_HEADERS });
  }
}
