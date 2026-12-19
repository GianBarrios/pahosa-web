'use client';
import { useEffect, useState, useCallback, useRef } from 'react';
import { supabase } from '../../../lib/supabase';
import { sanitizarObjeto } from '../../../lib/sanitizar';
import Ico from '../../components/Ico';

// ── Validación de duplicados ──────────────────────────────────────────────────
async function verificarDuplicado(tabla, campo, valor, excluirId) {
  if (!valor?.trim()) return;
  let q = supabase.from(tabla).select('id').ilike(campo, valor.trim());
  if (excluirId) q = q.neq('id', excluirId);
  const { data } = await q.maybeSingle();
  if (data) {
    const label = campo === 'activo' ? 'activo' : 'serie';
    throw new Error(`Ya existe un equipo con ese número de ${label}: "${valor.trim()}"`);
  }
}

// ── Categorías ────────────────────────────────────────────────────────────────
const CATEGORIAS = [
  { key: 'computo',    emoji: '💻', label: 'Cómputo',            desc: 'Laptops, desktops y servidores' },
  { key: 'ac',         emoji: '❄️', label: 'Aire Acondicionado',  desc: 'Unidades de climatización' },
  { key: 'ups',        emoji: '🔋', label: 'UPS',                 desc: 'Sistemas de alimentación ininterrumpida' },
  { key: 'impresoras', emoji: '🖨️', label: 'Impresoras',          desc: 'Impresoras y equipos de impresión' },
];

// ── Filtro por columna ────────────────────────────────────────────────────────
function ColumnFilterTh({ label, campo, datos, getValor, filtros, onChange, hidden }) {
  const [abierto, setAbierto] = useState(false);
  const [pos,     setPos]     = useState({ top: 0, left: 0 });
  const btnRef = useRef(null);

  const seleccionados = filtros[campo] || [];
  const activo        = seleccionados.length > 0;
  const valoresUnicos = [...new Set(datos.map(r => getValor ? getValor(r) : (r[campo] || '')).filter(Boolean))].sort();

  function abrir() {
    if (btnRef.current) {
      const rect = btnRef.current.getBoundingClientRect();
      setPos({ top: rect.bottom + 4, left: rect.left });
    }
    setAbierto(v => !v);
  }

  function toggle(val) {
    const actual = filtros[campo] || [];
    onChange(campo, actual.includes(val) ? actual.filter(v => v !== val) : [...actual, val]);
  }

  useEffect(() => {
    if (!abierto) return;
    function handle(e) {
      if (!e.target.closest('[data-col-filter]')) setAbierto(false);
    }
    document.addEventListener('mousedown', handle);
    return () => document.removeEventListener('mousedown', handle);
  }, [abierto]);

  return (
    <th className={`text-left px-4 py-3 whitespace-nowrap ${hidden || ''}`}>
      <button ref={btnRef} onClick={abrir} data-col-filter
        className={`flex items-center gap-1 group transition-colors ${activo ? 'text-indigo-600' : 'text-slate-500 hover:text-slate-800'}`}>
        <span className="text-[11px] font-bold uppercase tracking-wide">{label}</span>
        {activo ? (
          <span className="bg-indigo-600 text-white text-[9px] font-bold rounded-full w-4 h-4 flex items-center justify-center shrink-0">
            {seleccionados.length}
          </span>
        ) : (
          <svg className="w-3 h-3 opacity-40 group-hover:opacity-100 transition-opacity shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5"/>
          </svg>
        )}
      </button>

      {abierto && (
        <div data-col-filter
          style={{ position: 'fixed', top: pos.top, left: pos.left, zIndex: 9999 }}
          className="bg-white border border-slate-200 rounded-xl shadow-2xl w-56 max-h-64 overflow-y-auto">
          <div className="sticky top-0 bg-white border-b border-slate-100 px-3 py-2 flex items-center justify-between">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wide">{label}</span>
            {seleccionados.length > 0 && (
              <button onClick={() => onChange(campo, [])} className="text-[10px] text-red-500 hover:text-red-700 font-semibold">
                Limpiar
              </button>
            )}
          </div>
          {valoresUnicos.length === 0 ? (
            <p className="px-3 py-3 text-xs text-slate-400 italic">Sin valores</p>
          ) : (
            valoresUnicos.map(val => (
              <label key={val} data-col-filter className="flex items-center gap-2.5 px-3 py-2 hover:bg-slate-50 cursor-pointer">
                <input type="checkbox" checked={seleccionados.includes(val)} onChange={() => toggle(val)}
                  className="w-3.5 h-3.5 rounded border-slate-300 accent-indigo-600" />
                <span className="text-xs text-slate-700 truncate max-w-[160px]">{val}</span>
              </label>
            ))
          )}
        </div>
      )}
    </th>
  );
}

// th simple (sin filtro)
function Th({ label, hidden }) {
  return (
    <th className={`text-left px-4 py-3 text-[11px] font-bold text-slate-500 uppercase tracking-wide whitespace-nowrap ${hidden || ''}`}>
      {label}
    </th>
  );
}

// Encabezado de tabla con soporte de filtros por columna
// cols: [{ label, campo?, getValor?, hidden?, noFiltro? }]
function TablaHeader({ cols, datos, filtros, onFiltroChange }) {
  return (
    <thead>
      <tr className="border-b border-slate-100 bg-slate-50">
        {cols.map(c => (
          c.campo && !c.noFiltro ? (
            <ColumnFilterTh key={c.label} label={c.label} campo={c.campo}
              datos={datos} getValor={c.getValor} filtros={filtros}
              onChange={onFiltroChange} hidden={c.hidden} />
          ) : (
            <Th key={c.label} label={c.label} hidden={c.hidden} />
          )
        ))}
        <th className="px-4 py-3 text-[11px] font-bold text-slate-500 uppercase tracking-wide">Acciones</th>
      </tr>
    </thead>
  );
}

// Helper: aplicar filtros de columna
function applyColFilters(items, filtros, colMap) {
  return items.filter(item =>
    Object.entries(filtros).every(([campo, vals]) => {
      if (!vals.length) return true;
      const getter = colMap?.[campo];
      const val = getter ? getter(item) : (item[campo] || '');
      return vals.includes(String(val));
    })
  );
}

// ── Componentes UI comunes ────────────────────────────────────────────────────
function Spinner() {
  return (
    <div className="flex justify-center py-20">
      <svg className="w-8 h-8 animate-spin text-indigo-600" viewBox="0 0 24 24" fill="none">
        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
      </svg>
    </div>
  );
}

function SinDatos({ emoji = '📭', texto, sub }) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm py-20 text-center">
      <p className="text-4xl mb-3"><Ico e={emoji} /></p>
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
        className={`w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm text-slate-800 placeholder-slate-400 bg-white focus:border-indigo-500 focus:outline-none ${mono ? 'font-mono' : ''} ${upper ? 'uppercase' : ''}`} />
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
              valor === o ? 'bg-indigo-600 text-white border-indigo-700' : 'bg-slate-50 text-slate-600 border-slate-300 hover:border-indigo-400'
            }`}>
            {o}
          </button>
        ))}
      </div>
    </div>
  );
}

function SelectorCatalogo({ label, value, onChange, opciones }) {
  const val = (value || '').toUpperCase();
  const coincide = opciones.includes(val);
  return (
    <div>
      <label className="block text-xs font-semibold text-slate-600 mb-1">{label}</label>
      <select value={coincide ? val : ''} onChange={e => onChange(e.target.value)}
        className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm text-slate-800 bg-white focus:border-indigo-500 focus:outline-none">
        {coincide
          ? <option value="">Sin ubicación</option>
          : <option value="" disabled>{value || 'Sin ubicación'}</option>}
        {opciones.map(o => <option key={o} value={o}>{o}</option>)}
      </select>
    </div>
  );
}

function SecLabel({ titulo }) {
  return <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-4 mb-2">{titulo}</p>;
}

function BadgeActivo({ valor }) {
  return <span className="font-mono font-bold text-indigo-700 text-[13px]">{valor || '—'}</span>;
}

function Acciones({ onEditar, onEliminar }) {
  return (
    <div className="flex items-center gap-2">
      <button onClick={onEditar} className="text-indigo-600 hover:text-indigo-800 text-xs font-semibold hover:underline">Editar</button>
      <span className="text-slate-200">|</span>
      <button onClick={onEliminar} className="text-red-400 hover:text-red-600 text-xs font-semibold hover:underline">Eliminar</button>
    </div>
  );
}

function FiltrosActivosBanner({ filtros, onChange }) {
  const activos = Object.entries(filtros).filter(([, vals]) => vals.length > 0);
  if (!activos.length) return null;
  return (
    <div className="flex flex-wrap gap-2 items-center">
      <span className="text-[11px] text-slate-400 font-semibold">Filtros activos:</span>
      {activos.map(([campo, vals]) =>
        vals.map(v => (
          <span key={`${campo}-${v}`}
            className="inline-flex items-center gap-1 bg-indigo-50 border border-indigo-200 text-indigo-700 text-[11px] font-semibold rounded-full px-2.5 py-1">
            {v}
            <button onClick={() => onChange(campo, vals.filter(x => x !== v))} className="hover:text-red-600 ml-0.5 font-bold">✕</button>
          </span>
        ))
      )}
      <button onClick={() => activos.forEach(([c]) => onChange(c, []))}
        className="text-[11px] text-red-400 hover:text-red-600 font-semibold border border-red-200 rounded-full px-2.5 py-1 hover:bg-red-50">
        Limpiar todo
      </button>
    </div>
  );
}

function PanelModal({ titulo, onClose, onSubmit, guardando, error, children }) {
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-end bg-black/40 backdrop-blur-sm">
      <div className="w-full max-w-lg bg-white h-full overflow-y-auto shadow-2xl flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-[#0B1020] sticky top-0 z-10">
          <div>
            <h2 className="text-base font-bold text-white">{titulo}</h2>
            <p className="text-xs text-indigo-300 mt-0.5">Inventario de equipos</p>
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
              className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 text-white font-bold rounded-xl py-3 text-sm transition-colors">
              {guardando ? 'Guardando...' : 'Guardar cambios'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── Barra de búsqueda común ───────────────────────────────────────────────────
function SearchBar({ busqueda, setBusqueda, placeholder, extra }) {
  return (
    <div className="flex flex-col sm:flex-row gap-3 bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
      <div className="relative flex-1">
        <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z"/>
        </svg>
        <input type="text" placeholder={placeholder} value={busqueda} onChange={e => setBusqueda(e.target.value)}
          className="w-full pl-10 pr-4 py-2.5 border border-slate-300 rounded-xl text-sm bg-white focus:border-indigo-500 focus:outline-none" />
      </div>
      {extra}
      {busqueda && (
        <button onClick={() => setBusqueda('')}
          className="text-xs text-slate-400 hover:text-slate-700 border border-slate-200 rounded-xl px-3 py-2">✕ Limpiar</button>
      )}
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

const COLS_COMPUTO = [
  { label: 'Activo',  noFiltro: true },
  { label: 'Tipo',    campo: 'tipo',    hidden: 'hidden sm:table-cell' },
  { label: 'Marca',   campo: 'marca',   hidden: 'hidden sm:table-cell' },
  { label: 'Modelo',  campo: 'modelo',  hidden: 'hidden md:table-cell' },
  { label: 'Serie',   noFiltro: true,   hidden: 'hidden lg:table-cell' },
  { label: 'Host',    noFiltro: true,   hidden: 'hidden lg:table-cell' },
  { label: 'IP',      noFiltro: true,   hidden: 'hidden xl:table-cell' },
  { label: 'Empresa', campo: 'empresa', hidden: 'hidden xl:table-cell' },
  { label: 'Estado',  campo: 'estado',  hidden: 'hidden md:table-cell' },
];

function TabComputo({ perfil }) {
  const [items,       setItems]       = useState([]);
  const [cargando,    setCargando]    = useState(true);
  const [busqueda,    setBusqueda]    = useState('');
  const [filtros,     setFiltros]     = useState({});
  const [modal,       setModal]       = useState(false);
  const [seleccion,   setSeleccion]   = useState(null);
  const [form,        setForm]        = useState(COMPUTO_VACIO);
  const [guardando,   setGuardando]   = useState(false);
  const [err,         setErr]         = useState('');
  const [ubicaciones, setUbicaciones] = useState([]);
  const set = c => v => setForm(f => ({ ...f, [c]: v }));

  useEffect(() => {
    supabase.from('ubicaciones_finca').select('nombre').order('nombre')
      .then(({ data }) => setUbicaciones((data || []).map(u => u.nombre)));
  }, []);

  const cargar = useCallback(async () => {
    // Promover Nuevo → Activo si han pasado 30 días
    const hace30 = new Date();
    hace30.setDate(hace30.getDate() - 30);
    const fechaLimite = `${hace30.getFullYear()}-${String(hace30.getMonth()+1).padStart(2,'0')}-${String(hace30.getDate()).padStart(2,'0')}`;
    supabase.from('inventario').update({ estado: 'Activo' })
      .eq('estado', 'Nuevo').lte('fecha', fechaLimite).then(() => {});

    setCargando(true);
    const { data } = await supabase.from('inventario').select('*').order('created_at', { ascending: false });
    setItems(data || []); setCargando(false);
  }, []);
  useEffect(() => { cargar(); }, [cargar]);

  function cambiarFiltro(campo, vals) { setFiltros(f => ({ ...f, [campo]: vals })); }

  function abrirNuevo()   { setSeleccion(null); setForm({ ...COMPUTO_VACIO }); setErr(''); setModal(true); }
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
      await verificarDuplicado('inventario', 'activo', form.activo, seleccion?.id);
      await verificarDuplicado('inventario', 'serie',  form.serie,  seleccion?.id);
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
      if (seleccion) { const { error } = await supabase.from('inventario').update(fila).eq('id', seleccion.id); if (error) throw error; }
      else           { const { error } = await supabase.from('inventario').insert(fila); if (error) throw error; }
      setModal(false); cargar();
    } catch (e) { setErr(e.message); } finally { setGuardando(false); }
  }

  const filtradosBusqueda = items.filter(e => {
    const q = busqueda.toLowerCase();
    return !q || [e.activo, e.marca, e.modelo, e.serie, e.host, e.ip, e.responsable_activo, e.empresa, e.localidad].some(v => (v||'').toLowerCase().includes(q));
  });
  const filtrados = applyColFilters(filtradosBusqueda, filtros);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-xs text-slate-500 font-medium">{filtrados.length} equipo{filtrados.length !== 1 ? 's' : ''}</p>
        <button onClick={abrirNuevo} className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold rounded-xl px-4 py-2.5 shadow-sm transition-colors">
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15"/></svg>
          Nuevo equipo
        </button>
      </div>

      {/* Resumen rápido */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <TarjetaDesglose titulo="Por tipo" emoji="🖥️" campo="tipo" etiquetaVacio="Sin tipo" items={items} />
        <TarjetaDesglose titulo="Por ubicación" emoji="📍" campo="ubicacion" etiquetaVacio="Sin ubicación" items={items} />
      </div>

      <SearchBar busqueda={busqueda} setBusqueda={setBusqueda} placeholder="Buscar activo, marca, modelo, serie, host, IP..." />
      <FiltrosActivosBanner filtros={filtros} onChange={cambiarFiltro} />

      {cargando ? <Spinner /> : filtrados.length === 0 ? (
        <SinDatos emoji="💻" texto="Sin equipos" sub="Prueba ajustando los filtros de columna o la búsqueda" />
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <TablaHeader cols={COLS_COMPUTO} datos={items} filtros={filtros} onFiltroChange={cambiarFiltro} />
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
                      {r.estado ? <span className={`text-xs font-semibold border rounded-md px-2 py-0.5 ${ESTADO_COLOR[r.estado] || 'bg-slate-100 text-slate-500 border-slate-200'}`}>{r.estado}</span> : '—'}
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
          <Campo label="Localidad" value={form.localidad} onChange={set('localidad')} upper />
          <Campo label="Fecha" value={form.fecha} onChange={set('fecha')} placeholder="DD/MM/AAAA" />
          <SelectorCatalogo label="Ubicación" value={form.ubicacion} onChange={set('ubicacion')} opciones={ubicaciones} />
          <Campo label="Responsable del activo" value={form.responsableActivo} onChange={set('responsableActivo')} upper />
          <Campo label="Empresa" value={form.empresa} onChange={set('empresa')} upper />
          <Campo label="Orden C" value={form.ordenC} onChange={set('ordenC')} />
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Estado</label>
            <select value={form.estado} onChange={e => set('estado')(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white focus:border-indigo-500 focus:outline-none">
              {['Nuevo','Activo','Reparación','Proceso de baja','Baja'].map(op => (
                <option key={op} value={op}>{op}</option>
              ))}
            </select>
          </div>
          <Campo label="Garantía" value={form.garantia} onChange={set('garantia')} />
          <SecLabel titulo="Equipo" />
          <Campo label="Tipo" value={form.tipo} onChange={set('tipo')} placeholder="Laptop, Desktop..." upper />
          <Campo label="Marca" value={form.marca} onChange={set('marca')} upper />
          <Campo label="Modelo" value={form.modelo} onChange={set('modelo')} upper />
          <Campo label="Serie" value={form.serie} onChange={set('serie')} upper />
          <SecLabel titulo="Red" />
          <Campo label="Host" value={form.host} onChange={set('host')} />
          <Campo label="MAC" value={form.mac} onChange={set('mac')} placeholder="00:00:00:00:00:00" mono />
          <Campo label="IP" value={form.ip} onChange={set('ip')} placeholder="192.168.1.xxx" mono />
          <SecLabel titulo="Hardware" />
          <Campo label="Almacenamiento" value={form.almacenamiento} onChange={set('almacenamiento')} />
          <Campo label="RAM" value={form.ram} onChange={set('ram')} />
          <Campo label="Arquitectura" value={form.arq} onChange={set('arq')} />
          <Campo label="Familia" value={form.familia} onChange={set('familia')} />
          <Campo label="Generación/SKU" value={form.generacionSKU} onChange={set('generacionSKU')} />
          <Campo label="Frecuencia" value={form.frec} onChange={set('frec')} />
          <Campo label="Observaciones" value={form.otros} onChange={set('otros')} />
        </PanelModal>
      )}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// ── Tab Aire Acondicionado ────────────────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════
const AC_VACIO   = { activo:'', responsable:'', ubicacion:'', anio_servicio:'', empresa:'', unidad_negocio:'', marca:'', capacidad:'', cultivo:'', area:'', refrigerante:'', estado:'Activo', fecha_baja:'' };
const CULTIVOS   = ['Palma','Banano','Plátano'];
const CAPS       = ['12000','18000','24000','36000','60000'];
const GRS_MAP    = { '12000':480,'18000':560,'24000':910,'36000':1850,'60000':2200 };
const AREAS_AC   = ['AGRICOLA','EXTRACTORA','TALLER'];
const EMPRESAS_AC = ['AGROSERVICIOS EL TRIUNFO S.A','INVERSIONES TROPICALES DE GUATEMALA S.A','SERVICIOS VARIOS S.A','SANTA ROSA S.A'];

const COLS_AC = [
  { label: 'Activo',     noFiltro: true },
  { label: 'Estado',     campo: 'estado',    getValor: r => r.estado || 'Activo' },
  { label: 'Marca',      campo: 'marca',     hidden: 'hidden sm:table-cell' },
  { label: 'Capacidad',  campo: 'capacidad', hidden: 'hidden md:table-cell' },
  { label: 'Empresa',    campo: 'empresa',   hidden: 'hidden lg:table-cell' },
  { label: 'Área',       campo: 'area',      hidden: 'hidden lg:table-cell' },
  { label: 'Cultivo',    campo: 'cultivo',   hidden: 'hidden xl:table-cell' },
  { label: 'Ubicación',  noFiltro: true,     hidden: 'hidden xl:table-cell' },
];

// Paleta categórica validada (orden fijo, no ciclar) — usada en los desgloses de Área y Marca
const CAT_COLORS = ['#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#e87ba4', '#008300', '#4a3aa7', '#e34948'];
// Rampa secuencial (un solo tono, claro→oscuro) — capacidad es una escala ordenada (BTU), no categorías sueltas
const SEQ_CYAN = ['#cffafe', '#a5f3fc', '#67e8f9', '#22d3ee', '#06b6d4', '#0e7490'];

function contarPor(items, campo, etiquetaVacio) {
  const mapa = {};
  items.forEach(r => {
    const val = (r[campo] || '').trim() || etiquetaVacio;
    mapa[val] = (mapa[val] || 0) + 1;
  });
  return Object.entries(mapa).sort((a, b) => b[1] - a[1]);
}

/* ── Tarjeta: distribución por capacidad (dona) ──────────────────────────── */
function TarjetaCapacidad({ items }) {
  const total = items.length;
  const porCap = CAPS
    .map((cap, i) => ({ cap, n: items.filter(r => r.capacidad === cap).length, color: SEQ_CYAN[i] || SEQ_CYAN.at(-1) }))
    .filter(d => d.n > 0);
  const sinCap = total - porCap.reduce((s, d) => s + d.n, 0);
  if (sinCap > 0) porCap.push({ cap: 'Sin capacidad', n: sinCap, color: '#cbd5e1' });

  if (total === 0) return null;

  let acumulado = 0;
  const stops = porCap.map(d => {
    const desde = acumulado;
    acumulado += (d.n / total) * 100;
    return `${d.color} ${desde}% ${acumulado}%`;
  });

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4">
      <p className="text-xs font-bold text-slate-500 uppercase tracking-wide mb-3">Por capacidad (BTU)</p>
      <div className="flex items-center gap-4">
        <div className="relative w-24 h-24 shrink-0 rounded-full" style={{ background: `conic-gradient(${stops.join(', ')})` }}>
          <div className="absolute inset-[10px] rounded-full bg-white flex flex-col items-center justify-center">
            <span className="text-lg font-black text-slate-800 leading-none">{total}</span>
            <span className="text-[9px] text-slate-400 font-semibold">equipos</span>
          </div>
        </div>
        <div className="flex-1 min-w-0 space-y-1.5">
          {porCap.map(d => (
            <div key={d.cap} className="flex items-center gap-1.5 text-xs">
              <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: d.color }} />
              <span className="text-slate-600 font-medium truncate flex-1">{d.cap === 'Sin capacidad' ? d.cap : `${d.cap} BTU`}</span>
              <span className="font-bold text-slate-800 shrink-0">{d.n}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ── Tarjeta: desglose en barras (Área / Marca) ──────────────────────────── */
function TarjetaDesglose({ titulo, emoji, items, campo, etiquetaVacio }) {
  const total = items.length;
  const todos = contarPor(items, campo, etiquetaVacio);
  // Más de 8 categorías: se pliegan las de menor conteo en "Otros" para no ciclar la paleta
  const conteos = todos.length > 8
    ? [...todos.slice(0, 7), ['Otros', todos.slice(7).reduce((s, [, n]) => s + n, 0)]]
    : todos;
  const max = conteos.length ? conteos[0][1] : 0;

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4">
      <p className="text-xs font-bold text-slate-500 uppercase tracking-wide mb-3"><Ico e={emoji} /> {titulo}</p>
      {total === 0 ? (
        <p className="text-xs text-slate-400 italic">Sin datos</p>
      ) : (
        <div className="space-y-2.5">
          {conteos.map(([nombre, n], i) => (
            <div key={nombre}>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="text-slate-600 font-medium truncate pr-2">{nombre}</span>
                <span className="font-bold text-slate-800 shrink-0">{n}</span>
              </div>
              <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                <div className="h-full rounded-full" style={{
                  width: `${(n / max) * 100}%`,
                  background: nombre === 'Otros' ? '#94a3b8' : CAT_COLORS[i],
                }} />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function TabAC({ perfil }) {
  const [items,     setItems]     = useState([]);
  const [cargando,  setCargando]  = useState(true);
  const [busqueda,  setBusqueda]  = useState('');
  const [filtros,   setFiltros]   = useState({});
  const [modal,     setModal]     = useState(false);
  const [seleccion, setSeleccion] = useState(null);
  const [form,      setForm]      = useState(AC_VACIO);
  const [guardando, setGuardando] = useState(false);
  const [err,       setErr]       = useState('');
  const set = c => v => setForm(f => ({ ...f, [c]: v }));

  const cargar = useCallback(async () => {
    setCargando(true);
    const { data } = await supabase.from('inventario_ac').select('*').order('created_at', { ascending: false });
    setItems(data || []); setCargando(false);
  }, []);
  useEffect(() => { cargar(); }, [cargar]);

  function cambiarFiltro(campo, vals) { setFiltros(f => ({ ...f, [campo]: vals })); }
  function abrirNuevo()   { setSeleccion(null); setForm(AC_VACIO); setErr(''); setModal(true); }
  function abrirEditar(r) {
    setSeleccion(r);
    setForm({ activo: r.activo||'', responsable: r.responsable||'', ubicacion: r.ubicacion||'',
      anio_servicio: r.anio_servicio||'', empresa: r.empresa||'', unidad_negocio: r.unidad_negocio||'',
      marca: r.marca||'', capacidad: r.capacidad||'', cultivo: r.cultivo||'', area: r.area||'', refrigerante: r.refrigerante||'',
      estado: r.estado||'Activo', fecha_baja: r.fecha_baja||'' });
    setErr(''); setModal(true);
  }
  async function eliminar(id) {
    if (!confirm('¿Eliminar este equipo?')) return;
    await supabase.from('inventario_ac').delete().eq('id', id); cargar();
  }
  async function guardar(e) {
    e.preventDefault();
    if (!form.activo.trim()) { setErr('El campo Activo es obligatorio.'); return; }
    if (form.estado === 'De baja' && !form.fecha_baja) { setErr('Ingresa la fecha de baja.'); return; }
    setErr(''); setGuardando(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) throw new Error('No autenticado');
      await verificarDuplicado('inventario_ac', 'activo', form.activo, seleccion?.id);
      const grs = GRS_MAP[form.capacidad] ?? 0;
      const fila = {
        tecnico_id: session.user.id, activo: form.activo.trim(), responsable: form.responsable,
        ubicacion: form.ubicacion, anio_servicio: form.anio_servicio || null, empresa: form.empresa || null,
        unidad_negocio: form.unidad_negocio || null, marca: form.marca, capacidad: form.capacidad,
        cultivo: form.cultivo, area: form.area, refrigerante: form.refrigerante, refrigerante_grs: grs,
        estado: form.estado || 'Activo', fecha_baja: form.estado === 'De baja' ? form.fecha_baja : null,
      };
      if (seleccion) { const { error } = await supabase.from('inventario_ac').update(fila).eq('id', seleccion.id); if (error) throw error; }
      else           { const { error } = await supabase.from('inventario_ac').insert(fila); if (error) throw error; }
      setModal(false); cargar();
    } catch (e) { setErr(e.message); } finally { setGuardando(false); }
  }

  const filtradosBusqueda = items.filter(r => {
    const q = busqueda.toLowerCase();
    return !q || [r.activo, r.marca, r.empresa, r.ubicacion, r.cultivo, r.area, r.unidad_negocio].some(v => (v||'').toLowerCase().includes(q));
  });
  const filtrados = applyColFilters(filtradosBusqueda, filtros, { estado: r => r.estado || 'Activo' });

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-xs text-slate-500 font-medium">{filtrados.length} equipo{filtrados.length !== 1 ? 's' : ''}</p>
        <button onClick={abrirNuevo} className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold rounded-xl px-4 py-2.5 shadow-sm transition-colors">
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15"/></svg>
          Nuevo equipo
        </button>
      </div>

      {/* Resumen rápido */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <TarjetaCapacidad items={items.filter(r => (r.estado || 'Activo') === 'Activo')} />
        <TarjetaDesglose titulo="Por área" emoji="🏭" campo="area" etiquetaVacio="Sin área"
          items={items.filter(r => (r.estado || 'Activo') === 'Activo')} />
        <TarjetaDesglose titulo="Por marca" emoji="🏷️" campo="marca" etiquetaVacio="Sin marca"
          items={items.filter(r => (r.estado || 'Activo') === 'Activo')} />
      </div>

      <SearchBar busqueda={busqueda} setBusqueda={setBusqueda} placeholder="Buscar activo, marca, empresa, cultivo..." />
      <FiltrosActivosBanner filtros={filtros} onChange={cambiarFiltro} />

      {cargando ? <Spinner /> : filtrados.length === 0 ? (
        <SinDatos emoji="❄️" texto="Sin equipos de A/C" sub="Prueba ajustando los filtros" />
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <TablaHeader cols={COLS_AC} datos={items} filtros={filtros} onFiltroChange={cambiarFiltro} />
              <tbody className="divide-y divide-slate-100">
                {filtrados.map(r => (
                  <tr key={r.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-4 py-3"><BadgeActivo valor={r.activo} /></td>
                    <td className="px-4 py-3">
                      <span className={`text-xs font-semibold rounded-full px-2 py-0.5 border ${
                        (r.estado || 'Activo') === 'Activo'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-slate-100 text-slate-600 border-slate-300'
                      }`}>
                        {r.estado || 'Activo'}
                      </span>
                    </td>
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
          <Chips label="Estado" opciones={['Activo', 'De baja']} valor={form.estado} onChange={v => set('estado')(v || 'Activo')} />
          {form.estado === 'De baja' && (
            <Campo label="Fecha de baja *" type="date" value={form.fecha_baja} onChange={set('fecha_baja')} />
          )}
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
            <div className="bg-indigo-50 border border-indigo-200 rounded-xl px-3 py-2 text-xs text-indigo-700 font-semibold">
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
const TIPO_COLORS  = { AP:'bg-blue-50 text-blue-700 border-blue-200', ST:'bg-indigo-50 text-indigo-700 border-indigo-200', REPETIDORA:'bg-orange-50 text-orange-700 border-orange-200' };

const COLS_ANTENAS = [
  { label: 'Nombre',      noFiltro: true },
  { label: 'Tipo',        campo: 'tipo',    hidden: 'hidden sm:table-cell' },
  { label: 'Modelo',      campo: 'modelo',  hidden: 'hidden md:table-cell' },
  { label: 'IP',          noFiltro: true,   hidden: 'hidden md:table-cell' },
  { label: 'Ubicación',   campo: 'ubicacion', hidden: 'hidden lg:table-cell' },
  { label: 'Contraseña',  noFiltro: true,   hidden: 'hidden lg:table-cell' },
];

function CeldaPassword({ valor }) {
  const [ver, setVer] = useState(false);
  if (!valor) return <span className="text-slate-400">—</span>;
  return (
    <span className="flex items-center gap-1.5">
      <span className={`font-mono text-xs ${ver ? 'text-slate-800' : 'tracking-widest text-slate-400'}`}>
        {ver ? valor : '●●●●●●●'}
      </span>
      <button onClick={() => setVer(v => !v)} className="text-slate-400 hover:text-slate-700 text-xs px-1 py-0.5 rounded hover:bg-slate-100">
        <Ico e={ver ? '🙈' : '👁️'} />
      </button>
    </span>
  );
}

function TabAntenas() {
  const [items,     setItems]     = useState([]);
  const [cargando,  setCargando]  = useState(true);
  const [busqueda,  setBusqueda]  = useState('');
  const [filtros,   setFiltros]   = useState({});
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

  function cambiarFiltro(campo, vals) { setFiltros(f => ({ ...f, [campo]: vals })); }
  function abrirNuevo()   { setSeleccion(null); setForm(ANTENA_VACIO); setErr(''); setModal(true); }
  function abrirEditar(r) {
    setSeleccion(r);
    setForm({ nombre: r.nombre||'', ubicacion: r.ubicacion||'', modelo: r.modelo||'', ip: r.ip||'', tipo: r.tipo||'', contrasena: r.contrasena||'' });
    setErr(''); setModal(true);
  }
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
      if (seleccion) { const { error } = await supabase.from('inventario_antenas').update(fila).eq('id', seleccion.id); if (error) throw error; }
      else           { const { error } = await supabase.from('inventario_antenas').insert(fila); if (error) throw error; }
      setModal(false); cargar();
    } catch (e) { setErr(e.message); } finally { setGuardando(false); }
  }

  const filtradosBusqueda = items.filter(i => {
    const q = busqueda.toLowerCase();
    return !q || [i.nombre, i.ubicacion, i.modelo, i.ip, i.tipo].some(v => (v||'').toLowerCase().includes(q));
  });
  const filtrados = applyColFilters(filtradosBusqueda, filtros);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-xs text-slate-500 font-medium">{filtrados.length} antena{filtrados.length !== 1 ? 's' : ''}</p>
        <button onClick={abrirNuevo} className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold rounded-xl px-4 py-2.5 shadow-sm transition-colors">
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15"/></svg>
          Nueva antena
        </button>
      </div>
      <SearchBar busqueda={busqueda} setBusqueda={setBusqueda} placeholder="Buscar nombre, modelo, IP..." />
      <FiltrosActivosBanner filtros={filtros} onChange={cambiarFiltro} />

      {cargando ? <Spinner /> : filtrados.length === 0 ? (
        <SinDatos emoji="📡" texto="Sin antenas" sub="Prueba ajustando los filtros" />
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <TablaHeader cols={COLS_ANTENAS} datos={items} filtros={filtros} onFiltroChange={cambiarFiltro} />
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
            <label className="block text-xs font-semibold text-slate-600 mb-1">IP</label>
            <input type="text" value={form.ip} onChange={e => set('ip')(e.target.value.replace(/[^0-9.]/g,''))} placeholder="192.168.1.1"
              className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm font-mono text-slate-800 bg-white focus:border-indigo-500 focus:outline-none" />
          </div>
          <Chips label="Tipo *" opciones={TIPOS_ANTENA} valor={form.tipo} onChange={set('tipo')} />
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Contraseña</label>
            <div className="relative">
              <input type={form._verPw ? 'text' : 'password'} value={form.contrasena} onChange={e => set('contrasena')(e.target.value)} placeholder="Contraseña del equipo" autoComplete="off"
                className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 pr-10 text-sm font-mono text-slate-800 bg-white focus:border-indigo-500 focus:outline-none" />
              <button type="button" onClick={() => setForm(f => ({ ...f, _verPw: !f._verPw }))} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700">
                <Ico e={form._verPw ? '🙈' : '👁️'} />
              </button>
            </div>
          </div>
        </PanelModal>
      )}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// ── Tab UPS ───────────────────────────────────────────════════════════════════
// ══════════════════════════════════════════════════════════════════════════════
const UPS_VACIO   = { activo:'', nombre:'', serie:'', antiguedad:'', estado:'Activo' };
const ESTADOS_UPS = ['Activo','En mantenimiento','Fuera de servicio','Baja'];
const COLS_UPS    = [
  { label: 'Activo',     noFiltro: true },
  { label: 'Nombre',     campo: 'nombre' },
  { label: 'Serie',      noFiltro: true,   hidden: 'hidden md:table-cell' },
  { label: 'Antigüedad', campo: 'antiguedad', hidden: 'hidden lg:table-cell' },
  { label: 'Estado',     campo: 'estado',  hidden: 'hidden sm:table-cell' },
];
const ESTADO_COLOR = { 'Nuevo':'bg-blue-50 text-blue-700 border-blue-200', 'Reparación':'bg-amber-50 text-amber-700 border-amber-200', 'Proceso de baja':'bg-amber-50 text-amber-700 border-amber-200', 'Activo':'bg-emerald-50 text-emerald-700 border-emerald-200', 'En mantenimiento':'bg-amber-50 text-amber-700 border-amber-200', 'Fuera de servicio':'bg-red-50 text-red-700 border-red-200', 'Baja':'bg-red-50 text-red-700 border-red-200' };

function TabUPS() {
  const [items,     setItems]     = useState([]);
  const [cargando,  setCargando]  = useState(true);
  const [busqueda,  setBusqueda]  = useState('');
  const [filtros,   setFiltros]   = useState({});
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

  function cambiarFiltro(campo, vals) { setFiltros(f => ({ ...f, [campo]: vals })); }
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
      await verificarDuplicado('ups', 'activo', form.activo, seleccion?.id);
      await verificarDuplicado('ups', 'serie',  form.serie,  seleccion?.id);
      const fila = { tecnico_id: session.user.id, activo: form.activo.trim() || null, nombre: form.nombre.trim().toUpperCase(), serie: form.serie.trim().toUpperCase() || null, antiguedad: form.antiguedad.trim().toUpperCase() || null, estado: form.estado || 'Activo' };
      if (seleccion) { const { error } = await supabase.from('ups').update(fila).eq('id', seleccion.id); if (error) throw error; }
      else           { const { error } = await supabase.from('ups').insert(fila); if (error) throw error; }
      setModal(false); cargar();
    } catch (e) { setErr(e.message); } finally { setGuardando(false); }
  }

  const filtradosBusqueda = items.filter(i => {
    const q = busqueda.toLowerCase();
    return !q || [i.activo, i.nombre, i.serie, i.antiguedad, i.estado].some(v => (v||'').toLowerCase().includes(q));
  });
  const filtrados = applyColFilters(filtradosBusqueda, filtros);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-xs text-slate-500 font-medium">{filtrados.length} UPS</p>
        <button onClick={abrirNuevo} className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold rounded-xl px-4 py-2.5 shadow-sm transition-colors">
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15"/></svg>
          Nuevo UPS
        </button>
      </div>
      <SearchBar busqueda={busqueda} setBusqueda={setBusqueda} placeholder="Buscar activo, nombre, serie..." />
      <FiltrosActivosBanner filtros={filtros} onChange={cambiarFiltro} />

      {cargando ? <Spinner /> : filtrados.length === 0 ? (
        <SinDatos emoji="🔋" texto="Sin UPS" sub="Prueba ajustando los filtros" />
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <TablaHeader cols={COLS_UPS} datos={items} filtros={filtros} onFiltroChange={cambiarFiltro} />
              <tbody className="divide-y divide-slate-100">
                {filtrados.map(r => (
                  <tr key={r.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-4 py-3"><BadgeActivo valor={r.activo} /></td>
                    <td className="px-4 py-3 font-semibold text-slate-800"><Ico e="🔋" /> {r.nombre||'—'}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600 hidden md:table-cell">{r.serie||'—'}</td>
                    <td className="px-4 py-3 text-slate-600 text-xs hidden lg:table-cell">{r.antiguedad||'—'}</td>
                    <td className="px-4 py-3 hidden sm:table-cell">
                      {r.estado ? <span className={`text-xs font-semibold border rounded-full px-2 py-0.5 ${ESTADO_COLOR[r.estado] || 'bg-slate-100 text-slate-500 border-slate-200'}`}>{r.estado}</span> : '—'}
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
const COLS_IMP    = [
  { label: 'Activo',       noFiltro: true },
  { label: 'Empresa',      campo: 'empresa',      hidden: 'hidden sm:table-cell' },
  { label: 'Modelo',       campo: 'modelo',       hidden: 'hidden sm:table-cell' },
  { label: 'Serie',        noFiltro: true,        hidden: 'hidden md:table-cell' },
  { label: 'IP',           noFiltro: true,        hidden: 'hidden md:table-cell' },
  { label: 'Modelo Tóner', campo: 'modelo_toner', hidden: 'hidden lg:table-cell' },
  { label: 'Ubicación',    campo: 'ubicacion',    hidden: 'hidden lg:table-cell' },
  { label: 'Estado',       campo: 'estado',       hidden: 'hidden xl:table-cell' },
];

function TabImpresoras() {
  const [items,     setItems]     = useState([]);
  const [cargando,  setCargando]  = useState(true);
  const [busqueda,  setBusqueda]  = useState('');
  const [filtros,   setFiltros]   = useState({});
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

  function cambiarFiltro(campo, vals) { setFiltros(f => ({ ...f, [campo]: vals })); }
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
      await verificarDuplicado('impresoras', 'activo', form.activo, seleccion?.id);
      await verificarDuplicado('impresoras', 'serie',  form.serie,  seleccion?.id);
      const fila = { tecnico_id: session.user.id, activo: form.activo.trim() || null, ubicacion: form.ubicacion.trim().toUpperCase() || null, serie: form.serie.trim().toUpperCase() || null, modelo: form.modelo.trim().toUpperCase() || null, ip: form.ip.trim() || null, modelo_toner: form.modelo_toner.trim().toUpperCase() || null, empresa: form.empresa.trim().toUpperCase() || null, estado: form.estado || 'Activo' };
      if (seleccion) { const { error } = await supabase.from('impresoras').update(fila).eq('id', seleccion.id); if (error) throw error; }
      else           { const { error } = await supabase.from('impresoras').insert(fila); if (error) throw error; }
      setModal(false); cargar();
    } catch (e) { setErr(e.message); } finally { setGuardando(false); }
  }

  const filtradosBusqueda = items.filter(i => {
    const q = busqueda.toLowerCase();
    return !q || [i.activo, i.ubicacion, i.serie, i.modelo, i.ip, i.modelo_toner, i.empresa].some(v => (v||'').toLowerCase().includes(q));
  });
  const filtrados = applyColFilters(filtradosBusqueda, filtros);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-xs text-slate-500 font-medium">{filtrados.length} impresora{filtrados.length !== 1 ? 's' : ''}</p>
        <button onClick={abrirNuevo} className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold rounded-xl px-4 py-2.5 shadow-sm transition-colors">
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15"/></svg>
          Nueva impresora
        </button>
      </div>

      {/* Resumen rápido */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <TarjetaDesglose titulo="Por empresa" emoji="🏭" campo="empresa" etiquetaVacio="Sin empresa"
          items={items.filter(r => (r.estado || 'Activo') !== 'Baja')} />
        <TarjetaDesglose titulo="Por modelo" emoji="🏷️" campo="modelo" etiquetaVacio="Sin modelo"
          items={items.filter(r => (r.estado || 'Activo') !== 'Baja')} />
      </div>

      <SearchBar busqueda={busqueda} setBusqueda={setBusqueda} placeholder="Buscar activo, modelo, empresa, IP..." />
      <FiltrosActivosBanner filtros={filtros} onChange={cambiarFiltro} />

      {cargando ? <Spinner /> : filtrados.length === 0 ? (
        <SinDatos emoji="🖨️" texto="Sin impresoras" sub="Prueba ajustando los filtros" />
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <TablaHeader cols={COLS_IMP} datos={items} filtros={filtros} onFiltroChange={cambiarFiltro} />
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
                      {r.estado ? <span className={`text-xs font-semibold border rounded-full px-2 py-0.5 ${ESTADO_COLOR[r.estado] || 'bg-slate-100 text-slate-500 border-slate-200'}`}>{r.estado}</span> : '—'}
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
// ── Página principal ──────────────────────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════
export default function InventarioPage() {
  const [perfil,    setPerfil]    = useState(null);
  const [categoria, setCategoria] = useState('computo');

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (session) {
        const { data: p } = await supabase.from('profiles').select('*').eq('id', session.user.id).single();
        setPerfil(p);
      }
    });
  }, []);

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Banner con pestañas */}
      <div className="bg-gradient-to-r from-[#0B1020] to-[#141B34] px-6 pt-5 pb-0">
        <div className="max-w-7xl mx-auto">
          <h1 className="text-xl font-bold text-white">Inventario</h1>
          <p className="text-indigo-300 text-sm mt-0.5">Registro de equipos de activos fijos</p>
          <div className="flex gap-1 mt-4 overflow-x-auto">
            {CATEGORIAS.map(cat => (
              <button key={cat.key} onClick={() => setCategoria(cat.key)}
                className={`flex items-center gap-1.5 px-4 py-2.5 text-sm font-semibold whitespace-nowrap rounded-t-xl border-b-2 transition-all ${
                  categoria === cat.key
                    ? 'bg-white/10 border-indigo-400 text-white'
                    : 'border-transparent text-indigo-300/60 hover:text-white hover:bg-white/5'
                }`}>
                <span><Ico e={cat.emoji} /></span>
                <span>{cat.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="p-6 max-w-7xl mx-auto">
        {categoria === 'computo'    && <TabComputo    perfil={perfil} />}
        {categoria === 'ac'         && <TabAC         perfil={perfil} />}
        {categoria === 'ups'        && <TabUPS />}
        {categoria === 'impresoras' && <TabImpresoras />}
      </div>
    </div>
  );
}
