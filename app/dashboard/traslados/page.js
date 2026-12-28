'use client';
// Traslado o cambio de responsable de activos fijos — formato GCTS-F-1083.
import { useEffect, useState } from 'react';
import { IoAddOutline, IoCheckmarkCircle, IoCreateOutline, IoDownloadOutline, IoRefreshOutline, IoSearchOutline, IoTrashOutline } from 'react-icons/io5';
import { supabase } from '../../../lib/supabase';
import { sanitizarObjeto } from '../../../lib/sanitizar';
import { fechaCorta, hoyISO } from '../../../lib/eliminacion';
import { descargarPdfTraslado } from '../../../lib/generarPdfTraslado';
import {
  ESTADOS, FIRMANTES, MOTIVOS_RESPONSABLE, TONO_ESTADO, UBICACIONES, VACIO,
  describirActivo, estadoPorFirmas, filaDesdeForm, firmasHechas, primeraFalta, textoMotivo, textoUbicacion,
} from '../../../lib/traslados';
import { Encabezado, Estado, Metricas, Tabla } from '../../components/Consola';
import { enListado, numeroDeEmpresa, numerosDeEmpresa, useCatalogos } from '../../../lib/catalogos';
import { Campo, CampoListado, FirmaCanvas, SeccionH, Selector } from '../../components/Formulario';
import { BTN_BORRAR, BTN_PRI, BTN_SEC, CabeceraModal, Dato, Pasos } from '../../components/Ventana';

const TABLA = 'traslados_activos';
const PASOS = [
  { key: 'activo',       label: 'Activo y motivo' },
  { key: 'responsables', label: 'Entrega y recibe' },
  { key: 'firmas',       label: 'Autorizaciones' },
];

const COLS = [
  { t: 'Fecha',    v: r => r.fecha, c: r => fechaCorta(r.fecha), cls: 'font-mono whitespace-nowrap' },
  { t: 'Activo',   v: r => r.codigo_activo, cls: 'font-mono whitespace-nowrap' },
  { t: 'Descripción', v: r => r.descripcion, oculta: 'hidden xl:table-cell' },
  { t: 'Entrega',  v: r => r.entrega_nombre },
  { t: 'Recibe',   v: r => r.recibe_nombre, cls: 'font-medium' },
  { t: 'Motivo',   v: r => textoMotivo(r), oculta: 'hidden lg:table-cell' },
  { t: 'Firmas',   v: r => firmasHechas(r.firmas), c: r => `${firmasHechas(r.firmas)}/${FIRMANTES.length}`, cls: 'font-mono', oculta: 'hidden md:table-cell' },
  { t: 'Estado',   v: r => r.estado, c: r => <Estado texto={r.estado} tono={TONO_ESTADO[r.estado]} /> },
];

function ModalDetalle({ r, onCerrar, onEditar, onPDF, onEstado, onEliminar, puedeEliminar, ocupado, error }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50" onClick={onCerrar}>
      <div role="dialog" aria-modal="true" aria-label="Detalle de traslado" onClick={e => e.stopPropagation()}
        className="bg-white rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col modal-enter">
        <CabeceraModal titulo={`Activo ${r.codigo_activo}`} detalle={`${fechaCorta(r.fecha)}, ${r.descripcion}`} onCerrar={onCerrar} />

        <div className="flex-1 overflow-y-auto px-6 py-4">
          <div className="mb-3"><Estado texto={r.estado} tono={TONO_ESTADO[r.estado]} /></div>

          <SeccionH titulo="Activo y motivo" />
          <dl className="grid grid-cols-2 gap-2 mb-4">
            <Dato l="Compañía" v={r.compania} />
            <Dato l="No. de compañía" v={r.no_compania} mono />
            <Dato l="Cambio de responsable" v={r.motivo_responsable} />
            <Dato l="Cambio de ubicación" v={textoUbicacion(r)} />
          </dl>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
            {[['Entrega', 'entrega'], ['Recibe', 'recibe']].map(([titulo, k]) => (
              <div key={k}>
                <SeccionH titulo={titulo} />
                <dl className="grid grid-cols-2 gap-2 mb-4">
                  <Dato l="Responsable" v={r[`${k}_nombre`]} ancho />
                  <Dato l="Código" v={r[`${k}_codigo`]} mono />
                  <Dato l="Código de unidad" v={r[`${k}_codigo_unidad`]} mono />
                  <Dato l="Unidad de negocio" v={r[`${k}_unidad`]} ancho />
                </dl>
              </div>
            ))}
          </div>

          <SeccionH titulo="Autorizaciones" />
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {FIRMANTES.map(({ key, titulo, puesto }) => (
              <div key={key} className="bg-slate-50 rounded-xl p-3 min-w-0">
                <dt className="text-xs text-slate-500 mb-0.5">{titulo}</dt>
                <dd className="text-sm font-medium text-slate-800 break-words">{r[key] || '—'}</dd>
                {r[puesto] && <dd className="text-xs text-slate-500 break-words">{r[puesto]}</dd>}
                <dd className="mt-2">
                  {r.firmas?.[key]
                    ? <img src={r.firmas[key]} alt={`Firma: ${titulo}`} className="w-full h-20 object-contain bg-white border border-slate-200 rounded-lg" />
                    : <p className="text-xs text-amber-700">Sin firma</p>}
                </dd>
              </div>
            ))}
          </dl>
          {r.tecnico_nombre && <p className="text-xs text-slate-500 mt-3">Registrado por {r.tecnico_nombre}</p>}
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

export default function TrasladosPage() {
  const [registros, setRegistros] = useState([]);
  const [cargando,  setCargando]  = useState(true);
  const [errCarga,  setErrCarga]  = useState('');
  const [perfil,    setPerfil]    = useState(null);
  const { empresas, nombresEmpresas } = useCatalogos();

  const [busqueda,     setBusqueda]     = useState('');
  const [filtroEstado, setFiltroEstado] = useState('');
  const [desde,        setDesde]        = useState('');
  const [hasta,        setHasta]        = useState('');

  const [modal,     setModal]     = useState(false);
  const [editando,  setEditando]  = useState(null);
  const [paso,      setPaso]      = useState(PASOS[0].key);
  const [form,      setForm]      = useState(VACIO);
  const [firmas,    setFirmas]    = useState({});
  const [firmante,  setFirmante]  = useState(FIRMANTES[0].key);
  const [inv,       setInv]       = useState(null);
  const [guardando, setGuardando] = useState(false);
  const [errModal,  setErrModal]  = useState('');

  const [seleccion,  setSeleccion]  = useState(null);
  const [ocupado,    setOcupado]    = useState(false);
  const [errDetalle, setErrDetalle] = useState('');

  const set = campo => valor => setForm(f => ({ ...f, [campo]: valor }));

  async function cargar() {
    setCargando(true);
    const { data, error } = await supabase.from(TABLA).select('*').order('created_at', { ascending: false });
    // 42P01 / PGRST205: la tabla todavía no existe en Supabase
    setErrCarga(!error ? '' : ['42P01', 'PGRST205'].includes(error.code)
      ? 'Falta crear la tabla de este módulo en Supabase (supabase/traslados_activos.sql).'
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
      await cargar();
    }
    init();
  }, []);

  // Busca el activo en inventario mientras se escribe el código
  useEffect(() => {
    const codigo = form.codigo_activo.trim();
    let vigente = true;
    const espera = setTimeout(async () => {
      if (!modal || !codigo) { setInv(null); return; }
      const { data } = await supabase.from('inventario').select('activo,tipo,marca,modelo,serie,empresa,responsable_activo')
        .eq('activo', codigo).limit(1).maybeSingle();
      if (vigente) setInv(data || null);
    }, 500);
    return () => { vigente = false; clearTimeout(espera); };
  }, [form.codigo_activo, modal]);

  // El No. de compañía es el que está registrado con ella
  function elegirCompania(compania) {
    setForm(f => ({ ...f, compania, ...(empresas.length && { no_compania: numeroDeEmpresa(empresas, compania) }) }));
  }

  function autocompletar() {
    const compania = empresas.length ? enListado(nombresEmpresas, inv.empresa) : inv.empresa;
    if (compania) elegirCompania(compania);
    setForm(f => ({
      ...f,
      descripcion:    describirActivo(inv) || f.descripcion,
      entrega_nombre: inv.responsable_activo || f.entrega_nombre,
    }));
    setInv(null);
  }

  function abrir(r) {
    setSeleccion(null);
    setEditando(r);
    setForm(r
      ? Object.fromEntries(Object.keys(VACIO).map(k => [k, r[k] ?? '']))
      : { ...VACIO, fecha: hoyISO() });
    setFirmas(r?.firmas || {});
    setFirmante(FIRMANTES[0].key);
    setInv(null); setErrModal(''); setPaso(PASOS[0].key); setModal(true);
  }

  async function guardar(e) {
    e.preventDefault();
    // Enter en un paso intermedio avanza; solo el último paso guarda
    const i = PASOS.findIndex(p => p.key === paso);
    if (i < PASOS.length - 1) { setErrModal(''); setPaso(PASOS[i + 1].key); return; }

    const falta = primeraFalta(form);
    if (falta) { setErrModal(falta[0]); setPaso(PASOS[falta[1]].key); return; }
    setErrModal('');
    setGuardando(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Tu sesión expiró, inicia sesión de nuevo');

      // Las firmas van sin sanitizar: son imágenes data:
      const fila = { ...filaDesdeForm(sanitizarObjeto(form)), firmas };
      const estado = estadoPorFirmas(firmas, editando?.firmas);
      if (estado) fila.estado = estado;

      const { error } = editando
        ? await supabase.from(TABLA).update(fila).eq('id', editando.id)
        : await supabase.from(TABLA).insert({ ...fila, tecnico_id: user.id, tecnico_nombre: perfil?.nombre || '' });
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
    const { error } = await supabase.from(TABLA).update({ estado }).eq('id', id);
    if (error) throw error;
    setRegistros(prev => prev.map(r => (r.id === id ? { ...r, estado } : r)));
    setSeleccion(prev => (prev?.id === id ? { ...prev, estado } : prev));
  });

  function eliminar(r) {
    if (!confirm(`¿Eliminar el traslado del activo ${r.codigo_activo}? Esta acción no se puede deshacer.`)) return;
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
      'Fecha': fechaCorta(r.fecha), 'Código de activo': r.codigo_activo, 'Descripción': r.descripcion,
      'Compañía': r.compania, 'No. de compañía': r.no_compania,
      'Cambio de responsable': r.motivo_responsable, 'Cambio de ubicación': r.ubicacion, 'Tiempo de préstamo': r.tiempo_prestamo,
      'Entrega': r.entrega_nombre, 'Código (entrega)': r.entrega_codigo, 'Unidad (entrega)': r.entrega_unidad, 'Código de unidad (entrega)': r.entrega_codigo_unidad,
      'Recibe': r.recibe_nombre, 'Código (recibe)': r.recibe_codigo, 'Unidad (recibe)': r.recibe_unidad, 'Código de unidad (recibe)': r.recibe_codigo_unidad,
      'Autoriza envío': r.envia_autoriza, 'Gestor que envía': r.envia_gestor, 'Autoriza recibo': r.recibe_autoriza, 'Gestor que recibe': r.recibe_gestor,
      'Firmas': `${firmasHechas(r.firmas)} de ${FIRMANTES.length}`, 'Estado': r.estado, 'Registrado por': r.tecnico_nombre,
    })));
    hoja['!cols'] = [12, 16, 40, 28, 16, 26, 20, 20, 28, 16, 24, 24, 28, 16, 24, 24, 26, 26, 26, 26, 10, 20, 24].map(wch => ({ wch }));
    const libro = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(libro, hoja, 'Traslados');
    XLSX.writeFile(libro, `Traslados_activos_${hoyISO()}.xlsx`);
  }

  const q         = busqueda.trim().toLowerCase();
  const filtrados = registros.filter(r =>
    (!q || [r.codigo_activo, r.descripcion, r.compania, r.entrega_nombre, r.entrega_codigo, r.recibe_nombre, r.recibe_codigo, r.entrega_unidad, r.recibe_unidad]
      .some(v => (v || '').toLowerCase().includes(q))) &&
    (!filtroEstado || r.estado === filtroEstado) &&
    (!desde || r.fecha >= desde) && (!hasta || r.fecha <= hasta));

  const indice    = PASOS.findIndex(p => p.key === paso);
  const hayFiltro = q || filtroEstado || desde || hasta;
  const contar    = estado => registros.filter(r => r.estado === estado).length;
  const actual    = FIRMANTES.find(f => f.key === firmante);
  const clsFecha  = 'flex-1 min-w-0 border border-slate-300 rounded-xl px-2 py-1.5 text-sm bg-white text-slate-700';

  return (
    <div className="p-4 sm:p-5 space-y-3">
      <Encabezado titulo="Traslado de Activos" detalle="Traslados o cambios de responsables de activos fijos, formato GCTS-F-1083">
        <button type="button" onClick={() => abrir(null)} className={BTN_PRI}><IoAddOutline className="text-base" /> Nuevo traslado</button>
      </Encabezado>

      {!cargando && !errCarga && (
        <Metricas items={[
          { l: 'Total', v: registros.length },
          { l: 'Pendientes de firmar', v: contar('Pendiente de firmar'), tono: 'aviso' },
          { l: 'Firmados', v: contar('Firmado'), tono: 'ok' },
        ]} />
      )}

      {/* ── Filtros ── */}
      <div className="flex flex-col lg:flex-row lg:flex-wrap lg:items-center gap-2">
        <div className="relative flex-1 lg:min-w-[220px]">
          <IoSearchOutline aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input type="text" value={busqueda} onChange={e => setBusqueda(e.target.value)}
            placeholder="Buscar por activo, responsable, compañía..." aria-label="Buscar"
            className="w-full pl-9 pr-3 py-1.5 border border-slate-300 rounded-xl text-sm bg-white placeholder-slate-400 focus:border-indigo-500 focus:outline-none" />
        </div>
        <select value={filtroEstado} onChange={e => setFiltroEstado(e.target.value)} aria-label="Filtrar por estado"
          className="border border-slate-300 rounded-xl px-3 py-1.5 text-sm bg-white text-slate-700">
          <option value="">Todo estado</option>
          {ESTADOS.map(e => <option key={e}>{e}</option>)}
        </select>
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
          <p className="text-sm font-medium text-slate-800">Sin traslados</p>
          <p className="text-xs text-slate-500 mt-1">{hayFiltro ? 'Prueba con otros filtros' : 'Usa "Nuevo traslado" para llenar el primer formato'}</p>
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
          <div role="dialog" aria-modal="true" aria-label={editando ? 'Editar traslado' : 'Nuevo traslado'}
            className="bg-white rounded-2xl w-full max-w-2xl flex flex-col max-h-[92vh] modal-enter">
            <CabeceraModal titulo={editando ? 'Editar traslado' : 'Nuevo traslado'} detalle="Formato GCTS-F-1083" onCerrar={() => setModal(false)} />
            <Pasos pasos={PASOS} actual={paso} onIr={setPaso} />

            <form onSubmit={guardar} className="flex flex-col flex-1 overflow-hidden">
              <div className="flex-1 overflow-y-auto px-6 py-5">
                {paso === 'activo' && (
                  <>
                    <SeccionH titulo="Datos del activo" />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
                      <Campo label="Código de activo" value={form.codigo_activo} onChange={v => set('codigo_activo')(v.replace(/\D/g, ''))} inputMode="numeric" placeholder="Solo números, se busca en inventario" />
                      <Campo label="Fecha de transacción" type="date" value={form.fecha} onChange={set('fecha')} />
                    </div>
                    {inv && (
                      <div className="flex flex-wrap items-center gap-2 bg-indigo-50 border border-indigo-200 rounded-xl px-3 py-2 mb-3">
                        <p className="flex-1 min-w-[200px] text-sm text-slate-700">
                          En inventario: <span className="font-medium">{describirActivo(inv)}</span>
                          {inv.responsable_activo && `, a cargo de ${inv.responsable_activo}`}
                        </p>
                        <button type="button" onClick={autocompletar} className={BTN_PRI}>Autocompletar</button>
                        <button type="button" onClick={() => setInv(null)} className={BTN_SEC}>Ignorar</button>
                      </div>
                    )}
                    <Campo label="Descripción" value={form.descripcion} onChange={set('descripcion')} placeholder="Tipo, marca, modelo y serie" />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
                      <CampoListado label="Nombre de la compañía" value={form.compania} onChange={elegirCompania} opciones={nombresEmpresas} />
                      <CampoListado label="No. de compañía" value={form.no_compania} onChange={set('no_compania')} libre={!empresas.length}
                        opciones={numerosDeEmpresa(empresas, form.compania)} ayuda={form.compania ? 'Elige el número de la compañía' : 'Se llena al elegir la compañía'} />
                    </div>
                    <SeccionH titulo="Motivo del cambio" />
                    <p className="text-xs text-slate-500 mb-3">Llena uno de los dos, o ambos si cambian el responsable y la ubicación.</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
                      <Selector label="Cambio de responsable" value={form.motivo_responsable} onChange={set('motivo_responsable')} opciones={MOTIVOS_RESPONSABLE} />
                      <Selector label="Cambio de ubicación" value={form.ubicacion} onChange={set('ubicacion')} opciones={UBICACIONES} />
                    </div>
                    {form.ubicacion === 'Temporal' && (
                      <Campo label="Tiempo de préstamo" value={form.tiempo_prestamo} onChange={set('tiempo_prestamo')} placeholder="Ejemplo: 3 meses" />
                    )}
                  </>
                )}

                {paso === 'responsables' && [['Entrega', 'entrega', 'Responsable anterior', ' (opcional)'], ['Recibe', 'recibe', 'Nuevo responsable', '']].map(([titulo, k, nombre, opcional]) => (
                  <div key={k}>
                    <SeccionH titulo={titulo} />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
                      <Campo label={nombre} value={form[`${k}_nombre`]} onChange={set(`${k}_nombre`)} />
                      <Campo label={`Código de colaborador${opcional}`} value={form[`${k}_codigo`]} onChange={set(`${k}_codigo`)} />
                      <Campo label="Unidad de negocio (opcional)" value={form[`${k}_unidad`]} onChange={set(`${k}_unidad`)} />
                      <Campo label="Código de unidad (opcional)" value={form[`${k}_codigo_unidad`]} onChange={set(`${k}_codigo_unidad`)} />
                    </div>
                  </div>
                ))}

                {paso === 'firmas' && (
                  <>
                    <p className="text-xs text-slate-500 mb-3">
                      Solo pueden autorizar administradores o gerentes de área, jefes de oficina y jefes de talleres. Puedes guardar sin firmas y agregarlas después con Editar.
                    </p>
                    <div role="radiogroup" aria-label="Quién firma" className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 mb-4">
                      {FIRMANTES.map(({ key, label }) => (
                        <button key={key} type="button" role="radio" aria-checked={firmante === key} onClick={() => setFirmante(key)}
                          className={`flex items-center justify-center gap-1 px-1.5 py-2 border rounded-xl text-[13px] ${firmante === key ? 'border-indigo-600 bg-indigo-50 text-indigo-700 font-medium' : 'border-slate-300 text-slate-700 hover:bg-slate-50'}`}>
                          {label}{firmas[key] && <IoCheckmarkCircle aria-label="firmado" className="text-emerald-600 shrink-0" />}
                        </button>
                      ))}
                    </div>
                    <SeccionH titulo={actual.titulo} />
                    <div className={`grid grid-cols-1 gap-x-4 ${actual.puesto ? 'sm:grid-cols-2' : ''}`}>
                      <Campo label="Nombre" value={form[firmante]} onChange={set(firmante)} />
                      {actual.puesto && <Campo label="Puesto" value={form[actual.puesto]} onChange={set(actual.puesto)} />}
                    </div>
                    <FirmaCanvas key={firmante} firma={firmas[firmante] || null} onChange={v => setFirmas(f => ({ ...f, [firmante]: v }))} />
                  </>
                )}
              </div>

              {errModal && <p role="alert" className="mx-6 mb-3 text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-1.5">{errModal}</p>}

              <div className="flex gap-3 px-6 py-3 border-t border-slate-200 bg-slate-50 rounded-b-2xl">
                <button type="button" onClick={() => (indice === 0 ? setModal(false) : setPaso(PASOS[indice - 1].key))} className={`${BTN_SEC} flex-1`}>
                  {indice === 0 ? 'Cancelar' : 'Anterior'}
                </button>
                <button type="submit" disabled={guardando} className={`${BTN_PRI} flex-1`}>
                  {indice < PASOS.length - 1 ? 'Siguiente' : guardando ? 'Guardando...' : editando ? 'Guardar cambios' : 'Guardar traslado'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {seleccion && (
        <ModalDetalle r={seleccion} onCerrar={() => setSeleccion(null)} onEditar={abrir}
          onPDF={r => accion('No se pudo generar el PDF', () => descargarPdfTraslado(r))}
          onEstado={cambiarEstado} onEliminar={eliminar} ocupado={ocupado} error={errDetalle}
          puedeEliminar={perfil?.rol === 'supervisor' || (!!perfil && seleccion.tecnico_id === perfil.id)} />
      )}
    </div>
  );
}
