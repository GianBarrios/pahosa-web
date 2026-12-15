// Segmentación de acceso por módulo (técnicos) y por área (supervisores).
// Enforcement es solo de interfaz (no hay RLS detrás de esto): decisión explícita
// del dueño del proyecto, priorizando velocidad de construcción.

// Un técnico sin lista (null/[]) ve todos los módulos — así los usuarios existentes
// no quedan bloqueados al desplegar este cambio; la restricción es opt-in por supervisor.
export function moduloPermitido(perfil, href) {
  if (!perfil || perfil.rol === 'supervisor') return true;
  const lista = perfil.modulos_permitidos;
  if (!Array.isArray(lista) || lista.length === 0) return true;
  return lista.includes(href);
}

export function tieneAreasRestringidas(perfil) {
  return perfil?.rol === 'supervisor' && Array.isArray(perfil.areas_permitidas) && perfil.areas_permitidas.length > 0;
}

// Filtra una lista de registros por el campo de área indicado, para supervisores con
// áreas asignadas. Un registro sin ese campo (dato histórico sin etiquetar) se conserva
// siempre, para no ocultar información antigua que aún no tiene área asignada.
export function filtrarPorArea(lista, perfil, campo = 'area_atencion') {
  if (!Array.isArray(lista) || !tieneAreasRestringidas(perfil)) return lista;
  const permitidas = perfil.areas_permitidas.map(a => (a || '').toUpperCase());
  return lista.filter(r => {
    const valor = (r?.[campo] || '').toUpperCase();
    return !valor || permitidas.includes(valor);
  });
}
