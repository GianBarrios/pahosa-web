import { getSupabaseAdmin } from '../../../lib/supabaseAdmin';
import { verificarSupervisor } from '../../../lib/verificarSupervisor';

export async function POST(req) {
  try {
    const admin = getSupabaseAdmin();
    const { user, error: errAuth, status } = await verificarSupervisor(req, admin);
    if (errAuth) return Response.json({ error: errAuth }, { status });

    const { id } = await req.json();
    if (!id) return Response.json({ error: 'Falta id' }, { status: 400 });
    if (id === user.id) return Response.json({ error: 'No puedes eliminar tu propia cuenta' }, { status: 400 });

    await admin.from('profiles').delete().eq('id', id);
    const { error } = await admin.auth.admin.deleteUser(id);
    if (error) throw error;

    return Response.json({ ok: true });
  } catch (err) {
    return Response.json({ error: err.message || String(err) }, { status: 400 });
  }
}
