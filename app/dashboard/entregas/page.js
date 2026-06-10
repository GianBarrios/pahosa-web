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
    ? '<span style="font-weight:bold;color:#1a5e20;">✓ SI</span>&nbsp;&nbsp;&nbsp;NO'
    : 'SI&nbsp;&nbsp;&nbsp;<span style="font-weight:bold;color:#1a5e20;">✓ NO</span>';
}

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

// ── PDF usando pdf-lib ────────────────────────────────────────────────────────
async function descargarPDF(entrega) {
  const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib');

  const doc  = await PDFDocument.create();
  const fnt  = await doc.embedFont(StandardFonts.Helvetica);
  const fntB = await doc.embedFont(StandardFonts.HelveticaBold);
  const W = 612, H = 792;
  const ML = 40, MR = 572; // left/right margin x

  function newPage() { return { p: doc.addPage([W, H]), y: H - 30 }; }

  function txt(p, text, x, y, size = 7, bold = false, color = rgb(0,0,0)) {
    p.drawText(String(text ?? ''), { x, y, size, font: bold ? fntB : fnt, color });
  }

  function rect(p, x, y, w, h, fill = null, stroke = rgb(0.55,0.55,0.55)) {
    p.drawRectangle({ x, y, width: w, height: h,
      ...(fill  ? { color: fill }       : {}),
      ...(stroke ? { borderColor: stroke, borderWidth: 0.4 } : {}),
    });
  }

  function secBar(p, y, label) {
    rect(p, ML, y - 2, MR - ML, 14, rgb(0.80,0.80,0.80), null);
    txt(p, label, ML + 3, y + 1, 7.5, true);
    return y - 18;
  }

  function fila(p, y, label, value, labelW = 160) {
    const h = 14, valW = (MR - ML) - labelW;
    rect(p, ML, y - h + 2, labelW, h, rgb(0.94,0.94,0.94));
    rect(p, ML + labelW, y - h + 2, valW, h);
    txt(p, label, ML + 3, y - 9, 7, true);
    const maxChars = Math.floor(valW / 4.3);
    const val = String(value ?? '');
    txt(p, val.length > maxChars ? val.slice(0, maxChars - 1) + '…' : val, ML + labelW + 3, y - 9, 7);
    return y - h;
  }

  function filaDoble(p, y, pairs) {
    const h = 14, totalW = MR - ML;
    const colW = totalW / pairs.length;
    pairs.forEach(([label, value], i) => {
      const x = ML + i * colW;
      rect(p, x, y - h + 2, colW * 0.42, h, rgb(0.94,0.94,0.94));
      rect(p, x + colW * 0.42, y - h + 2, colW * 0.58, h);
      txt(p, label, x + 2, y - 9, 6.5, true);
      txt(p, String(value ?? ''), x + colW * 0.42 + 2, y - 9, 6.5);
    });
    return y - h;
  }

  // ── Página 1 ──
  let { p, y } = newPage();

  // Encabezado
  rect(p, ML, y - 28, MR - ML, 36, null);
  txt(p, 'ENTREGA DE EQUIPO DE CÓMPUTO  —  GAFS-F-236', W/2 - 130, y - 10, 9, true);
  txt(p, 'No. edición: 05  |  Fecha edición: 2025-07-22  |  Fecha emisión: 2017-09-28', W/2 - 110, y - 22, 6.5);
  y -= 44;

  txt(p, 'Por medio de la presente se hace entrega del equipo que a continuación se detalla:', ML, y, 7);
  y -= 14;

  // Datos colaborador
  y = secBar(p, y, 'Datos del colaborador');
  y = fila(p, y, 'Lugar y Fecha', s(entrega.lugar_fecha));
  y = fila(p, y, 'Nombre del colaborador', s(entrega.nombre_colaborador));
  y = fila(p, y, 'Localidad', s(entrega.localidad));
  y -= 6;

  // Descripción del equipo
  y = secBar(p, y, 'Descripción del equipo');
  y = filaDoble(p, y, [['Marca', s(entrega.marca)], ['Modelo', s(entrega.modelo)]]);
  y = filaDoble(p, y, [['No. Serie', s(entrega.no_serie)], ['No. Activo', s(entrega.no_activo)]]);
  y -= 6;

  // Hardware
  y = secBar(p, y, 'Características del Hardware');
  y = filaDoble(p, y, [
    ['Arquitectura', s(entrega.procesador_arquitectura)],
    ['Familia',      s(entrega.procesador_familia)],
  ]);
  y = filaDoble(p, y, [
    ['Generación/SKU', s(entrega.procesador_generacion)],
    ['Frecuencia',     s(entrega.procesador_frecuencia)],
  ]);
  y = filaDoble(p, y, [
    ['Disco Duro', s(entrega.disco_duro) ? `${entrega.disco_duro} GB/TB` : ''],
    ['Memoria RAM', s(entrega.memoria_ram) ? `${entrega.memoria_ram} GB` : ''],
  ]);
  y -= 6;

  // Checklist
  const CHECKLIST = [
    ['dominio','Equipo agregado a Dominio'],['correo','Configuración de Correo'],
    ['drivers','Actualización de Drivers'],['so_actualizado','Actualización de S.O.'],
    ['usuario_admin','Usuario Admin Local'],['usuario_soporte','Usuario Soporte Local'],
    ['software_inventario','Software de inventario'],['antivirus','Antivirus'],
    ['cifrado','Cifrado'],['adobe_reader','Adobe Reader'],
    ['team_viewer','Team Viewer'],['backup','Backup (DLO/OneDrive)'],
    ['impresoras','Impresoras'],['team_mate','Team Mate'],['office','Office 365/Standard'],
  ];

  y = secBar(p, y, 'Software instalado / Configuración');
  const colW2 = (MR - ML) / 2;
  CHECKLIST.forEach(([key, label], i) => {
    const col = i % 2, row2 = Math.floor(i / 2);
    if (i % 2 === 0 && i > 0) y -= 13;
    const x = ML + col * colW2;
    const val = entrega[key];
    if (col === 0) {
      rect(p, ML, y - 11, MR - ML, 13);
    }
    txt(p, label, x + 3, y - 8, 6.5);
    txt(p, val ? '✓ SI' : 'NO', x + colW2 - 28, y - 8, 6.5, true,
        val ? rgb(0.1,0.5,0.1) : rgb(0.5,0.5,0.5));
  });
  if (CHECKLIST.length % 2 !== 0) y -= 13;
  y -= 6;

  // Orden de compra
  y = secBar(p, y, 'Orden de compra');
  y = filaDoble(p, y, [['No. Orden de Compra', s(entrega.no_orden_compra)], ['Empresa', s(entrega.empresa)]]);
  y = fila(p, y, 'Observaciones', s(entrega.observaciones));
  y -= 6;

  // Entrega
  y = secBar(p, y, 'Datos de entrega');
  y = filaDoble(p, y, [['Estado Físico', s(entrega.estado_fisico)], ['Usuario', s(entrega.nombre_tecnico)]]);

  // ── Página 2 ──
  const pg2 = newPage(); p = pg2.p; y = pg2.y;

  // Encabezado pág 2
  rect(p, ML, y - 28, MR - ML, 36, null);
  txt(p, 'ENTREGA DE EQUIPO DE CÓMPUTO  —  GAFS-F-236  (continuación)', W/2 - 150, y - 10, 9, true);
  y -= 44;

  // Condiciones
  const condiciones = [
    ['Condiciones de uso', 'Se hace entrega de este equipo tal y como se describe en la presente carta. Cualquier modificación de Hardware o Software sin autorización del departamento de informática ocasionará repercusiones legales.'],
    ['Soporte al equipo',  'Cuando el equipo sufriera algún desperfecto por uso continuo y no haya sufrido modificación por parte del usuario, notificar al Service Desk a través de ticket.'],
    ['Garantía del equipo','El equipo goza de 3 años de garantía, verificar con el departamento de informática (Service Desk) cuando sufra algún desperfecto de fábrica.'],
  ];

  for (const [titulo, texto] of condiciones) {
    rect(p, ML, y - 10, MR - ML, 12, rgb(0.94,0.94,0.94), null);
    txt(p, titulo, ML + 3, y - 7, 7, true);
    y -= 13;
    // Wrap text
    const words = texto.split(' ');
    let line = '';
    const maxW = 88;
    for (const w of words) {
      if ((line + ' ' + w).trim().length > maxW) {
        rect(p, ML, y - 10, MR - ML, 12);
        txt(p, line.trim(), ML + 3, y - 7, 6.5);
        y -= 12; line = w;
      } else { line = (line + ' ' + w).trim(); }
    }
    if (line) { rect(p, ML, y - 10, MR - ML, 12); txt(p, line.trim(), ML + 3, y - 7, 6.5); y -= 12; }
    y -= 4;
  }

  y -= 10;
  y = fila(p, y, 'Estado físico en que se entregó', s(entrega.estado_fisico_entrega));
  y -= 30;

  // Firma / nombre colaborador
  const sigW = (MR - ML) / 2 - 10;
  p.drawLine({ start:{x:ML, y}, end:{x:ML + sigW, y}, thickness:0.8, color:rgb(0,0,0) });
  txt(p, s(entrega.nombre_colaborador), ML, y - 10, 7, true);
  txt(p, 'Nombre y firma de aceptado', ML, y - 20, 6);

  const x2 = ML + sigW + 20;
  p.drawLine({ start:{x:x2, y}, end:{x:x2 + sigW, y}, thickness:0.8, color:rgb(0,0,0) });
  txt(p, s(entrega.nombre_tecnico), x2, y - 10, 7, true);
  txt(p, 'Nombre y firma del Usuario', x2, y - 20, 6);

  // Incrusta firma si existe
  if (entrega.firma_tecnico?.startsWith('data:image/png;base64,')) {
    try {
      const b64 = entrega.firma_tecnico.replace('data:image/png;base64,', '');
      const imgBytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
      const img = await doc.embedPng(imgBytes);
      p.drawImage(img, { x: ML, y: y + 2, width: sigW, height: 36 });
    } catch {}
  }

  const pdfBytes = await doc.save();
  descargarBlob(new Blob([pdfBytes], { type: 'application/pdf' }), `${nombreBase(entrega)}.pdf`);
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
    ? <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full px-2 py-0.5">✓ SI</span>
    : <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-400 bg-slate-100 border border-slate-200 rounded-full px-2 py-0.5">— NO</span>;
}

// ─── Modal de detalle ─────────────────────────────────────────────────────────

function ModalDetalle({ entrega, onCerrar, onEliminar, confirmando, setConfirmando, onDescargarPDF, onDescargarExcel }) {
  if (!entrega) return null;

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
        className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <div>
            <h2 className="text-lg font-bold text-slate-800">Entrega de Equipo</h2>
            <p className="text-xs text-slate-400 mt-0.5">{fmtFecha(entrega.created_at)}</p>
          </div>
          <button onClick={onCerrar} className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Contenido */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-5">

          {/* Datos colaborador */}
          <section>
            <h3 className="text-xs font-bold text-emerald-700 uppercase tracking-wider border-l-2 border-emerald-500 pl-2 mb-3">
              Datos del Colaborador
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2 bg-slate-50 rounded-xl p-3">
                <p className="text-xs text-slate-500 mb-0.5">Nombre</p>
                <p className="text-sm font-semibold text-slate-800">{s(entrega.nombre_colaborador) || '—'}</p>
              </div>
              <div className="bg-slate-50 rounded-xl p-3">
                <p className="text-xs text-slate-500 mb-0.5">Lugar y Fecha</p>
                <p className="text-sm font-medium text-slate-700">{s(entrega.lugar_fecha) || '—'}</p>
              </div>
              <div className="bg-slate-50 rounded-xl p-3">
                <p className="text-xs text-slate-500 mb-0.5">Localidad</p>
                <p className="text-sm font-medium text-slate-700">{s(entrega.localidad) || '—'}</p>
              </div>
            </div>
          </section>

          {/* Equipo */}
          <section>
            <h3 className="text-xs font-bold text-emerald-700 uppercase tracking-wider border-l-2 border-emerald-500 pl-2 mb-3">
              Descripción del Equipo
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-slate-50 rounded-xl p-3">
                <p className="text-xs text-slate-500 mb-0.5">Marca</p>
                <p className="text-sm font-semibold text-slate-800">{s(entrega.marca) || '—'}</p>
              </div>
              <div className="bg-slate-50 rounded-xl p-3">
                <p className="text-xs text-slate-500 mb-0.5">Modelo</p>
                <p className="text-sm font-semibold text-slate-800">{s(entrega.modelo) || '—'}</p>
              </div>
              <div className="bg-slate-50 rounded-xl p-3">
                <p className="text-xs text-slate-500 mb-0.5">No. Serie</p>
                <p className="text-sm font-medium text-slate-700 font-mono">{s(entrega.no_serie) || '—'}</p>
              </div>
              <div className="bg-slate-50 rounded-xl p-3">
                <p className="text-xs text-slate-500 mb-0.5">No. Activo</p>
                <p className="text-sm font-medium text-slate-700 font-mono">{s(entrega.no_activo) || '—'}</p>
              </div>
            </div>

            <div className="mt-3 bg-slate-50 rounded-xl p-3">
              <p className="text-xs text-slate-500 mb-2 font-medium">Procesador</p>
              <div className="grid grid-cols-4 gap-2">
                {[
                  ['Arq.', entrega.procesador_arquitectura],
                  ['Familia', entrega.procesador_familia],
                  ['Gen/SKU', entrega.procesador_generacion],
                  ['Frec.', entrega.procesador_frecuencia],
                ].map(([l, v]) => v ? (
                  <div key={l}>
                    <p className="text-[10px] text-slate-400">{l}</p>
                    <p className="text-xs font-medium text-slate-700">{v}</p>
                  </div>
                ) : null)}
              </div>
            </div>

            <div className="mt-3 grid grid-cols-3 gap-3">
              <div className="bg-slate-50 rounded-xl p-3">
                <p className="text-xs text-slate-500 mb-0.5">Disco</p>
                <p className="text-sm font-medium text-slate-700">{s(entrega.disco_duro) ? `${entrega.disco_duro} GB/TB` : '—'}</p>
              </div>
              <div className="bg-slate-50 rounded-xl p-3">
                <p className="text-xs text-slate-500 mb-0.5">RAM</p>
                <p className="text-sm font-medium text-slate-700">{s(entrega.memoria_ram) ? `${entrega.memoria_ram} GB` : '—'}</p>
              </div>
              <div className="col-span-1 bg-slate-50 rounded-xl p-3">
                <p className="text-xs text-slate-500 mb-0.5">S.O. / Software</p>
                <p className="text-xs text-slate-700 leading-snug">{s(entrega.software_so) || '—'}</p>
              </div>
            </div>
          </section>

          {/* Checklist */}
          <section>
            <h3 className="text-xs font-bold text-emerald-700 uppercase tracking-wider border-l-2 border-emerald-500 pl-2 mb-3">
              Configuración (SI / NO)
            </h3>
            <div className="grid grid-cols-2 gap-1.5">
              {CHECKLIST.map(([key, label]) => (
                <div key={key} className="flex items-center justify-between bg-slate-50 rounded-lg px-3 py-2">
                  <span className="text-xs text-slate-600">{label}</span>
                  <YesNo val={entrega[key]} />
                </div>
              ))}
            </div>
          </section>

          {/* OC + Entrega */}
          <section>
            <h3 className="text-xs font-bold text-emerald-700 uppercase tracking-wider border-l-2 border-emerald-500 pl-2 mb-3">
              Datos de Entrega
            </h3>
            <div className="grid grid-cols-2 gap-3">
              {entrega.no_orden_compra && (
                <div className="bg-slate-50 rounded-xl p-3">
                  <p className="text-xs text-slate-500 mb-0.5">No. OC</p>
                  <p className="text-sm font-medium text-slate-700">{entrega.no_orden_compra}</p>
                </div>
              )}
              {entrega.empresa && (
                <div className="bg-slate-50 rounded-xl p-3">
                  <p className="text-xs text-slate-500 mb-0.5">Empresa</p>
                  <p className="text-sm font-medium text-slate-700">{entrega.empresa}</p>
                </div>
              )}
              <div className="bg-slate-50 rounded-xl p-3">
                <p className="text-xs text-slate-500 mb-0.5">Estado Físico</p>
                <p className="text-sm font-semibold text-emerald-700">{s(entrega.estado_fisico) || '—'}</p>
              </div>
              <div className="bg-slate-50 rounded-xl p-3">
                <p className="text-xs text-slate-500 mb-0.5">Técnico</p>
                <p className="text-sm font-medium text-slate-700">{s(entrega.nombre_tecnico) || '—'}</p>
              </div>
              {entrega.estado_fisico_entrega && (
                <div className="col-span-2 bg-slate-50 rounded-xl p-3">
                  <p className="text-xs text-slate-500 mb-0.5">Estado al entregar</p>
                  <p className="text-sm text-slate-700 leading-snug">{entrega.estado_fisico_entrega}</p>
                </div>
              )}
              {entrega.observaciones && (
                <div className="col-span-2 bg-slate-50 rounded-xl p-3">
                  <p className="text-xs text-slate-500 mb-0.5">Observaciones</p>
                  <p className="text-sm text-slate-700 leading-snug">{entrega.observaciones}</p>
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-100 flex items-center justify-between">
          {confirmando
            ? <div className="flex items-center gap-3">
                <p className="text-sm text-red-600 font-medium">¿Eliminar este registro?</p>
                <button onClick={onEliminar} className="bg-red-500 hover:bg-red-600 text-white text-sm font-bold px-4 py-2 rounded-xl">
                  Confirmar
                </button>
                <button onClick={() => setConfirmando(false)} className="text-sm text-slate-500 hover:text-slate-700 px-4 py-2 rounded-xl border border-slate-200">
                  Cancelar
                </button>
              </div>
            : <button
                onClick={() => setConfirmando(true)}
                className="flex items-center gap-2 text-sm text-red-500 hover:text-red-600 hover:bg-red-50 px-3 py-2 rounded-xl transition-colors"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
                </svg>
                Eliminar
              </button>
          }
          <div className="flex items-center gap-2">
            <button
              onClick={onDescargarPDF}
              className="flex items-center gap-2 bg-red-600 hover:bg-red-700 text-white text-sm font-medium px-4 py-2 rounded-xl transition-colors"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 10v6m0 0l-3-3m3 3l3-3M3 17V7a2 2 0 012-2h6l2 2h6a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z" />
              </svg>
              Guardar PDF
            </button>
            <button
              onClick={onDescargarExcel}
              className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium px-4 py-2 rounded-xl transition-colors"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 17V7m0 10a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2h2a2 2 0 012 2m0 10a2 2 0 002 2h2a2 2 0 002-2M9 7a2 2 0 012-2h2a2 2 0 012 2m0 10V7m0 10a2 2 0 002 2h2a2 2 0 002-2V7a2 2 0 00-2-2h-2a2 2 0 00-2 2" />
              </svg>
              Guardar Excel
            </button>
            <button onClick={onCerrar} className="bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-medium px-5 py-2 rounded-xl transition-colors">
              Cerrar
            </button>
          </div>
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

  return (
    <div
      className="bg-white border border-slate-200 rounded-2xl p-4 hover:shadow-md hover:border-emerald-200 transition-all cursor-pointer group"
      onClick={() => onClick(e)}
    >
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-center text-xl shrink-0">
            💻
          </div>
          <div>
            <p className="font-semibold text-slate-800 text-sm leading-tight group-hover:text-emerald-700 transition-colors">
              {s(e.nombre_colaborador) || 'Sin nombre'}
            </p>
            <p className="text-xs text-slate-400 mt-0.5">
              {fmtFecha(e.created_at)}
            </p>
          </div>
        </div>
        <span className="text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full px-2.5 py-1">
          {s(e.estado_fisico).replace('EQUIPO ', '') || 'NUEVO'}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2 mb-3">
        <div>
          <p className="text-[10px] text-slate-400 uppercase tracking-wide">Equipo</p>
          <p className="text-xs font-medium text-slate-700 truncate">{[s(e.marca), s(e.modelo)].filter(Boolean).join(' ') || '—'}</p>
        </div>
        <div>
          <p className="text-[10px] text-slate-400 uppercase tracking-wide">No. Activo</p>
          <p className="text-xs font-medium text-slate-700 font-mono">{s(e.no_activo) || '—'}</p>
        </div>
      </div>

      {/* Barra de progreso configuración */}
      <div>
        <div className="flex items-center justify-between mb-1">
          <p className="text-[10px] text-slate-400">Configuración</p>
          <p className="text-[10px] text-emerald-700 font-semibold">{configurados}/{checklist.length}</p>
        </div>
        <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
          <div
            className="h-full bg-emerald-500 rounded-full transition-all"
            style={{ width: `${(configurados / checklist.length) * 100}%` }}
          />
        </div>
      </div>
    </div>
  );
}

// ─── Página principal ─────────────────────────────────────────────────────────

export default function EntregasPage() {
  const [entregas,    setEntregas]    = useState([]);
  const [cargando,    setCargando]    = useState(true);
  const [busqueda,    setBusqueda]    = useState('');
  const [seleccion,   setSeleccion]   = useState(null);
  const [confirmando, setConfirmando] = useState(false);

  const cargar = async () => {
    setCargando(true);
    const { data, error } = await supabase
      .from('entregas')
      .select('*')
      .order('created_at', { ascending: false });
    if (!error) setEntregas(data || []);
    setCargando(false);
  };

  useEffect(() => { cargar(); }, []);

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
    <div className="min-h-full bg-slate-50 p-6">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-800">Entrega de Equipos</h1>
        <p className="text-sm text-slate-500 mt-1">Historial de entregas de equipo de cómputo — GAFS-F-236</p>
      </div>

      {/* Buscador + stats */}
      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <div className="flex-1 relative">
          <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" />
          </svg>
          <input
            type="text"
            placeholder="Buscar por nombre, equipo, activo, técnico..."
            value={busqueda}
            onChange={e => setBusqueda(e.target.value)}
            className="w-full pl-9 pr-4 py-2.5 border border-slate-300 rounded-xl text-sm bg-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-200 focus:border-emerald-400"
          />
        </div>
        <div className="flex items-center gap-2 px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-600 shrink-0">
          <span className="text-emerald-600 font-bold">{filtradas.length}</span>
          <span>registro{filtradas.length !== 1 ? 's' : ''}</span>
        </div>
        <button
          onClick={cargar}
          className="flex items-center gap-2 px-4 py-2.5 bg-white border border-slate-200 hover:border-emerald-300 text-slate-600 hover:text-emerald-700 rounded-xl text-sm font-medium transition-colors shrink-0"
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
            <svg className="w-8 h-8 animate-spin text-emerald-500" viewBox="0 0 24 24" fill="none">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
            </svg>
            <p className="text-slate-500 text-sm">Cargando entregas...</p>
          </div>
        </div>
      ) : filtradas.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 text-center">
          <div className="w-16 h-16 bg-slate-100 rounded-2xl flex items-center justify-center text-3xl mb-4">📦</div>
          <p className="text-slate-600 font-semibold text-lg mb-2">
            {busqueda ? 'Sin resultados' : 'Sin registros de entrega'}
          </p>
          <p className="text-slate-400 text-sm">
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

      {/* Modal */}
      {seleccion && (
        <ModalDetalle
          entrega={seleccion}
          onCerrar={cerrarModal}
          onEliminar={handleEliminar}
          confirmando={confirmando}
          setConfirmando={setConfirmando}
          onDescargarPDF={() => descargarPDF(seleccion)}
          onDescargarExcel={() => descargarExcel(seleccion)}
        />
      )}
    </div>
  );
}
