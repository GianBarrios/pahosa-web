/**
 * Llena template_eliminacion.pdf (formato GINFS-F-1621, carta 612 × 792 pt).
 * Origen abajo-izquierda. Coordenadas medidas sobre las líneas del formato.
 */
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { dibujarFirma } from './firmaPdf';
import { headersDeSesion } from './supabase';
import { MOTIVOS, TIPOS, fechaCorta } from './eliminacion';

const NEGRO = rgb(0, 0, 0);
const TAM = 9;

const CAMPOS = {
  fecha:         { x0: 116.7, x1: 248.2, y: 625.6 },
  codigo_activo: { x0: 165.9, x1: 253.5, y: 598.7 },
  tipo_activo:   { x0: 324.9, x1: 461.9, y: 598.7 },
  marca:         { x0: 118.9, x1: 195.6, y: 585.3 },
  modelo:        { x0: 238.5, x1: 309.7, y: 585.3 },
  numero_serie:  { x0: 392.8, x1: 464.0, y: 585.3 },
};
// Centro de cada casilla, en el orden de MOTIVOS y TIPOS
const CASILLAS_MOTIVO = [[475.8, 546.3], [475.8, 532.3], [476.2, 519.4], [476.2, 505.3]];
const CASILLAS_TIPO   = [[475.8, 440.2], [476.3, 426.5], [476.2, 412.9], [476.2, 398.6]];
const RENGLONES = {
  motivo_otro:   [{ x0: 85.1, x1: 523.1, y: 491.3 }, { x0: 85.1, x1: 337.0, y: 477.9 }],
  tipo_otro:     [{ x0: 85.1, x1: 523.1, y: 383.9 }, { x0: 85.1, x1: 337.0, y: 370.4 }],
  observaciones: [{ x0: 85.1, x1: 523.2, y: 330.1 }, { x0: 85.1, x1: 326.0, y: 316.6 }],
};
const CUADRO_IMAGENES = { x: 93, y: 159, w: 428, h: 114 };
// "Nombre y Firma" comparten una línea: nombre a la izquierda, firma a la derecha
const NOMBRE = { x0: 153.9, x1: 250, y: 127.4 };
const FIRMA  = { x: 254, y: 122, w: 75, h: 30 };

// Helvetica estándar solo tiene Latin-1: lo demás se cambia para que el PDF no falle
export function limpio(v, font, mayusculas = true) {
  const base  = String(v ?? '').trim();
  const texto = (mayusculas ? base.toUpperCase() : base)
    .replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/[\r\n\t]+/g, ' ');
  return [...texto].map(c => { try { font.encodeText(c); return c; } catch { return '?'; } }).join('');
}

/** Escribe dentro de [x0, x1]; si no cabe, reduce la letra */
export function escribir(page, valor, { x0, x1, y }, font, centrado = true, mayusculas = true) {
  const texto = limpio(valor, font, mayusculas);
  if (!texto) return;
  const ancho = font.widthOfTextAtSize(texto, TAM);
  const size  = TAM * Math.min(1, (x1 - x0 - 2) / ancho);
  const sobra = x1 - x0 - font.widthOfTextAtSize(texto, size);
  page.drawText(texto, { x: x0 + (centrado ? sobra / 2 : 1), y, size, font, color: NEGRO });
}

function marcar(page, [cx, cy], font) {
  const ancho = font.widthOfTextAtSize('X', TAM);
  page.drawText('X', { x: cx - ancho / 2, y: cy - font.heightAtSize(TAM, { descender: false }) * 0.5, size: TAM, font, color: NEGRO });
}

/**
 * Foto → JPEG derecho y liviano. Se redibuja en el navegador porque pdf-lib
 * ignora la rotación de las fotos de celular y no acepta WebP.
 */
export async function fotoComoJpeg(foto) {
  let resp;
  if (foto.driveId)      resp = await fetch(`/api/drive-foto?id=${encodeURIComponent(foto.driveId)}`, { headers: await headersDeSesion() });
  else if (foto.dataUrl) resp = await fetch(foto.dataUrl);
  else return null;
  if (!resp.ok) throw new Error(`HTTP ${resp.status}`);

  const imagen = await createImageBitmap(await resp.blob(), { imageOrientation: 'from-image' });
  const escala = Math.min(1, 1400 / Math.max(imagen.width, imagen.height));
  const lienzo = document.createElement('canvas');
  lienzo.width  = Math.max(1, Math.round(imagen.width * escala));
  lienzo.height = Math.max(1, Math.round(imagen.height * escala));
  const ctx = lienzo.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, lienzo.width, lienzo.height);
  ctx.drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
  const blob = await new Promise(ok => lienzo.toBlob(ok, 'image/jpeg', 0.85));
  return new Uint8Array(await blob.arrayBuffer());
}

/** Llena el formato. Devuelve los bytes y qué fotos no se pudieron incluir. */
export async function llenarPdfEliminacion(r) {
  const plantilla = await fetch('/template_eliminacion.pdf');
  if (!plantilla.ok) throw new Error('No se pudo cargar el formato');
  const pdf   = await PDFDocument.load(await plantilla.arrayBuffer());
  const font  = await pdf.embedFont(StandardFonts.Helvetica);
  const negra = await pdf.embedFont(StandardFonts.HelveticaBold);
  const page  = pdf.getPage(0);

  for (const [campo, caja] of Object.entries(CAMPOS)) {
    escribir(page, campo === 'fecha' ? fechaCorta(r.fecha) : r[campo], caja, font);
  }

  MOTIVOS.forEach((m, i) => { if (r.motivo === m) marcar(page, CASILLAS_MOTIVO[i], negra); });
  TIPOS.forEach((t, i) => { if (r.tipos?.includes(t)) marcar(page, CASILLAS_TIPO[i], negra); });

  const textos = {
    motivo_otro:   r.motivo === 'Otro' ? r.motivo_otro : '',
    tipo_otro:     r.tipos?.includes('Otro') ? r.tipo_otro : '',
    observaciones: r.observaciones,
  };
  for (const [campo, cajas] of Object.entries(RENGLONES)) {
    const lineas = String(textos[campo] || '').split('\n');
    cajas.forEach((caja, i) => escribir(page, lineas[i], caja, font, false));
  }

  // Una foto ocupa todo el cuadro; dos se reparten el ancho. Sin deformar.
  const fotosFallidas = [];
  const fotos = [['Foto 1', r.fotos?.foto1], ['Foto 2', r.fotos?.foto2]].filter(([, f]) => f);
  const separacion = 8;
  const ancho = (CUADRO_IMAGENES.w - separacion * (fotos.length - 1)) / (fotos.length || 1);
  for (const [i, [nombre, foto]] of fotos.entries()) {
    try {
      const bytes = await fotoComoJpeg(foto);
      if (!bytes) continue;
      const img = await pdf.embedJpg(bytes);
      const { width, height } = img.scaleToFit(ancho, CUADRO_IMAGENES.h);
      page.drawImage(img, {
        x: CUADRO_IMAGENES.x + i * (ancho + separacion) + (ancho - width) / 2,
        y: CUADRO_IMAGENES.y + (CUADRO_IMAGENES.h - height) / 2,
        width, height,
      });
    } catch (e) {
      console.error(`[pdf eliminación] ${nombre}:`, e);
      fotosFallidas.push(nombre);
    }
  }

  escribir(page, r.elaborado_por, r.firma ? NOMBRE : { ...NOMBRE, x1: 329 }, font);
  if (r.firma) {
    const bin = atob(r.firma.split(',').pop());
    await dibujarFirma(pdf, page, Uint8Array.from(bin, c => c.charCodeAt(0)), FIRMA);
  }

  return { bytes: await pdf.save(), fotosFallidas };
}

/** Genera y descarga el PDF. Devuelve las fotos que no se pudieron incluir. */
export async function descargarPdfEliminacion(r) {
  const { bytes, fotosFallidas } = await llenarPdfEliminacion(r);
  const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `Eliminacion_AF${String(r.codigo_activo || '').replace(/[^A-Za-z0-9]+/g, '_')}_${r.fecha || ''}.pdf`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  return fotosFallidas;
}
