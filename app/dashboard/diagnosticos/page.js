'use client';
// Diagnóstico técnico para equipos de cómputo — formato GCTS-F-726.
import { useEffect, useState } from 'react';
import { IoAddOutline, IoCheckmarkCircle, IoCreateOutline, IoDownloadOutline, IoRefreshOutline, IoSearchOutline, IoTrashOutline } from 'react-icons/io5';
import { supabase } from '../../../lib/supabase';
import { sanitizarObjeto } from '../../../lib/sanitizar';
import { fechaCorta, hoyISO } from '../../../lib/eliminacion';
import { descargarPdfDiagnostico } from '../../../lib/generarPdfDiagnostico';
import {
  ESTADOS, FIRMANTES, RENGLONES, TEXTOS, TONO_ESTADO, VACIO,
  cambiarCampo, conInventario, estadoPorFirmas, filaDesdeForm, firmasHechas, primeraFalta,
} from '../../../lib/diagnosticos';
import { describirActivo } from '../../../lib/traslados';
import { Encabezado, Estado, Metricas, Tabla } from '../../components/Consola';
import { fichaConListados, useCatalogos } from '../../../lib/catalogos';
import { Campo, CampoListado, CampoRenglones, FirmaCanvas, SeccionH } from '../../components/Formulario';
import { BTN_BORRAR, BTN_PRI, BTN_SEC, CabeceraModal, Dato, Pasos } from '../../components/Ventana';

const TABLA = 'diagnosticos_tecnicos';
const PASOS = [
  { key: 'equipo',      label: 'Equipo' },
  { key: 'usuario',     label: 'Usuario' },
  { key: 'diagnostico', label: 'Diagnóstico' },
  { key: 'firmas',      label: 'Firmas' },
];

const COLS = [
  { t: 'Fecha',    v: r => r.fecha, c: r => fechaCorta(r.fecha), cls: 'font-mono whitespace-nowrap' },
  { t: 'Activo',   v: r => r.codigo_activo, cls: 'font-mono whitespace-nowrap' },
  { t: 'Equipo',   v: r => [r.equipo, r.marca_modelo].join(' '), cls: 'font-medium' },
  { t: 'Usuario',  v: r => r.nombre },
  { t: 'Empresa',  v: r => r.empresa, oculta: 'hidden xl:table-cell' },
  { t: 'Falla',    v: r => r.descripcion_falla, c: r => <span className="line-clamp-2">{r.descripcion_falla}</span>, oculta: 'hidden lg:table-cell' },
  { t: 'Firmas',   v: r => firmasHechas(r.firmas), c: r => `${firmasHechas(r.firmas)}/${FIRMANTES.length}`, cls: 'font-mono', oculta: 'hidden md:table-cell' },
  { t: 'Estado',   v: r => r.estado, c: r => <Estado texto={r.estado} tono={TONO_ESTADO[r.estado]} /> },
];

function ModalDetalle({ r, onCerrar, onEditar, onPDF, onEstado, onEliminar, puedeEliminar, ocupado, error }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50" onClick={onCerrar}>
      <div role="dialog" aria-modal="true" aria-label="Detalle de diagnóstico" onClick={e => e.stopPropagation()}
        className="bg-white rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col modal-enter">
        <CabeceraModal titulo={`Activo ${r.codigo_activo}`} detalle={`${fechaCorta(r.fecha)}, ${r.equipo} ${r.marca_modelo}`} onCerrar={onCerrar} />

        <div className="flex-1 overflow-y-auto px-6 py-4">
          <div className="mb-3"><Estado texto={r.estado} tono={TONO_ESTADO[r.estado]} /></div>

          <SeccionH titulo="Equipo" />
          <dl className="grid grid-cols-2 gap-2 mb-4">
            <Dato l="Procesador" v={r.procesador} />
            <Dato l="Memoria RAM" v={r.memoria_ram} />
            <Dato l="Tarjeta madre" v={r.tarjeta_madre} />
            <Dato l="Sistema operativo" v={r.sistema_operativo} />
            <Dato l="Disco duro usado" v={r.disco_usado} />
            <Dato l="Disco duro libre" v={r.disco_libre} />
          </dl>

          <SeccionH titulo="Usuario responsable" />
          <dl className="grid grid-cols-2 gap-2 mb-4">
            <Dato l="Nombre" v={r.nombre} />
            <Dato l="Código del empleado" v={r.codigo_empleado} mono />
            <Dato l="Empresa" v={r.empresa} />
            <Dato l="Puesto" v={r.puesto} />
            <Dato l="Área" v={r.area} ancho />
          </dl>

          <SeccionH titulo="Diagnóstico" />
          <dl className="grid grid-cols-2 gap-2 mb-4 whitespace-pre-line">
            <Dato l="Descripción de la falla" v={r.descripcion_falla} ancho />
            <Dato l="Causa de la falla" v={r.causa_falla} ancho />
            <Dato l="Solución" v={r.solucion} ancho />
            <Dato l="Observaciones" v={r.observaciones} ancho />
          </dl>

          <SeccionH titulo="Firmas" />
          <dl className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {FIRMANTES.map(({ key, titulo }) => (
              <div key={key} className="bg-slate-50 rounded-xl p-3 min-w-0">
                <dt className="text-xs text-slate-500 mb-0.5">{titulo}</dt>
                <dd className="text-sm font-medium text-slate-800 break-words">{r[key] || '—'}</dd>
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

export default function DiagnosticosPage() {
  const [registros, setRegistros] = useState([]);
  const [cargando,  setCargando]  = useState(true);
  const [errCarga,  setErrCarga]  = useState('');
  const [perfil,    setPerfil]    = useState(null);
  const listas = useCatalogos();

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

  const set = campo => valor => setForm(f => cambiarCampo(f, campo, valor));

  async function cargar() {
    setCargando(true);
    const { data, error } = await supabase.from(TABLA).select('*').order('created_at', { ascending: false });
    // 42P01 / PGRST205: la tabla todavía no existe en Supabase
    setErrCarga(!error ? '' : ['42P01', 'PGRST205'].includes(error.code)
      ? 'Falta crear la tabla de este módulo en Supabase (supabase/diagnosticos_tecnicos.sql).'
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
      const { data } = await supabase.from('inventario').select('activo,tipo,marca,modelo,serie,empresa,responsable_activo,familia,frec,ram')
        .eq('activo', codigo).limit(1).maybeSingle();
      if (vigente) setInv(data || null);
    }, 500);
    return () => { vigente = false; clearTimeout(espera); };
  }, [form.codigo_activo, modal]);

  function autocompletar() {
    setForm(f => conInventario(f, fichaConListados(inv, listas)));
    setInv(null);
  }

  function abrir(r) {
    setSeleccion(null);
    setEditando(r);
    setForm(r
      ? Object.fromEntries(Object.keys(VACIO).map(k => [k, r[k] ?? '']))
      : { ...VACIO, fecha: hoyISO(), evaluador: perfil?.nombre || '' });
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
      const fila = { ...filaDesdeForm(form, sanitizarObjeto), firmas };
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
    if (!confirm(`¿Eliminar el diagnóstico del activo ${r.codigo_activo}? Esta acción no se puede deshacer.`)) return;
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
      'Fecha': fechaCorta(r.fecha), 'Código de activo': r.codigo_activo, 'Equipo': r.equipo, 'Marca y modelo': r.marca_modelo,
      'Procesador': r.procesador, 'Memoria RAM': r.memoria_ram, 'Tarjeta madre': r.tarjeta_madre, 'Sistema operativo': r.sistema_operativo,
      'Disco usado': r.disco_usado, 'Disco libre': r.disco_libre,
      'Usuario': r.nombre, 'Código del empleado': r.codigo_empleado, 'Empresa': r.empresa, 'Puesto': r.puesto, 'Área': r.area,
      'Descripción de la falla': r.descripcion_falla, 'Causa de la falla': r.causa_falla, 'Solución': r.solucion, 'Observaciones': r.observaciones,
      'Evaluador técnico': r.evaluador, 'Responsable del AF': r.responsable, 'Gestor de activos fijos': r.gestor,
      'Firmas': `${firmasHechas(r.firmas)} de ${FIRMANTES.length}`, 'Estado': r.estado, 'Registrado por': r.tecnico_nombre,
    })));
    hoja['!cols'] = [12, 16, 18, 26, 24, 16, 20, 22, 14, 14, 28, 20, 28, 22, 24, 50, 50, 50, 50, 26, 26, 26, 10, 20, 24].map(wch => ({ wch }));
    const libro = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(libro, hoja, 'Diagnósticos');
    XLSX.writeFile(libro, `Diagnosticos_tecnicos_${hoyISO()}.xlsx`);
  }

  const q         = busqueda.trim().toLowerCase();
  const filtrados = registros.filter(r =>
    (!q || [r.codigo_activo, r.equipo, r.marca_modelo, r.nombre, r.codigo_empleado, r.empresa, r.area, r.descripcion_falla, r.causa_falla, r.evaluador]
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
      <Encabezado titulo="Diagnóstico Técnico" detalle="Diagnóstico técnico para equipos de cómputo, formato GCTS-F-726">
        <button type="button" onClick={() => abrir(null)} className={BTN_PRI}><IoAddOutline className="text-base" /> Nuevo diagnóstico</button>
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
            placeholder="Buscar por activo, equipo, usuario, falla..." aria-label="Buscar"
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
          <p className="text-sm font-medium text-slate-800">Sin diagnósticos</p>
          <p className="text-xs text-slate-500 mt-1">{hayFiltro ? 'Prueba con otros filtros' : 'Usa "Nuevo diagnóstico" para llenar el primer formato'}</p>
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
          <div role="dialog" aria-modal="true" aria-label={editando ? 'Editar diagnóstico' : 'Nuevo diagnóstico'}
            className="bg-white rounded-2xl w-full max-w-2xl flex flex-col max-h-[92vh] modal-enter">
            <CabeceraModal titulo={editando ? 'Editar diagnóstico' : 'Nuevo diagnóstico'} detalle="Formato GCTS-F-726" onCerrar={() => setModal(false)} />
            <Pasos pasos={PASOS} actual={paso} onIr={setPaso} />

            <form onSubmit={guardar} className="flex flex-col flex-1 overflow-hidden">
              <div className="flex-1 overflow-y-auto px-6 py-5">
                {paso === 'equipo' && (
                  <>
                    <SeccionH titulo="Descripción del equipo" />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
                      <Campo label="Código de activo" value={form.codigo_activo} onChange={v => set('codigo_activo')(v.replace(/\D/g, ''))} inputMode="numeric" placeholder="Solo números, se busca en inventario" />
                      <Campo label="Fecha" type="date" value={form.fecha} onChange={set('fecha')} />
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
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
                      <Campo label="Equipo (tipo)" value={form.equipo} onChange={set('equipo')} placeholder="Ejemplo: Laptop" />
                      <Campo label="Marca y modelo" value={form.marca_modelo} onChange={set('marca_modelo')} />
                    </div>
                    <SeccionH titulo="Detalle técnico" />
                    <p className="text-xs text-slate-500 mb-3">Opcional, por si el equipo no enciende o no aplica.</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
                      <Campo label="Procesador" value={form.procesador} onChange={set('procesador')} />
                      <Campo label="Memoria RAM" value={form.memoria_ram} onChange={set('memoria_ram')} placeholder="Ejemplo: 8 GB DDR4" />
                      <Campo label="Tarjeta madre" value={form.tarjeta_madre} onChange={set('tarjeta_madre')} />
                      <Campo label="Sistema operativo" value={form.sistema_operativo} onChange={set('sistema_operativo')} placeholder="Ejemplo: Windows 11 Pro" />
                      <Campo label="Disco duro usado" value={form.disco_usado} onChange={set('disco_usado')} placeholder="Ejemplo: 200 GB" />
                      <Campo label="Disco duro libre" value={form.disco_libre} onChange={set('disco_libre')} placeholder="Ejemplo: 300 GB" />
                    </div>
                  </>
                )}

                {paso === 'usuario' && (
                  <>
                    <SeccionH titulo="Usuario responsable del activo fijo" />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
                      <Campo label="Nombre" value={form.nombre} onChange={set('nombre')} />
                      <Campo label="Código del empleado" value={form.codigo_empleado} onChange={v => set('codigo_empleado')(v.replace(/\D/g, ''))} inputMode="numeric" />
                      <CampoListado label="Empresa" value={form.empresa} onChange={set('empresa')} opciones={listas.nombresEmpresas} />
                      <Campo label="Puesto (opcional)" value={form.puesto} onChange={set('puesto')} />
                    </div>
                    <CampoListado label="Área en donde labora" value={form.area} onChange={set('area')} opciones={listas.ubicaciones} />
                  </>
                )}

                {paso === 'diagnostico' && (
                  <>
                    <SeccionH titulo="Diagnóstico" />
                    {TEXTOS.map(({ key, label }) => (
                      <CampoRenglones key={key} label={label} value={form[key]} onChange={set(key)} limites={RENGLONES} />
                    ))}
                  </>
                )}

                {paso === 'firmas' && (
                  <>
                    <p className="text-xs text-slate-500 mb-3">
                      Puedes guardar sin firmas y agregarlas después con Editar.
                    </p>
                    <div role="radiogroup" aria-label="Quién firma" className="grid grid-cols-3 gap-1.5 mb-4">
                      {FIRMANTES.map(({ key, label }) => (
                        <button key={key} type="button" role="radio" aria-checked={firmante === key} onClick={() => setFirmante(key)}
                          className={`flex items-center justify-center gap-1 px-1.5 py-2 border rounded-xl text-[13px] ${firmante === key ? 'border-indigo-600 bg-indigo-50 text-indigo-700 font-medium' : 'border-slate-300 text-slate-700 hover:bg-slate-50'}`}>
                          {label}{firmas[key] && <IoCheckmarkCircle aria-label="firmado" className="text-emerald-600 shrink-0" />}
                        </button>
                      ))}
                    </div>
                    <SeccionH titulo={actual.titulo} />
                    <Campo label="Nombre" value={form[firmante]} onChange={set(firmante)} />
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
                  {indice < PASOS.length - 1 ? 'Siguiente' : guardando ? 'Guardando...' : editando ? 'Guardar cambios' : 'Guardar diagnóstico'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {seleccion && (
        <ModalDetalle r={seleccion} onCerrar={() => setSeleccion(null)} onEditar={abrir}
          onPDF={r => accion('No se pudo generar el PDF', () => descargarPdfDiagnostico(r))}
          onEstado={cambiarEstado} onEliminar={eliminar} ocupado={ocupado} error={errDetalle}
          puedeEliminar={perfil?.rol === 'supervisor' || (!!perfil && seleccion.tecnico_id === perfil.id)} />
      )}
    </div>
  );
}
