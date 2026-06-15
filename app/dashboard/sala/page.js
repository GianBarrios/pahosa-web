'use client';
import { useState, useRef } from 'react';

/* ─── Items del checklist ─────────────────────────────────────── */
const ITEMS = [
  { key: 'apagador_luces',    label: 'Apagador de Luces' },
  { key: 'luces_sala',        label: 'Luces de la Sala de Reuniones' },
  { key: 'ac_funciona',       label: 'Aire Acondicionado Funciona' },
  { key: 'control_ac',        label: 'Control de Aire Acondicionado' },
  { key: 'ac_necesita_manto', label: 'Aire Acondicionado Necesita Manto' },
  { key: 'tv_funciona',       label: 'Television Funciona' },
  { key: 'control_tv',        label: 'Control de Television Funciona' },
  { key: 'cable_hdmi',        label: 'Cable HDMI Funciona' },
  { key: 'camara_video',      label: 'Camara de Videoconferencia Funciona' },
  { key: 'conexiones_luz',    label: 'Conexiones de Luz Funcionan' },
  { key: 'puertos_ethernet',  label: 'Puertos Ethernet Funcionan' },
  { key: 'cable_tipo_c',      label: 'Cable Tipo C para Proyectar Funciona' },
  { key: 'prueba_llamada',    label: 'Prueba de Llamada (Audio y Video)' },
  { key: 'bocinas_tv',        label: 'Bocinas de TV Funcionan' },
  { key: 'adjunto_fotos',     label: 'Adjunto Fotografias' },
];

// Límites Y superiores e inferiores de cada fila (coords PyMuPDF)
const ROW_TOP = [269.09,284.45,299.81,315.17,330.53,345.91,361.27,376.63,391.99,407.35,422.71,438.07,453.43,468.79,484.15];
const ROW_BOT = [284.45,299.81,315.17,330.53,345.91,361.27,376.63,391.99,407.35,422.71,438.07,453.43,468.79,484.15,499.51];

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
  const startDraw = (e) => { e.preventDefault(); paintingRef.current = true; lastPosRef.current = getPos(e, canvasRef.current); };
  const draw = (e) => {
    if (!paintingRef.current) return;
    e.preventDefault();
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const pos = getPos(e, canvas);
    ctx.beginPath(); ctx.moveTo(lastPosRef.current.x, lastPosRef.current.y);
    ctx.lineTo(pos.x, pos.y); ctx.strokeStyle = '#111827'; ctx.lineWidth = 1.8; ctx.lineCap = 'round'; ctx.stroke();
    lastPosRef.current = pos;
  };
  const stopDraw = () => { if (!paintingRef.current) return; paintingRef.current = false; onChange(canvasRef.current.toDataURL('image/png')); };
  const limpiar  = () => { canvasRef.current.getContext('2d').clearRect(0,0,canvasRef.current.width,canvasRef.current.height); onChange(null); };

  return (
    <div>
      <div className="border border-slate-300 rounded-xl overflow-hidden bg-white select-none" style={{ touchAction:'none' }}>
        <canvas ref={canvasRef} width={600} height={110} className="w-full block" style={{ cursor:'crosshair' }}
          onMouseDown={startDraw} onMouseMove={draw} onMouseUp={stopDraw} onMouseLeave={stopDraw}
          onTouchStart={startDraw} onTouchMove={draw} onTouchEnd={stopDraw} />
      </div>
      <button type="button" onClick={limpiar} className="mt-1.5 text-xs text-slate-400 hover:text-red-500 transition-colors">Limpiar firma</button>
    </div>
  );
}

function fileToBase64(file) {
  return new Promise((res, rej) => { const r = new FileReader(); r.onload = e => res(e.target.result); r.onerror = rej; r.readAsDataURL(file); });
}

/* ─── Generación del PDF ──────────────────────────────────────── */
async function generarPDF(datos) {
  const { PDFDocument, rgb, StandardFonts } = await import('pdf-lib');
  const fontkit = (await import('@pdf-lib/fontkit')).default;

  const H = 841.7;
  const BLACK = rgb(0,0,0), GRAY = rgb(0.35,0.35,0.35);
  const rY = (muY, h)    => H - muY - h;
  const tY = (muY, size) => H - muY - size * 0.8;
  const winAnsi = s => String(s ?? '').trim().replace(/[–—]/g,'-').replace(/['']/g,"'").replace(/[""]/g,'"').replace(/[^\x00-\xFF]/g,'');

  const resp = await fetch('/template_sala.pdf');
  if (!resp.ok) throw new Error('No se pudo cargar el template');
  const pdfDoc = await PDFDocument.load(await resp.arrayBuffer(), { ignoreEncryption: true });
  pdfDoc.registerFontkit(fontkit);

  let fnt, fntB;
  try {
    const [cb, cbb] = await Promise.all([fetch('/calibri.ttf').then(r=>r.arrayBuffer()), fetch('/calibrib.ttf').then(r=>r.arrayBuffer())]);
    fnt  = await pdfDoc.embedFont(new Uint8Array(cb));
    fntB = await pdfDoc.embedFont(new Uint8Array(cbb));
  } catch { fnt = await pdfDoc.embedFont(StandardFonts.Helvetica); fntB = await pdfDoc.embedFont(StandardFonts.HelveticaBold); }

  const [p1] = pdfDoc.getPages();
  const dt = (text, x, muY, size, bold=false) => { const v=winAnsi(text); if(!v) return; p1.drawText(v,{x,y:tY(muY,size),size,font:bold?fntB:fnt,color:BLACK}); };

  // Checkmarks
  const drawCheck = (xLeft, muYCenter, innerH=10) => {
    const bottom = rY(muYCenter - innerH/2, innerH);
    p1.drawLine({ start:{x:xLeft+2,   y:bottom+innerH*0.42}, end:{x:xLeft+3.8, y:bottom+innerH*0.20}, thickness:1.2, color:BLACK });
    p1.drawLine({ start:{x:xLeft+3.8, y:bottom+innerH*0.20}, end:{x:xLeft+7.5, y:bottom+innerH*0.75}, thickness:1.2, color:BLACK });
  };

  const X_SI = 430.5, X_NO = 488.9;
  ITEMS.forEach((item, i) => {
    const val = datos.checklist[item.key];
    if (val === null || val === undefined) return;
    const centerY = (ROW_TOP[i] + ROW_BOT[i]) / 2;
    drawCheck(val ? X_SI - 4 : X_NO - 4, centerY);
  });

  // Campos de texto
  dt(datos.tecnico, 228, 531.4, 8.5);
  dt(datos.finca,   273, 560.5, 8.5);
  dt(datos.fecha ? datos.fecha.split('-').reverse().join('/') : '', 151, 593.5, 8.5);

  const obs = winAnsi(datos.observaciones || '');
  [0,1,2,3].forEach(li => { const s = obs.slice(li*68,(li+1)*68); if(s) dt(s,113,668+li*13,8.0); });

  // Área nombre (y=720-757)
  p1.drawRectangle({ x:109.9, y:rY(720,37), width:409.2, height:37, borderColor:BLACK, borderWidth:0.5 });
  p1.drawText(winAnsi('Persona que atendio la visita:'), { x:113, y:tY(724,7.5), size:7.5, font:fnt, color:GRAY });
  dt(datos.nombre_atiende||'', 113, 735, 9.5, true);

  // Área firma (y=759-833)
  p1.drawRectangle({ x:109.9, y:rY(759,74), width:409.2, height:74, borderColor:BLACK, borderWidth:0.5 });
  p1.drawText(winAnsi('Firma:'), { x:113, y:tY(763,7.5), size:7.5, font:fnt, color:GRAY });
  if (datos.firma?.includes('base64,')) {
    try {
      const imgBytes = Uint8Array.from(atob(datos.firma.split('base64,')[1]), c=>c.charCodeAt(0));
      const img = await pdfDoc.embedPng(imgBytes);
      const scale = Math.min(390/img.width, 58/img.height);
      p1.drawImage(img, { x:109.9+(409.2-img.width*scale)/2, y:rY(771,img.height*scale), width:img.width*scale, height:img.height*scale });
    } catch(e) { console.warn('firma:', e?.message); }
  }

  // Página 2: fotos
  const PW=595.28, PH=841.89, fp=pdfDoc.addPage([PW,PH]);
  fp.drawText(winAnsi('FOTOGRAFIAS'), { x:PW/2-45, y:PH-35, size:13, font:fntB, color:BLACK });
  const MARGIN=40, IW=PW-MARGIN*2, SH=230;
  const SLOTS = [{label:'Foto 1',yB:522},{label:'Foto 2',yB:281},{label:'Foto 3',yB:40}];
  for (let i=0;i<3;i++) {
    const {label,yB}=SLOTS[i];
    fp.drawText(winAnsi(label),{x:MARGIN,y:yB+SH+5,size:9,font:fntB,color:GRAY});
    fp.drawRectangle({x:MARGIN,y:yB,width:IW,height:SH,borderColor:rgb(0.8,0.8,0.8),borderWidth:0.5});
    if (!datos.fotos[i]) continue;
    try {
      const b64url=await fileToBase64(datos.fotos[i]), [,b64]=b64url.split(',');
      const imgB=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
      const isJpeg=datos.fotos[i].type.includes('jpeg')||datos.fotos[i].type.includes('jpg');
      const img=isJpeg?await pdfDoc.embedJpg(imgB):await pdfDoc.embedPng(imgB);
      const sc=Math.min(IW/img.width,SH/img.height);
      fp.drawImage(img,{x:MARGIN+(IW-img.width*sc)/2,y:yB+(SH-img.height*sc)/2,width:img.width*sc,height:img.height*sc});
    } catch(e){console.warn(`foto ${i+1}:`,e?.message);}
  }

  const pdfBytes=await pdfDoc.save();
  const blob=new Blob([pdfBytes],{type:'application/pdf'});
  const url=URL.createObjectURL(blob), a=document.createElement('a');
  a.href=url; a.download=`SALA_${(datos.finca||'informe').replace(/\s+/g,'_').toUpperCase()}_${datos.fecha||''}.pdf`;
  a.click(); setTimeout(()=>URL.revokeObjectURL(url),5000);
}

/* ─── Componente principal ────────────────────────────────────── */
export default function SalaPage() {
  const [checklist,     setChecklist]     = useState(Object.fromEntries(ITEMS.map(i=>[i.key,null])));
  const [tecnico,       setTecnico]       = useState('');
  const [finca,         setFinca]         = useState('');
  const [fecha,         setFecha]         = useState('');
  const [observaciones, setObservaciones] = useState('');
  const [nombreAtiende, setNombreAtiende] = useState('');
  const [firma,         setFirma]         = useState(null);
  const [fotos,         setFotos]         = useState([null,null,null]);
  const [previews,      setPreviews]      = useState([null,null,null]);
  const [generando,     setGenerando]     = useState(false);
  const [error,         setError]         = useState('');

  const setItem = (key,val) => setChecklist(p=>({...p,[key]:val}));
  const handleFoto = (idx,file) => {
    if (!file) return;
    const nf=[...fotos]; nf[idx]=file; setFotos(nf);
    const nr=[...previews]; const r=new FileReader();
    r.onload=e=>{nr[idx]=e.target.result; setPreviews([...nr]);}; r.readAsDataURL(file);
  };
  const handleGenerar = async () => {
    setError(''); setGenerando(true);
    try { await generarPDF({checklist,tecnico,finca,fecha,observaciones,nombre_atiende:nombreAtiende,firma,fotos}); }
    catch(e) { setError(e.message||'Error al generar el PDF.'); }
    finally { setGenerando(false); }
  };

  return (
    <div className="p-6 max-w-3xl mx-auto space-y-5 pb-10">
      <div>
        <h1 className="text-xl font-black text-slate-800">Sala de Reuniones</h1>
        <p className="text-sm text-slate-400 mt-0.5">Check list de revisión de equipos de la sala</p>
      </div>

      {/* Datos generales */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
        <SectionHeader>Datos Generales</SectionHeader>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
          <div>
            <label className={LBL}>Técnico Responsable</label>
            <input value={tecnico} onChange={e=>setTecnico(e.target.value)} className={INPUT} placeholder="Nombre del técnico" />
          </div>
          <div>
            <label className={LBL}>Finca y Nombre de la Sala</label>
            <input value={finca} onChange={e=>setFinca(e.target.value)} className={INPUT} placeholder="Ej: Finca Central - Sala Juntas" />
          </div>
          <div>
            <label className={LBL}>Fecha</label>
            <input type="date" value={fecha} onChange={e=>setFecha(e.target.value)} className={INPUT} />
          </div>
        </div>
      </div>

      {/* Checklist */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
        <SectionHeader>Items a Revisar</SectionHeader>
        <div className="mt-4">
          <div className="grid grid-cols-[1fr_64px_64px] text-[10px] font-bold text-slate-400 uppercase tracking-widest pb-2 border-b border-slate-100 px-2">
            <span>Ítem</span><span className="text-center">SI</span><span className="text-center">NO</span>
          </div>
          <div className="divide-y divide-slate-50">
            {ITEMS.map((item,i) => (
              <div key={item.key} className="grid grid-cols-[1fr_64px_64px] items-center py-2 px-2 hover:bg-slate-50 rounded-lg transition-colors">
                <span className="text-sm text-slate-700 flex items-center gap-2">
                  <span className="text-[11px] text-slate-400 w-5 shrink-0 font-medium">{i+1}</span>
                  {item.label}
                </span>
                <div className="flex justify-center">
                  <button type="button" onClick={()=>setItem(item.key,true)}
                    className={`w-7 h-7 rounded-lg border-2 flex items-center justify-center transition-all ${checklist[item.key]===true?'bg-[#1A6B35] border-[#1A6B35] text-white':'border-slate-300 hover:border-[#1A6B35]/60'}`}>
                    {checklist[item.key]===true && <CheckIco />}
                  </button>
                </div>
                <div className="flex justify-center">
                  <button type="button" onClick={()=>setItem(item.key,false)}
                    className={`w-7 h-7 rounded-lg border-2 flex items-center justify-center transition-all ${checklist[item.key]===false?'bg-red-500 border-red-500 text-white':'border-slate-300 hover:border-red-400'}`}>
                    {checklist[item.key]===false && <XIco />}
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
        <textarea value={observaciones} onChange={e=>setObservaciones(e.target.value)}
          rows={3} placeholder="Notas adicionales..." className={`${INPUT} mt-4 resize-none`} />
      </div>

      {/* Persona + firma */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
        <SectionHeader>Persona que Atendió la Visita</SectionHeader>
        <div className="mt-4 space-y-4">
          <div>
            <label className={LBL}>Nombre</label>
            <input value={nombreAtiende} onChange={e=>setNombreAtiende(e.target.value)} className={INPUT} placeholder="Nombre completo" />
          </div>
          <div>
            <label className={LBL}>Firma</label>
            <FirmaCanvas onChange={setFirma} />
          </div>
        </div>
      </div>

      {/* 3 Fotos */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
        <SectionHeader>Fotografías</SectionHeader>
        <p className="text-xs text-slate-400 mt-1 mb-4">Las 3 fotos se organizarán verticalmente en una hoja adicional dentro del PDF</p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[0,1,2].map(i=>(
            <div key={i}>
              <label className={`${LBL} mb-1.5`}>Foto {i+1}</label>
              <label className="block cursor-pointer">
                <input type="file" accept="image/*" capture="environment" className="hidden" onChange={e=>handleFoto(i,e.target.files?.[0])} />
                {previews[i] ? (
                  <div className="relative rounded-xl overflow-hidden border border-slate-200 aspect-video group">
                    <img src={previews[i]} alt={`Foto ${i+1}`} className="w-full h-full object-cover" />
                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/25 transition-colors flex items-center justify-center">
                      <span className="text-white text-xs font-medium bg-black/50 px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity">Cambiar</span>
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

      {error && <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-red-700 text-sm">{error}</div>}

      <div className="flex justify-end">
        <button onClick={handleGenerar} disabled={generando}
          className="bg-[#1A6B35] hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold rounded-xl px-7 py-3 text-sm flex items-center gap-2 transition-colors shadow-sm">
          {generando
            ? <><svg className="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/></svg>Generando PDF...</>
            : <><svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3"/></svg>Generar PDF</>
          }
        </button>
      </div>
    </div>
  );
}

const INPUT = 'w-full px-3 py-2.5 border border-slate-300 rounded-xl text-sm text-slate-800 bg-slate-50 focus:bg-white focus:border-green-500 focus:outline-none placeholder-slate-400';
const LBL   = 'block text-xs font-semibold text-slate-500 mb-1.5';

function SectionHeader({children}) {
  return <div className="flex items-center gap-2"><span className="w-1 h-4 bg-[#1A6B35] rounded-full shrink-0"/><h2 className="text-sm font-bold text-slate-700">{children}</h2></div>;
}
function CheckIco() { return <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5"/></svg>; }
function XIco()      { return <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12"/></svg>; }
