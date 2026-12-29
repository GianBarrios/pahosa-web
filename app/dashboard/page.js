'use client';
import { useEffect, useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { supabase } from '../../lib/supabase';
import { filtrarPorArea } from '../../lib/acceso';
import { cantidadDe, esArticulo } from '../../lib/requerimientos';
import Ico from '../components/Ico';
import { Encabezado, Estado, Tabla } from '../components/Consola';
import { Grafica, Leyenda } from '../components/Graficas';
import { agrupar, enRango, etiquetaPeriodo, rangoDe } from '../../lib/periodo';
import { traerTodo } from '../../lib/traerTodo';
import { BarraFiltros, SIN_FILTROS } from './Filtros';
import { GRUPOS, PanelPorAtender, prepararFormatos, useFormatos } from './Formatos';
import { Barras, ContenidoFila, Dona, FILA_LISTA, Indicador, Panel, Seccion, Vacio } from './Piezas';

/* ─────────────────────────────────────────────
   HELPERS
───────────────────────────────────────────── */

/* "HH:MM" 24h  →  "08:30 AM" / "02:15 PM" */
function fmt12h(str) {
  if (!str) return '—';
  const [h, m] = str.split(':').map(Number);
  if (isNaN(h) || isNaN(m)) return str;
  const period = h >= 12 ? 'PM' : 'AM';
  const h12    = h % 12 || 12;
  return `${String(h12).padStart(2,'0')}:${String(m).padStart(2,'0')} ${period}`;
}

/* "YYYY-MM-DD"  →  "lun., 16 de jun. de 2026" */
function fmtFechaCorte(str) {
  if (!str) return '—';
  const [y, mo, d] = str.split('-').map(Number);
  if (isNaN(y) || isNaN(mo) || isNaN(d)) return str;
  return new Date(y, mo - 1, d).toLocaleDateString('es-CR', {
    weekday: 'short', day: 'numeric', month: 'short', year: 'numeric',
  });
}


/* ─────────────────────────────────────────────
   PIEZAS DEL PANEL
───────────────────────────────────────────── */
// Orden fijo y validado para daltonismo; cada serie conserva su color con cualquier filtro
const SERIE = { azul: '#2a78d6', naranja: '#eb6834', verde: '#1baf7a', amarillo: '#eda100', violeta: '#6a4ce2' };

function duracion(t) {
  return t === 0 ? '—' : t < 60 ? `${t}m` : `${Math.floor(t / 60)}h${t % 60 ? ` ${t % 60}m` : ''}`;
}

/* Lista de casos abiertos. cuentas: [{ n, texto, tono }] */
function ListaPendientes({ titulo, cuentas, cargando, vacio, children }) {
  return (
    <section className="max-h-52 xl:max-h-none xl:flex-1 xl:min-h-0 min-w-0 bg-white border border-slate-200 xl:border-0 xl:border-b rounded-2xl xl:rounded-none flex flex-col overflow-hidden">
      <div className="flex items-center justify-between gap-2 px-3 h-9 shrink-0 bg-slate-50 border-b border-slate-200">
        <h3 className="text-xs font-semibold text-slate-900">{titulo}</h3>
        <span className="flex gap-3 text-xs">
          {cuentas.map(c => <Estado key={c.texto} tono={c.tono} texto={`${c.n} ${c.n === 1 ? c.texto.slice(0, -1) : c.texto}`} />)}
        </span>
      </div>
      <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
        {cargando ? <p className="px-3 py-3 text-xs text-slate-500">Cargando...</p> : children?.length ? children : <p className="px-3 py-3 text-xs text-slate-500">{vacio}</p>}
      </div>
    </section>
  );
}


/* ─────────────────────────────────────────────
   GRÁFICA VERTICAL CORTES DE ENERGÍA
───────────────────────────────────────────── */
function GraficaVerticalCortes({ datos }) {
  const eventos = datos.slice(-10);
  if (!eventos.length) return <p className="py-8 text-center text-xs text-slate-500">Sin cortes en el período</p>;
  return (
    <Grafica tipo="columnas" formato={v => (v ? duracion(v) : '0m')} descripcion="Minutos sin energía y sin red en los últimos cortes"
      grupos={eventos.map((e, i) => ({
        key: e.id || i, label: (e.localidad || '?').slice(0, 8), titulo: `${e.localidad || 'Sin localidad'}, ${fmtFechaCorte(e.fecha)}`,
      }))}
      series={[
        { label: 'Energía', color: SERIE.naranja, data: eventos.map(e => e.minutos_corte_energia || 0) },
        { label: 'Red',     color: SERIE.azul,    data: eventos.map(e => (e.servidores_apagados ? e.minutos_corte_red || 0 : 0)) },
      ]} />
  );
}

/* ─────────────────────────────────────────────
   SIDEBAR CAÍDAS DE RED
───────────────────────────────────────────── */
function PanelCasoRed({ caso, onClose, onCerrado }) {
  const [comentarios, setComentarios] = useState([]);
  const [nuevo,       setNuevo]       = useState('');
  const [guardando,   setGuardando]   = useState(false);
  const [cerrando,    setCerrando]    = useState(false);

  useEffect(() => {
    if (!caso) return;
    setNuevo('');
    supabase.from('comentarios_red').select('*')
      .eq('incidencia_id', caso.id).order('created_at', { ascending: true })
      .then(({ data }) => setComentarios(data || []));
  }, [caso]);

  async function agregar() {
    if (!nuevo.trim()) return;
    setGuardando(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      await supabase.from('comentarios_red').insert({
        incidencia_id: caso.id,
        tecnico_id:    session?.user?.id ?? null,
        comentario:    nuevo.trim(),
      });
      setNuevo('');
      const { data } = await supabase.from('comentarios_red').select('*')
        .eq('incidencia_id', caso.id).order('created_at', { ascending: true });
      setComentarios(data || []);
    } catch (e) { alert(e.message); }
    finally { setGuardando(false); }
  }

  async function cerrar() {
    if (!confirm('¿Cerrar esta caída de red?')) return;
    setCerrando(true);
    try {
      await supabase.from('incidencias_red').update({ estado: 'cerrado' }).eq('id', caso.id);
      onCerrado?.();
      onClose();
    } catch (e) { alert(e.message); }
    finally { setCerrando(false); }
  }

  if (!caso) return null;
  const abierto = caso.estado === 'abierto';

  return (
    <div className="fixed inset-0 z-50 flex" onClick={onClose}>
      <div className="flex-1 bg-slate-950/50" />
      <div className="w-full max-w-80 bg-white h-full shadow-2xl flex flex-col overflow-hidden" onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className="p-4 flex items-center justify-between shrink-0" style={{ background: abierto ? '#1E40AF' : '#166534' }}>
          <div>
            <p className="text-white font-black text-sm">Caída de Red</p>
            <p className="text-blue-200 text-[11px] mt-0.5">
              {caso.tipo === 'starlink' ? 'Starlink' : 'Claro'} · {abierto ? 'Abierta' : 'Cerrada'}
            </p>
          </div>
          <button onClick={onClose} className="text-white/70 hover:text-white p-1.5 rounded-lg hover:bg-white/10">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12"/>
            </svg>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Info */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2">
            {caso.numero_ticket && (
              <div className="flex gap-2"><span className="text-[11px] font-bold text-slate-400 w-20 shrink-0">Ticket</span>
                <span className="text-xs font-semibold text-slate-700">{caso.numero_ticket}</span></div>
            )}
            <div className="flex gap-2"><span className="text-[11px] font-bold text-slate-400 w-20 shrink-0">Inicio</span>
              <span className="text-xs font-semibold text-slate-700">{caso.fecha_inicio}</span></div>
            {caso.hora_inicio && (
              <div className="flex gap-2"><span className="text-[11px] font-bold text-slate-400 w-20 shrink-0">Hora</span>
                <span className="text-xs font-semibold text-slate-700">{caso.hora_inicio}</span></div>
            )}
          </div>

          {/* Avances */}
          <div>
            <p className="text-[11px] font-bold text-slate-400 mb-2">Avances</p>
            {comentarios.length === 0
              ? <p className="text-xs text-slate-400 italic text-center py-6 bg-slate-50 rounded-xl border border-slate-200">Sin avances registrados</p>
              : <div className="space-y-2">
                  {comentarios.map((c, i) => (
                    <div key={c.id || i} className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                      <p className="text-xs text-slate-700 leading-relaxed">{c.comentario}</p>
                      <p className="text-[11px] text-slate-400 mt-1.5 text-right">
                        {new Date(c.created_at).toLocaleDateString('es-CR',{day:'numeric',month:'short'})}
                        {' '}{new Date(c.created_at).toLocaleTimeString('es-CR',{hour:'2-digit',minute:'2-digit'})}
                      </p>
                    </div>
                  ))}
                </div>
            }
          </div>

          {/* Agregar avance + cerrar (solo si abierto) */}
          {abierto && (
            <div className="space-y-2">
              <textarea value={nuevo} onChange={e => setNuevo(e.target.value)}
                placeholder="Agregar avance..." rows={3}
                className="w-full border border-slate-300 rounded-xl px-3 py-1.5 text-sm bg-white focus:border-blue-400 focus:outline-none resize-none"/>
              <button onClick={agregar} disabled={guardando || !nuevo.trim()}
                className="w-full py-2.5 rounded-xl text-sm font-bold text-white disabled:opacity-40 transition-colors"
                style={{ backgroundColor: '#1c5fb0' }}>
                {guardando ? 'Guardando...' : 'Agregar avance'}
              </button>
              <button onClick={cerrar} disabled={cerrando}
                className="w-full py-2.5 rounded-xl text-sm font-bold text-white disabled:opacity-40 transition-colors bg-indigo-600 hover:bg-indigo-700">
                {cerrando ? 'Cerrando...' : 'Cerrar caída de red'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function PanelDetalleReq({ req, onClose, onCerrado }) {
  if (!req) return null;
  const [itemsActivos, setItemsActivos] = useState([]);
  const [numReq,       setNumReq]       = useState('');
  const [guardando,    setGuardando]    = useState(false);
  const [error,        setError]        = useState('');

  const items = req.items?.length ? req.items : req.tipo ? [{ tipo: req.tipo }] : [];

  useEffect(() => {
    setNumReq(''); setError('');
    setItemsActivos(items.map(i => ({
      tipo:               i.tipo || i.nombre || 'Equipo',
      nombre_responsable: i.nombre_responsable || '',
      unidad_negocio:     i.unidad_negocio || '',
      categoria:          i.categoria,
      cantidad:           cantidadDe(i),
      principal:          '',
      secundario:         '',
    })));
  }, [req?.id]);

  function setItemField(idx, campo, val) {
    setItemsActivos(arr => arr.map((item, i) => i === idx ? { ...item, [campo]: val } : item));
  }

  async function guardar() {
    setGuardando(true); setError('');
    try {
      const orig = req.items?.length ? req.items : [{ tipo: req.tipo || 'Equipo' }];
      const itemsSaved = orig.map((oi, idx) => ({
        ...oi,
        codigo_principal:  itemsActivos[idx]?.principal.trim()  || null,
        codigo_secundario: itemsActivos[idx]?.secundario.trim() || null,
      }));
      const primero = itemsSaved[0] || {};
      const { error: err } = await supabase.from('requerimientos').update({
        items:                    itemsSaved,
        codigo_activo_principal:  primero.codigo_principal  || null,
        codigo_activo_secundario: primero.codigo_secundario || null,
        numero_requerimiento:     numReq.trim() || null,
        estado:                   'completado',
      }).eq('id', req.id);
      if (err) throw err;
      onCerrado?.();
      onClose();
    } catch (e) { setError(e.message); }
    finally { setGuardando(false); }
  }

  function FilaD({ label, valor }) {
    if (!valor) return null;
    return (
      <div className="flex gap-2">
        <span className="text-[11px] font-bold text-slate-400 w-28 shrink-0">{label}</span>
        <span className="text-xs font-semibold text-slate-700 flex-1">{valor}</span>
      </div>
    );
  }

  const inputCls = 'w-full border border-slate-300 rounded-xl px-3 py-2 text-sm bg-white focus:border-indigo-400 focus:outline-none';

  return (
    <div className="fixed inset-0 z-50 flex" onClick={onClose}>
      <div className="flex-1 bg-slate-950/50" />
      <div className="w-full max-w-96 bg-white h-full shadow-2xl flex flex-col overflow-hidden" onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className="p-4 flex items-start justify-between shrink-0" style={{ background: '#14181d' }}>
          <div className="flex-1 min-w-0 pr-2">
            <p className="text-white font-black text-sm">Requerimiento pendiente</p>
            <p className="text-amber-200 text-[11px] mt-1">
              {items.length} artículo{items.length !== 1 ? 's' : ''}
              {req.fecha ? ` · ${req.fecha}` : ''}
            </p>
          </div>
          <button onClick={onClose} className="text-white/70 hover:text-white p-1.5 rounded-lg hover:bg-white/10 shrink-0">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12"/>
            </svg>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">

          {/* Campos de activos — primero y visible de inmediato */}
          <div className="border-2 border-emerald-400 rounded-xl overflow-hidden">
            <div className="px-4 py-3" style={{ background: '#14181d' }}>
              <p className="text-white font-black text-sm">Completar requerimiento</p>
              <p className="text-emerald-200 text-[11px] mt-0.5">{items.every(esArticulo) ? 'Ingresa el número de requerimiento' : 'Ingresa los códigos de activo y el número de requerimiento'}</p>
            </div>
            <div className="p-4 space-y-4 bg-white">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Número de requerimiento <span className="text-slate-400 font-normal">(opcional)</span>
                </label>
                <input className={inputCls} value={numReq}
                  onChange={e => setNumReq(e.target.value.toUpperCase())}
                  placeholder="Ej: REQ-2026-0042" />
              </div>
              {itemsActivos.map((item, idx) => (
                <div key={idx} className="space-y-2 pt-2 border-t border-slate-100">
                  <p className="text-[11px] font-bold text-slate-500">
                    Artículo {idx + 1}: {item.tipo}{esArticulo(item) && ` × ${item.cantidad}`}
                  </p>
                  {item.nombre_responsable && (
                    <p className="text-xs text-slate-500">
                      <Ico e="👤" /> {item.nombre_responsable}
                      {item.unidad_negocio && ` · ${item.unidad_negocio}`}
                    </p>
                  )}
                  {!esArticulo(item) && (<>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Código activo principal <span className="text-slate-400 font-normal">(opcional)</span>
                    </label>
                    <input className={inputCls} value={item.principal}
                      onChange={e => setItemField(idx, 'principal', e.target.value.toUpperCase())}
                      placeholder="Ej: 00123" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Código activo secundario <span className="text-slate-400 font-normal">(opcional)</span>
                    </label>
                    <input className={inputCls} value={item.secundario}
                      onChange={e => setItemField(idx, 'secundario', e.target.value.toUpperCase())}
                      placeholder="Ej: 00456" />
                  </div>
                  </>)}
                </div>
              ))}
              {error && <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-xl px-3 py-2">{error}</p>}
              <button onClick={guardar} disabled={guardando}
                className="w-full py-3 rounded-xl text-sm font-bold text-white disabled:opacity-40 transition-colors"
                style={{ background: '#1c5fb0' }}>
                {guardando ? 'Guardando...' : 'Marcar como completado'}
              </button>
            </div>
          </div>

          {/* Datos generales */}
          {(req.nombre_autoriza || req.numero_requerimiento) && (
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-1.5">
              <FilaD label="Autoriza" valor={req.nombre_autoriza} />
              <FilaD label="N.º req." valor={req.numero_requerimiento} />
            </div>
          )}

          {/* Artículos */}
          <p className="text-[11px] font-bold text-slate-400">Artículos ({items.length})</p>
          {items.map((item, idx) => (
            <div key={idx} className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
              <div className="flex items-center gap-3 px-3 py-2.5 border-b border-slate-100" style={{ background: '#F5F6F8' }}>
                <span className="w-6 h-6 rounded-full flex items-center justify-center text-white text-[11px] font-black shrink-0"
                  style={{ background: '#14181d' }}>{idx + 1}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-black text-slate-800 truncate">{item.tipo || item.nombre || '—'}</p>
                  {item.codigo_articulo && (
                    <p className="text-[11px] font-bold mt-0.5" style={{ color: '#B45309' }}>#{item.codigo_articulo}</p>
                  )}
                </div>
              </div>
              <div className="px-3 py-2.5 space-y-1.5">
                {esArticulo(item) ? <FilaD label="Cantidad" valor={cantidadDe(item)} /> : item.nombre_responsable
                  ? <FilaD label="Responsable" valor={item.nombre_responsable} />
                  : <p className="text-[11px] text-slate-400 italic">Sin responsable</p>}
                {item.codigo_responsable && <FilaD label="Código"  valor={item.codigo_responsable} />}
                {item.unidad_negocio    && <FilaD label="Unidad"   valor={item.unidad_negocio} />}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function fechaHoyISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function proyectoAtrasado(p) {
  if (!p.fecha_fin || p.estado === 'Finalizado') return false;
  return p.fecha_fin < fechaHoyISO();
}

function ProyectosSidebar() {
  const [proyectos, setProyectos] = useState([]);
  const [cargando,  setCargando]  = useState(true);

  function cargar() {
    Promise.all([
      supabase.from('proyectos').select('*')
        .neq('estado', 'Finalizado').order('fecha_fin', { ascending: true, nullsFirst: false }),
      supabase.auth.getSession(),
    ]).then(async ([{ data }, { data: { session } }]) => {
      let perfil = null;
      if (session) {
        const { data: perf } = await supabase.from('profiles').select('rol, areas_permitidas').eq('id', session.user.id).single();
        perfil = perf;
      }
      setProyectos(filtrarPorArea(data || [], perfil, 'area'));
      setCargando(false);
    });
  }

  useEffect(() => { cargar(); }, []);

  const ordenados = [...proyectos].sort((a, b) => {
    const atA = proyectoAtrasado(a), atB = proyectoAtrasado(b);
    if (atA !== atB) return atA ? -1 : 1;
    return 0;
  });
  const atrasadosCount = proyectos.filter(proyectoAtrasado).length;

  return (
    <ListaPendientes titulo="Proyectos" cargando={cargando} vacio="Sin proyectos activos"
      cuentas={[...(atrasadosCount > 0 ? [{ n: atrasadosCount, texto: 'atrasados', tono: 'mal' }] : []), { n: proyectos.length, texto: 'activos', tono: 'info' }]}>
      {ordenados.map(p => (
        <Link key={p.id} href="/dashboard/proyectos" className={FILA_LISTA}>
          <ContenidoFila titulo={p.nombre} dato={`${p.porcentaje_avance ?? 0}%`}
            detalle={[p.area, p.estado, p.fecha_fin && `Fin ${p.fecha_fin}`].filter(Boolean).join(' · ')}
            aviso={proyectoAtrasado(p) && 'Atrasado'} />
        </Link>
      ))}
    </ListaPendientes>
  );
}

function RequerimientosSidebar() {
  const [pendientes,   setPendientes]   = useState([]);
  const [cargando,     setCargando]     = useState(true);
  const [seleccionado, setSeleccionado] = useState(null);

  function cargar() {
    supabase.from('requerimientos').select('*')
      .eq('estado', 'pendiente').order('fecha', { ascending: false })
      .then(({ data }) => { setPendientes(data || []); setCargando(false); });
  }

  useEffect(() => { cargar(); }, []);

  return (
    <>
      <ListaPendientes titulo="Requerimientos" cargando={cargando} vacio="Sin requerimientos pendientes"
        cuentas={[{ n: pendientes.length, texto: 'pendientes', tono: 'aviso' }]}>
        {pendientes.map(r => {
          const its = r.items?.length ? r.items : (r.tipo ? [{ tipo: r.tipo }] : []);
          const responsables = [...new Set(its.map(i => i.nombre_responsable).filter(Boolean))];
          return (
            <button key={r.id} onClick={() => setSeleccionado(r)} className={FILA_LISTA}>
              <ContenidoFila dato={r.fecha}
                titulo={its.slice(0, 2).map(i => (i.tipo || '—') + (esArticulo(i) ? ` × ${cantidadDe(i)}` : '')).join(', ') + (its.length > 2 ? ` y ${its.length - 2} más` : '')}
                detalle={[`${its.length} artículo${its.length !== 1 ? 's' : ''}`, ...responsables].join(' · ')} />
            </button>
          );
        })}
      </ListaPendientes>

      {/* Fuera de la columna: dentro quedaría debajo de la barra superior */}
      {seleccionado && createPortal(
        <PanelDetalleReq req={seleccionado}
          onClose={() => setSeleccionado(null)}
          onCerrado={() => { setSeleccionado(null); cargar(); }} />,
        document.body,
      )}
    </>
  );
}

function CaidasRedSidebar() {
  const [redCasos,       setRedCasos]       = useState([]);
  const [casoSeleccion,  setCasoSeleccion]  = useState(null);
  const [cargando,       setCargando]       = useState(true);

  function cargar() {
    supabase.from('incidencias_red').select('*').order('fecha_inicio', { ascending: false })
      .then(({ data }) => { setRedCasos(data || []); setCargando(false); });
  }

  useEffect(() => { cargar(); }, []);

  const abiertos = redCasos.filter(r => r.estado === 'abierto');
  const cerrados = redCasos.filter(r => r.estado === 'cerrado');

  return (
    <>
      <ListaPendientes titulo="Caídas de red" cargando={cargando} vacio="Sin caídas activas"
        cuentas={[{ n: abiertos.length, texto: 'abiertas', tono: 'mal' }, { n: cerrados.length, texto: 'cerradas', tono: 'ok' }]}>
        {abiertos.map(c => (
          <button key={c.id} onClick={() => setCasoSeleccion(c)} className={FILA_LISTA}>
            <ContenidoFila titulo={c.numero_ticket ? `Ticket ${c.numero_ticket}` : 'Sin ticket'} dato={c.fecha_inicio}
              detalle={[c.tipo === 'starlink' ? 'Starlink' : 'Claro', c.hora_inicio].filter(Boolean).join(' · ')} />
          </button>
        ))}
      </ListaPendientes>

      {/* Fuera de la columna: dentro quedaría debajo de la barra superior */}
      {casoSeleccion && createPortal(
        <PanelCasoRed caso={casoSeleccion}
          onClose={() => setCasoSeleccion(null)}
          onCerrado={() => { setCasoSeleccion(null); cargar(); }} />,
        document.body,
      )}
    </>
  );
}

/* ─────────────────────────────────────────────
   PANEL DETALLE INCIDENCIA A/C
───────────────────────────────────────────── */
function PanelCasoAC({ caso, onClose, onCerrado }) {
  const [comentarios, setComentarios] = useState([]);
  const [nuevo,       setNuevo]       = useState('');
  const [guardando,   setGuardando]   = useState(false);
  const [cerrando,    setCerrando]    = useState(false);

  useEffect(() => {
    if (!caso) return;
    setNuevo('');
    supabase.from('comentarios_ac').select('*')
      .eq('incidencia_id', caso.id).order('created_at', { ascending: true })
      .then(({ data }) => setComentarios(data || []));
  }, [caso]);

  async function agregar() {
    if (!nuevo.trim()) return;
    setGuardando(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      await supabase.from('comentarios_ac').insert({
        incidencia_id: caso.id,
        tecnico_id:    session?.user?.id ?? null,
        comentario:    nuevo.trim(),
      });
      setNuevo('');
      const { data } = await supabase.from('comentarios_ac').select('*')
        .eq('incidencia_id', caso.id).order('created_at', { ascending: true });
      setComentarios(data || []);
    } catch (e) { alert(e.message); }
    finally { setGuardando(false); }
  }

  async function cerrar() {
    if (!confirm('¿Cerrar esta incidencia de A/C?')) return;
    setCerrando(true);
    try {
      await supabase.from('incidencias_ac').update({ estado: 'cerrado' }).eq('id', caso.id);
      onCerrado?.();
      onClose();
    } catch (e) { alert(e.message); }
    finally { setCerrando(false); }
  }

  if (!caso) return null;
  const abierto = caso.estado === 'abierto';

  return (
    <div className="fixed inset-0 z-50 flex" onClick={onClose}>
      <div className="flex-1 bg-slate-950/50" />
      <div className="w-full max-w-80 bg-white h-full shadow-2xl flex flex-col overflow-hidden" onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className="p-4 flex items-center justify-between shrink-0" style={{ background: abierto ? '#0891B2' : '#166534' }}>
          <div>
            <p className="text-white font-black text-sm">Aire Acondicionado</p>
            <p className="text-indigo-100 text-[11px] mt-0.5">
              {abierto ? 'Abierta' : 'Cerrada'}
            </p>
          </div>
          <button onClick={onClose} className="text-white/70 hover:text-white p-1.5 rounded-lg hover:bg-white/10">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12"/>
            </svg>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Info */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2">
            {caso.numero_ticket && (
              <div className="flex gap-2">
                <span className="text-[11px] font-bold text-slate-400 w-20 shrink-0">Ticket</span>
                <span className="text-xs font-semibold text-slate-700">{caso.numero_ticket}</span>
              </div>
            )}
            <div className="flex gap-2">
              <span className="text-[11px] font-bold text-slate-400 w-20 shrink-0">Activo</span>
              <span className="text-xs font-semibold text-slate-700">{caso.codigo_activo || '—'}</span>
            </div>
            <div className="flex gap-2">
              <span className="text-[11px] font-bold text-slate-400 w-20 shrink-0">Fecha</span>
              <span className="text-xs font-semibold text-slate-700">{caso.fecha}</span>
            </div>
            {caso.ubicacion && (
              <div className="flex gap-2">
                <span className="text-[11px] font-bold text-slate-400 w-20 shrink-0">Ubicación</span>
                <span className="text-xs font-semibold text-slate-700">{caso.ubicacion}</span>
              </div>
            )}
            {caso.area && (
              <div className="flex gap-2">
                <span className="text-[11px] font-bold text-slate-400 w-20 shrink-0">Área</span>
                <span className="text-xs font-semibold text-slate-700">{caso.area}</span>
              </div>
            )}
            {caso.capacidad && (
              <div className="flex gap-2">
                <span className="text-[11px] font-bold text-slate-400 w-20 shrink-0">Capacidad</span>
                <span className="text-xs font-semibold text-slate-700">{caso.capacidad} BTU</span>
              </div>
            )}
            {caso.comentarios && (
              <div className="flex gap-2">
                <span className="text-[11px] font-bold text-slate-400 w-20 shrink-0">Detalle</span>
                <span className="text-xs font-semibold text-slate-700 flex-1">{caso.comentarios}</span>
              </div>
            )}
          </div>

          {/* Avances */}
          <div>
            <p className="text-[11px] font-bold text-slate-400 mb-2">Avances</p>
            {comentarios.length === 0
              ? <p className="text-xs text-slate-400 italic text-center py-6 bg-slate-50 rounded-xl border border-slate-200">Sin avances registrados</p>
              : <div className="space-y-2">
                  {comentarios.map((c, i) => (
                    <div key={c.id || i} className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                      <p className="text-xs text-slate-700 leading-relaxed">{c.comentario}</p>
                      <p className="text-[11px] text-slate-400 mt-1.5 text-right">
                        {new Date(c.created_at).toLocaleDateString('es-CR', { day: 'numeric', month: 'short' })}
                        {' '}{new Date(c.created_at).toLocaleTimeString('es-CR', { hour: '2-digit', minute: '2-digit' })}
                      </p>
                    </div>
                  ))}
                </div>
            }
          </div>

          {/* Agregar avance + cerrar (solo si abierto) */}
          {abierto && (
            <div className="space-y-2">
              <textarea value={nuevo} onChange={e => setNuevo(e.target.value)}
                placeholder="Agregar avance..." rows={3}
                className="w-full border border-slate-300 rounded-xl px-3 py-1.5 text-sm bg-white focus:border-indigo-400 focus:outline-none resize-none"/>
              <button onClick={agregar} disabled={guardando || !nuevo.trim()}
                className="w-full py-2.5 rounded-xl text-sm font-bold text-white disabled:opacity-40 transition-colors"
                style={{ backgroundColor: '#1c5fb0' }}>
                {guardando ? 'Guardando...' : 'Agregar avance'}
              </button>
              <button onClick={cerrar} disabled={cerrando}
                className="w-full py-2.5 rounded-xl text-sm font-bold text-white disabled:opacity-40 transition-colors bg-indigo-600 hover:bg-indigo-700">
                {cerrando ? 'Cerrando...' : 'Cerrar incidencia A/C'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────
   SIDEBAR INCIDENCIAS A/C
───────────────────────────────────────────── */
function IncidenciasACSidebar() {
  const [casos,         setCasos]         = useState([]);
  const [cargando,      setCargando]      = useState(true);
  const [casoSeleccion, setCasoSeleccion] = useState(null);

  function cargar() {
    supabase.from('incidencias_ac').select('*')
      .order('fecha', { ascending: false })
      .then(({ data }) => { setCasos(data || []); setCargando(false); });
  }

  useEffect(() => { cargar(); }, []);

  const abiertos = casos.filter(c => c.estado === 'abierto');
  const cerrados = casos.filter(c => c.estado === 'cerrado');

  return (
    <>
      <ListaPendientes titulo="Incidencias A/C" cargando={cargando} vacio="Sin incidencias activas"
        cuentas={[{ n: abiertos.length, texto: 'abiertas', tono: 'mal' }, { n: cerrados.length, texto: 'cerradas', tono: 'ok' }]}>
        {abiertos.map(c => (
          <button key={c.id} onClick={() => setCasoSeleccion(c)} className={FILA_LISTA}>
            <ContenidoFila titulo={`Activo ${c.codigo_activo || '—'}`} dato={c.fecha}
              detalle={[c.ubicacion, c.area, c.numero_ticket && `Ticket ${c.numero_ticket}`].filter(Boolean).join(' · ')} />
          </button>
        ))}
      </ListaPendientes>

      {/* Fuera de la columna: dentro quedaría debajo de la barra superior */}
      {casoSeleccion && createPortal(
        <PanelCasoAC caso={casoSeleccion}
          onClose={() => setCasoSeleccion(null)}
          onCerrado={() => { setCasoSeleccion(null); cargar(); }} />,
        document.body,
      )}
    </>
  );
}

/* ─────────────────────────────────────────────
   MODAL: DETALLE DE GRAMOS AGREGADOS
───────────────────────────────────────────── */
function ModalDetalleGramos({ visible, onClose, detalle, total, etiqueta }) {
  if (!visible) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl max-h-[80vh] flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 shrink-0">
          <div>
            <h3 className="text-sm font-bold text-slate-800">Gramos de refrigerante agregados</h3>
            <p className="text-xs text-slate-400 mt-0.5">{etiqueta} · {total.toLocaleString('es-CR')} grs en total</p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700 p-1 rounded-lg hover:bg-slate-100 shrink-0">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12"/>
            </svg>
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {detalle.length === 0 ? (
            <p className="text-sm text-slate-400 italic text-center py-8">Sin gramos agregados en este período</p>
          ) : (
            detalle.map(m => (
              <div key={m.id} className="flex items-center justify-between gap-3 border border-indigo-100 bg-indigo-50/60 rounded-xl px-3 py-2.5">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-800 truncate"><Ico e="❄" /> {m.equipo || 'Equipo sin código'}</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {fmtFechaCorte(m.fecha)}{m.finca ? ` · ${m.finca}` : ''}
                  </p>
                </div>
                <span className="text-sm font-black text-indigo-700 shrink-0">{m.gramos_refrigerante} grs</span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────
   PAGE PRINCIPAL
───────────────────────────────────────────── */
const COLS_CAIDAS = [
  { t: 'Ticket',    v: r => r.numero_ticket, c: r => r.numero_ticket || 'Sin ticket', cls: 'font-mono whitespace-nowrap' },
  { t: 'Proveedor', v: r => (r.tipo === 'starlink' ? 'Starlink' : 'Claro') },
  { t: 'Inicio',    v: r => `${r.fecha_inicio || ''} ${r.hora_inicio || ''}`,
    c: r => [r.fecha_inicio, r.hora_inicio && fmt12h(r.hora_inicio)].filter(Boolean).join(' ') },
  { t: 'Estado',    v: r => r.estado, c: r => <Estado tono={r.estado === 'abierto' ? 'mal' : 'ok'} texto={r.estado === 'abierto' ? 'Abierta' : ['Cerrada', r.hora_fin && fmt12h(r.hora_fin)].filter(Boolean).join(' ')} /> },
];

const INVENTARIO = [
  { tabla: 'inventario',         label: 'Cómputo',    color: SERIE.azul },
  { tabla: 'inventario_ac',      label: 'Aire A/C',   color: SERIE.naranja },
  { tabla: 'inventario_antenas', label: 'Antenas',    color: SERIE.verde, sinEstado: true },
  { tabla: 'impresoras',         label: 'Impresoras', color: SERIE.amarillo },
  { tabla: 'ups',                label: 'UPS',        color: SERIE.violeta },
];
const COLOR_GRUPO = [SERIE.azul, SERIE.naranja, SERIE.verde, SERIE.amarillo];
const POR = { hora: 'hora', dia: 'día', mes: 'mes', anio: 'año' };

const miles = n => n.toLocaleString('es-CR');
const sumar = (filas, campo) => filas.reduce((s, r) => s + (r[campo] || 0), 0);
/** Filas agrupadas por clave, de mayor a menor: [{ id, label, n, filas }] */
function contarPor(filas, clave) {
  const m = new Map();
  filas.forEach(r => {
    const { id, label } = clave(r);
    if (!m.has(id)) m.set(id, { id, label, n: 0, filas: [] });
    const g = m.get(id);
    g.n += 1; g.filas.push(r);
  });
  return [...m.values()].sort((a, b) => b.n - a.n || a.label.localeCompare(b.label));
}

export default function DashboardPage() {
  const [datos,       setDatos]       = useState(null);
  const [filtros,     setFiltros]     = useState(SIN_FILTROS);
  const [modalGramos, setModalGramos] = useState(false);
  const formatos = useFormatos();

  useEffect(() => {
    (async () => {
      const [energia, red, aires, { data: perfiles }, { data: { session } }, ...inventarios] = await Promise.all([
        traerTodo('incidencias_energia', '*'),
        traerTodo('incidencias_red', '*'),
        traerTodo('mantenimientos', 'id, tipo, fecha, equipo, gramos_refrigerante, finca', q => q.eq('tipo', 'Aires')),
        supabase.from('profiles').select('id, nombre, rol, modulos_permitidos, areas_permitidas'),
        supabase.auth.getSession(),
        ...INVENTARIO.map(i => traerTodo(i.tabla, i.sinEstado ? 'id, created_at' : 'id, created_at, estado')),
      ]);
      setDatos({
        energia: (energia || []).sort((a, b) => (a.fecha || '').localeCompare(b.fecha || '')),
        red:     (red || []).sort((a, b) => (b.fecha_inicio || '').localeCompare(a.fecha_inicio || '')),
        aires:   aires || [],
        inventario: INVENTARIO.map((i, k) => ({ ...i, fallo: !inventarios[k], filas: inventarios[k] || [] })),
        nombres: Object.fromEntries((perfiles || []).map(p => [p.id, p.nombre])),
        perfil:  (perfiles || []).find(p => p.id === session?.user.id) || null,
        correo:  session?.user.email,
      });
    })();
  }, []);

  const lista = useMemo(() => (formatos && datos ? prepararFormatos(formatos, datos.perfil, datos.nombres) : null), [formatos, datos]);

  const v = useMemo(() => {
    if (!lista) return null;
    const { periodo, formato, tecnico } = filtros;
    const rango  = rangoDe(periodo);
    const todas  = lista.flatMap(f => f.filas);
    const esFormato = r => !formato || r.formato.tabla === formato;
    const esTecnico = r => !tecnico || r.quien.id === tecnico;
    const delPeriodo = enRango(todas, rango);
    const elegidas   = todas.filter(r => esFormato(r) && esTecnico(r));
    const visibles   = enRango(elegidas, rango);
    const conEstado  = visibles.filter(r => r.formato.pendiente);
    const urgentes   = conEstado.filter(r => r.pendiente?.[1] === 'mal').length;
    const alDia      = conEstado.filter(r => !r.pendiente).length;
    const actividad  = agrupar(rango, elegidas.map(r => r.created_at));
    const equipos    = datos.inventario.flatMap(i => i.filas);
    const altas      = agrupar(rango, equipos.map(r => r.created_at));
    const energia    = enRango(datos.energia, rango, 'fecha');
    const aires      = enRango(datos.aires, rango, 'fecha');
    const antes      = (filas, campo) => rango && enRango(filas, rango.previo, campo);
    return {
      rango, visibles, conEstado: conEstado.length, urgentes, alDia, actividad, altas, energia, aires,
      pendientes: elegidas.filter(r => r.pendiente),
      previas:    antes(elegidas),
      series: GRUPOS.map((g, i) => {
        const filas = visibles.filter(r => r.formato.grupo === g);
        return { label: g, color: COLOR_GRUPO[i], total: filas.length, data: actividad.contar(filas) };
      }).filter(s => s.total > 0),
      // Cada gráfica que filtra ignora su propio filtro, para poder cambiar de una barra a otra
      porFormato: contarPor(delPeriodo.filter(esTecnico), r => ({ id: r.formato.tabla, label: r.formato.label })),
      porTecnico: contarPor(delPeriodo.filter(esFormato), r => ({ id: r.quien.id, label: r.quien.nombre })),
      equipos,
      equiposNuevos: enRango(equipos, rango), equiposAntes: antes(equipos),
      energiaAntes:  antes(datos.energia, 'fecha'), airesAntes: antes(datos.aires, 'fecha'),
      lineas: datos.inventario.map(i => { const filas = enRango(i.filas, rango); return { label: i.label, color: i.color, total: filas.length, data: altas.contar(filas) }; }),
      porEstado: contarPor(datos.inventario.filter(i => !i.sinEstado).flatMap(i => i.filas), r => ({ id: r.estado || '', label: r.estado || 'Sin estado' })),
      red: enRango(datos.red, rango, 'fecha_inicio'),
    };
  }, [lista, datos, filtros]);

  const tecnicos = useMemo(() => (lista
    ? contarPor(lista.flatMap(f => f.filas), r => ({ id: r.quien.id, label: r.quien.nombre })).map(t => ({ id: t.id, nombre: t.label })).sort((a, b) => a.nombre.localeCompare(b.nombre))
    : []), [lista]);

  if (!v) {
    return (
      <div role="status" className="flex flex-col items-center justify-center gap-3 h-64">
        <svg className="w-8 h-8 animate-spin text-indigo-600" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
        </svg>
        <p className="text-slate-600 text-sm font-medium">Cargando datos...</p>
      </div>
    );
  }

  const nombre   = datos.perfil?.nombre || datos.correo?.split('@')[0] || 'Usuario';
  const periodo  = etiquetaPeriodo(filtros.periodo, v.rango);
  const previo   = n => v.rango && { n, texto: v.rango.previo.texto };
  const fallos   = [...lista, ...datos.inventario].filter(f => f.fallo).map(f => f.label);
  const elegido  = lista.find(f => f.tabla === filtros.formato);
  const urgentes = v.pendientes.filter(r => r.pendiente[1] === 'mal').length;
  const elegir   = campo => id => setFiltros(f => ({ ...f, [campo]: id }));
  const gramos   = sumar(v.aires, 'gramos_refrigerante');
  const energia  = sumar(v.energia, 'minutos_corte_energia');
  const sinRed   = sumar(v.energia, 'minutos_corte_red');
  const abiertas = datos.red.filter(r => r.estado === 'abierto').length;

  return (
    <div className="flex flex-col xl:flex-row bg-slate-50">
    {/* Las columnas dependen del ancho que queda entre el menú y los casos abiertos, no del de la pantalla */}
    <div className="@container flex-1 min-w-0 p-4 sm:p-5 space-y-3">
      <Encabezado titulo="Panel de control" detalle={`Bienvenido, ${nombre}. Período: ${periodo}`}>
        {elegido && <Link href={`/dashboard/${elegido.href}`} className="text-xs text-indigo-600 hover:underline">Abrir {elegido.label}</Link>}
      </Encabezado>

      <BarraFiltros filtros={filtros} onCambio={setFiltros} formatos={lista} tecnicos={tecnicos} />
      {fallos.length > 0 && <p role="alert" className="text-xs text-red-700">No se pudo leer: {fallos.join(', ')}. Recarga la página para intentarlo de nuevo.</p>}

      {/* INDICADORES */}
      <div className="grid grid-cols-2 @2xl:grid-cols-3 @min-[64rem]:grid-cols-6 gap-3">
        <Indicador titulo="Registros" valor={miles(v.visibles.length)} n={v.visibles.length} nota={elegido?.label || 'Todos los formatos'} previo={v.previas && previo(v.previas.length)} />
        <Indicador titulo="Por atender" valor={miles(v.pendientes.length)} nota={`${urgentes} urgente${urgentes === 1 ? '' : 's'}`} pie="De todas las fechas"
          tono={urgentes ? 'mal' : v.pendientes.length ? 'aviso' : 'ok'} />
        <Indicador titulo="Equipos nuevos" valor={miles(v.equiposNuevos.length)} n={v.equiposNuevos.length} nota={`${miles(v.equipos.length)} en inventario`} previo={v.equiposAntes && previo(v.equiposAntes.length)} />
        <Indicador titulo="Sin energía" valor={duracion(energia)} n={energia} nota={`${v.energia.length} corte${v.energia.length === 1 ? '' : 's'}`} previo={v.energiaAntes && previo(sumar(v.energiaAntes, 'minutos_corte_energia'))} />
        <Indicador titulo="Sin red" valor={duracion(sinRed)} n={sinRed} nota={`${abiertas} caída${abiertas === 1 ? '' : 's'} abierta${abiertas === 1 ? '' : 's'}`} tono={abiertas ? 'mal' : 'ok'}
          previo={v.energiaAntes && previo(sumar(v.energiaAntes, 'minutos_corte_red'))} />
        <Indicador titulo="Gramos A/C" valor={miles(gramos)} n={gramos} nota={`${v.aires.length} servicio${v.aires.length === 1 ? '' : 's'}, ver detalle`} onClick={() => setModalGramos(true)}
          previo={v.airesAntes && previo(sumar(v.airesAntes, 'gramos_refrigerante'))} />
      </div>

      {/* ACTIVIDAD Y ESTADO */}
      <div className="grid grid-cols-1 @2xl:grid-cols-3 gap-3">
        <Panel className="@2xl:col-span-2" titulo="Actividad" detalle={`Registros por ${POR[v.actividad.por]}, ${periodo}`} derecha={<Leyenda items={v.series} />}>
          {v.series.length === 0 ? <Vacio>Sin registros con estos filtros</Vacio>
            : <Grafica tipo="apiladas" alto={270} series={v.series} grupos={v.actividad.grupos} descripcion={`Registros por ${POR[v.actividad.por]} y tipo`} />}
        </Panel>
        <Panel titulo="Estado de los registros" detalle={`De los que requieren firma o seguimiento, ${periodo}`}>
          {v.conEstado === 0 ? <Vacio>Sin registros con estos filtros</Vacio> : (
            <Dona centro={`${Math.round((v.alDia / v.conEstado) * 100)}%`} nota="al día" partes={[
              { label: 'Al día',      n: v.alDia, tono: 'ok' },
              { label: 'Por atender', n: v.conEstado - v.alDia - v.urgentes, tono: 'aviso' },
              { label: 'Urgentes',    n: v.urgentes, tono: 'mal' },
            ]} />
          )}
        </Panel>
      </div>

      {/* DESGLOSES: cada barra filtra todo el tablero */}
      <div className="grid grid-cols-1 @2xl:grid-cols-2 @min-[64rem]:grid-cols-3 gap-3">
        <Panel titulo="Registros por formato" detalle="Elige una barra para filtrar">
          <Barras elegido={filtros.formato} onElegir={elegir('formato')}
            items={v.porFormato.map(f => { const p = f.filas.filter(r => r.pendiente).length; return { ...f, aviso: p > 0 && `${p} por atender` }; })} />
        </Panel>
        <Panel titulo="Registros por técnico" detalle="Elige una barra para filtrar">
          <Barras elegido={filtros.tecnico} onElegir={elegir('tecnico')} items={v.porTecnico} />
        </Panel>
        <PanelPorAtender filas={v.pendientes} className="@2xl:col-span-2 @min-[64rem]:col-span-1" />
      </div>

      {/* INVENTARIO E INFRAESTRUCTURA */}
      <Seccion titulo="Inventario e infraestructura" detalle="Sigue el período; los filtros de formato y técnico no se aplican aquí">
        <div className="grid grid-cols-1 @2xl:grid-cols-3 gap-3">
          <Panel className="@2xl:col-span-2" titulo="Equipos nuevos por categoría" detalle={`Por ${POR[v.altas.por]}, ${periodo}`} derecha={<Leyenda items={v.lineas} />}>
            <Grafica tipo="lineas" alto={240} series={v.lineas} grupos={v.altas.grupos} descripcion={`Equipos nuevos por ${POR[v.altas.por]} y categoría`} />
          </Panel>
          <Panel titulo="Inventario por estado" detalle="Todo el inventario actual, sin antenas">
            <Barras items={v.porEstado} visibles={6} vacio="Sin equipos" />
          </Panel>
        </div>
        <div className="grid grid-cols-1 @4xl:grid-cols-2 gap-3 items-start">
          <Panel titulo="Cortes de energía y red" detalle={`Últimos 10 cortes en minutos, ${periodo}`}
            derecha={<Leyenda items={[
              { label: 'Energía', color: SERIE.naranja, total: duracion(energia) },
              { label: 'Red',     color: SERIE.azul,    total: duracion(sinRed) },
            ]} />}>
            <GraficaVerticalCortes datos={v.energia} />
          </Panel>
          <Panel titulo="Caídas de red" detalle={`${v.red.length} en ${periodo}, las 10 más recientes`}>
            {v.red.length === 0 ? <Vacio>Sin caídas de red en el período</Vacio> : <Tabla cols={COLS_CAIDAS} filas={v.red.slice(0, 10)} />}
          </Panel>
        </div>
      </Seccion>

    </div>

      {/* CASOS ABIERTOS: columna derecha en pantallas grandes, al final en las demás */}
      <aside aria-label="Casos abiertos" className="px-4 pb-4 sm:px-5 sm:pb-5 xl:p-0 grid grid-cols-1 gap-3 md:grid-cols-2 xl:gap-0 xl:flex xl:flex-col xl:w-72 xl:shrink-0 xl:sticky xl:top-12 xl:h-[calc(100vh-3rem)] xl:border-l border-slate-200 xl:bg-white">
        <ProyectosSidebar />
        <RequerimientosSidebar />
        <IncidenciasACSidebar />
        <CaidasRedSidebar />
      </aside>

      <ModalDetalleGramos visible={modalGramos} onClose={() => setModalGramos(false)} total={gramos} etiqueta={periodo}
        detalle={v.aires.filter(m => m.gramos_refrigerante > 0).sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''))} />
    </div>
  );
}
