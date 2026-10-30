'use client';
import { useState, useEffect } from 'react';
import { supabase } from '../../../lib/supabase';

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
  { key: 'revision_ups',            label: 'Revision UPS (conexiones correctamente)' },
  { key: 'cables_vga',              label: 'Cables VGA Funcionando Correctamente' },
  { key: 'cables_poder',            label: 'Cables de poder en buen estado' },
  { key: 'depuracion_temp',         label: 'Depuracion de Archivos TEMP' },
  { key: 'antivirus',               label: 'Antivirus Actualizado' },
  { key: 'biometrico_operativo',    label: 'Operatividad del Biometrico' },
];

const ROW_TOP = [255.5,269.1,284.5,299.8,315.2,330.5,345.9,361.3,376.6,392.0,407.3,422.7,438.1,453.4,468.8];
const ROW_BOT = [269.1,284.5,299.8,315.2,330.5,345.9,361.3,376.6,392.0,407.3,422.7,438.1,453.4,468.8,500.5];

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

  const templateResp = await fetch('/template_biometrico.pdf');
  if (!templateResp.ok) throw new Error('No se pudo cargar el template');
  const pdfDoc = await PDFDocument.load(await templateResp.arrayBuffer(), { ignoreEncryption: true });
  pdfDoc.registerFontkit(fontkit);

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

  const drawCheck = (xLeft, muYCenter, innerH = 10) => {
    const muYTop = muYCenter - innerH / 2;
    const bottom = rY(muYTop, innerH);
    p1.drawLine({ start:{ x: xLeft+2,   y: bottom + innerH*0.42 },
                  end:  { x: xLeft+3.8, y: bottom + innerH*0.20 }, thickness: 1.2, color: BLACK });
    p1.drawLine({ start:{ x: xLeft+3.8, y: bottom + innerH*0.20 },
                  end:  { x: xLeft+7.5, y: bottom + innerH*0.75 }, thickness: 1.2, color: BLACK });
  };

  const X_SI = 430, X_NO = 489;
  ITEMS.forEach((item, i) => {
    const val = datos.checklist[item.key];
    if (val === null || val === undefined) return;
    const centerY = (ROW_TOP[i] + ROW_BOT[i]) / 2;
    drawCheck(val ? X_SI - 4 : X_NO - 4, centerY);
  });

  dt(datos.tecnico, 228, 531.4, 8.5);
  dt(datos.finca,   121, 573.0, 8.5);

  const fechaFmt = datos.fecha ? datos.fecha.split('-').reverse().join('/') : '';
  dt(fechaFmt, 152, 593.5, 8.5);

  const obs = winAnsi(datos.observaciones || '');
  [0,1,2,3].forEach(li => {
    const slice = obs.slice(li * 70, (li+1) * 70);
    if (slice) dt(slice, 121, 666 + li * 13, 8.0);
  });

  p1.drawRectangle({ x: 109.9, y: rY(722, 74), width: 409.2, height: 74, borderColor: BLACK, borderWidth: 0.5 });
  p1.drawText(winAnsi('Persona que atendio la visita:'), { x: 113, y: tY(726, 7.5), size: 7.5, font: fnt, color: GRAY });
  dt((datos.nombre_atiende || '').toUpperCase(), 113, 747, 11, true);

  const PW = 595.28, PH = 841.89;
  const fp = pdfDoc.addPage([PW, PH]);
  fp.drawText(winAnsi('FOTOGRAFIAS'), { x: PW / 2 - 45, y: PH - 35, size: 13, font: fntB, color: BLACK });

  const MARGIN_X = 40, IMG_W = PW - MARGIN_X * 2, SLOT_H = 230;
  const SLOTS = [{ label: 'Foto 1', yBottom: 522 }, { label: 'Foto 2', yBottom: 281 }, { label: 'Foto 3', yBottom: 40 }];

  for (let i = 0; i < 3; i++) {
    const slot = SLOTS[i];
    fp.drawText(winAnsi(slot.label), { x: MARGIN_X, y: slot.yBottom + SLOT_H + 5, size: 9, font: fntB, color: GRAY });
    fp.drawRectangle({ x: MARGIN_X, y: slot.yBottom, width: IMG_W, height: SLOT_H, borderColor: rgb(0.8, 0.8, 0.8), borderWidth: 0.5 });
    if (!datos.fotos[i]) continue;
    try {
      const b64url = await fileToBase64(datos.fotos[i]);
      const [, b64] = b64url.split(',');
      const imgBytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
      const isJpeg = datos.fotos[i].type.includes('jpeg') || datos.fotos[i].type.includes('jpg');
      const img = isJpeg ? await pdfDoc.embedJpg(imgBytes) : await pdfDoc.embedPng(imgBytes);
      const scale = Math.min(IMG_W / img.width, SLOT_H / img.height);
      fp.drawImage(img, { x: MARGIN_X + (IMG_W - img.width*scale)/2, y: slot.yBottom + (SLOT_H - img.height*scale)/2, width: img.width*scale, height: img.height*scale });
    } catch (e) { console.warn(`foto ${i+1} error:`, e?.message); }
  }

  const pdfBytes = await pdfDoc.save();
  const blob = new Blob([pdfBytes], { type: 'application/pdf' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href     = url;
  a.download = `BIOMET_${(datos.finca || 'informe').replace(/\s+/g,'_').toUpperCase()}_${datos.fecha || ''}.pdf`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

/* ─── Componente principal ────────────────────────────────────── */
export default function LimpiezaPage() {
  const [tab,           setTab]           = useState('nuevo');
  const [checklist,     setChecklist]     = useState(Object.fromEntries(ITEMS.map(i => [i.key, null])));
  const [tecnico,       setTecnico]       = useState('');
  const [finca,         setFinca]         = useState('');
  const [fecha,         setFecha]         = useState('');
  const [observaciones, setObservaciones] = useState('');
  const [nombreAtiende, setNombreAtiende] = useState('');
  const [fotos,         setFotos]         = useState([null, null, null]);
  const [previews,      setPreviews]      = useState([null, null, null]);
  const [generando,     setGenerando]     = useState(false);
  const [error,         setError]         = useState('');
  const [historial,     setHistorial]     = useState([]);
  const [cargandoHist,  setCargandoHist]  = useState(true);
  const [detalle,       setDetalle]       = useState(null);

  useEffect(() => { cargarHistorial(); }, []);

  async function cargarHistorial() {
    setCargandoHist(true);
    const { data } = await supabase.from('limpieza_biometricos')
      .select('*').order('created_at', { ascending: false }).limit(100);
    setHistorial(data || []);
    setCargandoHist(false);
  }

  const setItem = (key, val) => setChecklist(p => ({ ...p, [key]: val }));

  const handleFoto = (idx, file) => {
    if (!file) return;
    const nf = [...fotos]; nf[idx] = file; setFotos(nf);
    const nr = [...previews];
    const reader = new FileReader();
    reader.onload = e => { nr[idx] = e.target.result; setPreviews([...nr]); };
    reader.readAsDataURL(file);
  };

  const handleGenerar = async () => {
    setError('');
    setGenerando(true);
    try {
      await generarPDF({ checklist, tecnico, finca, fecha, observaciones, nombre_atiende: nombreAtiende, fotos });
      await supabase.from('limpieza_biometricos').insert({
        tecnico, finca, fecha,
        nombre_atiende: nombreAtiende,
        observaciones,
        checklist,
      });
      cargarHistorial();
    } catch (e) {
      setError(e.message || 'Error al generar el PDF.');
    } finally {
      setGenerando(false);
    }
  };

  const siCount  = (cl) => ITEMS.filter(i => cl?.[i.key] === true).length;
  const noCount  = (cl) => ITEMS.filter(i => cl?.[i.key] === false).length;
  const fmtFecha = (f)  => f ? f.split('-').reverse().join('/') : '—';
  const fmtTs    = (ts) => ts ? new Date(ts).toLocaleDateString('es-GT', { day:'2-digit', month:'short', year:'numeric', hour:'2-digit', minute:'2-digit' }) : '—';

  return (
    <div className="p-6 max-w-3xl mx-auto space-y-5 pb-10">
      <div>
        <h1 className="text-xl font-black text-[#0a0a0a]">Limpieza de Biométricos</h1>
        <p className="text-sm text-[#737373] mt-0.5">Check list mantenimiento preventivo biométricos</p>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-[#e5e5e5] p-1 rounded-[18px] w-fit">
        {[['nuevo','Nuevo Informe'],['historial','Historial']].map(([k,l])=>(
          <button key={k} onClick={()=>{ setTab(k); setDetalle(null); }}
            className={`px-5 py-2 rounded-[18px] text-sm font-semibold transition-all ${tab===k?'bg-white text-[#0a0a0a] shadow-sm':'text-[#737373] hover:text-[#0a0a0a]'}`}>
            {l}
          </button>
        ))}
      </div>

      {/* ── TAB: Nuevo Informe ── */}
      {tab === 'nuevo' && (<>
        <div className="bg-white rounded-[24px] border border-[#e5e5e5] shadow-sm p-5">
          <SectionHeader>Datos Generales</SectionHeader>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
            <div>
              <label className="block text-xs font-semibold text-[#737373] mb-1.5">Técnico Responsable</label>
              <input value={tecnico} onChange={e => setTecnico(e.target.value.toUpperCase())} className={`${INPUT} uppercase`} placeholder="NOMBRE DEL TÉCNICO" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#737373] mb-1.5">Finca o Ubicación</label>
              <input value={finca} onChange={e => setFinca(e.target.value.toUpperCase())} className={`${INPUT} uppercase`} placeholder="NOMBRE DE LA FINCA / SUCURSAL" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#737373] mb-1.5">Fecha</label>
              <input type="date" value={fecha} onChange={e => setFecha(e.target.value)} className={INPUT} />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-[24px] border border-[#e5e5e5] shadow-sm p-5">
          <SectionHeader>Items a Revisar</SectionHeader>
          <div className="mt-4">
            <div className="grid grid-cols-[1fr_64px_64px] text-[10px] font-bold text-[#737373] uppercase tracking-widest pb-2 border-b border-[#e5e5e5] px-2">
              <span>Ítem</span>
              <span className="text-center">SI</span>
              <span className="text-center">NO</span>
            </div>
            <div className="divide-y divide-[#f5f5f5]">
              {ITEMS.map((item, i) => (
                <div key={item.key} className="grid grid-cols-[1fr_64px_64px] items-center py-2 px-2 hover:bg-[#f5f5f5] rounded-[18px] transition-colors">
                  <span className="text-sm text-[#0a0a0a] flex items-center gap-2">
                    <span className="text-[11px] text-[#737373] w-5 shrink-0 font-medium">{i+1}</span>
                    {item.label}
                  </span>
                  <div className="flex justify-center">
                    <button type="button" onClick={() => setItem(item.key, true)}
                      className={`w-7 h-7 rounded-[18px] border-2 flex items-center justify-center transition-all ${checklist[item.key] === true ? 'bg-[#0a0a0a] border-[#0a0a0a] text-[#0a0a0a]' : 'border-[#e5e5e5] hover:border-[#0a0a0a]/60'}`}>
                      {checklist[item.key] === true && <CheckIco />}
                    </button>
                  </div>
                  <div className="flex justify-center">
                    <button type="button" onClick={() => setItem(item.key, false)}
                      className={`w-7 h-7 rounded-[18px] border-2 flex items-center justify-center transition-all ${checklist[item.key] === false ? 'bg-[#e7000b] border-[#e7000b] text-white' : 'border-[#e5e5e5] hover:border-[#e7000b]'}`}>
                      {checklist[item.key] === false && <XIco />}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="bg-white rounded-[24px] border border-[#e5e5e5] shadow-sm p-5">
          <SectionHeader>Observaciones</SectionHeader>
          <textarea value={observaciones} onChange={e => setObservaciones(e.target.value.toUpperCase())}
            rows={3} placeholder="NOTAS ADICIONALES..." className={`${INPUT} mt-4 resize-none uppercase`} />
        </div>

        <div className="bg-white rounded-[24px] border border-[#e5e5e5] shadow-sm p-5">
          <SectionHeader>Persona que Atendió la Visita</SectionHeader>
          <div className="mt-4">
            <label className="block text-xs font-semibold text-[#737373] mb-1.5">Nombre</label>
            <input value={nombreAtiende} onChange={e => setNombreAtiende(e.target.value.toUpperCase())} className={`${INPUT} uppercase`} placeholder="NOMBRE COMPLETO" />
          </div>
        </div>

        <div className="bg-white rounded-[24px] border border-[#e5e5e5] shadow-sm p-5">
          <SectionHeader>Fotografías</SectionHeader>
          <p className="text-xs text-[#737373] mt-1 mb-4">Las 3 fotos se organizarán verticalmente en una hoja adicional dentro del PDF</p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {[0,1,2].map(i => (
              <div key={i}>
                <label className="block text-xs font-semibold text-[#737373] mb-1.5">Foto {i+1}</label>
                <label className="block cursor-pointer">
                  <input type="file" accept="image/*" capture="environment" className="hidden"
                    onChange={e => handleFoto(i, e.target.files?.[0])} />
                  {previews[i] ? (
                    <div className="relative rounded-[24px] overflow-hidden border border-[#e5e5e5] aspect-video group">
                      <img src={previews[i]} alt={`Foto ${i+1}`} className="w-full h-full object-cover" />
                      <div className="absolute inset-0 bg-black/0 group-hover:bg-black/25 transition-colors flex items-center justify-center">
                        <span className="text-white text-xs font-medium bg-black/50 px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity">Cambiar</span>
                      </div>
                    </div>
                  ) : (
                    <div className="border-2 border-dashed border-[#e5e5e5] rounded-[18px] aspect-video flex flex-col items-center justify-center gap-2 hover:border-[#0a0a0a] hover:bg-[#f5f5f5] transition-colors">
                      <svg className="w-8 h-8 text-[#e5e5e5]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 001.5-1.5V6a1.5 1.5 0 00-1.5-1.5H3.75A1.5 1.5 0 002.25 6v12a1.5 1.5 0 001.5 1.5zm10.5-11.25h.008v.008h-.008V8.25zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z" />
                      </svg>
                      <span className="text-xs text-[#737373]">Seleccionar foto</span>
                    </div>
                  )}
                </label>
              </div>
            ))}
          </div>
        </div>

        {error && (
          <div className="bg-[#fee2e2] border border-[#e7000b] rounded-[18px] px-4 py-3 text-[#e7000b] text-sm">{error}</div>
        )}

        <div className="flex justify-end">
          <button onClick={handleGenerar} disabled={generando}
            className="bg-[#0a0a0a] hover:bg-[#0a0a0a] disabled:opacity-50 disabled:cursor-not-allowed text-[#0a0a0a] font-semibold rounded-[18px] px-7 py-3 text-sm flex items-center gap-2 transition-colors shadow-sm">
            {generando ? (
              <><svg className="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/></svg>Generando PDF...</>
            ) : (
              <><svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3"/></svg>Generar PDF</>
            )}
          </button>
        </div>
      </>)}

      {/* ── TAB: Historial ── */}
      {tab === 'historial' && (
        <div className="space-y-4">
          {cargandoHist ? (
            <div className="flex items-center justify-center py-16 text-[#737373] text-sm gap-2">
              <svg className="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/></svg>
              Cargando historial...
            </div>
          ) : historial.length === 0 ? (
            <div className="text-center py-16 text-[#737373]">
              <p className="text-4xl mb-3">📋</p>
              <p className="text-sm font-medium">No hay informes registrados aún</p>
              <p className="text-xs mt-1">Los informes generados aparecerán aquí</p>
            </div>
          ) : (
            <>
              {detalle && (
                <div className="bg-white rounded-[24px] border border-[#e5e5e5] shadow-sm p-5 space-y-4">
                  <div className="flex items-start justify-between">
                    <div>
                      <h2 className="font-bold text-[#0a0a0a]">{detalle.finca || '—'}</h2>
                      <p className="text-xs text-[#737373] mt-0.5">{fmtTs(detalle.created_at)}</p>
                    </div>
                    <button onClick={()=>setDetalle(null)} className="text-[#737373] hover:text-[#171717] text-xl leading-none">×</button>
                  </div>
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <InfoFila label="Técnico"        valor={detalle.tecnico} />
                    <InfoFila label="Fecha"          valor={fmtFecha(detalle.fecha)} />
                    <InfoFila label="Atendió"        valor={detalle.nombre_atiende} />
                    <InfoFila label="Observaciones"  valor={detalle.observaciones || '—'} />
                  </div>
                  {detalle.checklist && (
                    <div>
                      <p className="text-xs font-semibold text-[#737373] mb-2">CHECKLIST</p>
                      <div className="divide-y divide-[#f5f5f5] border border-[#e5e5e5] rounded-[24px] overflow-hidden">
                        {ITEMS.map((item,i)=>{
                          const v = detalle.checklist[item.key];
                          return (
                            <div key={item.key} className="flex items-center justify-between px-3 py-2 text-sm">
                              <span className="text-[#171717] flex items-center gap-2">
                                <span className="text-[11px] text-[#737373] w-4">{i+1}</span>
                                {item.label}
                              </span>
                              {v === true  && <span className="text-xs font-bold text-[#0a0a0a] bg-[#f5f5f5] px-2 py-0.5 rounded-md">SI</span>}
                              {v === false && <span className="text-xs font-bold text-[#e7000b] bg-[#fee2e2] px-2 py-0.5 rounded-md">NO</span>}
                              {v == null   && <span className="text-xs text-[#e5e5e5]">—</span>}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="space-y-2">
                {historial.map(inf => (
                  <button key={inf.id} onClick={()=>setDetalle(detalle?.id===inf.id ? null : inf)}
                    className={`w-full text-left bg-white rounded-[24px] border shadow-sm p-4 hover:border-[#0a0a0a]/40 transition-all ${detalle?.id===inf.id?'border-[#0a0a0a]':'border-[#e5e5e5]'}`}>
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-semibold text-[#0a0a0a] text-sm truncate">{inf.finca || 'Sin finca'}</p>
                        <p className="text-xs text-[#737373] mt-0.5">{fmtTs(inf.created_at)} · {inf.tecnico || '—'}</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {inf.checklist && <>
                          <span className="text-xs font-semibold text-[#0a0a0a] bg-[#f5f5f5] px-2 py-1 rounded-[18px]">✓ {siCount(inf.checklist)}</span>
                          <span className="text-xs font-semibold text-[#e7000b] bg-[#fee2e2] px-2 py-1 rounded-[18px]">✗ {noCount(inf.checklist)}</span>
                        </>}
                        <svg className={`w-4 h-4 text-[#737373] transition-transform ${detalle?.id===inf.id?'rotate-180':''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7"/></svg>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

const INPUT = 'w-full px-3 py-2.5 border border-[#e5e5e5] rounded-[18px] text-sm text-[#0a0a0a] bg-[#f5f5f5] focus:bg-white focus:border-[#0a0a0a] focus:outline-none placeholder-[#737373]';

function SectionHeader({ children }) {
  return (
    <div className="flex items-center gap-2">
      <span className="w-1 h-4 bg-[#0a0a0a] rounded-full shrink-0" />
      <h2 className="text-sm font-bold text-[#0a0a0a]">{children}</h2>
    </div>
  );
}
function InfoFila({ label, valor }) {
  return (
    <div>
      <p className="text-[11px] font-semibold text-[#737373] uppercase tracking-wide">{label}</p>
      <p className="text-[#0a0a0a] font-medium mt-0.5">{valor || '—'}</p>
    </div>
  );
}
function CheckIco() {
  return <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5"/></svg>;
}
function XIco() {
  return <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12"/></svg>;
}
