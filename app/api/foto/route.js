// Proxy server-side para imágenes de Supabase Storage.
// Evita el error de CORS al hacer fetch desde el navegador.
// Uso: /api/foto?url=https://...supabase.co/...

import { NextResponse } from 'next/server';

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const url = searchParams.get('url');

  if (!url) {
    return NextResponse.json({ error: 'url requerida' }, { status: 400 });
  }

  // Solo permitir URLs de nuestro Supabase
  const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!url.startsWith(SUPABASE_URL)) {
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
