/**
 * Llena template_prestamo.pdf (formato INFO-DG-FOR-16, carta 612 × 792 pt).
 * Origen abajo-izquierda. Coordenadas medidas sobre las líneas del formato.
 * Mismas que src/services/PrestamoPdfService.js de la app: cambiar ambas.
 */
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { escribir } from './generarPdfEliminacion';
import { acomodar } from './generarPdfEscalamiento';
import { dibujarFirma } from './firmaPdf';
import { fechaCorta } from './eliminacion';
import { FIRMANTES, textoObservaciones } from './prestamos';

const DATO = { x0: 283.4, x1: 532 };
const FILAS = {
  solicitud: 637.2, codigo_colaborador: 586.7, area: 561.4, nombre_colaborador: 536.1, puesto: 510.8,
  empresa: 485.6, lugar_trabajo: 460.3, correo: 435.0, jefe_inmediato: 409.6,
  ticket: 359.1, motivo: 333.8, tecnico_entrega: 203.0, fecha_entrega: 177.7, fecha_devolucion: 152.5,
};
const OBSERVACIONES = { x: 80.8, w: 450, arriba: 290.2, abajo: 252.9 };
// Tabla de autorizaciones: base de cada fila, en el orden de FIRMANTES
const FILAS_FIRMA = [73.2, 47.9, 22.6];
const NOMBRE = { x0: 165.6, x1: 278.6 };
const FECHA  = { x0: 450.1, x1: 533.4 };
const FIRMA  = { x: 285.8, w: 157, h: 22 };

export async function observacionesCaben(texto) {
  const font = await (await PDFDocument.create()).embedFont(StandardFonts.Helvetica);
  return !!acomodar(texto, font, OBSERVACIONES);
}

export async function llenarPdfPrestamo(r) {
  const plantilla = await fetch('/template_prestamo.pdf');
  if (!plantilla.ok) throw new Error('No se pudo cargar el formato');
  const pdf  = await PDFDocument.load(await plantilla.arrayBuffer());
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const page = pdf.getPage(0);

  const valores = { ...r, fecha_entrega: fechaCorta(r.fecha_entrega), fecha_devolucion: fechaCorta(r.fecha_devolucion) };
  for (const [campo, y] of Object.entries(FILAS)) {
    escribir(page, valores[campo], { ...DATO, y }, font, false, campo !== 'correo');
  }

  const texto = acomodar(textoObservaciones(r), font, OBSERVACIONES);
  if (!texto) throw new Error('las observaciones son demasiado largas para el formato, edítalas para acortarlas');
  texto.lineas.forEach((linea, i) => {
    page.drawText(linea, { x: OBSERVACIONES.x, y: OBSERVACIONES.arriba - texto.size * (1 + i * 1.25), size: texto.size, font });
  });

  for (const [i, { key }] of FIRMANTES.entries()) {
    const a = r.autorizaciones?.[key];
    if (!a) continue;
    const y = FILAS_FIRMA[i] + 9.5;
    escribir(page, a.nombre, { ...NOMBRE, y }, font);
    escribir(page, fechaCorta(a.fecha), { ...FECHA, y }, font);
    if (a.firma) {
      const bin = atob(a.firma.split(',').pop());
      await dibujarFirma(pdf, page, Uint8Array.from(bin, c => c.charCodeAt(0)), { ...FIRMA, y: FILAS_FIRMA[i] + 2 });
    }
  }
  return pdf.save();
}

/** Genera y descarga el PDF */
export async function descargarPdfPrestamo(r) {
  const bytes = await llenarPdfPrestamo(r);
  const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `Prestamo_${String(r.codigo_colaborador || '').replace(/[^A-Za-z0-9]+/g, '_')}_${r.fecha_entrega || ''}.pdf`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
