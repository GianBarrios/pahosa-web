/**
 * Elimina etiquetas HTML, scripts y atributos de evento de un texto.
 * Se aplica antes de guardar cualquier dato en Supabase o Google Sheets.
 */
function limpiarTexto(str) {
  if (typeof str !== 'string') return str;
  return str
    // Eliminar bloques <script>...</script>
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    // Eliminar cualquier etiqueta HTML (<b>, <img>, <a href=...>, etc.)
    .replace(/<[^>]+>/g, '')
    // Eliminar protocolo javascript:
    .replace(/javascript\s*:/gi, '')
    // Eliminar manejadores de evento inline (onclick=, onerror=, etc.)
    .replace(/on[a-z]+\s*=\s*/gi, '')
    // Eliminar data: URIs
    .replace(/data\s*:/gi, '')
    // Limpiar espacios extra generados por las eliminaciones anteriores
    .replace(/\s{3,}/g, '  ')
    .trim();
}

/**
 * Recorre recursivamente un objeto y limpia todos sus valores de tipo string.
 * Soporta objetos anidados (como diagnostico, bajas, fotos).
 */
export function sanitizarObjeto(obj) {
  if (obj === null || obj === undefined) return obj;
  if (typeof obj === 'string') return limpiarTexto(obj);
  if (typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.map(sanitizarObjeto);

  const resultado = {};
  for (const [clave, valor] of Object.entries(obj)) {
    resultado[clave] = sanitizarObjeto(valor);
  }
  return resultado;
}
