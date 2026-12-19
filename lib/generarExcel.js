'use client';
// Misma lógica que ExcelService.js del móvil, adaptada para el navegador.
// Carga /public/template.xlsx, rellena las celdas con JSZip y descarga el resultado.

import JSZip from 'jszip';
import { headersDeSesion } from './supabase';

// ─── Utilidades XML (idénticas a ExcelService.js) ────────────────────────────

function escaparXml(str) {
  return str.toString()
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\n/g, '&#10;');
}

function extraerEstilo(attrs) {
  const m = attrs.match(/s="(\d+)"/);
  return m ? ` s="${m[1]}"` : '';
}

function setCeldaXml(xml, ref, valor) {
  if (!valor || !valor.toString().trim()) return xml;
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

function setCheckboxXml(xml, ref, checked) {
  return setCeldaXml(xml, ref, checked ? 'X' : null);
}

async function habilitarWrapText(zip, sheetFile, refs) {
  let sheetXml   = await zip.file(sheetFile).async('string');
  let stylesXml  = await zip.file('xl/styles.xml').async('string');

  const cellXfsRe = /(<cellXfs\b[^>]*>)([\s\S]*?)(<\/cellXfs>)/;
  const mXfs = stylesXml.match(cellXfsRe);
  if (!mXfs) return;

  const xfArr = [];
  const reXf = /<xf\b(?:[^>]*\/>|[^>]*>[\s\S]*?<\/xf>)/g;
  let xfM;
  while ((xfM = reXf.exec(mXfs[2])) !== null) xfArr.push(xfM[0]);

  const origCount = xfArr.length;
  const cache = {};

  const ensureWrap = (origIdx) => {
    if (cache[origIdx] !== undefined) return cache[origIdx];
    const xf = xfArr[origIdx] ?? xfArr[0] ?? '<xf/>';
    if (xf.includes('wrapText="1"')) { cache[origIdx] = origIdx; return origIdx; }
    let nuevo = xf;
    if (nuevo.includes('<alignment')) {
      nuevo = nuevo.replace('<alignment', '<alignment wrapText="1"');
    } else if (nuevo.endsWith('/>')) {
      nuevo = nuevo.slice(0, -2) + '><alignment wrapText="1"/></xf>';
    } else {
      nuevo = nuevo.replace('</xf>', '<alignment wrapText="1"/></xf>');
    }
    const idx = xfArr.length;
    xfArr.push(nuevo);
    cache[origIdx] = idx;
    return idx;
  };

  for (const ref of refs) {
    const patchAttrs = (attrs) => {
      const mS = attrs.match(/s="(\d+)"/);
      const origIdx = mS ? parseInt(mS[1]) : 0;
      const newIdx = ensureWrap(origIdx);
      if (newIdx === origIdx) return null;
      return mS
        ? attrs.replace(/s="\d+"/, `s="${newIdx}"`)
        : ` s="${newIdx}"` + attrs;
    };

    sheetXml = sheetXml.replace(
      new RegExp(`<c r="${ref}"([^/]*)\\/>`),
      (orig, attrs) => { const a = patchAttrs(attrs); return a ? `<c r="${ref}"${a}/>` : orig; }
    );
    sheetXml = sheetXml.replace(
      new RegExp(`<c r="${ref}"([^>]*)>([\\s\\S]*?)<\\/c>`),
      (orig, attrs, body) => { const a = patchAttrs(attrs); return a ? `<c r="${ref}"${a}>${body}</c>` : orig; }
    );
  }

  if (xfArr.length > origCount) {
    const newCellXfs =
      mXfs[1].replace(/count="\d+"/, `count="${xfArr.length}"`) +
      xfArr.join('') +
      mXfs[3];
    stylesXml = stylesXml.replace(cellXfsRe, newCellXfs);
    zip.file('xl/styles.xml', stylesXml);
  }
  zip.file(sheetFile, sheetXml);
}

// ─── Localizar hoja dentro del ZIP ──────────────────────────────────────────

async function archivoDeHoja(zip, nombreHoja) {
  const wbXml = await zip.file('xl/workbook.xml').async('string');
  const mSheet = wbXml.match(new RegExp(`<sheet[^>]+name="${nombreHoja}"[^>]+r:id="(rId\\d+)"`));
  if (!mSheet) throw new Error(`Hoja "${nombreHoja}" no encontrada`);

  const relsXml = await zip.file('xl/_rels/workbook.xml.rels').async('string');
  const mRel = relsXml.match(new RegExp(`Id="${mSheet[1]}"[^>]+Target="([^"]+)"`));
  if (!mRel) throw new Error(`Relación "${mSheet[1]}" no encontrada`);

  const target = mRel[1];
  return target.startsWith('worksheets/') ? `xl/${target}` : `xl/worksheets/${target}`;
}

// ─── Incrustar fotos (igual que ExcelService.js pero con base64 ya en memoria) ─

const FOTO_CX = 3600000; // 10 cm en EMU
const FOTO_CY = 2880000; // 8 cm en EMU

function drawingXml(h1, h2) {
  const pic = (id, rId, col, row) => `
  <xdr:oneCellAnchor>
    <xdr:from>
      <xdr:col>${col}</xdr:col><xdr:colOff>0</xdr:colOff>
      <xdr:row>${row}</xdr:row><xdr:rowOff>0</xdr:rowOff>
    </xdr:from>
    <xdr:ext cx="${FOTO_CX}" cy="${FOTO_CY}"/>
    <xdr:pic>
      <xdr:nvPicPr>
        <xdr:cNvPr id="${id}" name="Foto ${id - 1}"/>
        <xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr>
      </xdr:nvPicPr>
      <xdr:blipFill>
        <a:blip r:embed="${rId}"/>
        <a:stretch><a:fillRect/></a:stretch>
      </xdr:blipFill>
      <xdr:spPr>
        <a:xfrm><a:off x="0" y="0"/><a:ext cx="${FOTO_CX}" cy="${FOTO_CY}"/></a:xfrm>
        <a:prstGeom prst="rect"><a:avLst/></a:prstGeom>
      </xdr:spPr>
    </xdr:pic>
    <xdr:clientData/>
  </xdr:oneCellAnchor>`;

  let c = '';
  if (h1) c += pic(2, 'rId1', 1, 2);
  if (h2) c += pic(3, 'rId2', 1, 24);

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">${c}
</xdr:wsDr>`;
}

function drawingRels(h1, h2) {
  let r = '';
  if (h1) r += `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/foto1.jpeg"/>`;
  if (h2) r += `<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/foto2.jpeg"/>`;
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${r}</Relationships>`;
}

// Convierte ArrayBuffer → base64 en chunks (evita stack overflow con imágenes grandes)
function arrayBufferABase64(buffer) {
  const bytes  = new Uint8Array(buffer);
  const CHUNK  = 0x8000; // 32 KB por chunk
  const partes = [];
  for (let i = 0; i < bytes.length; i += CHUNK) {
    partes.push(String.fromCharCode.apply(null, bytes.subarray(i, i + CHUNK)));
  }
  return btoa(partes.join(''));
}

// Extrae el base64 puro de una foto, sin importar el origen
// Soporta: driveId (Google Drive), dataUrl (base64 inline), url (Supabase Storage)
async function obtenerBase64Foto(fotoObj) {
  if (!fotoObj) return null;

  // Nuevo: Google Drive — proxy autenticado /api/drive-foto
  if (fotoObj.driveId) {
    try {
      const proxyUrl = `/api/drive-foto?id=${encodeURIComponent(fotoObj.driveId)}`;
      const resp = await fetch(proxyUrl, { headers: await headersDeSesion() });
      if (!resp.ok) return null;
      const buffer = await resp.arrayBuffer();
      return arrayBufferABase64(buffer);
    } catch {
      return null;
    }
  }

  // Legacy web: guardado como dataUrl (base64 directo)
  if (fotoObj.dataUrl) {
    const partes = fotoObj.dataUrl.split(',');
    return partes[1] || null;
  }

  // Móvil: URL pública de Supabase Storage — proxy /api/foto
  if (fotoObj.url) {
    try {
      const proxyUrl = `/api/foto?url=${encodeURIComponent(fotoObj.url)}`;
      const resp = await fetch(proxyUrl, { headers: await headersDeSesion() });
      if (!resp.ok) return null;
      const buffer = await resp.arrayBuffer();
      return arrayBufferABase64(buffer);
    } catch {
      return null;
    }
  }

  return null;
}

async function embebidFotos(zip, fotosFile, foto1B64, foto2B64) {
  const h1 = !!foto1B64;
  const h2 = !!foto2B64;
  if (!h1 && !h2) return;

  const sheetName = fotosFile.split('/').pop().replace('.xml', '');

  if (h1) zip.file('xl/media/foto1.jpeg', foto1B64, { base64: true });
  if (h2) zip.file('xl/media/foto2.jpeg', foto2B64, { base64: true });

  zip.file('xl/drawings/drawing_fotos.xml', drawingXml(h1, h2));
  zip.file('xl/drawings/_rels/drawing_fotos.xml.rels', drawingRels(h1, h2));

  const sheetRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing_fotos.xml"/></Relationships>`;
  zip.file(`xl/worksheets/_rels/${sheetName}.xml.rels`, sheetRels);

  let sheetXml = await zip.file(fotosFile).async('string');
  if (!sheetXml.includes('<drawing')) {
    if (!sheetXml.includes('xmlns:r=')) {
      sheetXml = sheetXml.replace('<worksheet', '<worksheet xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"');
    }
    sheetXml = sheetXml.replace('</worksheet>', '<drawing r:id="rId1"/></worksheet>');
  }
  zip.file(fotosFile, sheetXml);

  let ct = await zip.file('[Content_Types].xml').async('string');
  // Tipo de contenido para imágenes JPEG (puede no estar en la plantilla)
  if (!ct.includes('Extension="jpeg"') && !ct.includes('Extension="jpg"')) {
    ct = ct.replace('</Types>', '<Default Extension="jpeg" ContentType="image/jpeg"/></Types>');
  }
  // Override para el archivo de drawing
  if (!ct.includes('drawing_fotos.xml')) {
    ct = ct.replace('</Types>', '<Override PartName="/xl/drawings/drawing_fotos.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/></Types>');
  }
  zip.file('[Content_Types].xml', ct);
}

// ─── Función principal ───────────────────────────────────────────────────────

export async function descargarExcel(diagnostico, bajas, fotos) {
  const d = diagnostico || {};
  const b = bajas       || {};

  // 1. Cargar la plantilla desde /public/template.xlsx
  const resp = await fetch('/template.xlsx');
  if (!resp.ok) throw new Error('No se pudo cargar template.xlsx');
  const arrayBuffer = await resp.arrayBuffer();

  // 2. Abrir como ZIP
  const zip = await JSZip.loadAsync(arrayBuffer);

  // 3. Rellenar hoja DIAGNOSTICO
  const diagFile = await archivoDeHoja(zip, 'DIAGNOSTICO');
  let diagXml = await zip.file(diagFile).async('string');
  diagXml = setCeldaXml(diagXml, 'G11',  d.nombre);
  diagXml = setCeldaXml(diagXml, 'AK11', d.codigo);
  diagXml = setCeldaXml(diagXml, 'G13',  d.empresa);
  diagXml = setCeldaXml(diagXml, 'Z13',  d.puesto);
  diagXml = setCeldaXml(diagXml, 'K15',  d.area);
  diagXml = setCeldaXml(diagXml, 'H19',  d.codigoActivo);
  diagXml = setCeldaXml(diagXml, 'AC19', d.procesador);
  diagXml = setCeldaXml(diagXml, 'H21',  d.equipo);
  diagXml = setCeldaXml(diagXml, 'AC21', d.memoriaRam);
  diagXml = setCeldaXml(diagXml, 'I23',  d.marcaModelo);
  diagXml = setCeldaXml(diagXml, 'AC23', d.tarjetaMadre);
  diagXml = setCeldaXml(diagXml, 'J25',  d.sistemaOperativo);
  diagXml = setCeldaXml(diagXml, 'AF25', d.discoUsado);
  diagXml = setCeldaXml(diagXml, 'AM25', d.discoLibre);
  diagXml = setCeldaXml(diagXml, 'C31',  d.descripcionFalla);
  diagXml = setCeldaXml(diagXml, 'C42',  d.causaFalla);
  diagXml = setCeldaXml(diagXml, 'C53',  d.solucion);
  diagXml = setCeldaXml(diagXml, 'C64',  d.observaciones);
  diagXml = setCeldaXml(diagXml, 'P75',  d.nombre);
  zip.file(diagFile, diagXml);
  await habilitarWrapText(zip, diagFile, ['C31', 'C42', 'C53', 'C64']);

  // 4. Rellenar hoja BAJAS
  const bajasFile = await archivoDeHoja(zip, 'BAJAS');
  let bajasXml = await zip.file(bajasFile).async('string');
  bajasXml = setCeldaXml(bajasXml,    'J13',  d.codigoActivo);
  bajasXml = setCeldaXml(bajasXml,    'H15',  [d.equipo, d.marcaModelo].filter(Boolean).join('  '));
  bajasXml = setCeldaXml(bajasXml,    'K17',  d.nombre);
  bajasXml = setCeldaXml(bajasXml,    'S9',   d.empresa);
  bajasXml = setCeldaXml(bajasXml,    'D32',  d.descripcionFalla);
  bajasXml = setCeldaXml(bajasXml,    'D34',  d.causaFalla);
  bajasXml = setCeldaXml(bajasXml,    'D36',  d.solucion);
  bajasXml = setCeldaXml(bajasXml,    'H9',   b.numCompania);
  bajasXml = setCeldaXml(bajasXml,    'AB13', b.fechaBaja);
  bajasXml = setCheckboxXml(bajasXml, 'Q21',  b.motivoFuncionalidad);
  bajasXml = setCheckboxXml(bajasXml, 'Y21',  b.motivoDeterioro);
  bajasXml = setCheckboxXml(bajasXml, 'AG21', b.motivoVenta);
  bajasXml = setCheckboxXml(bajasXml, 'AO21', b.motivoRobo);
  bajasXml = setCheckboxXml(bajasXml, 'Q23',  b.motivoCatastrofe);
  bajasXml = setCheckboxXml(bajasXml, 'Y23',  b.motivoMalUso);
  bajasXml = setCheckboxXml(bajasXml, 'O25',  b.procedeSI);
  bajasXml = setCheckboxXml(bajasXml, 'Y25',  b.procedeNO);
  bajasXml = setCeldaXml(bajasXml,    'K27',  b.colaboradorCobrar);
  bajasXml = setCeldaXml(bajasXml,    'AK27', b.codigoColaborador);
  bajasXml = setCheckboxXml(bajasXml, 'L47',  b.denunciaMP);
  bajasXml = setCheckboxXml(bajasXml, 'Z47',  b.reclamoSeguro);
  bajasXml = setCheckboxXml(bajasXml, 'AN47', b.actaNotarial);
  bajasXml = setCheckboxXml(bajasXml, 'L49',  b.facturaVenta);
  bajasXml = setCheckboxXml(bajasXml, 'Z49',  b.diagnosticoTecnico);
  bajasXml = setCheckboxXml(bajasXml, 'AN49', b.fotografia);
  zip.file(bajasFile, bajasXml);
  await habilitarWrapText(zip, bajasFile, ['D32', 'D34', 'D36']);

  // 5. Hoja FOTOS: encabezado
  const fotosFile = await archivoDeHoja(zip, 'FOTOS');
  let fotosXml = await zip.file(fotosFile).async('string');
  fotosXml = setCeldaXml(fotosXml, 'A1', diagnostico.codigoActivo);
  fotosXml = setCeldaXml(fotosXml, 'A2', 'FOTOGRAFIA DEL ACTIVO');
  zip.file(fotosFile, fotosXml);

  // 6. Incrustar fotos si existen
  const foto1B64 = await obtenerBase64Foto(fotos?.foto1);
  const foto2B64 = await obtenerBase64Foto(fotos?.foto2);
  if (foto1B64 || foto2B64) {
    await embebidFotos(zip, fotosFile, foto1B64, foto2B64);
  }

  // 7. Eliminar calcChain para evitar el error de reparación en Excel
  if (zip.file('xl/calcChain.xml')) {
    zip.remove('xl/calcChain.xml');
  }
  // También quitarlo del Content_Types
  let ctFinal = await zip.file('[Content_Types].xml').async('string');
  if (ctFinal.includes('calcChain')) {
    ctFinal = ctFinal.replace(/<Override[^>]*calcChain[^>]*\/>/g, '');
    zip.file('[Content_Types].xml', ctFinal);
  }

  // 8. Generar y descargar
  const outputBuffer = await zip.generateAsync({ type: 'arraybuffer', compression: 'DEFLATE' });
  const blob     = new Blob([outputBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url      = URL.createObjectURL(blob);
  const san      = (v) => (v || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '');
  const fileName = `AF${san(d.codigoActivo)}_${san(d.nombre)}_${san(d.equipo)}.xlsx`;

  const a = document.createElement('a');
  a.href     = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
}
