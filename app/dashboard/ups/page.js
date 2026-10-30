'use client';
import { useEffect, useState, useCallback } from 'react';
import { supabase } from '../../../lib/supabase';

const ACCENT = '#0a0a0a';
const INK    = '#fafafa';
const ESTADOS = ['Activo', 'En mantenimiento', 'Fuera de servicio', 'Baja'];
const VACIO   = { activo: '', nombre: '', serie: '', antiguedad: '', estado: 'Activo' };

const BADGE = {
  'Activo':             'bg-[#f5f5f5] text-[#0a0a0a] border-[#f5f5f5]',
  'En mantenimiento':   'bg-[#f5f5f5] text-[#0a0a0a] border-[#f5f5f5]',
  'Fuera de servicio':  'bg-[#fee2e2] text-[#e7000b] border-[#e7000b]',
  'Baja':               'bg-[#e5e5e5] text-[#737373] border-[#e5e5e5]',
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

function Campo({ label, value, onChange, placeholder = '', type = 'text', optional }) {
  return (
    <div>
      <label className="block text-xs font-semibold text-[#171717] mb-1">
        {label}{optional && <span className="text-[#737373] font-normal ml-1">(opcional)</span>}
      </label>
      <input type={type} value={value}
        onChange={e => onChange(e.target.value.toUpperCase())}
        placeholder={placeholder}
        className="w-full border border-[#e5e5e5] rounded-[18px] px-3.5 py-2.5 text-sm bg-white focus:border-[#171717] focus:outline-none" />
    </div>
  );
}

/* ── Modal formulario ────────────────────────────────────────────────────── */
function ModalUps({ visible, onClose, registro, onGuardado }) {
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
    setG(true); setError('');
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const fila = {
        tecnico_id: session?.user?.id ?? null,
        activo:     form.activo.trim()                   || null,
        nombre:     form.nombre.trim().toUpperCase(),
        serie:      form.serie.trim().toUpperCase()      || null,
        antiguedad: form.antiguedad.trim().toUpperCase() || null,
        estado:     form.estado || 'Activo',
      };
      const { error: err } = esNuevo
        ? await supabase.from('ups').insert(fila)
        : await supabase.from('ups').update(fila).eq('id', registro.id);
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
            <h2 className="text-base font-bold" style={{ color: INK }}>🔋 {esNuevo ? 'Nuevo UPS' : 'Editar UPS'}</h2>
            <p className="text-xs mt-0.5" style={{ color: INK, opacity: 0.7 }}>Sistema de alimentación ininterrumpida</p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-[18px] hover:bg-black/5" style={{ color: INK, opacity: 0.7 }}>
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12"/>
            </svg>
          </button>
        </div>

        <form onSubmit={guardar} className="flex-1 p-6 space-y-4">
          {error && <p className="text-xs text-[#e7000b] bg-[#fee2e2] border border-[#e7000b] rounded-[18px] px-3 py-2">{error}</p>}

          <Campo label="🔢 Código de activo" value={form.activo} onChange={set('activo')}
            placeholder="Ej: 00123" optional />

          <Campo label="📛 Nombre *" value={form.nombre} onChange={set('nombre')}
            placeholder="Ej: UPS SALA DE SERVIDORES" />

          <Campo label="🔖 Serie" value={form.serie} onChange={set('serie')}
            placeholder="Número de serie" optional />

          <Campo label="📅 Antigüedad" value={form.antiguedad} onChange={set('antiguedad')}
            placeholder="Ej: 2021, 5 AÑOS..." optional />

          <div>
            <label className="block text-xs font-semibold text-[#171717] mb-2">📊 Estado</label>
            <div className="flex flex-wrap gap-2">
              {ESTADOS.map(e => (
                <button key={e} type="button" onClick={() => set('estado')(e)}
                  className={`px-3 py-1.5 rounded-[18px] text-xs font-bold border transition-all ${
                    form.estado === e ? 'border-transparent' : 'bg-[#f5f5f5] text-[#171717] border-[#e5e5e5]'
                  }`}
                  style={form.estado === e ? { background: ACCENT, color: INK } : {}}>
                  {e}
                </button>
              ))}
            </div>
          </div>

          <div className="sticky bottom-0 bg-white border-t border-[#e5e5e5] pt-4 pb-2 -mx-6 px-6 mt-4">
            <button type="submit" disabled={guardando}
              className="w-full font-bold rounded-[18px] py-3 text-sm transition-colors disabled:opacity-40"
              style={{ background: ACCENT, color: INK }}>
              {guardando ? 'Guardando...' : esNuevo ? '🔋 Registrar UPS' : '💾 Guardar cambios'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ── Tarjeta UPS ─────────────────────────────────────────────────────────── */
function TarjetaUps({ ups, onEditar, onEliminar }) {
  return (
    <div className="bg-white rounded-[24px] border border-[#e5e5e5] shadow-sm overflow-hidden hover:shadow-md transition-shadow">
      <div className="h-1.5" style={{ background: ACCENT }} />
      <div className="p-4">
        <div className="flex items-start justify-between gap-2 mb-3">
          <div className="flex-1 min-w-0">
            <p className="font-bold text-[#0a0a0a] text-sm leading-tight">🔋 {ups.nombre || '—'}</p>
            {ups.activo && (
              <p className="text-xs font-mono text-[#0a0a0a] mt-0.5">#{ups.activo}</p>
            )}
          </div>
          <span className={`text-[10px] font-bold border rounded-full px-2.5 py-1 shrink-0 ${BADGE[ups.estado] || BADGE['Baja']}`}>
            {ups.estado || 'Activo'}
          </span>
        </div>

        <div className="space-y-1 text-xs text-[#737373] mb-3">
          {ups.serie      && <p>🔖 Serie: <span className="font-medium text-[#0a0a0a]">{ups.serie}</span></p>}
          {ups.antiguedad && <p>📅 Antigüedad: <span className="font-medium text-[#0a0a0a]">{ups.antiguedad}</span></p>}
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-[#e5e5e5] pt-2.5">
          <button onClick={() => onEditar(ups)} className="text-xs text-[#0a0a0a] hover:text-[#0a0a0a] font-semibold hover:underline">Editar</button>
          <button onClick={() => onEliminar(ups.id)} className="text-xs text-[#e7000b] hover:text-[#e7000b] font-semibold hover:underline">Eliminar</button>
        </div>
      </div>
    </div>
  );
}

/* ── Página principal ────────────────────────────────────────────────────── */
export default function UpsPage() {
  const [lista,        setLista]        = useState([]);
  const [cargando,     setCargando]     = useState(true);
  const [busqueda,     setBusqueda]     = useState('');
  const [filtroEstado, setFiltroEstado] = useState('');
  const [modal,        setModal]        = useState(false);
  const [seleccion,    setSeleccion]    = useState(null);

  const cargar = useCallback(async () => {
    setCargando(true);
    const { data } = await supabase.from('ups').select('*').order('nombre');
    setLista(data || []);
    setCargando(false);
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  async function eliminar(id) {
    if (!confirm('¿Eliminar este UPS?')) return;
    await supabase.from('ups').delete().eq('id', id);
    cargar();
  }

  const filtrados = lista.filter(r => {
    const q  = busqueda.toLowerCase();
    const okQ = !q || [r.nombre, r.activo, r.serie, r.antiguedad].some(v => (v || '').toLowerCase().includes(q));
    const okE = !filtroEstado || r.estado === filtroEstado;
    return okQ && okE;
  });

  const activos   = lista.filter(r => r.estado === 'Activo').length;
  const inactivos = lista.filter(r => r.estado !== 'Activo').length;

  return (
    <div className="p-4 sm:p-6 space-y-4 bg-[#f5f5f5] min-h-full">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-black text-[#0a0a0a]">🔋 Inventario de UPS</h1>
          <p className="text-xs text-[#737373] mt-0.5">Sistemas de alimentación ininterrumpida</p>
        </div>
        <button onClick={() => { setSeleccion(null); setModal(true); }}
          className="flex items-center gap-2 text-sm font-bold rounded-[18px] px-4 py-2.5 shadow-sm"
          style={{ background: ACCENT, color: INK }}>
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15"/>
          </svg>
          Nuevo UPS
        </button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-3 gap-3">
        <div className="bg-white border border-[#e5e5e5] rounded-[24px] p-4 text-center shadow-sm">
          <p className="text-2xl font-black text-[#0a0a0a]">{lista.length}</p>
          <p className="text-xs text-[#737373] mt-0.5">Total</p>
        </div>
        <div className="bg-[#f5f5f5] border border-[#f5f5f5] rounded-[24px] p-4 text-center shadow-sm">
          <p className="text-2xl font-black text-[#0a0a0a]">{activos}</p>
          <p className="text-xs text-[#0a0a0a] mt-0.5">Activos</p>
        </div>
        <div className="bg-[#f5f5f5] border border-[#f5f5f5] rounded-[24px] p-4 text-center shadow-sm">
          <p className="text-2xl font-black text-[#0a0a0a]">{inactivos}</p>
          <p className="text-xs text-[#0a0a0a] mt-0.5">Inactivos</p>
        </div>
      </div>

      {/* Filtros */}
      <div className="flex flex-col sm:flex-row gap-3 bg-white border border-[#e5e5e5] rounded-[24px] p-4 shadow-sm">
        <div className="relative flex-1">
          <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#737373]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 15.803a7.5 7.5 0 0010.607 0z"/>
          </svg>
          <input type="text" placeholder="Buscar por nombre, activo, serie..."
            value={busqueda} onChange={e => setBusqueda(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 border border-[#e5e5e5] rounded-[18px] text-sm bg-white focus:outline-none" />
        </div>
        <select value={filtroEstado} onChange={e => setFiltroEstado(e.target.value)}
          className="border border-[#e5e5e5] rounded-[18px] px-3 py-2 text-sm bg-white focus:outline-none min-w-[150px] text-[#0a0a0a]">
          <option value="">Todos los estados</option>
          {ESTADOS.map(e => <option key={e}>{e}</option>)}
        </select>
        {(busqueda || filtroEstado) && (
          <button onClick={() => { setBusqueda(''); setFiltroEstado(''); }}
            className="text-xs text-[#737373] hover:text-[#0a0a0a] border border-[#e5e5e5] rounded-[18px] px-3 py-2">
            ✕ Limpiar
          </button>
        )}
      </div>

      <p className="text-xs text-[#737373] font-medium px-1">{filtrados.length} UPS</p>

      {cargando ? <Spinner /> : filtrados.length === 0 ? (
        <div className="bg-white rounded-[24px] border border-[#e5e5e5] shadow-sm py-20 text-center">
          <p className="text-4xl mb-3">🔋</p>
          <p className="text-[#171717] font-bold text-sm">Sin registros de UPS</p>
          <p className="text-[#737373] text-xs mt-1">{busqueda || filtroEstado ? 'Prueba con otros filtros' : 'Registra el primer UPS'}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtrados.map(ups => (
            <TarjetaUps key={ups.id} ups={ups}
              onEditar={r => { setSeleccion(r); setModal(true); }}
              onEliminar={eliminar} />
          ))}
        </div>
      )}

      <ModalUps visible={modal} onClose={() => setModal(false)}
        registro={seleccion} onGuardado={() => { setModal(false); cargar(); }} />
    </div>
  );
}
