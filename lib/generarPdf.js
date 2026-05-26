// Genera HTML idéntico al PDF de muestra (Baja.pdf) y abre el diálogo de impresión

function esc(v)  { return v ? String(v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;') : ''; }
function val(v)  { return esc(v) || '&nbsp;'; }
function valo(v) { return esc(v) || ''; }

function cb(checked) {
  return checked
    ? '<span class="box checked">&#10003;</span>'
    : '<span class="box"></span>';
}

// Genera N líneas en blanco (con texto si hay contenido)
function bloqueLineas(texto, nLineas) {
  const lineas = (texto || '').split('\n');
  let html = '<table class="bloque-lineas">';
  for (let i = 0; i < nLineas; i++) {
    const txt = lineas[i] ? `<span class="txt-linea">${esc(lineas[i])}</span>` : '&nbsp;';
    html += `<tr><td class="linea-celda">${txt}</td></tr>`;
  }
  html += '</table>';
  return html;
}

const CSS = `
* { margin:0; padding:0; box-sizing:border-box; }
body { font-family: Arial, sans-serif; font-size: 8.5pt; color: #000; background:#fff; }
.page { width:100%; padding:6px 8px; page-break-after:always; }
.page:last-child { page-break-after:avoid; }

/* ── Encabezado ── */
.enc { width:100%; border-collapse:collapse; border:1.5px solid #000; margin-bottom:0; }
.enc td { border:1px solid #000; padding:2px 4px; vertical-align:middle; }
.logo-cell {
  width:16%; text-align:center; vertical-align:middle;
  padding:4px;
}
.logo-cell img { max-height:54px; max-width:100%; display:block; margin:0 auto; }
.titulo-cell {
  text-align:center; font-size:8.5pt; line-height:1.5;
  font-weight:normal;
}
.titulo-cell b { font-size:9pt; display:block; letter-spacing:0.2px; }
.comp-cell {
  font-size:8.5pt; text-align:center; vertical-align:middle;
  font-weight:bold; width:10%;
}
.codigo-cell {
  font-size:8pt; text-align:center; line-height:1.5;
  font-weight:bold; width:30%;
}
.fecha-cell { font-size:7.5pt; text-align:center; line-height:1.5; }
.fecha-right { font-size:7.5pt; text-align:center; line-height:1.5; width:30%; }

/* ── Sección header gris ── */
.sec {
  background:#595959; color:#fff; font-weight:bold; font-size:8.5pt;
  text-align:center; padding:3px 5px;
  border:1.5px solid #000; border-top:none;
  letter-spacing:0.3px;
}
.sec-first { border-top:1.5px solid #000; }

/* ── Tablas de datos ── */
.t { width:100%; border-collapse:collapse; border:1.5px solid #000; border-top:none; }
.t td { border:1px solid #aaa; padding:2px 5px; vertical-align:middle; font-size:8.5pt; }
.t-top { border-top:1.5px solid #000; }
.lbl  { background:#fff; font-weight:normal; white-space:nowrap; }
.val  {
  border-bottom:1.5px solid #444 !important;
  border-top:none !important; border-left:none !important; border-right:none !important;
  background:#fff; min-width:50px;
}
.val-pk { background:#FFE0E0; border:1px solid #aaa !important; min-width:50px; }

/* ── Bloques de líneas (Diagnóstico) ── */
.bloque-wrap { border:1.5px solid #000; border-top:none; border-bottom:none; }
.bloque-wrap-last { border-bottom:1.5px solid #000; }
.bloque-label {
  font-weight:bold; font-size:8.5pt; padding:2px 6px;
  background:#d4d4d4; border-bottom:1px solid #aaa;
  text-align:center;
}
.bloque-lineas { width:100%; border-collapse:collapse; margin:0; }
.linea-celda {
  border-bottom:1px solid #d0d0d0; height:17px;
  padding:1px 6px; font-size:8.5pt; vertical-align:bottom;
}
.linea-celda:last-child { border-bottom:none; }

/* ── Checkboxes motivo ── */
.cb-fila {
  border:1.5px solid #000; border-top:none;
  padding:3px 8px;
}
.cb-row { display:flex; align-items:center; gap:4px 20px; padding:1px 0; }
.cb-item { display:inline-flex; align-items:center; gap:4px; font-size:8.5pt; white-space:nowrap; }
.box {
  display:inline-block; width:12px; height:12px;
  border:1.5px solid #333; text-align:center; line-height:11px;
  font-size:9pt; font-weight:bold; vertical-align:middle;
  background:#fff; flex-shrink:0;
}
.box.checked { color:#000; }

/* ── Documentos ── */
.docs { width:100%; border-collapse:collapse; border:1.5px solid #000; border-top:none; }
.docs td { border:1px solid #aaa; padding:2px 5px; font-size:8pt; vertical-align:middle; }
.docs .hdr { font-weight:bold; background:#e8e8e8; text-align:center; }
.docs .lbl-doc { text-align:left; font-size:8pt; }
.docs .cb-doc  { text-align:center; white-space:nowrap; }

/* ── Firmas (filas planas) ── */
.firmas { width:100%; border-collapse:collapse; border:1.5px solid #000; border-top:none; }
.firmas td { padding:3px 5px; font-size:8pt; vertical-align:middle; border:none; }
.val-firma { border-bottom:1px solid #444 !important; font-size:8.5pt; }

/* ── Fotos ── */
.foto-box {
  border:1.5px solid #000; border-top:none;
  padding:10px; display:flex; gap:16px; flex-wrap:wrap;
  justify-content:center;
}
.foto-item { border:1px solid #888; padding:4px; text-align:center; }
.foto-item .foto-lbl { font-size:8pt; font-weight:bold; margin-bottom:3px; }

@media print {
  .no-print { display:none !important; }
  .page { page-break-after:always; }
  .page:last-child { page-break-after:avoid; }
  @page { margin: 12mm 10mm; }
}
`;

// ── Página 1: GCTS-F-726 Diagnóstico Técnico ────────────────────────────────
function pageDiagnostico(d, logoDataUrl) {
  const logoHtml = logoDataUrl
    ? `<img src="${logoDataUrl}" alt="GRUPO HAME"/>`
    : `<div style="font-size:10pt;font-weight:bold;line-height:1.3">GRUPO<br/>HAME</div>`;

  return `
<div class="page">
  <!-- Encabezado 4 columnas: logo | título | CÓMPUTO | SISTEMA -->
  <table class="enc">
    <tr>
      <td class="logo-cell" rowspan="2">${logoHtml}</td>
      <td class="titulo-cell" style="width:44%">
        FORMATO<br/>
        <b>DIAGNÓSTICO TÉCNICO PARA EQUIPOS DE</b><br/>
        CÓDIGO: GCTS-F-726
      </td>
      <td class="comp-cell">CÓMPUTO</td>
      <td class="codigo-cell">SISTEMA DE GESTIÓN<br/>DE SOSTENIBILIDAD</td>
    </tr>
    <tr>
      <td class="fecha-cell">Fecha de emisión<br/>2017-06-23</td>
      <td class="fecha-cell" style="text-align:center">No. de edición: 03</td>
      <td class="fecha-right">Fecha de edición<br/>2024-06-26</td>
    </tr>
  </table>

  <!-- Sección 1: Usuario -->
  <div class="sec">DATOS DEL USUARIO RESPONSABLE DEL ACTIVO FIJO</div>
  <table class="t">
    <tr>
      <td class="lbl" style="width:12%">Nombre:</td>
      <td class="val" style="width:51%">${valo(d.nombre)}</td>
      <td class="lbl" style="width:9%">Código:</td>
      <td class="val" style="width:28%">${valo(d.codigo)}</td>
    </tr>
    <tr>
      <td class="lbl">Empresa:</td>
      <td class="val">${valo(d.empresa)}</td>
      <td class="lbl">Puesto:</td>
      <td class="val">${valo(d.puesto)}</td>
    </tr>
    <tr>
      <td class="lbl">Área en donde labora:</td>
      <td class="val-pk" colspan="3">${valo(d.area)}</td>
    </tr>
  </table>

  <!-- Sección 2: Equipo -->
  <div class="sec">DESCRIPCIÓN DEL EQUIPO</div>
  <table class="t">
    <tr>
      <td class="lbl" style="width:13%">Código de activo:</td>
      <td class="val" style="width:37%">${valo(d.codigoActivo)}</td>
      <td class="lbl" style="width:11%">Procesador:</td>
      <td class="val" style="width:39%">${valo(d.procesador)}</td>
    </tr>
    <tr>
      <td class="lbl">Equipo:</td>
      <td class="val">${valo(d.equipo)}</td>
      <td class="lbl">Memoria RAM:</td>
      <td class="val">${valo(d.memoriaRam)}</td>
    </tr>
    <tr>
      <td class="lbl">Marca y modelo:</td>
      <td class="val">${valo(d.marcaModelo)}</td>
      <td class="lbl">Tarjeta madre:</td>
      <td class="val">${valo(d.tarjetaMadre)}</td>
    </tr>
    <tr>
      <td class="lbl">Sistema Operativo:</td>
      <td class="val">${valo(d.sistemaOperativo)}</td>
      <td class="lbl" style="white-space:nowrap">Disco Duro:</td>
      <td class="val">
        <table style="width:100%;border:none;border-collapse:collapse"><tr>
          <td style="border:none;padding:0;width:10%;font-size:7.5pt">Usado:</td>
          <td style="border:none;padding:0;width:35%;border-bottom:1px solid #444">${valo(d.discoUsado)}</td>
          <td style="border:none;padding:0 4px;width:10%;font-size:7.5pt">Libre:</td>
          <td style="border:none;padding:0;width:45%;border-bottom:1px solid #444">${valo(d.discoLibre)}</td>
        </tr></table>
      </td>
    </tr>
  </table>

  <!-- Sección 3: Diagnóstico — 5 / 4 / 5 / 4 líneas -->
  <div class="sec">DIAGNÓSTICO</div>
  <div class="bloque-wrap">
    <div class="bloque-label">Descripción de la Falla</div>
    ${bloqueLineas(d.descripcionFalla, 5)}
  </div>
  <div class="bloque-wrap">
    <div class="bloque-label">Causa de la Falla</div>
    ${bloqueLineas(d.causaFalla, 4)}
  </div>
  <div class="bloque-wrap">
    <div class="bloque-label">Solución</div>
    ${bloqueLineas(d.solucion, 5)}
  </div>
  <div class="bloque-wrap bloque-wrap-last">
    <div class="bloque-label">Observaciones (Listar SW Licenciado)</div>
    ${bloqueLineas(d.observaciones, 4)}
  </div>

  <!-- Firmas (fila plana: label | nombre-con-subrayado | Firma: | línea) -->
  <table class="firmas">
    <tr>
      <td style="width:28%">Nombre del Evaluador Técnico:</td>
      <td class="val-firma">GIANFRANCO BARRIOS</td>
      <td style="width:10%">Firma:</td>
      <td class="val-firma" style="width:22%">&nbsp;</td>
    </tr>
    <tr>
      <td>Nombre del Responsable del AF:</td>
      <td class="val-firma">${valo(d.nombre)}</td>
      <td>Firma:</td>
      <td class="val-firma">&nbsp;</td>
    </tr>
    <tr>
      <td>Nombre del Gestor de Activos Fijos:</td>
      <td class="val-firma">GERSON W SANTIZO HERNANDEZ</td>
      <td>Firma:</td>
      <td class="val-firma">&nbsp;</td>
    </tr>
  </table>
</div>`;
}

// ── Página 2: GCTS-F-722 Reporte de Baja ────────────────────────────────────
function pageBajas(d, b, logoDataUrl) {
  const desc = [d.equipo, d.marcaModelo].filter(Boolean).join('  ');
  const logoHtml = logoDataUrl
    ? `<img src="${logoDataUrl}" alt="GRUPO HAME"/>`
    : `<div style="font-size:10pt;font-weight:bold;line-height:1.3">GRUPO<br/>HAME</div>`;

  return `
<div class="page">
  <!-- Encabezado 4 columnas: logo | título (colspan=2) | SISTEMA -->
  <table class="enc">
    <tr>
      <td class="logo-cell" rowspan="2">${logoHtml}</td>
      <td class="titulo-cell" colspan="2">
        FORMATO<br/>
        <b>REPORTE DE BAJA DE ACTIVO</b><br/>
        CÓDIGO: GCTS-F-722
      </td>
      <td class="codigo-cell">SISTEMA DE GESTIÓN<br/>DE SOSTENIBILIDAD</td>
    </tr>
    <tr>
      <td class="fecha-cell">Fecha de emisión<br/>2017-06-23</td>
      <td class="fecha-cell" style="text-align:center">No. de edición: 03</td>
      <td class="fecha-right">Fecha de edición<br/>2021-08-2017</td>
    </tr>
  </table>

  <!-- Fila N° compañía (sin sección) -->
  <table class="t t-top">
    <tr>
      <td class="lbl" style="width:16%">N° de compañía</td>
      <td class="val-pk" style="width:18%">${valo(b.numCompania)}</td>
      <td class="lbl" style="width:10%">Compañía</td>
      <td class="val" style="width:56%">${valo(d.empresa)}</td>
    </tr>
  </table>

  <!-- Datos del activo -->
  <div class="sec">DATOS DEL ACTIVO</div>
  <table class="t">
    <tr>
      <td class="lbl" style="width:16%">Código de Activo:</td>
      <td class="val" style="width:34%">${valo(d.codigoActivo)}</td>
      <td class="lbl" style="width:14%">Fecha de Baja:</td>
      <td class="val-pk" style="width:36%">${valo(b.fechaBaja)}</td>
    </tr>
    <tr>
      <td class="lbl">Descripción:</td>
      <td class="val" colspan="3">${valo(desc)}</td>
    </tr>
    <tr>
      <td class="lbl">Nombre del responsable:</td>
      <td class="val">${valo(d.nombre)}</td>
      <td class="lbl">Código:</td>
      <td class="val">${valo(d.codigo)}</td>
    </tr>
  </table>

  <!-- Motivo de baja — label ANTES del checkbox, "Movito" y "Funcionabilidad" igual que el PDF original -->
  <div class="sec">POR BAJA DE ACTIVO FIJO</div>
  <div class="cb-fila" style="border-top:1.5px solid #000">
    <div class="cb-row">
      <span style="font-size:8.5pt;margin-right:6px">Movito de baja:</span>
      <span class="cb-item">Funcionabilidad&nbsp;${cb(b.motivoFuncionalidad)}</span>
      <span class="cb-item">Deterioro&nbsp;${cb(b.motivoDeterioro)}</span>
      <span class="cb-item">Venta&nbsp;${cb(b.motivoVenta)}</span>
      <span class="cb-item">Robo&nbsp;${cb(b.motivoRobo)}</span>
    </div>
    <div class="cb-row" style="padding-left:104px">
      <span class="cb-item">Catástrofe natural&nbsp;${cb(b.motivoCatastrofe)}</span>
      <span class="cb-item">Mal uso&nbsp;${cb(b.motivoMalUso)}</span>
    </div>
  </div>
  <div class="cb-fila">
    <div class="cb-row">
      <span style="font-size:8.5pt;margin-right:6px">Procede cobro:</span>
      <span class="cb-item">SI&nbsp;${cb(b.procedeSI)}</span>
      <span class="cb-item" style="margin-left:20px">NO&nbsp;${cb(b.procedeNO)}</span>
    </div>
  </div>
  <table class="t">
    <tr>
      <td class="lbl" style="width:20%">Colaborador a cobrar:</td>
      <td class="val" style="width:50%">${valo(b.colaboradorCobrar)}</td>
      <td class="lbl" style="width:10%">Código:</td>
      <td class="val" style="width:20%">${valo(b.codigoColaborador)}</td>
    </tr>
  </table>

  <!-- Explicación del motivo — 5 líneas -->
  <div class="sec">EXPLICACIÓN DEL MOTIVO DE LA SOLICITUD DE BAJA DEL ACTIVO</div>
  <div class="bloque-wrap bloque-wrap-last">
    ${bloqueLineas(d.descripcionFalla || d.observaciones, 5)}
  </div>

  <!-- Documentos — orden: Label | Si | No -->
  <div class="sec">DOCUMENTOS QUE ACOMPAÑAN</div>
  <table class="docs">
    <tr>
      <td class="lbl-doc" style="width:22%">&nbsp;</td>
      <td class="hdr"     style="width:6%">Si</td>
      <td class="hdr"     style="width:6%">No</td>
      <td class="lbl-doc" style="width:22%">&nbsp;</td>
      <td class="hdr"     style="width:6%">Si</td>
      <td class="hdr"     style="width:6%">No</td>
      <td class="lbl-doc" style="width:22%">&nbsp;</td>
      <td class="hdr"     style="width:6%">Si</td>
      <td class="hdr"     style="width:6%">No</td>
    </tr>
    <tr>
      <td class="lbl-doc">Denuncia en MP</td>
      <td class="cb-doc">${cb(b.denunciaMP)}</td>
      <td class="cb-doc">${cb(!b.denunciaMP)}</td>
      <td class="lbl-doc">Reclamo de seguro</td>
      <td class="cb-doc">${cb(b.reclamoSeguro)}</td>
      <td class="cb-doc">${cb(!b.reclamoSeguro)}</td>
      <td class="lbl-doc">Acta notarial</td>
      <td class="cb-doc">${cb(b.actaNotarial)}</td>
      <td class="cb-doc">${cb(!b.actaNotarial)}</td>
    </tr>
    <tr>
      <td class="lbl-doc">Factura por venta</td>
      <td class="cb-doc">${cb(b.facturaVenta)}</td>
      <td class="cb-doc">${cb(!b.facturaVenta)}</td>
      <td class="lbl-doc">Diagnóstico técnico</td>
      <td class="cb-doc">${cb(b.diagnosticoTecnico !== false)}</td>
      <td class="cb-doc">${cb(b.diagnosticoTecnico === false)}</td>
      <td class="lbl-doc">Fotografía</td>
      <td class="cb-doc">${cb(b.fotografia !== false)}</td>
      <td class="cb-doc">${cb(b.fotografia === false)}</td>
    </tr>
  </table>

  <!-- Datos de quienes autorizan (fila plana) -->
  <div class="sec">DATOS DE QUIENES REQUIEREN Y AUTORIZAN LA BAJA</div>
  <table class="firmas">
    <tr>
      <td style="width:26%">Nombre del Gerente de Área</td>
      <td class="val-firma">CARLOS ENRIQUE GARCIA HERNANDEZ</td>
      <td style="width:10%">Código:</td>
      <td class="val-firma" style="width:18%">3002796</td>
    </tr>
    <tr>
      <td>Puesto del Gerente de Área</td>
      <td class="val-firma">GERENTE INFORMATICA</td>
      <td>Firma:</td>
      <td class="val-firma">&nbsp;</td>
    </tr>
    <tr><td colspan="4" style="height:6px">&nbsp;</td></tr>
    <tr>
      <td>Nombre Gestor de Activos Fijos:</td>
      <td class="val-firma">GERSON W SANTIZO HERNANDEZ</td>
      <td>Firma y sello:</td>
      <td class="val-firma">&nbsp;</td>
    </tr>
  </table>
</div>`;
}

// ── Página 3: Fotografías del activo ────────────────────────────────────────
function pageFotos(d, foto1Src, foto2Src, logoDataUrl) {
  if (!foto1Src && !foto2Src) return '';
  const logoHtml = logoDataUrl
    ? `<img src="${logoDataUrl}" alt="GRUPO HAME"/>`
    : `<div style="font-size:10pt;font-weight:bold;line-height:1.3">GRUPO<br/>HAME</div>`;

  return `
<div class="page">
  <table class="enc">
    <tr>
      <td class="logo-cell">${logoHtml}</td>
      <td class="titulo-cell" style="width:48%">
        <b>${esc(d.codigoActivo || '')} &nbsp; FOTOGRAFÍA DEL ACTIVO</b>
      </td>
      <td class="fecha-cell" style="width:34%">
        ${esc(d.equipo || '')}${d.marcaModelo ? ' &nbsp; ' + esc(d.marcaModelo) : ''}
      </td>
    </tr>
  </table>
  <div class="sec sec-first">FOTOS DEL EQUIPO</div>
  <div class="foto-box">
    ${foto1Src ? `
    <div class="foto-item">
      <div class="foto-lbl">Foto 1</div>
      <img src="${foto1Src}" style="width:10cm;height:8cm;object-fit:contain;display:block;"/>
    </div>` : ''}
    ${foto2Src ? `
    <div class="foto-item">
      <div class="foto-lbl">Foto 2</div>
      <img src="${foto2Src}" style="width:10cm;height:8cm;object-fit:contain;display:block;"/>
    </div>` : ''}
  </div>
</div>`;
}

// ── Exportar PDF ─────────────────────────────────────────────────────────────
export async function abrirPDF(diagnostico, bajas, fotos) {
  const d = diagnostico || {};
  const b = bajas       || {};
  const codigo = d.codigoActivo || 'baja';

  // Cargar logo como data URL para embeber en el HTML (evita problemas con blob URLs)
  let logoDataUrl = '';
  try {
    const resp = await fetch('/logo.png');
    if (resp.ok) {
      const arrayBuffer = await resp.arrayBuffer();
      const base64 = btoa(String.fromCharCode(...new Uint8Array(arrayBuffer)));
      logoDataUrl = `data:image/png;base64,${base64}`;
    }
  } catch {
    // sin logo → se muestra texto
  }

  // Resolver URLs de foto para el PDF
  // driveId → proxy /api/drive-foto  (Google Drive)
  // url     → proxy /api/foto        (Supabase Storage, registros del móvil)
  // dataUrl → inline base64          (registros viejos / respaldo)
  function resolverFoto(f) {
    if (!f) return '';
    if (f.driveId) return `/api/drive-foto?id=${encodeURIComponent(f.driveId)}`;
    if (f.dataUrl) return f.dataUrl;
    if (f.url)     return `/api/foto?url=${encodeURIComponent(f.url)}`;
    return '';
  }
  const foto1Src = resolverFoto(fotos?.foto1);
  const foto2Src = resolverFoto(fotos?.foto2);

  const html = `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8"/>
<title>Baja_${esc(codigo)}</title>
<style>${CSS}</style>
</head>
<body>
${pageDiagnostico(d, logoDataUrl)}
${pageBajas(d, b, logoDataUrl)}
${pageFotos(d, foto1Src, foto2Src, logoDataUrl)}
<script>window.onload = function() { window.print(); }<\/script>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html' });
  const url  = URL.createObjectURL(blob);
  window.open(url, '_blank');
}
