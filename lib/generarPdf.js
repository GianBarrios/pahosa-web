/**
 * generarPdf.js — Genera el PDF de baja usando template_pdf.pdf como base (web).
 * Usa pdf-lib para superponer texto e imágenes sobre el template con coordenadas
 * exactas, produciendo un resultado IDÉNTICO al de la app móvil (PdfService.js).
 *
 * Sistema de coordenadas pdf-lib:
 *   Origen (0,0) en ESQUINA INFERIOR-IZQUIERDA.
 *   Y crece hacia ARRIBA. Página A4 = 595.3 × 841.9 pt.
 */

import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

// ─── Color ────────────────────────────────────────────────────────────────────
const BLACK = rgb(0, 0, 0);

// ─── Tamaños de fuente ────────────────────────────────────────────────────────
const FS    = 8;   // campos normales
const FS_SM = 7;   // texto de firma (nombre responsable)

// ─── Helpers ──────────────────────────────────────────────────────────────────

function s(v) { return v ? String(v).trim() : ''; }

function txt(page, value, x, y, font, size = FS) {
  const text = s(value);
  if (!text) return;
  page.drawText(text, { x, y, size, font, color: BLACK });
}

function multi(page, value, x, yStart, font, maxLines = 8, lineH = 10, size = FS) {
  const lines = s(value).split('\n');
  for (let i = 0; i < Math.min(lines.length, maxLines); i++) {
    if (lines[i].trim()) {
      page.drawText(lines[i], { x, y: yStart - i * lineH, size, font, color: BLACK });
    }
  }
}

function chk(page, checked, x, y, font) {
  if (checked) page.drawText('X', { x, y, size: 7, font, color: BLACK });
}

// ─── Coordenadas — Página 1: DIAGNÓSTICO ─────────────────────────────────────

const P1 = {
  nombre:           { x:  85, y: 650 },
  codigo:           { x: 490, y: 650 },
  empresa:          { x:  85, y: 637 },
  puesto:           { x: 380, y: 637 },
  area:             { x: 165, y: 624 },

  codigoActivo:     { x: 110, y: 600 },
  procesador:       { x: 380, y: 600 },
  equipo:           { x:  85, y: 587 },
  memoriaRam:       { x: 380, y: 587 },
  marcaModelo:      { x: 130, y: 574 },
  tarjetaMadre:     { x: 380, y: 574 },
  sistemaOperativo: { x: 145, y: 561 },
  discoUsado:       { x: 405, y: 561 },
  discoLibre:       { x: 498, y: 561 },

  descFalla:     { x:  40, y: 530, lines: 8,  lh: 11 },
  causaFalla:    { x:  40, y: 437, lines: 5,  lh: 10 },
  solucion:      { x:  40, y: 388, lines: 5,  lh: 10 },
  observaciones: { x:  40, y: 337, lines: 8,  lh: 10 },

  firmaResponsableNombre: { x: 220, y: 233 },
  firmaImagen:            { x: 450, y: 218, w: 110, h: 14 },
};

// ─── Coordenadas — Página 2: BAJAS ───────────────────────────────────────────

const P2 = {
  numCompania:  { x: 130, y: 666 },
  compania:     { x: 270, y: 666 },

  codigoActivo: { x: 175, y: 636 },
  fechaBaja:    { x: 430, y: 636 },
  descripcion:  { x: 125, y: 619 },
  nombreResp:   { x: 175, y: 599 },
  codigoResp:   { x: 450, y: 599 },

  cbFuncionalidad: { x: 293, y: 567 },
  cbDeterioro:     { x: 378, y: 567 },
  cbVenta:         { x: 463, y: 567 },
  cbRobo:          { x: 537, y: 567 },
  cbCatastrofe:    { x: 296, y: 553 },
  cbMalUso:        { x: 387, y: 553 },
  cbSI:            { x: 325, y: 539 },
  cbNO:            { x: 393, y: 539 },

  colaborador: { x: 175, y: 522 },
  codColab:    { x: 490, y: 522 },

  descFalla: [
    { x: 40, y: 479 }, { x: 40, y: 466 }, { x: 40, y: 453 },
  ],
  causaFalla: [
    { x: 40, y: 436 }, { x: 40, y: 423 }, { x: 40, y: 410 },
  ],
  solucion: [
    { x: 40, y: 393 }, { x: 40, y: 380 }, { x: 40, y: 367 },
  ],

  denuncia:    { xSi: 201, xNo: 219, y: 337 },
  reclamo:     { xSi: 381, xNo: 399, y: 337 },
  acta:        { xSi: 488, xNo: 507, y: 337 },
  factura:     { xSi: 201, xNo: 219, y: 317 },
  diagnostico: { xSi: 381, xNo: 399, y: 317 },
  fotografia:  { xSi: 488, xNo: 507, y: 317 },
};

// ─── Coordenadas — Página 3: FOTOS ───────────────────────────────────────────

const P3 = {
  codigoActivo: { x: 200, y: 800 },
  foto1:        { x:  35, y: 500, w: 250, h: 200 },
  foto2:        { x: 310, y: 500, w: 250, h: 200 },
};

// ─── Utilitario: fetch URL → Uint8Array ───────────────────────────────────────

async function fetchBytes(url) {
  const resp = await fetch(url);
  if (!resp.ok) throw new Error(`HTTP ${resp.status} fetching ${url}`);
  const buf = await resp.arrayBuffer();
  return new Uint8Array(buf);
}

// ─── Utilitario: base64 → Uint8Array ─────────────────────────────────────────

function b64ToBytes(b64) {
  const clean = b64.includes(',') ? b64.split(',')[1] : b64;
  const bin   = atob(clean);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

// ─── Detectar tipo de imagen ──────────────────────────────────────────────────

function isPng(bytes) {
  return bytes[0] === 0x89 && bytes[1] === 0x50; // PNG magic
}

// ─── API pública ──────────────────────────────────────────────────────────────

/**
 * Genera el PDF y lo abre en una nueva pestaña para imprimir / guardar.
 * @param {object} diagnostico
 * @param {object} bajas
 * @param {object} fotos  — { foto1: { driveId, url, dataUrl }, foto2: ... }
 * @param {string} [firma] — base64 PNG de la firma digital
 */
export async function abrirPDF(diagnostico, bajas, fotos, firma) {
  const d = diagnostico ?? {};
  const b = bajas       ?? {};

  // 1. Cargar template desde /public
  const templateBytes = await fetchBytes('/template_pdf.pdf');
  const pdfDoc = await PDFDocument.load(templateBytes);
  const font   = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontB  = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const pages  = pdfDoc.getPages();
  const [p1, p2, p3] = pages;

  // ── Página 1: DIAGNÓSTICO ─────────────────────────────────────────────────

  txt(p1, d.nombre,           P1.nombre.x,           P1.nombre.y,           font);
  txt(p1, d.codigo,           P1.codigo.x,           P1.codigo.y,           font);
  txt(p1, d.empresa,          P1.empresa.x,          P1.empresa.y,          font);
  txt(p1, d.puesto,           P1.puesto.x,           P1.puesto.y,           font);
  txt(p1, d.area,             P1.area.x,             P1.area.y,             font);

  txt(p1, d.codigoActivo,     P1.codigoActivo.x,     P1.codigoActivo.y,     font);
  txt(p1, d.procesador,       P1.procesador.x,       P1.procesador.y,       font);
  txt(p1, d.equipo,           P1.equipo.x,           P1.equipo.y,           font);
  txt(p1, d.memoriaRam,       P1.memoriaRam.x,       P1.memoriaRam.y,       font);
  txt(p1, d.marcaModelo,      P1.marcaModelo.x,      P1.marcaModelo.y,      font);
  txt(p1, d.tarjetaMadre,     P1.tarjetaMadre.x,     P1.tarjetaMadre.y,     font);
  txt(p1, d.sistemaOperativo, P1.sistemaOperativo.x, P1.sistemaOperativo.y, font);
  txt(p1, d.discoUsado,       P1.discoUsado.x,       P1.discoUsado.y,       font);
  txt(p1, d.discoLibre,       P1.discoLibre.x,       P1.discoLibre.y,       font);

  multi(p1, d.descripcionFalla, P1.descFalla.x,     P1.descFalla.y,     font, P1.descFalla.lines,     P1.descFalla.lh);
  multi(p1, d.causaFalla,       P1.causaFalla.x,    P1.causaFalla.y,    font, P1.causaFalla.lines,    P1.causaFalla.lh);
  multi(p1, d.solucion,         P1.solucion.x,      P1.solucion.y,      font, P1.solucion.lines,      P1.solucion.lh);
  multi(p1, d.observaciones,    P1.observaciones.x, P1.observaciones.y, font, P1.observaciones.lines, P1.observaciones.lh);

  txt(p1, d.nombre, P1.firmaResponsableNombre.x, P1.firmaResponsableNombre.y, fontB, FS_SM);

  if (firma) {
    try {
      const firmaBytes = b64ToBytes(firma);
      const firmaImg   = await pdfDoc.embedPng(firmaBytes);
      const { w, h, x, y } = P1.firmaImagen;
      p1.drawImage(firmaImg, { x, y, width: w, height: h });
    } catch (e) {
      console.warn('[generarPdf] No se pudo embeber firma:', e.message);
    }
  }

  // ── Página 2: BAJAS ───────────────────────────────────────────────────────

  txt(p2, b.numCompania, P2.numCompania.x, P2.numCompania.y, font);
  txt(p2, d.empresa,     P2.compania.x,    P2.compania.y,    font);

  txt(p2, d.codigoActivo, P2.codigoActivo.x, P2.codigoActivo.y, font);
  txt(p2, b.fechaBaja,    P2.fechaBaja.x,    P2.fechaBaja.y,    font);
  txt(p2, [d.equipo, d.marcaModelo].filter(Boolean).join('  '), P2.descripcion.x, P2.descripcion.y, font);
  txt(p2, d.nombre, P2.nombreResp.x, P2.nombreResp.y, font);
  txt(p2, d.codigo, P2.codigoResp.x, P2.codigoResp.y, font);

  chk(p2, b.motivoFuncionalidad, P2.cbFuncionalidad.x, P2.cbFuncionalidad.y, font);
  chk(p2, b.motivoDeterioro,     P2.cbDeterioro.x,     P2.cbDeterioro.y,     font);
  chk(p2, b.motivoVenta,         P2.cbVenta.x,         P2.cbVenta.y,         font);
  chk(p2, b.motivoRobo,          P2.cbRobo.x,          P2.cbRobo.y,          font);
  chk(p2, b.motivoCatastrofe,    P2.cbCatastrofe.x,    P2.cbCatastrofe.y,    font);
  chk(p2, b.motivoMalUso,        P2.cbMalUso.x,        P2.cbMalUso.y,        font);
  chk(p2, b.procedeSI,           P2.cbSI.x,            P2.cbSI.y,            font);
  chk(p2, b.procedeNO,           P2.cbNO.x,            P2.cbNO.y,            font);

  txt(p2, b.colaboradorCobrar, P2.colaborador.x, P2.colaborador.y, font);
  txt(p2, b.codigoColaborador, P2.codColab.x,    P2.codColab.y,    font);

  const wrapLine = (text, idx) => s(text).split('\n')[idx] || '';
  for (let i = 0; i < P2.descFalla.length; i++)  txt(p2, wrapLine(d.descripcionFalla, i), P2.descFalla[i].x,  P2.descFalla[i].y,  font);
  for (let i = 0; i < P2.causaFalla.length; i++) txt(p2, wrapLine(d.causaFalla, i),       P2.causaFalla[i].x, P2.causaFalla[i].y, font);
  for (let i = 0; i < P2.solucion.length; i++)   txt(p2, wrapLine(d.solucion, i),          P2.solucion[i].x,   P2.solucion[i].y,   font);

  const doc = (pg, field, val) => {
    chk(pg, val,  field.xSi, field.y, font);
    chk(pg, !val, field.xNo, field.y, font);
  };
  doc(p2, P2.denuncia,    b.denunciaMP);
  doc(p2, P2.reclamo,     b.reclamoSeguro);
  doc(p2, P2.acta,        b.actaNotarial);
  doc(p2, P2.factura,     b.facturaVenta);
  doc(p2, P2.diagnostico, b.diagnosticoTecnico);
  doc(p2, P2.fotografia,  b.fotografia);

  // ── Página 3: FOTOS ───────────────────────────────────────────────────────

  txt(p3, d.codigoActivo, P3.codigoActivo.x, P3.codigoActivo.y, fontB, 11);

  async function embedFoto(fotoObj, coords) {
    if (!fotoObj) return;
    let url = '';
    if (fotoObj.dataUrl) {
      // imagen local en base64
      try {
        const bytes = b64ToBytes(fotoObj.dataUrl);
        const img   = isPng(bytes)
          ? await pdfDoc.embedPng(bytes)
          : await pdfDoc.embedJpg(bytes);
        p3.drawImage(img, { x: coords.x, y: coords.y, width: coords.w, height: coords.h });
      } catch (e) { console.warn('[generarPdf] Error embebiendo dataUrl:', e.message); }
      return;
    }
    if (fotoObj.driveId) url = `/api/drive-foto?id=${encodeURIComponent(fotoObj.driveId)}`;
    else if (fotoObj.url) url = `/api/foto?url=${encodeURIComponent(fotoObj.url)}`;
    if (!url) return;
    try {
      const bytes = await fetchBytes(url);
      const img   = isPng(bytes)
        ? await pdfDoc.embedPng(bytes)
        : await pdfDoc.embedJpg(bytes);
      p3.drawImage(img, { x: coords.x, y: coords.y, width: coords.w, height: coords.h });
    } catch (e) { console.warn('[generarPdf] Error embebiendo foto desde URL:', e.message); }
  }

  await embedFoto(fotos?.foto1, P3.foto1);
  await embedFoto(fotos?.foto2, P3.foto2);

  // ── Guardar y abrir ───────────────────────────────────────────────────────

  const pdfBytes = await pdfDoc.save();
  const blob     = new Blob([pdfBytes], { type: 'application/pdf' });
  const url      = URL.createObjectURL(blob);

  const codigo   = (d.codigoActivo || 'AF').replace(/[^a-zA-Z0-9]/g, '_');
  const ts       = new Date().toISOString().slice(0, 10);
  const fileName = `Baja_${codigo}_${ts}.pdf`;

  // Abrir en nueva pestaña (el navegador mostrará el visor PDF nativo)
  const a = document.createElement('a');
  a.href     = url;
  a.target   = '_blank';
  a.download = fileName;
  a.click();
}
