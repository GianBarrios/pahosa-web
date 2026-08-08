import { getSupabaseAdmin } from '../../../lib/supabaseAdmin';

export async function POST(req) {
  try {
    const { id, ...campos } = await req.json();
    if (!id) return Response.json({ error: 'Falta id' }, { status: 400 });

    const admin = getSupabaseAdmin();
    const { error } = await admin.from('profiles').update(campos).eq('id', id);
    if (error) throw error;

    return Response.json({ ok: true });
  } catch (err) {
    return Response.json({ error: err.message || String(err) }, { status: 400 });
  }
}
