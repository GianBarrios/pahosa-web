'use client';
// Campos de formulario que comparten Bajas, Eliminación de Información y Escalamientos.
import { useEffect, useId, useRef, useState } from 'react';
import { IoCheckmarkCircle } from 'react-icons/io5';
import { supabase } from '../../lib/supabase';
import { aLineas, aTexto, cambiarLinea, MAX_POR_LINEA } from '../../lib/textoEnLineas';
import { enListado } from '../../lib/catalogos';
import Ico from './Ico';

/* ── Componentes de formulario ── */
const CLS_CAMPO = "w-full border border-slate-300 rounded-xl px-3 py-2 text-sm text-slate-900 placeholder-slate-400 bg-white focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-100";

/* sugerencias: opciones que se ofrecen al escribir, sin obligar a usarlas */
export function Campo({ label, value, onChange, multiline, filas = 3, type = 'text', placeholder = '', inputMode, sugerencias }) {
  const id = useId();
  return (
    <div className="mb-3">
      <label htmlFor={id} className="block text-xs font-medium text-slate-600 mb-1.5">{label}</label>
      {multiline
        ? <textarea id={id} rows={filas} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} className={`${CLS_CAMPO} resize-none`} />
        : <input id={id} type={type} inputMode={inputMode} list={sugerencias && `${id}-l`} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} className={CLS_CAMPO} />
      }
      {sugerencias && <datalist id={`${id}-l`}>{sugerencias.map(s => <option key={s} value={s} />)}</datalist>}
    </div>
  );
}

/* Lista desplegable. Conserva un valor guardado aunque ya no esté en las opciones */
export function Selector({ label, value, onChange, opciones }) {
  const id = useId();
  return (
    <div className="mb-3">
      <label htmlFor={id} className="block text-xs font-medium text-slate-600 mb-1.5">{label}</label>
      <select id={id} value={value} onChange={e => onChange(e.target.value)} className={CLS_CAMPO}>
        <option value="">Seleccionar...</option>
        {value && !opciones.includes(value) && <option>{value}</option>}
        {opciones.map(o => <option key={o}>{o}</option>)}
      </select>
    </div>
  );
}

/* Se elige de un listado de Configuración (lib/catalogos.js). Conserva un dato antiguo que no esté
   en él y lo avisa. Si el listado está vacío deja escribir, para no bloquear el formulario.
   `libre` y `ayuda` son para una lista que depende de otro campo y puede estar vacía a propósito. */
export function CampoListado({ label, value, onChange, opciones, libre = !opciones.length, ayuda }) {
  if (libre) return <Campo label={label} value={value} onChange={onChange} />;
  const elegida = enListado(opciones, value);
  return (
    <div>
      <Selector label={label} value={elegida || value} onChange={onChange} opciones={opciones} />
      {value && !elegida && <p className="text-xs text-amber-700 -mt-1 mb-3">No está en el listado de Configuración. Elige una opción para actualizarlo.</p>}
      {!value && ayuda && <p className="text-xs text-slate-500 -mt-1 mb-3">{ayuda}</p>}
    </div>
  );
}

/* Texto que el formato imprime en renglones: un campo por renglón, con su límite.
   Guarda el mismo texto de siempre, con un salto de línea entre renglones. */
export function CampoLineas({ label, value, onChange }) {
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

/* Texto que el formato imprime en renglones de largo fijo (`limites`): un campo por renglón */
export function CampoRenglones({ label, value, onChange, limites }) {
  const refs   = useRef([]);
  const partes = String(value || '').split('\n');
  const lineas = limites.map((_, i) => partes[i] || '');

  function cambiar(i, texto) {
    const nuevas = [...lineas];
    const limpio = texto.replace(/\r?\n/g, ' ');
    const max    = limites[i];
    nuevas[i] = limpio.slice(0, max);
    // Lo que no cabe pasa al renglón siguiente si está vacío, cortando entre palabras
    if (limpio.length > max && i + 1 < limites.length && !lineas[i + 1]) {
      const espacio = limpio.lastIndexOf(' ', max);
      const corte   = espacio > 0 ? espacio : max;
      nuevas[i]     = limpio.slice(0, corte);
      nuevas[i + 1] = limpio.slice(corte).trimStart().slice(0, limites[i + 1]);
      refs.current[i + 1]?.focus();
    }
    onChange(nuevas.join('\n').replace(/\n+$/, ''));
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
              className="flex-1 min-w-0 py-2 text-sm text-slate-900 bg-transparent focus:outline-none" style={{ boxShadow: 'none' }} />
            <span className={`font-mono text-[11px] ${linea.length >= limites[i] ? 'text-amber-600' : 'text-slate-400'}`}>{linea.length}/{limites[i]}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function Check({ label, value, onChange }) {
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

export function SeccionH({ titulo }) {
  return (
    <div className="sec-form sm:col-span-2">
      <span>{titulo}</span>
    </div>
  );
}

/* ── Canvas de firma digital ──────────────────────────────────────────────── */
export function FirmaCanvas({ firma, onChange }) {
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
    ctx.strokeStyle = '#14181d';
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
    ctx.strokeStyle = '#14181d';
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
    ctx.strokeStyle = '#14181d';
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
          <p className="text-[11px] text-slate-400 px-2 pt-1.5">Vista previa</p>
          <img src={firma} alt="Firma" className="w-full max-h-24 object-contain px-2 pb-2" />
        </div>
      )}
    </div>
  );
}

/* ── Firmas de varias personas: se elige quién firma y cada una usa su recuadro ── */
export function PanelFirmas({ firmantes, firmas, nombres, onFirma, onNombre, nota }) {
  const [quien, setQuien] = useState(firmantes[0].key);
  const actual = firmantes.find(f => f.key === quien);
  return (
    <>
      <p className="text-xs text-slate-500 mb-3">Puedes guardar sin firmas y agregarlas después con Editar. {nota}</p>
      <div role="radiogroup" aria-label="Quién firma" className={`grid ${firmantes.length === 2 ? 'grid-cols-2' : 'grid-cols-3'} gap-1.5 mb-4`}>
        {firmantes.map(({ key, label }) => (
          <button key={key} type="button" role="radio" aria-checked={quien === key} onClick={() => setQuien(key)}
            className={`flex items-center justify-center gap-1 px-1.5 py-2 border rounded-xl text-[13px] ${quien === key ? 'border-indigo-600 bg-indigo-50 text-indigo-700 font-medium' : 'border-slate-300 text-slate-700 hover:bg-slate-50'}`}>
            {label}{firmas[key] && <IoCheckmarkCircle aria-label="firmado" className="text-emerald-600 shrink-0" />}
          </button>
        ))}
      </div>
      <SeccionH titulo={actual.titulo} />
      <Campo label="Nombre" value={nombres[quien]} onChange={v => onNombre(quien, v)} />
      <FirmaCanvas key={quien} firma={firmas[quien] || null} onChange={v => onFirma(quien, v)} />
    </>
  );
}

export function FotoInput({ label, valor, onChange }) {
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
            <span className="absolute top-1 left-1 bg-indigo-600 text-white text-[11px] font-bold rounded px-2 py-0.5 shadow">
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
