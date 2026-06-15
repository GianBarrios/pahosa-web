'use client';
import { useState, useRef } from 'react';

/* ─── Items del checklist ─────────────────────────────────────── */
const ITEMS = [
  { key: 'limpieza_gabinete',       label: 'Limpieza Gabinete' },
  { key: 'ups_funcionando',         label: 'UPS Funcionando Correctamente (aguanta 10min)' },
  { key: 'conexiones_electricas',   label: 'Revision de Conexiones Electricas' },
  { key: 'conexiones_red',          label: 'Revision de Conexiones de Red' },
  { key: 'alineacion_antena',       label: 'Revision de Alineacion de Antena' },
  { key: 'teclado_numerico',        label: 'Teclado Numerico Funcional' },
  { key: 'mouse_funcional',         label: 'Mouse Funcional' },
  { key: 'switch_estado',           label: 'Switch en buen estado' },
  { key: 'monitor_funcionando',     label: 'Monitor Funcionando Correctamente' },
  { key: 'revision_ups',            label: 'Revision UPS (conexiones correctamentes)' },
  { key: 'cables_vga',              label: 'Cables VGA Funcioando Correctamente' },
  { key: 'cables_poder',            label: 'Cables de poder en buen estado' },
  { key: 'depuracion_temp',         label: 'DEPURACION DE ARCHIVOS TEMP' },
  { key: 'antivirus',               label: 'ANTIVIRUS ACTUALIZADO' },
  { key: 'biometrico_operativo',    label: 'Operatividad del Biometrico' },
];

// Y superior de cada fila (PyMuPDF) — derivado de las líneas separadoras
const ROW_TOP = [
  255.5, 269.1, 284.5, 299.8, 315.2,
  330.5, 345.9, 361.3, 376.6, 392.0,
  407.3, 422.7, 438.1, 453.4, 468.8,
];
const ROW_BOT = [
  269.1, 284.5, 299.8, 315.2, 330.5,
  345.9, 361.3, 376.6, 392.0, 407.3,
  422.7, 438.1, 453.4, 468.8, 500.5,
];

/* ─── Canvas de firma ─────────────────────────────────────────── */
function FirmaCanvas({ onChange }) {
  const canvasRef   = useRef(null);
  const paintingRef = useRef(false);
  const lastPosRef  = useRef({ x: 0, y: 0 });

  const getPos = (e, canvas) => {
    const rect = canvas.getBoundingClientRect();
    const src  = e.touches ? e.touches[0] : e;
    return { x: src.clientX - rect.left, y: src.clientY - rect.top };
  };
  const startDraw = (e) => {
    e.preventDefault();
    paintingRef.current = true;
    lastPosRef.current  = getPos(e, canvasRef.current);
  };
  const draw = (e) => {
    if (!paintingRef.current) return;
    e.preventDefault();
    const canvas = canvasRef.current;
    const ctx    = canvas.getContext('2d');
    const pos    = getPos(e, canvas);
    ctx.beginPath();
    ctx.moveTo(lastPosRef.current.x, lastPosRef.current.y);
    ctx.lineTo(pos.x, pos.y);
    ctx.strokeStyle = '#111827';
    ctx.lineWidth   = 1.8;
    ctx.lineCap     = 'round';
    ctx.stroke();
    lastPosRef.current = pos;
  };
  const stopDraw = () => {
    if (!paintingRef.current) return;
    paintingRef.current = false;
    onChange(canvasRef.current.toDataURL('image/png'));
  };
  const limpiar = () => {
    const canvas = canvasRef.current;
    canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height);
    onChange(null);
  };

  return (
    <div>
      <div className="border border-slate-300 rounded-xl overflow-hidden bg-white select-none" style={{ touchAction:'none' }}>
        <canvas
          ref={canvasRef} width={600} height={110}
          className="w-full block" style={{ cursor:'crosshair' }}
          onMouseDown={startDraw} onMouseMove={draw}
          onMouseUp={stopDraw}    onMouseLeave={stopDraw}
          onTouchStart={startDraw} onTouchMove={draw} onTouchEnd={stopDraw}
        />
      </div>
      <button type="button" onClick={limpiar}
        className="mt-1.5 text-xs text-slate-400 hover:text-red-500 transition-colors">
        Limpiar firma
      </button>
    </div>
  );
}

/* ─── Helper: File → base64 data-URL ─────────────────────────── */
function fileToBase64(file) {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload  = e => res(e.target.result);
    r.onerror = rej;
    r.readAsDataURL(file);
  });
}

/* ─── Generación del PDF ──────────────────────────────────────── */
async function generarPDF(datos) {
  const { PDFDocument, rgb, StandardFonts } = await import('pdf-lib');
  const fontkit = (await import('@pdf-lib/fontkit')).default;

  const H     = 841.7;
  const BLACK = rgb(0, 0, 0);
  const GRAY  = rgb(0.35, 0.35, 0.35);
  const rY    = (muY, h)    => H - muY - h;
  const tY    = (muY, size) => H - muY - size * 0.8;

  const winAnsi = s => String(s ?? '').trim()
    .replace(/[–—]/g, '-').replace(/['']/g, "'").replace(/[""]/g, '"')
    .replace(/[^\x00-\xFF]/g, '');

  /* 1. Cargar template */
  const templateResp = await fetch('/template_biometrico.pdf');
  if (!templateResp.ok) throw new Error('No se pudo cargar el template');
  const pdfDoc = await PDFDocument.load(await templateResp.arrayBuffer(), { ignoreEncryption: true });
  pdfDoc.registerFontkit(fontkit);

  /* 2. Fuentes */
  let fnt, fntB;
  try {
    const [cb, cbb] = await Promise.all([
      fetch('/calibri.ttf').then(r => r.arrayBuffer()),
      fetch('/calibrib.ttf').then(r => r.arrayBuffer()),
    ]);
    fnt  = await pdfDoc.embedFont(new Uint8Array(cb));
    fntB = await pdfDoc.embedFont(new Uint8Array(cbb));
  } catch {
    fnt  = await pdfDoc.embedFont(StandardFonts.Helvetica);
    fntB = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  }

  const [p1] = pdfDoc.getPages();

  const dt = (text, x, muY, size, bold = false) => {
    const v = winAnsi(text);
    if (!v) return;
    p1.drawText(v, { x, y: tY(muY, size), size, font: bold ? fntB : fnt, color: BLACK });
  };

  /* 3. Checkmark (dos líneas) */
  const drawCheck = (xLeft, muYCenter, innerH = 10) => {
    const muYTop = muYCenter - innerH / 2;
    const bottom = rY(muYTop, innerH);
    p1.drawLine({ start:{ x: xLeft+2,   y: bottom + innerH*0.42 },
                  end:  { x: xLeft+3.8, y: bottom + innerH*0.20 }, thickness: 1.2, color: BLACK });
    p1.drawLine({ start:{ x: xLeft+3.8, y: bottom + innerH*0.20 },
                  end:  { x: xLeft+7.5, y: bottom + innerH*0.75 }, thickness: 1.2, color: BLACK });
  };

  /* 4. Checklist — centro de columnas: SI=430, NO=489 */
  const X_SI = 430, X_NO = 489;
  ITEMS.forEach((item, i) => {
    const val = datos.checklist[item.key];
    if (val === null || val === undefined) return;
    const centerY = (ROW_TOP[i] + ROW_BOT[i]) / 2;
    drawCheck(val ? X_SI - 4 : X_NO - 4, centerY);
  });

  /* 5. Campos de texto (página 1) */
  dt(datos.tecnico, 228, 531.4, 8.5);

  // Finca — abajo del label (el label ocupa casi todo el ancho)
  dt(datos.finca, 121, 573.0, 8.5);

  // Fecha — formateada DD/MM/YYYY
  const fechaFmt = datos.fecha
    ? datos.fecha.split('-').reverse().join('/')
    : '';
  dt(fechaFmt, 152, 593.5, 8.5);

  // Observaciones — hasta 4 líneas de ~70 chars
  const obs = winAnsi(datos.observaciones || '');
  const chunk = 70;
  [0,1,2,3].forEach(li => {
    const slice = obs.slice(li * chunk, (li+1) * chunk);
    if (slice) dt(slice, 121, 666 + li * 13, 8.0);
  });

  /* 6. Área nueva: "Persona que atendió la visita" (y=722-757) */
  p1.drawRectangle({
    x: 109.9, y: rY(722, 35),
    width: 409.2, height: 35,
    borderColor: BLACK, borderWidth: 0.5,
  });
  p1.drawText(winAnsi('Persona que atendio la visita:'), {
    x: 113, y: tY(726, 7.5), size: 7.5, font: fnt, color: GRAY,
  });
  dt(datos.nombre_atiende || '', 113, 737, 9.5, true);

  /* 7. Área de firma (y=759-833) */
  p1.drawRectangle({
    x: 109.9, y: rY(759, 74),
    width: 409.2, height: 74,
    borderColor: BLACK, borderWidth: 0.5,
  });
  p1.drawText(winAnsi('Firma:'), {
    x: 113, y: tY(763, 7.5), size: 7.5, font: fnt, color: GRAY,
  });

  if (datos.firma?.includes('base64,')) {
    try {
      const [, b64] = datos.firma.split('base64,');
      const imgBytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
      const img = await pdfDoc.embedPng(imgBytes);
      const maxW = 390, maxH = 58;
      const scale = Math.min(maxW / img.width, maxH / img.height);
      const sw = img.width * scale, sh = img.height * scale;
      p1.drawImage(img, {
        x: 109.9 + (409.2 - sw) / 2,
        y: rY(771, sh),
        width: sw, height: sh,
      });
    } catch (e) { console.warn('firma embed error:', e?.message); }
  }

  /* ──────────────────────────────────────────────
     PÁGINA 2: 3 fotos apiladas verticalmente
  ────────────────────────────────────────────── */
  const PW = 595.28, PH = 841.89;
  const fp  = pdfDoc.addPage([PW, PH]);

  // Título de página
  fp.drawText(winAnsi('FOTOGRAFIAS'), {
    x: PW / 2 - 45, y: PH - 35,
    size: 13, font: fntB, color: BLACK,
  });

  // 3 slots verticales
  const MARGIN_X = 40;
  const IMG_W    = PW - MARGIN_X * 2;  // 515.28
  const LABEL_H  = 16;
  const GAP      = 8;
  const SLOT_H   = 230;                // altura de la imagen por slot

  // De abajo hacia arriba:
  // Foto 3: y_bottom=40, top=270   label=273
  // Foto 2: y_bottom=281, top=511  label=514
  // Foto 1: y_bottom=522, top=752  label=755
  const SLOTS = [
    { label: 'Foto 1', yBottom: 522 },
    { label: 'Foto 2', yBottom: 281 },
    { label: 'Foto 3', yBottom:  40 },
  ];

  for (let i = 0; i < 3; i++) {
    const slot = SLOTS[i];
    const file = datos.fotos[i];

    // Label
    fp.drawText(winAnsi(slot.label), {
      x: MARGIN_X,
      y: slot.yBottom + SLOT_H + 5,
      size: 9, font: fntB, color: GRAY,
    });

    // Borde del recuadro
    fp.drawRectangle({
      x: MARGIN_X, y: slot.yBottom,
      width: IMG_W, height: SLOT_H,
      borderColor: rgb(0.8, 0.8, 0.8), borderWidth: 0.5,
    });

    if (!file) continue;
    try {
      const b64url   = await fileToBase64(file);
      const [, b64]  = b64url.split(',');
      const imgBytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
      const isJpeg   = file.type.includes('jpeg') || file.type.includes('jpg');
      const img      = isJpeg ? await pdfDoc.embedJpg(imgBytes) : await pdfDoc.embedPng(imgBytes);

      // Escalar manteniendo proporción y centrar
      const scale = Math.min(IMG_W / img.width, SLOT_H / img.height);
      const sw = img.width * scale;
      const sh = img.height * scale;

      fp.drawImage(img, {
        x: MARGIN_X + (IMG_W - sw) / 2,
        y: slot.yBottom + (SLOT_H - sh) / 2,
        width: sw, height: sh,
      });
    } catch (e) { console.warn(`foto ${i+1} error:`, e?.message); }
  }

  /* ─── Guardar y descargar ─────────────────────────────────── */
  const pdfBytes = await pdfDoc.save();
  const blob     = new Blob([pdfBytes], { type: 'application/pdf' });
  const url      = URL.createObjectURL(blob);
  const a        = document.createElement('a');
  a.href         = url;
  a.download     = `SALA_${(datos.finca || 'informe').replace(/\s+/g,'_').toUpperCase()}_${datos.fecha || ''}.pdf`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

/* ─── Componente principal ────────────────────────────────────── */
export default function SalaPage() {
  const [checklist,      setChecklist]      = useState(
    Object.fromEntries(ITEMS.map(i => [i.key, null]))
  );
  const [tecnico,        setTecnico]        = useState('');
  const [finca,          setFinca]          = useState('');
  const [fecha,          setFecha]          = useState('');
  const [observaciones,  setObservaciones]  = useState('');
  const [nombreAtiende,  setNombreAtiende]  = useState('');
  const [firma,          setFirma]          = useState(null);
  const [fotos,          setFotos]          = useState([null, null, null]);
  const [previews,       setPreviews]       = useState([null, null, null]);
  const [generando,      setGenerando]      = useState(false);
  const [error,          setError]          = useState('');

  const setItem = (key, val) => setChecklist(p => ({ ...p, [key]: val }));

  const handleFoto = (idx, file) => {
    if (!file) return;
    const nf = [...fotos];  nf[idx] = file;  setFotos(nf);
    const nr = [...previews];
    const reader = new FileReader();
    reader.onload = e => { nr[idx] = e.target.result; setPreviews([...nr]); };
    reader.readAsDataURL(file);
  };

  const handleGenerar = async () => {
    setError('');
    setGenerando(true);
    try {
      await generarPDF({ checklist, tecnico, finca, fecha, observaciones, nombre_atiende: nombreAtiende, firma, fotos });
    } catch (e) {
      setError(e.message || 'Error al generar el PDF.');
    } finally {
      setGenerando(false);
    }
  };

  return (
    <div className="p-6 max-w-3xl mx-auto space-y-5 pb-10">

      {/* Header */}
      <div>
        <h1 className="text-xl font-black text-slate-800">Informe de Sala</h1>
        <p className="text-sm text-slate-400 mt-0.5">Check list mantenimiento preventivo biométricos</p>
      </div>

      {/* Datos generales */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
        <SectionHeader>Datos Generales</SectionHeader>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1.5">Técnico Responsable</label>
            <input value={tecnico} onChange={e => setTecnico(e.target.value)}
              className={INPUT} placeholder="Nombre del técnico" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1.5">Finca o Ubicación</label>
            <input value={finca} onChange={e => setFinca(e.target.value)}
              className={INPUT} placeholder="Nombre de la finca / sucursal" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1.5">Fecha</label>
            <input type="date" value={fecha} onChange={e => setFecha(e.target.value)}
              className={INPUT} />
          </div>
        </div>
      </div>

      {/* Checklist */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
        <SectionHeader>Items a Revisar</SectionHeader>
        <div className="mt-4">
          <div className="grid grid-cols-[1fr_64px_64px] text-[10px] font-bold text-slate-400 uppercase tracking-widest pb-2 border-b border-slate-100 px-2">
            <span>Ítem</span>
            <span className="text-center">SI</span>
            <span className="text-center">NO</span>
          </div>
          <div className="divide-y divide-slate-50">
            {ITEMS.map((item, i) => (
              <div key={item.key}
                className="grid grid-cols-[1fr_64px_64px] items-center py-2 px-2 hover:bg-slate-50 rounded-lg transition-colors">
                <span className="text-sm text-slate-700 flex items-center gap-2">
                  <span className="text-[11px] text-slate-400 w-5 shrink-0 font-medium">{i+1}</span>
                  {item.label}
                </span>
                {/* SI */}
                <div className="flex justify-center">
                  <button type="button" onClick={() => setItem(item.key, true)}
                    className={`w-7 h-7 rounded-lg border-2 flex items-center justify-center transition-all ${
                      checklist[item.key] === true
                        ? 'bg-[#1A6B35] border-[#1A6B35] text-white'
                        : 'border-slate-300 hover:border-[#1A6B35]/60'
                    }`}>
                    {checklist[item.key] === true && <CheckIco />}
                  </button>
                </div>
                {/* NO */}
                <div className="flex justify-center">
                  <button type="button" onClick={() => setItem(item.key, false)}
                    className={`w-7 h-7 rounded-lg border-2 flex items-center justify-center transition-all ${
                      checklist[item.key] === false
                        ? 'bg-red-500 border-red-500 text-white'
                        : 'border-slate-300 hover:border-red-400'
                    }`}>
                    {checklist[item.key] === false && <XIco />}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Observaciones */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
        <SectionHeader>Observaciones</SectionHeader>
        <textarea value={observaciones} onChange={e => setObservaciones(e.target.value)}
          rows={3} placeholder="Notas adicionales..."
          className={`${INPUT} mt-4 resize-none`} />
      </div>

      {/* Persona que atendió + firma */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
        <SectionHeader>Persona que Atendió la Visita</SectionHeader>
        <div className="mt-4 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1.5">Nombre</label>
            <input value={nombreAtiende} onChange={e => setNombreAtiende(e.target.value)}
              className={INPUT} placeholder="Nombre completo" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1.5">Firma</label>
            <FirmaCanvas onChange={setFirma} />
          </div>
        </div>
      </div>

      {/* 3 Fotos */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
        <SectionHeader>Fotografías</SectionHeader>
        <p className="text-xs text-slate-400 mt-1 mb-4">Las 3 fotos se organizarán verticalmente en una hoja adicional dentro del PDF</p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[0, 1, 2].map(i => (
            <div key={i}>
              <label className="block text-xs font-semibold text-slate-500 mb-1.5">Foto {i + 1}</label>
              <label className="block cursor-pointer">
                <input type="file" accept="image/*" capture="environment" className="hidden"
                  onChange={e => handleFoto(i, e.target.files?.[0])} />
                {previews[i] ? (
                  <div className="relative rounded-xl overflow-hidden border border-slate-200 aspect-video group">
                    <img src={previews[i]} alt={`Foto ${i+1}`} className="w-full h-full object-cover" />
                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/25 transition-colors flex items-center justify-center">
                      <span className="text-white text-xs font-medium bg-black/50 px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity">
                        Cambiar
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="border-2 border-dashed border-slate-300 rounded-xl aspect-video flex flex-col items-center justify-center gap-2 hover:border-[#1A6B35] hover:bg-green-50 transition-colors">
                    <svg className="w-8 h-8 text-slate-300" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 001.5-1.5V6a1.5 1.5 0 00-1.5-1.5H3.75A1.5 1.5 0 002.25 6v12a1.5 1.5 0 001.5 1.5zm10.5-11.25h.008v.008h-.008V8.25zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z" />
                    </svg>
                    <span className="text-xs text-slate-400">Seleccionar foto</span>
                  </div>
                )}
              </label>
            </div>
          ))}
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-red-700 text-sm">
          {error}
        </div>
      )}

      {/* Botón */}
      <div className="flex justify-end">
        <button onClick={handleGenerar} disabled={generando}
          className="bg-[#1A6B35] hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold rounded-xl px-7 py-3 text-sm flex items-center gap-2 transition-colors shadow-sm">
          {generando ? (
            <>
              <svg className="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
              </svg>
              Generando PDF...
            </>
          ) : (
            <>
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3"/>
              </svg>
              Generar PDF
            </>
          )}
        </button>
      </div>
    </div>
  );
}

/* ─── Pequeños componentes de apoyo ──────────────────────────── */
const INPUT = 'w-full px-3 py-2.5 border border-slate-300 rounded-xl text-sm text-slate-800 bg-slate-50 focus:bg-white focus:border-green-500 focus:outline-none placeholder-slate-400';

function SectionHeader({ children }) {
  return (
    <div className="flex items-center gap-2">
      <span className="w-1 h-4 bg-[#1A6B35] rounded-full shrink-0" />
      <h2 className="text-sm font-bold text-slate-700">{children}</h2>
    </div>
  );
}
function CheckIco() {
  return (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5"/>
    </svg>
  );
}
function XIco() {
  return (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12"/>
    </svg>
  );
}
