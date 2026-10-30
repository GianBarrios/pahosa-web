'use client';
import { useEffect, useRef, useState, useCallback } from 'react';
import { supabase } from '../../../lib/supabase';

const ACCENT = '#0a0a0a';
const INK    = '#fafafa';
// Display canvas a 4× el cuadro del PDF (130×100 pt → 520×400 px)
const CVS_W = 520;
const CVS_H = 400;

const MODELOS_PREDEFINIDOS = [
  { key: 'laptop',              label: 'Laptop',              src: '/equipos/laptop.png' },
  { key: 'desktop',             label: 'Desktop',             src: '/equipos/desktop.png' },
  { key: 'impresora_multifunc', label: 'Imp. Multifuncional', src: '/equipos/impresora_multifuncional.png' },
  { key: 'impresora_termica',   label: 'Imp. Térmica',        src: '/equipos/impresora_termica.png' },
  { key: 'tablet_samsung',      label: 'Tablet Samsung',      src: '/equipos/tablet_samsung.png' },
  { key: 'telefono_ip',         label: 'Teléfono IP',         src: '/equipos/telefono_ip.png' },
  { key: 'amplificador',        label: 'Amplificador',        src: '/equipos/amplificador.png' },
  { key: 'starlink',            label: 'Starlink',            src: '/equipos/starlink.png' },
];

/* ── Canvas recortador ──────────────────────────────────────────────────── */
function Recortador({ onExportado }) {
  const canvasRef = useRef(null);
  const imgRef    = useRef(null);
  const dragging  = useRef(false);
  const lastMouse = useRef({ x: 0, y: 0 });

  const [imgCargada, setImgCargada] = useState(false);
  const [scale,  setScale]  = useState(1);
  const [minScale, setMinScale] = useState(0.05);
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  const dibujar = useCallback((sc, off) => {
    const canvas = canvasRef.current;
    const img    = imgRef.current;
    if (!canvas || !img) return;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, CVS_W, CVS_H);
    const w = img.naturalWidth  * sc;
    const h = img.naturalHeight * sc;
    // El offset se limita para que la imagen siempre cubra todo el lienzo
    // (nunca debe quedar un margen transparente/vacío alrededor).
    const maxOffX = Math.max(0, (w - CVS_W) / 2);
    const maxOffY = Math.max(0, (h - CVS_H) / 2);
    const offX = Math.min(maxOffX, Math.max(-maxOffX, off.x));
    const offY = Math.min(maxOffY, Math.max(-maxOffY, off.y));
    const x = (CVS_W - w) / 2 + offX;
    const y = (CVS_H - h) / 2 + offY;
    ctx.drawImage(img, x, y, w, h);
  }, []);

  useEffect(() => { dibujar(scale, offset); }, [scale, offset, dibujar]);

  function cargarImagen(file) {
    if (!file || !file.type.startsWith('image/')) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      imgRef.current = img;
      const scX = CVS_W / img.naturalWidth;
      const scY = CVS_H / img.naturalHeight;
      const autoScale = Math.max(scX, scY);
      setMinScale(autoScale);
      setScale(autoScale);
      setOffset({ x: 0, y: 0 });
      setImgCargada(true);
      URL.revokeObjectURL(url);
    };
    img.src = url;
  }

  function onMouseDown(e) {
    dragging.current = true;
    lastMouse.current = { x: e.clientX, y: e.clientY };
    e.currentTarget.style.cursor = 'grabbing';
  }
  function onMouseMove(e) {
    if (!dragging.current) return;
    const dx = e.clientX - lastMouse.current.x;
    const dy = e.clientY - lastMouse.current.y;
    lastMouse.current = { x: e.clientX, y: e.clientY };
    setOffset(p => ({ x: p.x + dx, y: p.y + dy }));
  }
  function onMouseUp(e) {
    dragging.current = false;
    e.currentTarget.style.cursor = 'grab';
  }

  function onWheel(e) {
    e.preventDefault();
    setScale(s => Math.max(minScale, Math.min(10, s * (1 - e.deltaY * 0.001))));
  }

  function resetear() {
    const img = imgRef.current;
    if (!img) return;
    const scX = CVS_W / img.naturalWidth;
    const scY = CVS_H / img.naturalHeight;
    setScale(Math.max(scX, scY));
    setOffset({ x: 0, y: 0 });
  }

  function exportar() {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    // Exportar al doble del tamaño PDF (260×200) para mejor calidad
    const out = document.createElement('canvas');
    out.width = 260; out.height = 200;
    const outCtx = out.getContext('2d');
    outCtx.clearRect(0, 0, 260, 200);
    outCtx.drawImage(canvas, 0, 0, 260, 200);
    return out.toDataURL('image/png');
  }

  if (!imgCargada) {
    return (
      <label className="flex flex-col items-center justify-center w-full border-2 border-dashed border-[#e5e5e5] rounded-[18px] cursor-pointer hover:border-[#f5f5f5] transition-colors bg-[#f5f5f5]"
        style={{ aspectRatio: '13/10' }}>
        <input type="file" accept="image/*" className="sr-only"
          onChange={e => cargarImagen(e.target.files?.[0])} />
        <svg className="w-10 h-10 text-[#e5e5e5] mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 001.5-1.5V6a1.5 1.5 0 00-1.5-1.5H3.75A1.5 1.5 0 002.25 6v12a1.5 1.5 0 001.5 1.5zm10.5-11.25h.008v.008h-.008V8.25zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z" />
        </svg>
        <p className="text-sm font-semibold text-[#737373]">Clic para seleccionar imagen</p>
        <p className="text-xs text-[#737373] mt-1">PNG, JPG, WEBP — cualquier tamaño</p>
        <p className="text-xs font-bold mt-2" style={{ color: ACCENT }}>El recuadro tiene la proporción exacta del PDF (13:10)</p>
      </label>
    );
  }

  return (
    <div className="space-y-3">
      {/* Canvas */}
      <div className="relative rounded-[24px] overflow-hidden border-2 shadow-md" style={{ borderColor: ACCENT }}>
        <div className="absolute top-2 left-2 z-10 text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: ACCENT + 'CC', color: INK }}>
          Vista previa PDF — 130×100 pt
        </div>
        <canvas ref={canvasRef} width={CVS_W} height={CVS_H}
          style={{
            display: 'block', width: '100%', cursor: 'grab',
            backgroundImage:
              'linear-gradient(45deg, #e2e8f0 25%, transparent 25%), linear-gradient(-45deg, #e2e8f0 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #e2e8f0 75%), linear-gradient(-45deg, transparent 75%, #e2e8f0 75%)',
            backgroundSize: '20px 20px',
            backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px',
          }}
          onMouseDown={onMouseDown} onMouseMove={onMouseMove}
          onMouseUp={onMouseUp} onMouseLeave={onMouseUp}
          onWheel={onWheel} />
      </div>

      {/* Zoom slider */}
      <div className="flex items-center gap-3 bg-[#f5f5f5] rounded-[18px] p-3 border border-[#e5e5e5]">
        <svg className="w-4 h-4 text-[#737373] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 15.803a7.5 7.5 0 0010.607 0z"/>
        </svg>
        <input type="range" min={minScale} max="10" step="0.01"
          value={scale}
          onChange={e => setScale(parseFloat(e.target.value))}
          className="flex-1 accent-[#f5f5f5]" />
        <span className="text-xs font-mono text-[#171717] w-12 text-right shrink-0">
          {(scale * 100).toFixed(0)}%
        </span>
      </div>

      <div className="flex gap-2">
        <button type="button" onClick={resetear}
          className="flex-1 text-xs font-semibold border border-[#e5e5e5] rounded-[18px] py-2 hover:bg-[#f5f5f5] text-[#171717] transition-colors">
          ↺ Ajuste automático
        </button>
        <label className="flex-1 text-center text-xs font-semibold border rounded-[18px] py-2 cursor-pointer transition-colors"
          style={{ borderColor: ACCENT + '66', color: ACCENT }}>
          📂 Cambiar imagen
          <input type="file" accept="image/*" className="sr-only"
            onChange={e => { setImgCargada(false); setTimeout(() => cargarImagen(e.target.files?.[0]), 50); }} />
        </label>
      </div>

      <p className="text-[11px] text-[#737373] text-center">
        Arrastra para reposicionar · Rueda del ratón o deslizador para zoom
      </p>

      <button type="button" onClick={() => onExportado(exportar())}
        className="w-full font-bold rounded-[18px] py-3 text-sm"
        style={{ background: ACCENT, color: INK }}>
        ✓ Usar esta imagen
      </button>
    </div>
  );
}

/* ── Modal nuevo modelo ──────────────────────────────────────────────────── */
function ModalNuevoModelo({ visible, onClose, onGuardado }) {
  const [label,     setLabel]     = useState('');
  const [imagenB64, setImagenB64] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const [error,     setError]     = useState('');

  useEffect(() => {
    if (!visible) { setLabel(''); setImagenB64(null); setError(''); }
  }, [visible]);

  async function guardar() {
    if (!label.trim()) { setError('El nombre es obligatorio.'); return; }
    if (!imagenB64)    { setError('Debes ajustar la imagen.'); return; }
    setGuardando(true); setError('');
    try {
      const { error: err } = await supabase.from('modelos_equipo').insert({
        label:  label.trim().toUpperCase(),
        imagen: imagenB64,
      });
      if (err) throw err;
      onGuardado();
    } catch (err) { setError(err.message); }
    finally { setGuardando(false); }
  }

  if (!visible) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-end bg-black/40 backdrop-blur-sm">
      <div className="w-full max-w-lg bg-white h-full overflow-y-auto shadow-2xl flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 sticky top-0 z-10"
          style={{ background: ACCENT }}>
          <div>
            <h2 className="text-base font-bold" style={{ color: INK }}>🖼 Nuevo modelo de equipo</h2>
            <p className="text-xs mt-0.5" style={{ color: INK, opacity: 0.7 }}>Imagen para el PDF de entrega (130×100 pt)</p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-[18px] hover:bg-black/5" style={{ color: INK, opacity: 0.7 }}>
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12"/>
            </svg>
          </button>
        </div>

        <div className="flex-1 p-6 space-y-5">
          {error && (
            <p className="text-xs text-[#e7000b] bg-[#fee2e2] border border-[#e7000b] rounded-[18px] px-3 py-2">{error}</p>
          )}

          {/* Nombre */}
          <div>
            <label className="block text-xs font-semibold text-[#171717] mb-1.5">📛 Nombre del modelo *</label>
            <input
              type="text"
              value={label}
              onChange={e => setLabel(e.target.value.toUpperCase())}
              autoCapitalize="characters"
              placeholder="Ej: DELL LATITUDE 5540"
              className="w-full border border-[#e5e5e5] rounded-[18px] px-3.5 py-2.5 text-sm bg-white focus:border-[#f5f5f5] focus:outline-none"
            />
          </div>

          {/* Imagen */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="block text-xs font-semibold text-[#171717]">🖼 Imagen del equipo *</label>
              {imagenB64 && (
                <span className="text-[10px] bg-[#f5f5f5] text-[#0a0a0a] font-bold px-2 py-0.5 rounded-full">✓ Imagen lista</span>
              )}
            </div>

            {imagenB64 ? (
              <div className="space-y-2">
                <div className="border-2 border-[#171717] rounded-[24px] overflow-hidden">
                  <div className="bg-[#0a0a0a] px-3 py-1.5">
                    <p className="text-white text-[10px] font-bold">Vista previa — así se verá en el PDF de entrega</p>
                  </div>
                  <div className="p-4 bg-white flex justify-center items-center">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={imagenB64} alt="preview"
                      style={{ width: 260, height: 200, objectFit: 'contain', border: '1px solid #e2e8f0', borderRadius: 6 }} />
                  </div>
                </div>
                <button type="button" onClick={() => setImagenB64(null)}
                  className="w-full text-xs font-semibold border rounded-[18px] py-2 transition-colors"
                  style={{ borderColor: ACCENT + '66', color: ACCENT }}>
                  ✏️ Volver a ajustar imagen
                </button>
              </div>
            ) : (
              <div className="border border-[#e5e5e5] rounded-[18px] p-4 bg-[#f5f5f5]">
                <Recortador onExportado={b64 => { setImagenB64(b64); setError(''); }} />
              </div>
            )}
          </div>
        </div>

        <div className="sticky bottom-0 bg-white border-t border-[#e5e5e5] px-6 py-4">
          <button type="button"
            disabled={guardando || !label.trim() || !imagenB64}
            onClick={guardar}
            className="w-full font-bold rounded-[18px] py-3 text-sm disabled:opacity-40 transition-opacity"
            style={{ background: ACCENT, color: INK }}>
            {guardando ? 'Guardando...' : '🖼 Guardar modelo'}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ── Tarjeta modelo ──────────────────────────────────────────────────────── */
function TarjetaModelo({ modelo, onEliminar, predefinido }) {
  const [cargada, setCargada] = useState(false);
  const src = modelo.src || modelo.imagen;

  return (
    <div className={`bg-white rounded-[24px] border overflow-hidden hover:shadow-md transition-shadow ${
      predefinido ? 'border-[#e5e5e5]' : 'border-[#f5f5f5] shadow-sm'
    }`}>
      <div className="h-1" style={{ background: predefinido ? '#cbd5e1' : ACCENT }} />
      <div className="p-3">
        <div className="relative mb-2 rounded-[24px] overflow-hidden bg-white flex items-center justify-center"
          style={{ aspectRatio: '13/10' }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt={modelo.label}
            style={{ width: '100%', height: '100%', objectFit: 'contain', padding: 6 }}
            onLoad={() => setCargada(true)} />
          {!cargada && (
            <div className="absolute inset-0 flex items-center justify-center bg-white">
              <svg className="w-5 h-5 animate-spin text-[#e5e5e5]" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
              </svg>
            </div>
          )}
        </div>
        <p className="text-xs font-bold text-[#0a0a0a] truncate leading-tight">{modelo.label}</p>
        {predefinido ? (
          <p className="text-[10px] text-[#737373] mt-0.5">Predefinido</p>
        ) : (
          <div className="flex items-center justify-between mt-1">
            <p className="text-[10px] font-medium" style={{ color: ACCENT }}>Personalizado</p>
            <button onClick={() => onEliminar(modelo.id)}
              className="text-[10px] text-[#e7000b] hover:text-[#e7000b] font-semibold">
              Eliminar
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/* ── Página principal ────────────────────────────────────────────────────── */
export default function ModelosPage() {
  const [custom,    setCustom]   = useState([]);
  const [cargando,  setCargando] = useState(true);
  const [modal,     setModal]    = useState(false);
  const [busqueda,  setBusqueda] = useState('');
  const [tab,       setTab]      = useState('todos');

  const cargar = useCallback(async () => {
    setCargando(true);
    const { data } = await supabase.from('modelos_equipo').select('id, label, imagen, created_at')
      .order('created_at', { ascending: false });
    setCustom(data || []);
    setCargando(false);
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  async function eliminar(id) {
    if (!confirm('¿Eliminar este modelo personalizado?')) return;
    await supabase.from('modelos_equipo').delete().eq('id', id);
    cargar();
  }

  const q = busqueda.toLowerCase();
  const predFiltrados    = MODELOS_PREDEFINIDOS.filter(m => !q || m.label.toLowerCase().includes(q));
  const customFiltrados  = custom.filter(m => !q || m.label.toLowerCase().includes(q));

  const verPred   = tab !== 'personalizados';
  const verCustom = tab !== 'predefinidos';

  return (
    <div className="p-4 sm:p-6 space-y-4 bg-[#f5f5f5] min-h-full">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-black text-[#0a0a0a]">🖼 Modelos de Equipo</h1>
          <p className="text-xs text-[#737373] mt-0.5">Catálogo de imágenes para el PDF de entrega</p>
        </div>
        <button onClick={() => setModal(true)}
          className="flex items-center gap-2 text-sm font-bold rounded-[18px] px-4 py-2.5 shadow-sm"
          style={{ background: ACCENT, color: INK }}>
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15"/>
          </svg>
          Nuevo modelo
        </button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-3 gap-3">
        <div className="bg-white border border-[#e5e5e5] rounded-[24px] p-4 text-center shadow-sm">
          <p className="text-2xl font-black text-[#0a0a0a]">{MODELOS_PREDEFINIDOS.length + custom.length}</p>
          <p className="text-xs text-[#737373] mt-0.5">Total</p>
        </div>
        <div className="bg-[#f5f5f5] border border-[#e5e5e5] rounded-[24px] p-4 text-center shadow-sm">
          <p className="text-2xl font-black text-[#171717]">{MODELOS_PREDEFINIDOS.length}</p>
          <p className="text-xs text-[#737373] mt-0.5">Predefinidos</p>
        </div>
        <div className="rounded-[24px] p-4 text-center shadow-sm border" style={{ background: '#F5F3FF', borderColor: '#DDD6FE' }}>
          <p className="text-2xl font-black" style={{ color: ACCENT }}>{custom.length}</p>
          <p className="text-xs mt-0.5" style={{ color: ACCENT }}>Personalizados</p>
        </div>
      </div>

      {/* Info */}
      <div className="bg-[#f5f5f5] border border-[#f5f5f5] rounded-[18px] px-4 py-3 flex gap-3 items-start">
        <span className="text-[#f5f5f5] text-base mt-0.5">ℹ</span>
        <div>
          <p className="text-xs font-bold text-[#0a0a0a]">¿Cómo funciona?</p>
          <p className="text-xs text-[#0a0a0a] mt-0.5">
            Agrega modelos con sus imágenes recortadas. Al crear una entrega podrás seleccionar el modelo
            y la imagen aparecerá en el cuadro del PDF (<strong>130×100 pt</strong>).
            La herramienta de recorte muestra exactamente esa proporción para que ajustes la imagen perfectamente.
          </p>
        </div>
      </div>

      {/* Filtros */}
      <div className="bg-white border border-[#e5e5e5] rounded-[24px] p-4 shadow-sm space-y-3">
        <div className="relative">
          <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#737373]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 15.803a7.5 7.5 0 0010.607 0z"/>
          </svg>
          <input type="text" placeholder="Buscar modelo..." value={busqueda}
            onChange={e => setBusqueda(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 border border-[#e5e5e5] rounded-[18px] text-sm bg-white focus:outline-none" />
        </div>
        <div className="flex gap-2 flex-wrap">
          {[['todos', 'Todos'], ['predefinidos', 'Predefinidos'], ['personalizados', 'Personalizados']].map(([val, lbl]) => (
            <button key={val} onClick={() => setTab(val)}
              className={`px-3 py-1.5 rounded-[18px] text-xs font-bold border transition-all ${
                tab === val ? 'border-transparent' : 'bg-[#f5f5f5] text-[#171717] border-[#e5e5e5] hover:border-[#e5e5e5]'
              }`}
              style={tab === val ? { background: ACCENT, color: INK } : {}}>
              {lbl}
            </button>
          ))}
        </div>
      </div>

      {cargando ? (
        <div className="flex justify-center py-20">
          <svg className="w-8 h-8 animate-spin" style={{ color: ACCENT }} viewBox="0 0 24 24" fill="none">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
          </svg>
        </div>
      ) : (
        <div className="space-y-6">
          {verCustom && customFiltrados.length > 0 && (
            <div>
              <p className="text-[11px] font-bold text-[#737373] uppercase tracking-wider mb-3 px-1">
                Personalizados ({customFiltrados.length})
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">
                {customFiltrados.map(m => (
                  <TarjetaModelo key={m.id} modelo={m} onEliminar={eliminar} predefinido={false} />
                ))}
              </div>
            </div>
          )}

          {verPred && predFiltrados.length > 0 && (
            <div>
              <p className="text-[11px] font-bold text-[#737373] uppercase tracking-wider mb-3 px-1">
                Predefinidos ({predFiltrados.length})
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">
                {predFiltrados.map(m => (
                  <TarjetaModelo key={m.key} modelo={m} predefinido={true} />
                ))}
              </div>
            </div>
          )}

          {predFiltrados.length === 0 && customFiltrados.length === 0 && (
            <div className="bg-white rounded-[24px] border border-[#e5e5e5] shadow-sm py-20 text-center">
              <p className="text-4xl mb-3">🖼</p>
              <p className="text-[#171717] font-bold text-sm">Sin modelos</p>
              <p className="text-[#737373] text-xs mt-1">
                {busqueda ? 'Prueba con otro término' : 'Agrega el primer modelo personalizado'}
              </p>
            </div>
          )}
        </div>
      )}

      <ModalNuevoModelo visible={modal} onClose={() => setModal(false)}
        onGuardado={() => { setModal(false); cargar(); }} />
    </div>
  );
}
