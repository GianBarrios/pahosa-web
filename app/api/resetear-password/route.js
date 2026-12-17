import { getSupabaseAdmin } from '../../../lib/supabaseAdmin';
import { verificarSupervisor } from '../../../lib/verificarSupervisor';

export async function POST(req) {
  try {
    const admin = getSupabaseAdmin();
    const { error: errAuth, status } = await verificarSupervisor(req, admin);
    if (errAuth) return Response.json({ error: errAuth }, { status });

    const { id, password } = await req.json();
    if (!id || !password) return Response.json({ error: 'Faltan campos obligatorios' }, { status: 400 });
    if (password.length < 6) return Response.json({ error: 'La contraseña debe tener al menos 6 caracteres' }, { status: 400 });

    const { error: errPass } = await admin.auth.admin.updateUserById(id, { password });
    if (errPass) throw errPass;

    // Forzar a que el usuario la cambie por una propia en su próximo ingreso.
    const { error: errPerfil } = await admin.from('profiles').update({ must_change_password: true }).eq('id', id);
    if (errPerfil) throw errPerfil;

    return Response.json({ ok: true });
  } catch (err) {
    return Response.json({ error: err.message || String(err) }, { status: 400 });
  }
}
