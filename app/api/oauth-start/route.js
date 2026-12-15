// RUTA TEMPORAL — Solo para obtener el refresh token de Google OAuth
// Después de completar el proceso, puedes eliminar esta carpeta.
// Protegida por ALLOW_OAUTH_SETUP: solo responde si esa variable está en
// "true" en el entorno donde corre (actívala solo localmente, nunca en Vercel).

import { google } from 'googleapis';

export async function GET() {
  if (process.env.ALLOW_OAUTH_SETUP !== 'true') {
    return new Response('No disponible.', { status: 404 });
  }

  const clientId     = process.env.GOOGLE_OAUTH_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_OAUTH_CLIENT_SECRET;

  if (!clientId || clientId === 'PEGA_AQUI_EL_CLIENT_ID') {
    return new Response(
      '<h2>❌ Falta configurar</h2><p>Agrega GOOGLE_OAUTH_CLIENT_ID y GOOGLE_OAUTH_CLIENT_SECRET en .env.local y reinicia el servidor.</p>',
      { headers: { 'Content-Type': 'text/html; charset=utf-8' } }
    );
  }

  const oauth2Client = new google.auth.OAuth2(
    clientId,
    clientSecret,
    'http://localhost:3000/api/oauth-callback'
  );

  const authUrl = oauth2Client.generateAuthUrl({
    access_type: 'offline',
    scope: [
      'https://www.googleapis.com/auth/drive.file',        // subir fotos/archivos a Drive
      'https://www.googleapis.com/auth/spreadsheets',      // leer y escribir Google Sheets
    ],
    prompt: 'consent', // Necesario para obtener refresh_token siempre
  });

  return Response.redirect(authUrl);
}
