// RUTA TEMPORAL — Recibe el código de Google y devuelve el refresh token
// Después de copiar el refresh token, puedes eliminar esta carpeta.
// Protegida por ALLOW_OAUTH_SETUP: ver app/api/oauth-start/route.js.

import { google } from 'googleapis';

export async function GET(req) {
  if (process.env.ALLOW_OAUTH_SETUP !== 'true') {
    return new Response('No disponible.', { status: 404 });
  }

  const { searchParams } = new URL(req.url);
  const code  = searchParams.get('code');
  const error = searchParams.get('error');

  if (error) {
    return new Response(
      `<h2>❌ Autorización cancelada</h2><p>Google respondió: ${error}</p>`,
      { headers: { 'Content-Type': 'text/html; charset=utf-8' } }
    );
  }

  if (!code) {
    return new Response(
      '<h2>❌ No se recibió código</h2><p>Intenta de nuevo desde /api/oauth-start</p>',
      { headers: { 'Content-Type': 'text/html; charset=utf-8' } }
    );
  }

  try {
    const oauth2Client = new google.auth.OAuth2(
      process.env.GOOGLE_OAUTH_CLIENT_ID,
      process.env.GOOGLE_OAUTH_CLIENT_SECRET,
      'http://localhost:3000/api/oauth-callback'
    );

    const { tokens } = await oauth2Client.getToken(code);

    if (!tokens.refresh_token) {
      return new Response(`
        <h2>⚠️ No se obtuvo refresh_token</h2>
        <p>Esto ocurre si ya autorizaste esta app antes. Sigue estos pasos:</p>
        <ol>
          <li>Ve a <a href="https://myaccount.google.com/permissions">myaccount.google.com/permissions</a></li>
          <li>Busca "pahosa" y revoca el acceso</li>
          <li>Vuelve a <a href="/api/oauth-start">/api/oauth-start</a></li>
        </ol>
      `, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    }

    return new Response(`<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8"/>
  <title>OAuth exitoso</title>
  <style>
    body { font-family: Arial, sans-serif; max-width: 700px; margin: 40px auto; padding: 0 20px; }
    .token-box { background: #f0f7f0; border: 2px solid #4caf50; border-radius: 8px; padding: 16px; word-break: break-all; font-family: monospace; font-size: 13px; }
    .env-box { background: #1e1e1e; color: #9cdcfe; border-radius: 8px; padding: 16px; font-family: monospace; font-size: 13px; white-space: pre-wrap; word-break: break-all; }
    button { background: #4caf50; color: white; border: none; padding: 10px 20px; border-radius: 6px; cursor: pointer; font-size: 14px; margin-top: 10px; }
  </style>
</head>
<body>
  <h2>✅ ¡Autorización exitosa!</h2>
  <p>Copia la siguiente línea y agrégala a tu archivo <strong>.env.local</strong>:</p>
  <div class="env-box">GOOGLE_OAUTH_REFRESH_TOKEN=${tokens.refresh_token}</div>
  <button onclick="navigator.clipboard.writeText('GOOGLE_OAUTH_REFRESH_TOKEN=${tokens.refresh_token}').then(()=>this.textContent='¡Copiado!')">
    Copiar al portapapeles
  </button>
  <hr style="margin: 30px 0"/>
  <h3>Próximos pasos:</h3>
  <ol>
    <li>Pega la línea de arriba en <code>pahosa-web/.env.local</code></li>
    <li>Reinicia el servidor: <code>npm run dev</code></li>
    <li>¡Listo! Las fotos y archivos se guardarán en tu Google Drive</li>
  </ol>
  <p style="color:#888; font-size:12px">Puedes eliminar las carpetas <code>app/api/oauth-start</code> y <code>app/api/oauth-callback</code> cuando termines.</p>
</body>
</html>`, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });

  } catch (err) {
    return new Response(
      `<h2>❌ Error al obtener tokens</h2><pre>${err.message}</pre>`,
      { headers: { 'Content-Type': 'text/html; charset=utf-8' } }
    );
  }
}
