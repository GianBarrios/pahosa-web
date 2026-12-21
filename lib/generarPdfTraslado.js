/**
 * Llena template_traslado.pdf (formato GCTS-F-1083, carta 612 × 792 pt).
 * Origen abajo-izquierda. Coordenadas medidas sobre las líneas del formato.
 * Mismas que src/services/TrasladoPdfService.js de la app: cambiar ambas.
 */
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { escribir } from './generarPdfEliminacion';
import { dibujarFirma } from './firmaPdf';
import { fechaCorta } from './eliminacion';
import { MOTIVOS_RESPONSABLE } from './traslados';

// Mitad izquierda (entrega, envía) y derecha (recibe)
const IZQ = { x0: 23, x1: 278 };
const DER = { x0: 317.5, x1: 572.5 };
const CAMPOS = {
  compania:      { x0: 171, x1: 589, y: 635.5 },
  no_compania:   { x0: 152, x1: 240, y: 607.7 },
  codigo_activo: { x0: 133, x1: 296, y: 552.1 },
  fecha:         { x0: 428, x1: 589, y: 552.1 },
  descripcion:   { x0: 115, x1: 589, y: 524.3 },
  entrega_nombre: { ...IZQ, y: 330.2 }, entrega_codigo:        { ...IZQ, y: 302.3 },
  entrega_unidad: { ...IZQ, y: 274.6 }, entrega_codigo_unidad: { ...IZQ, y: 246.8 },
  recibe_nombre:  { ...DER, y: 330.2 }, recibe_codigo:         { ...DER, y: 302.3 },
  recibe_unidad:  { ...DER, y: 274.6 }, recibe_codigo_unidad:  { ...DER, y: 246.8 },
  envia_autoriza:  { ...IZQ, y: 163.3 }, envia_puesto:  { ...IZQ, y: 135.5 }, envia_gestor:  { ...IZQ, y: 79.9 },
  recibe_autoriza: { ...DER, y: 163.3 }, recibe_puesto: { ...DER, y: 135.5 }, recibe_gestor: { ...DER, y: 79.9 },
};
// Recuadros del motivo, de arriba abajo
const FILAS_MOTIVO = [454.8, 427, 399.2];
const MOTIVO_RESPONSABLE = { x0: 187.5, x1: 278 };
const MOTIVO_UBICACION   = { x0: 482, x1: 572.5 };
const FIRMAS = {
  envia_autoriza:  { x: 75,  y: 105.5, w: 200, h: 24 },
  recibe_autoriza: { x: 370, y: 105.5, w: 200, h: 24 },
  envia_gestor:    { x: 103, y: 37,    w: 190, h: 36 },
  recibe_gestor:   { x: 398, y: 37,    w: 190, h: 36 },
};

export async function llenarPdfTraslado(r) {
  const plantilla = await fetch('/template_traslado.pdf');
  if (!plantilla.ok) throw new Error('No se pudo cargar el formato');
  const pdf  = await PDFDocument.load(await plantilla.arrayBuffer());
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const page = pdf.getPage(0);

  for (const [campo, caja] of Object.entries(CAMPOS)) {
    escribir(page, campo === 'fecha' ? fechaCorta(r.fecha) : r[campo], caja, font);
  }

  const i = MOTIVOS_RESPONSABLE.indexOf(r.motivo_responsable);
  if (i >= 0) escribir(page, 'X', { ...MOTIVO_RESPONSABLE, y: FILAS_MOTIVO[i] }, font);
  const ubicacion = [r.ubicacion === 'Temporal' && 'X', r.tiempo_prestamo, r.ubicacion === 'Definitiva' && 'X'];
  ubicacion.forEach((v, n) => escribir(page, v || '', { ...MOTIVO_UBICACION, y: FILAS_MOTIVO[n] }, font));

  for (const [key, casilla] of Object.entries(FIRMAS)) {
    if (!r.firmas?.[key]) continue;
    const bin = atob(r.firmas[key].split(',').pop());
    await dibujarFirma(pdf, page, Uint8Array.from(bin, c => c.charCodeAt(0)), casilla);
  }
  return pdf.save();
}

/** Genera y descarga el PDF */
export async function descargarPdfTraslado(r) {
  const bytes = await llenarPdfTraslado(r);
  const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `Traslado_AF${String(r.codigo_activo || '').replace(/[^A-Za-z0-9]+/g, '_')}_${r.fecha || ''}.pdf`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
