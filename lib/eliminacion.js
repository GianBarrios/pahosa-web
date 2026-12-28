// Opciones del formato GINFS-F-1621 (Eliminación de Información), en su orden impreso.
export const MOTIVOS = ['Obsolescencia', 'Reasignación', 'Dañado sin reparación', 'Otro'];
export const TIPOS = [
  'Formateo de medio de almacenamiento',
  'Perforación de medio de almacenamiento',
  'Destrucción de medio de almacenamiento',
  'Otro',
];
export const ESTADOS = ['Pendiente de firmar', 'Firmada'];
// Creado por la baja de una computadora (supabase/eliminacion_desde_baja.sql); al completarlo pasa a ESTADOS
export const POR_REALIZAR = 'Por realizar';
export const porRealizar = r => r?.estado === POR_REALIZAR;

// Caracteres que caben en cada renglón impreso (el segundo es más corto)
export const RENGLONES_OTRO = [68, 38];
export const RENGLONES_OBSERVACIONES = [68, 36];

/** Fecha de hoy 'AAAA-MM-DD' en hora local */
export function hoyISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** 'AAAA-MM-DD' → 'DD/MM/AAAA', sin pasar por Date para no cambiar de día */
export function fechaCorta(iso) {
  const [a, m, d] = String(iso || '').slice(0, 10).split('-');
  return d ? `${d}/${m}/${a}` : '';
}
