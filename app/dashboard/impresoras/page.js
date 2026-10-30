'use client';
import { useEffect, useState, useCallback } from 'react';
import { supabase } from '../../../lib/supabase';

const ACCENT = '#f9a600';
const INK    = '#261b07';
const ESTADOS = ['Activo', 'En mantenimiento', 'Fuera de servicio', 'Baja'];
const VACIO   = {
  activo: '', empresa: '', modelo: '', serie: '',
  modelo_toner: '', ubicacion: '', ip: '', estado: 'Activo',
};

const BADGE = {
  'Activo':             'bg-[#d5befa] text-[#261b07] border-[#d5befa]',
  'En mantenimiento':   'bg-[#f8da9d] text-[#261b07] border-[#f8da9d]',
  'Fuera de servicio':  'bg-[#fbe4e0] text-[#f0624f] border-[#f0624f]',
  'Baja':               'bg-[#e3dfd5] text-[#8f897e] border-[#d5d2cd]',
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

function Campo({ label, value, onChange, placeholder = '', upper = true, optional }) {
  return (
    <div>
      <label className="block text-xs font-semibold text-[#61594a] mb-1">
        {label}{optional && <span className="text-[#aca89f] font-normal ml-1">(opcional)</span>}
      </label>
      <input type="text" value={value}
        onChange={e => onChange(upper ? e.target.value.toUpperCase() : e.target.value)}
        placeholder={placeholder}
        className="w-full border border-[#d5d2cd] rounded-lg px-3.5 py-2.5 text-sm bg-white focus:border-[#d5befa] focus:outline-none" />
    </div>
  );
}

/* ── Modal formulario ────────────────────────────────────────────────────── */
function ModalImpresora({ visible, onClose, registro, onGuardado }) {
  const esNuevo = !registro?.id;
  const [form,      setForm] = useState({ ...VACIO });
  const [guardando, setG]    = useState(false);
  const [error,     setErr]  = useState('');

  useEffect(() => {
    if (!visible) return;
    setForm(registro ? { ...VACIO, ...registro } : { ...VACIO });
    setErr('');
  }, [visible, registro]);

  const set = campo => val => setForm(f => ({ ...f, [campo]: val }));

  async function guardar(e) {
    e.preventDefault();
    if (!form.modelo.trim())  { setErr('El modelo es obligatorio.');  return; }
    if (!form.empresa.trim()) { setErr('La empresa es obligatoria.'); return; }
    setG(true); setErr('');
    try {
      const fila = {
        activo:       form.activo.trim()                      || null,
        empresa:      form.empresa.trim().toUpperCase(),
        modelo:       form.modelo.trim().toUpperCase(),
        serie:        form.serie.trim().toUpperCase()         || null,
        modelo_toner: form.modelo_toner.trim().toUpperCase()  || null,
        ubicacion:    form.ubicacion.trim().toUpperCase()     || null,
        ip:           form.ip.trim()                          || null,
        estado:       form.estado || 'Activo',
      };
      const { error: err } = esNuevo
        ? await supabase.from('impresoras').insert(fila)
        : await supabase.from('impresoras').update(fila).eq('id', registro.id);
      if (err) throw err;
      onGuardado();
    } catch (err) { setErr(err.message); }
    finally { setG(false); }
  }

  if (!visible) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-end bg-black/40 backdrop-blur-sm">
      <div className="w-full max-w-md bg-white h-full overflow-y-auto shadow-2xl flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 sticky top-0 z-10"
          style={{ background: ACCENT }}>
          <div>
            <h2 className="text-base font-bold" style={{ color: INK }}>🖨️ {esNuevo ? 'Nueva Impresora' : 'Editar Impresora'}</h2>
            <p className="text-xs mt-0.5" style={{ color: INK, opacity: 0.7 }}>Registro de equipo de impresión</p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-black/5" style={{ color: INK, opacity: 0.7 }}>
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12"/>
            </svg>
          </button>
        </div>

        <form onSubmit={guardar} className="flex-1 p-6 space-y-4">
          {error && <p className="text-xs text-[#f0624f] bg-[#fbe4e0] border border-[#f0624f] rounded-lg px-3 py-2">{error}</p>}

          <Campo label="🔢 Código de activo" value={form.activo} onChange={set('activo')}
            placeholder="Ej: 00456" optional />

          <Campo label="🏢 Empresa *" value={form.empresa} onChange={set('empresa')}
            placeholder="Ej: RICOH, XEROX, CANELLA..." />

          <Campo label="📋 Modelo *" value={form.modelo} onChange={set('modelo')}
            placeholder="Ej: MP C307" />

          <Campo label="🔖 Serie" value={form.serie} onChange={set('serie')}
            placeholder="Número de serie" optional />

          <Campo label="🖨️ Modelo de tóner" value={form.modelo_toner} onChange={set('modelo_toner')}
            placeholder="Ej: SP C250DN" optional />

          <Campo label="📍 Ubicación" value={form.ubicacion} onChange={set('ubicacion')}
            placeholder="Ej: OFICINA CENTRAL, PISO 2" optional />

          <Campo label="🌐 Dirección IP" value={form.ip} onChange={set('ip')}
            placeholder="Ej: 192.168.1.100" upper={false} optional />

          <div>
            <label className="block text-xs font-semibold text-[#61594a] mb-2">📊 Estado</label>
            <div className="flex flex-wrap gap-2">
              {ESTADOS.map(e => (
                <button key={e} type="button" onClick={() => set('estado')(e)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all ${
                    form.estado === e ? 'border-transparent' : 'bg-[#f8f7f5] text-[#61594a] border-[#d5d2cd]'
                  }`}
                  style={form.estado === e ? { background: ACCENT, color: INK } : {}}>
                  {e}
                </button>
              ))}
            </div>
          </div>

          <div className="sticky bottom-0 bg-white border-t border-[#e3dfd5] pt-4 pb-2 -mx-6 px-6 mt-4">
            <button type="submit" disabled={guardando}
              className="w-full font-bold rounded-lg py-3 text-sm transition-colors disabled:opacity-40"
              style={{ background: ACCENT, color: INK }}>
              {guardando ? 'Guardando...' : esNuevo ? '🖨️ Registrar impresora' : '💾 Guardar cambios'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ── Tarjeta Impresora ───────────────────────────────────────────────────── */
function TarjetaImpresora({ imp, onEditar, onEliminar }) {
  return (
    <div className="bg-white rounded-lg border border-[#e3dfd5] shadow-sm overflow-hidden hover:shadow-md transition-shadow">
      <div className="h-1.5" style={{ background: ACCENT }} />
      <div className="p-4">
        <div className="flex items-start justify-between gap-2 mb-3">
          <div className="flex-1 min-w-0">
            <p className="font-bold text-[#261b07] text-sm leading-tight">🖨️ {imp.modelo || '—'}</p>
            <p className="text-xs text-[#8f897e] mt-0.5">{imp.empresa || '—'}</p>
            {imp.activo && (
              <p className="text-xs font-mono text-[#261b07] mt-0.5">#{imp.activo}</p>
            )}
          </div>
          <span className={`text-[10px] font-bold border rounded-full px-2.5 py-1 shrink-0 ${BADGE[imp.estado] || BADGE['Baja']}`}>
            {imp.estado || 'Activo'}
          </span>
        </div>

        <div className="space-y-1 text-xs text-[#8f897e] mb-3">
          {imp.ubicacion    && <p>📍 <span className="font-medium text-[#261b07]">{imp.ubicacion}</span></p>}
          {imp.serie        && <p>🔖 Serie: <span className="font-medium text-[#261b07]">{imp.serie}</span></p>}
          {imp.modelo_toner && <p>🖨️ Tóner: <span className="font-medium text-[#261b07]">{imp.modelo_toner}</span></p>}
          {imp.ip           && <p>🌐 IP: <span className="font-mono font-medium text-[#261b07]">{imp.ip}</span></p>}
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-[#e3dfd5] pt-2.5">
          <button onClick={() => onEditar(imp)} className="text-xs text-[#f9a600] hover:text-[#261b07] font-semibold hover:underline">Editar</button>
          <button onClick={() => onEliminar(imp.id)} className="text-xs text-[#f0624f] hover:text-[#f0624f] font-semibold hover:underline">Eliminar</button>
        </div>
      </div>
    </div>
  );
}

/* ── Página principal ────────────────────────────────────────────────────── */
export default function ImprimorasPage() {
  const [lista,        setLista]        = useState([]);
  const [cargando,     setCargando]     = useState(true);
  const [busqueda,     setBusqueda]     = useState('');
  const [filtroEstado, setFiltroEstado] = useState('');
  const [filtroEmp,    setFiltroEmp]    = useState('');
  const [modal,        setModal]        = useState(false);
  const [seleccion,    setSeleccion]    = useState(null);

  const cargar = useCallback(async () => {
    setCargando(true);
    const { data } = await supabase.from('impresoras').select('*').order('modelo');
    setLista(data || []);
    setCargando(false);
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  async function eliminar(id) {
    if (!confirm('¿Eliminar esta impresora?')) return;
    await supabase.from('impresoras').delete().eq('id', id);
    cargar();
  }

  const empresas = [...new Set(lista.map(r => r.empresa).filter(Boolean))].sort();

  const filtrados = lista.filter(r => {
    const q   = busqueda.toLowerCase();
    const okQ = !q || [r.modelo, r.empresa, r.activo, r.serie, r.ubicacion, r.ip, r.modelo_toner]
                        .some(v => (v || '').toLowerCase().includes(q));
    const okE = !filtroEstado || r.estado === filtroEstado;
    const okP = !filtroEmp   || r.empresa === filtroEmp;
    return okQ && okE && okP;
  });

  const activas   = lista.filter(r => r.estado === 'Activo').length;
  const conIp     = lista.filter(r => !!r.ip).length;
  const conToner  = lista.filter(r => !!r.modelo_toner).length;

  return (
    <div className="p-4 sm:p-6 space-y-4 bg-[#f8f7f5] min-h-full">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-black text-[#261b07]">🖨️ Inventario de Impresoras</h1>
          <p className="text-xs text-[#aca89f] mt-0.5">Equipos de impresión registrados</p>
        </div>
        <button onClick={() => { setSeleccion(null); setModal(true); }}
          className="flex items-center gap-2 text-sm font-bold rounded-lg px-4 py-2.5 shadow-sm"
          style={{ background: ACCENT, color: INK }}>
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15"/>
          </svg>
          Nueva impresora
        </button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-4 gap-3">
        <div className="bg-white border border-[#e3dfd5] rounded-lg p-3 text-center shadow-sm">
          <p className="text-2xl font-black text-[#261b07]">{lista.length}</p>
          <p className="text-xs text-[#8f897e] mt-0.5">Total</p>
        </div>
        <div className="bg-[#d5befa] border border-[#d5befa] rounded-lg p-3 text-center shadow-sm">
          <p className="text-2xl font-black text-[#261b07]">{activas}</p>
          <p className="text-xs text-[#d5befa] mt-0.5">Activas</p>
        </div>
        <div className="bg-[#f8da9d] border border-[#f8da9d] rounded-lg p-3 text-center shadow-sm">
          <p className="text-2xl font-black text-[#261b07]">{conIp}</p>
          <p className="text-xs text-[#f9a600] mt-0.5">Con IP</p>
        </div>
        <div className="bg-[#f8da9d] border border-[#f8da9d] rounded-lg p-3 text-center shadow-sm">
          <p className="text-2xl font-black text-[#261b07]">{conToner}</p>
          <p className="text-xs text-[#f9a600] mt-0.5">Con tóner</p>
        </div>
      </div>

      {/* Filtros */}
      <div className="flex flex-col sm:flex-row gap-3 bg-white border border-[#e3dfd5] rounded-lg p-4 shadow-sm">
        <div className="relative flex-1">
          <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#aca89f]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 15.803a7.5 7.5 0 0010.607 0z"/>
          </svg>
          <input type="text" placeholder="Buscar por modelo, empresa, IP, ubicación..."
            value={busqueda} onChange={e => setBusqueda(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 border border-[#d5d2cd] rounded-lg text-sm bg-white focus:outline-none" />
        </div>
        <select value={filtroEmp} onChange={e => setFiltroEmp(e.target.value)}
          className="border border-[#d5d2cd] rounded-lg px-3 py-2 text-sm bg-white focus:outline-none min-w-[130px] text-[#261b07]">
          <option value="">Todas las empresas</option>
          {empresas.map(e => <option key={e}>{e}</option>)}
        </select>
        <select value={filtroEstado} onChange={e => setFiltroEstado(e.target.value)}
          className="border border-[#d5d2cd] rounded-lg px-3 py-2 text-sm bg-white focus:outline-none min-w-[140px] text-[#261b07]">
          <option value="">Todos los estados</option>
          {ESTADOS.map(e => <option key={e}>{e}</option>)}
        </select>
        {(busqueda || filtroEstado || filtroEmp) && (
          <button onClick={() => { setBusqueda(''); setFiltroEstado(''); setFiltroEmp(''); }}
            className="text-xs text-[#aca89f] hover:text-[#261b07] border border-[#e3dfd5] rounded-lg px-3 py-2">
            ✕ Limpiar
          </button>
        )}
      </div>

      <p className="text-xs text-[#8f897e] font-medium px-1">{filtrados.length} impresoras</p>

      {cargando ? <Spinner /> : filtrados.length === 0 ? (
        <div className="bg-white rounded-lg border border-[#e3dfd5] shadow-sm py-20 text-center">
          <p className="text-4xl mb-3">🖨️</p>
          <p className="text-[#61594a] font-bold text-sm">Sin registros de impresoras</p>
          <p className="text-[#aca89f] text-xs mt-1">{busqueda || filtroEstado || filtroEmp ? 'Prueba con otros filtros' : 'Registra la primera impresora'}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtrados.map(imp => (
            <TarjetaImpresora key={imp.id} imp={imp}
              onEditar={r => { setSeleccion(r); setModal(true); }}
              onEliminar={eliminar} />
          ))}
        </div>
      )}

      <ModalImpresora visible={modal} onClose={() => setModal(false)}
        registro={seleccion} onGuardado={() => { setModal(false); cargar(); }} />
    </div>
  );
}
