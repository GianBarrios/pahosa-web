'use client';
// Escalamientos de Soporte Técnico a Infraestructura.
import { useEffect, useState } from 'react';
import { IoAddOutline, IoCreateOutline, IoDownloadOutline, IoRefreshOutline, IoSearchOutline, IoTrashOutline } from 'react-icons/io5';
import { supabase } from '../../../lib/supabase';
import { sanitizarObjeto } from '../../../lib/sanitizar';
import { filtrarPorArea } from '../../../lib/acceso';
import { fechaCorta, hoyISO } from '../../../lib/eliminacion';
import { descargarPdfEscalamiento, textosQueNoCaben } from '../../../lib/generarPdfEscalamiento';
import { ESTADOS, PRIORIDADES, SERVICIOS, TIPOS_REQUERIMIENTO, TONO_ESTADO, TONO_PRIORIDAD, esIP, hora12 } from '../../../lib/escalamientos';
import { Encabezado, Estado, Metricas, Tabla } from '../../components/Consola';
import { Campo, SeccionH, Selector } from '../../components/Formulario';
import { BTN_BORRAR, BTN_PRI, BTN_SEC, CabeceraModal, Dato, Pasos } from '../../components/Ventana';

const TABLA = 'escalamientos';
const PASOS = [
  { key: 'solicitud',   label: 'Solicitud' },
  { key: 'equipo',      label: 'Equipo' },
  { key: 'diagnostico', label: 'Diagnóstico' },
];

const VACIO = {
  sede: '', ticket: '', fecha: '', hora_escalamiento: '', tipo_requerimiento: '', prioridad: '',
  tecnico_asignado: '', telefono: '', area_afectada: '', equipo_afectado: '', ip_equipo: '', servicio_afectado: '',
  descripcion: '', pruebas: '',
};
const CAMPOS_FORM = Object.keys(VACIO);
const NOMBRE_TEXTO = { descripcion: 'La descripción de la falla', pruebas: 'El texto de pruebas técnicas' };

function horaActual() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

const BadgeEstado    = ({ v }) => <Estado texto={v} tono={TONO_ESTADO[v]} />;
const BadgePrioridad = ({ v }) => <Estado texto={v} tono={TONO_PRIORIDAD[v]} />;

const COLS = [
  { t: 'Fecha',     v: r => `${r.fecha} ${r.hora_escalamiento}`, c: r => fechaCorta(r.fecha), cls: 'font-mono whitespace-nowrap' },
  { t: 'Ticket',    v: r => r.ticket, cls: 'font-mono whitespace-nowrap' },
  { t: 'Sede',      v: r => r.sede, cls: 'whitespace-nowrap' },
  { t: 'Servicio',  v: r => r.servicio_afectado, cls: 'font-medium' },
  { t: 'Equipo',    v: r => r.equipo_afectado, oculta: 'hidden lg:table-cell' },
  { t: 'Técnico',   v: r => r.tecnico_asignado, oculta: 'hidden md:table-cell' },
  { t: 'Prioridad', v: r => PRIORIDADES.indexOf(r.prioridad), c: r => <BadgePrioridad v={r.prioridad} /> },
  { t: 'Estado',    v: r => r.estado, c: r => <BadgeEstado v={r.estado} /> },
];

function ModalDetalle({ r, onCerrar, onEditar, onPDF, onEstado, onEliminar, puedeEliminar, ocupado, error }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50" onClick={onCerrar}>
      <div role="dialog" aria-modal="true" aria-label="Detalle de escalamiento" onClick={e => e.stopPropagation()}
        className="bg-white rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col modal-enter">
        <CabeceraModal titulo={r.ticket ? `Ticket ${r.ticket}` : 'Escalamiento sin ticket'}
          detalle={`${r.sede}, ${fechaCorta(r.fecha)} ${hora12(r.hora_escalamiento)}`} onCerrar={onCerrar} />

        <div className="flex-1 overflow-y-auto px-6 py-4">
          <div className="mb-3 flex flex-wrap gap-x-5 gap-y-1">
            <BadgeEstado v={r.estado} />
            <Estado texto={`Prioridad ${r.prioridad.toLowerCase()}`} tono={TONO_PRIORIDAD[r.prioridad]} />
          </div>

          <SeccionH titulo="Solicitud" />
          <dl className="grid grid-cols-2 gap-2 mb-4">
            <Dato l="Sede" v={r.sede} />
            <Dato l="Tipo de requerimiento" v={r.tipo_requerimiento} />
            <Dato l="Técnico asignado" v={r.tecnico_asignado} />
            <Dato l="Teléfono de contacto" v={r.telefono} mono />
          </dl>

          <SeccionH titulo="Equipo" />
          <dl className="grid grid-cols-2 gap-2 mb-4">
            <Dato l="Equipo afectado" v={r.equipo_afectado} ancho />
            <Dato l="Área afectada" v={r.area_afectada} />
            <Dato l="IP del equipo" v={r.ip_equipo} mono />
            <Dato l="Servicio afectado" v={r.servicio_afectado} ancho />
          </dl>

          <SeccionH titulo="Diagnóstico" />
          <dl className="grid grid-cols-2 gap-2">
            <Dato l="Descripción de la falla" v={r.descripcion} ancho />
            <Dato l="Pruebas técnicas realizadas" v={r.pruebas} ancho />
            <Dato l="Registrado por" v={r.tecnico_nombre} ancho />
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

export default function EscalamientosPage() {
  const [registros,   setRegistros]   = useState([]);
  const [cargando,    setCargando]    = useState(true);
  const [errCarga,    setErrCarga]    = useState('');
  const [perfil,      setPerfil]      = useState(null);
  const [sedes,       setSedes]       = useState([]);
  const [ubicaciones, setUbicaciones] = useState([]);

  const [busqueda,        setBusqueda]        = useState('');
  const [filtroEstado,    setFiltroEstado]    = useState('');
  const [filtroPrioridad, setFiltroPrioridad] = useState('');
  const [desde,           setDesde]           = useState('');
  const [hasta,           setHasta]           = useState('');

  const [modal,     setModal]     = useState(false);
  const [editando,  setEditando]  = useState(null);
  const [paso,      setPaso]      = useState(PASOS[0].key);
  const [form,      setForm]      = useState(VACIO);
  const [guardando, setGuardando] = useState(false);
  const [errModal,  setErrModal]  = useState('');
  const [inv,       setInv]       = useState(null);

  const [seleccion,  setSeleccion]  = useState(null);
  const [ocupado,    setOcupado]    = useState(false);
  const [errDetalle, setErrDetalle] = useState('');

  const set = campo => valor => setForm(f => ({ ...f, [campo]: valor }));

  async function cargar() {
    setCargando(true);
    const { data, error } = await supabase.from(TABLA).select('*').order('created_at', { ascending: false });
    // 42P01 / PGRST205: la tabla todavía no existe en Supabase
    setErrCarga(!error ? '' : ['42P01', 'PGRST205'].includes(error.code)
      ? 'Falta crear la tabla de este módulo en Supabase (supabase/escalamientos.sql).'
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
      supabase.from('areas_atencion').select('nombre').order('nombre').then(({ data }) => setSedes((data || []).map(a => a.nombre)));
      supabase.from('ubicaciones_finca').select('nombre').order('nombre').then(({ data }) => setUbicaciones([...new Set((data || []).map(u => u.nombre))]));
      await cargar();
    }
    init();
  }, []);

  // Si en "Equipo afectado" se escribe un código de activo, lo busca en inventario
  useEffect(() => {
    const codigo = form.equipo_afectado.trim();
    let vigente = true;
    const espera = setTimeout(async () => {
      if (!modal || !/^\d{3,}$/.test(codigo)) { setInv(null); return; }
      const { data } = await supabase.from('inventario').select('activo,tipo,marca,modelo,ip,ubicacion')
        .eq('activo', codigo).limit(1).maybeSingle();
      if (vigente) setInv(data || null);
    }, 500);
    return () => { vigente = false; clearTimeout(espera); };
  }, [form.equipo_afectado, modal]);

  function autocompletar() {
    const ip = (inv.ip || '').trim();
    setForm(f => ({
      ...f,
      equipo_afectado: `${[inv.tipo, inv.marca, inv.modelo].filter(Boolean).join(' ')} (AF ${inv.activo})`.trim(),
      ip_equipo:       esIP(ip) ? ip : f.ip_equipo,
      area_afectada:   f.area_afectada || inv.ubicacion || '',
    }));
    setInv(null);
  }

  function abrir(r) {
    setSeleccion(null);
    setEditando(r);
    const propia = sedes.find(s => s.toUpperCase() === (perfil?.empresa || '').toUpperCase());
    setForm(r
      ? Object.fromEntries(CAMPOS_FORM.map(k => [k, r[k] ?? '']))
      : { ...VACIO, fecha: hoyISO(), hora_escalamiento: horaActual(), tecnico_asignado: perfil?.nombre || '', sede: propia || '' });
    setErrModal(''); setInv(null); setPaso(PASOS[0].key); setModal(true);
  }

  function validar() {
    const ip = form.ip_equipo.trim();
    const faltas = [
      [!form.sede,                      'Selecciona la sede', 'solicitud'],
      [!form.fecha,                     'Indica la fecha', 'solicitud'],
      [!form.hora_escalamiento,         'Indica la hora de escalamiento', 'solicitud'],
      [!form.tipo_requerimiento.trim(), 'Indica el tipo de requerimiento', 'solicitud'],
      [!form.prioridad,                 'Selecciona la prioridad', 'solicitud'],
      [!form.tecnico_asignado.trim(),   'Indica el técnico asignado', 'solicitud'],
      [form.telefono.replace(/\D/g, '').length < 4, 'Indica un teléfono o extensión de contacto', 'solicitud'],
      [!form.equipo_afectado.trim(),    'Indica el equipo afectado', 'equipo'],
      [!form.area_afectada.trim(),      'Indica el área afectada', 'equipo'],
      [ip && !esIP(ip),                 'La IP no es válida, debe ser como 192.168.1.25', 'equipo'],
      [!form.servicio_afectado.trim(),  'Indica el servicio afectado', 'equipo'],
      [!form.descripcion.trim(),        'Describe la falla', 'diagnostico'],
      [!form.pruebas.trim(),            'Indica las pruebas técnicas realizadas', 'diagnostico'],
    ];
    return faltas.find(([falta]) => falta);
  }

  async function guardar(e) {
    e.preventDefault();
    // Enter en un paso intermedio avanza; solo el último paso guarda
    const i = PASOS.findIndex(p => p.key === paso);
    if (i < PASOS.length - 1) { setErrModal(''); setPaso(PASOS[i + 1].key); return; }

    const falta = validar();
    if (falta) { setErrModal(falta[1]); setPaso(falta[2]); return; }
    setErrModal('');
    setGuardando(true);
    try {
      const largos = await textosQueNoCaben(form);
      if (largos.length) throw new Error(`${NOMBRE_TEXTO[largos[0]]} no cabe en el formato, acórtalo un poco`);

      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Tu sesión expiró, inicia sesión de nuevo');

      const limpio = sanitizarObjeto(form);
      const fila = {
        ...limpio,
        ticket:    limpio.ticket || null,
        ip_equipo: limpio.ip_equipo || null,
        // Sin sanitizar: quitaría lecturas como "<1 ms" y saltos de línea. Solo se muestran como texto.
        descripcion: form.descripcion.trim(),
        pruebas:     form.pruebas.trim(),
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
    const { error } = await supabase.from(TABLA).update({ estado }).eq('id', id);
    if (error) throw error;
    setRegistros(prev => prev.map(r => (r.id === id ? { ...r, estado } : r)));
    setSeleccion(prev => (prev?.id === id ? { ...prev, estado } : prev));
  });

  function eliminar(r) {
    if (!confirm('¿Eliminar este escalamiento? Esta acción no se puede deshacer.')) return;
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
      'Fecha': fechaCorta(r.fecha), 'Hora': hora12(r.hora_escalamiento), 'Ticket': r.ticket, 'Sede': r.sede,
      'Tipo de requerimiento': r.tipo_requerimiento, 'Prioridad': r.prioridad, 'Estado': r.estado,
      'Técnico asignado': r.tecnico_asignado, 'Teléfono': r.telefono, 'Área afectada': r.area_afectada,
      'Equipo afectado': r.equipo_afectado, 'IP del equipo': r.ip_equipo, 'Servicio afectado': r.servicio_afectado,
      'Descripción de la falla': r.descripcion, 'Pruebas técnicas': r.pruebas, 'Registrado por': r.tecnico_nombre,
    })));
    hoja['!cols'] = [12, 10, 14, 18, 22, 11, 12, 24, 14, 22, 34, 16, 22, 50, 50, 24].map(wch => ({ wch }));
    const libro = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(libro, hoja, 'Escalamientos');
    XLSX.writeFile(libro, `Escalamientos_${hoyISO()}.xlsx`);
  }

  const visibles  = filtrarPorArea(registros, perfil, 'sede');
  const q         = busqueda.trim().toLowerCase();
  const filtrados = visibles.filter(r =>
    (!q || [r.ticket, r.sede, r.servicio_afectado, r.equipo_afectado, r.area_afectada, r.ip_equipo, r.tecnico_asignado, r.descripcion]
      .some(v => (v || '').toLowerCase().includes(q))) &&
    (!filtroEstado || r.estado === filtroEstado) && (!filtroPrioridad || r.prioridad === filtroPrioridad) &&
    (!desde || r.fecha >= desde) && (!hasta || r.fecha <= hasta));

  const indice    = PASOS.findIndex(p => p.key === paso);
  const hayFiltro = q || filtroEstado || filtroPrioridad || desde || hasta;
  const contar    = estado => visibles.filter(r => r.estado === estado).length;
  const clsFiltro = 'border border-slate-300 rounded-xl px-3 py-1.5 text-sm bg-white text-slate-700';
  const clsFecha  = 'flex-1 min-w-0 border border-slate-300 rounded-xl px-2 py-1.5 text-sm bg-white text-slate-700';

  return (
    <div className="p-4 sm:p-5 space-y-3">
      <Encabezado titulo="Escalamientos" detalle="Casos que Soporte Técnico traslada a Infraestructura">
        <button type="button" onClick={() => abrir(null)} className={BTN_PRI}><IoAddOutline className="text-base" /> Nuevo escalamiento</button>
      </Encabezado>

      {!cargando && !errCarga && (
        <Metricas items={[
          { l: 'Total', v: visibles.length },
          { l: 'Escalados', v: contar('Escalado'), tono: 'aviso' },
          { l: 'En proceso', v: contar('En proceso'), tono: 'info' },
          { l: 'Resueltos', v: contar('Resuelto'), tono: 'ok' },
          { l: 'Críticos sin resolver', v: visibles.filter(r => r.prioridad === 'Crítica' && r.estado !== 'Resuelto').length, tono: 'mal' },
        ]} />
      )}

      {/* ── Filtros ── */}
      <div className="flex flex-col lg:flex-row lg:flex-wrap lg:items-center gap-2">
        <div className="relative flex-1 lg:min-w-[220px]">
          <IoSearchOutline aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input type="text" value={busqueda} onChange={e => setBusqueda(e.target.value)}
            placeholder="Buscar por ticket, sede, servicio, equipo, IP..." aria-label="Buscar"
            className="w-full pl-9 pr-3 py-1.5 border border-slate-300 rounded-xl text-sm bg-white placeholder-slate-400 focus:border-indigo-500 focus:outline-none" />
        </div>
        <div className="flex gap-2">
          <select value={filtroEstado} onChange={e => setFiltroEstado(e.target.value)} aria-label="Filtrar por estado" className={`flex-1 ${clsFiltro}`}>
            <option value="">Todo estado</option>
            {ESTADOS.map(e => <option key={e}>{e}</option>)}
          </select>
          <select value={filtroPrioridad} onChange={e => setFiltroPrioridad(e.target.value)} aria-label="Filtrar por prioridad" className={`flex-1 ${clsFiltro}`}>
            <option value="">Toda prioridad</option>
            {PRIORIDADES.map(p => <option key={p}>{p}</option>)}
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
          <p className="text-sm font-medium text-slate-800">Sin escalamientos</p>
          <p className="text-xs text-slate-500 mt-1">{hayFiltro ? 'Prueba con otros filtros' : 'Usa "Nuevo escalamiento" para registrar el primero'}</p>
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
          <div role="dialog" aria-modal="true" aria-label={editando ? 'Editar escalamiento' : 'Nuevo escalamiento'}
            className="bg-white rounded-2xl w-full max-w-2xl flex flex-col max-h-[92vh] modal-enter">
            <CabeceraModal titulo={editando ? 'Editar escalamiento' : 'Nuevo escalamiento'} detalle="Soporte Técnico a Infraestructura" onCerrar={() => setModal(false)} />
            <Pasos pasos={PASOS} actual={paso} onIr={setPaso} />

            <form onSubmit={guardar} className="flex flex-col flex-1 overflow-hidden">
              <div className="flex-1 overflow-y-auto px-6 py-5">
                {paso === 'solicitud' && (
                  <>
                    <SeccionH titulo="Solicitud" />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
                      <Selector label="Sede" value={form.sede} onChange={set('sede')} opciones={sedes} />
                      <Campo label="Número de ticket (opcional)" value={form.ticket} onChange={set('ticket')} />
                      <Campo label="Fecha" type="date" value={form.fecha} onChange={set('fecha')} />
                      <Campo label="Hora de escalamiento" type="time" value={form.hora_escalamiento} onChange={set('hora_escalamiento')} />
                      <Campo label="Tipo de requerimiento" value={form.tipo_requerimiento} onChange={set('tipo_requerimiento')} sugerencias={TIPOS_REQUERIMIENTO} placeholder="Incidente, Solicitud..." />
                      <Selector label="Prioridad" value={form.prioridad} onChange={set('prioridad')} opciones={PRIORIDADES} />
                    </div>
                    <SeccionH titulo="Contacto" />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
                      <Campo label="Técnico asignado" value={form.tecnico_asignado} onChange={set('tecnico_asignado')} />
                      <Campo label="Teléfono de contacto" type="tel" value={form.telefono} placeholder="Teléfono o extensión"
                        onChange={v => set('telefono')(v.replace(/[^\d+\- ]/g, ''))} />
                    </div>
                  </>
                )}

                {paso === 'equipo' && (
                  <>
                    <SeccionH titulo="Equipo y servicio" />
                    <Campo label="Equipo afectado" value={form.equipo_afectado} onChange={set('equipo_afectado')} placeholder="Escribe el código de activo para buscarlo, o descríbelo" />
                    {inv && (
                      <div className="flex flex-wrap items-center gap-2 bg-indigo-50 border border-indigo-200 rounded-xl px-3 py-2 mb-3">
                        <p className="flex-1 min-w-[200px] text-sm text-slate-700">
                          En inventario: <span className="font-medium">{[inv.tipo, inv.marca, inv.modelo].filter(Boolean).join(' ')}</span>
                        </p>
                        <button type="button" onClick={autocompletar} className={BTN_PRI}>Autocompletar</button>
                        <button type="button" onClick={() => setInv(null)} className={BTN_SEC}>Ignorar</button>
                      </div>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
                      <Campo label="Área afectada" value={form.area_afectada} onChange={set('area_afectada')} sugerencias={ubicaciones} />
                      <Campo label="IP del equipo (opcional)" value={form.ip_equipo} inputMode="decimal" placeholder="192.168.1.25"
                        onChange={v => set('ip_equipo')(v.replace(/,/g, '.').replace(/[^\d.]/g, ''))} />
                    </div>
                    <Campo label="Servicio afectado" value={form.servicio_afectado} onChange={set('servicio_afectado')} sugerencias={SERVICIOS} placeholder="Internet, VPN, Telefonía IP..." />
                  </>
                )}

                {paso === 'diagnostico' && (
                  <>
                    <SeccionH titulo="Diagnóstico" />
                    <Campo label="Descripción de la falla" multiline filas={5} value={form.descripcion} onChange={set('descripcion')} placeholder="Qué falla, desde cuándo y a quién afecta" />
                    <Campo label="Pruebas técnicas realizadas" multiline filas={7} value={form.pruebas} onChange={set('pruebas')} placeholder="Una prueba por línea, con su resultado" />
                  </>
                )}
              </div>

              {errModal && <p role="alert" className="mx-6 mb-3 text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-1.5">{errModal}</p>}

              <div className="flex gap-3 px-6 py-3 border-t border-slate-200 bg-slate-50 rounded-b-2xl">
                <button type="button" onClick={() => (indice === 0 ? setModal(false) : setPaso(PASOS[indice - 1].key))} className={`${BTN_SEC} flex-1`}>
                  {indice === 0 ? 'Cancelar' : 'Anterior'}
                </button>
                <button type="submit" disabled={guardando} className={`${BTN_PRI} flex-1`}>
                  {indice < PASOS.length - 1 ? 'Siguiente' : guardando ? 'Guardando...' : editando ? 'Guardar cambios' : 'Guardar escalamiento'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {seleccion && (
        <ModalDetalle r={seleccion} onCerrar={() => setSeleccion(null)} onEditar={abrir}
          onPDF={r => accion('No se pudo generar el PDF', () => descargarPdfEscalamiento(r))}
          onEstado={cambiarEstado} onEliminar={eliminar} ocupado={ocupado} error={errDetalle}
          puedeEliminar={perfil?.rol === 'supervisor' || (!!perfil && seleccion.tecnico_id === perfil.id)} />
      )}
    </div>
  );
}
