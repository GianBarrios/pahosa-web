'use client';
import { useEffect, useState, useCallback } from 'react';
import { supabase } from '../../../lib/supabase';

// ── Constantes ────────────────────────────────────────────────────────────────
const TIPOS = [
  'Preventivo', 'Correctivo', 'Predictivo', 'Aire Acondicionado',
  'Red / Cableado', 'UPS / Eléctrico', 'Impresora', 'Servidor', 'Otro',
];
const ESTADOS   = ['Programado', 'En ejecución', 'Completado', 'Cancelado'];
const PRIORIDADES = ['Alta', 'Media', 'Baja'];

const BADGE_ESTADO = {
  'Programado':    'bg-blue-100 text-blue-700 border-blue-200',
  'En ejecución':  'bg-amber-100 text-amber-700 border-amber-200',
  'Completado':    'bg-emerald-100 text-emerald-700 border-emerald-200',
  'Cancelado':     'bg-slate-100 text-slate-500 border-slate-300',
};
const DOT_ESTADO = {
  'Programado':   'bg-blue-400',
  'En ejecución': 'bg-amber-400',
  'Completado':   'bg-emerald-400',
  'Cancelado':    'bg-slate-400',
};
const BADGE_PRIO = {
  'Alta':  'bg-red-50 text-red-600 border-red-200',
  'Media': 'bg-amber-50 text-amber-600 border-amber-200',
  'Baja':  'bg-slate-100 text-slate-500 border-slate-200',
};

const VACIO = {
  fecha: '', tipo: '', equipo: '', finca: '', descripcion: '',
  prioridad: 'Media', estado: 'Programado',
  tecnico_asignado: '', proxima_fecha: '', observaciones: '',
};

function Spinner() {
  return (
    <div className="flex justify-center py-20">
      <svg className="w-8 h-8 animate-spin text-orange-500" viewBox="0 0 24 24" fill="none">
        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
      </svg>
    </div>
  );
}

function Campo({ label, value, onChange, placeholder = '', type = 'text', multiline = false }) {
  const cls = "w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm text-slate-800 placeholder-slate-400 bg-white focus:border-orange-400 focus:outline-none";
  return (
    <div>
      <label className="block text-xs font-semibold text-slate-600 mb-1">{label}</label>
      {multiline
        ? <textarea value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder}
            rows={3} className={cls + ' resize-none'} />
        : <input type={type} value={value} onChange={e => onChange(e.target.value)}
            placeholder={placeholder} className={cls} />
      }
    </div>
  );
}

function Chips({ label, opciones, valor, onChange, badge = {} }) {
  return (
    <div>
      <label className="block text-xs font-semibold text-slate-600 mb-1">{label}</label>
      <div className="flex flex-wrap gap-2">
        {opciones.map(o => (
          <button key={o} type="button" onClick={() => onChange(o)}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all ${
              valor === o
                ? (badge[o] || 'bg-orange-500 text-white border-orange-600')
                : 'bg-slate-50 text-slate-600 border-slate-300 hover:border-orange-300'
            }`}>
            {o}
          </button>
        ))}
      </div>
    </div>
  );
}

// ── Modal ─────────────────────────────────────────────────────────────────────
function ModalMantenimiento({ visible, onClose, registro, onGuardado }) {
  const esNuevo = !registro?.id;
  const [form, setForm]       = useState(VACIO);
  const [guardando, setGuard] = useState(false);
  const [error, setError]     = useState('');

  useEffect(() => {
    if (!visible) return;
    if (registro) {
      setForm({ ...VACIO, ...registro });
    } else {
      const hoy = new Date().toISOString().split('T')[0];
      setForm({ ...VACIO, fecha: hoy });
    }
    setError('');
  }, [visible, registro]);

  const set = campo => val => setForm(f => ({ ...f, [campo]: val }));

  async function guardar(e) {
    e.preventDefault();
    if (!form.descripcion.trim()) { setError('La descripción es obligatoria.'); return; }
    setGuard(true); setError('');
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error('No autenticado');
      const fila = {
        tecnico_id:       session.user.id,
        fecha:            form.fecha || null,
        tipo:             form.tipo,
        equipo:           form.equipo,
        finca:            form.finca,
        descripcion:      form.descripcion,
        prioridad:        form.prioridad,
        estado:           form.estado,
        tecnico_asignado: form.tecnico_asignado,
        proxima_fecha:    form.proxima_fecha || null,
        observaciones:    form.observaciones,
      };
      if (esNuevo) {
        const { error } = await supabase.from('mantenimientos').insert(fila);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('mantenimientos').update(fila).eq('id', registro.id);
        if (error) throw error;
      }
      onGuardado();
    } catch (err) { setError(err.message); }
    finally { setGuard(false); }
  }

  if (!visible) return null;

  const CHIP_ESTADO = {
    'Programado':   'bg-blue-500 text-white border-blue-600',
    'En ejecución': 'bg-amber-500 text-white border-amber-600',
    'Completado':   'bg-emerald-600 text-white border-emerald-700',
    'Cancelado':    'bg-slate-400 text-white border-slate-500',
  };
  const CHIP_PRIO = {
    'Alta':  'bg-red-100 text-red-700 border-red-300',
    'Media': 'bg-amber-100 text-amber-700 border-amber-300',
    'Baja':  'bg-slate-200 text-slate-600 border-slate-300',
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-end bg-black/40 backdrop-blur-sm">
      <div className="w-full max-w-lg bg-white h-full overflow-y-auto shadow-2xl flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-[#7c2d12] sticky top-0 z-10">
          <div>
            <h2 className="text-base font-bold text-white">{esNuevo ? 'Nuevo Mantenimiento' : 'Editar Mantenimiento'}</h2>
            <p className="text-xs text-orange-200 mt-0.5">Registro de mantenimientos técnicos</p>
          </div>
          <button onClick={onClose} className="text-orange-200 hover:text-white p-1.5 rounded-lg hover:bg-white/10">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12"/>
            </svg>
          </button>
        </div>

        <form onSubmit={guardar} className="flex-1 p-6 space-y-4">
          {error && <p className="text-red-600 text-xs bg-red-50 border border-red-200 rounded-xl px-3 py-2">{error}</p>}

          <div className="grid grid-cols-2 gap-3">
            <Campo label="Fecha de mantenimiento" value={form.fecha} onChange={set('fecha')} type="date" />
            <Campo label="Finca / Localidad" value={form.finca} onChange={set('finca')} placeholder="Nombre de la finca" />
          </div>

          <Chips label="Tipo de mantenimiento" opciones={TIPOS} valor={form.tipo} onChange={set('tipo')} />

          <div className="grid grid-cols-2 gap-3">
            <Campo label="Equipo / Activo" value={form.equipo} onChange={set('equipo')} placeholder="Ej: AC Sala de Servidores" />
            <Campo label="Técnico asignado" value={form.tecnico_asignado} onChange={set('tecnico_asignado')} placeholder="Nombre del técnico" />
          </div>

          <Campo label="Descripción del mantenimiento *" value={form.descripcion} onChange={set('descripcion')}
            placeholder="Describe el trabajo realizado o a realizar..." multiline />

          <div className="grid grid-cols-2 gap-4">
            <Chips label="Prioridad" opciones={PRIORIDADES} valor={form.prioridad} onChange={set('prioridad')} badge={CHIP_PRIO} />
            <Chips label="Estado" opciones={ESTADOS} valor={form.estado} onChange={set('estado')} badge={CHIP_ESTADO} />
          </div>

          <Campo label="Próxima fecha programada" value={form.proxima_fecha} onChange={set('proxima_fecha')} type="date" />

          <Campo label="Observaciones / Notas" value={form.observaciones} onChange={set('observaciones')}
            placeholder="Repuestos utilizados, notas adicionales..." multiline />

          <div className="sticky bottom-0 bg-white border-t border-slate-200 pt-4 mt-4 -mx-6 px-6 pb-6">
            <button type="submit" disabled={guardando}
              className="w-full bg-[#7c2d12] hover:bg-[#9a3412] disabled:bg-slate-300 text-white font-bold rounded-xl py-3 text-sm transition-colors">
              {guardando ? 'Guardando...' : esNuevo ? '🔧  Registrar mantenimiento' : '💾  Guardar cambios'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── Tarjeta ───────────────────────────────────────────────────────────────────
function TarjetaMantenimiento({ mant, onEditar, onEliminar }) {
  const fecha = mant.fecha
    ? new Date(mant.fecha + 'T00:00:00').toLocaleDateString('es-GT', { day: '2-digit', month: 'short', year: 'numeric' })
    : '—';
  const proximaFecha = mant.proxima_fecha
    ? new Date(mant.proxima_fecha + 'T00:00:00').toLocaleDateString('es-GT', { day: '2-digit', month: 'short', year: 'numeric' })
    : null;

  return (
    <div className={`bg-white rounded-2xl border shadow-sm overflow-hidden hover:shadow-md transition-shadow ${
      mant.estado === 'Programado' ? 'border-blue-200' :
      mant.estado === 'En ejecución' ? 'border-amber-200' :
      mant.estado === 'Completado' ? 'border-emerald-200' : 'border-slate-200'
    }`}>
      <div className={`h-1 ${DOT_ESTADO[mant.estado] || 'bg-slate-300'}`} />
      <div className="p-4">
        <div className="flex items-start gap-2 mb-2">
          <div className="flex-1 min-w-0">
            <p className="font-bold text-slate-800 text-sm leading-tight truncate">{mant.descripcion || '—'}</p>
            {mant.equipo && <p className="text-xs text-slate-500 mt-0.5 truncate">🔧 {mant.equipo}</p>}
          </div>
          <span className={`text-[10px] font-bold border rounded-full px-2 py-0.5 shrink-0 ${BADGE_PRIO[mant.prioridad] || 'bg-slate-100 text-slate-500 border-slate-200'}`}>
            {mant.prioridad || '—'}
          </span>
        </div>

        <div className="flex flex-wrap gap-1.5 mb-3">
          <span className={`text-[10px] font-semibold border rounded-full px-2 py-0.5 ${BADGE_ESTADO[mant.estado] || 'bg-slate-100 text-slate-500 border-slate-200'}`}>
            {mant.estado || 'Programado'}
          </span>
          {mant.tipo && (
            <span className="text-[10px] font-medium bg-orange-50 text-orange-600 border border-orange-200 rounded-full px-2 py-0.5">
              {mant.tipo}
            </span>
          )}
          {mant.finca && (
            <span className="text-[10px] font-medium bg-blue-50 text-blue-600 border border-blue-200 rounded-full px-2 py-0.5">
              📍 {mant.finca}
            </span>
          )}
        </div>

        {mant.tecnico_asignado && (
          <p className="text-xs text-slate-500 mb-2">👤 {mant.tecnico_asignado}</p>
        )}

        {mant.observaciones && (
          <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 mb-3 line-clamp-2">
            {mant.observaciones}
          </p>
        )}

        {proximaFecha && (
          <p className="text-[10px] text-blue-600 bg-blue-50 border border-blue-200 rounded-lg px-2 py-1 mb-2">
            📅 Próximo: {proximaFecha}
          </p>
        )}

        <div className="flex items-center justify-between border-t border-slate-100 pt-2.5 mt-1">
          <p className="text-[10px] text-slate-400">{fecha}</p>
          <div className="flex items-center gap-3">
            <button onClick={() => onEditar(mant)} className="text-xs text-blue-600 hover:text-blue-800 font-semibold hover:underline">Editar</button>
            <button onClick={() => onEliminar(mant.id)} className="text-xs text-red-400 hover:text-red-600 font-semibold hover:underline">Eliminar</button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Página principal ──────────────────────────────────────────────────────────
export default function MantenimientosPage() {
  const [registros,    setRegistros]    = useState([]);
  const [cargando,     setCargando]     = useState(true);
  const [busqueda,     setBusqueda]     = useState('');
  const [filtroEstado, setFiltroEstado] = useState('');
  const [filtroPrio,   setFiltroPrio]   = useState('');
  const [modal,        setModal]        = useState(false);
  const [seleccion,    setSeleccion]    = useState(null);

  const cargar = useCallback(async () => {
    setCargando(true);
    const { data } = await supabase.from('mantenimientos').select('*').order('created_at', { ascending: false });
    setRegistros(data || []);
    setCargando(false);
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  async function eliminar(id) {
    if (!confirm('¿Eliminar este mantenimiento?')) return;
    await supabase.from('mantenimientos').delete().eq('id', id);
    cargar();
  }

  const filtrados = registros.filter(r => {
    const q = busqueda.toLowerCase();
    const okQ = !q || [r.descripcion, r.equipo, r.finca, r.tipo, r.tecnico_asignado].some(v => (v || '').toLowerCase().includes(q));
    const okE = !filtroEstado || r.estado === filtroEstado;
    const okP = !filtroPrio  || r.prioridad === filtroPrio;
    return okQ && okE && okP;
  });

  const stats = {
    programados: registros.filter(r => r.estado === 'Programado').length,
    enEjecucion: registros.filter(r => r.estado === 'En ejecución').length,
    completados: registros.filter(r => r.estado === 'Completado').length,
    altas:       registros.filter(r => r.prioridad === 'Alta').length,
  };

  return (
    <div className="p-4 sm:p-6 space-y-4 bg-slate-50 min-h-full">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-black text-slate-800">Mantenimientos</h1>
          <p className="text-xs text-slate-400 mt-0.5">Registro y seguimiento de mantenimientos técnicos</p>
        </div>
        <button onClick={() => { setSeleccion(null); setModal(true); }}
          className="flex items-center gap-2 bg-[#7c2d12] hover:bg-[#9a3412] text-white text-sm font-bold rounded-xl px-4 py-2.5 shadow-sm transition-colors">
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15"/>
          </svg>
          Nuevo mantenimiento
        </button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Programados',  val: stats.programados, bg: 'bg-blue-50 border-blue-200',       txt: 'text-blue-700'    },
          { label: 'En ejecución', val: stats.enEjecucion, bg: 'bg-amber-50 border-amber-200',     txt: 'text-amber-700'  },
          { label: 'Completados',  val: stats.completados, bg: 'bg-emerald-50 border-emerald-200', txt: 'text-emerald-700' },
          { label: 'Prioridad Alta', val: stats.altas,     bg: 'bg-red-50 border-red-200',         txt: 'text-red-700'    },
        ].map(k => (
          <div key={k.label} className={`rounded-2xl border p-4 ${k.bg}`}>
            <p className={`text-2xl font-black ${k.txt}`}>{k.val}</p>
            <p className="text-xs text-slate-500 mt-0.5">{k.label}</p>
          </div>
        ))}
      </div>

      {/* Filtros */}
      <div className="flex flex-col sm:flex-row gap-3 bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
        <div className="relative flex-1">
          <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 15.803a7.5 7.5 0 0010.607 0z"/>
          </svg>
          <input type="text" placeholder="Buscar por descripción, equipo, finca, técnico..."
            value={busqueda} onChange={e => setBusqueda(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 border border-slate-300 rounded-xl text-sm bg-white focus:border-orange-400 focus:outline-none" />
        </div>
        <select value={filtroEstado} onChange={e => setFiltroEstado(e.target.value)}
          className="border border-slate-300 rounded-xl px-3 py-2 text-sm bg-white focus:border-orange-400 focus:outline-none min-w-[140px] text-slate-700">
          <option value="">Todos los estados</option>
          {ESTADOS.map(e => <option key={e}>{e}</option>)}
        </select>
        <select value={filtroPrio} onChange={e => setFiltroPrio(e.target.value)}
          className="border border-slate-300 rounded-xl px-3 py-2 text-sm bg-white focus:border-orange-400 focus:outline-none min-w-[120px] text-slate-700">
          <option value="">Toda prioridad</option>
          {PRIORIDADES.map(p => <option key={p}>{p}</option>)}
        </select>
        {(busqueda || filtroEstado || filtroPrio) && (
          <button onClick={() => { setBusqueda(''); setFiltroEstado(''); setFiltroPrio(''); }}
            className="text-xs text-slate-400 hover:text-slate-700 border border-slate-200 rounded-xl px-3 py-2 transition-colors">
            ✕ Limpiar
          </button>
        )}
      </div>

      <p className="text-xs text-slate-500 font-medium px-1">
        {filtrados.length} mantenimiento{filtrados.length !== 1 ? 's' : ''}{(busqueda || filtroEstado || filtroPrio) ? ' encontrados' : ''}
      </p>

      {/* Lista */}
      {cargando ? <Spinner /> : filtrados.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm py-20 text-center">
          <p className="text-4xl mb-3">🔧</p>
          <p className="text-slate-600 font-bold text-sm">Sin mantenimientos</p>
          <p className="text-slate-400 text-xs mt-1">
            {busqueda || filtroEstado || filtroPrio ? 'Prueba con otros filtros' : 'Registra el primer mantenimiento técnico'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtrados.map(mant => (
            <TarjetaMantenimiento key={mant.id} mant={mant}
              onEditar={m => { setSeleccion(m); setModal(true); }}
              onEliminar={eliminar} />
          ))}
        </div>
      )}

      <ModalMantenimiento visible={modal} onClose={() => setModal(false)}
        registro={seleccion} onGuardado={() => { setModal(false); cargar(); }} />
    </div>
  );
}
