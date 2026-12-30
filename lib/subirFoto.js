// Prepara y sube las fotos de los formularios a Google Drive (/api/upload-foto).
import { supabase } from './supabase';

const MAX_BYTES = 3 * 1024 * 1024; // Vercel rechaza peticiones de más de 4.5 MB, y el base64 pesa 1/3 más
const MAX_LADO  = 2200;

function leerDataUrl(blob) {
  return new Promise((ok, mal) => {
    const r = new FileReader();
    r.onload  = () => ok(r.result);
    r.onerror = () => mal(new Error('No se pudo leer la imagen. Guárdala en tu equipo y vuelve a elegirla.'));
    r.readAsDataURL(blob);
  });
}

/* Devuelve la imagen como dataUrl. Solo convierte a JPG las muy pesadas o las que el PDF no admite. */
export async function prepararFoto(file) {
  const original = await leerDataUrl(file);
  if (/^image\/(png|jpeg)$/.test(file.type) && file.size <= MAX_BYTES) return original;
  try {
    const img = new Image();
    img.src = original;
    await img.decode();
    const escala = Math.min(1, MAX_LADO / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width  = Math.round(img.naturalWidth * escala);
    c.height = Math.round(img.naturalHeight * escala);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.88);
  } catch {
    return original; // formato que el navegador no sabe abrir: se envía tal cual
  }
}

function aBlob(dataUrl) {
  const [cabecera, datos] = dataUrl.split(',');
  const bytes = Uint8Array.from(atob(datos), ch => ch.charCodeAt(0));
  return new Blob([bytes], { type: cabecera.slice(5).split(';')[0] });
}

/* Sube la foto y devuelve su driveId. Si la conexión se corta, lo intenta una vez más en el otro formato que acepta la ruta. */
export async function subirFoto(dataUrl, nombre) {
  const blob = aBlob(dataUrl);
  const fileName = blob.type === 'image/jpeg' ? nombre.replace(/\.[^.]*$/, '') + '.jpg' : nombre;
  const { data: { session } } = await supabase.auth.getSession();
  const auth = session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {};

  const form = new FormData();
  form.append('file', blob, fileName);
  let res;
  try {
    res = await fetch('/api/upload-foto', { method: 'POST', headers: auth, body: form });
  } catch {
    await new Promise(r => setTimeout(r, 1500));
    try {
      res = await fetch('/api/upload-foto', {
        method: 'POST',
        headers: { ...auth, 'Content-Type': 'application/json' },
        body: JSON.stringify({ base64: dataUrl, mimeType: blob.type, fileName }),
      });
    } catch {
      throw new Error('Se cortó la conexión al subir la foto');
    }
  }
  if (res.status === 413) throw new Error('La imagen es demasiado pesada');
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.driveId) throw new Error(data.error || 'Error al subir la foto');
  return data.driveId;
}
