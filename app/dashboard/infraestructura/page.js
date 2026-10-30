'use client';
import { useEffect, useState, useCallback, useRef } from 'react';
import { supabase } from '../../../lib/supabase';
import * as XLSX from 'xlsx';

const ACCENT = '#0a0a0a';
const INK    = '#fafafa';

const CATEGORIAS = [
  { key: 'torres',  emoji: '🗼', label: 'Torres',     desc: 'Torres de comunicación' },
  { key: 'antenas', emoji: '📡', label: 'Antenas',    desc: 'APs, STs y repetidoras' },
  { key: 'ips',     emoji: '🌐', label: 'IPs en uso', desc: 'Registro consolidado de IPs' },
];

// ── Helpers UI ────────────────────────────────────────────────────────────────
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

function SinDatos({ emoji, texto, sub }) {
  return (
    <div className="bg-white rounded-[24px] border border-[#e5e5e5] shadow-sm py-20 text-center">
      <p className="text-4xl mb-3">{emoji}</p>
      <p className="text-[#171717] font-bold text-sm">{texto}</p>
      {sub && <p className="text-[#737373] text-xs mt-1">{sub}</p>}
    </div>
  );
}

function Campo({ label, value, onChange, placeholder = '', optional, mono, type = 'text' }) {
  return (
    <div>
      <label className="block text-xs font-semibold text-[#171717] mb-1">
        {label}{optional && <span className="text-[#737373] font-normal ml-1">(opcional)</span>}
      </label>
      <input type={type} value={value}
        onChange={e => onChange(mono ? e.target.value : e.target.value.toUpperCase())}
        placeholder={placeholder}
        className={`w-full border border-[#e5e5e5] rounded-[18px] px-3.5 py-2.5 text-sm bg-white focus:border-[#171717] focus:outline-none ${mono ? 'font-mono' : 'uppercase'}`} />
    </div>
  );
}

function Chips({ label, opciones, valor, onChange }) {
  return (
    <div>
      <label className="block text-xs font-semibold text-[#171717] mb-1.5">{label}</label>
      <div className="flex flex-wrap gap-2">
        {opciones.map(o => (
          <button key={o} type="button" onClick={() => onChange(valor === o ? '' : o)}
            className={`px-3 py-1.5 rounded-[18px] text-xs font-bold border transition-all ${
              valor === o ? 'border-transparent' : 'bg-[#f5f5f5] text-[#171717] border-[#e5e5e5] hover:border-[#171717]'
            }`}
            style={valor === o ? { background: ACCENT, color: INK } : {}}>
            {o}
          </button>
        ))}
      </div>
    </div>
  );
}

function PanelModal({ titulo, onClose, onSubmit, guardando, error, children }) {
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-end bg-black/40 backdrop-blur-sm">
      <div className="w-full max-w-md bg-white h-full overflow-y-auto shadow-2xl flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 sticky top-0 z-10 bg-gradient-to-r from-[#0a0a0a] to-[#171717]">
          <div>
            <h2 className="text-base font-bold text-white">{titulo}</h2>
            <p className="text-xs text-[#171717] mt-0.5">Infraestructura de red</p>
          </div>
          <button onClick={onClose} className="text-white/70 hover:text-white p-1.5 rounded-[18px] hover:bg-white/10">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12"/>
            </svg>
          </button>
        </div>
        <form onSubmit={onSubmit} className="flex-1 p-6 space-y-4">
          {error && <p className="text-[#e7000b] text-xs bg-[#fee2e2] border border-[#e7000b] rounded-[18px] px-3 py-2">{error}</p>}
          {children}
          <div className="sticky bottom-0 bg-white border-t border-[#e5e5e5] pt-4 pb-2 -mx-6 px-6 mt-4">
            <button type="submit" disabled={guardando}
              className="w-full font-bold rounded-[18px] py-3 text-sm disabled:opacity-40"
              style={{ background: ACCENT, color: INK }}>
              {guardando ? 'Guardando...' : '💾 Guardar'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function SearchBar({ busqueda, setBusqueda, placeholder }) {
  return (
    <div className="bg-white border border-[#e5e5e5] rounded-[24px] p-4 shadow-sm">
      <div className="relative">
        <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#737373]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 15.803a7.5 7.5 0 0010.607 0z"/>
        </svg>
        <input type="text" placeholder={placeholder} value={busqueda} onChange={e => setBusqueda(e.target.value)}
          className="w-full pl-10 pr-10 py-2.5 border border-[#e5e5e5] rounded-[18px] text-sm bg-white focus:outline-none focus:border-[#171717]" />
        {busqueda && (
          <button onClick={() => setBusqueda('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#737373] hover:text-[#0a0a0a] text-xs">✕</button>
        )}
      </div>
    </div>
  );
}

function BadgeEstado({ estado }) {
  const cls = {
    'Activo':            'bg-[#f5f5f5] text-[#0a0a0a] border-[#f5f5f5]',
    'En mantenimiento':  'bg-[#f5f5f5] text-[#0a0a0a] border-[#f5f5f5]',
    'Fuera de servicio': 'bg-[#fee2e2] text-[#e7000b] border-[#e7000b]',
    'Baja':              'bg-[#e5e5e5] text-[#737373] border-[#e5e5e5]',
  };
  return (
    <span className={`text-[10px] font-bold border rounded-full px-2 py-0.5 ${cls[estado] || cls['Baja']}`}>{estado}</span>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// ── Tab Torres ────────────────────────────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════
const TORRE_VACIO  = { finca: '', altura: '', ubicacion: '', estado: 'Activo' };
const ESTADOS      = ['Activo', 'En mantenimiento', 'Fuera de servicio', 'Baja'];

function TabTorres() {
  const [items,     setItems]     = useState([]);
  const [cargando,  setCargando]  = useState(true);
  const [busqueda,  setBusqueda]  = useState('');
  const [modal,     setModal]     = useState(false);
  const [seleccion, setSeleccion] = useState(null);
  const [form,      setForm]      = useState({ ...TORRE_VACIO });
  const [guardando, setGuardando] = useState(false);
  const [err,       setErr]       = useState('');
  const set = c => v => setForm(f => ({ ...f, [c]: v }));

  const cargar = useCallback(async () => {
    setCargando(true);
    const { data } = await supabase.from('infraestructura').select('*').order('finca').order('created_at', { ascending: false });
    setItems(data || []);
    setCargando(false);
  }, []);
  useEffect(() => { cargar(); }, [cargar]);

  function abrirNuevo()   { setSeleccion(null); setForm({ ...TORRE_VACIO }); setErr(''); setModal(true); }
  function abrirEditar(r) {
    setSeleccion(r);
    setForm({ finca: r.finca || '', altura: r.altura || '', ubicacion: r.ubicacion || '', estado: r.estado || 'Activo' });
    setErr(''); setModal(true);
  }
  async function eliminar(id) {
    if (!confirm('¿Eliminar esta torre?')) return;
    await supabase.from('infraestructura').delete().eq('id', id);
    cargar();
  }
  async function guardar(e) {
    e.preventDefault();
    if (!form.finca.trim()) { setErr('La finca es obligatoria.'); return; }
    setErr(''); setGuardando(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const fila = {
        tecnico_id: session?.user?.id ?? null,
        finca:      form.finca.trim().toUpperCase(),
        altura:     form.altura.trim().toUpperCase() || null,
        ubicacion:  form.ubicacion.trim().toUpperCase() || null,
        estado:     form.estado || 'Activo',
      };
      const { error } = seleccion
        ? await supabase.from('infraestructura').update(fila).eq('id', seleccion.id)
        : await supabase.from('infraestructura').insert(fila);
      if (error) throw error;
      setModal(false); cargar();
    } catch (e) { setErr(e.message); } finally { setGuardando(false); }
  }

  const filtrados = items.filter(r => {
    const q = busqueda.toLowerCase();
    return !q || [r.finca, r.altura, r.ubicacion].some(v => (v || '').toLowerCase().includes(q));
  });

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-xs text-[#737373] font-medium">{filtrados.length} torre{filtrados.length !== 1 ? 's' : ''}</p>
        <button onClick={abrirNuevo}
          className="flex items-center gap-2 text-sm font-bold rounded-[18px] px-4 py-2.5 shadow-sm"
          style={{ background: ACCENT, color: INK }}>
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15"/>
          </svg>
          Nueva torre
        </button>
      </div>

      <SearchBar busqueda={busqueda} setBusqueda={setBusqueda} placeholder="Buscar por finca, altura, ubicación..." />

      {cargando ? <Spinner /> : filtrados.length === 0 ? (
        <SinDatos emoji="🗼" texto="Sin torres registradas" sub={busqueda ? 'Prueba con otro término' : 'Registra la primera torre'} />
      ) : (
        <div className="bg-white rounded-[24px] border border-[#e5e5e5] shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#e5e5e5] bg-[#f5f5f5]">
                  <th className="text-left px-4 py-3 text-[11px] font-bold text-[#737373] uppercase tracking-wide">Finca</th>
                  <th className="text-left px-4 py-3 text-[11px] font-bold text-[#737373] uppercase tracking-wide hidden sm:table-cell">Altura</th>
                  <th className="text-left px-4 py-3 text-[11px] font-bold text-[#737373] uppercase tracking-wide hidden md:table-cell">Ubicación</th>
                  <th className="text-left px-4 py-3 text-[11px] font-bold text-[#737373] uppercase tracking-wide hidden sm:table-cell">Estado</th>
                  <th className="text-left px-4 py-3 text-[11px] font-bold text-[#737373] uppercase tracking-wide">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e5e5e5]">
                {filtrados.map(r => (
                  <tr key={r.id} className="hover:bg-[#f5f5f5] transition-colors">
                    <td className="px-4 py-3 font-semibold text-[#0a0a0a]">🗼 {r.finca || '—'}</td>
                    <td className="px-4 py-3 text-[#171717] text-xs hidden sm:table-cell">{r.altura || '—'}</td>
                    <td className="px-4 py-3 text-[#737373] text-xs hidden md:table-cell">{r.ubicacion || '—'}</td>
                    <td className="px-4 py-3 hidden sm:table-cell"><BadgeEstado estado={r.estado} /></td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <button onClick={() => abrirEditar(r)} className="text-[#0a0a0a] hover:text-[#0a0a0a] text-xs font-semibold hover:underline">Editar</button>
                        <span className="text-[#e5e5e5]">|</span>
                        <button onClick={() => eliminar(r.id)} className="text-[#e7000b] hover:text-[#e7000b] text-xs font-semibold hover:underline">Eliminar</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {modal && (
        <PanelModal titulo={seleccion ? '✏️ Editar Torre' : '🗼 Nueva Torre'} onClose={() => setModal(false)} onSubmit={guardar} guardando={guardando} error={err}>
          <Campo label="🌿 Finca *"      value={form.finca}    onChange={set('finca')}    placeholder="Ej: FINCA LA ESPERANZA" />
          <Campo label="📏 Altura"       value={form.altura}   onChange={set('altura')}   placeholder="Ej: 30 METROS" optional />
          <Campo label="📍 Ubicación"    value={form.ubicacion} onChange={set('ubicacion')} placeholder="Ej: EDIFICIO PRINCIPAL, AZOTEA" optional />
          <Chips label="📊 Estado" opciones={ESTADOS} valor={form.estado} onChange={set('estado')} />
        </PanelModal>
      )}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// ── Tab Antenas ───────────────────────────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════
const ANTENA_VACIO = {
  ubicacion: '', nombre: '', ip: '', frecuencia: '',
  coordenada: '', usuario: '', contrasena: '',
  modelo: '', tipo: '', firmware: '', mac: '',
};
const TIPOS_ANTENA = ['AP', 'ST', 'REPETIDORA'];
const TIPO_COLORS  = {
  AP:         'bg-[#f5f5f5] text-[#0a0a0a] border-[#f5f5f5]',
  ST:         'bg-[#f5f5f5] text-[#0a0a0a] border-[#f5f5f5]',
  REPETIDORA: 'bg-[#f5f5f5] text-[#0a0a0a] border-[#f5f5f5]',
};

function CeldaPassword({ valor }) {
  const [ver, setVer] = useState(false);
  if (!valor) return <span className="text-[#e5e5e5] text-xs">—</span>;
  return (
    <span className="flex items-center gap-1.5">
      <span className="font-mono text-xs text-[#0a0a0a]">{ver ? valor : '••••••••'}</span>
      <button type="button" onClick={() => setVer(v => !v)} className="text-[#737373] hover:text-[#0a0a0a] text-[11px]">
        {ver ? '🙈' : '👁️'}
      </button>
    </span>
  );
}

function TabAntenas() {
  const [items,     setItems]     = useState([]);
  const [cargando,  setCargando]  = useState(true);
  const [busqueda,  setBusqueda]  = useState('');
  const [modal,     setModal]     = useState(false);
  const [seleccion, setSeleccion] = useState(null);
  const [form,      setForm]      = useState({ ...ANTENA_VACIO });
  const [guardando, setGuardando] = useState(false);
  const [err,       setErr]       = useState('');
  const set = c => v => setForm(f => ({ ...f, [c]: v }));

  function descargarExcel() {
    const filas = items.map(r => ({
      'Ubicación':  r.ubicacion  || '',
      'Nombre':     r.nombre     || '',
      'IP':         r.ip         || '',
      'Frecuencia': r.frecuencia || '',
      'Coordenada': r.coordenada || '',
      'Usuario':    r.usuario    || '',
      'Contraseña': r.contrasena || '',
      'Modelo':     r.modelo     || '',
      'Tipo':       r.tipo       || '',
      'Firmware':   r.firmware   || '',
      'MAC':        r.mac        || '',
    }));
    const ws = XLSX.utils.json_to_sheet(filas);
    ws['!cols'] = [20,24,16,12,22,14,16,22,12,14,18].map(w => ({ wch: w }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Antenas');
    XLSX.writeFile(wb, `antenas_${new Date().toISOString().slice(0, 10)}.xlsx`);
  }

  const cargar = useCallback(async () => {
    setCargando(true);
    const { data } = await supabase.from('inventario_antenas').select('*').order('created_at', { ascending: false });
    setItems(data || []);
    setCargando(false);
  }, []);
  useEffect(() => { cargar(); }, [cargar]);

  function abrirNuevo() { setSeleccion(null); setForm({ ...ANTENA_VACIO }); setErr(''); setModal(true); }
  function abrirEditar(r) {
    setSeleccion(r);
    setForm({
      ubicacion:  r.ubicacion  || '',
      nombre:     r.nombre     || '',
      ip:         r.ip         || '',
      // Quitar " MHz" para editar solo el número
      frecuencia: (r.frecuencia || '').replace(/\s*MHz$/i, ''),
      coordenada: r.coordenada || '',
      usuario:    r.usuario    || '',
      contrasena: r.contrasena || '',
      modelo:     r.modelo     || '',
      tipo:       r.tipo       || '',
      firmware:   r.firmware   || '',
      mac:        r.mac        || '',
    });
    setErr(''); setModal(true);
  }
  async function eliminar(id) {
    if (!confirm('¿Eliminar esta antena?')) return;
    await supabase.from('inventario_antenas').delete().eq('id', id);
    cargar();
  }
  async function guardar(e) {
    e.preventDefault();
    if (!form.ubicacion.trim()) { setErr('La ubicación es obligatoria.'); return; }
    setErr(''); setGuardando(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const fila = {
        tecnico_id: session?.user?.id ?? null,
        ubicacion:  form.ubicacion.trim().toUpperCase()             || null,
        nombre:     form.nombre.trim().toUpperCase()                || null,
        ip:         form.ip.trim()                                  || null,
        frecuencia: form.frecuencia.trim() ? `${form.frecuencia.trim()} MHz` : null,
        coordenada: form.coordenada.trim().toUpperCase()            || null,
        usuario:    form.usuario.trim().toUpperCase()               || null,
        contrasena: form.contrasena                                 || null,
        modelo:     form.modelo.trim().toUpperCase()                || null,
        tipo:       form.tipo                                       || null,
        firmware:   form.firmware.trim().toUpperCase()              || null,
        mac:        form.mac.trim().toUpperCase()                   || null,
      };
      const { error } = seleccion
        ? await supabase.from('inventario_antenas').update(fila).eq('id', seleccion.id)
        : await supabase.from('inventario_antenas').insert(fila);
      if (error) throw error;
      setModal(false); cargar();
    } catch (e) { setErr(e.message); } finally { setGuardando(false); }
  }

  const filtrados = items.filter(r => {
    const q = busqueda.toLowerCase();
    return !q || [r.ubicacion, r.nombre, r.ip, r.frecuencia, r.modelo, r.tipo, r.mac].some(v => (v || '').toLowerCase().includes(q));
  });

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <p className="text-xs text-[#737373] font-medium">{filtrados.length} antena{filtrados.length !== 1 ? 's' : ''}</p>
        <div className="flex items-center gap-2">
          <button onClick={descargarExcel} disabled={items.length === 0}
            className="flex items-center gap-1.5 text-xs font-semibold border border-[#e5e5e5] rounded-[18px] px-3 py-2 hover:bg-[#f5f5f5] text-[#171717] transition-colors disabled:opacity-40">
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3"/>
            </svg>
            Descargar .xlsx
          </button>
          <button onClick={abrirNuevo}
            className="flex items-center gap-2 text-sm font-bold rounded-[18px] px-4 py-2.5 shadow-sm"
            style={{ background: ACCENT, color: INK }}>
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15"/>
            </svg>
            Nueva antena
          </button>
        </div>
      </div>

      <SearchBar busqueda={busqueda} setBusqueda={setBusqueda} placeholder="Buscar ubicación, nombre, IP, MAC, tipo..." />

      {cargando ? <Spinner /> : filtrados.length === 0 ? (
        <SinDatos emoji="📡" texto="Sin antenas registradas" sub={busqueda ? 'Prueba con otro término' : 'Registra la primera antena'} />
      ) : (
        <div className="bg-white rounded-[24px] border border-[#e5e5e5] shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#e5e5e5] bg-[#f5f5f5]">
                  <th className="text-left px-4 py-3 text-[11px] font-bold text-[#737373] uppercase tracking-wide">Ubicación</th>
                  <th className="text-left px-4 py-3 text-[11px] font-bold text-[#737373] uppercase tracking-wide hidden sm:table-cell">Nombre</th>
                  <th className="text-left px-4 py-3 text-[11px] font-bold text-[#737373] uppercase tracking-wide hidden sm:table-cell">Tipo</th>
                  <th className="text-left px-4 py-3 text-[11px] font-bold text-[#737373] uppercase tracking-wide hidden md:table-cell">IP</th>
                  <th className="text-left px-4 py-3 text-[11px] font-bold text-[#737373] uppercase tracking-wide hidden md:table-cell">Frecuencia</th>
                  <th className="text-left px-4 py-3 text-[11px] font-bold text-[#737373] uppercase tracking-wide hidden lg:table-cell">Modelo</th>
                  <th className="text-left px-4 py-3 text-[11px] font-bold text-[#737373] uppercase tracking-wide hidden lg:table-cell">MAC</th>
                  <th className="text-left px-4 py-3 text-[11px] font-bold text-[#737373] uppercase tracking-wide hidden xl:table-cell">Firmware</th>
                  <th className="text-left px-4 py-3 text-[11px] font-bold text-[#737373] uppercase tracking-wide hidden xl:table-cell">Coordenada</th>
                  <th className="text-left px-4 py-3 text-[11px] font-bold text-[#737373] uppercase tracking-wide hidden xl:table-cell">Usuario</th>
                  <th className="text-left px-4 py-3 text-[11px] font-bold text-[#737373] uppercase tracking-wide hidden 2xl:table-cell">Contraseña</th>
                  <th className="text-left px-4 py-3 text-[11px] font-bold text-[#737373] uppercase tracking-wide">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e5e5e5]">
                {filtrados.map(r => (
                  <tr key={r.id} className="hover:bg-[#f5f5f5] transition-colors">
                    <td className="px-4 py-3 font-semibold text-[#0a0a0a]">📡 {r.ubicacion || '—'}</td>
                    <td className="px-4 py-3 text-[#0a0a0a] text-xs hidden sm:table-cell">{r.nombre || '—'}</td>
                    <td className="px-4 py-3 hidden sm:table-cell">
                      {r.tipo ? <span className={`text-xs font-bold border rounded-full px-2 py-0.5 ${TIPO_COLORS[r.tipo] || 'bg-[#e5e5e5] text-[#171717] border-[#e5e5e5]'}`}>{r.tipo}</span> : '—'}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-[#0a0a0a] hidden md:table-cell">{r.ip || '—'}</td>
                    <td className="px-4 py-3 text-xs text-[#0a0a0a] font-medium hidden md:table-cell">{r.frecuencia || '—'}</td>
                    <td className="px-4 py-3 text-[#171717] text-xs hidden lg:table-cell">{r.modelo || '—'}</td>
                    <td className="px-4 py-3 font-mono text-xs text-[#737373] hidden lg:table-cell">{r.mac || '—'}</td>
                    <td className="px-4 py-3 text-[#171717] text-xs hidden xl:table-cell">{r.firmware || '—'}</td>
                    <td className="px-4 py-3 font-mono text-xs text-[#737373] hidden xl:table-cell">{r.coordenada || '—'}</td>
                    <td className="px-4 py-3 text-[#0a0a0a] text-xs hidden xl:table-cell">{r.usuario || '—'}</td>
                    <td className="px-4 py-3 hidden 2xl:table-cell"><CeldaPassword valor={r.contrasena} /></td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <button onClick={() => abrirEditar(r)} className="text-[#0a0a0a] hover:text-[#0a0a0a] text-xs font-semibold hover:underline">Editar</button>
                        <span className="text-[#e5e5e5]">|</span>
                        <button onClick={() => eliminar(r.id)} className="text-[#e7000b] hover:text-[#e7000b] text-xs font-semibold hover:underline">Eliminar</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {modal && (
        <PanelModal titulo={seleccion ? '✏️ Editar Antena' : '📡 Nueva Antena'} onClose={() => setModal(false)} onSubmit={guardar} guardando={guardando} error={err}>

          {/* 1. Ubicación */}
          <Campo label="📍 Ubicación *" value={form.ubicacion} onChange={set('ubicacion')} placeholder="Ej: FINCA LA ESPERANZA, AZOTEA" />

          {/* 2. Nombre del dispositivo */}
          <Campo label="📛 Nombre del dispositivo" value={form.nombre} onChange={set('nombre')} placeholder="Ej: AP PRINCIPAL NORTE" optional />

          {/* 3. IP — solo números */}
          <div>
            <label className="block text-xs font-semibold text-[#171717] mb-1">🌐 IP <span className="text-[#737373] font-normal">(opcional)</span></label>
            <input type="text" inputMode="decimal" value={form.ip}
              onChange={e => set('ip')(e.target.value.replace(/[^0-9.]/g, ''))}
              placeholder="192.168.1.1"
              className="w-full border border-[#e5e5e5] rounded-[18px] px-3.5 py-2.5 text-sm font-mono bg-white focus:border-[#171717] focus:outline-none" />
          </div>

          {/* 4. Frecuencia — solo números + MHz automático */}
          <div>
            <label className="block text-xs font-semibold text-[#171717] mb-1">📶 Frecuencia <span className="text-[#737373] font-normal">(opcional)</span></label>
            <div className="flex items-center border border-[#e5e5e5] rounded-[24px] overflow-hidden focus-within:border-[#171717] bg-white">
              <input type="text" inputMode="numeric" value={form.frecuencia}
                onChange={e => set('frecuencia')(e.target.value.replace(/[^0-9]/g, ''))}
                placeholder="5180"
                className="flex-1 px-3.5 py-2.5 text-sm font-mono bg-transparent focus:outline-none" />
              <span className="px-3 py-2.5 text-xs font-bold text-[#737373] bg-[#f5f5f5] border-l border-[#e5e5e5] select-none">MHz</span>
            </div>
          </div>

          {/* 5. Coordenada */}
          <Campo label="🗺️ Coordenada" value={form.coordenada} onChange={set('coordenada')} placeholder="Ej: 14.6349, -90.5069" optional />

          {/* 6. Usuario */}
          <Campo label="👤 Usuario" value={form.usuario} onChange={set('usuario')} placeholder="Ej: ADMIN" optional />

          {/* 7. Contraseña */}
          <div>
            <label className="block text-xs font-semibold text-[#171717] mb-1">🔑 Contraseña <span className="text-[#737373] font-normal">(opcional)</span></label>
            <div className="relative">
              <input type={form._verPw ? 'text' : 'password'} value={form.contrasena}
                onChange={e => set('contrasena')(e.target.value)} placeholder="Contraseña del equipo"
                autoComplete="off"
                className="w-full border border-[#e5e5e5] rounded-[18px] px-3.5 py-2.5 pr-10 text-sm font-mono bg-white focus:border-[#171717] focus:outline-none" />
              <button type="button" onClick={() => setForm(f => ({ ...f, _verPw: !f._verPw }))}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#737373] hover:text-[#0a0a0a] text-sm">
                {form._verPw ? '🙈' : '👁️'}
              </button>
            </div>
          </div>

          {/* 8. Modelo */}
          <Campo label="🔧 Modelo" value={form.modelo} onChange={set('modelo')} placeholder="Ej: UBIQUITI UAP-AC-PRO" optional />

          {/* 9. Tipo */}
          <Chips label="📂 Tipo" opciones={TIPOS_ANTENA} valor={form.tipo} onChange={set('tipo')} />

          {/* 10. Firmware */}
          <Campo label="💾 Firmware" value={form.firmware} onChange={set('firmware')} placeholder="Ej: V8.7.11" optional />

          {/* 11. MAC */}
          <div>
            <label className="block text-xs font-semibold text-[#171717] mb-1">🔌 MAC <span className="text-[#737373] font-normal">(opcional)</span></label>
            <input type="text" value={form.mac}
              onChange={e => set('mac')(e.target.value.toUpperCase().replace(/[^0-9A-F:]/g, ''))}
              placeholder="AA:BB:CC:DD:EE:FF"
              className="w-full border border-[#e5e5e5] rounded-[18px] px-3.5 py-2.5 text-sm font-mono uppercase bg-white focus:border-[#171717] focus:outline-none" />
          </div>

        </PanelModal>
      )}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// ── Tab IPs en uso ────────────────────────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════
const FUENTE_BADGE = {
  'Cómputo':   'bg-[#f5f5f5] text-[#0a0a0a] border-[#f5f5f5]',
  'Antena':    'bg-[#f5f5f5] text-[#0a0a0a] border-[#f5f5f5]',
  'Impresora': 'bg-[#f5f5f5] text-[#0a0a0a] border-[#f5f5f5]',
};

function TabIPs() {
  const [rows,     setRows]     = useState([]);
  const [cargando, setCargando] = useState(true);
  const [busqueda, setBusqueda] = useState('');
  const [filtroFuente, setFiltroFuente] = useState('');

  const cargar = useCallback(async () => {
    setCargando(true);
    const [resComputo, resAntenas, resImpresoras] = await Promise.all([
      supabase.from('inventario').select('activo, marca, modelo, ubicacion, mac, ip').not('ip', 'is', null).neq('ip', ''),
      supabase.from('inventario_antenas').select('nombre, ubicacion, ip').not('ip', 'is', null).neq('ip', ''),
      supabase.from('impresoras').select('activo, empresa, modelo, ubicacion, ip').not('ip', 'is', null).neq('ip', ''),
    ]);

    const lista = [
      ...(resComputo.data || []).map(r => ({
        fuente:    'Cómputo',
        activo:    r.activo    || '—',
        nombre:    [r.marca, r.modelo].filter(Boolean).join(' ') || '—',
        ubicacion: r.ubicacion || '—',
        mac:       r.mac       || '—',
        ip:        r.ip,
      })),
      ...(resAntenas.data || []).map(r => ({
        fuente:    'Antena',
        activo:    '—',
        nombre:    r.nombre    || '—',
        ubicacion: r.ubicacion || '—',
        mac:       '—',
        ip:        r.ip,
      })),
      ...(resImpresoras.data || []).map(r => ({
        fuente:    'Impresora',
        activo:    r.activo    || '—',
        nombre:    [r.empresa, r.modelo].filter(Boolean).join(' ') || '—',
        ubicacion: r.ubicacion || '—',
        mac:       '—',
        ip:        r.ip,
      })),
    ];

    // Ordenar por IP numérica
    lista.sort((a, b) => {
      const toNum = ip => ip.split('.').map(n => parseInt(n, 10) || 0).reduce((acc, n, i) => acc + n * Math.pow(256, 3 - i), 0);
      return toNum(a.ip) - toNum(b.ip);
    });

    setRows(lista);
    setCargando(false);
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  const filtrados = rows.filter(r => {
    const q  = busqueda.toLowerCase();
    const okQ = !q || [r.ip, r.nombre, r.activo, r.ubicacion, r.mac].some(v => v.toLowerCase().includes(q));
    const okF = !filtroFuente || r.fuente === filtroFuente;
    return okQ && okF;
  });

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-xs text-[#737373] font-medium">{filtrados.length} IP{filtrados.length !== 1 ? 's' : ''} en uso</p>
        <button onClick={cargar}
          className="flex items-center gap-1.5 text-xs font-semibold border border-[#e5e5e5] rounded-[18px] px-3 py-2 hover:bg-[#f5f5f5] text-[#171717] transition-colors">
          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99"/>
          </svg>
          Actualizar
        </button>
      </div>

      {/* Nota informativa */}
      <div className="bg-[#f5f5f5] border border-[#f5f5f5] rounded-[18px] px-4 py-3 flex gap-3 items-start">
        <span className="text-[#0a0a0a] text-base mt-0.5">ℹ</span>
        <p className="text-xs text-[#0a0a0a]">
          Vista consolidada de todas las IPs registradas en <strong>Equipos de cómputo</strong>, <strong>Antenas</strong> e <strong>Impresoras</strong>.
          Para agregar o modificar una IP, edita el registro en su módulo correspondiente.
        </p>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 bg-white border border-[#e5e5e5] rounded-[24px] p-4 shadow-sm">
        <div className="relative flex-1">
          <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#737373]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 15.803a7.5 7.5 0 0010.607 0z"/>
          </svg>
          <input type="text" placeholder="Buscar IP, nombre, activo, MAC..." value={busqueda}
            onChange={e => setBusqueda(e.target.value)}
            className="w-full pl-10 pr-10 py-2.5 border border-[#e5e5e5] rounded-[18px] text-sm bg-white focus:outline-none focus:border-[#171717]" />
          {busqueda && (
            <button onClick={() => setBusqueda('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#737373] hover:text-[#0a0a0a] text-xs">✕</button>
          )}
        </div>
        <select value={filtroFuente} onChange={e => setFiltroFuente(e.target.value)}
          className="border border-[#e5e5e5] rounded-[18px] px-3 py-2 text-sm bg-white focus:outline-none min-w-[140px] text-[#0a0a0a]">
          <option value="">Todas las fuentes</option>
          <option value="Cómputo">Cómputo</option>
          <option value="Antena">Antena</option>
          <option value="Impresora">Impresora</option>
        </select>
      </div>

      {cargando ? <Spinner /> : filtrados.length === 0 ? (
        <SinDatos emoji="🌐" texto="Sin IPs registradas" sub="Las IPs se agregan desde los módulos Equipos, Antenas e Impresoras" />
      ) : (
        <div className="bg-white rounded-[24px] border border-[#e5e5e5] shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#e5e5e5] bg-[#f5f5f5]">
                  <th className="text-left px-4 py-3 text-[11px] font-bold text-[#737373] uppercase tracking-wide">IP</th>
                  <th className="text-left px-4 py-3 text-[11px] font-bold text-[#737373] uppercase tracking-wide hidden sm:table-cell">Fuente</th>
                  <th className="text-left px-4 py-3 text-[11px] font-bold text-[#737373] uppercase tracking-wide">Equipo / Nombre</th>
                  <th className="text-left px-4 py-3 text-[11px] font-bold text-[#737373] uppercase tracking-wide hidden md:table-cell">Activo</th>
                  <th className="text-left px-4 py-3 text-[11px] font-bold text-[#737373] uppercase tracking-wide hidden lg:table-cell">Ubicación</th>
                  <th className="text-left px-4 py-3 text-[11px] font-bold text-[#737373] uppercase tracking-wide hidden xl:table-cell">MAC</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e5e5e5]">
                {filtrados.map((r, i) => (
                  <tr key={i} className="hover:bg-[#f5f5f5] transition-colors">
                    <td className="px-4 py-3">
                      <span className="font-mono text-sm font-bold text-[#0a0a0a]">{r.ip}</span>
                    </td>
                    <td className="px-4 py-3 hidden sm:table-cell">
                      <span className={`text-[10px] font-bold border rounded-full px-2 py-0.5 ${FUENTE_BADGE[r.fuente] || ''}`}>
                        {r.fuente}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-[#0a0a0a] text-xs font-medium">{r.nombre}</td>
                    <td className="px-4 py-3 hidden md:table-cell">
                      <span className="font-mono text-xs text-[#0a0a0a] bg-[#f5f5f5] border border-[#f5f5f5] rounded-[18px] px-2 py-0.5">{r.activo}</span>
                    </td>
                    <td className="px-4 py-3 text-[#737373] text-xs hidden lg:table-cell">{r.ubicacion}</td>
                    <td className="px-4 py-3 font-mono text-xs text-[#737373] hidden xl:table-cell">{r.mac}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// ── Página principal ──────────────────────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════
export default function InfraestructuraPage() {
  const [categoria, setCategoria] = useState('torres');

  return (
    <div className="min-h-screen bg-[#f5f5f5]">
      {/* Banner con pestañas — mismo estilo que Inventario */}
      <div className="bg-gradient-to-r from-[#0a0a0a] to-[#171717] px-6 pt-5 pb-0">
        <div className="max-w-7xl mx-auto">
          <h1 className="text-xl font-bold text-white">Infraestructura</h1>
          <p className="text-[#171717] text-sm mt-0.5">Torres · Antenas · IPs en uso</p>
          <div className="flex gap-1 mt-4 overflow-x-auto">
            {CATEGORIAS.map(cat => (
              <button key={cat.key} onClick={() => setCategoria(cat.key)}
                className={`flex items-center gap-1.5 px-4 py-2.5 text-sm font-semibold whitespace-nowrap rounded-t-xl border-b-2 transition-all ${
                  categoria === cat.key
                    ? 'bg-white/10 border-[#171717] text-white'
                    : 'border-transparent text-[#171717]/60 hover:text-white hover:bg-white/5'
                }`}>
                <span>{cat.emoji}</span>
                <span>{cat.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Contenido */}
      <div className="p-6 max-w-7xl mx-auto">
        {categoria === 'torres'  && <TabTorres />}
        {categoria === 'antenas' && <TabAntenas />}
        {categoria === 'ips'     && <TabIPs />}
      </div>
    </div>
  );
}
