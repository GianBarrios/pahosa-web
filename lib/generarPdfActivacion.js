/** Genera el PDF de Activación de Office. El dibujo del formato está en formatoActivacion.js. */
import { PDFDocument } from 'pdf-lib';
import { FOTOS } from './activaciones';
import { fechaCorta } from './eliminacion';
import { dibujarFormato } from './formatoActivacion';
import { fotoComoJpeg, limpio } from './generarPdfEliminacion';

/** Devuelve los bytes y el nombre de las fotos que no se pudieron incluir */
export async function llenarPdfActivacion(r) {
  const pdf = await PDFDocument.create();
  const { page, cajas } = await dibujarFormato(pdf, { ...r, fecha_activacion: fechaCorta(r.fecha_activacion) }, limpio);

  const fotosFallidas = [];
  for (const { key, label } of FOTOS) {
    if (!r.fotos?.[key]) continue;
    try {
      const { x, y, w, h } = cajas[key];
      const img = await pdf.embedJpg(await fotoComoJpeg(r.fotos[key]));
      const { width, height } = img.scaleToFit(w, h);
      page.drawImage(img, { x: x + (w - width) / 2, y: y + h - height, width, height });
    } catch (e) {
      console.error(`[pdf activación] ${label}:`, e);
      fotosFallidas.push(label);
    }
  }
  return { bytes: await pdf.save(), fotosFallidas };
}

/** Genera y descarga el PDF. Devuelve las fotos que no se pudieron incluir. */
export async function descargarPdfActivacion(r) {
  const { bytes, fotosFallidas } = await llenarPdfActivacion(r);
  const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `Activacion_Office_AF${String(r.codigo_activo || '').replace(/[^A-Za-z0-9]+/g, '_')}_${r.fecha_activacion || ''}.pdf`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  return fotosFallidas;
}
