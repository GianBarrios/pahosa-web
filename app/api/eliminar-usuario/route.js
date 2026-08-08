import { getSupabaseAdmin } from '../../../lib/supabaseAdmin';

export async function POST(req) {
  try {
    const { id } = await req.json();
    if (!id) return Response.json({ error: 'Falta id' }, { status: 400 });

    const admin = getSupabaseAdmin();

    await admin.from('profiles').delete().eq('id', id);
    const { error } = await admin.auth.admin.deleteUser(id);
    if (error) throw error;

    return Response.json({ ok: true });
  } catch (err) {
    return Response.json({ error: err.message || String(err) }, { status: 400 });
  }
}
