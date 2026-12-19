'use client';
import { useEffect, useState, useRef } from 'react';
import { supabase } from '../../../lib/supabase';
import { abrirPDF } from '../../../lib/generarPdf';
import { aLineas, aTexto, cambiarLinea, MAX_POR_LINEA } from '../../../lib/textoEnLineas';
import { descargarExcel } from '../../../lib/generarExcel';
import { sanitizarObjeto } from '../../../lib/sanitizar';
import Ico from '../../components/Ico';

const ESTADOS = ['Todos', 'Pendiente de firmar', 'Firmadas', 'Enviado a Gerencia', 'Entregadas a AF', 'De baja'];
const MESES_ES     = ['Enero','Febrero','Marzo','Abril','Mayo','Junio',
                      'Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];

function fechaLocalISO(fechaStr) {
  const d = new Date(fechaStr);
  if (isNaN(d)) return '';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function fechaHoyISO() {
  return fechaLocalISO(new Date());
}


function descargarCSVMes(bajas, mesKey) {
  const [anio, mes] = mesKey.split('-').map(Number);
  const etiqueta = `${MESES_ES[mes - 1]}_${anio}`;

  const headers = [
    'Fecha registro', 'Código Activo', 'Nombre Responsable', 'Código Responsable',
    'Empresa', 'Área', 'Puesto', 'Tipo Equipo', 'Marca / Modelo',
    'Procesador', 'RAM', 'S.O.', 'Disco Usado', 'Disco Libre',
    'Descripción Falla', 'Causa Falla', 'Solución', 'Observaciones',
    'N° Compañía', 'Fecha Baja', 'Motivo Baja',
    'Procede Cobro', 'Colaborador a Cobrar', 'Código Colaborador',
    'Estado', 'Técnico',
  ];

  const filas = bajas.map(r => {
    const d = r.diagnostico || {}, b = r.bajas || {};
    const fecha = new Date(r.created_at).toLocaleDateString('es-MX', { day:'2-digit', month:'2-digit', year:'numeric' });
    return [
      fecha,
      d.codigoActivo, d.nombre, d.codigo,
      d.empresa, d.area, d.puesto, d.equipo, d.marcaModelo,
      d.procesador, d.memoriaRam, d.sistemaOperativo, d.discoUsado, d.discoLibre,
      d.descripcionFalla, d.causaFalla, d.solucion, d.observaciones,
      b.numCompania, b.fechaBaja, motivoBaja(b),
      b.procedeSI ? 'Sí' : b.procedeNO ? 'No' : '',
      b.colaboradorCobrar, b.codigoColaborador,
      r.estado, r.tecnico_nombre,
    ].map(v => `"${(v ?? '').toString().replace(/"/g, '""')}"`).join(',');
  });

  const csv = '﻿' + [headers.join(','), ...filas].join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href = url; a.download = `Bajas_${etiqueta}.csv`;
  document.body.appendChild(a); a.click();
  document.body.removeChild(a); URL.revokeObjectURL(url);
}

const ESTADO_CFG = {
  'Pendiente de firmar': { bg:'bg-amber-100',   text:'text-amber-900',   dot:'bg-amber-500',   border:'border-amber-300'   },
  'Firmado':             { bg:'bg-blue-100',    text:'text-blue-900',    dot:'bg-blue-500',    border:'border-blue-300'    },
  'Procesado':           { bg:'bg-emerald-100', text:'text-emerald-900', dot:'bg-emerald-600', border:'border-emerald-300' },
  'Rechazado':           { bg:'bg-red-100',     text:'text-red-900',     dot:'bg-red-500',     border:'border-red-300'     },
  'Firmadas':            { bg:'bg-blue-100',    text:'text-blue-900',    dot:'bg-blue-500',    border:'border-blue-300'    },
  'Enviado a Gerencia':  { bg:'bg-indigo-100',  text:'text-indigo-900',  dot:'bg-indigo-500',  border:'border-indigo-300'  },
  'Entregadas a AF':     { bg:'bg-purple-100',  text:'text-purple-900',  dot:'bg-purple-500',  border:'border-purple-300'  },
  'De baja':             { bg:'bg-slate-200',   text:'text-slate-800',   dot:'bg-slate-500',   border:'border-slate-400'   },
};

function BadgeEstado({ estado }) {
  const cfg = ESTADO_CFG[estado] || { bg:'bg-slate-200', text:'text-slate-800', dot:'bg-slate-500', border:'border-slate-400' };
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs rounded-full px-2.5 py-1 font-semibold border whitespace-nowrap ${cfg.bg} ${cfg.text} ${cfg.border}`}>
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${cfg.dot}`} />
      {estado || 'Pendiente de firmar'}
    </span>
  );
}

const DIAG_VACIO = {
  nombre:'', codigo:'', empresa:'', puesto:'', area:'',
  codigoActivo:'', procesador:'', equipo:'', memoriaRam:'',
  marcaModelo:'', tarjetaMadre:'', sistemaOperativo:'',
  discoUsado:'', discoLibre:'',
  descripcionFalla:'', causaFalla:'', solucion:'', observaciones:'',
};
const BAJAS_VACIO = {
  numCompania:'', fechaBaja:'',
  motivoFuncionalidad:false, motivoDeterioro:false, motivoVenta:false,
  motivoRobo:false, motivoCatastrofe:false, motivoMalUso:false,
  procedeSI:false, procedeNO:false, colaboradorCobrar:'', codigoColaborador:'',
  estado:'Pendiente de firmar',
  denunciaMP:false, reclamoSeguro:false, actaNotarial:false,
  facturaVenta:false, diagnosticoTecnico:false, fotografia:false,
};

/* ── Componentes de formulario ── */
function Campo({ label, value, onChange, multiline, type = 'text', placeholder = '' }) {
  const base = "w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 bg-white focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-100";
  return (
    <div className="mb-3">
      <label className="block text-xs font-medium text-slate-600 mb-1.5">{label}</label>
      {multiline
        ? <textarea rows={3} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} className={`${base} resize-none`} />
        : <input type={type} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} className={base} />
      }
    </div>
  );
}

/* Texto que el formato imprime en renglones: un campo por renglón, con su límite.
   Guarda el mismo texto de siempre, con un salto de línea entre renglones. */
function CampoLineas({ label, value, onChange }) {
  const refs   = useRef([]);
  const lineas = aLineas(value);

  function cambiar(i, texto) {
    const { lineas: nuevas, foco } = cambiarLinea(lineas, i, texto);
    onChange(aTexto(nuevas));
    if (foco !== i) refs.current[foco]?.focus();
  }

  return (
    <div className="mb-3">
      <p className="block text-xs font-medium text-slate-600 mb-1.5">{label}</p>
      <div className="border border-slate-300 rounded-xl overflow-hidden divide-y divide-slate-200 bg-white focus-within:border-indigo-600">
        {lineas.map((linea, i) => (
          <div key={i} className="flex items-center gap-2 px-3.5">
            <span className="font-mono text-xs text-slate-400">{i + 1}</span>
            <input type="text" value={linea} ref={el => { refs.current[i] = el; }}
              aria-label={`${label}, línea ${i + 1}`}
              onChange={e => cambiar(i, e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); refs.current[i + 1]?.focus(); } }}
              className="flex-1 min-w-0 py-2.5 text-sm text-slate-900 bg-transparent focus:outline-none" style={{ boxShadow: 'none' }} />
            <span className={`font-mono text-[11px] ${linea.length >= MAX_POR_LINEA ? 'text-amber-600' : 'text-slate-400'}`}>{linea.length}/{MAX_POR_LINEA}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function Check({ label, value, onChange }) {
  return (
    <label className="flex items-center gap-2.5 mb-2.5 cursor-pointer select-none group">
      <div className={`w-4.5 h-4.5 w-[18px] h-[18px] rounded border-2 flex items-center justify-center transition-colors ${
        value ? 'bg-indigo-600 border-indigo-600' : 'border-slate-300 bg-white group-hover:border-indigo-400'
      }`}>
        {value && <svg className="w-2.5 h-2.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
        </svg>}
        <input type="checkbox" checked={!!value} onChange={e => onChange(e.target.checked)} className="sr-only" />
      </div>
      <span className="text-sm text-slate-700">{label}</span>
    </label>
  );
}

function SeccionH({ titulo }) {
  return (
    <div className="sec-form sm:col-span-2">
      <span>{titulo}</span>
    </div>
  );
}

/* ── Canvas de firma digital ──────────────────────────────────────────────── */
function FirmaCanvas({ firma, onChange }) {
  const canvasRef = useRef(null);
  const drawing   = useRef(false);
  const trazos    = useRef([]);
  const trazoAct  = useRef(null);

  function dibujarGuia(ctx, W, H) {
    const guiaY = Math.round(H * 0.5);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(W * 0.06, guiaY);
    ctx.lineTo(W * 0.94, guiaY);
    ctx.strokeStyle = '#b0b0b0';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.font = '13px sans-serif';
    ctx.fillStyle = '#b0b0b0';
    ctx.fillText('Firme aquí ↓', W * 0.06, guiaY - 6);
    ctx.restore();
  }

  function redibujar() {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, c.width, c.height);
    dibujarGuia(ctx, c.width, c.height);
    ctx.strokeStyle = '#0B1020';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const t of trazos.current) {
      if (t.pts.length < 2) continue;
      ctx.beginPath();
      ctx.moveTo(t.pts[0].x, t.pts[0].y);
      for (let i = 1; i < t.pts.length; i++) ctx.lineTo(t.pts[i].x, t.pts[i].y);
      ctx.stroke();
    }
  }

  function getPos(e) {
    const r   = canvasRef.current.getBoundingClientRect();
    const src = e.touches ? e.touches[0] : e;
    return { x: src.clientX - r.left, y: src.clientY - r.top };
  }

  function start(e) {
    e.preventDefault();
    drawing.current = true;
    const p = getPos(e);
    trazoAct.current = { pts: [p] };
    const ctx = canvasRef.current.getContext('2d');
    ctx.strokeStyle = '#0B1020';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
  }
  function move(e) {
    e.preventDefault();
    if (!drawing.current || !trazoAct.current) return;
    const p = getPos(e);
    trazoAct.current.pts.push(p);
    const ctx = canvasRef.current.getContext('2d');
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
  }
  function end(e) {
    e.preventDefault();
    if (trazoAct.current) { trazos.current.push(trazoAct.current); trazoAct.current = null; }
    drawing.current = false;
    exportar();
  }

  function exportar() {
    const c = canvasRef.current;
    if (!c || trazos.current.length === 0) return;
    const off = document.createElement('canvas');
    off.width  = c.width;
    off.height = c.height;
    const ctx = off.getContext('2d');
    ctx.strokeStyle = '#0B1020';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const t of trazos.current) {
      if (t.pts.length < 2) continue;
      ctx.beginPath();
      ctx.moveTo(t.pts[0].x, t.pts[0].y);
      for (let i = 1; i < t.pts.length; i++) ctx.lineTo(t.pts[i].x, t.pts[i].y);
      ctx.stroke();
    }
    onChange(off.toDataURL('image/png'));
  }

  function limpiar() {
    trazos.current = [];
    trazoAct.current = null;
    onChange(null);
    redibujar();
  }

  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const resize = () => {
      c.width  = c.offsetWidth;
      c.height = c.offsetHeight;
      redibujar();
    };
    resize();
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, []);

  return (
    <div className="space-y-3">
      <p className="text-xs text-slate-500 bg-blue-50 border border-blue-100 rounded-xl px-3 py-2.5">
        Firme en el recuadro con el ratón o con el dedo (pantallas táctiles).
      </p>
      <div className="relative border-2 border-dashed border-slate-300 rounded-2xl overflow-hidden bg-white" style={{ height: 200 }}>
        <canvas ref={canvasRef}
          className="absolute inset-0 w-full h-full cursor-crosshair touch-none"
          onMouseDown={start} onMouseMove={move} onMouseUp={end} onMouseLeave={end}
          onTouchStart={start} onTouchMove={move} onTouchEnd={end} />
      </div>
      <div className="flex items-center gap-3">
        <button type="button" onClick={limpiar}
          className="flex-1 py-2 border border-red-200 bg-red-50 text-red-700 rounded-xl text-sm font-bold hover:bg-red-100 transition-colors">
          Limpiar
        </button>
        {firma && (
          <span className="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2">
            Firma capturada
          </span>
        )}
      </div>
      {firma && (
        <div className="border border-slate-200 rounded-xl overflow-hidden">
          <p className="text-[10px] text-slate-400 px-2 pt-1.5">Vista previa</p>
          <img src={firma} alt="Firma" className="w-full max-h-24 object-contain px-2 pb-2" />
        </div>
      )}
    </div>
  );
}

function FotoInput({ label, valor, onChange }) {
  const [subiendo, setSubiendo] = useState(false);
  const [errUpload, setErrUpload] = useState('');

  async function handleFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrUpload('');

    // Mostrar preview inmediato (dataUrl local)
    const reader = new FileReader();
    reader.onload = async (ev) => {
      const previewUrl = ev.target.result;
      onChange({ preview: previewUrl, driveId: null, uploading: true });
      setSubiendo(true);
      try {
        const form = new FormData();
        form.append('file', file);
        const { data: { session } } = await supabase.auth.getSession();
        const res  = await fetch('/api/upload-foto', {
          method: 'POST',
          headers: session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {},
          body: form,
        });
        const data = await res.json();
        if (!res.ok || data.error) throw new Error(data.error || 'Error al subir foto');
        onChange({ preview: previewUrl, driveId: data.driveId, uploading: false });
      } catch (err) {
        setErrUpload(err.message);
        // Si falla Drive, guardar el dataUrl como respaldo
        onChange({ preview: previewUrl, dataUrl: previewUrl, uploading: false });
      } finally {
        setSubiendo(false);
      }
    };
    reader.readAsDataURL(file);
  }

  const previewSrc = valor?.preview || valor?.dataUrl || null;

  return (
    <div className="border-2 border-dashed border-slate-200 rounded-2xl p-5 text-center hover:border-indigo-400 hover:bg-indigo-50/50 transition-all cursor-pointer group">
      <p className="text-xs font-semibold text-slate-500 mb-3">{label}</p>
      {previewSrc ? (
        <div className="relative">
          <img src={previewSrc} alt={label} className="max-h-44 mx-auto rounded-xl object-contain" />
          {subiendo && (
            <div className="absolute inset-0 bg-white/70 flex items-center justify-center rounded-xl">
              <svg className="w-6 h-6 animate-spin text-indigo-600" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
              </svg>
            </div>
          )}
          {valor?.driveId && !subiendo && (
            <span className="absolute top-1 left-1 bg-indigo-600 text-white text-[10px] font-bold rounded-full px-2 py-0.5 shadow">
              ✓ Drive
            </span>
          )}
          <button type="button" onClick={() => { onChange(null); setErrUpload(''); }}
            className="absolute top-1 right-1 bg-red-500 hover:bg-red-600 text-white rounded-full w-6 h-6 text-xs font-bold flex items-center justify-center shadow-md">
            ✕
          </button>
          {errUpload && <p className="text-xs text-amber-600 mt-1"><Ico e="⚠" /> {errUpload} (guardado como base64)</p>}
        </div>
      ) : (
        <label className="cursor-pointer block">
          <div className="w-12 h-12 rounded-xl bg-slate-100 group-hover:bg-indigo-100 flex items-center justify-center mx-auto mb-2 transition-colors">
            <svg className="w-6 h-6 text-slate-400 group-hover:text-indigo-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6.827 6.175A2.31 2.31 0 015.186 7.23c-.38.054-.757.112-1.134.175C2.999 7.58 2.25 8.507 2.25 9.574V18a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9.574c0-1.067-.75-1.994-1.802-2.169a47.865 47.865 0 00-1.134-.175 2.31 2.31 0 01-1.64-1.055l-.822-1.316a2.192 2.192 0 00-1.736-1.039 48.774 48.774 0 00-5.232 0 2.192 2.192 0 00-1.736 1.039l-.821 1.316z" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 12.75a4.5 4.5 0 11-9 0 4.5 4.5 0 019 0zM18.75 10.5h.008v.008h-.008V10.5z" />
            </svg>
          </div>
          <p className="text-xs text-slate-400 group-hover:text-indigo-600">Haz clic para seleccionar imagen</p>
          <input type="file" accept="image/*" onChange={handleFile} className="hidden" />
        </label>
      )}
    </div>
  );
}

function motivoBaja(b) {
  if (!b) return '';
  if (b.motivoFuncionalidad) return 'Funcionalidad';
  if (b.motivoDeterioro)     return 'Deterioro';
  if (b.motivoVenta)         return 'Venta';
  if (b.motivoRobo)          return 'Robo';
  if (b.motivoCatastrofe)    return 'Catástrofe natural';
  if (b.motivoMalUso)        return 'Mal uso';
  return '';
}

/* ── Tarjeta de baja (historial) ── */
function TarjetaBaja({ r, onClick }) {
  const d = r.diagnostico || {}, b = r.bajas || {};
  const cfg = ESTADO_CFG[r.estado] || ESTADO_CFG['Pendiente de firmar'];
  const fecha = new Date(r.created_at).toLocaleDateString('es-MX', { day:'2-digit', month:'short', year:'numeric' });

  return (
    <div
      className="bg-white border border-slate-200 rounded-2xl overflow-hidden hover:shadow-md hover:border-indigo-200 transition-all cursor-pointer group"
      onClick={() => onClick(r)}
    >
      {/* Franja de color superior según estado */}
      

      <div className="p-4">
        {/* Cabecera: ícono + nombre + badge */}
        <div className="flex items-start gap-3 mb-3">
          <div className="w-9 h-9 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-center text-lg shrink-0 group-hover:bg-indigo-50 group-hover:border-indigo-200 transition-colors">
            <Ico e="🖥" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-bold text-slate-800 text-sm leading-tight truncate group-hover:text-indigo-700 transition-colors">
              {d.marcaModelo || d.equipo || 'Sin equipo'}
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">{fecha}</p>
          </div>
        </div>

        {/* Badge estado */}
        <div className="mb-3">
          <BadgeEstado estado={r.estado} />
        </div>

        {/* Info en 2 columnas */}
        <div className="grid grid-cols-2 gap-x-3 gap-y-2 border-t border-slate-100 pt-3">
          <div>
            <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5">Código</p>
            <p className="text-xs font-mono font-semibold text-slate-700 truncate">{d.codigoActivo || '—'}</p>
          </div>
          <div>
            <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5">Empresa</p>
            <p className="text-xs font-medium text-slate-700 truncate">{d.empresa || '—'}</p>
          </div>
          <div>
            <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5">Técnico</p>
            <p className="text-xs font-medium text-slate-700 truncate">{r.tecnico_nombre || '—'}</p>
          </div>
          <div>
            <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5">Motivo</p>
            <p className="text-xs font-medium text-slate-700 truncate">{motivoBaja(b) || '—'}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ── Modal de detalle de baja ── */
const DOCS_BAJA = [
  ['denunciaMP',         'Denuncia en MP'],
  ['reclamoSeguro',      'Reclamo de seguro'],
  ['actaNotarial',       'Acta notarial'],
  ['facturaVenta',       'Factura por venta'],
  ['diagnosticoTecnico', 'Diagnóstico técnico'],
  ['fotografia',         'Fotografía'],
];

function ModalDetalleBaja({ r, onCerrar, esSupervisor, onCambiarEstado, actualizando, onAbrirPDF, onDescargarExcel, srcFoto, onEditar }) {
  if (!r) return null;
  const d = r.diagnostico || {}, b = r.bajas || {};
  const foto1 = srcFoto(r.fotos?.foto1);
  const foto2 = srcFoto(r.fotos?.foto2);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={onCerrar}>
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col modal-enter"
        onClick={e => e.stopPropagation()}>

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-[#0B1020] rounded-t-2xl">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-indigo-500/20 flex items-center justify-center">
              <svg className="w-4 h-4 text-indigo-300" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h3.75M9 15h3.75M9 18h3.75m3 .75H18a2.25 2.25 0 002.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 00-1.123-.08m-5.801 0c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 00.75-.75 2.25 2.25 0 00-.1-.664m-5.8 0A2.251 2.251 0 0113.5 2.25H15c1.012 0 1.867.668 2.15 1.586m-5.8 0c-.376.023-.75.05-1.124.08C9.095 4.01 8.25 4.973 8.25 6.108V8.25m0 0H4.875c-.621 0-1.125.504-1.125 1.125v11.25c0 .621.504 1.125 1.125 1.125h9.75c.621 0 1.125-.504 1.125-1.125V9.375c0-.621-.504-1.125-1.125-1.125H8.25z" />
              </svg>
            </div>
            <div>
              <h2 className="text-base font-bold text-white">Detalle de Baja</h2>
              <p className="text-indigo-300 text-xs">{new Date(r.created_at).toLocaleDateString('es-MX', { day:'2-digit', month:'long', year:'numeric' })}</p>
            </div>
          </div>
          <button onClick={onCerrar} className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-300 hover:text-white hover:bg-white/10">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Contenido */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">

          {/* Estado + Motivo */}
          <div className="flex items-center gap-2 flex-wrap">
            <BadgeEstado estado={r.estado} />
            {motivoBaja(b) && (
              <span className="inline-flex items-center gap-1 text-xs bg-slate-100 text-slate-700 border border-slate-200 rounded-full px-2.5 py-1 font-medium">
                <Ico e="📋" /> {motivoBaja(b)}
              </span>
            )}
          </div>

          {/* Responsable */}
          <section>
            <h3 className="text-xs font-bold text-emerald-700 uppercase tracking-wider border-l-2 border-emerald-500 pl-2 mb-3">Responsable del activo</h3>
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2 bg-slate-50 rounded-xl p-3">
                <p className="text-xs text-slate-500 mb-0.5">Nombre</p>
                <p className="text-sm font-semibold text-slate-800">{d.nombre || '—'}</p>
              </div>
              <div className="bg-slate-50 rounded-xl p-3">
                <p className="text-xs text-slate-500 mb-0.5">Código</p>
                <p className="text-sm font-mono font-medium text-slate-700">{d.codigo || '—'}</p>
              </div>
              <div className="bg-slate-50 rounded-xl p-3">
                <p className="text-xs text-slate-500 mb-0.5">Empresa</p>
                <p className="text-sm font-medium text-slate-700">{d.empresa || '—'}</p>
              </div>
              <div className="bg-slate-50 rounded-xl p-3">
                <p className="text-xs text-slate-500 mb-0.5">Puesto</p>
                <p className="text-sm font-medium text-slate-700">{d.puesto || '—'}</p>
              </div>
              <div className="bg-slate-50 rounded-xl p-3">
                <p className="text-xs text-slate-500 mb-0.5">Área</p>
                <p className="text-sm font-medium text-slate-700">{d.area || '—'}</p>
              </div>
            </div>
          </section>

          {/* Equipo */}
          <section>
            <h3 className="text-xs font-bold text-indigo-700 uppercase tracking-wider border-l-2 border-indigo-500 pl-2 mb-3">Descripción del equipo</h3>
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-slate-50 rounded-xl p-3">
                <p className="text-xs text-slate-500 mb-0.5">Código de activo</p>
                <p className="text-sm font-mono font-bold text-slate-800">{d.codigoActivo || '—'}</p>
              </div>
              <div className="bg-slate-50 rounded-xl p-3">
                <p className="text-xs text-slate-500 mb-0.5">Tipo de equipo</p>
                <p className="text-sm font-medium text-slate-700">{d.equipo || '—'}</p>
              </div>
              <div className="col-span-2 bg-slate-50 rounded-xl p-3">
                <p className="text-xs text-slate-500 mb-0.5">Marca y Modelo</p>
                <p className="text-sm font-semibold text-slate-800">{d.marcaModelo || '—'}</p>
              </div>
              <div className="bg-slate-50 rounded-xl p-3">
                <p className="text-xs text-slate-500 mb-0.5">Procesador</p>
                <p className="text-sm font-medium text-slate-700">{d.procesador || '—'}</p>
              </div>
              <div className="bg-slate-50 rounded-xl p-3">
                <p className="text-xs text-slate-500 mb-0.5">RAM</p>
                <p className="text-sm font-medium text-slate-700">{d.memoriaRam || '—'}</p>
              </div>
              <div className="bg-slate-50 rounded-xl p-3">
                <p className="text-xs text-slate-500 mb-0.5">Disco usado</p>
                <p className="text-sm font-medium text-slate-700">{d.discoUsado || '—'}</p>
              </div>
              <div className="bg-slate-50 rounded-xl p-3">
                <p className="text-xs text-slate-500 mb-0.5">Disco libre</p>
                <p className="text-sm font-medium text-slate-700">{d.discoLibre || '—'}</p>
              </div>
              <div className="col-span-2 bg-slate-50 rounded-xl p-3">
                <p className="text-xs text-slate-500 mb-0.5">Sistema Operativo</p>
                <p className="text-sm font-medium text-slate-700">{d.sistemaOperativo || '—'}</p>
              </div>
            </div>
          </section>

          {/* Diagnóstico */}
          <section>
            <h3 className="text-xs font-bold text-indigo-700 uppercase tracking-wider border-l-2 border-indigo-500 pl-2 mb-3">Diagnóstico técnico</h3>
            <div className="space-y-2">
              {[
                ['Descripción de la falla', d.descripcionFalla],
                ['Causa de la falla',        d.causaFalla],
                ['Solución',                 d.solucion],
                ['Observaciones',            d.observaciones],
              ].filter(([, v]) => v).map(([lbl, val]) => (
                <div key={lbl} className="bg-slate-50 rounded-xl p-3">
                  <p className="text-xs text-slate-500 mb-0.5">{lbl}</p>
                  <p className="text-sm text-slate-700 whitespace-pre-line leading-snug">{val}</p>
                </div>
              ))}
            </div>
          </section>

          {/* Datos de baja */}
          <section>
            <h3 className="text-xs font-bold text-indigo-700 uppercase tracking-wider border-l-2 border-indigo-500 pl-2 mb-3">Datos de baja</h3>
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-slate-50 rounded-xl p-3">
                <p className="text-xs text-slate-500 mb-0.5">N° Compañía</p>
                <p className="text-sm font-mono font-medium text-slate-700">{b.numCompania || '—'}</p>
              </div>
              <div className="bg-slate-50 rounded-xl p-3">
                <p className="text-xs text-slate-500 mb-0.5">Fecha de baja</p>
                <p className="text-sm font-medium text-slate-700">{b.fechaBaja || '—'}</p>
              </div>
              <div className="bg-slate-50 rounded-xl p-3">
                <p className="text-xs text-slate-500 mb-0.5">Procede cobro</p>
                <p className="text-sm font-medium text-slate-700">{b.procedeSI ? 'Sí' : b.procedeNO ? 'No' : '—'}</p>
              </div>
              {b.procedeSI && (
                <div className="bg-slate-50 rounded-xl p-3">
                  <p className="text-xs text-slate-500 mb-0.5">Colaborador a cobrar</p>
                  <p className="text-sm font-medium text-slate-700">{b.colaboradorCobrar || '—'}{b.codigoColaborador ? ` (${b.codigoColaborador})` : ''}</p>
                </div>
              )}
            </div>
            {DOCS_BAJA.some(([k]) => b[k]) && (
              <div className="mt-3 bg-slate-50 rounded-xl p-3">
                <p className="text-xs text-slate-500 mb-2">Documentos que acompañan</p>
                <div className="flex flex-wrap gap-1.5">
                  {DOCS_BAJA.filter(([k]) => b[k]).map(([k, lbl]) => (
                    <span key={k} className="text-[10px] bg-indigo-100 text-indigo-800 border border-indigo-200 rounded-full px-2 py-0.5 font-semibold">✓ {lbl}</span>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* Fotos */}
          {(foto1 || foto2) && (
            <section>
              <h3 className="text-xs font-bold text-indigo-700 uppercase tracking-wider border-l-2 border-indigo-500 pl-2 mb-3">Fotografías</h3>
              <div className="grid grid-cols-2 gap-3">
                {foto1 && (
                  <div>
                    <p className="text-[10px] text-slate-400 mb-1.5">Foto 1</p>
                    <img src={foto1} alt="Foto 1" className="w-full h-36 object-cover rounded-xl border border-slate-200" />
                  </div>
                )}
                {foto2 && (
                  <div>
                    <p className="text-[10px] text-slate-400 mb-1.5">Foto 2</p>
                    <img src={foto2} alt="Foto 2" className="w-full h-36 object-cover rounded-xl border border-slate-200" />
                  </div>
                )}
              </div>
            </section>
          )}

          {/* Firma */}
          {b.firma && (
            <section>
              <h3 className="text-xs font-bold text-indigo-700 uppercase tracking-wider border-l-2 border-indigo-500 pl-2 mb-3">Firma</h3>
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <img src={b.firma} alt="Firma" className="w-full max-h-32 object-contain p-2 bg-white" />
              </div>
            </section>
          )}

          {/* Técnico */}
          <div className="bg-slate-50 rounded-xl p-3">
            <p className="text-xs text-slate-500 mb-0.5">Registrado por</p>
            <p className="text-sm font-semibold text-slate-800">{r.tecnico_nombre || '—'}</p>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-100 bg-slate-50 rounded-b-2xl flex flex-col sm:flex-row gap-3 items-center">
          {esSupervisor && (
            <select value={r.estado || 'Pendiente de firmar'} disabled={actualizando === r.id}
              onChange={e => onCambiarEstado(r.id, e.target.value)}
              className="border border-slate-300 rounded-xl px-3 py-2 text-xs bg-white focus:border-indigo-500 focus:outline-none font-semibold text-slate-700 disabled:opacity-50">
              {ESTADOS.filter(e => e !== 'Todos').map(e => <option key={e}>{e}</option>)}
            </select>
          )}
          <div className="flex items-center gap-2 sm:ml-auto">
            <button onClick={() => onEditar(r)}
              className="flex items-center gap-1.5 bg-[#4F46E5] hover:bg-[#4338CA] text-white text-sm font-medium px-4 py-2 rounded-xl transition-colors">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zm0 0L19.5 7.125" />
              </svg>
              Editar
            </button>
            <button onClick={() => onAbrirPDF(r)}
              className="flex items-center gap-1.5 bg-red-600 hover:bg-red-700 text-white text-sm font-medium px-4 py-2 rounded-xl transition-colors">
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                <path d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4z" />
              </svg>
              PDF
            </button>
            <button onClick={() => onDescargarExcel(r)}
              className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium px-4 py-2 rounded-xl transition-colors">
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                <path d="M3 3a1 1 0 000 2v8a2 2 0 002 2h2.586l-1.293 1.293a1 1 0 101.414 1.414L10 15.414l2.293 2.293a1 1 0 001.414-1.414L12.414 15H15a2 2 0 002-2V5a1 1 0 100-2H3zm11 4a1 1 0 10-2 0v4a1 1 0 102 0V7zm-3 1a1 1 0 10-2 0v3a1 1 0 102 0V8zM8 9a1 1 0 00-2 0v2a1 1 0 102 0V9z" />
              </svg>
              Excel
            </button>
            <button onClick={onCerrar} className="bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-medium px-4 py-2 rounded-xl transition-colors">
              Cerrar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function BajasPage() {
  const [registros,    setRegistros]    = useState([]);
  const [cargando,     setCargando]     = useState(true);
  const [busqueda,     setBusqueda]     = useState('');
  const [filtroEstado, setFiltroEstado] = useState('Todos');
  const [filtroDesde,  setFiltroDesde]  = useState('');
  const [filtroHasta,  setFiltroHasta]  = useState('');
  const [actualizando, setActualizando] = useState(null);
  const [perfil,       setPerfil]       = useState(null);

  const [modal,          setModal]          = useState(false);
  const [tab,            setTab]            = useState('diagnostico');
  const [diag,           setDiag]          = useState(DIAG_VACIO);
  const [bajas,          setBajas]         = useState(BAJAS_VACIO);
  const [fotos,          setFotos]         = useState({ foto1: null, foto2: null });
  const [firma,          setFirma]         = useState(null);
  const [guardando,      setGuardando]     = useState(false);
  const [errModal,       setErrModal]      = useState('');
  const [modoEdicion,    setModoEdicion]   = useState(false);
  const [registroEditando, setRegistroEditando] = useState(null);

  const [invEncontrado, setInvEncontrado] = useState(null);
  const debounceRef = useRef(null);
  const [seleccion,    setSeleccion]    = useState(null);
  const [mesDescarga,  setMesDescarga]  = useState('');
  const [descargando,  setDescargando]  = useState(false);
  const [accessToken,  setAccessToken]  = useState(null);

  useEffect(() => {
    async function init() {
      const { data: { session } } = await supabase.auth.getSession();
      let p = null;
      if (session) {
        setAccessToken(session.access_token);
        const { data: perfData } = await supabase.from('profiles').select('*').eq('id', session.user.id).single();
        p = perfData;
        setPerfil(p);
      }
      await cargarRegistros(p);
    }
    init();
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, session) => {
      setAccessToken(session?.access_token || null);
    });
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    setInvEncontrado(null);
    if (!diag.codigoActivo?.trim()) return;
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      const { data } = await supabase.from('inventario').select('*')
        .ilike('activo', diag.codigoActivo.trim()).limit(1).maybeSingle();
      if (data) setInvEncontrado(data);
    }, 600);
    return () => clearTimeout(debounceRef.current);
  }, [diag.codigoActivo]);

  function autocompletar() {
    if (!invEncontrado) return;
    setDiag(d => ({
      ...d,
      nombre:      invEncontrado.responsable_activo || d.nombre,
      empresa:     invEncontrado.empresa            || d.empresa,
      equipo:      invEncontrado.tipo               || d.equipo,
      memoriaRam:  invEncontrado.ram                || d.memoriaRam,
      marcaModelo: [invEncontrado.marca, invEncontrado.modelo].filter(Boolean).join(' ') || d.marcaModelo,
      procesador:  [invEncontrado.familia, invEncontrado.frec].filter(Boolean).join(' ') || d.procesador,
    }));
    setInvEncontrado(null);
  }

  async function cargarRegistros(perfilActual) {
    setCargando(true);
    const { data: { user } } = await supabase.auth.getUser();
    const { data, error } = await supabase
      .from('registros')
      .select('*')
      .order('created_at', { ascending: false });

    if (!error) {
      // Para registros viejos sin tecnico_nombre: si el tecnico_id coincide con
      // el usuario actual (siempre podemos leer nuestro propio perfil), usamos
      // el nombre del perfil como respaldo.
      const p = perfilActual ?? perfil;
      setRegistros((data || []).map(r => ({
        ...r,
        tecnico_nombre: r.tecnico_nombre ||
          (r.tecnico_id === user?.id ? p?.nombre : null) ||
          '',
      })));
    } else {
      setRegistros([]);
    }
    setCargando(false);
  }

  async function cambiarEstado(id, nuevoEstado) {
    setActualizando(id);
    const { error } = await supabase.from('registros').update({ estado: nuevoEstado }).eq('id', id);
    if (!error) {
      setRegistros(prev => prev.map(r => r.id === id ? { ...r, estado: nuevoEstado } : r));
      setSeleccion(prev => prev?.id === id ? { ...prev, estado: nuevoEstado } : prev);
    }
    setActualizando(null);

    // Sincronizar estado con Google Sheets (no bloquea si falla)
    fetch('/api/sheets-sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        accion: 'actualizar_estado',
        registro: { id, estado: nuevoEstado },
      }),
    }).catch(e => console.warn('[sheets-sync estado]', e));
  }

  async function guardarBaja(e) {
    e.preventDefault();
    setErrModal('');

    // ── Validar campos requeridos ──
    const requeridos = [
      [diag.nombre,           'Nombre del responsable',   'diagnostico'],
      [diag.codigo,           'Código del responsable',   'diagnostico'],
      [diag.empresa,          'Empresa',                  'diagnostico'],
      [diag.area,             'Área',                     'diagnostico'],
      [diag.codigoActivo,     'Código de Activo',         'diagnostico'],
      [diag.equipo,           'Equipo (tipo)',             'diagnostico'],
      [diag.marcaModelo,      'Marca y Modelo',           'diagnostico'],
      [diag.sistemaOperativo, 'Sistema Operativo',        'diagnostico'],
      [diag.descripcionFalla, 'Descripción de la Falla',  'diagnostico'],
      [diag.causaFalla,       'Causa de la Falla',        'diagnostico'],
      [diag.solucion,         'Solución',                 'diagnostico'],
    ];
    for (const [val, etiqueta, pestana] of requeridos) {
      if (!val?.trim()) {
        setErrModal(`Campo requerido: ${etiqueta}`);
        setTab(pestana);
        return;
      }
    }
    if (!bajas.numCompania?.trim()) {
      setErrModal('Campo requerido: N° de Compañía');
      setTab('baja'); return;
    }
    if (!bajas.fechaBaja) {
      setErrModal('Campo requerido: Fecha de Baja');
      setTab('baja'); return;
    }
    const tieneMotivo =
      bajas.motivoFuncionalidad || bajas.motivoDeterioro || bajas.motivoVenta ||
      bajas.motivoRobo || bajas.motivoCatastrofe || bajas.motivoMalUso;
    if (!tieneMotivo) {
      setErrModal('Selecciona un Motivo de Baja');
      setTab('baja'); return;
    }
    if (!bajas.procedeSI && !bajas.procedeNO) {
      setErrModal('Indica si Procede Cobro');
      setTab('baja'); return;
    }
    if (!fotos.foto1 && !fotos.foto2) {
      setErrModal('Agrega al menos una fotografía');
      setTab('fotos'); return;
    }
    if (fotos.foto1?.uploading || fotos.foto2?.uploading) {
      setErrModal('Espera a que las fotos terminen de subir.');
      return;
    }

    setGuardando(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('No autenticado');

      // Guardar solo referencia a Drive (driveId) — nunca el base64 completo
      function serializarFoto(f) {
        if (!f) return null;
        if (f.driveId) return { driveId: f.driveId }; // ← Google Drive
        if (f.dataUrl) return { dataUrl: f.dataUrl };  // ← respaldo si Drive falló
        return null;
      }

      const fotosGuardadas = {
        foto1: serializarFoto(fotos.foto1),
        foto2: serializarFoto(fotos.foto2),
      };

      if (modoEdicion && registroEditando) {
        // ── ACTUALIZAR registro existente ──
        const { error } = await supabase.from('registros').update({
          diagnostico: sanitizarObjeto(diag),
          bajas:       sanitizarObjeto({ ...bajas, firma }),
          fotos:       fotosGuardadas,
          estado:      bajas.estado || 'Pendiente de firmar',
        }).eq('id', registroEditando.id);
        if (error) throw error;

        setModal(false); setModoEdicion(false); setRegistroEditando(null);
        setDiag(DIAG_VACIO); setBajas(BAJAS_VACIO); setFotos({ foto1: null, foto2: null }); setFirma(null); setTab('diagnostico');
        await cargarRegistros();
        return;
      }

      // ── CREAR nuevo registro ──
      // Obtener nombre del técnico ANTES del insert para guardarlo en el registro
      const { data: perfilData } = await supabase
        .from('profiles').select('nombre').eq('id', user.id).single();
      const tecnicoNombreGuardado = perfilData?.nombre || '';

      const { data: inserted, error } = await supabase.from('registros').insert({
        tecnico_id:    user.id,
        tecnico_nombre: tecnicoNombreGuardado,
        diagnostico:   sanitizarObjeto(diag),
        bajas:         sanitizarObjeto({ ...bajas, firma }),
        fotos:         fotosGuardadas,
        archivos:      {},
        estado:        bajas.estado || 'Pendiente de firmar',
      }).select().single();
      if (error) throw error;

      // Sincronizar con Google Sheets (no bloquea si falla)
      fetch('/api/sheets-sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          accion: 'crear',
          registro: {
            ...inserted,
            fotos:         fotosGuardadas,
            fechaCreacion: inserted.created_at,
            tecnicoNombre: tecnicoNombreGuardado,
          },
        }),
      }).catch(e => console.warn('[sheets-sync]', e));

      setModal(false);
      setDiag(DIAG_VACIO); setBajas(BAJAS_VACIO); setFotos({ foto1: null, foto2: null }); setFirma(null); setTab('diagnostico');
      await cargarRegistros();
    } catch (err) {
      setErrModal(err.message || 'Error al guardar');
    } finally {
      setGuardando(false);
    }
  }

  function abrirModal() {
    setModoEdicion(false); setRegistroEditando(null);
    setModal(true); setTab('diagnostico'); setDiag(DIAG_VACIO); setBajas(BAJAS_VACIO);
    setFotos({ foto1: null, foto2: null }); setFirma(null); setErrModal(''); setInvEncontrado(null);
  }

  function abrirEdicion(r) {
    setModoEdicion(true); setRegistroEditando(r);
    setSeleccion(null);    // cerrar modal de detalle
    setDiag({ ...DIAG_VACIO, ...(r.diagnostico || {}) });
    setBajas({ ...BAJAS_VACIO, ...(r.bajas || {}) });
    // Reconstruir fotos para que FotoInput muestre preview
    setFotos({
      foto1: r.fotos?.foto1 ? { ...r.fotos.foto1, preview: srcFoto(r.fotos.foto1) } : null,
      foto2: r.fotos?.foto2 ? { ...r.fotos.foto2, preview: srcFoto(r.fotos.foto2) } : null,
    });
    setFirma(registroEditar?.bajas?.firma || null);
    setErrModal(''); setInvEncontrado(null);
    setTab('diagnostico'); setModal(true);
  }

  function srcFoto(f) {
    if (!f) return null;
    // driveId  → proxy autenticado /api/drive-foto
    // url      → Supabase Storage (registros del móvil) → proxy /api/foto
    // dataUrl  → base64 inline (registros viejos / respaldo)
    if (f.driveId)  return `/api/drive-foto?id=${encodeURIComponent(f.driveId)}${accessToken ? `&token=${encodeURIComponent(accessToken)}` : ''}`;
    if (f.url)      return f.url;
    if (f.dataUrl)  return f.dataUrl;
    return null;
  }

  const esSupervisor = perfil?.rol === 'supervisor';

  /* Meses con registros — formato 'YYYY-MM', ordenados de reciente a antiguo */
  const mesesDisponibles = (() => {
    const set = new Set();
    registros.forEach(r => {
      const d = new Date(r.created_at);
      set.add(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
    });
    return [...set].sort((a, b) => b.localeCompare(a));
  })();

  function handleDescargarMes() {
    if (!mesDescarga) return;
    const [anio, mes] = mesDescarga.split('-').map(Number);
    const bajasDelMes = registros.filter(r => {
      const d = new Date(r.created_at);
      return d.getFullYear() === anio && d.getMonth() + 1 === mes;
    });
    if (!bajasDelMes.length) return;
    setDescargando(true);
    setTimeout(() => {
      descargarCSVMes(bajasDelMes, mesDescarga);
      setDescargando(false);
    }, 50);
  }

  const filtrados = registros.filter(r => {
    const d = r.diagnostico || {}, b = r.bajas || {};
    const q = busqueda.toLowerCase();
    const tecnicoNombre = (r.tecnico_nombre || '').toLowerCase();
    const ok = !q ||
      (d.codigoActivo || '').toLowerCase().includes(q) ||
      (d.nombre       || '').toLowerCase().includes(q) ||
      (d.empresa      || '').toLowerCase().includes(q) ||
      (d.equipo       || '').toLowerCase().includes(q) ||
      (d.marcaModelo  || '').toLowerCase().includes(q) ||
      (b.numCompania  || '').toLowerCase().includes(q) ||
      tecnicoNombre.includes(q);
    const fechaReg = fechaLocalISO(r.created_at);
    const okDesde = !filtroDesde || fechaReg >= filtroDesde;
    const okHasta = !filtroHasta || fechaReg <= filtroHasta;
    return ok && (filtroEstado === 'Todos' || r.estado === filtroEstado) && okDesde && okHasta;
  });

  const tabs = [
    { key:'diagnostico', label:'Diagnóstico', num: 1 },
    { key:'baja',        label:'Datos de baja', num: 2 },
    { key:'fotos',       label:'Fotos', num: 3 },
    { key:'firma',       label:'Firma', num: 4 },
  ];

  return (
    <div className="space-y-0">
      {/* ── Banner de página ── */}
      <div className="bg-gradient-to-r from-[#0B1020] to-[#141B34] px-6 py-5">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-white">Bajas</h1>
            <p className="text-indigo-300 text-sm mt-0.5">Gestión de reportes de baja de activos</p>
          </div>
          <button onClick={abrirModal}
            className="flex items-center gap-2 bg-white hover:bg-indigo-50 text-indigo-900 text-sm rounded-xl px-4 py-2.5 font-bold shadow">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
            </svg>
            Nueva baja
          </button>
        </div>
      </div>

      <div className="p-6 space-y-5 max-w-7xl mx-auto">

      {/* ── Tarjetas de totales ── */}
      {!cargando && (() => {
        const total      = registros.length;
        const pendientes = registros.filter(r => (r.estado || 'Pendiente de firmar') === 'Pendiente de firmar').length;
        const firmadas   = registros.filter(r => r.estado === 'Firmadas').length;
        const enGerencia = registros.filter(r => r.estado === 'Enviado a Gerencia').length;
        const entregadas = registros.filter(r => r.estado === 'Entregadas a AF').length;
        const deBaja     = registros.filter(r => r.estado === 'De baja').length;
        const cards = [
          { emoji:'📋', titulo:'Total',             valor: total,      color:'bg-gradient-to-r from-slate-600 to-slate-700',     bg:'bg-slate-100'   },
          { emoji:'⏳', titulo:'Pendiente de firmar',valor: pendientes, color:'bg-gradient-to-r from-amber-400 to-orange-500',    bg:'bg-amber-100'   },
          { emoji:'✅', titulo:'Firmadas',            valor: firmadas,   color:'bg-gradient-to-r from-blue-500 to-indigo-600',     bg:'bg-blue-100'    },
          { emoji:'📨', titulo:'Enviado a Gerencia', valor: enGerencia, color:'bg-gradient-to-r from-indigo-500 to-blue-700',     bg:'bg-indigo-100'  },
          { emoji:'📤', titulo:'Entregadas a AF',     valor: entregadas, color:'bg-gradient-to-r from-purple-500 to-indigo-600',   bg:'bg-purple-100'  },
          { emoji:'🔴', titulo:'De baja',             valor: deBaja,     color:'bg-gradient-to-r from-rose-500 to-red-600',        bg:'bg-rose-100'    },
        ];
        return (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {cards.map(c => (
              <div key={c.titulo} className="bg-white rounded-2xl border border-slate-200 shadow p-4 relative overflow-hidden">
                <div className="pt-1 flex items-start justify-between">
                  <div>
                    <p className="text-slate-500 text-[10px] font-semibold uppercase tracking-wide leading-tight">{c.titulo}</p>
                    <p className="text-3xl font-bold text-slate-900 mt-1.5">{c.valor}</p>
                  </div>
                  <div className={`w-10 h-10 rounded-xl ${c.bg} flex items-center justify-center text-slate-600 text-xl`}><Ico e={c.emoji} /></div>
                </div>
              </div>
            ))}
          </div>
        );
      })()}

      {/* ── Filtros ── */}
      <div className="flex flex-col gap-3">
        {/* Fila 1: búsqueda + estado + conteo + actualizar */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" />
            </svg>
            <input type="text" placeholder="Buscar por código, equipo, empresa, técnico..."
              value={busqueda} onChange={e => setBusqueda(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 border border-slate-300 rounded-xl text-sm bg-white placeholder-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100" />
          </div>
          <select value={filtroEstado} onChange={e => setFiltroEstado(e.target.value)}
            className="border border-slate-300 rounded-xl px-3 py-2.5 text-sm bg-white focus:border-indigo-500 focus:outline-none min-w-[160px] text-slate-700 font-medium">
            {ESTADOS.map(e => <option key={e}>{e}</option>)}
          </select>
          <div className="flex items-center gap-2 px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-600 shrink-0">
            <span className="text-indigo-700 font-bold">{filtrados.length}</span>
            <span>registro{filtrados.length !== 1 ? 's' : ''}</span>
          </div>
          <button onClick={cargarRegistros}
            className="flex items-center gap-2 px-4 py-2.5 bg-white border border-slate-200 hover:border-indigo-300 text-slate-600 hover:text-indigo-700 rounded-xl text-sm font-medium transition-colors shrink-0">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99" />
            </svg>
            Actualizar
          </button>
        </div>

        {/* Fila 1b: filtro por rango de fecha */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="flex items-center gap-2 flex-1">
            <label className="text-xs font-semibold text-slate-500 shrink-0">Desde</label>
            <input type="date" value={filtroDesde} onChange={e => setFiltroDesde(e.target.value)}
              className="flex-1 border border-slate-300 rounded-xl px-3 py-2 text-sm bg-white focus:border-indigo-500 focus:outline-none text-slate-700" />
          </div>
          <div className="flex items-center gap-2 flex-1">
            <label className="text-xs font-semibold text-slate-500 shrink-0">Hasta</label>
            <input type="date" value={filtroHasta} onChange={e => setFiltroHasta(e.target.value)}
              className="flex-1 border border-slate-300 rounded-xl px-3 py-2 text-sm bg-white focus:border-indigo-500 focus:outline-none text-slate-700" />
          </div>
          <button onClick={() => { const hoy = fechaHoyISO(); setFiltroDesde(hoy); setFiltroHasta(hoy); }}
            className="px-4 py-2 bg-white border border-slate-200 hover:border-indigo-300 text-slate-600 hover:text-indigo-700 rounded-xl text-sm font-medium transition-colors shrink-0">
            Hoy
          </button>
          {(filtroDesde || filtroHasta) && (
            <button onClick={() => { setFiltroDesde(''); setFiltroHasta(''); }}
              className="px-3 py-2 text-xs text-slate-400 hover:text-slate-700 border border-slate-200 rounded-xl transition-colors shrink-0">
              ✕ Limpiar fechas
            </button>
          )}
        </div>

        {/* Fila 2: descarga por mes */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 bg-emerald-50 border border-emerald-200 rounded-2xl px-4 py-3">
          <div className="flex items-center gap-2 shrink-0">
            <svg className="w-4 h-4 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3" />
            </svg>
            <span className="text-sm font-semibold text-emerald-800">Descargar bajas por mes</span>
          </div>
          <select
            value={mesDescarga}
            onChange={e => setMesDescarga(e.target.value)}
            className="flex-1 border border-emerald-300 rounded-xl px-3 py-2 text-sm bg-white focus:border-indigo-400 focus:outline-none text-slate-700 font-medium min-w-[180px]"
          >
            <option value="">Seleccionar mes...</option>
            {mesesDisponibles.map(mk => {
              const [anio, mes] = mk.split('-').map(Number);
              const count = registros.filter(r => {
                const d = new Date(r.created_at);
                return d.getFullYear() === anio && d.getMonth() + 1 === mes;
              }).length;
              return (
                <option key={mk} value={mk}>
                  {MESES_ES[mes - 1]} {anio} — {count} baja{count !== 1 ? 's' : ''}
                </option>
              );
            })}
          </select>
          <button
            onClick={handleDescargarMes}
            disabled={!mesDescarga || descargando}
            className="flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm font-bold px-5 py-2.5 rounded-xl transition-colors shrink-0"
          >
            {descargando ? (
              <>
                <svg className="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
                </svg>
                Descargando...
              </>
            ) : (
              <>
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3" />
                </svg>
                Descargar Excel
              </>
            )}
          </button>
        </div>
      </div>

      {/* Tabla */}
      {cargando ? (
        <div className="flex justify-center py-16 bg-white rounded-2xl border border-slate-300 shadow">
          <div className="flex flex-col items-center gap-3">
            <svg className="w-8 h-8 animate-spin text-indigo-600" viewBox="0 0 24 24" fill="none">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
            </svg>
            <p className="text-slate-600 text-sm font-medium">Cargando registros...</p>
          </div>
        </div>
      ) : filtrados.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 bg-white rounded-2xl border border-slate-300 shadow">
          <div className="w-14 h-14 rounded-2xl bg-slate-100 flex items-center justify-center mb-3">
            <svg className="w-7 h-7 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 13.5l3 3m0 0l3-3m-3 3v-6m1.06-4.19l-2.12-2.12a1.5 1.5 0 00-1.061-.44H4.5A2.25 2.25 0 002.25 6v12a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9a2.25 2.25 0 00-2.25-2.25h-5.379a1.5 1.5 0 01-1.06-.44z" />
            </svg>
          </div>
          <p className="text-slate-800 font-bold text-sm">Sin registros</p>
          <p className="text-slate-500 text-xs mt-1">
            {busqueda || filtroEstado !== 'Todos' || filtroDesde || filtroHasta ? 'Prueba con otros filtros' : 'Aún no hay bajas registradas'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filtrados.map(r => (
            <TarjetaBaja key={r.id} r={r} onClick={setSeleccion} />
          ))}
        </div>
      )}

      {/* ── Modal nueva baja ── */}
      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm px-4 py-6">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl flex flex-col max-h-[92vh] modal-enter border border-slate-300">
            {/* Header oscuro */}
            <div className="flex items-center justify-between px-6 py-4 bg-[#0B1020] rounded-t-2xl">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-xl bg-indigo-500/20 flex items-center justify-center">
                  <svg className="w-4 h-4 text-indigo-300" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
                  </svg>
                </div>
                <h2 className="text-base font-bold text-white">{modoEdicion ? 'Editar baja' : 'Nueva baja'}</h2>
              </div>
              <button onClick={() => setModal(false)}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Tabs */}
            <div className="flex overflow-x-auto border-b border-slate-200 bg-slate-50 px-2">
              {tabs.map((t) => (
                <button key={t.key} onClick={() => setTab(t.key)}
                  className={`flex items-center gap-2 px-4 py-3 text-sm font-semibold transition-colors relative shrink-0 ${
                    tab === t.key ? 'text-indigo-700' : 'text-slate-500 hover:text-slate-700'
                  }`}>
                  <span className={`w-5 h-5 rounded-full text-[10px] font-bold flex items-center justify-center ${
                    tab === t.key ? 'bg-indigo-600 text-white' : 'bg-slate-300 text-slate-600'
                  }`}>{t.num}</span>
                  {t.label}
                  {tab === t.key && <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-600 rounded-t-full" />}
                </button>
              ))}
            </div>

            <form onSubmit={guardarBaja} className="flex flex-col flex-1 overflow-hidden">
              <div className="flex-1 overflow-y-auto px-6 py-5">

                {/* ── TAB DIAGNÓSTICO ── */}
                {tab === 'diagnostico' && (
                  <>
                    <SeccionH titulo="Datos del usuario responsable" />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
                      <Campo label="Nombre" value={diag.nombre} onChange={v => setDiag(d => ({...d, nombre:v}))} />
                      <Campo label="Código" value={diag.codigo} onChange={v => setDiag(d => ({...d, codigo:v}))} />
                      <Campo label="Empresa" value={diag.empresa} onChange={v => setDiag(d => ({...d, empresa:v}))} />
                      <Campo label="Puesto" value={diag.puesto} onChange={v => setDiag(d => ({...d, puesto:v}))} />
                      <Campo label="Área en donde labora" value={diag.area} onChange={v => setDiag(d => ({...d, area:v}))} />
                    </div>

                    <SeccionH titulo="Descripción del equipo" />
                    <Campo label="Código de Activo" value={diag.codigoActivo}
                      onChange={v => setDiag(d => ({...d, codigoActivo:v}))}
                      placeholder="Busca en inventario automáticamente" />

                    {invEncontrado && (
                      <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 mb-4 flex items-start gap-3">
                        <div className="w-8 h-8 rounded-lg bg-emerald-100 flex items-center justify-center shrink-0">
                          <svg className="w-4 h-4 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M20.25 7.5l-.625 10.632a2.25 2.25 0 01-2.247 2.118H6.622a2.25 2.25 0 01-2.247-2.118L3.75 7.5M10 11.25h4M3.375 7.5h17.25c.621 0 1.125-.504 1.125-1.125v-1.5c0-.621-.504-1.125-1.125-1.125H3.375c-.621 0-1.125.504-1.125 1.125v1.5c0 .621.504 1.125 1.125 1.125z" />
                          </svg>
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-bold text-emerald-800">Equipo encontrado en inventario</p>
                          <p className="text-xs text-emerald-700 mt-0.5">
                            {[invEncontrado.marca, invEncontrado.modelo].filter(Boolean).join(' ')}
                          </p>
                          <p className="text-xs text-emerald-600">
                            {[invEncontrado.tipo, invEncontrado.empresa].filter(Boolean).join(' · ')}
                          </p>
                          <div className="flex gap-2 mt-2.5">
                            <button type="button" onClick={autocompletar}
                              className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs rounded-lg px-3 py-1.5 font-semibold">
                              Autocompletar
                            </button>
                            <button type="button" onClick={() => setInvEncontrado(null)}
                              className="border border-emerald-300 text-emerald-700 text-xs rounded-lg px-3 py-1.5">
                              Ignorar
                            </button>
                          </div>
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
                      <Campo label="Equipo (tipo)" value={diag.equipo} onChange={v => setDiag(d => ({...d, equipo:v}))} placeholder="Laptop, Desktop..." />
                      <Campo label="Marca y Modelo" value={diag.marcaModelo} onChange={v => setDiag(d => ({...d, marcaModelo:v}))} placeholder="HP ProBook 450 G5" />
                      <Campo label="Procesador" value={diag.procesador} onChange={v => setDiag(d => ({...d, procesador:v}))} placeholder="Intel Core i5-8400" />
                      <Campo label="Memoria RAM" value={diag.memoriaRam} onChange={v => setDiag(d => ({...d, memoriaRam:v}))} placeholder="8 GB DDR4" />
                      <Campo label="Tarjeta Madre" value={diag.tarjetaMadre} onChange={v => setDiag(d => ({...d, tarjetaMadre:v}))} />
                      <Campo label="Sistema Operativo" value={diag.sistemaOperativo} onChange={v => setDiag(d => ({...d, sistemaOperativo:v}))} placeholder="Windows 10 Pro 64-bit" />
                      <Campo label="Disco Duro Usado" value={diag.discoUsado} onChange={v => setDiag(d => ({...d, discoUsado:v}))} placeholder="200 GB" />
                      <Campo label="Disco Duro Libre" value={diag.discoLibre} onChange={v => setDiag(d => ({...d, discoLibre:v}))} placeholder="300 GB" />
                    </div>

                    <SeccionH titulo="Diagnóstico" />
                    <CampoLineas label="Descripción de la Falla" value={diag.descripcionFalla} onChange={v => setDiag(d => ({...d, descripcionFalla:v}))} />
                    <CampoLineas label="Causa de la Falla" value={diag.causaFalla} onChange={v => setDiag(d => ({...d, causaFalla:v}))} />
                    <CampoLineas label="Solución" value={diag.solucion} onChange={v => setDiag(d => ({...d, solucion:v}))} />
                    <Campo label="Observaciones (Listar SW Licenciado)" value={diag.observaciones} onChange={v => setDiag(d => ({...d, observaciones:v}))} multiline />
                  </>
                )}

                {/* ── TAB BAJA ── */}
                {tab === 'baja' && (
                  <>
                    <SeccionH titulo="Datos del activo" />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
                      <Campo label="N° de Compañía" value={bajas.numCompania} onChange={v => setBajas(b => ({...b, numCompania:v}))} type="number" />
                      <Campo label="Fecha de Baja" value={bajas.fechaBaja} onChange={v => setBajas(b => ({...b, fechaBaja:v}))} type="date" />
                    </div>

                    <SeccionH titulo="Motivo de baja" />
                    <p className="text-xs text-slate-400 mb-2 italic">Selecciona solo un motivo</p>
                    <div className="flex flex-wrap gap-2 mb-4">
                      {[
                        ['motivoFuncionalidad', 'Funcionalidad'],
                        ['motivoDeterioro',     'Deterioro'],
                        ['motivoVenta',         'Venta'],
                        ['motivoRobo',          'Robo'],
                        ['motivoCatastrofe',    'Catástrofe natural'],
                        ['motivoMalUso',        'Mal uso'],
                      ].map(([campo, etiqueta]) => (
                        <button type="button" key={campo}
                          onClick={() => setBajas(b => ({
                            ...b,
                            motivoFuncionalidad: false, motivoDeterioro: false, motivoVenta: false,
                            motivoRobo: false, motivoCatastrofe: false, motivoMalUso: false,
                            [campo]: true,
                          }))}
                          className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold border transition-all ${
                            bajas[campo]
                              ? 'border-indigo-700 bg-indigo-700 text-white shadow-sm'
                              : 'border-slate-300 text-slate-700 hover:border-indigo-500 hover:text-indigo-800 bg-white'
                          }`}>
                          <span className={`w-3 h-3 rounded-full border-2 shrink-0 ${
                            bajas[campo] ? 'border-white bg-white/40' : 'border-slate-400'
                          }`} />
                          {etiqueta}
                        </button>
                      ))}
                    </div>

                    <SeccionH titulo="Procede cobro" />
                    <div className="flex gap-6 mb-4 bg-slate-100 border border-slate-300 rounded-xl p-4">
                      {[['SI','procedeSI'],['NO','procedeNO']].map(([lbl, key]) => (
                        <label key={key} className="flex items-center gap-2.5 cursor-pointer">
                          <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${bajas[key] ? 'border-indigo-600' : 'border-slate-300'}`}>
                            {bajas[key] && <div className="w-2 h-2 rounded-full bg-indigo-600" />}
                          </div>
                          <input type="radio" name="procede" checked={!!bajas[key]}
                            onChange={() => setBajas(b => ({...b, procedeSI: key==='procedeSI', procedeNO: key==='procedeNO'}))}
                            className="sr-only" />
                          <span className="text-sm text-slate-700 font-medium">{lbl}</span>
                        </label>
                      ))}
                    </div>
                    {bajas.procedeSI && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
                        <Campo label="Colaborador a cobrar"   value={bajas.colaboradorCobrar}  onChange={v => setBajas(b => ({...b, colaboradorCobrar:v}))} />
                        <Campo label="Código del colaborador" value={bajas.codigoColaborador}  onChange={v => setBajas(b => ({...b, codigoColaborador:v}))} />
                      </div>
                    )}

                    <SeccionH titulo="Estado del expediente" />
                    <div className="flex flex-wrap gap-2 mb-4">
                      {ESTADOS.slice(1).map(op => (
                        <button type="button" key={op}
                          onClick={() => setBajas(b => ({...b, estado: b.estado === op ? '' : op}))}
                          className={`rounded-xl px-4 py-2 text-xs font-semibold border transition-all ${
                            bajas.estado === op
                              ? 'border-indigo-700 bg-indigo-700 text-white shadow-sm'
                              : 'border-slate-300 text-slate-700 hover:border-indigo-500 hover:text-indigo-800 bg-white font-medium'
                          }`}>
                          {op}
                        </button>
                      ))}
                    </div>

                    <SeccionH titulo="Documentos que acompañan" />
                    <div className="grid grid-cols-2 gap-x-6 bg-slate-100 border border-slate-300 rounded-xl p-4">
                      <Check label="Denuncia en MP"       value={bajas.denunciaMP}         onChange={v => setBajas(b => ({...b, denunciaMP:v}))} />
                      <Check label="Reclamo de seguro"    value={bajas.reclamoSeguro}      onChange={v => setBajas(b => ({...b, reclamoSeguro:v}))} />
                      <Check label="Acta notarial"        value={bajas.actaNotarial}       onChange={v => setBajas(b => ({...b, actaNotarial:v}))} />
                      <Check label="Factura por venta"    value={bajas.facturaVenta}       onChange={v => setBajas(b => ({...b, facturaVenta:v}))} />
                      <Check label="Diagnóstico técnico"  value={bajas.diagnosticoTecnico} onChange={v => setBajas(b => ({...b, diagnosticoTecnico:v}))} />
                      <Check label="Fotografía"           value={bajas.fotografia}         onChange={v => setBajas(b => ({...b, fotografia:v}))} />
                    </div>
                  </>
                )}

                {/* ── TAB FOTOS ── */}
                {tab === 'fotos' && (
                  <>
                    <p className="text-xs text-slate-500 mb-4 bg-blue-50 border border-blue-100 rounded-xl px-3 py-2.5">
                      Las fotos se guardarán junto al reporte y aparecerán en la hoja FOTOS del Excel descargado.
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <FotoInput label="Foto 1" valor={fotos.foto1} onChange={v => setFotos(f => ({...f, foto1: v}))} />
                      <FotoInput label="Foto 2" valor={fotos.foto2} onChange={v => setFotos(f => ({...f, foto2: v}))} />
                    </div>
                  </>
                )}

                {tab === 'firma' && (
                  <FirmaCanvas firma={firma} onChange={setFirma} />
                )}
              </div>

              {errModal && (
                <div className="mx-6 mb-3 flex items-center gap-2 text-red-700 text-sm bg-red-50 border border-red-200 rounded-xl px-4 py-2.5">
                  <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
                  </svg>
                  {errModal}
                </div>
              )}

              <div className="flex gap-3 px-6 py-4 border-t border-slate-200 bg-slate-50 rounded-b-2xl">
                {tab === 'diagnostico' && <>
                  <button type="button" onClick={() => setModal(false)}
                    className="flex-1 border border-slate-300 text-slate-700 rounded-xl py-2.5 text-sm font-semibold hover:bg-slate-100">
                    Cancelar
                  </button>
                  <button type="button" onClick={() => setTab('baja')}
                    className="flex-1 bg-indigo-700 hover:bg-indigo-600 text-white rounded-xl py-2.5 text-sm font-bold shadow-sm">
                    Siguiente →
                  </button>
                </>}
                {tab === 'baja' && <>
                  <button type="button" onClick={() => setTab('diagnostico')}
                    className="flex-1 border border-slate-300 text-slate-700 rounded-xl py-2.5 text-sm font-semibold hover:bg-slate-100">
                    ← Anterior
                  </button>
                  <button type="button" onClick={() => setTab('fotos')}
                    className="flex-1 bg-indigo-700 hover:bg-indigo-600 text-white rounded-xl py-2.5 text-sm font-bold shadow-sm">
                    Siguiente →
                  </button>
                </>}
                {tab === 'fotos' && <>
                  <button type="button" onClick={() => setTab('baja')}
                    className="flex-1 border border-slate-300 text-slate-700 rounded-xl py-2.5 text-sm font-semibold hover:bg-slate-100">
                    ← Anterior
                  </button>
                  <button type="button" onClick={() => setTab('firma')}
                    className="flex-1 bg-indigo-700 hover:bg-indigo-600 text-white rounded-xl py-2.5 text-sm font-bold shadow-sm">
                    Siguiente →
                  </button>
                </>}
                {tab === 'firma' && <>
                  <button type="button" onClick={() => setTab('fotos')}
                    className="flex-1 border border-slate-300 text-slate-700 rounded-xl py-2.5 text-sm font-semibold hover:bg-slate-100">
                    ← Anterior
                  </button>
                  <button type="submit" disabled={guardando}
                    className="flex-1 bg-indigo-700 hover:bg-indigo-600 disabled:opacity-60 text-white rounded-xl py-2.5 text-sm font-bold shadow-sm flex items-center justify-center gap-2">
                    {guardando ? (
                      <>
                        <svg className="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
                        </svg>
                        Guardando...
                      </>
                    ) : modoEdicion ? 'Guardar cambios' : 'Guardar baja'}
                  </button>
                </>}
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Modal detalle de baja ── */}
      {seleccion && (
        <ModalDetalleBaja
          r={seleccion}
          onCerrar={() => setSeleccion(null)}
          esSupervisor={esSupervisor}
          onCambiarEstado={cambiarEstado}
          actualizando={actualizando}
          onAbrirPDF={r => abrirPDF(r.diagnostico, r.bajas, r.fotos, r.bajas?.firma)}
          onDescargarExcel={r => descargarExcel(r.diagnostico, r.bajas, r.fotos)}
          srcFoto={srcFoto}
          onEditar={abrirEdicion}
        />
      )}
      </div>
    </div>
  );
}
