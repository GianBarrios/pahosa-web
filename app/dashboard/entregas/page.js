'use client';
import { useEffect, useState } from 'react';
import { supabase } from '../../../lib/supabase';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function fmtFecha(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' });
}

function s(v) { return v ? String(v).trim() : ''; }

function siNo(val) {
  return val
    ? '<span style="font-weight:bold;color:#171717;">✓ SI</span>&nbsp;&nbsp;&nbsp;NO'
    : 'SI&nbsp;&nbsp;&nbsp;<span style="font-weight:bold;color:#171717;">✓ NO</span>';
}

// ─── Catálogo de fotos de equipo (mismo catálogo que la app móvil) ────────────

const FOTOS_WEB = [
  { key: 'laptop',              label: 'Laptop',              src: '/equipos/laptop.png' },
  { key: 'desktop',             label: 'Desktop',             src: '/equipos/desktop.png' },
  { key: 'impresora_multifunc', label: 'Imp. Multifuncional', src: '/equipos/impresora_multifuncional.png' },
  { key: 'impresora_termica',   label: 'Imp. Térmica',        src: '/equipos/impresora_termica.png' },
  { key: 'tablet_samsung',      label: 'Tablet Samsung',      src: '/equipos/tablet_samsung.png' },
  { key: 'telefono_ip',         label: 'Teléfono IP',         src: '/equipos/telefono_ip.png' },
  { key: 'amplificador',        label: 'Amplificador',        src: '/equipos/amplificador.png' },
  { key: 'starlink',            label: 'Starlink',            src: '/equipos/starlink.png' },
];

// ─── Descarga directa de archivo ─────────────────────────────────────────────

function descargarBlob(blob, nombre) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = nombre; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

function nombreBase(e) {
  const act = s(e.no_activo) || s(e.nombre_colaborador) || 'entrega';
  return `ENTREGA_${act.replace(/\s+/g,'_').toUpperCase()}`;
}

// ── PDF: overlay sobre template_entrega.pdf usando pdf-lib ───────────────────
async function descargarPDF(e) {
  try {
  const { PDFDocument, rgb } = await import('pdf-lib');
  const fontkit = (await import('@pdf-lib/fontkit')).default;

  // Cargar template desde /public
  const resp = await fetch('/template_entrega.pdf');
  if (!resp.ok) throw new Error(`No se pudo cargar el template PDF (${resp.status})`);
  const templateBytes = await resp.arrayBuffer();
  const pdfDoc = await PDFDocument.load(templateBytes, { ignoreEncryption: true });
  pdfDoc.registerFontkit(fontkit);

  const [p1, p2] = pdfDoc.getPages();
  const H = 842; // A4 alto en puntos

  // Calibri regular y bold desde /public
  const [calibriBytes, calibriBBytes] = await Promise.all([
    fetch('/calibri.ttf').then(r => r.arrayBuffer()),
    fetch('/calibrib.ttf').then(r => r.arrayBuffer()),
  ]);
  const fnt  = await pdfDoc.embedFont(new Uint8Array(calibriBytes));
  const fntB = await pdfDoc.embedFont(new Uint8Array(calibriBBytes));
  const black    = rgb(0, 0, 0);
  const chkColor = rgb(0, 0, 0);

  // PyMuPDF: (0,0) = top-left, Y crece hacia abajo
  // pdf-lib:  (0,0) = bottom-left, Y crece hacia arriba
  // Para texto (baseline): pdf_y ≈ H - muY_top - size * 0.8
  const rY  = (muY, h)    => H - muY - h;
  const tY  = (muY, size) => H - muY - size * 0.8;

  // WinAnsiEncoding solo soporta U+0000-U+00FF; reemplaza el resto para evitar error
  const winAnsi = str => String(str ?? '').trim()
    .replace(/[–—]/g, '-')   // em/en dash → -
    .replace(/[‘’]/g, "'")   // comillas curvas → '
    .replace(/[“”]/g, '"')   // comillas dobles curvas → "
    .replace(/[^\x00-\xFF]/g, '');     // cualquier otro char fuera de Latin-1 → eliminar

  const dt = (pg, text, x, muY, size, bold = false, color = black) => {
    const v = winAnsi(text);
    if (!v) return;
    pg.drawText(v, { x, y: tY(muY, size), size, font: bold ? fntB : fnt, color });
  };

  // Texto centrado horizontalmente dentro de una celda (xL=borde izq, xR=borde der)
  const dtC = (pg, text, xL, xR, muY, size, bold = false, color = black) => {
    const v = winAnsi(text);
    if (!v) return;
    const font = bold ? fntB : fnt;
    const tw = font.widthOfTextAtSize(v, size);
    const x = xL + (xR - xL - tw) / 2;
    pg.drawText(v, { x: Math.max(x, xL + 1), y: tY(muY, size), size, font, color });
  };

  // Dibuja checkmark (✓) como dos líneas — evita problemas de codificación de fuente
  const drawCheck = (pg, xLeft, muYTop, innerH, color) => {
    const bottom = rY(muYTop, innerH);
    // Checkmark más pequeño centrado en la casilla
    pg.drawLine({ start: { x: xLeft + 2.0, y: bottom + innerH * 0.42 },
                  end:   { x: xLeft + 3.8, y: bottom + innerH * 0.20 },
                  thickness: 1.1, color });
    pg.drawLine({ start: { x: xLeft + 3.8, y: bottom + innerH * 0.20 },
                  end:   { x: xLeft + 7.5, y: bottom + innerH * 0.75 },
                  thickness: 1.1, color });
  };

  // ════ PÁGINA 1 ════

  // Lugar y Fecha  (bold 11, mupdf y=186.9)
  dt(p1, s(e.lugar_fecha), 87.9, 186.9, 11, true);

  // Nombre del colaborador  (bold 11, mupdf y=213.9)
  dt(p1, s(e.nombre_colaborador), 87.9, 213.9, 11, true);

  // Localidad  (8.8pt — igual que datos de tabla)
  dt(p1, s(e.localidad), 254.6, 243.2, 8.8);

  // Descripción del equipo — centrado, 8.8pt (igual que encabezados de columna del template)
  // Columnas: Marca 85.8-171.5 | Modelo 172.2-257.9 | No.Serie 258.6-344.4 | No.Activo 345.1-430.8
  dtC(p1, s(e.marca),     85.8, 171.5, 311.5, 8.8);
  dtC(p1, s(e.modelo),   172.2, 257.9, 311.5, 8.8);
  dtC(p1, s(e.no_serie), 258.6, 344.4, 311.5, 8.8);
  dtC(p1, s(e.no_activo),345.1, 430.8, 311.5, 8.8);

  // Hardware — centrado, 8.8pt
  // Arq 85.8-139.1 | Familia 139.8-171.5 | Gen/SKU 172.2-268.7 | Frec 269.5-322.8 | Disco 323.5-376.8 | RAM 377.5-430.8
  dtC(p1, s(e.procesador_arquitectura), 85.8,  139.1, 393.9, 8.8);
  dtC(p1, s(e.procesador_familia),     139.8,  171.5, 393.9, 8.8);
  dtC(p1, s(e.procesador_generacion),  172.2,  268.7, 393.9, 8.8);
  dtC(p1, s(e.procesador_frecuencia),  269.5,  322.8, 393.9, 8.8);
  dtC(p1, s(e.disco_duro),             323.5,  376.8, 393.9, 8.8);
  dtC(p1, s(e.memoria_ram),            377.5,  430.8, 393.9, 8.8);

  // Checklist:
  //   SI checkbox images → x=312.99-327.11 (mupdf)
  //   NO checkbox images → x=401.38-415.40 (mupdf)
  //   cada imagen mide ~14.1 × 11.6 pt
  const checkRows = [
    ['dominio',             452.1],
    ['correo',              463.6],
    ['drivers',             475.2],
    ['so_actualizado',      486.7],
    ['usuario_admin',       498.2],
    ['usuario_soporte',     509.7],
    ['software_inventario', 521.3],
    ['antivirus',           532.8],
    ['cifrado',             544.3],
    ['adobe_reader',        555.8],
    ['team_viewer',         567.3],
    ['backup',              578.9],
    ['impresoras',          590.4],
    ['team_mate',           607.7],
    ['office',              625.4],
  ];

  for (const [key, imgMuY] of checkRows) {
    const val = !!e[key];
    const innerH = 8.0;
    // Dibujar checkmark en la casilla SI o NO según corresponda
    const ckX = val ? 314.0 : 402.5;
    drawCheck(p1, ckX, imgMuY + 1.8, innerH, chkColor);
  }

  // No. Orden de Compra (8.8pt)
  dt(p1, s(e.no_orden_compra), 188.1, 650.6, 8.8);

  // Empresa (8.8pt)
  dt(p1, s(e.empresa), 303.2, 650.6, 8.8);

  // Observaciones — 3 líneas disponibles (y=676, 691.9, 707.8) — 8.8pt ~58 chars/línea
  const obs = s(e.observaciones);
  const chunk = 58;
  if (obs.length > chunk * 2) {
    dt(p1, obs.slice(0, chunk),         173.5, 676.0, 8.8);
    dt(p1, obs.slice(chunk, chunk * 2),  87.1, 691.9, 8.8);
    dt(p1, obs.slice(chunk * 2),         87.1, 707.8, 8.8);
  } else if (obs.length > chunk) {
    dt(p1, obs.slice(0, chunk), 173.5, 676.0, 8.8);
    dt(p1, obs.slice(chunk),     87.1, 691.9, 8.8);
  } else {
    dt(p1, obs, 173.5, 676.0, 8.8);
  }

  // ════ PÁGINA 2 ════

  // Estado Físico  (11pt, mupdf y=167.1, x=163.1)
  dt(p2, s(e.estado_fisico) || 'EQUIPO NUEVO', 163.1, 167.1, 11.0);

  // Nombre colaborador en área de firma  (mupdf y=424.5, x=97.9)
  dt(p2, s(e.nombre_colaborador), 97.9, 424.5, 8.8, true);

  // Nombre técnico en área de firma  (mupdf y=424.5, x=270.8)
  dt(p2, s(e.nombre_tecnico), 270.8, 424.5, 8.8, true);

  // Firma del colaborador — encima del nombre (sobre la línea en x=96.3-247.6, y_linea=433.5)
  // Área de imagen: mupdf y=394 a y=422  →  altura=28, ancho=151
  const firmaData = e.firma_tecnico || e.firma_colaborador || e.firma || null;
  console.log('[PDF firma] firma_tecnico:', e.firma_tecnico ? `OK (${e.firma_tecnico.length} chars, empieza: ${e.firma_tecnico.substring(0,30)})` : 'null/vacío');
  if (firmaData && firmaData.includes('base64,')) {
    try {
      const [header, b64] = firmaData.split('base64,');
      const imgBytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
      const img = header.includes('png')
        ? await pdfDoc.embedPng(imgBytes)
        : await pdfDoc.embedJpg(imgBytes);
      p2.drawImage(img, { x: 96.3, y: rY(368, 100), width: 151, height: 100 });
    } catch (err) {
      console.warn('No se pudo insertar firma:', err?.message);
    }
  }

  // Estado físico en que se entregó — caja interna (mupdf y=505 a 631)
  dt(p2, s(e.estado_fisico_entrega), 93, 510, 8.8);

  // Foto del equipo — lado derecho del mismo recuadro (x ≈ 260-430, muY 510-631)
  // Imagen 130×100 → x=248-65=183, muY_top=505+(126-100)/2=518
  const fotoKey    = e.archivos?.foto_key;
  const fotoImagen = e.archivos?.foto_imagen;
  try {
    if (fotoImagen && fotoImagen.includes('base64,')) {
      // Modelo personalizado — usar base64 directamente
      const [hdr, b64data] = fotoImagen.split('base64,');
      const fotoBytes = Uint8Array.from(atob(b64data), c => c.charCodeAt(0));
      const fotoImg = hdr.includes('png')
        ? await pdfDoc.embedPng(fotoBytes)
        : await pdfDoc.embedJpg(fotoBytes);
      p2.drawImage(fotoImg, { x: 183, y: rY(518, 100), width: 130, height: 100 });
    } else if (fotoKey) {
      // Modelo predefinido — buscar src real en FOTOS_WEB para evitar discrepancias entre key y nombre de archivo
      const entrada = FOTOS_WEB.find(f => f.key === fotoKey);
      const fotoUrl = entrada ? entrada.src : `/equipos/${fotoKey}.png`;
      const fotoResp = await fetch(fotoUrl);
      if (fotoResp.ok) {
        const fotoBytes = new Uint8Array(await fotoResp.arrayBuffer());
        const fotoImg = await pdfDoc.embedPng(fotoBytes);
        p2.drawImage(fotoImg, { x: 183, y: rY(518, 100), width: 130, height: 100 });
      }
    }
  } catch (err) {
    console.warn('[PDF] No se pudo insertar foto del equipo:', err?.message);
  }

  const pdfBytes = await pdfDoc.save();
  descargarBlob(new Blob([pdfBytes], { type: 'application/pdf' }), `${nombreBase(e)}.pdf`);
  } catch (err) {
    console.error('Error generando PDF:', err);
    alert('Error al generar el PDF: ' + (err?.message || err));
  }
}

// ── Excel: llena template_entrega.xlsx (hoja Laptop) con JSZip ───────────────
function escaparXml(str) {
  return str.toString()
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/\r\n/g, '\n').replace(/\r/g, '\n')
    .replace(/\n/g, '&#10;');
}

function extraerEstilo(attrs) {
  const m = attrs.match(/s="(\d+)"/);
  return m ? ` s="${m[1]}"` : '';
}

function setCeldaXml(xml, ref, valor) {
  if (valor === null || valor === undefined || valor.toString().trim() === '') return xml;
  const safe = escaparXml(valor.toString());
  const celdaNueva = (attrs) =>
    `<c r="${ref}"${extraerEstilo(attrs)} t="inlineStr"><is><t xml:space="preserve">${safe}</t></is></c>`;

  const reSC = new RegExp(`<c r="${ref}"([^/]*)/>`);
  if (reSC.test(xml)) return xml.replace(reSC, (_, a) => celdaNueva(a));

  const reCC = new RegExp(`<c r="${ref}"([^>]*)>[\\s\\S]*?</c>`);
  if (reCC.test(xml)) return xml.replace(reCC, (_, a) => celdaNueva(a));

  const rowNum = ref.match(/\d+$/)[0];
  const reRow = new RegExp(`(<row[^>]+r="${rowNum}"[^>]*>)([\\s\\S]*?)(</row>)`);
  if (reRow.test(xml)) {
    const nuevaCelda = `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${safe}</t></is></c>`;
    return xml.replace(reRow, (_, o, c, e) => `${o}${c}${nuevaCelda}${e}`);
  }

  const nuevaFila = `<row r="${rowNum}"><c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${safe}</t></is></c></row>`;
  return xml.replace('</sheetData>', `${nuevaFila}</sheetData>`);
}

function setSiNo(xml, ref, esSi) {
  return setCeldaXml(xml, ref, esSi ? '✓ SI           NO' : '  SI         ✓ NO');
}

async function descargarExcel(e) {
  const JSZip = (await import('jszip')).default;

  // Cargar template desde /public
  const resp = await fetch('/template_entrega.xlsx');
  const arrayBuf = await resp.arrayBuffer();
  const zip = await JSZip.loadAsync(arrayBuf);

  // Localizar hoja Laptop
  const wbXml = await zip.file('xl/workbook.xml').async('string');
  const mSheet = wbXml.match(/<sheet[^>]+name="Laptop"[^>]+r:id="(rId\d+)"/);
  const relsXml = await zip.file('xl/_rels/workbook.xml.rels').async('string');
  const mRel = relsXml.match(new RegExp(`Id="${mSheet[1]}"[^>]+Target="([^"]+)"`));
  const hojaFile = mRel[1].startsWith('worksheets/') ? `xl/${mRel[1]}` : `xl/worksheets/${mRel[1]}`;
  let xml = await zip.file(hojaFile).async('string');

  // ── Datos generales ──
  xml = setCeldaXml(xml, 'A10',  s(e.lugar_fecha));
  xml = setCeldaXml(xml, 'A12',  s(e.nombre_colaborador));
  xml = setCeldaXml(xml, 'E14',  s(e.localidad));

  // ── Descripción del equipo ──
  xml = setCeldaXml(xml, 'A21',  s(e.marca));
  xml = setCeldaXml(xml, 'I21',  s(e.modelo));
  xml = setCeldaXml(xml, 'Q21',  s(e.no_serie));
  xml = setCeldaXml(xml, 'Y21',  s(e.no_activo));

  // ── Hardware ──
  xml = setCeldaXml(xml, 'A28',  s(e.procesador_arquitectura));
  xml = setCeldaXml(xml, 'F28',  s(e.procesador_familia));
  xml = setCeldaXml(xml, 'I28',  s(e.procesador_generacion));
  xml = setCeldaXml(xml, 'R28',  s(e.procesador_frecuencia));
  xml = setCeldaXml(xml, 'W28',  s(e.disco_duro));
  xml = setCeldaXml(xml, 'AB28', s(e.memoria_ram));

  // ── Software SO ──
  xml = setCeldaXml(xml, 'I32',  s(e.software_so));

  // ── Checklist SI/NO ──
  xml = setSiNo(xml, 'Q33', e.dominio);
  xml = setSiNo(xml, 'Q34', e.correo);
  xml = setSiNo(xml, 'Q35', e.drivers);
  xml = setSiNo(xml, 'Q36', e.so_actualizado);
  xml = setSiNo(xml, 'Q37', e.usuario_admin);
  xml = setSiNo(xml, 'Q38', e.usuario_soporte);
  xml = setSiNo(xml, 'Q39', e.software_inventario);
  xml = setSiNo(xml, 'Q40', e.antivirus);
  xml = setSiNo(xml, 'Q41', e.cifrado);
  xml = setSiNo(xml, 'Q42', e.adobe_reader);
  xml = setSiNo(xml, 'Q43', e.team_viewer);
  xml = setSiNo(xml, 'Q44', e.backup);
  xml = setSiNo(xml, 'Q45', e.impresoras);
  xml = setSiNo(xml, 'Q46', e.team_mate);
  xml = setSiNo(xml, 'Q47', e.office);

  // ── Orden de compra ──
  xml = setCeldaXml(xml, 'I49',  s(e.no_orden_compra));
  xml = setCeldaXml(xml, 'U49',  s(e.empresa));
  xml = setCeldaXml(xml, 'I51',  s(e.observaciones));

  // ── Parte 2: estado y firmas ──
  xml = setCeldaXml(xml, 'H63',  s(e.estado_fisico) || 'EQUIPO NUEVO');
  xml = setCeldaXml(xml, 'B85',  s(e.nombre_colaborador));
  xml = setCeldaXml(xml, 'R85',  s(e.nombre_tecnico));
  xml = setCeldaXml(xml, 'I91',  s(e.estado_fisico_entrega));

  zip.file(hojaFile, xml);

  const outputBuf = await zip.generateAsync({ type: 'arraybuffer', compression: 'DEFLATE' });
  descargarBlob(
    new Blob([outputBuf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
    `${nombreBase(e)}.xlsx`
  );
}

function YesNo({ val }) {
  return val
    ? <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0a0a0a] bg-[#f5f5f5] border border-[#f5f5f5] rounded-full px-2 py-0.5">✓ SI</span>
    : <span className="inline-flex items-center gap-1 text-xs font-medium text-[#737373] bg-[#e5e5e5] border border-[#e5e5e5] rounded-full px-2 py-0.5">— NO</span>;
}

// ─── Modal de detalle ─────────────────────────────────────────────────────────

function ModalDetalle({ entrega, onCerrar, onEliminar, confirmando, setConfirmando, onDescargarPDF, onEditar }) {
  if (!entrega) return null;

  const [firmaLocal,      setFirmaLocal]      = useState(entrega.firma_tecnico || null);
  const [guardandoFirma,  setGuardandoFirma]  = useState(false);

  const handleFirmaUpload = async (ev) => {
    const file = ev.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (e) => {
      const dataUrl = e.target.result;
      setFirmaLocal(dataUrl);
      setGuardandoFirma(true);
      try {
        const { error } = await supabase
          .from('entregas')
          .update({ firma_tecnico: dataUrl })
          .eq('id', entrega.id);
        if (error) throw error;
        entrega.firma_tecnico = dataUrl; // actualizar referencia local para PDF
      } catch (err) {
        alert('Error guardando firma: ' + (err?.message || err));
      }
      setGuardandoFirma(false);
    };
    reader.readAsDataURL(file);
  };

  const CHECKLIST = [
    ['dominio',             'Equipo agregado a Dominio'],
    ['correo',              'Configuración de Correo'],
    ['drivers',             'Actualización de Drivers'],
    ['so_actualizado',      'S.O. Actualizado'],
    ['usuario_admin',       'Usuario Admin Local'],
    ['usuario_soporte',     'Usuario Soporte Local'],
    ['software_inventario', 'Software de Inventario'],
    ['antivirus',           'Antivirus'],
    ['cifrado',             'Cifrado'],
    ['adobe_reader',        'Adobe Reader'],
    ['team_viewer',         'Team Viewer'],
    ['backup',              'Backup (DLO/OneDrive)'],
    ['impresoras',          'Impresoras'],
    ['team_mate',           'Team Mate'],
    ['office',              'Office 365 / Standard'],
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={onCerrar}>
      <div
        className="bg-white rounded-[24px] shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-[#0a0a0a] rounded-t-2xl">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-[18px] bg-[#0a0a0a]/20 flex items-center justify-center">
              <svg className="w-4 h-4 text-[#171717]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 17V7m0 10a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2h2a2 2 0 012 2m0 10a2 2 0 002 2h2a2 2 0 002-2M9 7a2 2 0 012-2h2a2 2 0 012 2m0 10V7" />
              </svg>
            </div>
            <div>
              <h2 className="text-base font-bold text-white">Entrega de Equipo</h2>
              <p className="text-[#171717] text-xs">{fmtFecha(entrega.created_at)}</p>
            </div>
          </div>
          <button onClick={onCerrar} className="w-8 h-8 rounded-[18px] flex items-center justify-center text-[#e5e5e5] hover:text-white hover:bg-white/10">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Contenido */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-5">

          {/* Datos colaborador */}
          <section>
            <h3 className="text-xs font-bold text-[#0a0a0a] uppercase tracking-wider border-l-2 border-[#0a0a0a] pl-2 mb-3">
              Datos del Colaborador
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2 bg-[#f5f5f5] rounded-[18px] p-3">
                <p className="text-xs text-[#737373] mb-0.5">Nombre</p>
                <p className="text-sm font-semibold text-[#0a0a0a]">{s(entrega.nombre_colaborador) || '—'}</p>
              </div>
              <div className="bg-[#f5f5f5] rounded-[18px] p-3">
                <p className="text-xs text-[#737373] mb-0.5">Lugar y Fecha</p>
                <p className="text-sm font-medium text-[#0a0a0a]">{s(entrega.lugar_fecha) || '—'}</p>
              </div>
              <div className="bg-[#f5f5f5] rounded-[18px] p-3">
                <p className="text-xs text-[#737373] mb-0.5">Localidad</p>
                <p className="text-sm font-medium text-[#0a0a0a]">{s(entrega.localidad) || '—'}</p>
              </div>
            </div>
          </section>

          {/* Equipo */}
          <section>
            <h3 className="text-xs font-bold text-[#0a0a0a] uppercase tracking-wider border-l-2 border-[#0a0a0a] pl-2 mb-3">
              Descripción del Equipo
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-[#f5f5f5] rounded-[18px] p-3">
                <p className="text-xs text-[#737373] mb-0.5">Marca</p>
                <p className="text-sm font-semibold text-[#0a0a0a]">{s(entrega.marca) || '—'}</p>
              </div>
              <div className="bg-[#f5f5f5] rounded-[18px] p-3">
                <p className="text-xs text-[#737373] mb-0.5">Modelo</p>
                <p className="text-sm font-semibold text-[#0a0a0a]">{s(entrega.modelo) || '—'}</p>
              </div>
              <div className="bg-[#f5f5f5] rounded-[18px] p-3">
                <p className="text-xs text-[#737373] mb-0.5">No. Serie</p>
                <p className="text-sm font-medium text-[#0a0a0a] font-mono">{s(entrega.no_serie) || '—'}</p>
              </div>
              <div className="bg-[#f5f5f5] rounded-[18px] p-3">
                <p className="text-xs text-[#737373] mb-0.5">No. Activo</p>
                <p className="text-sm font-medium text-[#0a0a0a] font-mono">{s(entrega.no_activo) || '—'}</p>
              </div>
            </div>

            <div className="mt-3 bg-[#f5f5f5] rounded-[18px] p-3">
              <p className="text-xs text-[#737373] mb-2 font-medium">Procesador</p>
              <div className="grid grid-cols-4 gap-2">
                {[
                  ['Arq.', entrega.procesador_arquitectura],
                  ['Familia', entrega.procesador_familia],
                  ['Gen/SKU', entrega.procesador_generacion],
                  ['Frec.', entrega.procesador_frecuencia],
                ].map(([l, v]) => v ? (
                  <div key={l}>
                    <p className="text-[10px] text-[#737373]">{l}</p>
                    <p className="text-xs font-medium text-[#0a0a0a]">{v}</p>
                  </div>
                ) : null)}
              </div>
            </div>

            <div className="mt-3 grid grid-cols-3 gap-3">
              <div className="bg-[#f5f5f5] rounded-[18px] p-3">
                <p className="text-xs text-[#737373] mb-0.5">Disco</p>
                <p className="text-sm font-medium text-[#0a0a0a]">{s(entrega.disco_duro) ? `${entrega.disco_duro} GB/TB` : '—'}</p>
              </div>
              <div className="bg-[#f5f5f5] rounded-[18px] p-3">
                <p className="text-xs text-[#737373] mb-0.5">RAM</p>
                <p className="text-sm font-medium text-[#0a0a0a]">{s(entrega.memoria_ram) ? `${entrega.memoria_ram} GB` : '—'}</p>
              </div>
              <div className="col-span-1 bg-[#f5f5f5] rounded-[18px] p-3">
                <p className="text-xs text-[#737373] mb-0.5">S.O. / Software</p>
                <p className="text-xs text-[#0a0a0a] leading-snug">{s(entrega.software_so) || '—'}</p>
              </div>
            </div>
          </section>

          {/* Checklist */}
          <section>
            <h3 className="text-xs font-bold text-[#0a0a0a] uppercase tracking-wider border-l-2 border-[#0a0a0a] pl-2 mb-3">
              Configuración (SI / NO)
            </h3>
            <div className="grid grid-cols-2 gap-1.5">
              {CHECKLIST.map(([key, label]) => (
                <div key={key} className="flex items-center justify-between bg-[#f5f5f5] rounded-[18px] px-3 py-2">
                  <span className="text-xs text-[#171717]">{label}</span>
                  <YesNo val={entrega[key]} />
                </div>
              ))}
            </div>
          </section>

          {/* OC + Entrega */}
          <section>
            <h3 className="text-xs font-bold text-[#0a0a0a] uppercase tracking-wider border-l-2 border-[#0a0a0a] pl-2 mb-3">
              Datos de Entrega
            </h3>
            <div className="grid grid-cols-2 gap-3">
              {entrega.no_orden_compra && (
                <div className="bg-[#f5f5f5] rounded-[18px] p-3">
                  <p className="text-xs text-[#737373] mb-0.5">No. OC</p>
                  <p className="text-sm font-medium text-[#0a0a0a]">{entrega.no_orden_compra}</p>
                </div>
              )}
              {entrega.empresa && (
                <div className="bg-[#f5f5f5] rounded-[18px] p-3">
                  <p className="text-xs text-[#737373] mb-0.5">Empresa</p>
                  <p className="text-sm font-medium text-[#0a0a0a]">{entrega.empresa}</p>
                </div>
              )}
              <div className="bg-[#f5f5f5] rounded-[18px] p-3">
                <p className="text-xs text-[#737373] mb-0.5">Estado Físico</p>
                <p className="text-sm font-semibold text-[#0a0a0a]">{s(entrega.estado_fisico) || '—'}</p>
              </div>
              <div className="bg-[#f5f5f5] rounded-[18px] p-3">
                <p className="text-xs text-[#737373] mb-0.5">Técnico</p>
                <p className="text-sm font-medium text-[#0a0a0a]">{s(entrega.nombre_tecnico) || '—'}</p>
              </div>
              {entrega.estado_fisico_entrega && (
                <div className="col-span-2 bg-[#f5f5f5] rounded-[18px] p-3">
                  <p className="text-xs text-[#737373] mb-0.5">Estado al entregar</p>
                  <p className="text-sm text-[#0a0a0a] leading-snug">{entrega.estado_fisico_entrega}</p>
                </div>
              )}
              {entrega.observaciones && (
                <div className="col-span-2 bg-[#f5f5f5] rounded-[18px] p-3">
                  <p className="text-xs text-[#737373] mb-0.5">Observaciones</p>
                  <p className="text-sm text-[#0a0a0a] leading-snug">{entrega.observaciones}</p>
                </div>
              )}
            </div>
          </section>

          {/* Firma */}
          <section>
            <h3 className="text-xs font-bold text-[#0a0a0a] uppercase tracking-wider border-l-2 border-[#0a0a0a] pl-2 mb-3">
              Firma del Colaborador
            </h3>
            {firmaLocal ? (
              <div className="bg-[#f5f5f5] rounded-[18px] p-3 flex flex-col items-center gap-2">
                <img
                  src={firmaLocal}
                  alt="Firma"
                  className="max-h-24 max-w-full object-contain border border-[#e5e5e5] rounded-[18px] bg-white p-1"
                />
                <label className="cursor-pointer text-xs text-[#0a0a0a] hover:text-[#0a0a0a] font-medium underline underline-offset-2">
                  {guardandoFirma ? 'Guardando...' : 'Cambiar firma'}
                  <input type="file" accept="image/*" className="hidden" onChange={handleFirmaUpload} disabled={guardandoFirma} />
                </label>
              </div>
            ) : (
              <label className="cursor-pointer flex flex-col items-center justify-center gap-2 border-2 border-dashed border-[#e5e5e5] hover:border-[#171717] rounded-[18px] p-5 transition-colors">
                <svg className="w-8 h-8 text-[#737373]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 16.5V9.75m0 0l3 3m-3-3l-3 3M6.75 19.5a4.5 4.5 0 01-1.41-8.775 5.25 5.25 0 0110.338-2.32 5.75 5.75 0 011.076 11.095" />
                </svg>
                <p className="text-sm font-medium text-[#737373]">{guardandoFirma ? 'Guardando...' : 'Subir imagen de firma'}</p>
                <p className="text-xs text-[#737373]">PNG, JPG — la firma se guardará en el registro</p>
                <input type="file" accept="image/*" className="hidden" onChange={handleFirmaUpload} disabled={guardandoFirma} />
              </label>
            )}
          </section>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-[#e5e5e5] bg-[#f5f5f5] rounded-b-2xl">
          {confirmando ? (
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm text-[#e7000b] font-medium">¿Confirmar eliminación?</p>
              <div className="flex gap-2">
                <button onClick={() => setConfirmando(false)}
                  className="text-sm text-[#171717] font-medium px-4 py-2 rounded-[18px] border border-[#e5e5e5] hover:bg-[#e5e5e5] transition-colors">
                  Cancelar
                </button>
                <button onClick={onEliminar}
                  className="text-sm font-bold text-white bg-[#e7000b] hover:bg-[#e7000b] px-4 py-2 rounded-[18px] transition-colors">
                  Sí, eliminar
                </button>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-3">
              {/* Eliminar — izquierda, solo ícono + texto sutil */}
              <button onClick={() => setConfirmando(true)}
                className="flex items-center gap-1.5 text-sm text-[#e7000b] hover:text-[#e7000b] hover:bg-[#fee2e2] px-3 py-2 rounded-[18px] transition-colors">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
                </svg>
                Eliminar
              </button>

              {/* Acciones principales — derecha */}
              <div className="flex items-center gap-2">
                <button onClick={onCerrar}
                  className="text-sm font-medium text-[#171717] px-4 py-2 rounded-[18px] border border-[#e5e5e5] hover:bg-[#e5e5e5] transition-colors">
                  Cerrar
                </button>
                <button onClick={() => onEditar(entrega)}
                  className="flex items-center gap-2 text-sm font-semibold text-[#0a0a0a] bg-[#0a0a0a] hover:bg-[#171717] px-4 py-2 rounded-[18px] transition-colors">
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931z" />
                  </svg>
                  Editar
                </button>
                <button onClick={onDescargarPDF}
                  className="flex items-center gap-2 text-sm font-semibold text-white bg-[#e7000b] hover:bg-[#e7000b] px-4 py-2 rounded-[18px] transition-colors">
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3" />
                  </svg>
                  PDF
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Tarjeta de resumen ───────────────────────────────────────────────────────

function TarjetaEntrega({ e, onClick }) {
  const checklist = ['dominio','correo','drivers','so_actualizado','usuario_admin','usuario_soporte',
    'software_inventario','antivirus','cifrado','adobe_reader','team_viewer','backup','impresoras','team_mate','office'];
  const configurados = checklist.filter(k => e[k]).length;
  const pct = Math.round((configurados / checklist.length) * 100);

  return (
    <div
      className="bg-white border border-[#e5e5e5] rounded-[24px] p-4 hover:shadow-md hover:border-[#f5f5f5] transition-all cursor-pointer group"
      onClick={() => onClick(e)}
    >
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-[#f5f5f5] border border-[#e5e5e5] rounded-[18px] flex items-center justify-center text-xl shrink-0 group-hover:bg-[#f5f5f5] group-hover:border-[#f5f5f5] transition-colors">
            💻
          </div>
          <div>
            <p className="font-semibold text-[#0a0a0a] text-sm leading-tight group-hover:text-[#0a0a0a] transition-colors">
              {s(e.nombre_colaborador) || 'Sin nombre'}
            </p>
            <p className="text-xs text-[#737373] mt-0.5">
              {fmtFecha(e.created_at)}
            </p>
          </div>
        </div>
        <span className="text-xs font-semibold bg-[#f5f5f5] text-[#0a0a0a] border border-[#f5f5f5] rounded-full px-2.5 py-1">
          {s(e.estado_fisico).replace('EQUIPO ', '') || 'NUEVO'}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2 mb-3">
        <div>
          <p className="text-[10px] text-[#737373] uppercase tracking-wide">Equipo</p>
          <p className="text-xs font-medium text-[#0a0a0a] truncate">{[s(e.marca), s(e.modelo)].filter(Boolean).join(' ') || '—'}</p>
        </div>
        <div>
          <p className="text-[10px] text-[#737373] uppercase tracking-wide">No. Activo</p>
          <p className="text-xs font-medium text-[#0a0a0a] font-mono">{s(e.no_activo) || '—'}</p>
        </div>
        <div>
          <p className="text-[10px] text-[#737373] uppercase tracking-wide">Técnico</p>
          <p className="text-xs font-medium text-[#0a0a0a] truncate">{s(e.nombre_tecnico) || '—'}</p>
        </div>
        <div>
          <p className="text-[10px] text-[#737373] uppercase tracking-wide">Localidad</p>
          <p className="text-xs font-medium text-[#0a0a0a] truncate">{s(e.localidad) || '—'}</p>
        </div>
      </div>

      {/* Barra de progreso configuración */}
      <div>
        <div className="flex items-center justify-between mb-1">
          <p className="text-[10px] text-[#737373]">Configuración</p>
          <p className="text-[10px] text-[#0a0a0a] font-semibold">{configurados}/{checklist.length}</p>
        </div>
        <div className="h-1.5 bg-[#e5e5e5] rounded-full overflow-hidden">
          <div
            className="h-full bg-[#0a0a0a] rounded-full transition-all"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>
    </div>
  );
}

// ─── Página principal ─────────────────────────────────────────────────────────

export default function EntregasPage() {
  const [entregas,      setEntregas]      = useState([]);
  const [cargando,      setCargando]      = useState(true);
  const [busqueda,      setBusqueda]      = useState('');
  const [seleccion,     setSeleccion]     = useState(null);
  const [confirmando,   setConfirmando]   = useState(false);
  const [editando,      setEditando]      = useState(null);
  const [editDatos,     setEditDatos]     = useState({});
  const [guardandoEdit, setGuardandoEdit] = useState(false);
  const [errEdit,       setErrEdit]       = useState('');
  const [modelosCustom, setModelosCustom] = useState([]);

  const cargar = async () => {
    setCargando(true);
    const { data, error } = await supabase
      .from('entregas')
      .select('*')
      .order('created_at', { ascending: false });
    if (!error) setEntregas(data || []);
    setCargando(false);
  };

  const cargarModelos = async () => {
    const { data } = await supabase.from('modelos_equipo')
      .select('id, label, imagen')
      .order('created_at', { ascending: false });
    setModelosCustom(data || []);
  };

  useEffect(() => { cargar(); cargarModelos(); }, []);

  const handleEliminar = async () => {
    if (!seleccion) return;
    const { error } = await supabase.from('entregas').delete().eq('id', seleccion.id);
    if (!error) {
      setSeleccion(null);
      setConfirmando(false);
      cargar();
    }
  };

  const cerrarModal = () => {
    setSeleccion(null);
    setConfirmando(false);
  };

  const abrirEdicion = (e) => {
    setSeleccion(null);
    setConfirmando(false);
    setEditDatos({
      nombre_colaborador:      e.nombre_colaborador      || '',
      lugar_fecha:             e.lugar_fecha             || '',
      localidad:               e.localidad               || '',
      // Equipo
      marca:                   e.marca                   || '',
      modelo:                  e.modelo                  || '',
      no_serie:                e.no_serie                || '',
      no_activo:               e.no_activo               || '',
      // Hardware
      procesador_arquitectura: e.procesador_arquitectura || '',
      procesador_familia:      e.procesador_familia      || '',
      procesador_generacion:   e.procesador_generacion   || '',
      procesador_frecuencia:   e.procesador_frecuencia   || '',
      disco_duro:              e.disco_duro              || '',
      memoria_ram:             e.memoria_ram             || '',
      software_so:             e.software_so             || '',
      // Checklist
      dominio:             !!e.dominio,
      correo:              !!e.correo,
      drivers:             !!e.drivers,
      so_actualizado:      !!e.so_actualizado,
      usuario_admin:       !!e.usuario_admin,
      usuario_soporte:     !!e.usuario_soporte,
      software_inventario: !!e.software_inventario,
      antivirus:           !!e.antivirus,
      cifrado:             !!e.cifrado,
      adobe_reader:        !!e.adobe_reader,
      team_viewer:         !!e.team_viewer,
      backup:              !!e.backup,
      impresoras:          !!e.impresoras,
      team_mate:           !!e.team_mate,
      office:              !!e.office,
      // Entrega
      no_orden_compra:       e.no_orden_compra       || '',
      empresa:               e.empresa               || '',
      estado_fisico:         e.estado_fisico         || 'EQUIPO NUEVO',
      estado_fisico_entrega: e.estado_fisico_entrega || '',
      observaciones:         e.observaciones         || '',
      // Foto del equipo
      foto_key:              e.archivos?.foto_key    || null,
      foto_imagen:           e.archivos?.foto_imagen || null,
      foto_label:            e.archivos?.foto_label  || null,
    });
    setErrEdit('');
    setEditando(e);
  };

  const guardarEdicion = async (ev) => {
    ev.preventDefault();
    if (!editando) return;
    setGuardandoEdit(true);
    setErrEdit('');
    try {
      const { error } = await supabase.from('entregas').update({
        nombre_colaborador:      editDatos.nombre_colaborador,
        lugar_fecha:             editDatos.lugar_fecha,
        localidad:               editDatos.localidad,
        marca:                   editDatos.marca,
        modelo:                  editDatos.modelo,
        no_serie:                editDatos.no_serie,
        no_activo:               editDatos.no_activo,
        procesador_arquitectura: editDatos.procesador_arquitectura,
        procesador_familia:      editDatos.procesador_familia,
        procesador_generacion:   editDatos.procesador_generacion,
        procesador_frecuencia:   editDatos.procesador_frecuencia,
        disco_duro:              editDatos.disco_duro,
        memoria_ram:             editDatos.memoria_ram,
        software_so:             editDatos.software_so,
        dominio:             editDatos.dominio,
        correo:              editDatos.correo,
        drivers:             editDatos.drivers,
        so_actualizado:      editDatos.so_actualizado,
        usuario_admin:       editDatos.usuario_admin,
        usuario_soporte:     editDatos.usuario_soporte,
        software_inventario: editDatos.software_inventario,
        antivirus:           editDatos.antivirus,
        cifrado:             editDatos.cifrado,
        adobe_reader:        editDatos.adobe_reader,
        team_viewer:         editDatos.team_viewer,
        backup:              editDatos.backup,
        impresoras:          editDatos.impresoras,
        team_mate:           editDatos.team_mate,
        office:              editDatos.office,
        no_orden_compra:       editDatos.no_orden_compra,
        empresa:               editDatos.empresa,
        estado_fisico:         editDatos.estado_fisico,
        estado_fisico_entrega: editDatos.estado_fisico_entrega,
        observaciones:         editDatos.observaciones,
        archivos:              {
                               foto_key:    editDatos.foto_key    || null,
                               foto_imagen: editDatos.foto_imagen || null,
                               foto_label:  editDatos.foto_label  || null,
                             },
      }).eq('id', editando.id);
      if (error) throw error;
      setEditando(null);
      cargar();
    } catch (err) {
      setErrEdit(err.message || 'Error al guardar');
    } finally {
      setGuardandoEdit(false);
    }
  };

  const filtradas = entregas.filter(e => {
    if (!busqueda.trim()) return true;
    const q = busqueda.toLowerCase();
    return (
      (e.nombre_colaborador || '').toLowerCase().includes(q) ||
      (e.marca || '').toLowerCase().includes(q) ||
      (e.modelo || '').toLowerCase().includes(q) ||
      (e.no_activo || '').toLowerCase().includes(q) ||
      (e.no_serie || '').toLowerCase().includes(q) ||
      (e.nombre_tecnico || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="min-h-full">
      {/* ── Banner de página ── */}
      <div className="bg-gradient-to-r from-[#0a0a0a] to-[#171717] px-6 py-5">
        <div className="max-w-7xl mx-auto">
          <h1 className="text-xl font-bold text-white">Entrega de Equipos</h1>
          <p className="text-[#171717] text-sm mt-0.5">Historial de entregas de equipo de cómputo — GAFS-F-236</p>
        </div>
      </div>

      <div className="p-6">

      {/* ── Buscador + stats ── */}
      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <div className="relative flex-1">
          <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#737373]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" />
          </svg>
          <input
            type="text"
            placeholder="Buscar por nombre, equipo, activo, técnico..."
            value={busqueda}
            onChange={e => setBusqueda(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 border border-[#e5e5e5] rounded-[18px] text-sm bg-white placeholder-[#737373] focus:border-[#0a0a0a] focus:outline-none focus:ring-2 focus:ring-[#f5f5f5]"
          />
        </div>
        <div className="flex items-center gap-2 px-4 py-2.5 bg-white border border-[#e5e5e5] rounded-[18px] text-sm text-[#171717] shrink-0">
          <span className="text-[#0a0a0a] font-bold">{filtradas.length}</span>
          <span>registro{filtradas.length !== 1 ? 's' : ''}</span>
        </div>
        <button
          onClick={cargar}
          className="flex items-center gap-2 px-4 py-2.5 bg-white border border-[#e5e5e5] hover:border-[#171717] text-[#171717] hover:text-[#0a0a0a] rounded-[18px] text-sm font-medium transition-colors shrink-0"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99" />
          </svg>
          Actualizar
        </button>
      </div>

      {/* Contenido */}
      {cargando ? (
        <div className="flex items-center justify-center py-24">
          <div className="flex flex-col items-center gap-3">
            <svg className="w-8 h-8 animate-spin text-[#0a0a0a]" viewBox="0 0 24 24" fill="none">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
            </svg>
            <p className="text-[#737373] text-sm">Cargando entregas...</p>
          </div>
        </div>
      ) : filtradas.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 text-center">
          <div className="w-16 h-16 bg-[#e5e5e5] rounded-[18px] flex items-center justify-center text-3xl mb-4">📦</div>
          <p className="text-[#171717] font-semibold text-lg mb-2">
            {busqueda ? 'Sin resultados' : 'Sin registros de entrega'}
          </p>
          <p className="text-[#737373] text-sm">
            {busqueda ? `No se encontró ningún resultado para "${busqueda}"` : 'Las entregas registradas desde la app aparecerán aquí.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filtradas.map(e => (
            <TarjetaEntrega key={e.id} e={e} onClick={setSeleccion} />
          ))}
        </div>
      )}

      {/* Modal detalle */}
      {seleccion && (
        <ModalDetalle
          entrega={seleccion}
          onCerrar={cerrarModal}
          onEliminar={handleEliminar}
          confirmando={confirmando}
          setConfirmando={setConfirmando}
          onDescargarPDF={() => descargarPDF(seleccion)}
          onEditar={abrirEdicion}
        />
      )}

      {/* Modal edición completo */}
      {editando && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white rounded-[24px] shadow-2xl w-full max-w-2xl flex flex-col max-h-[92vh]">
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 bg-[#0a0a0a] rounded-t-2xl shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-[18px] bg-[#0a0a0a]/20 flex items-center justify-center">
                  <svg className="w-4 h-4 text-[#171717]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zm0 0L19.5 7.125" />
                  </svg>
                </div>
                <div>
                  <h2 className="text-base font-bold text-white">Editar entrega</h2>
                  <p className="text-[#171717] text-xs">{s(editando.no_activo) || s(editando.nombre_colaborador)}</p>
                </div>
              </div>
              <button onClick={() => setEditando(null)} className="w-8 h-8 rounded-[18px] flex items-center justify-center text-[#e5e5e5] hover:text-white hover:bg-white/10">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Formulario */}
            <form onSubmit={guardarEdicion} className="flex flex-col flex-1 overflow-hidden">
              <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">

                {/* ── Foto del Equipo ── */}
                <section>
                  <h3 className="text-xs font-bold text-[#0a0a0a] uppercase tracking-wider border-l-2 border-[#0a0a0a] pl-2 mb-3">Foto del Equipo</h3>

                  {/* Modelos personalizados */}
                  {modelosCustom.length > 0 && (
                    <div className="mb-3">
                      <p className="text-[10px] font-bold text-[#f5f5f5] uppercase tracking-wider mb-2">Personalizados</p>
                      <div className="grid grid-cols-4 gap-2">
                        {modelosCustom.map(m => {
                          const sel = editDatos.foto_imagen === m.imagen;
                          return (
                            <button key={m.id} type="button"
                              onClick={() => setEditDatos(d => ({
                                ...d,
                                foto_key:    null,
                                foto_imagen: sel ? null : m.imagen,
                                foto_label:  sel ? null : m.label,
                              }))}
                              className={`flex flex-col items-center gap-1.5 p-2 rounded-[18px] border-2 transition-all ${
                                sel ? 'border-[#f5f5f5] bg-[#f5f5f5] shadow-md' : 'border-[#e5e5e5] bg-white hover:border-[#f5f5f5] hover:bg-[#f5f5f5]/50'
                              }`}>
                              <div className="w-14 h-14 rounded-[24px] overflow-hidden bg-white flex items-center justify-center">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img src={m.imagen} alt={m.label} className="w-full h-full object-contain p-1" />
                              </div>
                              <span className={`text-[10px] font-medium text-center leading-tight ${sel ? 'text-[#0a0a0a]' : 'text-[#737373]'}`}>
                                {m.label}
                              </span>
                              {sel && <span className="text-[9px] font-bold text-[#0a0a0a] bg-[#f5f5f5] rounded-full px-1.5 py-0.5">✓</span>}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Modelos predefinidos */}
                  <div>
                    {modelosCustom.length > 0 && (
                      <p className="text-[10px] font-bold text-[#737373] uppercase tracking-wider mb-2">Predefinidos</p>
                    )}
                    <div className="grid grid-cols-4 gap-2">
                      {FOTOS_WEB.map(f => {
                        const seleccionada = editDatos.foto_key === f.key && !editDatos.foto_imagen;
                        return (
                          <button key={f.key} type="button"
                            onClick={() => setEditDatos(d => ({
                              ...d,
                              foto_key:    seleccionada ? null : f.key,
                              foto_imagen: null,
                              foto_label:  seleccionada ? null : f.label,
                            }))}
                            className={`flex flex-col items-center gap-1.5 p-2 rounded-[18px] border-2 transition-all ${
                              seleccionada ? 'border-[#0a0a0a] bg-[#f5f5f5] shadow-md' : 'border-[#e5e5e5] bg-white hover:border-[#171717] hover:bg-[#f5f5f5]/50'
                            }`}>
                            <div className="w-14 h-14 rounded-[24px] flex items-center justify-center overflow-hidden">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img src={f.src} alt={f.label} className="w-full h-full object-contain p-1" />
                            </div>
                            <span className={`text-[10px] font-medium text-center leading-tight ${seleccionada ? 'text-[#0a0a0a]' : 'text-[#737373]'}`}>
                              {f.label}
                            </span>
                            {seleccionada && <span className="text-[9px] font-bold text-[#0a0a0a] bg-[#0a0a0a] rounded-full px-1.5 py-0.5">✓</span>}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {(editDatos.foto_key || editDatos.foto_imagen) && (
                    <p className="mt-2 text-xs text-[#0a0a0a] font-medium">
                      ✓ Seleccionado: {editDatos.foto_label || FOTOS_WEB.find(f => f.key === editDatos.foto_key)?.label}
                    </p>
                  )}
                </section>

                {/* Colaborador */}
                <section>
                  <h3 className="text-xs font-bold text-[#0a0a0a] uppercase tracking-wider border-l-2 border-[#0a0a0a] pl-2 mb-3">Datos del Colaborador</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-medium text-[#171717] mb-1.5">Nombre del colaborador</label>
                      <input type="text" value={editDatos.nombre_colaborador || ''} onChange={e => setEditDatos(d => ({...d, nombre_colaborador: e.target.value}))}
                        className="w-full border border-[#e5e5e5] rounded-[18px] px-3.5 py-2.5 text-sm text-[#0a0a0a] focus:border-[#0a0a0a] focus:outline-none focus:ring-2 focus:ring-[#f5f5f5]" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#171717] mb-1.5">Lugar y fecha</label>
                      <input type="text" value={editDatos.lugar_fecha || ''} onChange={e => setEditDatos(d => ({...d, lugar_fecha: e.target.value}))}
                        className="w-full border border-[#e5e5e5] rounded-[18px] px-3.5 py-2.5 text-sm text-[#0a0a0a] focus:border-[#0a0a0a] focus:outline-none focus:ring-2 focus:ring-[#f5f5f5]" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#171717] mb-1.5">Localidad</label>
                      <input type="text" value={editDatos.localidad || ''} onChange={e => setEditDatos(d => ({...d, localidad: e.target.value}))}
                        className="w-full border border-[#e5e5e5] rounded-[18px] px-3.5 py-2.5 text-sm text-[#0a0a0a] focus:border-[#0a0a0a] focus:outline-none focus:ring-2 focus:ring-[#f5f5f5]" />
                    </div>
                  </div>
                </section>

                {/* Equipo */}
                <section>
                  <h3 className="text-xs font-bold text-[#0a0a0a] uppercase tracking-wider border-l-2 border-[#0a0a0a] pl-2 mb-3">Descripción del Equipo</h3>
                  <div className="grid grid-cols-2 gap-3">
                    {[
                      ['marca',     'Marca'],
                      ['modelo',    'Modelo'],
                      ['no_serie',  'No. Serie'],
                      ['no_activo', 'No. Activo'],
                    ].map(([k, lbl]) => (
                      <div key={k}>
                        <label className="block text-xs font-medium text-[#171717] mb-1.5">{lbl}</label>
                        <input type="text" value={editDatos[k] || ''} onChange={e => setEditDatos(d => ({...d, [k]: e.target.value}))}
                          className="w-full border border-[#e5e5e5] rounded-[18px] px-3.5 py-2.5 text-sm text-[#0a0a0a] focus:border-[#0a0a0a] focus:outline-none focus:ring-2 focus:ring-[#f5f5f5]" />
                      </div>
                    ))}
                  </div>
                </section>

                {/* Hardware */}
                <section>
                  <h3 className="text-xs font-bold text-[#0a0a0a] uppercase tracking-wider border-l-2 border-[#0a0a0a] pl-2 mb-3">Hardware</h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {[
                      ['procesador_arquitectura', 'Arquitectura'],
                      ['procesador_familia',      'Familia CPU'],
                      ['procesador_generacion',   'Generación/SKU'],
                      ['procesador_frecuencia',   'Frecuencia'],
                      ['disco_duro',              'Disco Duro (GB/TB)'],
                      ['memoria_ram',             'RAM (GB)'],
                    ].map(([k, lbl]) => (
                      <div key={k}>
                        <label className="block text-xs font-medium text-[#171717] mb-1.5">{lbl}</label>
                        <input type="text" value={editDatos[k] || ''} onChange={e => setEditDatos(d => ({...d, [k]: e.target.value}))}
                          className="w-full border border-[#e5e5e5] rounded-[18px] px-3.5 py-2.5 text-sm text-[#0a0a0a] focus:border-[#0a0a0a] focus:outline-none focus:ring-2 focus:ring-[#f5f5f5]" />
                      </div>
                    ))}
                    <div className="col-span-2 sm:col-span-3">
                      <label className="block text-xs font-medium text-[#171717] mb-1.5">S.O. / Software base</label>
                      <input type="text" value={editDatos.software_so || ''} onChange={e => setEditDatos(d => ({...d, software_so: e.target.value}))}
                        className="w-full border border-[#e5e5e5] rounded-[18px] px-3.5 py-2.5 text-sm text-[#0a0a0a] focus:border-[#0a0a0a] focus:outline-none focus:ring-2 focus:ring-[#f5f5f5]" />
                    </div>
                  </div>
                </section>

                {/* Checklist */}
                <section>
                  <h3 className="text-xs font-bold text-[#0a0a0a] uppercase tracking-wider border-l-2 border-[#0a0a0a] pl-2 mb-3">Configuración (SI / NO)</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {[
                      ['dominio',             'Equipo en Dominio'],
                      ['correo',              'Configuración de Correo'],
                      ['drivers',             'Actualización de Drivers'],
                      ['so_actualizado',      'S.O. Actualizado'],
                      ['usuario_admin',       'Usuario Admin Local'],
                      ['usuario_soporte',     'Usuario Soporte Local'],
                      ['software_inventario', 'Software de Inventario'],
                      ['antivirus',           'Antivirus'],
                      ['cifrado',             'Cifrado'],
                      ['adobe_reader',        'Adobe Reader'],
                      ['team_viewer',         'Team Viewer'],
                      ['backup',              'Backup (DLO/OneDrive)'],
                      ['impresoras',          'Impresoras'],
                      ['team_mate',           'Team Mate'],
                      ['office',              'Office 365 / Standard'],
                    ].map(([k, lbl]) => (
                      <label key={k} className="flex items-center justify-between gap-3 bg-[#f5f5f5] border border-[#e5e5e5] rounded-[18px] px-4 py-2.5 cursor-pointer hover:border-[#171717] transition-colors">
                        <span className="text-xs font-medium text-[#0a0a0a]">{lbl}</span>
                        <div className="relative shrink-0">
                          <input type="checkbox" className="sr-only peer"
                            checked={!!editDatos[k]}
                            onChange={e => setEditDatos(d => ({...d, [k]: e.target.checked}))} />
                          <div className="w-10 h-5 bg-[#e5e5e5] peer-checked:bg-[#0a0a0a] rounded-full transition-colors" />
                          <div className="absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow-sm transition-transform peer-checked:translate-x-5" />
                        </div>
                      </label>
                    ))}
                  </div>
                </section>

                {/* Datos de entrega */}
                <section>
                  <h3 className="text-xs font-bold text-[#0a0a0a] uppercase tracking-wider border-l-2 border-[#0a0a0a] pl-2 mb-3">Datos de Entrega</h3>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-[#171717] mb-1.5">No. Orden de Compra</label>
                      <input type="text" value={editDatos.no_orden_compra || ''} onChange={e => setEditDatos(d => ({...d, no_orden_compra: e.target.value}))}
                        className="w-full border border-[#e5e5e5] rounded-[18px] px-3.5 py-2.5 text-sm text-[#0a0a0a] focus:border-[#0a0a0a] focus:outline-none focus:ring-2 focus:ring-[#f5f5f5]" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#171717] mb-1.5">Empresa</label>
                      <input type="text" value={editDatos.empresa || ''} onChange={e => setEditDatos(d => ({...d, empresa: e.target.value}))}
                        className="w-full border border-[#e5e5e5] rounded-[18px] px-3.5 py-2.5 text-sm text-[#0a0a0a] focus:border-[#0a0a0a] focus:outline-none focus:ring-2 focus:ring-[#f5f5f5]" />
                    </div>
                    <div className="col-span-2">
                      <label className="block text-xs font-medium text-[#171717] mb-1.5">Estado físico recibido</label>
                      <select value={editDatos.estado_fisico || ''} onChange={e => setEditDatos(d => ({...d, estado_fisico: e.target.value}))}
                        className="w-full border border-[#e5e5e5] rounded-[18px] px-3.5 py-2.5 text-sm text-[#0a0a0a] bg-white focus:border-[#0a0a0a] focus:outline-none">
                        {['EQUIPO NUEVO', 'SEMINUEVO', 'REACONDICIONADO', 'USADO'].map(op => (
                          <option key={op}>{op}</option>
                        ))}
                      </select>
                    </div>
                    <div className="col-span-2">
                      <label className="block text-xs font-medium text-[#171717] mb-1.5">Estado físico en que se entregó</label>
                      <textarea rows={2} value={editDatos.estado_fisico_entrega || ''} onChange={e => setEditDatos(d => ({...d, estado_fisico_entrega: e.target.value}))}
                        className="w-full border border-[#e5e5e5] rounded-[18px] px-3.5 py-2.5 text-sm text-[#0a0a0a] focus:border-[#0a0a0a] focus:outline-none focus:ring-2 focus:ring-[#f5f5f5] resize-none" />
                    </div>
                    <div className="col-span-2">
                      <label className="block text-xs font-medium text-[#171717] mb-1.5">Observaciones</label>
                      <textarea rows={3} value={editDatos.observaciones || ''} onChange={e => setEditDatos(d => ({...d, observaciones: e.target.value}))}
                        className="w-full border border-[#e5e5e5] rounded-[18px] px-3.5 py-2.5 text-sm text-[#0a0a0a] focus:border-[#0a0a0a] focus:outline-none focus:ring-2 focus:ring-[#f5f5f5] resize-none" />
                    </div>
                  </div>
                </section>

                {errEdit && (
                  <p className="text-sm text-[#e7000b] bg-[#fee2e2] border border-[#e7000b] rounded-[18px] px-4 py-2">{errEdit}</p>
                )}
              </div>

              <div className="flex gap-3 px-6 py-4 border-t border-[#e5e5e5] bg-[#f5f5f5] rounded-b-2xl shrink-0">
                <button type="button" onClick={() => setEditando(null)}
                  className="flex-1 border border-[#e5e5e5] text-[#0a0a0a] rounded-[18px] py-2.5 text-sm font-semibold hover:bg-[#e5e5e5]">
                  Cancelar
                </button>
                <button type="submit" disabled={guardandoEdit}
                  className="flex-1 bg-[#0a0a0a] hover:bg-[#171717] disabled:opacity-60 text-[#0a0a0a] rounded-[18px] py-2.5 text-sm font-bold shadow-sm flex items-center justify-center gap-2">
                  {guardandoEdit ? (
                    <>
                      <svg className="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
                      </svg>
                      Guardando...
                    </>
                  ) : '💾  Guardar cambios'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      </div>
    </div>
  );
}
