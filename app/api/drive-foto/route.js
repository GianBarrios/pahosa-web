// GET /api/drive-foto?id=DRIVE_FILE_ID
// Proxy autenticado: obtiene la imagen de Google Drive con OAuth del usuario
// y la devuelve al navegador o a la app móvil.

import { google } from 'googleapis';
import { getSupabaseAdmin } from '../../../lib/supabaseAdmin';
import { verificarSesion } from '../../../lib/verificarSesion';

const CORS = {
  'Access-Control-Allow-Origin':  '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}

function getDriveClient() {
  const clientId     = process.env.GOOGLE_OAUTH_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_OAUTH_CLIENT_SECRET;
  const refreshToken = process.env.GOOGLE_OAUTH_REFRESH_TOKEN;

  if (!clientId || !clientSecret || !refreshToken) {
    throw new Error('Faltan credenciales OAuth en .env.local');
  }

  const oauth2Client = new google.auth.OAuth2(clientId, clientSecret);
  oauth2Client.setCredentials({ refresh_token: refreshToken });
  return google.drive({ version: 'v3', auth: oauth2Client });
}

export async function GET(req) {
  const { error: errAuth, status } = await verificarSesion(req, getSupabaseAdmin());
  if (errAuth) return new Response(errAuth, { status, headers: CORS });

  const { searchParams } = new URL(req.url);
  const id = searchParams.get('id');

  if (!id || !/^[\w-]{10,}$/.test(id)) {
    return new Response('ID inválido', { status: 400, headers: CORS });
  }

  try {
    const drive = getDriveClient();

    // Obtener metadatos para saber el mimeType
    const meta = await drive.files.get({ fileId: id, fields: 'mimeType,name' });
    const mimeType = meta.data.mimeType || 'image/jpeg';

    // Descargar el contenido
    const fileRes = await drive.files.get(
      { fileId: id, alt: 'media' },
      { responseType: 'arraybuffer' }
    );

    return new Response(Buffer.from(fileRes.data), {
      headers: {
        'Content-Type':  mimeType,
        'Cache-Control': 'public, max-age=86400',
        ...CORS,
      },
    });

  } catch (err) {
    const msg = err?.message || String(err);
    const esToken = msg.includes('invalid_grant') || msg.includes('Token') || msg.includes('token');
    console.error('[drive-foto] ERROR:', msg);
    if (esToken) {
      console.error('[drive-foto] El refresh token de Google OAuth ha vencido. Regenerar en Vercel → Settings → Environment Variables → GOOGLE_OAUTH_REFRESH_TOKEN');
    }
    return new Response(
      JSON.stringify({ error: msg, hint: esToken ? 'refresh_token_expired' : 'drive_error' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}
