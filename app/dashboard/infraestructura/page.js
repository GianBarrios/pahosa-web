'use client';
import { useEffect, useState, useCallback } from 'react';
import { supabase } from '../../../lib/supabase';

const ACCENT = '#0EA5E9';
const TIPOS   = ['Torre', 'Antena', 'IP'];
const ESTADOS = ['Activo', 'En mantenimiento', 'Fuera de servicio', 'Baja'];
const VACIO   = { activo: '', nombre: '', tipo: 'Torre', serie: '', ubicacion: '', ip: '', estado: 'Activo' };

const TIPO_EMOJI = { Torre: '🗼', Antena: '📡', IP: '🌐' };

const BADGE_ESTADO = {
  'Activo':             'bg-sky-50 text-sky-700 border-sky-200',
  'En mantenimiento':   'bg-amber-50 text-amber-700 border-amber-200',
  'Fuera de servicio':  'bg-red-50 text-red-600 border-red-200',
  'Baja':               'bg-slate-100 text-slate-500 border-slate-300',
};

const BADGE_TIPO = {
  Torre:  'bg-indigo-50 text-indigo-700 border-indigo-200',
  Antena: 'bg-purple-50 text-purple-700 border-purple-200',
  IP:     'bg-sky-50 text-sky-700 border-sky-200',
};

function Spinner() {
  return (
    <div className="flex justify-center py-20">
      <svg className="w-8 h-8 animate-spin" style={{ color: ACCENT }} viewBox="0 0 24 24" fill="none">
        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
      </svg>
    </div>
  );
}

function Campo({ label, value, onChange, placeholder = '', optional, mono }) {
  return (
    <div>
      <label className="block text-xs font-semibold text-slate-600 mb-1">
        {label}{optional && <span className="text-slate-400 font-normal ml-1">(opcional)</span>}
      </label>
      <input type="text" value={value}
        onChange={e => onChange(mono ? e.target.value : e.target.value.toUpperCase())}
        placeholder={placeholder}
        className={`w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm bg-white focus:border-sky-400 focus:outline-none ${mono ? 'font-mono' : 'uppercase'}`} />
    </div>
  );
}

/* ── Modal formulario ────────────────────────────────────────────────────── */
function ModalInfra({ visible, onClose, registro, onGuardado }) {
  const esNuevo = !registro?.id;
  const [form,     setForm]  = useState({ ...VACIO });
  const [guardando, setG]    = useState(false);
  const [error,    setError] = useState('');

  useEffect(() => {
    if (!visible) return;
    setForm(registro ? { ...VACIO, ...registro } : { ...VACIO });
    setError('');
  }, [visible, registro]);

  const set = campo => val => setForm(f => ({ ...f, [campo]: val }));

  async function guardar(e) {
    e.preventDefault();
    if (!form.nombre.trim()) { setError('El nombre es obligatorio.'); return; }
    if (!form.tipo)          { setError('Selecciona un tipo.'); return; }
    setG(true); setError('');
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const fila = {
        tecnico_id: session?.user?.id ?? null,
        activo:     form.activo.trim()    || null,
        nombre:     form.nombre.trim().toUpperCase(),
        tipo:       form.tipo,
        serie:      form.serie.trim().toUpperCase()    || null,
        ubicacion:  form.ubicacion.trim().toUpperCase() || null,
        ip:         form.ip.trim()        || null,
        estado:     form.estado || 'Activo',
      };
      const { error: err } = esNuevo
        ? await supabase.from('infraestructura').insert(fila)
        : await supabase.from('infraestructura').update(fila).eq('id', registro.id);
      if (err) throw err;
      onGuardado();
    } catch (err) { setError(err.message); }
    finally { setG(false); }
  }

  if (!visible) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-end bg-black/40 backdrop-blur-sm">
      <div className="w-full max-w-md bg-white h-full overflow-y-auto shadow-2xl flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 sticky top-0 z-10"
          style={{ background: ACCENT }}>
          <div>
            <h2 className="text-base font-bold text-white">
              {esNuevo ? '➕ Nueva infraestructura' : `✏️ Editar ${form.tipo || 'infraestructura'}`}
            </h2>
            <p className="text-xs text-white/70 mt-0.5">Torres · Antenas · IPs</p>
          </div>
          <button onClick={onClose} className="text-white/70 hover:text-white p-1.5 rounded-lg hover:bg-white/10">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12"/>
            </svg>
          </button>
        </div>

        <form onSubmit={guardar} className="flex-1 p-6 space-y-4">
          {error && <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-xl px-3 py-2">{error}</p>}

          {/* Tipo */}
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-2">📂 Tipo *</label>
            <div className="flex gap-2">
              {TIPOS.map(t => (
                <button key={t} type="button" onClick={() => set('tipo')(t)}
                  className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-bold border transition-all ${
                    form.tipo === t ? 'text-white border-transparent' : 'bg-slate-50 text-slate-600 border-slate-200 hover:border-sky-300'
                  }`}
                  style={form.tipo === t ? { background: ACCENT } : {}}>
                  <span>{TIPO_EMOJI[t]}</span>{t}
                </button>
              ))}
            </div>
          </div>

          <Campo label="📛 Nombre *"         value={form.nombre}   onChange={set('nombre')}   placeholder="Ej: TORRE PRINCIPAL NORTE" />
          <Campo label="🔢 Código de activo" value={form.activo}   onChange={set('activo')}   placeholder="Ej: 00123" optional />
          <Campo label="🔖 Serie"            value={form.serie}    onChange={set('serie')}    placeholder="Número de serie" optional />
          <Campo label="📍 Ubicación"        value={form.ubicacion} onChange={set('ubicacion')} placeholder="Ej: EDIFICIO A, PISO 3" optional />
          <Campo label="🌐 Dirección IP"     value={form.ip}       onChange={set('ip')}       placeholder="Ej: 192.168.1.1" optional mono />

          {/* Estado */}
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-2">📊 Estado</label>
            <div className="flex flex-wrap gap-2">
              {ESTADOS.map(e => (
                <button key={e} type="button" onClick={() => set('estado')(e)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all ${
                    form.estado === e ? 'text-white border-transparent' : 'bg-slate-50 text-slate-600 border-slate-300'
                  }`}
                  style={form.estado === e ? { background: ACCENT } : {}}>
                  {e}
                </button>
              ))}
            </div>
          </div>

          <div className="sticky bottom-0 bg-white border-t border-slate-100 pt-4 pb-2 -mx-6 px-6 mt-4">
            <button type="submit" disabled={guardando}
              className="w-full text-white font-bold rounded-xl py-3 text-sm disabled:opacity-40"
              style={{ background: ACCENT }}>
              {guardando ? 'Guardando...' : esNuevo ? '➕ Registrar' : '💾 Guardar cambios'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ── Tarjeta ─────────────────────────────────────────────────────────────── */
function TarjetaInfra({ item, onEditar, onEliminar }) {
  const emoji = TIPO_EMOJI[item.tipo] || '🌐';
  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden hover:shadow-md transition-shadow">
      <div className="h-1.5" style={{ background: ACCENT }} />
      <div className="p-4">
        <div className="flex items-start justify-between gap-2 mb-3">
          <div className="flex-1 min-w-0">
            <p className="font-bold text-slate-800 text-sm leading-tight">{emoji} {item.nombre || '—'}</p>
            {item.activo && (
              <p className="text-xs font-mono text-sky-700 mt-0.5">#{item.activo}</p>
            )}
          </div>
          <div className="flex flex-col items-end gap-1 shrink-0">
            <span className={`text-[10px] font-bold border rounded-full px-2.5 py-0.5 ${BADGE_TIPO[item.tipo] || ''}`}>
              {item.tipo}
            </span>
            <span className={`text-[10px] font-bold border rounded-full px-2.5 py-0.5 ${BADGE_ESTADO[item.estado] || BADGE_ESTADO['Baja']}`}>
              {item.estado}
            </span>
          </div>
        </div>

        <div className="space-y-1 text-xs text-slate-500 mb-3">
          {item.ubicacion && <p>📍 <span className="font-medium text-slate-700">{item.ubicacion}</span></p>}
          {item.ip        && <p>🌐 <span className="font-mono text-slate-700">{item.ip}</span></p>}
          {item.serie     && <p>🔖 <span className="font-medium text-slate-700">{item.serie}</span></p>}
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-2.5">
          <button onClick={() => onEditar(item)} className="text-xs text-blue-600 hover:text-blue-800 font-semibold hover:underline">Editar</button>
          <button onClick={() => onEliminar(item.id)} className="text-xs text-red-400 hover:text-red-600 font-semibold hover:underline">Eliminar</button>
        </div>
      </div>
    </div>
  );
}

/* ── Página principal ────────────────────────────────────────────────────── */
export default function InfraestructuraPage() {
  const [lista,        setLista]        = useState([]);
  const [cargando,     setCargando]     = useState(true);
  const [busqueda,     setBusqueda]     = useState('');
  const [filtroTipo,   setFiltroTipo]   = useState('');
  const [filtroEstado, setFiltroEstado] = useState('');
  const [modal,        setModal]        = useState(false);
  const [seleccion,    setSeleccion]    = useState(null);

  const cargar = useCallback(async () => {
    setCargando(true);
    const { data } = await supabase.from('infraestructura').select('*').order('tipo').order('nombre');
    setLista(data || []);
    setCargando(false);
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  async function eliminar(id) {
    if (!confirm('¿Eliminar este registro?')) return;
    await supabase.from('infraestructura').delete().eq('id', id);
    cargar();
  }

  const filtrados = lista.filter(r => {
    const q   = busqueda.toLowerCase();
    const okQ = !q || [r.nombre, r.activo, r.serie, r.ubicacion, r.ip].some(v => (v || '').toLowerCase().includes(q));
    const okT = !filtroTipo   || r.tipo   === filtroTipo;
    const okE = !filtroEstado || r.estado === filtroEstado;
    return okQ && okT && okE;
  });

  const porTipo = tipo => lista.filter(r => r.tipo === tipo).length;

  return (
    <div className="p-4 sm:p-6 space-y-4 bg-slate-50 min-h-full">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-black text-slate-800">🗼 Infraestructura</h1>
          <p className="text-xs text-slate-400 mt-0.5">Torres · Antenas · IPs de red</p>
        </div>
        <button onClick={() => { setSeleccion(null); setModal(true); }}
          className="flex items-center gap-2 text-white text-sm font-bold rounded-xl px-4 py-2.5 shadow-sm"
          style={{ background: ACCENT }}>
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15"/>
          </svg>
          Nuevo registro
        </button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white border border-slate-200 rounded-2xl p-4 text-center shadow-sm">
          <p className="text-2xl font-black text-slate-800">{lista.length}</p>
          <p className="text-xs text-slate-500 mt-0.5">Total</p>
        </div>
        {TIPOS.map(t => (
          <div key={t} className="rounded-2xl p-4 text-center shadow-sm border"
            style={{ background: t === 'Torre' ? '#EEF2FF' : t === 'Antena' ? '#F5F3FF' : '#F0F9FF',
                     borderColor: t === 'Torre' ? '#C7D2FE' : t === 'Antena' ? '#DDD6FE' : '#BAE6FD' }}>
            <p className="text-2xl font-black"
              style={{ color: t === 'Torre' ? '#4338CA' : t === 'Antena' ? '#7C3AED' : ACCENT }}>
              {porTipo(t)}
            </p>
            <p className="text-xs mt-0.5 flex items-center justify-center gap-1"
              style={{ color: t === 'Torre' ? '#4338CA' : t === 'Antena' ? '#7C3AED' : ACCENT }}>
              {TIPO_EMOJI[t]} {t}s
            </p>
          </div>
        ))}
      </div>

      {/* Filtros */}
      <div className="flex flex-col sm:flex-row gap-3 bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
        <div className="relative flex-1">
          <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 15.803a7.5 7.5 0 0010.607 0z"/>
          </svg>
          <input type="text" placeholder="Buscar por nombre, activo, IP, ubicación..."
            value={busqueda} onChange={e => setBusqueda(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 border border-slate-300 rounded-xl text-sm bg-white focus:outline-none" />
        </div>
        <select value={filtroTipo} onChange={e => setFiltroTipo(e.target.value)}
          className="border border-slate-300 rounded-xl px-3 py-2 text-sm bg-white focus:outline-none min-w-[130px] text-slate-700">
          <option value="">Todos los tipos</option>
          {TIPOS.map(t => <option key={t}>{t}</option>)}
        </select>
        <select value={filtroEstado} onChange={e => setFiltroEstado(e.target.value)}
          className="border border-slate-300 rounded-xl px-3 py-2 text-sm bg-white focus:outline-none min-w-[150px] text-slate-700">
          <option value="">Todos los estados</option>
          {ESTADOS.map(e => <option key={e}>{e}</option>)}
        </select>
        {(busqueda || filtroTipo || filtroEstado) && (
          <button onClick={() => { setBusqueda(''); setFiltroTipo(''); setFiltroEstado(''); }}
            className="text-xs text-slate-400 hover:text-slate-700 border border-slate-200 rounded-xl px-3 py-2">
            ✕ Limpiar
          </button>
        )}
      </div>

      <p className="text-xs text-slate-500 font-medium px-1">{filtrados.length} registro{filtrados.length !== 1 ? 's' : ''}</p>

      {cargando ? <Spinner /> : filtrados.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm py-20 text-center">
          <p className="text-4xl mb-3">🗼</p>
          <p className="text-slate-600 font-bold text-sm">Sin registros de infraestructura</p>
          <p className="text-slate-400 text-xs mt-1">
            {busqueda || filtroTipo || filtroEstado ? 'Prueba con otros filtros' : 'Registra la primera torre, antena o IP'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtrados.map(item => (
            <TarjetaInfra key={item.id} item={item}
              onEditar={r => { setSeleccion(r); setModal(true); }}
              onEliminar={eliminar} />
          ))}
        </div>
      )}

      <ModalInfra visible={modal} onClose={() => setModal(false)}
        registro={seleccion} onGuardado={() => { setModal(false); cargar(); }} />
    </div>
  );
}
