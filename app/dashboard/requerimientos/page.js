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

function PanelDetalle({ req, onClose }) {
  if (!req) return null;
  const completado = req.estado === 'completado';
  const items = req.items?.length
    ? req.items
    : req.tipo ? [{ tipo: req.tipo }] : [];
  const tituloResumen = items.map(i => i.tipo).join(', ') || '—';

  return (
    <div className="fixed inset-0 z-50 flex" onClick={onClose}>
      <div className="flex-1 bg-black/40 backdrop-blur-sm" />
      <div className="w-96 bg-white h-full shadow-2xl flex flex-col overflow-hidden"
        onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className="p-4 flex items-start justify-between shrink-0"
          style={{ background: completado ? '#166534' : ACCENT }}>
          <div className="flex-1 min-w-0 pr-2">
            <p className="text-white font-black text-sm leading-snug line-clamp-2">
              📋 {tituloResumen}
            </p>
            <p className="text-[11px] mt-1" style={{ color: 'rgba(255,255,255,0.75)' }}>
              {completado ? '✅ Completado' : '🕐 Pendiente'}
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
              <Fila label="📅 Fecha" valor={fmtFecha(req.fecha)} />
              {items.length === 1 ? (
                <Fila label="📦 Equipo" valor={items[0].tipo} />
              ) : (
                <div className="flex gap-2">
                  <span className="text-[11px] font-bold text-slate-400 w-32 shrink-0">📦 Equipos</span>
                  <div className="flex-1 space-y-0.5">
                    {items.map((it, i) => (
                      <p key={i} className="text-xs font-semibold text-slate-700">{it.tipo}</p>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Responsable */}
          <div>
            <SeccionPanel titulo="👤 Responsable" />
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2">
              <Fila label="👤 Nombre"    valor={req.nombre_responsable} />
              <Fila label="🔢 Código"    valor={req.codigo_responsable} />
              <Fila label="🏢 Unidad"    valor={req.unidad_negocio} />
              <Fila label="✅ Autoriza"  valor={req.nombre_autoriza} />
            </div>
          </div>

          {/* Activos fijos — solo completado */}
          {completado && (
            <div>
              <SeccionPanel titulo="🏷 Activos Fijos" />
              <div className="space-y-2">
                {items.map((item, idx) => {
                  const princip = item.codigo_principal
                    ?? (idx === 0 ? req.codigo_activo_principal : null);
                  const secund  = item.codigo_secundario
                    ?? (idx === 0 ? req.codigo_activo_secundario : null);
                  if (!princip && !secund) return null;
                  return (
                    <div key={idx}
                      className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-1.5">
                      {items.length > 1 && (
                        <p className="text-[10px] font-bold text-slate-500 uppercase mb-1">{item.tipo}</p>
                      )}
                      {princip && <Fila label="🏷 Principal"  valor={princip} />}
                      {secund  && <Fila label="🏷 Secundario" valor={secund}  />}
                    </div>
                  );
                })}
                {req.numero_requerimiento && (
                  <div className="bg-amber-50 border border-amber-200 rounded-xl p-3">
                    <Fila label="📝 N.º requerimiento" valor={req.numero_requerimiento} />
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Tarjeta de lista ──────────────────────────────────────────────────────────

function TarjetaReq({ req, onClick }) {
  const completado = req.estado === 'completado';
  const items = req.items?.length ? req.items : null;
  const tipoDisplay = items
    ? items.length === 1
      ? items[0].tipo
      : `${items[0].tipo} y ${items.length - 1} más`
    : (req.tipo || '—');

  return (
    <button onClick={() => onClick(req)}
      className="w-full text-left bg-white border border-slate-200 rounded-2xl p-4 hover:border-amber-300 hover:shadow-md transition-all group">
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-bold text-slate-400">
              📋 {items && items.length > 1 ? `${items.length} equipos` : 'Requerimiento'}
            </span>
          </div>
          <p className="text-sm font-bold text-slate-800 truncate group-hover:text-amber-700">
            {tipoDisplay}
          </p>
          {items && items.length > 1 && (
            <p className="text-[11px] text-slate-400 mt-0.5 truncate italic">
              {items.map(i => i.tipo).join(' · ')}
            </p>
          )}
          <p className="text-xs text-slate-500 mt-1">
            {req.nombre_responsable}
            {req.unidad_negocio ? ` · ${req.unidad_negocio}` : ''}
          </p>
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
    return [r.tipo, r.nombre_responsable, r.unidad_negocio,
            r.numero_requerimiento, r.fecha, r.codigo_responsable,
            r.nombre_autoriza]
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
        <PanelDetalle req={seleccionado} onClose={() => setSeleccionado(null)} />
      )}
    </div>
  );
}
