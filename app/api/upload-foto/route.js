// POST /api/upload-foto
// Recibe una imagen (multipart/form-data o JSON con base64),
// la sube a la carpeta de Google Drive del usuario (OAuth)
// y devuelve { driveId } para guardar en Supabase.
// Soporta CORS para permitir llamadas desde la app móvil.

import { google } from 'googleapis';
import { Readable } from 'stream';
import { getSupabaseAdmin } from '../../../lib/supabaseAdmin';
import { verificarSesion } from '../../../lib/verificarSesion';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin':  '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

// Preflight CORS
export async function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

function getDriveClient() {
  const clientId      = process.env.GOOGLE_OAUTH_CLIENT_ID;
  const clientSecret  = process.env.GOOGLE_OAUTH_CLIENT_SECRET;
  const refreshToken  = process.env.GOOGLE_OAUTH_REFRESH_TOKEN;

  if (!clientId || !clientSecret || !refreshToken) {
    throw new Error(
      'Faltan credenciales OAuth en .env.local. ' +
      'Visita http://localhost:3000/api/oauth-start para obtener el refresh token.'
    );
  }

  const oauth2Client = new google.auth.OAuth2(clientId, clientSecret);
  oauth2Client.setCredentials({ refresh_token: refreshToken });
  return google.drive({ version: 'v3', auth: oauth2Client });
}

export async function POST(req) {
  try {
    const { error: errAuth, status } = await verificarSesion(req, getSupabaseAdmin());
    if (errAuth) return Response.json({ error: errAuth }, { status, headers: CORS_HEADERS });

    const folderId = process.env.GOOGLE_DRIVE_FOLDER_ID;
    if (!folderId) {
      return Response.json(
        { error: 'Falta GOOGLE_DRIVE_FOLDER_ID en .env.local' },
        { status: 500, headers: CORS_HEADERS }
      );
    }

    const contentType = req.headers.get('content-type') || '';
    let buffer, mimeType, fileName;

    if (contentType.includes('multipart/form-data')) {
      // Recibe un archivo real (File / Blob)
      const form = await req.formData();
      const file = form.get('file');
      if (!file) return Response.json({ error: 'No se recibió archivo' }, { status: 400, headers: CORS_HEADERS });

      buffer   = Buffer.from(await file.arrayBuffer());
      mimeType = file.type || 'image/jpeg';
      fileName = file.name || `foto_${Date.now()}.jpg`;

    } else {
      // Recibe JSON con { base64, mimeType, fileName }
      const body = await req.json();
      if (!body.base64) return Response.json({ error: 'No se recibió base64' }, { status: 400, headers: CORS_HEADERS });

      const base64Data = body.base64.replace(/^data:[^;]+;base64,/, '');
      buffer   = Buffer.from(base64Data, 'base64');
      mimeType = body.mimeType || 'image/jpeg';
      fileName = body.fileName || `foto_${Date.now()}.jpg`;
    }

    const drive = getDriveClient();

    const res = await drive.files.create({
      requestBody: {
        name:    fileName,
        parents: [folderId],
      },
      media: {
        mimeType,
        body: Readable.from(buffer),
      },
      fields: 'id',
    });

    const driveId = res.data.id;
    return Response.json({ driveId }, { headers: CORS_HEADERS });

  } catch (err) {
    console.error('[upload-foto]', err);
    return Response.json({ error: err.message }, { status: 500, headers: CORS_HEADERS });
  }
}
