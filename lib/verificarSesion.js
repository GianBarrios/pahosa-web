// Verifica que la petición venga de CUALQUIER usuario autenticado y activo
// (a diferencia de verificarSupervisor, que exige rol de supervisor).
// Se usa en rutas que cualquier técnico puede llamar, como las de fotos.
// El token puede venir en el header Authorization (fetch/POST normales) o en
// el query string `?token=` (para peticiones de <img src>, que no pueden
// mandar headers propios).
export function tokenDeRequest(req) {
  const authHeader = req.headers.get('authorization') || '';
  if (authHeader.startsWith('Bearer ')) return authHeader.slice(7);
  const { searchParams } = new URL(req.url);
  return searchParams.get('token');
}

export async function verificarSesion(req, admin) {
  const token = tokenDeRequest(req);
  if (!token) return { error: 'No autenticado', status: 401 };

  const { data: { user }, error: errUser } = await admin.auth.getUser(token);
  if (errUser || !user) return { error: 'Sesión inválida', status: 401 };

  const { data: perfil, error: errPerfil } = await admin
    .from('profiles').select('activo').eq('id', user.id).single();
  if (errPerfil || !perfil) return { error: 'Perfil no encontrado', status: 403 };
  if (perfil.activo === false) return { error: 'Cuenta desactivada', status: 403 };

  return { user };
}
