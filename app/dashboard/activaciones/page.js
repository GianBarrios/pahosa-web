'use client';
// Activación de Office: datos del equipo y del usuario, y las fotos de TeamViewer y de la autorización.
import { useEffect, useState } from 'react';
import { IoAddOutline, IoCreateOutline, IoDownloadOutline, IoRefreshOutline, IoSearchOutline, IoTrashOutline } from 'react-icons/io5';
import { supabase } from '../../../lib/supabase';
import { sanitizarObjeto } from '../../../lib/sanitizar';
import { fechaCorta, hoyISO } from '../../../lib/eliminacion';
import { descargarPdfActivacion } from '../../../lib/generarPdfActivacion';
import {
  COLUMNAS, ESTADOS, FOTOS, PRODUCTOS, SIN_FOTOS, TONO_ESTADO, VACIO,
  cambiarCampo, conInventario, estadoDe, filaDesdeForm, nombreCompleto, primeraFalta,
} from '../../../lib/activaciones';
import { describirActivo } from '../../../lib/traslados';
import { Encabezado, Estado, Metricas, Tabla } from '../../components/Consola';
import { fichaConListados, useCatalogos } from '../../../lib/catalogos';
import { Campo, CampoListado, FotoInput, SeccionH } from '../../components/Formulario';
import { BTN_BORRAR, BTN_PRI, BTN_SEC, CabeceraModal, Dato, Pasos } from '../../components/Ventana';

const TABLA = 'activaciones_office';
const PASOS = [
  { key: 'equipo',  label: 'Equipo' },
  { key: 'usuario', label: 'Usuario' },
  { key: 'fotos',   label: 'Fotos' },
];

const COLS = [
  { t: 'Fecha',    v: r => r.fecha_activacion, c: r => fechaCorta(r.fecha_activacion), cls: 'font-mono whitespace-nowrap' },
  { t: 'Activo',   v: r => r.codigo_activo, cls: 'font-mono whitespace-nowrap' },
  { t: 'Usuario',  v: nombreCompleto, cls: 'font-medium' },
  { t: 'Producto', v: r => r.producto },
  { t: 'Equipo',   v: r => r.nombre_equipo, cls: 'font-mono', oculta: 'hidden md:table-cell' },
  { t: 'Ticket',   v: r => r.ticket, cls: 'font-mono', oculta: 'hidden lg:table-cell' },
  { t: 'Empresa',  v: r => r.empresa, oculta: 'hidden xl:table-cell' },
  { t: 'Fotos',    v: estadoDe, c: r => <Estado texto={estadoDe(r)} tono={TONO_ESTADO[estadoDe(r)]} /> },
];

function ModalDetalle({ r, srcFoto, onCerrar, onEditar, onPDF, onEliminar, puedeEliminar, ocupado, error }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50" onClick={onCerrar}>
      <div role="dialog" aria-modal="true" aria-label="Detalle de activación" onClick={e => e.stopPropagation()}
        className="bg-white rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col modal-enter">
        <CabeceraModal titulo={`Activo ${r.codigo_activo}`} detalle={`${fechaCorta(r.fecha_activacion)}, ${r.producto}`} onCerrar={onCerrar} />

        <div className="flex-1 overflow-y-auto px-6 py-4">
          <div className="mb-3"><Estado texto={estadoDe(r)} tono={TONO_ESTADO[estadoDe(r)]} /></div>

          <SeccionH titulo="Equipo" />
          <dl className="grid grid-cols-2 gap-2 mb-4">
            <Dato l="Producto" v={r.producto} />
            <Dato l="Ticket" v={r.ticket} mono />
            <Dato l="ServiceTag" v={r.service_tag} mono />
            <Dato l="Nombre de equipo" v={r.nombre_equipo} mono />
          </dl>

          <SeccionH titulo="Usuario" />
          <dl className="grid grid-cols-2 gap-2 mb-4">
            <Dato l="Nombre" v={nombreCompleto(r)} ancho />
            <Dato l="Departamento" v={r.depto} />
            <Dato l="Localidad" v={r.localidad} />
            <Dato l="Empresa" v={r.empresa} ancho />
            <Dato l="Unidad de negocio" v={r.unidad_negocio} />
            <Dato l="Cuenta contable" v={r.cuenta_contable} />
          </dl>

          <SeccionH titulo="Autorización" />
          <dl className="grid grid-cols-2 gap-2 mb-4">
            <Dato l="Autoriza" v={r.autoriza} />
            <Dato l="Técnico que envía" v={r.tecnico_envia} />
          </dl>

          <SeccionH titulo="Fotos" />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {FOTOS.map(({ key, label }) => {
              const src = srcFoto(r.fotos?.[key]);
              return (
                <figure key={key} className="min-w-0">
                  <figcaption className="text-xs text-slate-500 mb-1">{label}</figcaption>
                  {src
                    ? <a href={src} target="_blank" rel="noreferrer" title="Ver en tamaño completo"><img src={src} alt={`Foto: ${label}`} className="w-full h-48 object-contain bg-slate-50 rounded-xl border border-slate-200" /></a>
                    : <p className="h-48 flex items-center justify-center text-sm text-amber-700 bg-slate-50 rounded-xl border border-slate-200">Sin foto</p>}
                </figure>
              );
            })}
          </div>
          {r.tecnico_nombre && <p className="text-xs text-slate-500 mt-3">Registrado por {r.tecnico_nombre}</p>}
        </div>

        {error && <p role="alert" className="mx-6 mb-3 text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-1.5">{error}</p>}

        <div className="px-6 py-3 border-t border-slate-200 bg-slate-50 flex flex-col sm:flex-row gap-2 sm:items-center">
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

export default function ActivacionesPage() {
  const [registros, setRegistros] = useState([]);
  const [cargando,  setCargando]  = useState(true);
  const [errCarga,  setErrCarga]  = useState('');
  const [perfil,    setPerfil]    = useState(null);
  const listas = useCatalogos();
  const [token,     setToken]     = useState('');

  const [busqueda,     setBusqueda]     = useState('');
  const [filtroEstado, setFiltroEstado] = useState('');
  const [desde,        setDesde]        = useState('');
  const [hasta,        setHasta]        = useState('');

  const [modal,     setModal]     = useState(false);
  const [editando,  setEditando]  = useState(null);
  const [paso,      setPaso]      = useState(PASOS[0].key);
  const [form,      setForm]      = useState(VACIO);
  const [fotos,     setFotos]     = useState(SIN_FOTOS);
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
      ? 'Falta crear la tabla de este módulo en Supabase (supabase/activaciones_office.sql).'
      : `No se pudieron cargar los registros: ${error.message}`);
    setRegistros(data || []);
    setCargando(false);
  }

  useEffect(() => {
    async function init() {
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        setToken(session.access_token);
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
      const { data } = await supabase.from('inventario').select('activo,tipo,marca,modelo,serie,host,empresa,localidad,responsable_activo')
        .eq('activo', codigo).limit(1).maybeSingle();
      if (vigente) setInv(data || null);
    }, 500);
    return () => { vigente = false; clearTimeout(espera); };
  }, [form.codigo_activo, modal]);

  function autocompletar() {
    setForm(f => conInventario(f, fichaConListados(inv, listas)));
    setInv(null);
  }

  function srcFoto(f) {
    if (!f) return null;
    return f.driveId ? `/api/drive-foto?id=${encodeURIComponent(f.driveId)}&token=${encodeURIComponent(token)}` : f.dataUrl || null;
  }

  function abrir(r) {
    setSeleccion(null);
    setEditando(r);
    setForm(r
      ? Object.fromEntries(Object.keys(VACIO).map(k => [k, r[k] ?? '']))
      : { ...VACIO, fecha_activacion: hoyISO(), tecnico_envia: perfil?.nombre || '' });
    setFotos(Object.fromEntries(FOTOS.map(({ key }) => [key, r?.fotos?.[key] ? { ...r.fotos[key], preview: srcFoto(r.fotos[key]) } : null])));
    setInv(null); setErrModal(''); setPaso(PASOS[0].key); setModal(true);
  }

  async function guardar(e) {
    e.preventDefault();
    // Enter en un paso intermedio avanza; solo el último paso guarda
    const i = PASOS.findIndex(p => p.key === paso);
    if (i < PASOS.length - 1) { setErrModal(''); setPaso(PASOS[i + 1].key); return; }

    const falta = primeraFalta(form);
    if (falta) { setErrModal(falta[0]); setPaso(PASOS[falta[1]].key); return; }
    if (FOTOS.some(({ key }) => fotos[key]?.uploading)) { setErrModal('Espera a que las fotos terminen de subir'); return; }
    setErrModal('');
    setGuardando(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Tu sesión expiró, inicia sesión de nuevo');

      // Las fotos van sin sanitizar: si Drive falla se guardan como data:
      const foto = f => (f?.driveId ? { driveId: f.driveId } : f?.dataUrl ? { dataUrl: f.dataUrl } : null);
      const fila = {
        ...filaDesdeForm(sanitizarObjeto(form)),
        fotos: Object.fromEntries(FOTOS.map(({ key }) => [key, foto(fotos[key])])),
      };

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

  const bajarPDF = r => accion('No se pudo generar el PDF', async () => {
    const fallidas = await descargarPdfActivacion(r);
    if (fallidas.length) setErrDetalle(`El PDF se generó sin estas fotos, que no se pudieron cargar: ${fallidas.join(' y ')}`);
  });

  function eliminar(r) {
    if (!confirm(`¿Eliminar la activación del activo ${r.codigo_activo}? Esta acción no se puede deshacer.`)) return;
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
    // Mismas columnas y orden que el formato
    const hoja = XLSX.utils.json_to_sheet(filtrados.map(r => ({
      ...Object.fromEntries(COLUMNAS.map(([campo, titulo]) => [titulo, campo === 'fecha_activacion' ? fechaCorta(r[campo]) : r[campo]])),
      ...Object.fromEntries(FOTOS.map(({ key, label }) => [`Foto ${label}`, r.fotos?.[key] ? 'Sí' : 'No'])),
      'Registrado por': r.tecnico_nombre,
    })));
    hoja['!cols'] = [18, 20, 20, 18, 18, 14, 16, 16, 20, 18, 30, 20, 18, 26, 26, 16, 18, 24].map(wch => ({ wch }));
    const libro = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(libro, hoja, 'Activaciones');
    XLSX.writeFile(libro, `Activaciones_office_${hoyISO()}.xlsx`);
  }

  const q         = busqueda.trim().toLowerCase();
  const filtrados = registros.filter(r =>
    (!q || [r.codigo_activo, nombreCompleto(r), r.producto, r.ticket, r.service_tag, r.nombre_equipo, r.empresa, r.localidad, r.depto, r.autoriza]
      .some(v => (v || '').toLowerCase().includes(q))) &&
    (!filtroEstado || estadoDe(r) === filtroEstado) &&
    (!desde || r.fecha_activacion >= desde) && (!hasta || r.fecha_activacion <= hasta));

  const indice    = PASOS.findIndex(p => p.key === paso);
  const hayFiltro = q || filtroEstado || desde || hasta;
  const contar    = estado => registros.filter(r => estadoDe(r) === estado).length;
  const clsFecha  = 'flex-1 min-w-0 border border-slate-300 rounded-xl px-2 py-1.5 text-sm bg-white text-slate-700';

  return (
    <div className="p-4 sm:p-5 space-y-3">
      <Encabezado titulo="Activación de Office" detalle="Solicitudes de activación con foto de TeamViewer y de la autorización">
        <button type="button" onClick={() => abrir(null)} className={BTN_PRI}><IoAddOutline className="text-base" /> Nueva activación</button>
      </Encabezado>

      {!cargando && !errCarga && (
        <Metricas items={[
          { l: 'Total', v: registros.length },
          { l: 'Completas', v: contar('Completa'), tono: 'ok' },
          { l: 'Faltan fotos', v: contar('Faltan fotos'), tono: 'aviso' },
        ]} />
      )}

      {/* ── Filtros ── */}
      <div className="flex flex-col lg:flex-row lg:flex-wrap lg:items-center gap-2">
        <div className="relative flex-1 lg:min-w-[220px]">
          <IoSearchOutline aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input type="text" value={busqueda} onChange={e => setBusqueda(e.target.value)}
            placeholder="Buscar por activo, usuario, ticket, equipo..." aria-label="Buscar"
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
          <p className="text-sm font-medium text-slate-800">Sin activaciones</p>
          <p className="text-xs text-slate-500 mt-1">{hayFiltro ? 'Prueba con otros filtros' : 'Usa "Nueva activación" para llenar el primer formato'}</p>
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
          <div role="dialog" aria-modal="true" aria-label={editando ? 'Editar activación' : 'Nueva activación'}
            className="bg-white rounded-2xl w-full max-w-2xl flex flex-col max-h-[92vh] modal-enter">
            <CabeceraModal titulo={editando ? 'Editar activación' : 'Nueva activación'} detalle="Activación de Office" onCerrar={() => setModal(false)} />
            <Pasos pasos={PASOS} actual={paso} onIr={setPaso} />

            <form onSubmit={guardar} className="flex flex-col flex-1 overflow-hidden">
              <div className="flex-1 overflow-y-auto px-6 py-5">
                {paso === 'equipo' && (
                  <>
                    <SeccionH titulo="Equipo y producto" />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
                      <Campo label="Código de activo" value={form.codigo_activo} onChange={v => set('codigo_activo')(v.replace(/\D/g, ''))} inputMode="numeric" placeholder="Solo números, se busca en inventario" />
                      <Campo label="Fecha de activación" type="date" value={form.fecha_activacion} onChange={set('fecha_activacion')} />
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
                      <Campo label="Producto" value={form.producto} onChange={set('producto')} sugerencias={PRODUCTOS} placeholder="Ejemplo: Office 2021" />
                      <Campo label="Ticket (opcional)" value={form.ticket} onChange={set('ticket')} />
                      <Campo label="ServiceTag" value={form.service_tag} onChange={set('service_tag')} />
                      <Campo label="Nombre de equipo" value={form.nombre_equipo} onChange={set('nombre_equipo')} />
                    </div>
                  </>
                )}

                {paso === 'usuario' && (
                  <>
                    <SeccionH titulo="Usuario" />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
                      <Campo label="Nombre" value={form.nombre} onChange={set('nombre')} />
                      <Campo label="Apellido" value={form.apellido} onChange={set('apellido')} />
                      <Campo label="Departamento" value={form.depto} onChange={set('depto')} />
                      <CampoListado label="Localidad" value={form.localidad} onChange={set('localidad')} opciones={listas.areas} />
                    </div>
                    <CampoListado label="Empresa" value={form.empresa} onChange={set('empresa')} opciones={listas.nombresEmpresas} />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
                      <Campo label="Unidad de negocio (opcional)" value={form.unidad_negocio} onChange={set('unidad_negocio')} />
                      <Campo label="Cuenta contable (opcional)" value={form.cuenta_contable} onChange={set('cuenta_contable')} />
                    </div>
                    <SeccionH titulo="Autorización" />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
                      <Campo label="Nombre de quien autoriza" value={form.autoriza} onChange={set('autoriza')} />
                      <Campo label="Técnico que envía el formato" value={form.tecnico_envia} onChange={set('tecnico_envia')} />
                    </div>
                  </>
                )}

                {paso === 'fotos' && (
                  <>
                    <SeccionH titulo="Fotos" />
                    <p className="text-xs text-slate-500 mb-3">Puedes guardar sin fotos y agregarlas después con Editar.</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {FOTOS.map(({ key, label }) => (
                        <FotoInput key={key} label={label} valor={fotos[key]} onChange={v => setFotos(f => ({ ...f, [key]: v }))} />
                      ))}
                    </div>
                  </>
                )}
              </div>

              {errModal && <p role="alert" className="mx-6 mb-3 text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-1.5">{errModal}</p>}

              <div className="flex gap-3 px-6 py-3 border-t border-slate-200 bg-slate-50 rounded-b-2xl">
                <button type="button" onClick={() => (indice === 0 ? setModal(false) : setPaso(PASOS[indice - 1].key))} className={`${BTN_SEC} flex-1`}>
                  {indice === 0 ? 'Cancelar' : 'Anterior'}
                </button>
                <button type="submit" disabled={guardando} className={`${BTN_PRI} flex-1`}>
                  {indice < PASOS.length - 1 ? 'Siguiente' : guardando ? 'Guardando...' : editando ? 'Guardar cambios' : 'Guardar activación'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {seleccion && (
        <ModalDetalle r={seleccion} onCerrar={() => setSeleccion(null)} onEditar={abrir}
          srcFoto={srcFoto} onPDF={bajarPDF} onEliminar={eliminar} ocupado={ocupado} error={errDetalle}
          puedeEliminar={perfil?.rol === 'supervisor' || (!!perfil && seleccion.tecnico_id === perfil.id)} />
      )}
    </div>
  );
}
