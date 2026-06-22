'use client';
import { useEffect, useState, useCallback } from 'react';
import { supabase } from '../../../lib/supabase';
import { sanitizarObjeto } from '../../../lib/sanitizar';

// ── Categorías ────────────────────────────────────────────────────────────────
const CATEGORIAS = [
  { key: 'computo',   emoji: '💻', label: 'Cómputo',           desc: 'Laptops, desktops y servidores',   color: '#1E40AF', bg: '#EFF6FF', borde: '#BFDBFE' },
  { key: 'ac',        emoji: '❄️', label: 'Aire Acondicionado', desc: 'Unidades de climatización',         color: '#0E7490', bg: '#ECFEFF', borde: '#A5F3FC' },
  { key: 'antenas',   emoji: '📡', label: 'Antenas',            desc: 'APs, repetidoras y señal',          color: '#C2410C', bg: '#FFF7ED', borde: '#FED7AA' },
  { key: 'ups',       emoji: '🔋', label: 'UPS',                desc: 'Sistemas de alimentación ininterrumpida', color: '#059669', bg: '#ECFDF5', borde: '#A7F3D0' },
  { key: 'impresoras',emoji: '🖨️', label: 'Impresoras',         desc: 'Impresoras y equipos de impresión', color: '#7C3AED', bg: '#F5F3FF', borde: '#DDD6FE' },
];

// ── Helpers comunes ───────────────────────────────────────────────────────────
function Campo({ label, value, onChange, placeholder = '', span2 = false, type = 'text', mono = false }) {
  return (
    <div className={span2 ? 'sm:col-span-2' : ''}>
      <label className="block text-xs font-medium text-slate-600 mb-1.5">{label}</label>
      <input type={type} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder}
        className={`w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm text-slate-800 placeholder-slate-400 bg-white focus:border-green-500 focus:outline-none ${mono ? 'font-mono' : ''}`} />
    </div>
  );
}

function SeccionH({ titulo }) {
  return <div className="sec-form sm:col-span-2"><span>{titulo}</span></div>;
}

function Spinner() {
  return (
    <div className="flex justify-center py-16">
      <svg className="w-8 h-8 animate-spin text-green-600" viewBox="0 0 24 24" fill="none">
        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
      </svg>
    </div>
  );
}

function SinDatos({ texto }) {
  return (
    <div className="flex flex-col items-center justify-center py-20 bg-white rounded-2xl border border-slate-200 shadow-sm">
      <p className="text-slate-400 text-4xl mb-3">📭</p>
      <p className="text-slate-700 font-bold text-sm">Sin registros</p>
      <p className="text-slate-400 text-xs mt-1">{texto}</p>
    </div>
  );
}

function BadgeEstado({ valor }) {
  const map = {
    'Activo':             'bg-emerald-50 text-emerald-700 border-emerald-200',
    'En mantenimiento':   'bg-amber-50 text-amber-700 border-amber-200',
    'Fuera de servicio':  'bg-red-50 text-red-700 border-red-200',
    'Baja':               'bg-slate-100 text-slate-500 border-slate-300',
  };
  return (
    <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${map[valor] || 'bg-slate-100 text-slate-500 border-slate-200'}`}>
      {valor || '—'}
    </span>
  );
}

// ── Tabla genérica con estilo AC ──────────────────────────────────────────────
function TablaBase({ headers, rows, cargando, vacio }) {
  if (cargando) return <Spinner />;
  if (!rows.length) return <SinDatos texto={vacio} />;
  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="thead-dark">
            <tr>{headers.map(h => <th key={h}>{h}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-slate-100">{rows}</tbody>
        </table>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// ── Tab Cómputo ───────────────────────────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════
const COMPUTO_VACIO = {
  activo:'', localidad:'', fecha:'', tecnico:'', ubicacion:'',
  responsableActivo:'', empresa:'', ordenC:'', estado:'', garantia:'',
  tipo:'', marca:'', modelo:'', serie:'', host:'', mac:'', ip:'',
  almacenamiento:'', ram:'', arq:'', familia:'', generacionSKU:'', frec:'', otros:'',
};

function TabComputo({ perfil }) {
  const [equipos,    setEquipos]    = useState([]);
  const [cargando,   setCargando]   = useState(true);
  const [busqueda,   setBusqueda]   = useState('');
  const [filtroTipo, setFiltroTipo] = useState('Todos');
  const [modal,      setModal]      = useState(false);
  const [equipo,     setEquipo]     = useState(COMPUTO_VACIO);
  const [guardando,  setGuardando]  = useState(false);
  const [errModal,   setErrModal]   = useState('');
  const set = campo => val => setEquipo(e => ({ ...e, [campo]: val }));

  const cargar = useCallback(async () => {
    setCargando(true);
    const { data, error } = await supabase.from('inventario').select('*').order('created_at', { ascending: false });
    if (!error) setEquipos(data || []);
    setCargando(false);
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  async function guardarEquipo(e) {
    e.preventDefault();
    setErrModal(''); setGuardando(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const user = session?.user;
      if (!user) throw new Error('No autenticado');
      const tecnicoNombre = perfil?.nombre || '';
      const eq = sanitizarObjeto(equipo);
      const { data: inserted, error } = await supabase.from('inventario').insert({
        tecnico_id: user.id, activo: eq.activo, localidad: eq.localidad,
        fecha: eq.fecha, tecnico_nombre: tecnicoNombre, ubicacion: eq.ubicacion,
        responsable_activo: eq.responsableActivo, empresa: eq.empresa, orden_c: eq.ordenC,
        estado: eq.estado, garantia: eq.garantia, tipo: eq.tipo, marca: eq.marca,
        modelo: eq.modelo, serie: eq.serie, host: eq.host, mac: eq.mac, ip: eq.ip,
        almacenamiento: eq.almacenamiento, ram: eq.ram, arq: eq.arq, familia: eq.familia,
        generacion_sku: eq.generacionSKU, frec: eq.frec, otros: eq.otros,
      }).select().single();
      if (error) throw error;
      fetch('/api/sheets-sync', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accion: 'crear_inventario', registro: { id: inserted.id, activo: inserted.activo,
          localidad: inserted.localidad, fecha: inserted.fecha, tecnico: inserted.tecnico_nombre,
          ubicacion: inserted.ubicacion, responsableActivo: inserted.responsable_activo,
          empresa: inserted.empresa, ordenC: inserted.orden_c, estado: inserted.estado,
          garantia: inserted.garantia, tipo: inserted.tipo, marca: inserted.marca,
          modelo: inserted.modelo, serie: inserted.serie, host: inserted.host,
          mac: inserted.mac, ip: inserted.ip, almacenamiento: inserted.almacenamiento,
          ram: inserted.ram, arq: inserted.arq, familia: inserted.familia,
          generacionSKU: inserted.generacion_sku, frec: inserted.frec, otros: inserted.otros }})
      }).catch(console.warn);
      setModal(false); setEquipo({ ...COMPUTO_VACIO, tecnico: tecnicoNombre }); await cargar();
    } catch (err) { setErrModal(err.message || 'Error al guardar'); }
    finally { setGuardando(false); }
  }

  const tipos = ['Todos', ...Array.from(new Set(equipos.map(e => e.tipo).filter(Boolean)))];
  const filtrados = equipos.filter(e => {
    const q = busqueda.toLowerCase();
    const ok = !q || [e.activo, e.marca, e.modelo, e.serie, e.host, e.ip, e.responsable_activo, e.empresa, e.localidad].some(v => (v||'').toLowerCase().includes(q));
    return ok && (filtroTipo === 'Todos' || e.tipo === filtroTipo);
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z"/>
          </svg>
          <input type="text" placeholder="Buscar activo, marca, modelo, serie, host, IP..."
            value={busqueda} onChange={e => setBusqueda(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 border border-slate-300 rounded-xl text-sm bg-white focus:border-green-500 focus:outline-none" />
        </div>
        <select value={filtroTipo} onChange={e => setFiltroTipo(e.target.value)}
          className="border border-slate-300 rounded-xl px-3 py-2 text-sm bg-white focus:border-green-500 focus:outline-none min-w-[140px] text-slate-700">
          {tipos.map(t => <option key={t}>{t}</option>)}
        </select>
        <button onClick={() => { setEquipo({ ...COMPUTO_VACIO, tecnico: perfil?.nombre || '' }); setErrModal(''); setModal(true); }}
          className="flex items-center gap-2 bg-[#1A6B35] hover:bg-[#145929] text-white text-sm rounded-xl px-4 py-2.5 font-bold shrink-0">
          ＋ Nuevo equipo
        </button>
      </div>
      <p className="text-xs text-slate-500 font-medium">{filtrados.length} equipo{filtrados.length !== 1 ? 's' : ''}</p>

      <TablaBase
        cargando={cargando}
        vacio="Aún no hay equipos de cómputo registrados"
        headers={['Activo','Tipo','Marca','Modelo','Serie','Host','IP','Empresa','Localidad','Responsable','Técnico','Estado']}
        rows={filtrados.map(e => (
          <tr key={e.id} className="table-row">
            <td className="px-4 py-3 font-mono text-xs font-bold text-slate-900">{e.activo||'—'}</td>
            <td className="px-4 py-3"><span className="text-xs bg-blue-100 text-blue-900 border border-blue-200 rounded-lg px-2 py-1 font-semibold">{e.tipo||'—'}</span></td>
            <td className="px-4 py-3 font-medium text-slate-800">{e.marca||'—'}</td>
            <td className="px-4 py-3 text-slate-700">{e.modelo||'—'}</td>
            <td className="px-4 py-3 font-mono text-xs text-slate-700">{e.serie||'—'}</td>
            <td className="px-4 py-3 text-slate-700">{e.host||'—'}</td>
            <td className="px-4 py-3 font-mono text-xs text-slate-700">{e.ip||'—'}</td>
            <td className="px-4 py-3 text-slate-700">{e.empresa||'—'}</td>
            <td className="px-4 py-3 text-slate-700">{e.localidad||'—'}</td>
            <td className="px-4 py-3 text-slate-700">{e.responsable_activo||'—'}</td>
            <td className="px-4 py-3 text-slate-700">{e.tecnico_nombre||'—'}</td>
            <td className="px-4 py-3"><BadgeEstado valor={e.estado} /></td>
          </tr>
        ))}
      />

      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm px-4 py-6">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl flex flex-col max-h-[92vh] modal-enter border border-slate-300">
            <div className="flex items-center justify-between px-6 py-4 bg-[#0d2818] rounded-t-2xl">
              <h2 className="text-base font-bold text-white">💻 Nuevo equipo — Cómputo</h2>
              <button onClick={() => setModal(false)} className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10">✕</button>
            </div>
            <form onSubmit={guardarEquipo} className="flex flex-col flex-1 overflow-hidden">
              <div className="flex-1 overflow-y-auto px-6 py-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-3">
                  <SeccionH titulo="Identificación" />
                  <Campo label="Código de Activo *" value={equipo.activo} onChange={set('activo')} placeholder="ej: ACT-001" />
                  <Campo label="Orden C" value={equipo.ordenC} onChange={set('ordenC')} />
                  <Campo label="Fecha" value={equipo.fecha} onChange={set('fecha')} placeholder="DD/MM/AAAA" />
                  <Campo label="Estado" value={equipo.estado} onChange={set('estado')} placeholder="Activo, Inactivo..." />
                  <Campo label="Garantía" value={equipo.garantia} onChange={set('garantia')} />
                  <SeccionH titulo="Ubicación" />
                  <Campo label="Empresa" value={equipo.empresa} onChange={set('empresa')} />
                  <Campo label="Localidad" value={equipo.localidad} onChange={set('localidad')} />
                  <Campo label="Ubicación" value={equipo.ubicacion} onChange={set('ubicacion')} />
                  <Campo label="Responsable del activo" value={equipo.responsableActivo} onChange={set('responsableActivo')} />
                  <SeccionH titulo="Equipo" />
                  <Campo label="Tipo" value={equipo.tipo} onChange={set('tipo')} placeholder="Laptop, Desktop..." />
                  <Campo label="Marca" value={equipo.marca} onChange={set('marca')} />
                  <Campo label="Modelo" value={equipo.modelo} onChange={set('modelo')} />
                  <Campo label="Serie" value={equipo.serie} onChange={set('serie')} />
                  <SeccionH titulo="Red" />
                  <Campo label="Host" value={equipo.host} onChange={set('host')} />
                  <Campo label="MAC" value={equipo.mac} onChange={set('mac')} placeholder="00:00:00:00:00:00" mono />
                  <Campo label="IP" value={equipo.ip} onChange={set('ip')} placeholder="192.168.1.xxx" mono />
                  <SeccionH titulo="Hardware" />
                  <Campo label="Almacenamiento" value={equipo.almacenamiento} onChange={set('almacenamiento')} />
                  <Campo label="RAM" value={equipo.ram} onChange={set('ram')} />
                  <Campo label="Arquitectura" value={equipo.arq} onChange={set('arq')} />
                  <Campo label="Familia" value={equipo.familia} onChange={set('familia')} />
                  <Campo label="Generación/SKU" value={equipo.generacionSKU} onChange={set('generacionSKU')} />
                  <Campo label="Frecuencia" value={equipo.frec} onChange={set('frec')} />
                  <Campo label="Otros" value={equipo.otros} onChange={set('otros')} span2 />
                </div>
              </div>
              {errModal && <div className="mx-6 mb-3 text-red-700 text-sm bg-red-50 border border-red-200 rounded-xl px-4 py-2.5">{errModal}</div>}
              <div className="flex gap-3 px-6 py-4 border-t border-slate-200 bg-slate-50 rounded-b-2xl">
                <button type="button" onClick={() => setModal(false)} className="flex-1 border border-slate-300 text-slate-700 rounded-xl py-2.5 text-sm font-semibold hover:bg-slate-100">Cancelar</button>
                <button type="submit" disabled={guardando} className="flex-1 bg-[#1A6B35] hover:bg-[#145929] disabled:opacity-60 text-white rounded-xl py-2.5 text-sm font-bold">
                  {guardando ? 'Guardando...' : 'Guardar equipo'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// ── Tab Aire Acondicionado ────────────────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════
const AC_VACIO = { activo:'', responsable:'', ubicacion:'', anioServicio:'', empresa:'', unidadNegocio:'', marca:'', capacidad:'', cultivo:'', refrigerante:'', refrigeranteGrs:0 };
const CULTIVOS  = ['Palma','Banano','Plátano'];
const CAPS      = ['12000','18000','24000','36000','60000'];
const GRS_MAP   = { '12000':480,'18000':560,'24000':910,'36000':1850,'60000':2200 };

function TabAC({ perfil }) {
  const [items,     setItems]     = useState([]);
  const [cargando,  setCargando]  = useState(true);
  const [busqueda,  setBusqueda]  = useState('');
  const [modal,     setModal]     = useState(false);
  const [form,      setForm]      = useState(AC_VACIO);
  const [guardando, setGuardando] = useState(false);
  const [errModal,  setErrModal]  = useState('');
  const set = campo => val => setForm(f => ({
    ...f, [campo]: val,
    ...(campo === 'capacidad' ? { refrigeranteGrs: GRS_MAP[val] ?? 0 } : {}),
  }));

  const cargar = useCallback(async () => {
    setCargando(true);
    const { data, error } = await supabase.from('inventario_ac').select('*').order('created_at', { ascending: false });
    if (!error) setItems(data || []);
    setCargando(false);
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  async function guardar(e) {
    e.preventDefault(); setErrModal(''); setGuardando(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) throw new Error('No autenticado');
      const f = sanitizarObjeto(form);
      const toInt  = v => { const n = parseInt(v,10); return isNaN(n) ? null : n; };
      const toDate = v => { if (!v) return null; const p = v.split('/'); return p.length===3 ? `${p[2]}-${p[1]}-${p[0]}` : null; };
      const { data: inserted, error } = await supabase.from('inventario_ac').insert({
        tecnico_id: session.user.id,
        activo: toInt(f.activo), responsable: f.responsable, ubicacion: f.ubicacion,
        anio_servicio: toDate(f.anioServicio), empresa: toInt(f.empresa),
        unidad_negocio: toInt(f.unidadNegocio), marca: f.marca, capacidad: f.capacidad,
        cultivo: f.cultivo, refrigerante: f.refrigerante,
        refrigerante_grs: GRS_MAP[f.capacidad] ?? 0,
      }).select().single();
      if (error) throw error;
      fetch('/api/sheets-sync', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accion: 'crear_ac', registro: { id: inserted.id,
          activo: inserted.activo, responsable: inserted.responsable,
          ubicacion: inserted.ubicacion, anioServicio: inserted.anio_servicio,
          empresa: inserted.empresa, unidadNegocio: inserted.unidad_negocio,
          marca: inserted.marca, capacidad: inserted.capacidad, cultivo: inserted.cultivo,
          refrigerante: inserted.refrigerante, refrigeranteGrs: inserted.refrigerante_grs }})
      }).catch(console.warn);
      setModal(false); setForm(AC_VACIO); await cargar();
    } catch (err) { setErrModal(err.message || 'Error'); }
    finally { setGuardando(false); }
  }

  const filtrados = items.filter(i => {
    const q = busqueda.toLowerCase();
    return !q || [i.activo, i.empresa, i.marca, i.ubicacion, i.cultivo, i.capacidad].some(v => (v||'').toLowerCase().includes(q));
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z"/>
          </svg>
          <input type="text" placeholder="Buscar activo, empresa, marca, cultivo..."
            value={busqueda} onChange={e => setBusqueda(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 border border-slate-300 rounded-xl text-sm bg-white focus:border-green-500 focus:outline-none" />
        </div>
        <button onClick={() => { setForm(AC_VACIO); setErrModal(''); setModal(true); }}
          className="flex items-center gap-2 bg-[#1A6B35] hover:bg-[#145929] text-white text-sm rounded-xl px-4 py-2.5 font-bold shrink-0">
          ＋ Nuevo equipo
        </button>
      </div>
      <p className="text-xs text-slate-500 font-medium">{filtrados.length} equipo{filtrados.length !== 1 ? 's' : ''}</p>

      <TablaBase
        cargando={cargando}
        vacio="Aún no hay aires acondicionados registrados"
        headers={['Activo','Responsable','Ubicación','Año Servicio','Empresa','Unidad Negocio','Marca','Capacidad (BTU)','Cultivo','Refrigerante','GRS']}
        rows={filtrados.map(r => (
          <tr key={r.id} className="table-row">
            <td className="px-4 py-3 font-mono text-xs font-bold text-slate-900">{r.activo||'—'}</td>
            <td className="px-4 py-3 text-slate-700">{r.responsable||'—'}</td>
            <td className="px-4 py-3 text-slate-700">{r.ubicacion||'—'}</td>
            <td className="px-4 py-3 text-slate-700">{r.anio_servicio ? r.anio_servicio.split('-').reverse().join('/') : '—'}</td>
            <td className="px-4 py-3 text-slate-700">{r.empresa||'—'}</td>
            <td className="px-4 py-3 text-slate-700">{r.unidad_negocio||'—'}</td>
            <td className="px-4 py-3 font-medium text-slate-800">{r.marca||'—'}</td>
            <td className="px-4 py-3"><span className="text-xs bg-indigo-100 text-indigo-900 border border-indigo-200 rounded-lg px-2 py-1 font-semibold">{r.capacidad ? `${r.capacidad} BTU` : '—'}</span></td>
            <td className="px-4 py-3"><span className="text-xs bg-green-100 text-green-800 border border-green-200 rounded-lg px-2 py-1 font-semibold">{r.cultivo||'—'}</span></td>
            <td className="px-4 py-3 text-slate-700">{r.refrigerante||'—'}</td>
            <td className="px-4 py-3 font-semibold text-blue-700">{r.refrigerante_grs ? `${r.refrigerante_grs} grs` : '—'}</td>
          </tr>
        ))}
      />

      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm px-4 py-6">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg flex flex-col max-h-[92vh] modal-enter border border-slate-300">
            <div className="flex items-center justify-between px-6 py-4 bg-[#0d2818] rounded-t-2xl">
              <h2 className="text-base font-bold text-white">❄️ Nuevo Aire Acondicionado</h2>
              <button onClick={() => setModal(false)} className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10">✕</button>
            </div>
            <form onSubmit={guardar} className="flex flex-col flex-1 overflow-hidden">
              <div className="flex-1 overflow-y-auto px-6 py-5 space-y-3">
                <Campo label="Activo *" value={form.activo} onChange={set('activo')} type="number" />
                <Campo label="Responsable" value={form.responsable} onChange={set('responsable')} />
                <Campo label="Ubicación" value={form.ubicacion} onChange={set('ubicacion')} />
                <Campo label="Año de puesta en servicio" value={form.anioServicio} onChange={set('anioServicio')} placeholder="DD/MM/AAAA" />
                <Campo label="Empresa" value={form.empresa} onChange={set('empresa')} type="number" />
                <Campo label="Unidad de Negocio" value={form.unidadNegocio} onChange={set('unidadNegocio')} />
                <Campo label="Marca del Equipo" value={form.marca} onChange={set('marca')} />
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1.5">Cultivo</label>
                  <div className="flex gap-2">
                    {CULTIVOS.map(c => (
                      <button key={c} type="button"
                        onClick={() => set('cultivo')(form.cultivo === c ? '' : c)}
                        className={`flex-1 py-2 rounded-xl border text-xs font-bold transition-all ${form.cultivo === c ? 'bg-green-700 text-white border-green-700' : 'border-slate-300 text-slate-600 hover:border-green-400'}`}>
                        {c}
                      </button>
                    ))}
                  </div>
                </div>
                <Campo label="Refrigerante" value={form.refrigerante} onChange={set('refrigerante')} />
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1.5">Capacidad (BTU) *</label>
                  <div className="flex flex-wrap gap-2">
                    {CAPS.map(c => (
                      <button key={c} type="button" onClick={() => set('capacidad')(c)}
                        className={`px-3 py-2 rounded-xl border text-xs font-bold transition-all ${form.capacidad === c ? 'bg-[#1A6B35] text-white border-[#1A6B35]' : 'border-slate-300 text-slate-600 hover:border-green-400'}`}>
                        {c}
                      </button>
                    ))}
                  </div>
                </div>
                {form.capacidad && (
                  <div className="bg-green-50 border border-green-200 rounded-xl px-4 py-3 text-sm font-bold text-green-800">
                    Refrigerante: {GRS_MAP[form.capacidad]} grs (automático)
                  </div>
                )}
              </div>
              {errModal && <div className="mx-6 mb-3 text-red-700 text-sm bg-red-50 border border-red-200 rounded-xl px-4 py-2.5">{errModal}</div>}
              <div className="flex gap-3 px-6 py-4 border-t border-slate-200 bg-slate-50 rounded-b-2xl">
                <button type="button" onClick={() => setModal(false)} className="flex-1 border border-slate-300 text-slate-700 rounded-xl py-2.5 text-sm font-semibold hover:bg-slate-100">Cancelar</button>
                <button type="submit" disabled={guardando} className="flex-1 bg-[#1A6B35] hover:bg-[#145929] disabled:opacity-60 text-white rounded-xl py-2.5 text-sm font-bold">
                  {guardando ? 'Guardando...' : 'Guardar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// ── Tab Antenas ───────────────────────────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════
const ANTENA_VACIO  = { nombre:'', ubicacion:'', modelo:'', ip:'', tipo:'', contrasena:'' };
const TIPOS_ANTENA  = ['AP','ST','REPETIDORA'];
const TIPO_COLORS   = { AP:'bg-blue-100 text-blue-900 border-blue-200', ST:'bg-green-100 text-green-900 border-green-200', REPETIDORA:'bg-orange-100 text-orange-900 border-orange-200' };

function CeldaPassword({ valor }) {
  const [ver, setVer] = useState(false);
  if (!valor) return <span className="text-slate-400">—</span>;
  return (
    <span className="flex items-center gap-1.5">
      <span className={`font-mono text-xs ${ver ? 'text-slate-800' : 'tracking-widest text-slate-400'}`}>
        {ver ? valor : '●●●●●●●'}
      </span>
      <button onClick={() => setVer(v => !v)} className="text-slate-400 hover:text-slate-700 text-xs px-1 py-0.5 rounded hover:bg-slate-100">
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
  const [form,      setForm]      = useState(ANTENA_VACIO);
  const [guardando, setGuardando] = useState(false);
  const [errModal,  setErrModal]  = useState('');
  const set = campo => val => setForm(f => ({ ...f, [campo]: val }));

  const cargar = useCallback(async () => {
    setCargando(true);
    const { data, error } = await supabase.from('inventario_antenas').select('*').order('created_at', { ascending: false });
    if (!error) setItems(data || []);
    setCargando(false);
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  async function guardar(e) {
    e.preventDefault(); setErrModal(''); setGuardando(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) throw new Error('No autenticado');
      const f = sanitizarObjeto(form);
      const { data: inserted, error } = await supabase.from('inventario_antenas').insert({
        tecnico_id: session.user.id, nombre: f.nombre, ubicacion: f.ubicacion,
        modelo: f.modelo, ip: f.ip, tipo: f.tipo, contrasena: f.contrasena,
      }).select().single();
      if (error) throw error;
      fetch('/api/sheets-sync', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accion: 'crear_antena', registro: { id: inserted.id,
          nombre: inserted.nombre, ubicacion: inserted.ubicacion, modelo: inserted.modelo,
          ip: inserted.ip, tipo: inserted.tipo }})
      }).catch(console.warn);
      setModal(false); setForm(ANTENA_VACIO); await cargar();
    } catch (err) { setErrModal(err.message || 'Error'); }
    finally { setGuardando(false); }
  }

  const filtrados = items.filter(i => {
    const q = busqueda.toLowerCase();
    return !q || [i.nombre, i.ubicacion, i.modelo, i.ip, i.tipo].some(v => (v||'').toLowerCase().includes(q));
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z"/>
          </svg>
          <input type="text" placeholder="Buscar nombre, modelo, IP, tipo..."
            value={busqueda} onChange={e => setBusqueda(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 border border-slate-300 rounded-xl text-sm bg-white focus:border-green-500 focus:outline-none" />
        </div>
        <button onClick={() => { setForm(ANTENA_VACIO); setErrModal(''); setModal(true); }}
          className="flex items-center gap-2 bg-[#1A6B35] hover:bg-[#145929] text-white text-sm rounded-xl px-4 py-2.5 font-bold shrink-0">
          ＋ Nueva antena
        </button>
      </div>
      <p className="text-xs text-slate-500 font-medium">{filtrados.length} antena{filtrados.length !== 1 ? 's' : ''}</p>

      <TablaBase
        cargando={cargando}
        vacio="Aún no hay antenas registradas"
        headers={['Nombre','Ubicación','Modelo','IP','Tipo','Contraseña']}
        rows={filtrados.map(r => (
          <tr key={r.id} className="table-row">
            <td className="px-4 py-3 font-semibold text-slate-900">{r.nombre||'—'}</td>
            <td className="px-4 py-3 text-slate-700">{r.ubicacion||'—'}</td>
            <td className="px-4 py-3 text-slate-700">{r.modelo||'—'}</td>
            <td className="px-4 py-3 font-mono text-xs text-slate-700">{r.ip||'—'}</td>
            <td className="px-4 py-3">
              {r.tipo ? <span className={`text-xs border rounded-lg px-2 py-1 font-bold ${TIPO_COLORS[r.tipo] || 'bg-slate-100 text-slate-700 border-slate-200'}`}>{r.tipo}</span> : '—'}
            </td>
            <td className="px-4 py-3"><CeldaPassword valor={r.contrasena} /></td>
          </tr>
        ))}
      />

      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm px-4 py-6">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md flex flex-col max-h-[92vh] modal-enter border border-slate-300">
            <div className="flex items-center justify-between px-6 py-4 bg-[#0d2818] rounded-t-2xl">
              <h2 className="text-base font-bold text-white">📡 Nueva Antena</h2>
              <button onClick={() => setModal(false)} className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10">✕</button>
            </div>
            <form onSubmit={guardar} className="flex flex-col flex-1 overflow-hidden">
              <div className="flex-1 overflow-y-auto px-6 py-5 space-y-3">
                <Campo label="Nombre *" value={form.nombre} onChange={set('nombre')} />
                <Campo label="Ubicación" value={form.ubicacion} onChange={set('ubicacion')} />
                <Campo label="Modelo" value={form.modelo} onChange={set('modelo')} />
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1.5">IP <span className="text-slate-400">(solo números y puntos)</span></label>
                  <input type="text" value={form.ip}
                    onChange={e => set('ip')(e.target.value.replace(/[^0-9.]/g,''))}
                    placeholder="192.168.1.1"
                    className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm font-mono text-slate-800 bg-white focus:border-green-500 focus:outline-none" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1.5">Tipo *</label>
                  <div className="flex gap-2">
                    {TIPOS_ANTENA.map(t => (
                      <button key={t} type="button" onClick={() => set('tipo')(t)}
                        className={`flex-1 py-2.5 rounded-xl border text-xs font-bold transition-all ${form.tipo === t ? 'bg-[#1A6B35] text-white border-[#1A6B35]' : 'border-slate-300 text-slate-600 hover:border-green-400'}`}>
                        {t}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1.5">
                    Contraseña <span className="text-slate-400 font-normal">(almacenada de forma segura)</span>
                  </label>
                  <div className="relative">
                    <input type={form._verPw ? 'text' : 'password'} value={form.contrasena}
                      onChange={e => set('contrasena')(e.target.value)}
                      placeholder="Contraseña del equipo" autoComplete="off"
                      className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 pr-10 text-sm font-mono text-slate-800 bg-white focus:border-green-500 focus:outline-none" />
                    <button type="button" onClick={() => setForm(f => ({ ...f, _verPw: !f._verPw }))}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700">
                      {form._verPw ? '🙈' : '👁️'}
                    </button>
                  </div>
                </div>
              </div>
              {errModal && <div className="mx-6 mb-3 text-red-700 text-sm bg-red-50 border border-red-200 rounded-xl px-4 py-2.5">{errModal}</div>}
              <div className="flex gap-3 px-6 py-4 border-t border-slate-200 bg-slate-50 rounded-b-2xl">
                <button type="button" onClick={() => setModal(false)} className="flex-1 border border-slate-300 text-slate-700 rounded-xl py-2.5 text-sm font-semibold hover:bg-slate-100">Cancelar</button>
                <button type="submit" disabled={guardando} className="flex-1 bg-[#1A6B35] hover:bg-[#145929] disabled:opacity-60 text-white rounded-xl py-2.5 text-sm font-bold">
                  {guardando ? 'Guardando...' : 'Guardar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// ── Tab UPS ───────────────────────────────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════
const UPS_VACIO    = { activo:'', nombre:'', serie:'', antiguedad:'', estado:'Activo' };
const ESTADOS_UPS  = ['Activo','En mantenimiento','Fuera de servicio','Baja'];

function TabUPS() {
  const [items,     setItems]     = useState([]);
  const [cargando,  setCargando]  = useState(true);
  const [busqueda,  setBusqueda]  = useState('');
  const [modal,     setModal]     = useState(false);
  const [form,      setForm]      = useState(UPS_VACIO);
  const [guardando, setGuardando] = useState(false);
  const [errModal,  setErrModal]  = useState('');
  const set = campo => val => setForm(f => ({ ...f, [campo]: val }));

  const cargar = useCallback(async () => {
    setCargando(true);
    const { data, error } = await supabase.from('ups').select('*').order('created_at', { ascending: false });
    if (!error) setItems(data || []);
    setCargando(false);
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  async function guardar(e) {
    e.preventDefault();
    if (!form.nombre.trim()) { setErrModal('El nombre es obligatorio.'); return; }
    setErrModal(''); setGuardando(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) throw new Error('No autenticado');
      const { error } = await supabase.from('ups').insert({
        tecnico_id: session.user.id,
        activo:     form.activo.trim()     || null,
        nombre:     form.nombre.trim().toUpperCase(),
        serie:      form.serie.trim().toUpperCase()      || null,
        antiguedad: form.antiguedad.trim().toUpperCase() || null,
        estado:     form.estado || 'Activo',
      });
      if (error) throw error;
      setModal(false); setForm(UPS_VACIO); await cargar();
    } catch (err) { setErrModal(err.message || 'Error'); }
    finally { setGuardando(false); }
  }

  const filtrados = items.filter(i => {
    const q = busqueda.toLowerCase();
    return !q || [i.activo, i.nombre, i.serie, i.antiguedad, i.estado].some(v => (v||'').toLowerCase().includes(q));
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z"/>
          </svg>
          <input type="text" placeholder="Buscar activo, nombre, serie..."
            value={busqueda} onChange={e => setBusqueda(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 border border-slate-300 rounded-xl text-sm bg-white focus:border-green-500 focus:outline-none" />
        </div>
        <button onClick={() => { setForm(UPS_VACIO); setErrModal(''); setModal(true); }}
          className="flex items-center gap-2 bg-[#1A6B35] hover:bg-[#145929] text-white text-sm rounded-xl px-4 py-2.5 font-bold shrink-0">
          ＋ Nuevo UPS
        </button>
      </div>
      <p className="text-xs text-slate-500 font-medium">{filtrados.length} UPS registrado{filtrados.length !== 1 ? 's' : ''}</p>

      <TablaBase
        cargando={cargando}
        vacio="Aún no hay UPS registrados"
        headers={['Activo','Nombre','Serie','Antigüedad','Estado']}
        rows={filtrados.map(r => (
          <tr key={r.id} className="table-row">
            <td className="px-4 py-3 font-mono text-xs font-bold text-slate-900">{r.activo||'—'}</td>
            <td className="px-4 py-3 font-semibold text-slate-800">🔋 {r.nombre||'—'}</td>
            <td className="px-4 py-3 font-mono text-xs text-slate-700">{r.serie||'—'}</td>
            <td className="px-4 py-3 text-slate-700">{r.antiguedad||'—'}</td>
            <td className="px-4 py-3"><BadgeEstado valor={r.estado} /></td>
          </tr>
        ))}
      />

      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm px-4 py-6">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md flex flex-col max-h-[92vh] modal-enter border border-slate-300">
            <div className="flex items-center justify-between px-6 py-4 bg-[#0d2818] rounded-t-2xl">
              <h2 className="text-base font-bold text-white">🔋 Nuevo UPS</h2>
              <button onClick={() => setModal(false)} className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10">✕</button>
            </div>
            <form onSubmit={guardar} className="flex flex-col flex-1 overflow-hidden">
              <div className="flex-1 overflow-y-auto px-6 py-5 space-y-3">
                <Campo label="Código de Activo" value={form.activo} onChange={set('activo')} placeholder="ej: ACT-001" />
                <Campo label="Nombre *" value={form.nombre} onChange={set('nombre')} placeholder="ej: UPS SALA SERVIDORES" />
                <Campo label="Serie" value={form.serie} onChange={set('serie')} placeholder="Número de serie" mono />
                <Campo label="Antigüedad / Año" value={form.antiguedad} onChange={set('antiguedad')} placeholder="ej: 2021" />
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1.5">Estado</label>
                  <div className="flex flex-wrap gap-2">
                    {ESTADOS_UPS.map(st => (
                      <button key={st} type="button" onClick={() => set('estado')(st)}
                        className={`px-3 py-2 rounded-xl border text-xs font-bold transition-all ${form.estado === st ? 'bg-[#1A6B35] text-white border-[#1A6B35]' : 'border-slate-300 text-slate-600 hover:border-green-400'}`}>
                        {st}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              {errModal && <div className="mx-6 mb-3 text-red-700 text-sm bg-red-50 border border-red-200 rounded-xl px-4 py-2.5">{errModal}</div>}
              <div className="flex gap-3 px-6 py-4 border-t border-slate-200 bg-slate-50 rounded-b-2xl">
                <button type="button" onClick={() => setModal(false)} className="flex-1 border border-slate-300 text-slate-700 rounded-xl py-2.5 text-sm font-semibold hover:bg-slate-100">Cancelar</button>
                <button type="submit" disabled={guardando} className="flex-1 bg-[#1A6B35] hover:bg-[#145929] disabled:opacity-60 text-white rounded-xl py-2.5 text-sm font-bold">
                  {guardando ? 'Guardando...' : 'Guardar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// ── Tab Impresoras ────────────────────────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════
const IMP_VACIO   = { activo:'', ubicacion:'', serie:'', modelo:'', ip:'', modelo_toner:'', empresa:'', estado:'Activo' };
const ESTADOS_IMP = ['Activo','En mantenimiento','Fuera de servicio','Baja'];

function TabImpresoras() {
  const [items,     setItems]     = useState([]);
  const [cargando,  setCargando]  = useState(true);
  const [busqueda,  setBusqueda]  = useState('');
  const [modal,     setModal]     = useState(false);
  const [form,      setForm]      = useState(IMP_VACIO);
  const [guardando, setGuardando] = useState(false);
  const [errModal,  setErrModal]  = useState('');
  const set = campo => val => setForm(f => ({ ...f, [campo]: val }));

  const cargar = useCallback(async () => {
    setCargando(true);
    const { data, error } = await supabase.from('impresoras').select('*').order('created_at', { ascending: false });
    if (!error) setItems(data || []);
    setCargando(false);
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  async function guardar(e) {
    e.preventDefault();
    if (!form.empresa.trim() && !form.modelo.trim()) { setErrModal('Ingresa al menos el modelo o la empresa.'); return; }
    setErrModal(''); setGuardando(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) throw new Error('No autenticado');
      const { error } = await supabase.from('impresoras').insert({
        tecnico_id:   session.user.id,
        activo:       form.activo.trim()                     || null,
        ubicacion:    form.ubicacion.trim().toUpperCase()    || null,
        serie:        form.serie.trim().toUpperCase()        || null,
        modelo:       form.modelo.trim().toUpperCase()       || null,
        ip:           form.ip.trim()                         || null,
        modelo_toner: form.modelo_toner.trim().toUpperCase() || null,
        empresa:      form.empresa.trim().toUpperCase()      || null,
        estado:       form.estado || 'Activo',
      });
      if (error) throw error;
      setModal(false); setForm(IMP_VACIO); await cargar();
    } catch (err) { setErrModal(err.message || 'Error'); }
    finally { setGuardando(false); }
  }

  const filtrados = items.filter(i => {
    const q = busqueda.toLowerCase();
    return !q || [i.activo, i.ubicacion, i.serie, i.modelo, i.ip, i.modelo_toner, i.empresa].some(v => (v||'').toLowerCase().includes(q));
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z"/>
          </svg>
          <input type="text" placeholder="Buscar activo, modelo, empresa, IP..."
            value={busqueda} onChange={e => setBusqueda(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 border border-slate-300 rounded-xl text-sm bg-white focus:border-green-500 focus:outline-none" />
        </div>
        <button onClick={() => { setForm(IMP_VACIO); setErrModal(''); setModal(true); }}
          className="flex items-center gap-2 bg-[#1A6B35] hover:bg-[#145929] text-white text-sm rounded-xl px-4 py-2.5 font-bold shrink-0">
          ＋ Nueva impresora
        </button>
      </div>
      <p className="text-xs text-slate-500 font-medium">{filtrados.length} impresora{filtrados.length !== 1 ? 's' : ''}</p>

      <TablaBase
        cargando={cargando}
        vacio="Aún no hay impresoras registradas"
        headers={['Activo','Ubicación','Modelo','Serie','IP','Modelo Tóner','Empresa','Estado']}
        rows={filtrados.map(r => (
          <tr key={r.id} className="table-row">
            <td className="px-4 py-3 font-mono text-xs font-bold text-slate-900">{r.activo||'—'}</td>
            <td className="px-4 py-3 text-slate-700">{r.ubicacion||'—'}</td>
            <td className="px-4 py-3 font-medium text-slate-800">{r.modelo||'—'}</td>
            <td className="px-4 py-3 font-mono text-xs text-slate-700">{r.serie||'—'}</td>
            <td className="px-4 py-3 font-mono text-xs text-slate-700">{r.ip||'—'}</td>
            <td className="px-4 py-3"><span className="text-xs bg-purple-100 text-purple-900 border border-purple-200 rounded-lg px-2 py-1 font-semibold">{r.modelo_toner||'—'}</span></td>
            <td className="px-4 py-3 text-slate-700">{r.empresa||'—'}</td>
            <td className="px-4 py-3"><BadgeEstado valor={r.estado} /></td>
          </tr>
        ))}
      />

      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm px-4 py-6">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md flex flex-col max-h-[92vh] modal-enter border border-slate-300">
            <div className="flex items-center justify-between px-6 py-4 bg-[#0d2818] rounded-t-2xl">
              <h2 className="text-base font-bold text-white">🖨️ Nueva Impresora</h2>
              <button onClick={() => setModal(false)} className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10">✕</button>
            </div>
            <form onSubmit={guardar} className="flex flex-col flex-1 overflow-hidden">
              <div className="flex-1 overflow-y-auto px-6 py-5 space-y-3">
                <Campo label="Código de Activo" value={form.activo} onChange={set('activo')} placeholder="ej: ACT-001" />
                <Campo label="Empresa" value={form.empresa} onChange={set('empresa')} placeholder="Nombre de la empresa" />
                <Campo label="Ubicación" value={form.ubicacion} onChange={set('ubicacion')} placeholder="Oficina, sala..." />
                <Campo label="Modelo" value={form.modelo} onChange={set('modelo')} placeholder="ej: HP LaserJet Pro" />
                <Campo label="Serie" value={form.serie} onChange={set('serie')} placeholder="Número de serie" mono />
                <Campo label="IP" value={form.ip} onChange={set('ip')} placeholder="192.168.1.xxx" mono />
                <Campo label="Modelo de Tóner" value={form.modelo_toner} onChange={set('modelo_toner')} placeholder="ej: CF230A" />
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1.5">Estado</label>
                  <div className="flex flex-wrap gap-2">
                    {ESTADOS_IMP.map(st => (
                      <button key={st} type="button" onClick={() => set('estado')(st)}
                        className={`px-3 py-2 rounded-xl border text-xs font-bold transition-all ${form.estado === st ? 'bg-[#1A6B35] text-white border-[#1A6B35]' : 'border-slate-300 text-slate-600 hover:border-green-400'}`}>
                        {st}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              {errModal && <div className="mx-6 mb-3 text-red-700 text-sm bg-red-50 border border-red-200 rounded-xl px-4 py-2.5">{errModal}</div>}
              <div className="flex gap-3 px-6 py-4 border-t border-slate-200 bg-slate-50 rounded-b-2xl">
                <button type="button" onClick={() => setModal(false)} className="flex-1 border border-slate-300 text-slate-700 rounded-xl py-2.5 text-sm font-semibold hover:bg-slate-100">Cancelar</button>
                <button type="submit" disabled={guardando} className="flex-1 bg-[#1A6B35] hover:bg-[#145929] disabled:opacity-60 text-white rounded-xl py-2.5 text-sm font-bold">
                  {guardando ? 'Guardando...' : 'Guardar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// ── Pantalla de selección de categoría ───────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════
function SelectorCategoria({ onSeleccionar }) {
  return (
    <div className="p-6 max-w-4xl mx-auto">
      <p className="text-sm text-slate-500 mb-6">Selecciona una categoría para ver o registrar equipos</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {CATEGORIAS.map(cat => (
          <button key={cat.key} onClick={() => onSeleccionar(cat.key)}
            className="group text-left bg-white border-2 rounded-2xl p-5 hover:shadow-lg transition-all duration-200 hover:-translate-y-0.5"
            style={{ borderColor: cat.borde, '--hover-border': cat.color }}>
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-xl flex items-center justify-center text-2xl shrink-0"
                style={{ backgroundColor: cat.bg }}>
                {cat.emoji}
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-bold text-slate-800 text-base group-hover:text-current" style={{ '--tw-text-opacity': 1 }}>
                  <span style={{ color: cat.color }}>{cat.label}</span>
                </p>
                <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">{cat.desc}</p>
              </div>
            </div>
            <div className="mt-3 flex items-center gap-1 text-xs font-semibold" style={{ color: cat.color }}>
              <span>Ver inventario</span>
              <svg className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3"/>
              </svg>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// ── Página principal ──────────────────────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════
export default function InventarioPage() {
  const [perfil,      setPerfil]      = useState(null);
  const [categoria,   setCategoria]   = useState(null);

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (session) {
        const { data: p } = await supabase.from('profiles').select('*').eq('id', session.user.id).single();
        setPerfil(p);
      }
    });
  }, []);

  const catActual = CATEGORIAS.find(c => c.key === categoria);

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Banner */}
      <div className="bg-gradient-to-r from-[#0d2818] to-[#163D25] px-6 py-5">
        <div className="max-w-7xl mx-auto flex items-center gap-3">
          {categoria && (
            <button onClick={() => setCategoria(null)}
              className="text-green-300 hover:text-white p-1.5 rounded-lg hover:bg-white/10 transition-colors shrink-0">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18"/>
              </svg>
            </button>
          )}
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-white">
                {catActual ? `${catActual.emoji} ${catActual.label}` : 'Inventario'}
              </h1>
            </div>
            <p className="text-green-300 text-sm mt-0.5">
              {catActual ? catActual.desc : 'Registro de equipos de activos fijos'}
            </p>
          </div>
        </div>
      </div>

      {/* Contenido */}
      {!categoria ? (
        <SelectorCategoria onSeleccionar={setCategoria} />
      ) : (
        <div className="p-6 max-w-7xl mx-auto">
          {categoria === 'computo'    && <TabComputo    perfil={perfil} />}
          {categoria === 'ac'         && <TabAC         perfil={perfil} />}
          {categoria === 'antenas'    && <TabAntenas />}
          {categoria === 'ups'        && <TabUPS />}
          {categoria === 'impresoras' && <TabImpresoras />}
        </div>
      )}
    </div>
  );
}
