'use client';
// Genera un archivo .xlsx desde cero usando JSZip (sin plantilla).
// Se usa para reportes de lista (Bajas, Inventario) descargables por supervisores.

import JSZip from 'jszip';

// ── Utilidades ────────────────────────────────────────────────────────────────

function esc(v) {
  if (v == null) return '';
  return String(v)
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '') // Excel no abre el archivo si trae estos caracteres
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/\n/g, '&#10;');
}

/** Número de columna (1-based) → letra(s): 1→A, 26→Z, 27→AA … */
function col(n) {
  let s = '';
  while (n > 0) { n--; s = String.fromCharCode(65 + (n % 26)) + s; n = Math.floor(n / 26); }
  return s;
}

// ── XML de la hoja ────────────────────────────────────────────────────────────

function sheetXml(headers, rows, selected = false) {
  // Ancho según lo más largo de cada columna, sin pasar de 60
  const anchos = headers.map((h, i) => rows.reduce(
    (m, f) => Math.max(m, ...String(f[i] ?? '').split('\n').map(t => t.length)), String(h).length));

  const hCells = headers.map((h, i) =>
    `<c r="${col(i + 1)}1" s="1" t="inlineStr"><is><t xml:space="preserve">${esc(h)}</t></is></c>`
  ).join('');

  let xml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetViews>
    <sheetView workbookViewId="0"${selected ? ' tabSelected="1"' : ''}>
      <pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>
      <selection pane="bottomLeft" activeCell="A2" sqref="A2"/>
    </sheetView>
  </sheetViews>
  <cols>${anchos.map((a, i) => `<col min="${i + 1}" max="${i + 1}" width="${Math.min(Math.max(a, 6), 60) + 3}" customWidth="1"/>`).join('')}</cols>
  <sheetData>
    <row r="1">${hCells}</row>`;

  rows.forEach((row, ri) => {
    const rn = ri + 2;
    // Calcular alto de fila según la celda con más líneas
    const maxLines = Math.max(1, ...row.map(v => String(v ?? '').split('\n').length));
    const rowHeight = maxLines > 1 ? ` ht="${maxLines * 15}" customHeight="1"` : '';
    const cells = headers.map((_, ci) => {
      const v = row[ci] ?? '';
      const ref = `${col(ci + 1)}${rn}`;
      if (!String(v).trim()) return `<c r="${ref}"/>`;
      if (typeof v === 'number') return `<c r="${ref}"><v>${v}</v></c>`;
      const wrap = String(v).includes('\n') ? ' s="2"' : '';
      return `<c r="${ref}"${wrap} t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`;
    }).join('');
    xml += `\n    <row r="${rn}"${rowHeight}>${cells}</row>`;
  });

  xml += `
  </sheetData>
</worksheet>`;

  return xml;
}

// ── XML de estilos (solo 2 estilos: normal + encabezado verde) ────────────────

function stylesXml() {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="2">
    <font><sz val="11"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><name val="Calibri"/><color rgb="FFFFFFFF"/></font>
  </fonts>
  <fills count="3">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill>
      <patternFill patternType="solid">
        <fgColor rgb="FF1B5E20"/>
        <bgColor indexed="64"/>
      </patternFill>
    </fill>
  </fills>
  <borders count="1">
    <border><left/><right/><top/><bottom/><diagonal/></border>
  </borders>
  <cellStyleXfs count="1">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
  </cellStyleXfs>
  <cellXfs count="3">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0">
      <alignment horizontal="center" vertical="center" wrapText="1"/>
    </xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0">
      <alignment wrapText="1" vertical="top"/>
    </xf>
  </cellXfs>
</styleSheet>`;
}

// ── Generador interno de ZIP ──────────────────────────────────────────────────

function buildZip(hojas) {
  const zip = new JSZip();

  const overrides = hojas.map((_, i) =>
    `  <Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`
  ).join('\n');

  zip.file('[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml"  ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
${overrides}
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`);

  zip.file('_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`);

  const sheetsXml = hojas.map((h, i) =>
    `    <sheet name="${esc(h.sheetName)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`
  ).join('\n');

  zip.file('xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"
          xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <bookViews>
    <workbookView activeTab="0"/>
  </bookViews>
  <sheets>
${sheetsXml}
  </sheets>
</workbook>`);

  const wbRels = hojas.map((_, i) =>
    `  <Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`
  ).join('\n');

  zip.file('xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
${wbRels}
  <Relationship Id="rId${hojas.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`);

  zip.file('xl/styles.xml', stylesXml());
  hojas.forEach((h, i) => {
    zip.file(`xl/worksheets/sheet${i + 1}.xml`, sheetXml(h.headers, h.rows, i === 0));
  });

  return zip;
}

async function descargar(zip, fileName) {
  const buf  = await zip.generateAsync({ type: 'arraybuffer', compression: 'DEFLATE' });
  const blob = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href     = url;
  a.download = `${fileName}_${new Date().toISOString().slice(0, 10)}.xlsx`;
  a.click();
  URL.revokeObjectURL(url);
}

// ── Funciones públicas ────────────────────────────────────────────────────────

/** Múltiples hojas: hojas = [{ sheetName, headers, rows }] */
export async function descargarReporteMultiHoja({ fileName, hojas }) {
  await descargar(buildZip(hojas), fileName);
}
