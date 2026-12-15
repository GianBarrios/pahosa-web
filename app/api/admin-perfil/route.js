import { getSupabaseAdmin } from '../../../lib/supabaseAdmin';
import { verificarSupervisor } from '../../../lib/verificarSupervisor';

// Único conjunto de columnas que esta ruta puede tocar — nunca aceptar campos arbitrarios
// del body, o cualquier autenticado podría escalar su propio rol a supervisor.
const CAMPOS_PERMITIDOS = ['rol', 'activo', 'empresa', 'areas_permitidas', 'modulos_permitidos'];

export async function POST(req) {
  try {
    const admin = getSupabaseAdmin();
    const { user, error: errAuth, status } = await verificarSupervisor(req, admin);
    if (errAuth) return Response.json({ error: errAuth }, { status });

    const { id, ...resto } = await req.json();
    if (!id) return Response.json({ error: 'Falta id' }, { status: 400 });

    const campos = {};
    for (const campo of CAMPOS_PERMITIDOS) {
      if (campo in resto) campos[campo] = resto[campo];
    }
    if (Object.keys(campos).length === 0) {
      return Response.json({ error: 'Ningún campo editable en la solicitud' }, { status: 400 });
    }
    if (id === user.id && ('rol' in campos || 'activo' in campos)) {
      return Response.json({ error: 'No puedes cambiar tu propio rol o estado' }, { status: 400 });
    }
    for (const campo of ['areas_permitidas', 'modulos_permitidos']) {
      if (campo in campos && campos[campo] !== null && !Array.isArray(campos[campo])) {
        return Response.json({ error: `${campo} debe ser un arreglo o null` }, { status: 400 });
      }
    }

    const { error } = await admin.from('profiles').update(campos).eq('id', id);
    if (error) throw error;

    // "activo" también debe bloquear/permitir el login real, no solo la etiqueta visual.
    if ('activo' in campos) {
      const { error: errBan } = await admin.auth.admin.updateUserById(id, {
        ban_duration: campos.activo ? 'none' : '876000h', // ~100 años: desactivación indefinida
      });
      if (errBan) throw errBan;
    }

    return Response.json({ ok: true });
  } catch (err) {
    return Response.json({ error: err.message || String(err) }, { status: 400 });
  }
}
