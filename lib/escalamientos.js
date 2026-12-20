// Opciones del formato de escalamientos de Soporte Técnico a Infraestructura.
export const ESTADOS = ['Escalado', 'En proceso', 'Resuelto'];
export const TONO_ESTADO = { 'Escalado': 'aviso', 'En proceso': 'info', 'Resuelto': 'ok' };

export const PRIORIDADES = ['Baja', 'Media', 'Alta', 'Crítica'];
export const TONO_PRIORIDAD = { 'Baja': 'neutro', 'Media': 'info', 'Alta': 'aviso', 'Crítica': 'mal' };

// Sugerencias: el formato deja estos campos libres
export const TIPOS_REQUERIMIENTO = ['Incidente', 'Solicitud', 'Cambio', 'Consulta'];
export const SERVICIOS = [
  'Internet', 'Red local', 'Red inalámbrica', 'VPN', 'Telefonía IP', 'Correo', 'Servidores',
  'Carpetas compartidas', 'Dominio y usuarios', 'Cámaras', 'Impresión',
];

export const esIP = v => /^(25[0-5]|2[0-4]\d|1?\d?\d)(\.(25[0-5]|2[0-4]\d|1?\d?\d)){3}$/.test(v);

/** '14:30' → '02:30 PM' */
export function hora12(hora) {
  const [h, m] = String(hora || '').split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m) || m === undefined) return '';
  return `${String(h % 12 || 12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`;
}
