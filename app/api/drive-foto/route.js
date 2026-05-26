// GET /api/drive-foto?id=DRIVE_FILE_ID
// Proxy autenticado: obtiene la imagen de Google Drive con OAuth del usuario
// y la devuelve al navegador.

import { google } from 'googleapis';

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
  const { searchParams } = new URL(req.url);
  const id = searchParams.get('id');

  if (!id || !/^[\w-]{10,}$/.test(id)) {
    return new Response('ID inválido', { status: 400 });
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
      },
    });

  } catch (err) {
    console.error('[drive-foto]', err);
    return new Response('Error al obtener imagen', { status: 500 });
  }
}
