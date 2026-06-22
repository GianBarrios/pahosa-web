'use client';
import { useEffect, useState, useCallback } from 'react';
import { supabase } from '../../../lib/supabase';
import { sanitizarObjeto } from '../../../lib/sanitizar';

// ── Categorías ────────────────────────────────────────────────────────────────
const CATEGORIAS = [
  { key: 'computo',    emoji: '💻', label: 'Cómputo',            desc: 'Laptops, desktops y servidores',          color: '#1E40AF', bg: '#EFF6FF', borde: '#BFDBFE' },
  { key: 'ac',         emoji: '❄️', label: 'Aire Acondicionado',  desc: 'Unidades de climatización',               color: '#0E7490', bg: '#ECFEFF', borde: '#A5F3FC' },
  { key: 'antenas',    emoji: '📡', label: 'Antenas',             desc: 'APs, repetidoras y señal',                color: '#C2410C', bg: '#FFF7ED', borde: '#FED7AA' },
  { key: 'ups',        emoji: '🔋', label: 'UPS',                 desc: 'Sistemas de alimentación ininterrumpida', color: '#059669', bg: '#ECFDF5', borde: '#A7F3D0' },
  { key: 'impresoras', emoji: '🖨️', label: 'Impresoras',          desc: 'Impresoras y equipos de impresión',       color: '#7C3AED', bg: '#F5F3FF', borde: '#DDD6FE' },
];

// ── Componentes comunes ───────────────────────────────────────────────────────
function Spinner() {
  return (
    <div className="flex justify-center py-20">
      <svg className="w-8 h-8 animate-spin text-green-600" viewBox="0 0 24 24" fill="none">
        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
      </svg>
    </div>
  );
}

function SinDatos({ emoji = '📭', texto, sub }) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm py-20 text-center">
      <p className="text-4xl mb-3">{emoji}</p>
      <p className="text-slate-600 font-bold text-sm">{texto}</p>
      {sub && <p className="text-slate-400 text-xs mt-1">{sub}</p>}
    </div>
  );
}

function Campo({ label, value, onChange, placeholder = '', type = 'text', mono = false, upper = false }) {
  return (
    <div>
      <label className="block text-xs font-semibold text-slate-600 mb-1">{label}</label>
      <input type={type} value={value}
        onChange={e => onChange(upper ? e.target.value.toUpperCase() : e.target.value)}
        placeholder={placeholder}
        className={`w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm text-slate-800 placeholder-slate-400 bg-white focus:border-cyan-500 focus:outline-none ${mono ? 'font-mono' : ''} ${upper ? 'uppercase' : ''}`} />
    </div>
  );
}

function Chips({ label, opciones, valor, onChange }) {
  return (
    <div>
      <label className="block text-xs font-semibold text-slate-600 mb-1">{label}</label>
      <div className="flex flex-wrap gap-2">
        {opciones.map(o => (
          <button key={o} type="button" onClick={() => onChange(valor === o ? '' : o)}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all ${
              valor === o ? 'bg-cyan-600 text-white border-cyan-700' : 'bg-slate-50 text-slate-600 border-slate-300 hover:border-cyan-400'
            }`}>
            {o}
          </button>
        ))}
      </div>
    </div>
  );
}

function SecLabel({ titulo }) {
  return <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-4 mb-2">{titulo}</p>;
}

// Encabezado de tabla estilo AC
function TablaHeader({ cols }) {
  return (
    <thead>
      <tr className="border-b border-slate-100 bg-slate-50">
        {cols.map(c => (
          <th key={c.label}
            className={`text-left px-4 py-3 text-[11px] font-bold text-slate-500 uppercase tracking-wide whitespace-nowrap ${c.hidden || ''}`}>
            {c.label}
          </th>
        ))}
        <th className="px-4 py-3 text-[11px] font-bold text-slate-500 uppercase tracking-wide">Acciones</th>
      </tr>
    </thead>
  );
}

// Badge para activo (número/código)
function BadgeActivo({ valor }) {
  return <span className="font-bold text-cyan-700 bg-cyan-50 border border-cyan-200 rounded-lg px-2 py-0.5 text-xs">{valor || '—'}</span>;
}

// Botones de acción por fila
function Acciones({ onEditar, onEliminar }) {
  return (
    <div className="flex items-center gap-2">
      <button onClick={onEditar} className="text-cyan-600 hover:text-cyan-800 text-xs font-semibold hover:underline">Editar</button>
      <span className="text-slate-200">|</span>
      <button onClick={onEliminar} className="text-red-400 hover:text-red-600 text-xs font-semibold hover:underline">Eliminar</button>
    </div>
  );
}

// Panel modal derecho
function PanelModal({ titulo, onClose, onSubmit, guardando, error, children }) {
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-end bg-black/40 backdrop-blur-sm">
      <div className="w-full max-w-lg bg-white h-full overflow-y-auto shadow-2xl flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-[#0d2818] sticky top-0 z-10">
          <div>
            <h2 className="text-base font-bold text-white">{titulo}</h2>
            <p className="text-xs text-green-300 mt-0.5">Inventario de equipos</p>
          </div>
          <button onClick={onClose} className="text-slate-300 hover:text-white p-1.5 rounded-lg hover:bg-white/10">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12"/>
            </svg>
          </button>
        </div>
        <form onSubmit={onSubmit} className="flex-1 p-6 space-y-4">
          {error && <p className="text-red-600 text-xs bg-red-50 border border-red-200 rounded-xl px-3 py-2">{error}</p>}
          {children}
          <div className="sticky bottom-0 bg-white border-t border-slate-200 pt-4 mt-4 -mx-6 px-6 pb-6">
            <button type="submit" disabled={guardando}
              className="w-full bg-cyan-600 hover:bg-cyan-700 disabled:bg-slate-300 text-white font-bold rounded-xl py-3 text-sm transition-colors">
              {guardando ? 'Guardando...' : '💾  Guardar cambios'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// ── Tab Cómputo ───────────────────────────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════
const COMPUTO_VACIO = {
  activo:'', localidad:'', fecha:'', ubicacion:'', responsableActivo:'',
  empresa:'', ordenC:'', estado:'', garantia:'', tipo:'', marca:'', modelo:'',
  serie:'', host:'', mac:'', ip:'', almacenamiento:'', ram:'', arq:'',
  familia:'', generacionSKU:'', frec:'', otros:'',
};

function TabComputo({ perfil }) {
  const [items,      setItems]     = useState([]);
  const [cargando,   setCargando]  = useState(true);
  const [busqueda,   setBusqueda]  = useState('');
  const [filtroTipo, setFiltroTipo]= useState('');
  const [modal,      setModal]     = useState(false);
  const [seleccion,  setSeleccion] = useState(null);
  const [form,       setForm]      = useState(COMPUTO_VACIO);
  const [guardando,  setGuardando] = useState(false);
  const [err,        setErr]       = useState('');
  const set = c => v => setForm(f => ({ ...f, [c]: v }));

  const cargar = useCallback(async () => {
    setCargando(true);
    const { data } = await supabase.from('inventario').select('*').order('created_at', { ascending: false });
    setItems(data || []); setCargando(false);
  }, []);
  useEffect(() => { cargar(); }, [cargar]);

  function abrirNuevo() { setSeleccion(null); setForm({ ...COMPUTO_VACIO, tecnico: perfil?.nombre || '' }); setErr(''); setModal(true); }
  function abrirEditar(r) {
    setSeleccion(r);
    setForm({ activo: r.activo||'', localidad: r.localidad||'', fecha: r.fecha||'', ubicacion: r.ubicacion||'',
      responsableActivo: r.responsable_activo||'', empresa: r.empresa||'', ordenC: r.orden_c||'',
      estado: r.estado||'', garantia: r.garantia||'', tipo: r.tipo||'', marca: r.marca||'',
      modelo: r.modelo||'', serie: r.serie||'', host: r.host||'', mac: r.mac||'', ip: r.ip||'',
      almacenamiento: r.almacenamiento||'', ram: r.ram||'', arq: r.arq||'', familia: r.familia||'',
      generacionSKU: r.generacion_sku||'', frec: r.frec||'', otros: r.otros||'' });
    setErr(''); setModal(true);
  }
  async function eliminar(id) {
    if (!confirm('¿Eliminar este equipo?')) return;
    await supabase.from('inventario').delete().eq('id', id); cargar();
  }

  async function guardar(e) {
    e.preventDefault(); setErr(''); setGuardando(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) throw new Error('No autenticado');
      const eq = sanitizarObjeto(form);
      const fila = {
        tecnico_id: session.user.id, activo: eq.activo, localidad: eq.localidad,
        fecha: eq.fecha, tecnico_nombre: perfil?.nombre || '', ubicacion: eq.ubicacion,
        responsable_activo: eq.responsableActivo, empresa: eq.empresa, orden_c: eq.ordenC,
        estado: eq.estado, garantia: eq.garantia, tipo: eq.tipo, marca: eq.marca,
        modelo: eq.modelo, serie: eq.serie, host: eq.host, mac: eq.mac, ip: eq.ip,
        almacenamiento: eq.almacenamiento, ram: eq.ram, arq: eq.arq, familia: eq.familia,
        generacion_sku: eq.generacionSKU, frec: eq.frec, otros: eq.otros,
      };
      if (seleccion) {
        const { error } = await supabase.from('inventario').update(fila).eq('id', seleccion.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('inventario').insert(fila);
        if (error) throw error;
      }
      setModal(false); cargar();
    } catch (e) { setErr(e.message); }
    finally { setGuardando(false); }
  }

  const tipos = ['', ...Array.from(new Set(items.map(e => e.tipo).filter(Boolean)))];
  const filtrados = items.filter(e => {
    const q = busqueda.toLowerCase();
    const okQ = !q || [e.activo, e.marca, e.modelo, e.serie, e.host, e.ip, e.responsable_activo, e.empresa, e.localidad].some(v => (v||'').toLowerCase().includes(q));
    return okQ && (!filtroTipo || e.tipo === filtroTipo);
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-xs text-slate-500 font-medium">{filtrados.length} equipo{filtrados.length !== 1 ? 's' : ''} registrados</p>
        <button onClick={abrirNuevo} className="flex items-center gap-2 bg-cyan-600 hover:bg-cyan-700 text-white text-sm font-bold rounded-xl px-4 py-2.5 shadow-sm transition-colors">
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15"/></svg>
          Nuevo equipo
        </button>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
        <div className="relative flex-1">
          <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z"/></svg>
          <input type="text" placeholder="Buscar activo, marca, modelo, serie, host, IP..." value={busqueda}
            onChange={e => setBusqueda(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 border border-slate-300 rounded-xl text-sm bg-white focus:border-cyan-500 focus:outline-none" />
        </div>
        <select value={filtroTipo} onChange={e => setFiltroTipo(e.target.value)}
          className="border border-slate-300 rounded-xl px-3 py-2 text-sm bg-white focus:border-cyan-500 focus:outline-none min-w-[140px] text-slate-700">
          <option value="">Todos los tipos</option>
          {tipos.filter(Boolean).map(t => <option key={t}>{t}</option>)}
        </select>
        {(busqueda || filtroTipo) && (
          <button onClick={() => { setBusqueda(''); setFiltroTipo(''); }}
            className="text-xs text-slate-400 hover:text-slate-700 border border-slate-200 rounded-xl px-3 py-2">✕ Limpiar</button>
        )}
      </div>

      {cargando ? <Spinner /> : filtrados.length === 0 ? (
        <SinDatos emoji="💻" texto="Sin equipos de cómputo" sub={busqueda || filtroTipo ? 'Prueba con otros filtros' : 'Agrega el primer equipo'} />
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <TablaHeader cols={[
                { label: 'Activo' },
                { label: 'Tipo',       hidden: 'hidden sm:table-cell' },
                { label: 'Marca',      hidden: 'hidden sm:table-cell' },
                { label: 'Modelo',     hidden: 'hidden md:table-cell' },
                { label: 'Serie',      hidden: 'hidden lg:table-cell' },
                { label: 'Host',       hidden: 'hidden lg:table-cell' },
                { label: 'IP',         hidden: 'hidden xl:table-cell' },
                { label: 'Empresa',    hidden: 'hidden xl:table-cell' },
                { label: 'Estado',     hidden: 'hidden md:table-cell' },
              ]} />
              <tbody className="divide-y divide-slate-100">
                {filtrados.map(r => (
                  <tr key={r.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-4 py-3"><BadgeActivo valor={r.activo} /></td>
                    <td className="px-4 py-3 hidden sm:table-cell">
                      {r.tipo ? <span className="text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200 rounded-full px-2 py-0.5">{r.tipo}</span> : '—'}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-800 hidden sm:table-cell">{r.marca||'—'}</td>
                    <td className="px-4 py-3 text-slate-600 text-xs hidden md:table-cell">{r.modelo||'—'}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600 hidden lg:table-cell">{r.serie||'—'}</td>
                    <td className="px-4 py-3 text-slate-600 text-xs hidden lg:table-cell">{r.host||'—'}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600 hidden xl:table-cell">{r.ip||'—'}</td>
                    <td className="px-4 py-3 text-slate-600 text-xs hidden xl:table-cell max-w-[140px] truncate">{r.empresa||'—'}</td>
                    <td className="px-4 py-3 hidden md:table-cell">
                      {r.estado ? <span className="text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full px-2 py-0.5">{r.estado}</span> : '—'}
                    </td>
                    <td className="px-4 py-3"><Acciones onEditar={() => abrirEditar(r)} onEliminar={() => eliminar(r.id)} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {modal && (
        <PanelModal titulo={seleccion ? 'Editar equipo — Cómputo' : 'Nuevo equipo — Cómputo'} onClose={() => setModal(false)} onSubmit={guardar} guardando={guardando} error={err}>
          <SecLabel titulo="Identificación" />
          <Campo label="Código de Activo *" value={form.activo} onChange={set('activo')} placeholder="ej: ACT-001" upper />
          <div className="grid grid-cols-2 gap-3">
            <Campo label="Orden C" value={form.ordenC} onChange={set('ordenC')} />
            <Campo label="Fecha" value={form.fecha} onChange={set('fecha')} placeholder="DD/MM/AAAA" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Campo label="Estado" value={form.estado} onChange={set('estado')} placeholder="Activo..." />
            <Campo label="Garantía" value={form.garantia} onChange={set('garantia')} />
          </div>
          <SecLabel titulo="Ubicación" />
          <div className="grid grid-cols-2 gap-3">
            <Campo label="Empresa" value={form.empresa} onChange={set('empresa')} upper />
            <Campo label="Localidad" value={form.localidad} onChange={set('localidad')} upper />
          </div>
          <Campo label="Ubicación" value={form.ubicacion} onChange={set('ubicacion')} upper />
          <Campo label="Responsable del activo" value={form.responsableActivo} onChange={set('responsableActivo')} upper />
          <SecLabel titulo="Equipo" />
          <div className="grid grid-cols-2 gap-3">
            <Campo label="Tipo" value={form.tipo} onChange={set('tipo')} placeholder="Laptop, Desktop..." upper />
            <Campo label="Marca" value={form.marca} onChange={set('marca')} upper />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Campo label="Modelo" value={form.modelo} onChange={set('modelo')} upper />
            <Campo label="Serie" value={form.serie} onChange={set('serie')} upper />
          </div>
          <SecLabel titulo="Red" />
          <Campo label="Host" value={form.host} onChange={set('host')} />
          <div className="grid grid-cols-2 gap-3">
            <Campo label="MAC" value={form.mac} onChange={set('mac')} placeholder="00:00:00:00:00:00" mono />
            <Campo label="IP" value={form.ip} onChange={set('ip')} placeholder="192.168.1.xxx" mono />
          </div>
          <SecLabel titulo="Hardware" />
          <div className="grid grid-cols-2 gap-3">
            <Campo label="Almacenamiento" value={form.almacenamiento} onChange={set('almacenamiento')} />
            <Campo label="RAM" value={form.ram} onChange={set('ram')} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Campo label="Arquitectura" value={form.arq} onChange={set('arq')} />
            <Campo label="Familia" value={form.familia} onChange={set('familia')} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Campo label="Generación/SKU" value={form.generacionSKU} onChange={set('generacionSKU')} />
            <Campo label="Frecuencia" value={form.frec} onChange={set('frec')} />
          </div>
          <Campo label="Otros" value={form.otros} onChange={set('otros')} />
        </PanelModal>
      )}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// ── Tab Aire Acondicionado ────────────────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════
const AC_VACIO  = { activo:'', responsable:'', ubicacion:'', anio_servicio:'', empresa:'', unidad_negocio:'', marca:'', capacidad:'', cultivo:'', area:'', refrigerante:'' };
const CULTIVOS  = ['Palma','Banano','Plátano'];
const CAPS      = ['12000','18000','24000','36000','60000'];
const GRS_MAP   = { '12000':480,'18000':560,'24000':910,'36000':1850,'60000':2200 };
const AREAS_AC  = ['AGRICOLA','EXTRACTORA','TALLER'];
const EMPRESAS_AC = ['AGROSERVICIOS EL TRIUNFO S.A','INVERSIONES TROPICALES DE GUATEMALA S.A','SERVICIOS VARIOS S.A','SANTA ROSA S.A'];

function TabAC({ perfil }) {
  const [items,      setItems]      = useState([]);
  const [cargando,   setCargando]   = useState(true);
  const [busqueda,   setBusqueda]   = useState('');
  const [filtroArea, setFiltroArea] = useState('');
  const [modal,      setModal]      = useState(false);
  const [seleccion,  setSeleccion]  = useState(null);
  const [form,       setForm]       = useState(AC_VACIO);
  const [guardando,  setGuardando]  = useState(false);
  const [err,        setErr]        = useState('');
  const set = c => v => setForm(f => ({ ...f, [c]: v }));

  const cargar = useCallback(async () => {
    setCargando(true);
    const { data } = await supabase.from('inventario_ac').select('*').order('created_at', { ascending: false });
    setItems(data || []); setCargando(false);
  }, []);
  useEffect(() => { cargar(); }, [cargar]);

  function abrirNuevo()    { setSeleccion(null); setForm(AC_VACIO); setErr(''); setModal(true); }
  function abrirEditar(r)  {
    setSeleccion(r);
    setForm({ activo: r.activo||'', responsable: r.responsable||'', ubicacion: r.ubicacion||'',
      anio_servicio: r.anio_servicio||'', empresa: r.empresa||'', unidad_negocio: r.unidad_negocio||'',
      marca: r.marca||'', capacidad: r.capacidad||'', cultivo: r.cultivo||'',
      area: r.area||'', refrigerante: r.refrigerante||'' });
    setErr(''); setModal(true);
  }
  async function eliminar(id) {
    if (!confirm('¿Eliminar este equipo?')) return;
    await supabase.from('inventario_ac').delete().eq('id', id); cargar();
  }

  async function guardar(e) {
    e.preventDefault();
    if (!form.activo.trim()) { setErr('El campo Activo es obligatorio.'); return; }
    setErr(''); setGuardando(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) throw new Error('No autenticado');
      const grs = GRS_MAP[form.capacidad] ?? 0;
      const fila = {
        tecnico_id: session.user.id, activo: form.activo.trim(),
        responsable: form.responsable, ubicacion: form.ubicacion,
        anio_servicio: form.anio_servicio || null, empresa: form.empresa || null,
        unidad_negocio: form.unidad_negocio || null, marca: form.marca,
        capacidad: form.capacidad, cultivo: form.cultivo, area: form.area,
        refrigerante: form.refrigerante, refrigerante_grs: grs,
      };
      if (seleccion) {
        const { error } = await supabase.from('inventario_ac').update(fila).eq('id', seleccion.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('inventario_ac').insert(fila);
        if (error) throw error;
      }
      setModal(false); cargar();
    } catch (e) { setErr(e.message); }
    finally { setGuardando(false); }
  }

  const filtrados = items.filter(r => {
    const q = busqueda.toLowerCase();
    const okQ = !q || [r.activo, r.marca, r.empresa, r.ubicacion, r.cultivo, r.area, r.unidad_negocio].some(v => (v||'').toLowerCase().includes(q));
    return okQ && (!filtroArea || r.area === filtroArea);
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-xs text-slate-500 font-medium">{filtrados.length} equipo{filtrados.length !== 1 ? 's' : ''} registrados</p>
        <button onClick={abrirNuevo} className="flex items-center gap-2 bg-cyan-600 hover:bg-cyan-700 text-white text-sm font-bold rounded-xl px-4 py-2.5 shadow-sm transition-colors">
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15"/></svg>
          Nuevo equipo
        </button>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
        <div className="relative flex-1">
          <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z"/></svg>
          <input type="text" placeholder="Buscar activo, marca, empresa, ubicación..." value={busqueda}
            onChange={e => setBusqueda(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 border border-slate-300 rounded-xl text-sm bg-white focus:border-cyan-500 focus:outline-none" />
        </div>
        <select value={filtroArea} onChange={e => setFiltroArea(e.target.value)}
          className="border border-slate-300 rounded-xl px-3 py-2 text-sm bg-white focus:border-cyan-500 focus:outline-none min-w-[140px] text-slate-700">
          <option value="">Todas las áreas</option>
          {AREAS_AC.map(a => <option key={a}>{a}</option>)}
        </select>
        {(busqueda || filtroArea) && (
          <button onClick={() => { setBusqueda(''); setFiltroArea(''); }}
            className="text-xs text-slate-400 hover:text-slate-700 border border-slate-200 rounded-xl px-3 py-2">✕ Limpiar</button>
        )}
      </div>

      {cargando ? <Spinner /> : filtrados.length === 0 ? (
        <SinDatos emoji="❄️" texto="Sin equipos de A/C" sub={busqueda || filtroArea ? 'Prueba con otros filtros' : 'Agrega el primer equipo'} />
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <TablaHeader cols={[
                { label: 'Activo' },
                { label: 'Marca',    hidden: 'hidden sm:table-cell' },
                { label: 'Capacidad',hidden: 'hidden md:table-cell' },
                { label: 'Empresa',  hidden: 'hidden lg:table-cell' },
                { label: 'Área',     hidden: 'hidden lg:table-cell' },
                { label: 'Cultivo',  hidden: 'hidden xl:table-cell' },
                { label: 'Ubicación',hidden: 'hidden xl:table-cell' },
              ]} />
              <tbody className="divide-y divide-slate-100">
                {filtrados.map(r => (
                  <tr key={r.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-4 py-3"><BadgeActivo valor={r.activo} /></td>
                    <td className="px-4 py-3 text-slate-700 hidden sm:table-cell">{r.marca||'—'}</td>
                    <td className="px-4 py-3 hidden md:table-cell">
                      {r.capacidad ? <span className="text-xs font-semibold bg-slate-100 text-slate-600 rounded-lg px-2 py-0.5">{r.capacidad} BTU</span> : '—'}
                    </td>
                    <td className="px-4 py-3 text-slate-600 text-xs hidden lg:table-cell max-w-[150px] truncate">{r.empresa||'—'}</td>
                    <td className="px-4 py-3 hidden lg:table-cell">
                      {r.area ? <span className="text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200 rounded-full px-2 py-0.5">{r.area}</span> : '—'}
                    </td>
                    <td className="px-4 py-3 text-slate-600 text-xs hidden xl:table-cell">{r.cultivo||'—'}</td>
                    <td className="px-4 py-3 text-slate-500 text-xs hidden xl:table-cell max-w-[120px] truncate">{r.ubicacion||'—'}</td>
                    <td className="px-4 py-3"><Acciones onEditar={() => abrirEditar(r)} onEliminar={() => eliminar(r.id)} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {modal && (
        <PanelModal titulo={seleccion ? 'Editar Aire Acondicionado' : 'Nuevo Aire Acondicionado'} onClose={() => setModal(false)} onSubmit={guardar} guardando={guardando} error={err}>
          <SecLabel titulo="Identificación" />
          <Campo label="Activo *" value={form.activo} onChange={set('activo')} placeholder="CÓDIGO DE ACTIVO" upper />
          <Campo label="Responsable" value={form.responsable} onChange={set('responsable')} upper />
          <Campo label="Ubicación" value={form.ubicacion} onChange={set('ubicacion')} upper />
          <Campo label="Año de servicio (DD/MM/YYYY)" value={form.anio_servicio} onChange={set('anio_servicio')} placeholder="01/01/2024" />
          <SecLabel titulo="Empresa" />
          <Chips label="Empresa" opciones={EMPRESAS_AC} valor={form.empresa} onChange={set('empresa')} />
          <div className="mt-3"><Campo label="Unidad de Negocio" value={form.unidad_negocio} onChange={set('unidad_negocio')} placeholder="EJ: 1.01A" upper /></div>
          <SecLabel titulo="Equipo" />
          <Campo label="Marca" value={form.marca} onChange={set('marca')} upper />
          <div className="mt-3"><Chips label="Cultivo" opciones={CULTIVOS} valor={form.cultivo} onChange={set('cultivo')} /></div>
          <div className="mt-3"><Chips label="Área" opciones={AREAS_AC} valor={form.area} onChange={set('area')} /></div>
          <SecLabel titulo="Refrigeración" />
          <Campo label="Refrigerante" value={form.refrigerante} onChange={set('refrigerante')} placeholder="EJ: R-410A" upper />
          <div className="mt-3"><Chips label="Capacidad (BTU)" opciones={CAPS} valor={form.capacidad} onChange={set('capacidad')} /></div>
          {GRS_MAP[form.capacidad] && (
            <div className="bg-cyan-50 border border-cyan-200 rounded-xl px-3 py-2 text-xs text-cyan-700 font-semibold">
              Refrigerante automático: <strong>{GRS_MAP[form.capacidad]} grs</strong>
            </div>
          )}
        </PanelModal>
      )}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// ── Tab Antenas ───────────────────────────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════
const ANTENA_VACIO = { nombre:'', ubicacion:'', modelo:'', ip:'', tipo:'', contrasena:'' };
const TIPOS_ANTENA = ['AP','ST','REPETIDORA'];
const TIPO_COLORS  = { AP:'bg-blue-50 text-blue-700 border-blue-200', ST:'bg-green-50 text-green-700 border-green-200', REPETIDORA:'bg-orange-50 text-orange-700 border-orange-200' };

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
  const [seleccion, setSeleccion] = useState(null);
  const [form,      setForm]      = useState(ANTENA_VACIO);
  const [guardando, setGuardando] = useState(false);
  const [err,       setErr]       = useState('');
  const set = c => v => setForm(f => ({ ...f, [c]: v }));

  const cargar = useCallback(async () => {
    setCargando(true);
    const { data } = await supabase.from('inventario_antenas').select('*').order('created_at', { ascending: false });
    setItems(data || []); setCargando(false);
  }, []);
  useEffect(() => { cargar(); }, [cargar]);

  function abrirNuevo()   { setSeleccion(null); setForm(ANTENA_VACIO); setErr(''); setModal(true); }
  function abrirEditar(r) { setSeleccion(r); setForm({ nombre: r.nombre||'', ubicacion: r.ubicacion||'', modelo: r.modelo||'', ip: r.ip||'', tipo: r.tipo||'', contrasena: r.contrasena||'' }); setErr(''); setModal(true); }
  async function eliminar(id) {
    if (!confirm('¿Eliminar esta antena?')) return;
    await supabase.from('inventario_antenas').delete().eq('id', id); cargar();
  }

  async function guardar(e) {
    e.preventDefault();
    if (!form.nombre.trim()) { setErr('El nombre es obligatorio.'); return; }
    setErr(''); setGuardando(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) throw new Error('No autenticado');
      const fila = { tecnico_id: session.user.id, nombre: form.nombre, ubicacion: form.ubicacion, modelo: form.modelo, ip: form.ip, tipo: form.tipo, contrasena: form.contrasena };
      if (seleccion) {
        const { error } = await supabase.from('inventario_antenas').update(fila).eq('id', seleccion.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('inventario_antenas').insert(fila);
        if (error) throw error;
      }
      setModal(false); cargar();
    } catch (e) { setErr(e.message); }
    finally { setGuardando(false); }
  }

  const filtrados = items.filter(i => {
    const q = busqueda.toLowerCase();
    return !q || [i.nombre, i.ubicacion, i.modelo, i.ip, i.tipo].some(v => (v||'').toLowerCase().includes(q));
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-xs text-slate-500 font-medium">{filtrados.length} antena{filtrados.length !== 1 ? 's' : ''} registradas</p>
        <button onClick={abrirNuevo} className="flex items-center gap-2 bg-cyan-600 hover:bg-cyan-700 text-white text-sm font-bold rounded-xl px-4 py-2.5 shadow-sm transition-colors">
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15"/></svg>
          Nueva antena
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
        <div className="relative">
          <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z"/></svg>
          <input type="text" placeholder="Buscar nombre, modelo, IP, tipo..." value={busqueda}
            onChange={e => setBusqueda(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 border border-slate-300 rounded-xl text-sm bg-white focus:border-cyan-500 focus:outline-none" />
        </div>
      </div>

      {cargando ? <Spinner /> : filtrados.length === 0 ? (
        <SinDatos emoji="📡" texto="Sin antenas registradas" sub={busqueda ? 'Prueba con otros términos' : 'Agrega la primera antena'} />
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <TablaHeader cols={[
                { label: 'Nombre' },
                { label: 'Tipo',      hidden: 'hidden sm:table-cell' },
                { label: 'Modelo',    hidden: 'hidden md:table-cell' },
                { label: 'IP',        hidden: 'hidden md:table-cell' },
                { label: 'Ubicación', hidden: 'hidden lg:table-cell' },
                { label: 'Contraseña',hidden: 'hidden lg:table-cell' },
              ]} />
              <tbody className="divide-y divide-slate-100">
                {filtrados.map(r => (
                  <tr key={r.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-4 py-3 font-semibold text-slate-800">{r.nombre||'—'}</td>
                    <td className="px-4 py-3 hidden sm:table-cell">
                      {r.tipo ? <span className={`text-xs font-bold border rounded-full px-2 py-0.5 ${TIPO_COLORS[r.tipo] || 'bg-slate-100 text-slate-600 border-slate-200'}`}>{r.tipo}</span> : '—'}
                    </td>
                    <td className="px-4 py-3 text-slate-600 text-xs hidden md:table-cell">{r.modelo||'—'}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600 hidden md:table-cell">{r.ip||'—'}</td>
                    <td className="px-4 py-3 text-slate-500 text-xs hidden lg:table-cell">{r.ubicacion||'—'}</td>
                    <td className="px-4 py-3 hidden lg:table-cell"><CeldaPassword valor={r.contrasena} /></td>
                    <td className="px-4 py-3"><Acciones onEditar={() => abrirEditar(r)} onEliminar={() => eliminar(r.id)} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {modal && (
        <PanelModal titulo={seleccion ? 'Editar Antena' : 'Nueva Antena'} onClose={() => setModal(false)} onSubmit={guardar} guardando={guardando} error={err}>
          <Campo label="Nombre *" value={form.nombre} onChange={set('nombre')} upper />
          <Campo label="Ubicación" value={form.ubicacion} onChange={set('ubicacion')} upper />
          <Campo label="Modelo" value={form.modelo} onChange={set('modelo')} upper />
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">IP <span className="text-slate-400 font-normal">(solo números y puntos)</span></label>
            <input type="text" value={form.ip} onChange={e => set('ip')(e.target.value.replace(/[^0-9.]/g,''))} placeholder="192.168.1.1"
              className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm font-mono text-slate-800 bg-white focus:border-cyan-500 focus:outline-none" />
          </div>
          <Chips label="Tipo *" opciones={TIPOS_ANTENA} valor={form.tipo} onChange={set('tipo')} />
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Contraseña <span className="text-slate-400 font-normal">(almacenada de forma segura)</span></label>
            <div className="relative">
              <input type={form._verPw ? 'text' : 'password'} value={form.contrasena}
                onChange={e => set('contrasena')(e.target.value)} placeholder="Contraseña del equipo" autoComplete="off"
                className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 pr-10 text-sm font-mono text-slate-800 bg-white focus:border-cyan-500 focus:outline-none" />
              <button type="button" onClick={() => setForm(f => ({ ...f, _verPw: !f._verPw }))}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700">
                {form._verPw ? '🙈' : '👁️'}
              </button>
            </div>
          </div>
        </PanelModal>
      )}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// ── Tab UPS ───────────────────────────────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════
const UPS_VACIO   = { activo:'', nombre:'', serie:'', antiguedad:'', estado:'Activo' };
const ESTADOS_UPS = ['Activo','En mantenimiento','Fuera de servicio','Baja'];

function TabUPS() {
  const [items,     setItems]     = useState([]);
  const [cargando,  setCargando]  = useState(true);
  const [busqueda,  setBusqueda]  = useState('');
  const [modal,     setModal]     = useState(false);
  const [seleccion, setSeleccion] = useState(null);
  const [form,      setForm]      = useState(UPS_VACIO);
  const [guardando, setGuardando] = useState(false);
  const [err,       setErr]       = useState('');
  const set = c => v => setForm(f => ({ ...f, [c]: v }));

  const cargar = useCallback(async () => {
    setCargando(true);
    const { data } = await supabase.from('ups').select('*').order('created_at', { ascending: false });
    setItems(data || []); setCargando(false);
  }, []);
  useEffect(() => { cargar(); }, [cargar]);

  function abrirNuevo()   { setSeleccion(null); setForm(UPS_VACIO); setErr(''); setModal(true); }
  function abrirEditar(r) { setSeleccion(r); setForm({ activo: r.activo||'', nombre: r.nombre||'', serie: r.serie||'', antiguedad: r.antiguedad||'', estado: r.estado||'Activo' }); setErr(''); setModal(true); }
  async function eliminar(id) {
    if (!confirm('¿Eliminar este UPS?')) return;
    await supabase.from('ups').delete().eq('id', id); cargar();
  }

  async function guardar(e) {
    e.preventDefault();
    if (!form.nombre.trim()) { setErr('El nombre es obligatorio.'); return; }
    setErr(''); setGuardando(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) throw new Error('No autenticado');
      const fila = {
        tecnico_id: session.user.id, activo: form.activo.trim() || null,
        nombre: form.nombre.trim().toUpperCase(), serie: form.serie.trim().toUpperCase() || null,
        antiguedad: form.antiguedad.trim().toUpperCase() || null, estado: form.estado || 'Activo',
      };
      if (seleccion) {
        const { error } = await supabase.from('ups').update(fila).eq('id', seleccion.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('ups').insert(fila);
        if (error) throw error;
      }
      setModal(false); cargar();
    } catch (e) { setErr(e.message); }
    finally { setGuardando(false); }
  }

  const filtrados = items.filter(i => {
    const q = busqueda.toLowerCase();
    return !q || [i.activo, i.nombre, i.serie, i.antiguedad, i.estado].some(v => (v||'').toLowerCase().includes(q));
  });

  const estadoColor = { 'Activo':'bg-emerald-50 text-emerald-700 border-emerald-200', 'En mantenimiento':'bg-amber-50 text-amber-700 border-amber-200', 'Fuera de servicio':'bg-red-50 text-red-700 border-red-200', 'Baja':'bg-slate-100 text-slate-500 border-slate-200' };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-xs text-slate-500 font-medium">{filtrados.length} UPS registrado{filtrados.length !== 1 ? 's' : ''}</p>
        <button onClick={abrirNuevo} className="flex items-center gap-2 bg-cyan-600 hover:bg-cyan-700 text-white text-sm font-bold rounded-xl px-4 py-2.5 shadow-sm transition-colors">
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15"/></svg>
          Nuevo UPS
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
        <div className="relative">
          <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z"/></svg>
          <input type="text" placeholder="Buscar activo, nombre, serie..." value={busqueda}
            onChange={e => setBusqueda(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 border border-slate-300 rounded-xl text-sm bg-white focus:border-cyan-500 focus:outline-none" />
        </div>
      </div>

      {cargando ? <Spinner /> : filtrados.length === 0 ? (
        <SinDatos emoji="🔋" texto="Sin UPS registrados" sub={busqueda ? 'Prueba con otros términos' : 'Agrega el primer UPS'} />
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <TablaHeader cols={[
                { label: 'Activo' },
                { label: 'Nombre' },
                { label: 'Serie',      hidden: 'hidden md:table-cell' },
                { label: 'Antigüedad', hidden: 'hidden lg:table-cell' },
                { label: 'Estado',     hidden: 'hidden sm:table-cell' },
              ]} />
              <tbody className="divide-y divide-slate-100">
                {filtrados.map(r => (
                  <tr key={r.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-4 py-3"><BadgeActivo valor={r.activo} /></td>
                    <td className="px-4 py-3 font-semibold text-slate-800">🔋 {r.nombre||'—'}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600 hidden md:table-cell">{r.serie||'—'}</td>
                    <td className="px-4 py-3 text-slate-600 text-xs hidden lg:table-cell">{r.antiguedad||'—'}</td>
                    <td className="px-4 py-3 hidden sm:table-cell">
                      {r.estado ? <span className={`text-xs font-semibold border rounded-full px-2 py-0.5 ${estadoColor[r.estado] || 'bg-slate-100 text-slate-500 border-slate-200'}`}>{r.estado}</span> : '—'}
                    </td>
                    <td className="px-4 py-3"><Acciones onEditar={() => abrirEditar(r)} onEliminar={() => eliminar(r.id)} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {modal && (
        <PanelModal titulo={seleccion ? 'Editar UPS' : 'Nuevo UPS'} onClose={() => setModal(false)} onSubmit={guardar} guardando={guardando} error={err}>
          <Campo label="Código de Activo" value={form.activo} onChange={set('activo')} placeholder="ej: ACT-001" upper />
          <Campo label="Nombre *" value={form.nombre} onChange={set('nombre')} placeholder="ej: UPS SALA SERVIDORES" upper />
          <Campo label="Serie" value={form.serie} onChange={set('serie')} placeholder="Número de serie" mono upper />
          <Campo label="Antigüedad / Año" value={form.antiguedad} onChange={set('antiguedad')} placeholder="ej: 2021" upper />
          <Chips label="Estado" opciones={ESTADOS_UPS} valor={form.estado} onChange={set('estado')} />
        </PanelModal>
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
  const [seleccion, setSeleccion] = useState(null);
  const [form,      setForm]      = useState(IMP_VACIO);
  const [guardando, setGuardando] = useState(false);
  const [err,       setErr]       = useState('');
  const set = c => v => setForm(f => ({ ...f, [c]: v }));

  const cargar = useCallback(async () => {
    setCargando(true);
    const { data } = await supabase.from('impresoras').select('*').order('created_at', { ascending: false });
    setItems(data || []); setCargando(false);
  }, []);
  useEffect(() => { cargar(); }, [cargar]);

  function abrirNuevo()   { setSeleccion(null); setForm(IMP_VACIO); setErr(''); setModal(true); }
  function abrirEditar(r) { setSeleccion(r); setForm({ activo: r.activo||'', ubicacion: r.ubicacion||'', serie: r.serie||'', modelo: r.modelo||'', ip: r.ip||'', modelo_toner: r.modelo_toner||'', empresa: r.empresa||'', estado: r.estado||'Activo' }); setErr(''); setModal(true); }
  async function eliminar(id) {
    if (!confirm('¿Eliminar esta impresora?')) return;
    await supabase.from('impresoras').delete().eq('id', id); cargar();
  }

  async function guardar(e) {
    e.preventDefault();
    if (!form.empresa.trim() && !form.modelo.trim()) { setErr('Ingresa al menos el modelo o la empresa.'); return; }
    setErr(''); setGuardando(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) throw new Error('No autenticado');
      const fila = {
        tecnico_id: session.user.id, activo: form.activo.trim() || null,
        ubicacion: form.ubicacion.trim().toUpperCase() || null, serie: form.serie.trim().toUpperCase() || null,
        modelo: form.modelo.trim().toUpperCase() || null, ip: form.ip.trim() || null,
        modelo_toner: form.modelo_toner.trim().toUpperCase() || null,
        empresa: form.empresa.trim().toUpperCase() || null, estado: form.estado || 'Activo',
      };
      if (seleccion) {
        const { error } = await supabase.from('impresoras').update(fila).eq('id', seleccion.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('impresoras').insert(fila);
        if (error) throw error;
      }
      setModal(false); cargar();
    } catch (e) { setErr(e.message); }
    finally { setGuardando(false); }
  }

  const filtrados = items.filter(i => {
    const q = busqueda.toLowerCase();
    return !q || [i.activo, i.ubicacion, i.serie, i.modelo, i.ip, i.modelo_toner, i.empresa].some(v => (v||'').toLowerCase().includes(q));
  });

  const estadoColor = { 'Activo':'bg-emerald-50 text-emerald-700 border-emerald-200', 'En mantenimiento':'bg-amber-50 text-amber-700 border-amber-200', 'Fuera de servicio':'bg-red-50 text-red-700 border-red-200', 'Baja':'bg-slate-100 text-slate-500 border-slate-200' };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-xs text-slate-500 font-medium">{filtrados.length} impresora{filtrados.length !== 1 ? 's' : ''} registradas</p>
        <button onClick={abrirNuevo} className="flex items-center gap-2 bg-cyan-600 hover:bg-cyan-700 text-white text-sm font-bold rounded-xl px-4 py-2.5 shadow-sm transition-colors">
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15"/></svg>
          Nueva impresora
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
        <div className="relative">
          <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z"/></svg>
          <input type="text" placeholder="Buscar activo, modelo, empresa, IP..." value={busqueda}
            onChange={e => setBusqueda(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 border border-slate-300 rounded-xl text-sm bg-white focus:border-cyan-500 focus:outline-none" />
        </div>
      </div>

      {cargando ? <Spinner /> : filtrados.length === 0 ? (
        <SinDatos emoji="🖨️" texto="Sin impresoras registradas" sub={busqueda ? 'Prueba con otros términos' : 'Agrega la primera impresora'} />
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <TablaHeader cols={[
                { label: 'Activo' },
                { label: 'Empresa',      hidden: 'hidden sm:table-cell' },
                { label: 'Modelo',       hidden: 'hidden sm:table-cell' },
                { label: 'Serie',        hidden: 'hidden md:table-cell' },
                { label: 'IP',           hidden: 'hidden md:table-cell' },
                { label: 'Modelo Tóner', hidden: 'hidden lg:table-cell' },
                { label: 'Ubicación',    hidden: 'hidden lg:table-cell' },
                { label: 'Estado',       hidden: 'hidden xl:table-cell' },
              ]} />
              <tbody className="divide-y divide-slate-100">
                {filtrados.map(r => (
                  <tr key={r.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-4 py-3"><BadgeActivo valor={r.activo} /></td>
                    <td className="px-4 py-3 text-slate-600 text-xs hidden sm:table-cell max-w-[140px] truncate">{r.empresa||'—'}</td>
                    <td className="px-4 py-3 font-medium text-slate-800 hidden sm:table-cell">{r.modelo||'—'}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600 hidden md:table-cell">{r.serie||'—'}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600 hidden md:table-cell">{r.ip||'—'}</td>
                    <td className="px-4 py-3 hidden lg:table-cell">
                      {r.modelo_toner ? <span className="text-xs font-semibold bg-purple-50 text-purple-700 border border-purple-200 rounded-lg px-2 py-0.5">{r.modelo_toner}</span> : '—'}
                    </td>
                    <td className="px-4 py-3 text-slate-500 text-xs hidden lg:table-cell">{r.ubicacion||'—'}</td>
                    <td className="px-4 py-3 hidden xl:table-cell">
                      {r.estado ? <span className={`text-xs font-semibold border rounded-full px-2 py-0.5 ${estadoColor[r.estado] || 'bg-slate-100 text-slate-500 border-slate-200'}`}>{r.estado}</span> : '—'}
                    </td>
                    <td className="px-4 py-3"><Acciones onEditar={() => abrirEditar(r)} onEliminar={() => eliminar(r.id)} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {modal && (
        <PanelModal titulo={seleccion ? 'Editar Impresora' : 'Nueva Impresora'} onClose={() => setModal(false)} onSubmit={guardar} guardando={guardando} error={err}>
          <Campo label="Código de Activo" value={form.activo} onChange={set('activo')} placeholder="ej: ACT-001" upper />
          <Campo label="Empresa" value={form.empresa} onChange={set('empresa')} placeholder="Nombre de la empresa" upper />
          <Campo label="Ubicación" value={form.ubicacion} onChange={set('ubicacion')} placeholder="Oficina, sala..." upper />
          <Campo label="Modelo" value={form.modelo} onChange={set('modelo')} placeholder="ej: HP LaserJet Pro" upper />
          <Campo label="Serie" value={form.serie} onChange={set('serie')} placeholder="Número de serie" mono upper />
          <Campo label="IP" value={form.ip} onChange={set('ip')} placeholder="192.168.1.xxx" mono />
          <Campo label="Modelo de Tóner" value={form.modelo_toner} onChange={set('modelo_toner')} placeholder="ej: CF230A" upper />
          <Chips label="Estado" opciones={ESTADOS_IMP} valor={form.estado} onChange={set('estado')} />
        </PanelModal>
      )}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// ── Selector de categoría ─────────────────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════
function SelectorCategoria({ onSeleccionar }) {
  return (
    <div className="p-6 max-w-4xl mx-auto">
      <p className="text-sm text-slate-500 mb-6">Selecciona una categoría para ver o registrar equipos</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {CATEGORIAS.map(cat => (
          <button key={cat.key} onClick={() => onSeleccionar(cat.key)}
            className="group text-left bg-white border-2 rounded-2xl p-5 hover:shadow-lg transition-all duration-200 hover:-translate-y-0.5"
            style={{ borderColor: cat.borde }}>
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-xl flex items-center justify-center text-2xl shrink-0" style={{ backgroundColor: cat.bg }}>
                {cat.emoji}
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-bold text-base" style={{ color: cat.color }}>{cat.label}</p>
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
  const [perfil,    setPerfil]    = useState(null);
  const [categoria, setCategoria] = useState(null);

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
            <h1 className="text-xl font-bold text-white">
              {catActual ? `${catActual.emoji} ${catActual.label}` : 'Inventario'}
            </h1>
            <p className="text-green-300 text-sm mt-0.5">
              {catActual ? catActual.desc : 'Registro de equipos de activos fijos'}
            </p>
          </div>
        </div>
      </div>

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
