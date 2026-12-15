// Verifica que la petición venga de un usuario autenticado con rol 'supervisor'.
// Se usa en las rutas de API que administran usuarios (crear, eliminar, editar perfil),
// que de otro modo usan la service_role key sin ningún control de acceso propio.
export async function verificarSupervisor(req, admin) {
  const authHeader = req.headers.get('authorization') || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
  if (!token) return { error: 'No autenticado', status: 401 };

  const { data: { user }, error: errUser } = await admin.auth.getUser(token);
  if (errUser || !user) return { error: 'Sesión inválida', status: 401 };

  const { data: perfil, error: errPerfil } = await admin
    .from('profiles').select('rol, activo').eq('id', user.id).single();
  if (errPerfil || !perfil) return { error: 'Perfil no encontrado', status: 403 };
  if (perfil.activo === false) return { error: 'Cuenta desactivada', status: 403 };
  if (perfil.rol !== 'supervisor') return { error: 'Requiere permisos de supervisor', status: 403 };

  return { user };
}
