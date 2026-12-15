// Proxy server-side para imágenes de Supabase Storage.
// Evita el error de CORS al hacer fetch desde el navegador.
// Uso: /api/foto?url=https://...supabase.co/...

import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '../../../lib/supabaseAdmin';
import { verificarSesion } from '../../../lib/verificarSesion';

export async function GET(request) {
  const { error: errAuth, status } = await verificarSesion(request, getSupabaseAdmin());
  if (errAuth) return NextResponse.json({ error: errAuth }, { status });

  const { searchParams } = new URL(request.url);
  const url = searchParams.get('url');

  if (!url) {
    return NextResponse.json({ error: 'url requerida' }, { status: 400 });
  }

  // Solo permitir URLs de nuestro propio proyecto de Supabase (comparar el
  // hostname exacto, no con startsWith: "supabase.co.atacante.com" también
  // "empieza" con nuestra URL como texto, aunque sea un dominio distinto).
  let destino, origen;
  try {
    destino = new URL(url);
    origen  = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL);
  } catch {
    return NextResponse.json({ error: 'URL inválida' }, { status: 400 });
  }
  if (destino.hostname !== origen.hostname) {
    return NextResponse.json({ error: 'URL no permitida' }, { status: 403 });
  }

  try {
    const resp = await fetch(url);
    if (!resp.ok) {
      return NextResponse.json({ error: 'No se pudo obtener la imagen' }, { status: resp.status });
    }

    const buffer      = await resp.arrayBuffer();
    const contentType = resp.headers.get('content-type') || 'image/jpeg';

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        'Content-Type':  contentType,
        'Cache-Control': 'public, max-age=86400',
      },
    });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
