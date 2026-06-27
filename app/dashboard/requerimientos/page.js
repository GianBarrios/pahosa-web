'use client';
import { useEffect, useState, useCallback } from 'react';
import { supabase } from '../../../lib/supabase';

const ACCENT = '#B45309';

const TIPOS_REQ = [
  'Laptop', 'Computadora de escritorio', 'Amplificador de señal',
  'Tablet', 'Impresora', 'Meraki', 'Cámara',
];

function fmtFecha(str) {
  if (!str) return '—';
  const [y, mo, d] = str.split('-').map(Number);
  if (isNaN(y)) return str;
  return new Date(y, mo - 1, d).toLocaleDateString('es-CR', {
    day: 'numeric', month: 'short', year: 'numeric',
  });
}

function Spinner() {
  return (
    <div className="flex justify-center py-20">
      <svg className="w-8 h-8 animate-spin text-amber-500" viewBox="0 0 24 24" fill="none">
        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
      </svg>
    </div>
  );
}

// ── Panel lateral de detalle ──────────────────────────────────────────────────

function Fila({ label, valor }) {
  if (!valor) return null;
  return (
    <div className="flex gap-2">
      <span className="text-[11px] font-bold text-slate-400 w-32 shrink-0">{label}</span>
      <span className="text-xs font-semibold text-slate-700 flex-1">{valor}</span>
    </div>
  );
}

function SeccionPanel({ titulo }) {
  return (
    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wide mb-2 mt-1">{titulo}</p>
  );
}

function PanelDetalle({ req, onClose, onActualizado }) {
  if (!req) return null;
  const [cerrando, setCerrando] = useState(false);
  const completado = req.estado === 'completado';
  const items = req.items?.length
    ? req.items
    : req.tipo ? [{ tipo: req.tipo }] : [];

  async function completar() {
    if (!confirm('¿Marcar este requerimiento como completado?')) return;
    setCerrando(true);
    try {
      await supabase.from('requerimientos').update({ estado: 'completado' }).eq('id', req.id);
      onActualizado?.();
      onClose();
    } catch (e) { alert(e.message); }
    finally { setCerrando(false); }
  }

  return (
    <div className="fixed inset-0 z-50 flex" onClick={onClose}>
      <div className="flex-1 bg-black/40 backdrop-blur-sm" />
      <div className="w-[420px] bg-white h-full shadow-2xl flex flex-col overflow-hidden"
        onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className="p-4 flex items-start justify-between shrink-0"
          style={{ background: completado ? '#166534' : ACCENT }}>
          <div className="flex-1 min-w-0 pr-2">
            <p className="text-white font-black text-sm leading-snug">
              📋 Requerimiento · {items.length} artículo{items.length !== 1 ? 's' : ''}
            </p>
            <p className="text-[11px] mt-1" style={{ color: 'rgba(255,255,255,0.75)' }}>
              {completado ? '✅ Completado' : '🕐 Pendiente'}
              {req.fecha ? ` · ${fmtFecha(req.fecha)}` : ''}
            </p>
          </div>
          <button onClick={onClose}
            className="text-white/70 hover:text-white p-1.5 rounded-lg hover:bg-white/10 shrink-0">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12"/>
            </svg>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Solicitud */}
          <div>
            <SeccionPanel titulo="📋 Solicitud" />
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2">
              <Fila label="📅 Fecha"      valor={fmtFecha(req.fecha)} />
              <Fila label="✅ Autoriza"   valor={req.nombre_autoriza} />
              {req.numero_requerimiento && (
                <Fila label="📝 N.º req." valor={req.numero_requerimiento} />
              )}
            </div>
          </div>

          {/* Artículos — uno por uno */}
          <div>
            <SeccionPanel titulo={`📦 Artículos (${items.length})`} />
            <div className="space-y-3">
              {items.map((item, idx) => {
                const princip = item.codigo_principal
                  ?? (idx === 0 ? req.codigo_activo_principal : null);
                const secund  = item.codigo_secundario
                  ?? (idx === 0 ? req.codigo_activo_secundario : null);
                return (
                  <div key={idx} className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
                    {/* Cabecera del ítem */}
                    <div className="flex items-center gap-3 px-3 py-2.5 border-b border-slate-100"
                      style={{ background: '#FEF9F0' }}>
                      <span className="w-6 h-6 rounded-full flex items-center justify-center text-white text-[11px] font-black shrink-0"
                        style={{ background: ACCENT }}>
                        {idx + 1}
                      </span>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-black text-slate-800 truncate">
                          {item.tipo || item.nombre || '—'}
                        </p>
                        {item.codigo_articulo && (
                          <p className="text-[10px] font-bold mt-0.5" style={{ color: ACCENT }}>
                            Código: #{item.codigo_articulo}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Responsable del ítem */}
                    <div className="px-3 py-2 space-y-1.5">
                      {item.nombre_responsable && (
                        <Fila label="👤 Responsable" valor={item.nombre_responsable} />
                      )}
                      {item.codigo_responsable && (
                        <Fila label="🔢 Código"      valor={item.codigo_responsable} />
                      )}
                      {item.unidad_negocio && (
                        <Fila label="🏢 Unidad"      valor={item.unidad_negocio} />
                      )}
                      {/* Activos fijos si completado */}
                      {completado && princip && (
                        <Fila label="🏷 Activo princ."  valor={princip} />
                      )}
                      {completado && secund && (
                        <Fila label="🏷 Activo secund." valor={secund} />
                      )}
                      {!item.nombre_responsable && !princip && !secund && (
                        <p className="text-[11px] text-slate-400 italic">Sin responsable asignado</p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Botón completar — solo si pendiente */}
          {!completado && (
            <button onClick={completar} disabled={cerrando}
              className="w-full py-3 rounded-xl text-sm font-bold text-white disabled:opacity-40 transition-colors bg-emerald-600 hover:bg-emerald-700">
              {cerrando ? 'Guardando...' : '✅ Marcar como completado'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Tarjeta de lista ──────────────────────────────────────────────────────────

function TarjetaReq({ req, onClick }) {
  const completado = req.estado === 'completado';
  const items = req.items?.length ? req.items : (req.tipo ? [{ tipo: req.tipo }] : []);
  const responsablesUnicos = [...new Set(items.map(i => i.nombre_responsable).filter(Boolean))];

  return (
    <button onClick={() => onClick(req)}
      className="w-full text-left bg-white border border-slate-200 rounded-2xl overflow-hidden hover:border-amber-300 hover:shadow-md transition-all group">

      {/* Barra de color superior */}
      <div className="h-1" style={{ background: completado ? '#22C55E' : '#F59E0B' }} />

      <div className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            {/* Contador de artículos */}
            <p className="text-[11px] font-bold mb-1.5" style={{ color: ACCENT }}>
              📋 {items.length} artículo{items.length !== 1 ? 's' : ''}
            </p>

            {/* Lista compacta de artículos con código */}
            <div className="space-y-1 mb-2">
              {items.slice(0, 3).map((item, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  {item.codigo_articulo && (
                    <span className="text-[10px] font-black px-1.5 py-0.5 rounded-md border shrink-0"
                      style={{ color: ACCENT, borderColor: '#FDE68A', background: '#FEF9F0' }}>
                      #{item.codigo_articulo}
                    </span>
                  )}
                  <span className="text-sm font-bold text-slate-800 truncate group-hover:text-amber-700">
                    {item.tipo || item.nombre || '—'}
                  </span>
                </div>
              ))}
              {items.length > 3 && (
                <p className="text-[11px] text-slate-400 italic">
                  +{items.length - 3} más...
                </p>
              )}
            </div>

            {/* Responsables */}
            {responsablesUnicos.length > 0 && (
              <p className="text-[11px] text-slate-500 truncate">
                👤 {responsablesUnicos.join(' · ')}
              </p>
            )}

            {req.numero_requerimiento && (
              <p className="text-[11px] font-semibold mt-1" style={{ color: ACCENT }}>
                Req: {req.numero_requerimiento}
              </p>
            )}
          </div>

          <div className="flex flex-col items-end gap-2 shrink-0">
            <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full border ${
              completado
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-amber-50 text-amber-700 border-amber-200'
            }`}>
              {completado ? '✅ Completado' : '🕐 Pendiente'}
            </span>
            <span className="text-[11px] text-slate-400">{fmtFecha(req.fecha)}</span>
          </div>
        </div>
      </div>
    </button>
  );
}

// ── Página principal ──────────────────────────────────────────────────────────

export default function RequerimientosPage() {
  const [lista,        setLista]        = useState([]);
  const [cargando,     setCargando]     = useState(true);
  const [busqueda,     setBusqueda]     = useState('');
  const [filtroEstado, setFiltroEstado] = useState('Todos');
  const [seleccionado, setSeleccionado] = useState(null);

  const cargar = useCallback(async () => {
    setCargando(true);
    const { data } = await supabase
      .from('requerimientos')
      .select('*')
      .order('fecha', { ascending: false });
    setLista(data || []);
    setCargando(false);
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  const pendientes  = lista.filter(r => r.estado === 'pendiente').length;
  const completados = lista.filter(r => r.estado === 'completado').length;

  const filtrados = lista.filter(r => {
    if (filtroEstado === 'Pendiente'  && r.estado !== 'pendiente')  return false;
    if (filtroEstado === 'Completado' && r.estado !== 'completado') return false;
    if (!busqueda.trim()) return true;
    const q = busqueda.toLowerCase();
    const textoItems = (r.items || []).flatMap(i =>
      [i.tipo, i.nombre, i.nombre_responsable, i.codigo_articulo, i.codigo_responsable]
    ).filter(Boolean).join(' ');
    return [r.tipo, r.nombre_responsable, r.unidad_negocio,
            r.numero_requerimiento, r.fecha, r.nombre_autoriza, textoItems]
      .some(v => (v || '').toLowerCase().includes(q));
  });

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <div className="bg-white border-b border-slate-200 px-6 py-5">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-black text-slate-800">📋 Requerimientos</h1>
            <p className="text-sm text-slate-500 mt-0.5">Solicitudes de equipos registradas</p>
          </div>
          <button onClick={cargar}
            className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 hover:border-amber-300 text-slate-600 hover:text-amber-700 rounded-xl text-sm font-medium transition-colors">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round"
                d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99" />
            </svg>
            Actualizar
          </button>
        </div>
      </div>

      <div className="p-6 space-y-5 max-w-5xl mx-auto">
        {/* KPIs */}
        <div className="grid grid-cols-3 gap-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-4 text-center shadow-sm">
            <p className="text-3xl font-black text-slate-800">{lista.length}</p>
            <p className="text-xs text-slate-500 font-semibold mt-1">Total</p>
          </div>
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-center shadow-sm">
            <p className="text-3xl font-black text-amber-700">{pendientes}</p>
            <p className="text-xs text-amber-600 font-semibold mt-1">Pendientes</p>
          </div>
          <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 text-center shadow-sm">
            <p className="text-3xl font-black text-emerald-700">{completados}</p>
            <p className="text-xs text-emerald-600 font-semibold mt-1">Completados</p>
          </div>
        </div>

        {/* Filtros */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400"
              fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round"
                d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" />
            </svg>
            <input type="text"
              placeholder="Buscar por tipo, responsable, unidad, número de req..."
              value={busqueda} onChange={e => setBusqueda(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 border border-slate-300 rounded-xl text-sm bg-white placeholder-slate-400 focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-100" />
          </div>
          <select value={filtroEstado} onChange={e => setFiltroEstado(e.target.value)}
            className="border border-slate-300 rounded-xl px-3 py-2.5 text-sm bg-white focus:border-amber-400 focus:outline-none min-w-[150px] text-slate-700 font-medium">
            <option>Todos</option>
            <option>Pendiente</option>
            <option>Completado</option>
          </select>
          <div className="flex items-center gap-2 px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-600 shrink-0">
            <span className="font-bold" style={{ color: ACCENT }}>{filtrados.length}</span>
            <span>resultado{filtrados.length !== 1 ? 's' : ''}</span>
          </div>
        </div>

        {/* Lista */}
        {cargando ? (
          <Spinner />
        ) : filtrados.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <p className="text-5xl mb-4">📋</p>
            <p className="text-lg font-bold text-slate-600">Sin requerimientos</p>
            <p className="text-sm text-slate-400 mt-1">
              {busqueda || filtroEstado !== 'Todos'
                ? 'Prueba con otros filtros'
                : 'Aún no se han registrado requerimientos'}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filtrados.map(r => (
              <TarjetaReq key={r.id} req={r} onClick={setSeleccionado} />
            ))}
          </div>
        )}
      </div>

      {/* Panel de detalle */}
      {seleccionado && (
        <PanelDetalle req={seleccionado}
          onClose={() => setSeleccionado(null)}
          onActualizado={() => { setSeleccionado(null); cargar(); }} />
      )}
    </div>
  );
}
