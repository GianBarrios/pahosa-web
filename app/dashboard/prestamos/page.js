'use client';
// Préstamo de Equipo — formato INFO-DG-FOR-16.
import { useEffect, useState } from 'react';
import { IoAddOutline, IoCheckmarkCircle, IoCreateOutline, IoDownloadOutline, IoRefreshOutline, IoSearchOutline, IoTrashOutline } from 'react-icons/io5';
import { supabase } from '../../../lib/supabase';
import { sanitizarObjeto } from '../../../lib/sanitizar';
import { fechaCorta, hoyISO } from '../../../lib/eliminacion';
import { descargarPdfPrestamo, observacionesCaben } from '../../../lib/generarPdfPrestamo';
import { EQUIPOS, ESTADOS, FILTROS, FIRMANTES, MOTIVOS, TONO_ESTADO, estadoVisible, firmasHechas, primeraFalta, proponerNombres, textoObservaciones } from '../../../lib/prestamos';
import { describirActivo } from '../../../lib/traslados';
import { claveActivo } from '../../components/HistorialActivo';
import { Encabezado, Estado, Metricas, Tabla } from '../../components/Consola';
import { Campo, FirmaCanvas, SeccionH, Selector } from '../../components/Formulario';
import { BTN_BORRAR, BTN_PRI, BTN_SEC, CabeceraModal, Dato, Pasos } from '../../components/Ventana';

const TABLA = 'prestamos_equipo';
const PASOS = [
  { key: 'solicitante', label: 'Solicitante' },
  { key: 'prestamo',    label: 'Préstamo' },
  { key: 'firmas',      label: 'Autorizaciones' },
];

const VACIO = {
  solicitud: '', codigo_colaborador: '', nombre_colaborador: '', puesto: '', area: '', empresa: '',
  lugar_trabajo: '', correo: '', jefe_inmediato: '',
  codigo_activo: '', ticket: '', motivo: '', observaciones: '', tecnico_entrega: '', fecha_entrega: '', fecha_devolucion: '',
};
const CAMPOS_FORM = Object.keys(VACIO);

const BadgeEstado = ({ r }) => {
  const e = estadoVisible(r, hoyISO());
  return <Estado texto={e} tono={TONO_ESTADO[e]} />;
};

const COLS = [
  { t: 'Entrega',     v: r => r.fecha_entrega, c: r => fechaCorta(r.fecha_entrega), cls: 'font-mono whitespace-nowrap' },
  { t: 'Devolución',  v: r => r.fecha_devolucion, c: r => fechaCorta(r.fecha_devolucion), cls: 'font-mono whitespace-nowrap' },
  { t: 'Equipo',      v: r => r.solicitud, cls: 'whitespace-nowrap' },
  { t: 'Activo',      v: r => r.codigo_activo, cls: 'font-mono whitespace-nowrap', oculta: 'hidden md:table-cell' },
  { t: 'Colaborador', v: r => r.nombre_colaborador, cls: 'font-medium' },
  { t: 'Código',      v: r => r.codigo_colaborador, cls: 'font-mono whitespace-nowrap', oculta: 'hidden md:table-cell' },
  { t: 'Área',        v: r => r.area, oculta: 'hidden xl:table-cell' },
  { t: 'Ticket',      v: r => r.ticket, cls: 'font-mono whitespace-nowrap', oculta: 'hidden xl:table-cell' },
  { t: 'Firmas',      v: r => firmasHechas(r), c: r => `${firmasHechas(r)}/${FIRMANTES.length}`, cls: 'font-mono', oculta: 'hidden md:table-cell' },
  { t: 'Estado',      v: r => estadoVisible(r, hoyISO()), c: r => <BadgeEstado r={r} /> },
];

function ModalDetalle({ r, onCerrar, onEditar, onPDF, onEstado, onEliminar, puedeEliminar, ocupado, error }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50" onClick={onCerrar}>
      <div role="dialog" aria-modal="true" aria-label="Detalle de préstamo" onClick={e => e.stopPropagation()}
        className="bg-white rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col modal-enter">
        <CabeceraModal titulo={r.nombre_colaborador} detalle={`${r.solicitud}, del ${fechaCorta(r.fecha_entrega)} al ${fechaCorta(r.fecha_devolucion)}`} onCerrar={onCerrar} />

        <div className="flex-1 overflow-y-auto px-6 py-4">
          <div className="mb-3"><BadgeEstado r={r} /></div>

          <SeccionH titulo="Solicitante" />
          <dl className="grid grid-cols-2 gap-2 mb-4">
            <Dato l="Código de colaborador" v={r.codigo_colaborador} mono />
            <Dato l="Puesto" v={r.puesto} />
            <Dato l="Área o departamento" v={r.area} />
            <Dato l="Empresa" v={r.empresa} />
            <Dato l="Lugar de trabajo" v={r.lugar_trabajo} />
            <Dato l="Jefe inmediato" v={r.jefe_inmediato} />
            <Dato l="Correo electrónico" v={r.correo} ancho />
          </dl>

          <SeccionH titulo="Préstamo" />
          <dl className="grid grid-cols-2 gap-2 mb-4">
            <Dato l="Código de activo" v={r.codigo_activo} mono />
            <Dato l="Equipo" v={r.solicitud} />
            <Dato l="Ticket" v={r.ticket} mono />
            <Dato l="Motivo" v={r.motivo} />
            <Dato l="Observaciones" v={r.observaciones} ancho />
            <Dato l="Técnico que entrega" v={r.tecnico_entrega} />
            {r.devuelto_el ? <Dato l="Devuelto el" v={fechaCorta(r.devuelto_el)} mono /> : <Dato l="Registrado por" v={r.tecnico_nombre} />}
          </dl>

          <SeccionH titulo="Autorizaciones" />
          <dl className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {FIRMANTES.map(({ key, label }) => {
              const a = r.autorizaciones?.[key] || {};
              return (
                <div key={key} className="bg-slate-50 rounded-xl p-3 min-w-0">
                  <dt className="text-xs text-slate-500 mb-0.5">{label}</dt>
                  <dd className="text-sm font-medium text-slate-800 break-words">{a.nombre || '—'}</dd>
                  <dd className="mt-2">
                    {a.firma
                      ? <img src={a.firma} alt={`Firma de ${label}`} className="w-full h-20 object-contain bg-white border border-slate-200 rounded-lg" />
                      : <p className="text-xs text-amber-700">Sin firma</p>}
                  </dd>
                  {a.fecha && <dd className="text-xs font-mono text-slate-500 mt-1">{fechaCorta(a.fecha)}</dd>}
                </div>
              );
            })}
          </dl>
        </div>

        {error && <p role="alert" className="mx-6 mb-3 text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-1.5">{error}</p>}

        <div className="px-6 py-3 border-t border-slate-200 bg-slate-50 flex flex-col sm:flex-row gap-2 sm:items-center">
          <select value={r.estado} disabled={ocupado} aria-label="Estado" onChange={e => onEstado(r.id, e.target.value)}
            className="border border-slate-300 rounded-xl px-3 py-1.5 text-sm bg-white text-slate-700 disabled:opacity-50">
            {ESTADOS.map(e => <option key={e}>{e}</option>)}
          </select>
          {puedeEliminar && (
            <button type="button" onClick={() => onEliminar(r)} disabled={ocupado} className={BTN_BORRAR}><IoTrashOutline /> Eliminar</button>
          )}
          <div className="flex items-center gap-2 sm:ml-auto">
            <button type="button" onClick={() => onEditar(r)} disabled={ocupado} className={BTN_PRI}><IoCreateOutline /> Editar</button>
            <button type="button" onClick={() => onPDF(r)} disabled={ocupado} className={BTN_SEC}><IoDownloadOutline /> PDF</button>
            <button type="button" onClick={onCerrar} className={BTN_SEC}>Cerrar</button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function PrestamosPage() {
  const [registros,   setRegistros]   = useState([]);
  const [cargando,    setCargando]    = useState(true);
  const [errCarga,    setErrCarga]    = useState('');
  const [perfil,      setPerfil]      = useState(null);
  const [empresas,    setEmpresas]    = useState([]);
  const [ubicaciones, setUbicaciones] = useState([]);

  const [busqueda,     setBusqueda]     = useState('');
  const [filtroEstado, setFiltroEstado] = useState('');
  const [filtroEquipo, setFiltroEquipo] = useState('');
  const [desde,        setDesde]        = useState('');
  const [hasta,        setHasta]        = useState('');

  const [modal,     setModal]     = useState(false);
  const [editando,  setEditando]  = useState(null);
  const [paso,      setPaso]      = useState(PASOS[0].key);
  const [form,      setForm]      = useState(VACIO);
  const [firmas,    setFirmas]    = useState({});
  const [propuesto, setPropuesto] = useState(null); // formulario del que salieron los nombres de quienes firman
  const [firmante,  setFirmante]  = useState(FIRMANTES[0].key);
  const [guardando, setGuardando] = useState(false);
  const [errModal,  setErrModal]  = useState('');

  const [inv, setInv] = useState(null); // equipo del inventario con ese código; false si no existe

  const [seleccion,  setSeleccion]  = useState(null);
  const [ocupado,    setOcupado]    = useState(false);
  const [errDetalle, setErrDetalle] = useState('');

  const set = campo => valor => setForm(f => ({ ...f, [campo]: valor }));
  const cambiarFirma = cambios => setFirmas(f => ({ ...f, [firmante]: { ...f[firmante], ...cambios } }));

  async function cargar() {
    setCargando(true);
    const { data, error } = await supabase.from(TABLA).select('*').order('created_at', { ascending: false });
    // 42P01 / PGRST205: la tabla todavía no existe en Supabase
    setErrCarga(!error ? '' : ['42P01', 'PGRST205'].includes(error.code)
      ? 'Falta crear la tabla de este módulo en Supabase (supabase/prestamos_equipo.sql).'
      : `No se pudieron cargar los registros: ${error.message}`);
    setRegistros(data || []);
    setCargando(false);
  }

  useEffect(() => {
    async function init() {
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        const { data } = await supabase.from('profiles').select('*').eq('id', session.user.id).single();
        setPerfil(data);
      }
      supabase.from('areas_atencion').select('nombre').order('nombre').then(({ data }) => setEmpresas((data || []).map(a => a.nombre)));
      supabase.from('ubicaciones_finca').select('nombre').order('nombre').then(({ data }) => setUbicaciones([...new Set((data || []).map(u => u.nombre))]));
      await cargar();
    }
    init();
  }, []);

  // Busca el activo en inventario mientras se escribe el código
  useEffect(() => {
    setInv(null);
    const codigo = form.codigo_activo.trim();
    if (!modal || !codigo) return undefined;
    let vigente = true;
    const t = setTimeout(async () => {
      const { data, error } = await supabase.from('inventario').select('activo,tipo,marca,modelo,serie,estado,responsable_activo')
        .ilike('activo', codigo).limit(1).maybeSingle();
      if (vigente && !error) setInv(data || false);
    }, 600);
    return () => { vigente = false; clearTimeout(t); };
  }, [modal, form.codigo_activo]);

  function abrir(r) {
    setSeleccion(null);
    setEditando(r);
    const inicial = r
      ? Object.fromEntries(CAMPOS_FORM.map(k => [k, r[k] ?? '']))
      : { ...VACIO, fecha_entrega: hoyISO(), tecnico_entrega: perfil?.nombre || '', empresa: perfil?.empresa || '' };
    setForm(inicial); setPropuesto(inicial);
    setFirmas(r?.autorizaciones || {});
    setFirmante(FIRMANTES[0].key);
    setErrModal(''); setPaso(PASOS[0].key); setModal(true);
  }

  function irA(key) {
    if (key === 'firmas') { setFirmas(f => proponerNombres(f, form, propuesto)); setPropuesto(form); }
    setErrModal('');
    setPaso(key);
  }

  async function guardar(e) {
    e.preventDefault();
    // Enter en un paso intermedio avanza; solo el último paso guarda
    const i = PASOS.findIndex(p => p.key === paso);
    if (i < PASOS.length - 1) { irA(PASOS[i + 1].key); return; }

    const falta = primeraFalta(form);
    if (falta) { setPaso(PASOS[falta[1]].key); setErrModal(falta[0]); return; }
    setErrModal('');
    setGuardando(true);
    try {
      if (!await observacionesCaben(textoObservaciones(form))) {
        setPaso('prestamo');
        throw new Error('las observaciones no caben en el formato, acórtalas un poco');
      }
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Tu sesión expiró, inicia sesión de nuevo');

      const limpio = sanitizarObjeto(form);
      const fila = {
        ...limpio,
        codigo_activo: limpio.codigo_activo || null,
        correo: limpio.correo || null,
        ticket: limpio.ticket || null,
        // Sin sanitizar: juntaría los saltos de línea. Solo se muestra como texto.
        observaciones: form.observaciones.trim() || null,
        // La firma va sin sanitizar: es una imagen data:
        autorizaciones: Object.fromEntries(FIRMANTES.map(({ key }) => [key, {
          nombre: sanitizarObjeto(firmas[key]?.nombre || ''), firma: firmas[key]?.firma || null, fecha: firmas[key]?.fecha || null,
        }])),
      };
      const { error } = editando
        ? await supabase.from(TABLA).update(fila).eq('id', editando.id)
        : await supabase.from(TABLA).insert({ ...fila, estado: ESTADOS[0], tecnico_id: user.id, tecnico_nombre: perfil?.nombre || '' });
      if (error) throw error;

      setModal(false);
      await cargar();
    } catch (err) {
      setErrModal(`No se pudo guardar: ${err.message || 'intenta de nuevo'}`);
    } finally {
      setGuardando(false);
    }
  }

  // Ejecuta una acción del detalle y muestra ahí mismo el error, si lo hay
  async function accion(prefijo, fn) {
    setOcupado(true); setErrDetalle('');
    try { await fn(); } catch (err) { setErrDetalle(`${prefijo}: ${err.message}`); }
    setOcupado(false);
  }

  const cambiarEstado = (id, estado) => accion('No se pudo cambiar el estado', async () => {
    const cambios = { estado, devuelto_el: estado === 'Devuelto' ? hoyISO() : null };
    const { error } = await supabase.from(TABLA).update(cambios).eq('id', id);
    if (error) throw error;
    setRegistros(prev => prev.map(r => (r.id === id ? { ...r, ...cambios } : r)));
    setSeleccion(prev => (prev?.id === id ? { ...prev, ...cambios } : prev));
  });

  function eliminar(r) {
    if (!confirm(`¿Eliminar el préstamo de ${r.nombre_colaborador}? Esta acción no se puede deshacer.`)) return;
    accion('No se pudo eliminar', async () => {
      const { data, error } = await supabase.from(TABLA).delete().eq('id', r.id).select('id');
      if (error) throw error;
      // Sin permiso la base no da error: simplemente no borra nada
      if (!data?.length) throw new Error('ya no existe o no tienes permiso para eliminarlo');
      setRegistros(prev => prev.filter(x => x.id !== r.id));
      setSeleccion(null);
    });
  }

  async function bajarExcel() {
    const XLSX = await import('xlsx');
    const hoja = XLSX.utils.json_to_sheet(filtrados.map(r => ({
      'Entrega': fechaCorta(r.fecha_entrega), 'Devolución acordada': fechaCorta(r.fecha_devolucion), 'Devuelto el': fechaCorta(r.devuelto_el),
      'Estado': estadoVisible(r, hoy), 'Equipo': r.solicitud, 'Código de activo': r.codigo_activo, 'Código': r.codigo_colaborador, 'Colaborador': r.nombre_colaborador,
      'Puesto': r.puesto, 'Área': r.area, 'Empresa': r.empresa, 'Lugar de trabajo': r.lugar_trabajo, 'Correo': r.correo,
      'Jefe inmediato': r.jefe_inmediato, 'Ticket': r.ticket, 'Motivo': r.motivo, 'Observaciones': r.observaciones,
      'Técnico que entrega': r.tecnico_entrega, 'Firmas': `${firmasHechas(r)} de ${FIRMANTES.length}`, 'Registrado por': r.tecnico_nombre,
    })));
    hoja['!cols'] = [12, 18, 12, 11, 24, 16, 12, 28, 22, 22, 22, 22, 28, 26, 14, 24, 40, 24, 10, 24].map(wch => ({ wch }));
    const libro = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(libro, hoja, 'Préstamos');
    XLSX.writeFile(libro, `Prestamos_equipo_${hoyISO()}.xlsx`);
  }

  const hoy       = hoyISO();
  const q         = busqueda.trim().toLowerCase();
  const filtrados = registros.filter(r =>
    (!q || [r.nombre_colaborador, r.codigo_colaborador, r.codigo_activo, r.area, r.empresa, r.ticket, r.solicitud, r.tecnico_entrega, r.observaciones]
      .some(v => (v || '').toLowerCase().includes(q))) &&
    (!filtroEstado || estadoVisible(r, hoy) === filtroEstado) && (!filtroEquipo || r.solicitud === filtroEquipo) &&
    (!desde || r.fecha_entrega >= desde) && (!hasta || r.fecha_entrega <= hasta));

  const indice    = PASOS.findIndex(p => p.key === paso);
  const hayFiltro = q || filtroEstado || filtroEquipo || desde || hasta;
  const contar    = estado => registros.filter(r => estadoVisible(r, hoy) === estado).length;
  const firma     = firmas[firmante] || {};
  const yaPrestado = form.codigo_activo && registros.find(r => r.id !== editando?.id && r.estado === 'Prestado' && claveActivo(r.codigo_activo) === claveActivo(form.codigo_activo));
  const clsFiltro = 'border border-slate-300 rounded-xl px-3 py-1.5 text-sm bg-white text-slate-700';
  const clsFecha  = 'flex-1 min-w-0 border border-slate-300 rounded-xl px-2 py-1.5 text-sm bg-white text-slate-700';

  return (
    <div className="p-4 sm:p-5 space-y-3">
      <Encabezado titulo="Préstamo de Equipo" detalle="Solicitud de préstamo de equipo de informática, formato INFO-DG-FOR-16">
        <button type="button" onClick={() => abrir(null)} className={BTN_PRI}><IoAddOutline className="text-base" /> Nuevo préstamo</button>
      </Encabezado>

      {!cargando && !errCarga && (
        <Metricas items={[
          { l: 'Total', v: registros.length },
          { l: 'Prestados', v: contar('Prestado'), tono: 'info' },
          { l: 'Vencidos', v: contar('Vencido'), tono: 'mal' },
          { l: 'Devueltos', v: contar('Devuelto'), tono: 'ok' },
        ]} />
      )}

      {/* ── Filtros ── */}
      <div className="flex flex-col lg:flex-row lg:flex-wrap lg:items-center gap-2">
        <div className="relative flex-1 lg:min-w-[220px]">
          <IoSearchOutline aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input type="text" value={busqueda} onChange={e => setBusqueda(e.target.value)}
            placeholder="Buscar por colaborador, código, área, ticket..." aria-label="Buscar"
            className="w-full pl-9 pr-3 py-1.5 border border-slate-300 rounded-xl text-sm bg-white placeholder-slate-400 focus:border-indigo-500 focus:outline-none" />
        </div>
        <div className="flex gap-2">
          <select value={filtroEstado} onChange={e => setFiltroEstado(e.target.value)} aria-label="Filtrar por estado" className={`flex-1 min-w-0 ${clsFiltro}`}>
            <option value="">Todo estado</option>
            {FILTROS.map(e => <option key={e}>{e}</option>)}
          </select>
          <select value={filtroEquipo} onChange={e => setFiltroEquipo(e.target.value)} aria-label="Filtrar por equipo" className={`flex-1 min-w-0 ${clsFiltro}`}>
            <option value="">Todo equipo</option>
            {EQUIPOS.map(e => <option key={e}>{e}</option>)}
          </select>
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <label className="flex flex-1 items-center gap-1.5 text-xs text-slate-500">Desde
            <input type="date" value={desde} onChange={e => setDesde(e.target.value)} className={clsFecha} />
          </label>
          <label className="flex flex-1 items-center gap-1.5 text-xs text-slate-500">Hasta
            <input type="date" value={hasta} onChange={e => setHasta(e.target.value)} className={clsFecha} />
          </label>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={cargar} className={BTN_SEC}><IoRefreshOutline /> Actualizar</button>
          <button type="button" onClick={bajarExcel} disabled={!filtrados.length} className={BTN_SEC}><IoDownloadOutline /> Excel</button>
        </div>
      </div>

      {errCarga ? (
        <p role="alert" className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">{errCarga}</p>
      ) : cargando ? (
        <p className="text-sm text-slate-500 bg-white border border-slate-200 rounded-xl px-4 py-10 text-center">Cargando registros...</p>
      ) : !filtrados.length ? (
        <div className="bg-white border border-slate-200 rounded-xl px-4 py-10 text-center">
          <p className="text-sm font-medium text-slate-800">Sin préstamos</p>
          <p className="text-xs text-slate-500 mt-1">{hayFiltro ? 'Prueba con otros filtros' : 'Usa "Nuevo préstamo" para llenar el primer formato'}</p>
        </div>
      ) : (
        <>
          <p className="text-xs text-slate-500">{filtrados.length} registro{filtrados.length !== 1 ? 's' : ''}</p>
          <Tabla cols={COLS} filas={filtrados} onFila={r => { setErrDetalle(''); setSeleccion(r); }} />
        </>
      )}

      {/* ── Formulario ── */}
      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 px-4 py-6">
          <div role="dialog" aria-modal="true" aria-label={editando ? 'Editar préstamo' : 'Nuevo préstamo'}
            className="bg-white rounded-2xl w-full max-w-2xl flex flex-col max-h-[92vh] modal-enter">
            <CabeceraModal titulo={editando ? 'Editar préstamo' : 'Nuevo préstamo'} detalle="Formato INFO-DG-FOR-16" onCerrar={() => setModal(false)} />
            <Pasos pasos={PASOS} actual={paso} onIr={irA} />

            <form onSubmit={guardar} className="flex flex-col flex-1 overflow-hidden">
              <div className="flex-1 overflow-y-auto px-6 py-5">
                {paso === 'solicitante' && (
                  <>
                    <SeccionH titulo="Solicitud" />
                    <Selector label="Equipo solicitado" value={form.solicitud} onChange={set('solicitud')} opciones={EQUIPOS} />
                    <SeccionH titulo="Identificación del solicitante" />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
                      <Campo label="Código de colaborador" value={form.codigo_colaborador} onChange={set('codigo_colaborador')} />
                      <Campo label="Nombre del colaborador" value={form.nombre_colaborador} onChange={set('nombre_colaborador')} />
                      <Campo label="Puesto" value={form.puesto} onChange={set('puesto')} />
                      <Campo label="Área o departamento" value={form.area} onChange={set('area')} />
                      <Campo label="Empresa" value={form.empresa} onChange={set('empresa')} sugerencias={empresas} />
                      <Campo label="Lugar de trabajo" value={form.lugar_trabajo} onChange={set('lugar_trabajo')} sugerencias={ubicaciones} />
                      <Campo label="Correo electrónico (opcional)" inputMode="email" value={form.correo} onChange={set('correo')} />
                      <Campo label="Jefe inmediato" value={form.jefe_inmediato} onChange={set('jefe_inmediato')} />
                    </div>
                  </>
                )}

                {paso === 'prestamo' && (
                  <>
                    <SeccionH titulo="Motivo de la solicitud" />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
                      <Selector label="Motivo de préstamo" value={form.motivo} onChange={set('motivo')} opciones={MOTIVOS} />
                      <Campo label="Ticket (opcional)" value={form.ticket} onChange={set('ticket')} />
                    </div>
                    <Campo label="Observaciones (opcional)" multiline value={form.observaciones} onChange={set('observaciones')} placeholder="Accesorios entregados, estado del equipo..." />
                    <SeccionH titulo="Préstamo de equipo" />
                    <Campo label="Código de activo (opcional)" value={form.codigo_activo} onChange={v => set('codigo_activo')(v.replace(/\D/g, ''))} inputMode="numeric" placeholder="Solo números, se busca en inventario" />
                    {inv && (
                      <p className="bg-indigo-50 border border-indigo-200 rounded-xl px-3 py-2 mb-3 text-sm text-slate-700">
                        En inventario: <span className="font-medium">{describirActivo(inv) || inv.activo}</span>
                        {inv.estado && `, estado ${inv.estado}`}
                      </p>
                    )}
                    {inv === false && <p className="text-xs text-amber-700 -mt-1 mb-3">Ese código no está en el inventario de cómputo. Puedes guardar igual.</p>}
                    {yaPrestado && <p className="text-xs text-amber-700 -mt-1 mb-3">Ese equipo figura prestado a {yaPrestado.nombre_colaborador} y sin devolver.</p>}
                    <Campo label="Técnico que entrega" value={form.tecnico_entrega} onChange={set('tecnico_entrega')} />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
                      <Campo label="Fecha de entrega" type="date" value={form.fecha_entrega} onChange={set('fecha_entrega')} />
                      <Campo label="Fecha de devolución" type="date" value={form.fecha_devolucion} onChange={set('fecha_devolucion')} />
                    </div>
                  </>
                )}

                {paso === 'firmas' && (
                  <>
                    <p className="text-xs text-slate-500 mb-3">Puedes guardar sin firmas y agregarlas después con Editar.</p>
                    <div role="radiogroup" aria-label="Quién firma" className="grid grid-cols-3 gap-1.5 mb-4">
                      {FIRMANTES.map(({ key, label }) => (
                        <button key={key} type="button" role="radio" aria-checked={firmante === key} onClick={() => setFirmante(key)}
                          className={`flex items-center justify-center gap-1.5 px-2 py-2 border rounded-xl text-sm ${firmante === key ? 'border-indigo-600 bg-indigo-50 text-indigo-700 font-medium' : 'border-slate-300 text-slate-700 hover:bg-slate-50'}`}>
                          {label}{firmas[key]?.firma && <IoCheckmarkCircle aria-label="firmado" className="text-emerald-600 shrink-0" />}
                        </button>
                      ))}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
                      <Campo label="Nombre" value={firma.nombre || ''} onChange={v => cambiarFirma({ nombre: v })} />
                      <Campo label="Fecha" type="date" value={firma.fecha || ''} onChange={v => cambiarFirma({ fecha: v })} />
                    </div>
                    <FirmaCanvas key={firmante} firma={firma.firma || null}
                      onChange={v => cambiarFirma({ firma: v, fecha: v ? firma.fecha || hoyISO() : '' })} />
                  </>
                )}
              </div>

              {errModal && <p role="alert" className="mx-6 mb-3 text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-1.5">{errModal}</p>}

              <div className="flex gap-3 px-6 py-3 border-t border-slate-200 bg-slate-50 rounded-b-2xl">
                <button type="button" onClick={() => (indice === 0 ? setModal(false) : irA(PASOS[indice - 1].key))} className={`${BTN_SEC} flex-1`}>
                  {indice === 0 ? 'Cancelar' : 'Anterior'}
                </button>
                <button type="submit" disabled={guardando} className={`${BTN_PRI} flex-1`}>
                  {indice < PASOS.length - 1 ? 'Siguiente' : guardando ? 'Guardando...' : editando ? 'Guardar cambios' : 'Guardar préstamo'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {seleccion && (
        <ModalDetalle r={seleccion} onCerrar={() => setSeleccion(null)} onEditar={abrir}
          onPDF={r => accion('No se pudo generar el PDF', () => descargarPdfPrestamo(r))}
          onEstado={cambiarEstado} onEliminar={eliminar} ocupado={ocupado} error={errDetalle}
          puedeEliminar={perfil?.rol === 'supervisor' || (!!perfil && seleccion.tecnico_id === perfil.id)} />
      )}
    </div>
  );
}
