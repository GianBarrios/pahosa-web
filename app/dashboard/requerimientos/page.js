'use client';
import { useEffect, useState, useCallback, useRef } from 'react';
import { supabase } from '../../../lib/supabase';

const ACCENT       = '#0a0a0a';
const TONER_ACCENT = '#404040';
const CATALOGO_ACCENT = '#171717';
const INK = '#fafafa';

/* ── Helpers ──────────────────────────────────────────────────────────────── */
function fmtFecha(str) {
  if (!str) return '—';
  const [y, mo, d] = str.split('-').map(Number);
  if (isNaN(y)) return str;
  return new Date(y, mo - 1, d).toLocaleDateString('es-CR', {
    day: 'numeric', month: 'short', year: 'numeric',
  });
}
function fechaHoy() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}

/* ── UI primitivos ────────────────────────────────────────────────────────── */
function Spinner() {
  return (
    <div className="flex justify-center py-20">
      <svg className="w-8 h-8 animate-spin text-[#0a0a0a]" viewBox="0 0 24 24" fill="none">
        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
      </svg>
    </div>
  );
}

function Fila({ label, valor }) {
  if (!valor) return null;
  return (
    <div className="flex gap-2">
      <span className="text-[11px] font-bold text-[#737373] w-32 shrink-0">{label}</span>
      <span className="text-xs font-semibold text-[#0a0a0a] flex-1">{valor}</span>
    </div>
  );
}

function SecPanel({ titulo }) {
  return <p className="text-[10px] font-bold text-[#737373] uppercase tracking-wide mb-2 mt-1">{titulo}</p>;
}

function Label({ children, optional }) {
  return (
    <label className="block text-xs font-semibold text-[#171717] mb-1">
      {children}{optional && <span className="text-[#737373] font-normal ml-1">(opcional)</span>}
    </label>
  );
}

const inputCls = 'w-full border border-[#e5e5e5] rounded-[18px] px-3 py-2 text-sm bg-white focus:border-[#171717] focus:outline-none';
const inputPurpleCls = 'w-full border border-[#e5e5e5] rounded-[18px] px-3 py-2 text-sm bg-white focus:border-[#f5f5f5] focus:outline-none';

/* ── Combobox de artículos del catálogo ───────────────────────────────────── */
function ArticuloCombobox({ articulos, value, onChange }) {
  const [texto, setTexto]   = useState('');
  const [open, setOpen]     = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    setTexto(value ? `${value.codigo} — ${value.nombre}` : '');
  }, [value]);

  useEffect(() => {
    function click(e) { if (ref.current && !ref.current.contains(e.target)) setOpen(false); }
    document.addEventListener('mousedown', click);
    return () => document.removeEventListener('mousedown', click);
  }, []);

  const filtrados = texto.length > 0 && !value
    ? articulos.filter(a =>
        a.nombre.toLowerCase().includes(texto.toLowerCase()) ||
        a.codigo.toLowerCase().includes(texto.toLowerCase())
      ).slice(0, 6)
    : [];

  return (
    <div className="relative" ref={ref}>
      <input className={inputCls + (value ? ' border-[#171717]' : '')}
        value={texto} placeholder="Buscar artículo por nombre o código..."
        onChange={e => { setTexto(e.target.value); if (value) onChange(null); setOpen(true); }}
        onFocus={() => setOpen(true)} />
      {open && filtrados.length > 0 && (
        <div className="absolute z-50 mt-1 w-full bg-white border border-[#e5e5e5] rounded-[24px] shadow-lg max-h-48 overflow-y-auto">
          {filtrados.map(a => (
            <button key={a.id} type="button"
              onClick={() => { onChange(a); setTexto(`${a.codigo} — ${a.nombre}`); setOpen(false); }}
              className="w-full text-left px-3 py-2.5 text-sm hover:bg-[#f5f5f5] border-b border-[#e5e5e5] last:border-0">
              <span className="font-bold text-[#0a0a0a] mr-2">#{a.codigo}</span>
              <span className="text-[#0a0a0a]">{a.nombre}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ── Combobox de impresoras ───────────────────────────────────────────────── */
function ImpressoraCombobox({ impresoras, value, onChange }) {
  const [texto, setTexto] = useState('');
  const [open, setOpen]   = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    setTexto(value ? `${value.modelo || 'Sin modelo'} — Activo: ${value.activo || '—'}` : '');
  }, [value]);

  useEffect(() => {
    function click(e) { if (ref.current && !ref.current.contains(e.target)) setOpen(false); }
    document.addEventListener('mousedown', click);
    return () => document.removeEventListener('mousedown', click);
  }, []);

  const filtrados = texto.length > 0 && !value
    ? impresoras.filter(a =>
        (a.modelo || '').toLowerCase().includes(texto.toLowerCase()) ||
        String(a.activo || '').toLowerCase().includes(texto.toLowerCase())
      ).slice(0, 6)
    : [];

  return (
    <div className="relative" ref={ref}>
      <input className={inputPurpleCls + (value ? ' border-[#f5f5f5]' : '')}
        value={texto} placeholder="Buscar por modelo o código de activo..."
        onChange={e => { setTexto(e.target.value); if (value) onChange(null); setOpen(true); }}
        onFocus={() => setOpen(true)} />
      {open && filtrados.length > 0 && (
        <div className="absolute z-50 mt-1 w-full bg-white border border-[#e5e5e5] rounded-[24px] shadow-lg max-h-48 overflow-y-auto">
          {filtrados.map(a => (
            <button key={a.id} type="button"
              onClick={() => { onChange(a); setTexto(`${a.modelo || 'Sin modelo'} — Activo: ${a.activo || '—'}`); setOpen(false); }}
              className="w-full text-left px-3 py-2.5 text-sm hover:bg-[#f5f5f5] border-b border-[#e5e5e5] last:border-0">
              <span className="font-bold text-[#0a0a0a] mr-2">#{a.activo || '—'}</span>
              <span className="text-[#0a0a0a]">{a.modelo || 'Sin modelo'}</span>
              {a.empresa && <span className="text-[#737373] text-xs ml-2">{a.empresa}</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ══════════════════════════════════════════════════════
   MÓDULO EQUIPO DE COMPUTACIÓN
══════════════════════════════════════════════════════ */

/* ── Panel: nueva solicitud de equipo ────────────────────────────────────── */
function PanelNuevoEquipo({ visible, onClose, onGuardado }) {
  const [fecha,          setFecha]          = useState('');
  const [nombreAutoriza, setNombreAutoriza] = useState('');
  const [items,          setItems]          = useState([itemVacio()]);
  const [articulos,      setArticulos]      = useState([]);
  const [guardando,      setGuardando]      = useState(false);
  const [error,          setError]          = useState('');

  function itemVacio() {
    return { _id: Math.random(), articulo: null, nombre_responsable: '', codigo_responsable: '', unidad_negocio: '' };
  }

  useEffect(() => {
    if (!visible) return;
    setFecha(fechaHoy()); setNombreAutoriza(''); setItems([itemVacio()]); setError('');
    supabase.from('articulos').select('*').eq('estado', 'Activo').order('nombre')
      .then(({ data }) => setArticulos(data || []));
  }, [visible]);

  async function guardar() {
    if (!fecha) { setError('Selecciona la fecha.'); return; }
    for (let i = 0; i < items.length; i++) {
      if (!items[i].articulo)               { setError(`Selecciona el artículo ${i+1}.`); return; }
      if (!items[i].nombre_responsable.trim()) { setError(`Ingresa el responsable del artículo ${i+1}.`); return; }
    }
    setGuardando(true); setError('');
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const uid = session?.user?.id ?? null;
      const itemsGuardar = items.map(it => ({
        articulo_id:        it.articulo.id,
        codigo_articulo:    it.articulo.codigo,
        tipo:               it.articulo.nombre,
        nombre_responsable: it.nombre_responsable.trim().toUpperCase(),
        codigo_responsable: it.codigo_responsable.trim() || null,
        unidad_negocio:     it.unidad_negocio.trim().toUpperCase() || null,
        codigo_principal:   null,
        codigo_secundario:  null,
      }));
      const { error: err } = await supabase.from('requerimientos').insert({
        tecnico_id:         uid,
        fecha,
        tipo:               itemsGuardar.map(i => i.tipo).join(', '),
        items:              itemsGuardar,
        nombre_responsable: itemsGuardar[0].nombre_responsable,
        nombre_autoriza:    nombreAutoriza.trim().toUpperCase() || null,
        estado:             'pendiente',
      });
      if (err) throw err;
      onGuardado();
    } catch (e) { setError(e.message); }
    finally { setGuardando(false); }
  }

  if (!visible) return null;
  return (
    <div className="fixed inset-0 z-50 flex" onClick={onClose}>
      <div className="flex-1 bg-black/40 backdrop-blur-sm" />
      <div className="w-[480px] bg-white h-full shadow-2xl flex flex-col overflow-hidden" onClick={e => e.stopPropagation()}>
        <div className="p-4 flex items-start justify-between shrink-0" style={{ background: ACCENT }}>
          <div>
            <p className="font-black text-sm" style={{ color: INK }}>📋 Nueva Solicitud de Equipo</p>
            <p className="text-[11px] mt-0.5" style={{ color: INK, opacity: 0.7 }}>Requerimiento de artículos</p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-[18px] hover:bg-black/5" style={{ color: INK, opacity: 0.7 }}>
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12"/>
            </svg>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          <div>
            <Label>📅 Fecha de solicitud</Label>
            <input type="date" value={fecha} onChange={e => setFecha(e.target.value)} className={inputCls} />
          </div>
          <div>
            <Label optional>✅ Nombre de quien autoriza</Label>
            <input type="text" value={nombreAutoriza} onChange={e => setNombreAutoriza(e.target.value.toUpperCase())}
              placeholder="Nombre del autorizante" className={inputCls} />
          </div>

          <div className="border-t border-[#e5e5e5] pt-3">
            <p className="text-[10px] font-bold text-[#737373] uppercase tracking-wide mb-3">
              Artículos ({items.length})
            </p>
            <div className="space-y-4">
              {items.map((item, idx) => (
                <div key={item._id} className="border border-[#e5e5e5] rounded-[24px] overflow-hidden">
                  <div className="flex items-center gap-2 px-3 py-2 border-b border-[#e5e5e5]" style={{ background: '#f5f5f5' }}>
                    <span className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black shrink-0"
                      style={{ background: ACCENT, color: INK }}>{idx+1}</span>
                    <span className="text-xs font-bold text-[#0a0a0a] flex-1">Artículo {idx+1}</span>
                    {items.length > 1 && (
                      <button onClick={() => setItems(prev => prev.filter(i => i._id !== item._id))}
                        className="text-[#737373] hover:text-[#e7000b] text-sm">✕</button>
                    )}
                  </div>
                  <div className="p-3 space-y-3">
                    <div><Label>📦 Artículo</Label>
                      <ArticuloCombobox articulos={articulos} value={item.articulo}
                        onChange={art => setItems(prev => prev.map(i => i._id === item._id ? { ...i, articulo: art } : i))} />
                    </div>
                    <div><Label>👤 Nombre del responsable</Label>
                      <input className={inputCls} value={item.nombre_responsable}
                        onChange={e => setItems(prev => prev.map(i => i._id === item._id ? { ...i, nombre_responsable: e.target.value.toUpperCase() } : i))}
                        placeholder="Nombre completo" />
                    </div>
                    <div><Label optional>🔢 Código del responsable</Label>
                      <input className={inputCls} value={item.codigo_responsable}
                        onChange={e => setItems(prev => prev.map(i => i._id === item._id ? { ...i, codigo_responsable: e.target.value } : i))}
                        placeholder="Código del empleado" />
                    </div>
                    <div><Label optional>🏢 Unidad de negocio</Label>
                      <input className={inputCls} value={item.unidad_negocio}
                        onChange={e => setItems(prev => prev.map(i => i._id === item._id ? { ...i, unidad_negocio: e.target.value.toUpperCase() } : i))}
                        placeholder="Ej: TECNOLOGÍA, CONTABILIDAD..." />
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <button onClick={() => setItems(prev => [...prev, itemVacio()])}
              className="mt-3 w-full py-2 border-2 border-dashed border-[#171717] text-[#0a0a0a] hover:border-[#171717] hover:bg-[#f5f5f5] rounded-[18px] text-sm font-bold transition-colors">
              ＋ Agregar otro artículo
            </button>
          </div>
        </div>

        <div className="p-4 border-t border-[#e5e5e5] shrink-0 space-y-2">
          {error && <p className="text-xs text-[#e7000b] bg-[#fee2e2] border border-[#e7000b] rounded-[18px] px-3 py-2">{error}</p>}
          <button onClick={guardar} disabled={guardando}
            className="w-full py-3 rounded-[18px] text-sm font-bold disabled:opacity-40 transition-colors"
            style={{ background: ACCENT, color: INK }}>
            {guardando ? 'Guardando...' : '📋 Guardar requerimiento'}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ── Panel: detalle y completar equipo (con ModalActivos inline) ──────────── */
function PanelDetalleEquipo({ req, onClose, onActualizado }) {
  if (!req) return null;
  const [itemsActivos, setItemsActivos] = useState([]);
  const [numReq,       setNumReq]       = useState('');
  const [guardando,    setGuardando]    = useState(false);
  const [error,        setError]        = useState('');

  const completado = req.estado === 'completado';
  const items = req.items?.length ? req.items : (req.tipo ? [{ tipo: req.tipo }] : []);

  useEffect(() => {
    setNumReq(''); setError('');
    setItemsActivos(items.map(i => ({
      tipo:               i.tipo || i.nombre || 'Equipo',
      nombre_responsable: i.nombre_responsable || '',
      unidad_negocio:     i.unidad_negocio || '',
      principal:          '',
      secundario:         '',
    })));
  }, [req?.id]);

  async function guardarActivos() {
    setGuardando(true); setError('');
    try {
      const orig = req.items?.length ? req.items : [{ tipo: req.tipo || 'Equipo' }];
      const itemsSaved = orig.map((oi, idx) => ({
        ...oi,
        codigo_principal:  itemsActivos[idx]?.principal.trim()  || null,
        codigo_secundario: itemsActivos[idx]?.secundario.trim() || null,
      }));
      const primero = itemsSaved[0] || {};
      const { error: err } = await supabase.from('requerimientos').update({
        items:                    itemsSaved,
        codigo_activo_principal:  primero.codigo_principal  || null,
        codigo_activo_secundario: primero.codigo_secundario || null,
        numero_requerimiento:     numReq.trim() || null,
        estado:                   'completado',
      }).eq('id', req.id);
      if (err) throw err;
      onActualizado?.();
      onClose();
    } catch (e) { setError(e.message); }
    finally { setGuardando(false); }
  }

  function setItemField(idx, campo, val) {
    setItemsActivos(arr => arr.map((item, i) => i === idx ? { ...item, [campo]: val } : item));
  }

  return (
    <div className="fixed inset-0 z-50 flex" onClick={onClose}>
      <div className="flex-1 bg-black/40 backdrop-blur-sm" />
      <div className="w-[440px] bg-white h-full shadow-2xl flex flex-col overflow-hidden" onClick={e => e.stopPropagation()}>
        {/* Cabecera */}
        <div className="p-4 flex items-start justify-between shrink-0"
          style={{ background: completado ? '#171717' : ACCENT, color: '#ffffff' }}>
          <div className="flex-1 min-w-0 pr-2">
            <p className="font-black text-sm">
              📋 Requerimiento · {items.length} artículo{items.length !== 1 ? 's' : ''}
            </p>
            <p className="text-[11px] mt-1" style={{ opacity: 0.75 }}>
              {completado ? '✅ Completado' : '🕐 Pendiente'}
              {req.fecha ? ` · ${fmtFecha(req.fecha)}` : ''}
            </p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-[18px] hover:bg-black/5 shrink-0" style={{ opacity: 0.7 }}>
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12"/>
            </svg>
          </button>
        </div>

        {/* Contenido scrolleable */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">

          {/* ── PENDIENTE: campos de activo PRIMERO (lo primero visible) ── */}
          {!completado && (
            <div className="border-2 border-[#171717] rounded-[24px] overflow-hidden">
              <div className="px-4 py-3" style={{ background: '#0a0a0a' }}>
                <p className="text-white font-black text-sm">🏷 Activos Fijos — Completar requerimiento</p>
                <p className="text-[#f5f5f5] text-[11px] mt-0.5">Ingresa los códigos de activo y el número de requerimiento</p>
              </div>
              <div className="p-4 space-y-4 bg-white">
                {/* Número de requerimiento arriba del todo */}
                <div>
                  <Label optional>📝 Número de requerimiento</Label>
                  <input className={inputCls} value={numReq}
                    onChange={e => setNumReq(e.target.value.toUpperCase())}
                    placeholder="Ej: REQ-2026-0042" />
                </div>
                {/* Un bloque por artículo */}
                {itemsActivos.map((item, idx) => (
                  <div key={idx} className="space-y-2 pt-2 border-t border-[#e5e5e5]">
                    <div className="text-[10px] font-bold text-[#737373] uppercase tracking-wide">
                      Artículo {idx + 1}: {item.tipo}
                    </div>
                    {item.nombre_responsable && (
                      <div className="text-xs text-[#737373]">
                        👤 {item.nombre_responsable}
                        {item.unidad_negocio && ` · 🏢 ${item.unidad_negocio}`}
                      </div>
                    )}
                    <div>
                      <Label optional>🏷 Código de activo principal</Label>
                      <input className={inputCls} value={item.principal}
                        onChange={e => setItemField(idx, 'principal', e.target.value.toUpperCase())}
                        placeholder="Ej: 00123" />
                    </div>
                    <div>
                      <Label optional>🏷 Código de activo secundario</Label>
                      <input className={inputCls} value={item.secundario}
                        onChange={e => setItemField(idx, 'secundario', e.target.value.toUpperCase())}
                        placeholder="Ej: 00456" />
                    </div>
                  </div>
                ))}
                {error && <p className="text-xs text-[#e7000b] bg-[#fee2e2] border border-[#e7000b] rounded-[18px] px-3 py-2">{error}</p>}
                <button onClick={guardarActivos} disabled={guardando}
                  className="w-full py-3 rounded-[18px] text-sm font-bold transition-colors disabled:opacity-40"
                  style={{ background: '#0a0a0a', color: INK }}>
                  {guardando ? 'Guardando...' : '✅ Marcar como completado'}
                </button>
              </div>
            </div>
          )}

          {/* Info de la solicitud */}
          <div>
            <SecPanel titulo="📋 Solicitud" />
            <div className="bg-[#f5f5f5] border border-[#e5e5e5] rounded-[18px] p-3 space-y-2">
              <Fila label="📅 Fecha"    valor={fmtFecha(req.fecha)} />
              <Fila label="✅ Autoriza" valor={req.nombre_autoriza} />
              {req.numero_requerimiento && <Fila label="📝 N.º req." valor={req.numero_requerimiento} />}
            </div>
          </div>

          {/* Artículos */}
          <div>
            <SecPanel titulo={`📦 Artículos (${items.length})`} />
            <div className="space-y-3">
              {items.map((item, idx) => {
                const princip = item.codigo_principal ?? (idx === 0 ? req.codigo_activo_principal : null);
                const secund  = item.codigo_secundario ?? (idx === 0 ? req.codigo_activo_secundario : null);
                return (
                  <div key={idx} className="bg-white border border-[#e5e5e5] rounded-[24px] overflow-hidden shadow-sm">
                    <div className="flex items-center gap-3 px-3 py-2.5 border-b border-[#e5e5e5]" style={{ background: '#f5f5f5' }}>
                      <span className="w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-black shrink-0"
                        style={{ background: ACCENT, color: INK }}>{idx + 1}</span>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-black text-[#0a0a0a] truncate">{item.tipo || item.nombre || '—'}</p>
                        {item.codigo_articulo && (
                          <p className="text-[10px] font-bold mt-0.5" style={{ color: ACCENT }}>Código: #{item.codigo_articulo}</p>
                        )}
                      </div>
                    </div>
                    <div className="px-3 py-2 space-y-1.5">
                      {item.nombre_responsable && <Fila label="👤 Responsable" valor={item.nombre_responsable} />}
                      {item.codigo_responsable && <Fila label="🔢 Código"      valor={item.codigo_responsable} />}
                      {item.unidad_negocio     && <Fila label="🏢 Unidad"      valor={item.unidad_negocio} />}
                      {completado && princip   && <Fila label="🏷 Activo princ."  valor={princip} />}
                      {completado && secund    && <Fila label="🏷 Activo secund." valor={secund} />}
                      {!item.nombre_responsable && !princip && !secund && (
                        <p className="text-[11px] text-[#737373] italic">Sin responsable asignado</p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ── Tarjeta equipo ───────────────────────────────────────────────────────── */
function TarjetaReq({ req, onClick }) {
  const completado = req.estado === 'completado';
  const items = req.items?.length ? req.items : (req.tipo ? [{ tipo: req.tipo }] : []);
  const responsables = [...new Set(items.map(i => i.nombre_responsable).filter(Boolean))];
  return (
    <button onClick={() => onClick(req)}
      className="w-full text-left bg-white border border-[#e5e5e5] rounded-[24px] overflow-hidden hover:border-[#171717] hover:shadow-md transition-all group">
      <div className="h-1" style={{ background: completado ? '#22C55E' : '#F59E0B' }} />
      <div className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            <p className="text-[11px] font-bold mb-1.5" style={{ color: ACCENT }}>
              📋 {items.length} artículo{items.length !== 1 ? 's' : ''}
            </p>
            <div className="space-y-1 mb-2">
              {items.slice(0, 3).map((item, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  {item.codigo_articulo && (
                    <span className="text-[10px] font-black px-1.5 py-0.5 rounded-md border shrink-0"
                      style={{ color: ACCENT, borderColor: '#e5e5e5', background: '#f5f5f5' }}>
                      #{item.codigo_articulo}
                    </span>
                  )}
                  <span className="text-sm font-bold text-[#0a0a0a] truncate group-hover:text-[#0a0a0a]">
                    {item.tipo || item.nombre || '—'}
                  </span>
                </div>
              ))}
              {items.length > 3 && <p className="text-[11px] text-[#737373] italic">+{items.length - 3} más...</p>}
            </div>
            {responsables.length > 0 && (
              <p className="text-[11px] text-[#737373] truncate">👤 {responsables.join(' · ')}</p>
            )}
            {req.numero_requerimiento && (
              <p className="text-[11px] font-semibold mt-1" style={{ color: ACCENT }}>Req: {req.numero_requerimiento}</p>
            )}
          </div>
          <div className="flex flex-col items-end gap-2 shrink-0">
            <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full border ${
              completado ? 'bg-[#f5f5f5] text-[#0a0a0a] border-[#f5f5f5]' : 'bg-[#f5f5f5] text-[#0a0a0a] border-[#f5f5f5]'
            }`}>
              {completado ? '✅ Completado' : '🕐 Pendiente'}
            </span>
            <span className="text-[11px] text-[#737373]">{fmtFecha(req.fecha)}</span>
          </div>
        </div>
      </div>
    </button>
  );
}

/* ══════════════════════════════════════════════════════
   MÓDULO TONER DE IMPRESORA
══════════════════════════════════════════════════════ */

/* ── Panel: nueva solicitud de toner ─────────────────────────────────────── */
function PanelNuevoToner({ visible, onClose, onGuardado }) {
  const [fecha,      setFecha]      = useState('');
  const [items,      setItems]      = useState([tonerVacio()]);
  const [impresoras, setImpresoras] = useState([]);
  const [guardando,  setGuardando]  = useState(false);
  const [error,      setError]      = useState('');

  function tonerVacio() { return { _id: Math.random(), impresora: null, cantidad: '', numero_caso: '' }; }

  useEffect(() => {
    if (!visible) return;
    setFecha(fechaHoy()); setItems([tonerVacio()]); setError('');
    supabase.from('impresoras').select('*').eq('estado', 'Activo').order('modelo')
      .then(({ data }) => setImpresoras(data || []));
  }, [visible]);

  async function guardar() {
    if (!fecha) { setError('Selecciona la fecha.'); return; }
    for (let i = 0; i < items.length; i++) {
      if (!items[i].impresora) { setError(`Selecciona la impresora del toner ${i+1}.`); return; }
      if (!items[i].cantidad.trim()) { setError(`Ingresa la cantidad del toner ${i+1}.`); return; }
    }
    setGuardando(true); setError('');
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const uid = session?.user?.id ?? null;
      const itemsGuardar = items.map(it => ({
        impresora_id:    it.impresora.id,
        modelo:          it.impresora.modelo || null,
        empresa:         it.impresora.empresa || null,
        activo:          it.impresora.activo || null,
        modelo_toner:    it.impresora.modelo_toner || null,
        cantidad:        parseInt(it.cantidad) || 1,
        numero_caso:     it.numero_caso.trim().toUpperCase() || null,
        fecha_recepcion: null,
      }));
      const { error: err } = await supabase.from('requerimientos_toner').insert({
        tecnico_id: uid,
        fecha,
        items:      itemsGuardar,
        estado:     'pendiente de recibir',
      });
      if (err) throw err;
      onGuardado();
    } catch (e) { setError(e.message); }
    finally { setGuardando(false); }
  }

  if (!visible) return null;
  return (
    <div className="fixed inset-0 z-50 flex" onClick={onClose}>
      <div className="flex-1 bg-black/40 backdrop-blur-sm" />
      <div className="w-[480px] bg-white h-full shadow-2xl flex flex-col overflow-hidden" onClick={e => e.stopPropagation()}>
        <div className="p-4 flex items-start justify-between shrink-0" style={{ background: TONER_ACCENT }}>
          <div>
            <p className="font-black text-sm" style={{ color: INK }}>🖨 Nueva Solicitud de Toner</p>
            <p className="text-[11px] mt-0.5" style={{ color: INK, opacity: 0.7 }}>Toner de impresora</p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-[18px] hover:bg-black/5" style={{ color: INK, opacity: 0.7 }}>
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12"/>
            </svg>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          <div>
            <Label>📅 Fecha de solicitud</Label>
            <input type="date" value={fecha} onChange={e => setFecha(e.target.value)} className={inputPurpleCls} />
          </div>

          <div className="border-t border-[#e5e5e5] pt-3">
            <p className="text-[10px] font-bold text-[#737373] uppercase tracking-wide mb-3">
              Toners ({items.length})
            </p>
            <div className="space-y-4">
              {items.map((item, idx) => (
                <div key={item._id} className="border border-[#f5f5f5] rounded-[24px] overflow-hidden">
                  <div className="flex items-center gap-2 px-3 py-2 border-b border-[#f5f5f5]" style={{ background: '#f5f5f5' }}>
                    <span className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black shrink-0"
                      style={{ background: TONER_ACCENT, color: INK }}>{idx+1}</span>
                    <span className="text-xs font-bold text-[#0a0a0a] flex-1">Toner {idx+1}</span>
                    {items.length > 1 && (
                      <button onClick={() => setItems(prev => prev.filter(i => i._id !== item._id))}
                        className="text-[#737373] hover:text-[#e7000b] text-sm">✕</button>
                    )}
                  </div>
                  <div className="p-3 space-y-3">
                    <div><Label>🖨 Modelo de impresora</Label>
                      <ImpressoraCombobox impresoras={impresoras} value={item.impresora}
                        onChange={imp => setItems(prev => prev.map(i => i._id === item._id ? { ...i, impresora: imp } : i))} />
                    </div>
                    <div><Label>🔢 Cantidad solicitada</Label>
                      <input type="number" min="1" className={inputPurpleCls} value={item.cantidad}
                        onChange={e => setItems(prev => prev.map(i => i._id === item._id ? { ...i, cantidad: e.target.value } : i))}
                        placeholder="Ej: 2" />
                    </div>
                    <div><Label optional>🎫 Número de caso</Label>
                      <input className={inputPurpleCls} value={item.numero_caso}
                        onChange={e => setItems(prev => prev.map(i => i._id === item._id ? { ...i, numero_caso: e.target.value.toUpperCase() } : i))}
                        placeholder="Ej: CASO-2026-0042" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <button onClick={() => setItems(prev => [...prev, tonerVacio()])}
              className="mt-3 w-full py-2 border-2 border-dashed border-[#f5f5f5] text-[#0a0a0a] hover:border-[#f5f5f5] hover:bg-[#f5f5f5] rounded-[18px] text-sm font-bold transition-colors">
              ＋ Agregar otro toner
            </button>
          </div>
        </div>

        <div className="p-4 border-t border-[#e5e5e5] shrink-0 space-y-2">
          {error && <p className="text-xs text-[#e7000b] bg-[#fee2e2] border border-[#e7000b] rounded-[18px] px-3 py-2">{error}</p>}
          <button onClick={guardar} disabled={guardando}
            className="w-full py-3 rounded-[18px] text-sm font-bold disabled:opacity-40 transition-colors"
            style={{ background: TONER_ACCENT, color: INK }}>
            {guardando ? 'Guardando...' : '🖨 Guardar solicitud de toner'}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ── Panel: detalle de toner (ver + recepción) ────────────────────────────── */
function PanelDetalleToner({ req, onClose, onActualizado }) {
  if (!req) return null;
  const [modoRecibir, setModoRecibir] = useState(false);
  const [itemsLocal,  setItemsLocal]  = useState([]);
  const [guardando,   setGuardando]   = useState(false);
  const [error,       setError]       = useState('');

  const completado = req.estado === 'completado';
  const items = req.items || [];

  useEffect(() => {
    setModoRecibir(false); setError('');
    setItemsLocal(items.map(i => ({ ...i })));
  }, [req?.id]);

  async function guardarRecepcion() {
    setGuardando(true); setError('');
    try {
      const todosRecibidos = itemsLocal.every(i => i.fecha_recepcion);
      const { error: err } = await supabase.from('requerimientos_toner').update({
        items:  itemsLocal,
        estado: todosRecibidos ? 'completado' : 'pendiente de recibir',
      }).eq('id', req.id);
      if (err) throw err;
      onActualizado?.();
      onClose();
    } catch (e) { setError(e.message); }
    finally { setGuardando(false); }
  }

  const recibidos = itemsLocal.filter(i => i.fecha_recepcion).length;

  return (
    <div className="fixed inset-0 z-50 flex" onClick={onClose}>
      <div className="flex-1 bg-black/40 backdrop-blur-sm" />
      <div className="w-[440px] bg-white h-full shadow-2xl flex flex-col overflow-hidden" onClick={e => e.stopPropagation()}>
        <div className="p-4 flex items-start justify-between shrink-0"
          style={{ background: completado ? '#171717' : TONER_ACCENT, color: '#ffffff' }}>
          <div className="flex-1 min-w-0 pr-2">
            <p className="font-black text-sm">🖨 Toner de Impresora</p>
            <p className="text-[11px] mt-1" style={{ opacity: 0.75 }}>
              {completado ? '✅ Completado' : '🕐 Pendiente de recibir'}
              {' · '}{items.length} toner{items.length !== 1 ? 's' : ''}
              {req.fecha ? ` · ${fmtFecha(req.fecha)}` : ''}
            </p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-[18px] hover:bg-black/5 shrink-0" style={{ opacity: 0.7 }}>
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12"/>
            </svg>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          <div>
            <SecPanel titulo="📋 Solicitud" />
            <div className="bg-[#f5f5f5] border border-[#e5e5e5] rounded-[18px] p-3 space-y-2">
              <Fila label="📅 Fecha" valor={fmtFecha(req.fecha)} />
            </div>
          </div>

          <div>
            <SecPanel titulo={`🖨 Toners (${items.length})`} />
            <div className="space-y-3">
              {items.map((item, idx) => (
                <div key={idx} className="border border-[#f5f5f5] rounded-[24px] overflow-hidden">
                  <div className="flex items-center gap-2 px-3 py-2 border-b border-[#f5f5f5]" style={{ background: '#f5f5f5' }}>
                    <span className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black shrink-0"
                      style={{ background: item.fecha_recepcion ? '#0a0a0a' : TONER_ACCENT, color: item.fecha_recepcion ? '#ffffff' : INK }}>
                      {item.fecha_recepcion ? '✓' : idx+1}
                    </span>
                    <span className="text-xs font-bold text-[#0a0a0a] flex-1">{item.modelo || 'Sin modelo'}</span>
                  </div>
                  <div className="px-3 py-2 space-y-1.5">
                    {item.empresa      && <Fila label="🏢 Empresa"     valor={item.empresa} />}
                    {item.modelo_toner && <Fila label="🔖 Toner"       valor={item.modelo_toner} />}
                    <Fila label="🔢 Cantidad"   valor={String(item.cantidad || 1)} />
                    {item.numero_caso  && <Fila label="🎫 N.º caso"    valor={item.numero_caso} />}
                    {item.fecha_recepcion && <Fila label="📦 Recibido" valor={fmtFecha(item.fecha_recepcion)} />}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Modo recepción */}
          {!completado && (
            <div>
              {!modoRecibir ? (
                <button onClick={() => setModoRecibir(true)}
                  className="w-full py-3 rounded-[18px] text-sm font-bold bg-[#0a0a0a] hover:bg-[#171717]" style={{ color: '#0a0a0a' }}>
                  📦 Registrar recepción de toner
                </button>
              ) : (
                <div className="border border-[#f5f5f5] rounded-[24px] overflow-hidden">
                  <div className="bg-[#0a0a0a] px-4 py-3 flex items-center justify-between">
                    <div>
                      <p className="text-white font-black text-sm">📦 Recepción de Toner</p>
                      <p className="text-[#f5f5f5] text-[11px] mt-0.5">{recibidos}/{itemsLocal.length} recibido{recibidos !== 1 ? 's' : ''}</p>
                    </div>
                  </div>
                  <div className="p-4 space-y-4 bg-white">
                    {itemsLocal.map((item, idx) => (
                      <div key={idx} className="space-y-2">
                        <div className="bg-[#f5f5f5] border border-[#f5f5f5] rounded-[18px] p-2.5">
                          <p className="text-xs font-bold text-[#0a0a0a]">🖨 {item.modelo || 'Sin modelo'}</p>
                          {item.empresa      && <p className="text-[11px] text-[#f5f5f5] mt-0.5">🏢 {item.empresa}</p>}
                          {item.modelo_toner && <p className="text-[11px] text-[#f5f5f5]">🔖 {item.modelo_toner}</p>}
                          <p className="text-[11px] text-[#f5f5f5]">🔢 Cantidad: {item.cantidad}</p>
                          {item.numero_caso  && <p className="text-[11px] text-[#f5f5f5]">🎫 {item.numero_caso}</p>}
                        </div>
                        <div>
                          <Label optional>📅 Fecha de recepción</Label>
                          <input type="date"
                            value={itemsLocal[idx]?.fecha_recepcion || ''}
                            onChange={e => setItemsLocal(arr => arr.map((it, i) => i === idx ? { ...it, fecha_recepcion: e.target.value || null } : it))}
                            className={inputCls} />
                        </div>
                      </div>
                    ))}
                    {error && <p className="text-xs text-[#e7000b] bg-[#fee2e2] border border-[#e7000b] rounded-[18px] px-3 py-2">{error}</p>}
                    <div className="flex gap-2">
                      <button onClick={() => setModoRecibir(false)}
                        className="flex-1 py-2.5 border border-[#e5e5e5] rounded-[18px] text-sm font-bold text-[#171717] hover:bg-[#f5f5f5]">
                        Cancelar
                      </button>
                      <button onClick={guardarRecepcion} disabled={guardando}
                        className="flex-1 py-2.5 rounded-[18px] text-sm font-bold bg-[#0a0a0a] hover:bg-[#171717] disabled:opacity-40" style={{ color: '#0a0a0a' }}>
                        {guardando ? 'Guardando...' : '✅ Guardar recepción'}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ── Tarjeta toner ────────────────────────────────────────────────────────── */
function TarjetaToner({ req, onClick }) {
  const completado = req.estado === 'completado';
  const items = req.items || [];
  const recibidos = items.filter(i => i.fecha_recepcion).length;
  return (
    <button onClick={() => onClick(req)}
      className="w-full text-left bg-white border border-[#e5e5e5] rounded-[24px] overflow-hidden hover:border-[#f5f5f5] hover:shadow-md transition-all group">
      <div className="h-1" style={{ background: completado ? '#22C55E' : TONER_ACCENT }} />
      <div className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            <p className="text-[11px] font-bold mb-1.5" style={{ color: TONER_ACCENT }}>
              🖨 {items.length} toner{items.length !== 1 ? 's' : ''}
            </p>
            <div className="space-y-1 mb-2">
              {items.slice(0, 3).map((item, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${item.fecha_recepcion ? 'bg-[#0a0a0a]' : 'bg-[#f5f5f5]'}`} />
                  <span className="text-sm font-bold text-[#0a0a0a] truncate group-hover:text-[#0a0a0a]">
                    {item.modelo || 'Sin modelo'}
                    {item.cantidad ? ` × ${item.cantidad}` : ''}
                  </span>
                </div>
              ))}
              {items.length > 3 && <p className="text-[11px] text-[#737373] italic">+{items.length - 3} más...</p>}
            </div>
            {!completado && items.length > 0 && (
              <p className="text-[11px] text-[#737373]">{recibidos}/{items.length} recibido{recibidos !== 1 ? 's' : ''}</p>
            )}
          </div>
          <div className="flex flex-col items-end gap-2 shrink-0">
            <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full border ${
              completado
                ? 'bg-[#f5f5f5] text-[#0a0a0a] border-[#f5f5f5]'
                : 'bg-[#f5f5f5] text-[#0a0a0a] border-[#f5f5f5]'
            }`}>
              {completado ? '✅ Completado' : '🕐 Pendiente de recibir'}
            </span>
            <span className="text-[11px] text-[#737373]">{fmtFecha(req.fecha)}</span>
          </div>
        </div>
      </div>
    </button>
  );
}

/* ══════════════════════════════════════════════════════
   MÓDULO CATÁLOGO DE ARTÍCULOS
══════════════════════════════════════════════════════ */

/* ── Modal: crear/editar artículo del catálogo ───────────────────────────── */
function ModalArticulo({ visible, onClose, registro, onGuardado }) {
  const esNuevo = !registro?.id;
  const [codigo,    setCodigo]    = useState('');
  const [nombre,    setNombre]    = useState('');
  const [estado,    setEstado]    = useState('Activo');
  const [guardando, setG]         = useState(false);
  const [error,     setError]     = useState('');

  useEffect(() => {
    if (!visible) return;
    setCodigo(registro?.codigo || '');
    setNombre(registro?.nombre || '');
    setEstado(registro?.estado || 'Activo');
    setError('');
  }, [visible, registro]);

  async function guardar() {
    if (!codigo.trim()) { setError('El código es obligatorio.'); return; }
    if (!nombre.trim()) { setError('El nombre es obligatorio.'); return; }
    setG(true); setError('');
    try {
      const fila = { codigo: codigo.trim().toUpperCase(), nombre: nombre.trim().toUpperCase(), estado };
      const { error: err } = esNuevo
        ? await supabase.from('articulos').insert(fila)
        : await supabase.from('articulos').update(fila).eq('id', registro.id);
      if (err) throw err;
      onGuardado();
    } catch (e) { setError(e.message); }
    finally { setG(false); }
  }

  if (!visible) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <div className="w-full max-w-sm bg-white rounded-[24px] shadow-2xl overflow-hidden">
        <div className="p-4 flex items-start justify-between" style={{ background: CATALOGO_ACCENT }}>
          <div>
            <p className="font-black text-sm" style={{ color: INK }}>📦 {esNuevo ? 'Nuevo Artículo' : 'Editar Artículo'}</p>
            <p className="text-[11px] mt-0.5" style={{ color: INK, opacity: 0.7 }}>Catálogo de artículos</p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-[18px] hover:bg-black/5" style={{ color: INK, opacity: 0.7 }}>
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12"/>
            </svg>
          </button>
        </div>
        <div className="p-4 space-y-3">
          {error && <p className="text-xs text-[#e7000b] bg-[#fee2e2] border border-[#e7000b] rounded-[18px] px-3 py-2">{error}</p>}
          <div>
            <Label>🔢 Código *</Label>
            <input className={inputCls} value={codigo} onChange={e => setCodigo(e.target.value.toUpperCase())}
              placeholder="Ej: ART-001" />
          </div>
          <div>
            <Label>📦 Nombre *</Label>
            <input className={inputCls} value={nombre} onChange={e => setNombre(e.target.value.toUpperCase())}
              placeholder="Ej: MOUSE INALÁMBRICO" />
          </div>
          <div>
            <Label>Estado</Label>
            <div className="flex gap-2">
              {['Activo', 'Inactivo'].map(op => (
                <button key={op} type="button" onClick={() => setEstado(op)}
                  className={`flex-1 py-2 rounded-[18px] text-xs font-bold border transition-all ${
                    estado === op ? 'border-transparent' : 'bg-[#f5f5f5] text-[#171717] border-[#e5e5e5]'
                  }`}
                  style={estado === op ? { background: CATALOGO_ACCENT, color: INK } : {}}>
                  {op}
                </button>
              ))}
            </div>
          </div>
          <button onClick={guardar} disabled={guardando}
            className="w-full py-3 rounded-[18px] text-sm font-bold disabled:opacity-40 transition-colors mt-2"
            style={{ background: CATALOGO_ACCENT, color: INK }}>
            {guardando ? 'Guardando...' : esNuevo ? '➕ Guardar artículo' : '💾 Guardar cambios'}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════
   PÁGINA PRINCIPAL
══════════════════════════════════════════════════════ */
export default function RequerimientosPage() {
  const [tab, setTab] = useState('equipo');

  // Equipo
  const [listaEquipo,      setListaEquipo]      = useState([]);
  const [cargandoEquipo,   setCargandoEquipo]   = useState(true);
  const [busquedaEquipo,   setBusquedaEquipo]   = useState('');
  const [filtroEstado,     setFiltroEstado]     = useState('Todos');
  const [selEquipo,        setSelEquipo]        = useState(null);
  const [panelNuevoEquipo, setPanelNuevoEquipo] = useState(false);

  // Toner
  const [listaToner,      setListaToner]      = useState([]);
  const [cargandoToner,   setCargandoToner]   = useState(true);
  const [busquedaToner,   setBusquedaToner]   = useState('');
  const [selToner,        setSelToner]        = useState(null);
  const [panelNuevoToner, setPanelNuevoToner] = useState(false);

  // Catálogo de artículos
  const [listaCatalogo,    setListaCatalogo]    = useState([]);
  const [cargandoCatalogo, setCargandoCatalogo] = useState(true);
  const [busquedaCatalogo, setBusquedaCatalogo] = useState('');
  const [selArticulo,      setSelArticulo]      = useState(null);
  const [panelArticulo,    setPanelArticulo]    = useState(false);

  const cargarEquipo = useCallback(async () => {
    setCargandoEquipo(true);
    const { data } = await supabase.from('requerimientos').select('*').order('fecha', { ascending: false });
    setListaEquipo(data || []);
    setCargandoEquipo(false);
  }, []);

  const cargarToner = useCallback(async () => {
    setCargandoToner(true);
    const { data } = await supabase.from('requerimientos_toner').select('*').order('fecha', { ascending: false });
    setListaToner(data || []);
    setCargandoToner(false);
  }, []);

  const cargarCatalogo = useCallback(async () => {
    setCargandoCatalogo(true);
    const { data } = await supabase.from('articulos').select('*').order('nombre');
    setListaCatalogo(data || []);
    setCargandoCatalogo(false);
  }, []);

  useEffect(() => { cargarEquipo(); cargarToner(); cargarCatalogo(); }, [cargarEquipo, cargarToner, cargarCatalogo]);

  async function eliminarArticulo(id) {
    if (!confirm('¿Eliminar este artículo del catálogo?')) return;
    await supabase.from('articulos').delete().eq('id', id);
    cargarCatalogo();
  }

  // KPIs equipo
  const pendientesEquipo  = listaEquipo.filter(r => r.estado === 'pendiente').length;
  const completadosEquipo = listaEquipo.filter(r => r.estado === 'completado').length;

  // KPIs toner
  const pendientesToner  = listaToner.filter(r => r.estado === 'pendiente de recibir').length;
  const completadosToner = listaToner.filter(r => r.estado === 'completado').length;

  // Filtrado equipo
  const filtradosEquipo = listaEquipo.filter(r => {
    if (filtroEstado === 'Pendiente'  && r.estado !== 'pendiente')  return false;
    if (filtroEstado === 'Completado' && r.estado !== 'completado') return false;
    const q = busquedaEquipo.toLowerCase();
    if (!q) return true;
    const textoItems = (r.items || []).flatMap(i =>
      [i.tipo, i.nombre, i.nombre_responsable, i.codigo_articulo, i.codigo_responsable]
    ).filter(Boolean).join(' ');
    return [r.tipo, r.nombre_responsable, r.unidad_negocio, r.numero_requerimiento, r.fecha, r.nombre_autoriza, textoItems]
      .some(v => (v || '').toLowerCase().includes(q));
  });

  // Filtrado toner
  const filtradosToner = listaToner.filter(r => {
    const q = busquedaToner.toLowerCase();
    if (!q) return true;
    const textoItems = (r.items || []).flatMap(i =>
      [i.modelo, i.empresa, i.modelo_toner, i.numero_caso]
    ).filter(Boolean).join(' ');
    return [r.fecha, textoItems].some(v => (v || '').toLowerCase().includes(q));
  });

  // Filtrado catálogo
  const filtradosCatalogo = listaCatalogo.filter(a => {
    const q = busquedaCatalogo.toLowerCase();
    if (!q) return true;
    return [a.codigo, a.nombre].some(v => (v || '').toLowerCase().includes(q));
  });

  return (
    <div className="min-h-screen bg-[#f5f5f5]">
      {/* ── Header ── */}
      <div className="bg-white border-b border-[#e5e5e5] px-6 py-5">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-black text-[#0a0a0a]">📋 Requerimientos</h1>
            <p className="text-sm text-[#737373] mt-0.5">Solicitudes de equipos, toner y catálogo de artículos</p>
          </div>
          <div className="flex gap-2">
            <button onClick={() => { cargarEquipo(); cargarToner(); cargarCatalogo(); }}
              className="flex items-center gap-2 px-3 py-2 bg-white border border-[#e5e5e5] hover:border-[#171717] text-[#171717] hover:text-[#0a0a0a] rounded-[18px] text-sm font-medium transition-colors">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round"
                  d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99" />
              </svg>
              Actualizar
            </button>
            {tab === 'equipo' ? (
              <button onClick={() => setPanelNuevoEquipo(true)}
                className="flex items-center gap-2 px-4 py-2 rounded-[18px] text-sm font-bold transition-colors"
                style={{ background: ACCENT, color: INK }}>
                ＋ Nueva solicitud
              </button>
            ) : tab === 'toner' ? (
              <button onClick={() => setPanelNuevoToner(true)}
                className="flex items-center gap-2 px-4 py-2 rounded-[18px] text-sm font-bold transition-colors"
                style={{ background: TONER_ACCENT, color: INK }}>
                ＋ Nueva solicitud
              </button>
            ) : (
              <button onClick={() => { setSelArticulo(null); setPanelArticulo(true); }}
                className="flex items-center gap-2 px-4 py-2 rounded-[18px] text-sm font-bold transition-colors"
                style={{ background: CATALOGO_ACCENT, color: INK }}>
                ＋ Nuevo artículo
              </button>
            )}
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 mt-4 border border-[#e5e5e5] rounded-[18px] p-1 bg-[#f5f5f5] w-fit">
          <button onClick={() => setTab('equipo')}
            className={`px-4 py-2 rounded-[18px] text-sm font-bold transition-all ${
              tab === 'equipo'
                ? 'bg-white text-[#0a0a0a] shadow-sm border border-[#f5f5f5]'
                : 'text-[#737373] hover:text-[#0a0a0a]'
            }`}>
            📋 Equipo de Computación
            {pendientesEquipo > 0 && (
              <span className="ml-2 bg-[#0a0a0a] text-[10px] font-black px-1.5 py-0.5 rounded-full" style={{ color: '#0a0a0a' }}>
                {pendientesEquipo}
              </span>
            )}
          </button>
          <button onClick={() => setTab('toner')}
            className={`px-4 py-2 rounded-[18px] text-sm font-bold transition-all ${
              tab === 'toner'
                ? 'bg-white text-[#0a0a0a] shadow-sm border border-[#f5f5f5]'
                : 'text-[#737373] hover:text-[#0a0a0a]'
            }`}>
            🖨 Toner de Impresora
            {pendientesToner > 0 && (
              <span className="ml-2 bg-[#f5f5f5] text-[10px] font-black px-1.5 py-0.5 rounded-full" style={{ color: '#0a0a0a' }}>
                {pendientesToner}
              </span>
            )}
          </button>
          <button onClick={() => setTab('catalogo')}
            className={`px-4 py-2 rounded-[18px] text-sm font-bold transition-all ${
              tab === 'catalogo'
                ? 'bg-white text-[#0a0a0a] shadow-sm border border-[#f5f5f5]'
                : 'text-[#737373] hover:text-[#0a0a0a]'
            }`}>
            📦 Catálogo de Artículos
          </button>
        </div>
      </div>

      <div className="p-6 space-y-5 max-w-5xl mx-auto">

        {/* ══ TAB EQUIPO ══ */}
        {tab === 'equipo' && (
          <>
            <div className="grid grid-cols-3 gap-4">
              <div className="bg-white border border-[#e5e5e5] rounded-[24px] p-4 text-center shadow-sm">
                <p className="text-3xl font-black text-[#0a0a0a]">{listaEquipo.length}</p>
                <p className="text-xs text-[#737373] font-semibold mt-1">Total</p>
              </div>
              <div className="bg-[#f5f5f5] border border-[#f5f5f5] rounded-[24px] p-4 text-center shadow-sm">
                <p className="text-3xl font-black text-[#0a0a0a]">{pendientesEquipo}</p>
                <p className="text-xs text-[#0a0a0a] font-semibold mt-1">Pendientes</p>
              </div>
              <div className="bg-[#f5f5f5] border border-[#f5f5f5] rounded-[24px] p-4 text-center shadow-sm">
                <p className="text-3xl font-black text-[#0a0a0a]">{completadosEquipo}</p>
                <p className="text-xs text-[#0a0a0a] font-semibold mt-1">Completados</p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#737373]"
                  fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round"
                    d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" />
                </svg>
                <input type="text" placeholder="Buscar por artículo, responsable, número de req..."
                  value={busquedaEquipo} onChange={e => setBusquedaEquipo(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 border border-[#e5e5e5] rounded-[18px] text-sm bg-white focus:border-[#171717] focus:outline-none" />
              </div>
              <select value={filtroEstado} onChange={e => setFiltroEstado(e.target.value)}
                className="border border-[#e5e5e5] rounded-[18px] px-3 py-2.5 text-sm bg-white focus:border-[#171717] focus:outline-none min-w-[150px]">
                <option>Todos</option>
                <option>Pendiente</option>
                <option>Completado</option>
              </select>
              <div className="flex items-center gap-2 px-4 py-2.5 bg-white border border-[#e5e5e5] rounded-[18px] text-sm text-[#171717] shrink-0">
                <span className="font-bold" style={{ color: ACCENT }}>{filtradosEquipo.length}</span>
                <span>resultado{filtradosEquipo.length !== 1 ? 's' : ''}</span>
              </div>
            </div>

            {cargandoEquipo ? <Spinner /> : filtradosEquipo.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-center">
                <p className="text-5xl mb-4">📋</p>
                <p className="text-lg font-bold text-[#171717]">Sin requerimientos</p>
                <p className="text-sm text-[#737373] mt-1">
                  {busquedaEquipo || filtroEstado !== 'Todos' ? 'Prueba con otros filtros' : 'Toca "+ Nueva solicitud" para registrar'}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {filtradosEquipo.map(r => (
                  <TarjetaReq key={r.id} req={r} onClick={setSelEquipo} />
                ))}
              </div>
            )}
          </>
        )}

        {/* ══ TAB TONER ══ */}
        {tab === 'toner' && (
          <>
            <div className="grid grid-cols-3 gap-4">
              <div className="bg-white border border-[#e5e5e5] rounded-[24px] p-4 text-center shadow-sm">
                <p className="text-3xl font-black text-[#0a0a0a]">{listaToner.length}</p>
                <p className="text-xs text-[#737373] font-semibold mt-1">Total</p>
              </div>
              <div className="bg-[#f5f5f5] border border-[#f5f5f5] rounded-[24px] p-4 text-center shadow-sm">
                <p className="text-3xl font-black text-[#0a0a0a]">{pendientesToner}</p>
                <p className="text-xs text-[#f5f5f5] font-semibold mt-1">Pendiente de recibir</p>
              </div>
              <div className="bg-[#f5f5f5] border border-[#f5f5f5] rounded-[24px] p-4 text-center shadow-sm">
                <p className="text-3xl font-black text-[#0a0a0a]">{completadosToner}</p>
                <p className="text-xs text-[#0a0a0a] font-semibold mt-1">Completados</p>
              </div>
            </div>

            <div className="relative">
              <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#737373]"
                fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round"
                  d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" />
              </svg>
              <input type="text" placeholder="Buscar por modelo de impresora, número de caso..."
                value={busquedaToner} onChange={e => setBusquedaToner(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 border border-[#e5e5e5] rounded-[18px] text-sm bg-white focus:border-[#f5f5f5] focus:outline-none" />
            </div>

            {cargandoToner ? <Spinner /> : filtradosToner.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-center">
                <p className="text-5xl mb-4">🖨</p>
                <p className="text-lg font-bold text-[#171717]">Sin solicitudes de toner</p>
                <p className="text-sm text-[#737373] mt-1">
                  {busquedaToner ? 'Prueba con otros términos' : 'Toca "+ Nueva solicitud" para registrar'}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {filtradosToner.map(r => (
                  <TarjetaToner key={r.id} req={r} onClick={setSelToner} />
                ))}
              </div>
            )}
          </>
        )}

        {/* ══ TAB CATÁLOGO ══ */}
        {tab === 'catalogo' && (
          <>
            <div className="relative">
              <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#737373]"
                fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round"
                  d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" />
              </svg>
              <input type="text" placeholder="Buscar por código o nombre..."
                value={busquedaCatalogo} onChange={e => setBusquedaCatalogo(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 border border-[#e5e5e5] rounded-[18px] text-sm bg-white focus:border-[#171717] focus:outline-none" />
            </div>

            {cargandoCatalogo ? <Spinner /> : filtradosCatalogo.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-center">
                <p className="text-5xl mb-4">📦</p>
                <p className="text-lg font-bold text-[#171717]">Sin artículos en el catálogo</p>
                <p className="text-sm text-[#737373] mt-1">
                  {busquedaCatalogo ? 'Prueba con otros términos' : 'Toca "+ Nuevo artículo" para registrar'}
                </p>
              </div>
            ) : (
              <div className="bg-white border border-[#e5e5e5] rounded-[24px] shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-[#e5e5e5] bg-[#f5f5f5]">
                        <th className="text-left px-4 py-3 text-[11px] font-bold text-[#737373] uppercase tracking-wide">Código</th>
                        <th className="text-left px-4 py-3 text-[11px] font-bold text-[#737373] uppercase tracking-wide">Nombre</th>
                        <th className="text-left px-4 py-3 text-[11px] font-bold text-[#737373] uppercase tracking-wide">Estado</th>
                        <th className="px-4 py-3 text-[11px] font-bold text-[#737373] uppercase tracking-wide">Acciones</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#e5e5e5]">
                      {filtradosCatalogo.map(a => (
                        <tr key={a.id} className="hover:bg-[#f5f5f5] transition-colors">
                          <td className="px-4 py-3">
                            <span className="font-bold text-[#0a0a0a] bg-[#f5f5f5] border border-[#f5f5f5] rounded-[18px] px-2 py-0.5 text-xs">#{a.codigo}</span>
                          </td>
                          <td className="px-4 py-3 text-[#0a0a0a]">{a.nombre}</td>
                          <td className="px-4 py-3">
                            <span className={`text-xs font-semibold rounded-full px-2 py-0.5 border ${
                              a.estado === 'Activo'
                                ? 'bg-[#f5f5f5] text-[#0a0a0a] border-[#f5f5f5]'
                                : 'bg-[#e5e5e5] text-[#737373] border-[#e5e5e5]'
                            }`}>
                              {a.estado || 'Activo'}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              <button onClick={() => { setSelArticulo(a); setPanelArticulo(true); }}
                                className="text-[#0a0a0a] hover:text-[#0a0a0a] text-xs font-semibold hover:underline">Editar</button>
                              <span className="text-[#e5e5e5]">|</span>
                              <button onClick={() => eliminarArticulo(a.id)}
                                className="text-[#e7000b] hover:text-[#e7000b] text-xs font-semibold hover:underline">Eliminar</button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* ── Paneles / Modales ── */}
      <PanelNuevoEquipo visible={panelNuevoEquipo} onClose={() => setPanelNuevoEquipo(false)}
        onGuardado={() => { setPanelNuevoEquipo(false); cargarEquipo(); }} />

      <PanelNuevoToner visible={panelNuevoToner} onClose={() => setPanelNuevoToner(false)}
        onGuardado={() => { setPanelNuevoToner(false); cargarToner(); }} />

      {selEquipo && (
        <PanelDetalleEquipo req={selEquipo} onClose={() => setSelEquipo(null)}
          onActualizado={() => { setSelEquipo(null); cargarEquipo(); }} />
      )}

      {selToner && (
        <PanelDetalleToner req={selToner} onClose={() => setSelToner(null)}
          onActualizado={() => { setSelToner(null); cargarToner(); }} />
      )}

      <ModalArticulo visible={panelArticulo} onClose={() => setPanelArticulo(false)}
        registro={selArticulo} onGuardado={() => { setPanelArticulo(false); cargarCatalogo(); }} />
    </div>
  );
}
