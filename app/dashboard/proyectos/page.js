'use client';
import { useEffect, useState, useCallback } from 'react';
import { supabase } from '../../../lib/supabase';
import { filtrarPorArea } from '../../../lib/acceso';
import Ico from '../../components/Ico';
import { Metricas, AccionesFila, Estado, Tabla } from '../../components/Consola';

const ESTADOS = ['Iniciado', 'En proceso', 'Pausado', 'Finalizado'];
const AREAS_RESPALDO = ['Pahosa', 'Alamo'];

const ESTADO_CFG = {
  'Iniciado':   { bg: 'bg-sky-100',    text: 'text-sky-800',    dot: 'bg-sky-500',    border: 'border-sky-300'    },
  'En proceso': { bg: 'bg-blue-100',   text: 'text-blue-900',   dot: 'bg-blue-500',   border: 'border-blue-300'   },
  'Pausado':    { bg: 'bg-amber-100',  text: 'text-amber-900',  dot: 'bg-amber-500',  border: 'border-amber-300'  },
  'Finalizado': { bg: 'bg-emerald-100',text: 'text-emerald-900',dot: 'bg-emerald-600',border: 'border-emerald-300'},
};

function fechaHoyISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function fmtFecha(str) {
  if (!str) return '—';
  const [y, mo, d] = str.split('-').map(Number);
  if (isNaN(y)) return str;
  return new Date(y, mo - 1, d).toLocaleDateString('es-CR', { day: 'numeric', month: 'short', year: 'numeric' });
}
function estaAtrasado(proyecto) {
  if (!proyecto.fecha_fin || proyecto.estado === 'Finalizado') return false;
  return proyecto.fecha_fin < fechaHoyISO();
}

function Spinner() {
  return (
    <div className="flex justify-center py-12">
      <svg className="w-8 h-8 animate-spin text-indigo-500" viewBox="0 0 24 24" fill="none">
        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
      </svg>
    </div>
  );
}

const BadgeEstado = ({ estado }) => <Estado valor={estado} />;

/* ── Modal formulario ────────────────────────────────────────────────────── */
const VACIO_FORM = {
  nombre: '', fecha_inicio: '', fecha_fin: '', porcentaje_avance: 0,
  estado: 'Iniciado', area: '', notas: [],
};

function ModalProyecto({ visible, onClose, registro, onGuardado }) {
  const esNuevo = !registro?.id;
  const [form, setForm]         = useState({ ...VACIO_FORM });
  const [notaNueva, setNotaNueva] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [error, setError]         = useState('');
  const [areas, setAreas]         = useState(AREAS_RESPALDO);

  useEffect(() => {
    if (!visible) return;
    setForm(registro ? { ...VACIO_FORM, ...registro, notas: Array.isArray(registro.notas) ? registro.notas : [] }
                      : { ...VACIO_FORM, fecha_inicio: fechaHoyISO() });
    setNotaNueva('');
    setError('');
    supabase.from('areas_atencion').select('nombre').order('nombre').then(({ data }) => {
      if (data && data.length > 0) setAreas(data.map(a => a.nombre));
    });
  }, [visible, registro]);

  const set = campo => val => setForm(f => ({ ...f, [campo]: val }));

  function agregarNota() {
    const texto = notaNueva.trim();
    if (!texto) return;
    setForm(f => ({ ...f, notas: [...f.notas, { fecha: fechaHoyISO(), texto: texto.toUpperCase() }] }));
    setNotaNueva('');
  }
  function quitarNota(i) {
    setForm(f => ({ ...f, notas: f.notas.filter((_, j) => j !== i) }));
  }

  async function guardar(e) {
    e.preventDefault();
    if (!form.nombre.trim()) { setError('El nombre del proyecto es obligatorio.'); return; }
    setGuardando(true); setError('');
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const uid = session?.user?.id ?? null;
      const fila = {
        tecnico_id:         uid,
        nombre:             form.nombre.trim().toUpperCase(),
        fecha_inicio:       form.fecha_inicio || null,
        fecha_fin:          form.fecha_fin || null,
        porcentaje_avance:  Math.max(0, Math.min(100, Number(form.porcentaje_avance) || 0)),
        estado:             form.estado,
        area:               form.area.trim().toUpperCase() || null,
        notas:              form.notas,
      };
      if (esNuevo) {
        const { error: err } = await supabase.from('proyectos').insert(fila);
        if (err) throw err;
      } else {
        const { error: err } = await supabase.from('proyectos').update(fila).eq('id', registro.id);
        if (err) throw err;
      }
      onGuardado();
    } catch (err) { setError(err.message); }
    finally { setGuardando(false); }
  }

  if (!visible) return null;

  const accentCls = 'focus:outline-none border border-slate-300 rounded-xl px-3 py-2 text-sm bg-white w-full focus:border-indigo-400';

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-end bg-slate-950/50">
      <div className="w-full max-w-lg bg-white h-full overflow-y-auto shadow-2xl flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b sticky top-0 z-10 bg-slate-900">
          <div>
            <h2 className="text-base font-bold text-white"><Ico e="📁" /> {esNuevo ? 'Nuevo proyecto' : 'Editar proyecto'}</h2>
            <p className="text-xs text-white/70 mt-0.5">Seguimiento de proyectos</p>
          </div>
          <button onClick={onClose} className="text-white/70 hover:text-white p-1.5 rounded-lg hover:bg-white/10">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12"/>
            </svg>
          </button>
        </div>

        <form onSubmit={guardar} className="flex-1 p-6 space-y-5">
          {error && <p className="text-red-600 text-xs bg-red-50 border border-red-200 rounded-xl px-3 py-2">{error}</p>}

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Nombre del proyecto *</label>
            <input type="text" value={form.nombre} onChange={e => set('nombre')(e.target.value.toUpperCase())}
              placeholder="Nombre del proyecto" className={accentCls} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Fecha de inicio</label>
              <input type="date" value={form.fecha_inicio} onChange={e => set('fecha_inicio')(e.target.value)} className={accentCls} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Fecha de finalización</label>
              <input type="date" value={form.fecha_fin} onChange={e => set('fecha_fin')(e.target.value)} className={accentCls} />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-2">Estado de avance</label>
            <div className="flex flex-wrap gap-2">
              {ESTADOS.map(e => (
                <button key={e} type="button" onClick={() => set('estado')(e)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all ${
                    form.estado === e ? 'text-white border-transparent bg-indigo-600' : 'bg-slate-50 text-slate-600 border-slate-300 hover:border-indigo-300'
                  }`}>
                  {e}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Porcentaje de avance — <span className="font-black text-indigo-600">{form.porcentaje_avance}%</span>
            </label>
            <input type="range" min="0" max="100" step="5" value={form.porcentaje_avance}
              onChange={e => set('porcentaje_avance')(e.target.value)}
              className="w-full accent-indigo-600" />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Área asignada</label>
            <select value={areas.find(a => a.toUpperCase() === (form.area || '').toUpperCase()) || ''}
              onChange={e => set('area')(e.target.value.toUpperCase())} className={accentCls}>
              {form.area && !areas.some(a => a.toUpperCase() === form.area.toUpperCase())
                ? <option value="" disabled>{form.area}</option>
                : <option value="">Sin área</option>}
              {areas.map(a => <option key={a} value={a}>{a}</option>)}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-2">Notas</label>
            {form.notas.length > 0 && (
              <div className="space-y-2 mb-3">
                {form.notas.map((n, i) => (
                  <div key={i} className="flex items-start gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">
                    <div className="flex-1 min-w-0">
                      <p className="text-[11px] text-slate-400 font-semibold">{fmtFecha(n.fecha)}</p>
                      <p className="text-xs text-slate-700 mt-0.5 break-words">{n.texto}</p>
                    </div>
                    <button type="button" onClick={() => quitarNota(i)}
                      className="text-slate-300 hover:text-red-500 text-sm leading-none shrink-0">×</button>
                  </div>
                ))}
              </div>
            )}
            <div className="flex gap-2">
              <textarea value={notaNueva} onChange={e => setNotaNueva(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); agregarNota(); } }}
                placeholder="Agregar nota con la fecha de hoy..." rows={2}
                className="flex-1 border border-slate-300 rounded-xl px-3 py-2 text-xs bg-white focus:border-indigo-400 focus:outline-none resize-none" />
              <button type="button" onClick={agregarNota}
                className="px-3 py-2 rounded-xl text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-700 shrink-0">＋</button>
            </div>
          </div>

          <div className="sticky bottom-0 bg-white border-t border-slate-100 pt-4 pb-2 -mx-6 px-6 mt-2">
            <button type="submit" disabled={guardando}
              className="w-full text-white font-bold rounded-xl py-3 text-sm transition-colors disabled:opacity-40 bg-indigo-600 hover:bg-indigo-700">
              {guardando ? 'Guardando...' : esNuevo ? 'Registrar proyecto' : 'Guardar cambios'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ── Columnas del listado ── */
const ultimaNota = p => (Array.isArray(p.notas) && p.notas.length ? p.notas[p.notas.length - 1] : null);

const COLS_PROYECTOS = [
  { t: 'Proyecto', v: p => p.nombre, cls: 'font-medium' },
  { t: 'Área',     v: p => p.area, oculta: 'hidden md:table-cell' },
  { t: 'Avance',   v: p => p.porcentaje_avance ?? 0, c: p => (
    <span className="inline-flex items-center gap-2">
      <span className="hidden sm:block w-20 h-1.5 bg-slate-100"><span className="block h-full bg-indigo-500" style={{ width: `${p.porcentaje_avance ?? 0}%` }} /></span>
      <span className="font-mono">{p.porcentaje_avance ?? 0}%</span>
    </span>
  ) },
  { t: 'Inicio',   v: p => p.fecha_inicio, c: p => fmtFecha(p.fecha_inicio), cls: 'whitespace-nowrap', oculta: 'hidden lg:table-cell' },
  { t: 'Fin',      v: p => p.fecha_fin, c: p => fmtFecha(p.fecha_fin), cls: 'whitespace-nowrap', oculta: 'hidden sm:table-cell' },
  { t: 'Última nota', v: p => ultimaNota(p)?.texto, oculta: 'hidden xl:table-cell', c: p => ultimaNota(p) && (
    <span className="line-clamp-1 max-w-md" title={ultimaNota(p).texto}>{fmtFecha(ultimaNota(p).fecha)}: {ultimaNota(p).texto}{p.notas.length > 1 ? ` (${p.notas.length} notas)` : ''}</span>
  ) },
  { t: 'Estado',   v: p => p.estado, c: p => (
    <span className="inline-flex flex-wrap gap-x-3"><BadgeEstado estado={p.estado} />{estaAtrasado(p) && <Estado valor="Atrasado" />}</span>
  ) },
];

/* ── Página principal ────────────────────────────────────────────────────── */
export default function ProyectosPage() {
  const [registros,   setRegistros]   = useState([]);
  const [cargando,    setCargando]    = useState(true);
  const [busqueda,    setBusqueda]    = useState('');
  const [filtroEstado,setFiltroEstado]= useState('');
  const [soloAtrasados, setSoloAtrasados] = useState(false);
  const [modal,       setModal]       = useState(false);
  const [seleccion,   setSeleccion]   = useState(null);

  const cargar = useCallback(async () => {
    setCargando(true);
    const { data: { session } } = await supabase.auth.getSession();
    let perfil = null;
    if (session) {
      const { data: perf } = await supabase.from('profiles').select('rol, areas_permitidas').eq('id', session.user.id).single();
      perfil = perf;
    }
    const { data } = await supabase.from('proyectos').select('*').order('created_at', { ascending: false });
    setRegistros(filtrarPorArea(data || [], perfil, 'area'));
    setCargando(false);
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  async function eliminar(id) {
    if (!confirm('¿Eliminar este proyecto?')) return;
    await supabase.from('proyectos').delete().eq('id', id);
    cargar();
  }

  const filtrados = registros.filter(r => {
    const q = busqueda.toLowerCase();
    const okQ = !q || [r.nombre, r.area].some(v => (v || '').toLowerCase().includes(q));
    const okE = !filtroEstado || r.estado === filtroEstado;
    const okA = !soloAtrasados || estaAtrasado(r);
    return okQ && okE && okA;
  });

  const stats = {
    total:      registros.length,
    enProceso:  registros.filter(r => r.estado === 'En proceso').length,
    finalizados:registros.filter(r => r.estado === 'Finalizado').length,
    atrasados:  registros.filter(estaAtrasado).length,
  };

  const hayFiltro = busqueda || filtroEstado || soloAtrasados;

  return (
    <div className="p-4 sm:p-5 space-y-3 bg-slate-50 min-h-full">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="titulo-pagina">Proyectos</h1>
          <p className="detalle-pagina">Seguimiento de proyectos</p>
        </div>
        <button onClick={() => { setSeleccion(null); setModal(true); }}
          className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold rounded-xl px-3 py-1.5 shadow-sm transition-colors">
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15"/>
          </svg>
          Nuevo proyecto
        </button>
      </div>

      {/* KPIs */}
      <Metricas items={[
        { l: 'Total', v: stats.total },
        { l: 'En proceso', v: stats.enProceso, tono: 'info' },
        { l: 'Finalizados', v: stats.finalizados, tono: 'ok' },
        { l: 'Atrasados', v: stats.atrasados, tono: 'mal' },
      ]} />

      {/* Filtros */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-2">
        <div className="relative flex-1">
          <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 15.803a7.5 7.5 0 0010.607 0z"/>
          </svg>
          <input type="text" placeholder="Buscar por nombre o área..."
            value={busqueda} onChange={e => setBusqueda(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 border border-slate-300 rounded-xl text-sm bg-white focus:border-indigo-400 focus:outline-none" />
        </div>
        <select value={filtroEstado} onChange={e => setFiltroEstado(e.target.value)}
          className="border border-slate-300 rounded-xl px-2.5 py-1.5 text-sm bg-white focus:border-indigo-400 focus:outline-none min-w-[150px] text-slate-700">
          <option value="">Todos los estados</option>
          {ESTADOS.map(e => <option key={e}>{e}</option>)}
        </select>
        <button onClick={() => setSoloAtrasados(v => !v)}
          className={`px-3 py-1.5 rounded-xl text-sm font-bold border transition-colors whitespace-nowrap ${
            soloAtrasados ? 'bg-indigo-50 text-indigo-700 border-indigo-500' : 'bg-white text-slate-700 border-slate-300 hover:border-slate-400'
          }`}>
          Solo atrasados
        </button>
        {hayFiltro && (
          <button onClick={() => { setBusqueda(''); setFiltroEstado(''); setSoloAtrasados(false); }}
            className="text-xs text-slate-400 hover:text-slate-700 border border-slate-200 rounded-xl px-3 py-2 transition-colors whitespace-nowrap">
            ✕ Limpiar
          </button>
        )}
      </div>

      <p className="text-xs text-slate-500 font-medium px-1">
        {filtrados.length} proyecto{filtrados.length !== 1 ? 's' : ''}{hayFiltro ? ' encontrados' : ''}
      </p>

      {cargando ? <Spinner /> : filtrados.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm py-12 text-center">
          <p className="text-xl mb-2 text-slate-400"><Ico e="📁" /></p>
          <p className="text-slate-600 font-bold text-sm">Sin proyectos</p>
          <p className="text-slate-400 text-xs mt-1">
            {hayFiltro ? 'Prueba con otros filtros' : 'Registra el primer proyecto'}
          </p>
        </div>
      ) : (
        <Tabla cols={COLS_PROYECTOS} filas={filtrados} acciones={p => (
          <AccionesFila onEditar={() => { setSeleccion(p); setModal(true); }} onEliminar={() => eliminar(p.id)} />
        )} />
      )}

      <ModalProyecto visible={modal} onClose={() => setModal(false)}
        registro={seleccion} onGuardado={() => { setModal(false); cargar(); }} />
    </div>
  );
}
