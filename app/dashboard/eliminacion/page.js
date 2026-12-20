'use client';
// Eliminación de Información — formato GINFS-F-1621.
import { useEffect, useRef, useState } from 'react';
import { IoAddOutline, IoCloseOutline, IoCreateOutline, IoDownloadOutline, IoRefreshOutline, IoSearchOutline, IoTrashOutline } from 'react-icons/io5';
import { supabase } from '../../../lib/supabase';
import { sanitizarObjeto } from '../../../lib/sanitizar';
import { descargarPdfEliminacion } from '../../../lib/generarPdfEliminacion';
import { ESTADOS, MOTIVOS, RENGLONES_OBSERVACIONES, RENGLONES_OTRO, TIPOS, fechaCorta } from '../../../lib/eliminacion';
import { Encabezado, Estado, Metricas, Tabla } from '../../components/Consola';
import { Campo, Check, FirmaCanvas, FotoInput, SeccionH } from '../../components/Formulario';

const PASOS = [
  { key: 'activo',      label: 'Activo' },
  { key: 'eliminacion', label: 'Eliminación' },
  { key: 'imagenes',    label: 'Imágenes' },
  { key: 'firma',       label: 'Firma' },
];

function hoyISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const VACIO = {
  fecha: '', codigo_activo: '', tipo_activo: '', marca: '', modelo: '', numero_serie: '',
  motivo: '', motivo_otro: '', tipos: [], tipo_otro: '', observaciones: '', elaborado_por: '',
};
const CAMPOS_FORM = Object.keys(VACIO);

const ESTADO_INICIAL = ESTADOS[0];
const BadgeEstado = ({ estado }) => (
  <Estado texto={estado || ESTADO_INICIAL} tono={estado === 'Firmada' ? 'ok' : 'aviso'} />
);

const textoMotivo = r => (r.motivo === 'Otro' ? `Otro: ${(r.motivo_otro || '').replace(/\n/g, ' ')}` : r.motivo);
const textoTipos  = r => (r.tipos || []).map(t => (t === 'Otro' ? `Otro: ${(r.tipo_otro || '').replace(/\n/g, ' ')}` : t)).join(', ');

const COLS = [
  { t: 'Fecha',    v: r => r.fecha, c: r => fechaCorta(r.fecha), cls: 'font-mono whitespace-nowrap' },
  { t: 'Código',   v: r => r.codigo_activo, cls: 'font-mono whitespace-nowrap' },
  { t: 'Activo',   v: r => [r.tipo_activo, r.marca, r.modelo].filter(Boolean).join(' '), cls: 'font-medium' },
  { t: 'Serie',    v: r => r.numero_serie, cls: 'font-mono whitespace-nowrap', oculta: 'hidden lg:table-cell' },
  { t: 'Motivo',   v: r => r.motivo, oculta: 'hidden md:table-cell' },
  { t: 'Tipo de eliminación', v: r => (r.tipos || []).map(t => t.split(' ')[0]).join(', '), oculta: 'hidden lg:table-cell' },
  { t: 'Elaborado por', v: r => r.elaborado_por, oculta: 'hidden md:table-cell' },
  { t: 'Estado',   v: r => r.estado, c: r => <BadgeEstado estado={r.estado} /> },
];

/* Texto que el formato imprime en dos renglones de distinto largo: un campo por renglón */
function CampoRenglones({ label, value, onChange, limites }) {
  const refs   = useRef([]);
  const partes = String(value || '').split('\n');
  const lineas = limites.map((_, i) => partes[i] || '');

  function cambiar(i, texto) {
    const nuevas = [...lineas];
    const limpio = texto.replace(/\r?\n/g, ' ');
    const max    = limites[i];
    nuevas[i] = limpio.slice(0, max);
    // Lo que no cabe pasa al renglón siguiente si está vacío, cortando entre palabras
    if (limpio.length > max && i + 1 < limites.length && !lineas[i + 1]) {
      const espacio = limpio.lastIndexOf(' ', max);
      const corte   = espacio > 0 ? espacio : max;
      nuevas[i]     = limpio.slice(0, corte);
      nuevas[i + 1] = limpio.slice(corte).trimStart().slice(0, limites[i + 1]);
      refs.current[i + 1]?.focus();
    }
    onChange(nuevas.join('\n').replace(/\n+$/, ''));
  }

  return (
    <div className="mb-3">
      <p className="block text-xs font-medium text-slate-600 mb-1.5">{label}</p>
      <div className="border border-slate-300 rounded-xl overflow-hidden divide-y divide-slate-200 bg-white focus-within:border-indigo-600">
        {lineas.map((linea, i) => (
          <div key={i} className="flex items-center gap-2 px-3.5">
            <span className="font-mono text-xs text-slate-400">{i + 1}</span>
            <input type="text" value={linea} ref={el => { refs.current[i] = el; }}
              aria-label={`${label}, línea ${i + 1}`}
              onChange={e => cambiar(i, e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); refs.current[i + 1]?.focus(); } }}
              className="flex-1 min-w-0 py-2 text-sm text-slate-900 bg-transparent focus:outline-none" style={{ boxShadow: 'none' }} />
            <span className={`font-mono text-[11px] ${linea.length >= limites[i] ? 'text-amber-600' : 'text-slate-400'}`}>{linea.length}/{limites[i]}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function Dato({ l, v, ancho, mono }) {
  return (
    <div className={`bg-slate-50 rounded-xl p-3 min-w-0 ${ancho ? 'col-span-2' : ''}`}>
      <dt className="text-xs text-slate-500 mb-0.5">{l}</dt>
      <dd className={`text-sm font-medium text-slate-800 whitespace-pre-line break-words ${mono ? 'font-mono' : ''}`}>{v || '—'}</dd>
    </div>
  );
}

function CabeceraModal({ titulo, detalle, onCerrar }) {
  return (
    <div className="flex items-center justify-between px-6 py-4 bg-slate-900 rounded-t-2xl">
      <div>
        <h2 className="text-base font-bold text-white">{titulo}</h2>
        {detalle && <p className="text-xs text-slate-300">{detalle}</p>}
      </div>
      <button type="button" onClick={onCerrar} aria-label="Cerrar"
        className="w-8 h-8 rounded-lg flex items-center justify-center text-xl text-slate-300 hover:text-white hover:bg-white/10">
        <IoCloseOutline />
      </button>
    </div>
  );
}

const BTN_SEC = 'flex items-center justify-center gap-1.5 border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-sm font-medium px-3 py-1.5 rounded-xl disabled:opacity-50';
const BTN_PRI = 'flex items-center justify-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold px-3 py-1.5 rounded-xl disabled:opacity-60';

function ModalDetalle({ r, onCerrar, onEditar, onPDF, generando, errPdf, srcFoto, esSupervisor, onCambiarEstado, actualizando, puedeEliminar, onEliminar }) {
  const fotos = [r.fotos?.foto1, r.fotos?.foto2].map(srcFoto).filter(Boolean);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50" onClick={onCerrar}>
      <div role="dialog" aria-modal="true" aria-label="Detalle de eliminación" onClick={e => e.stopPropagation()}
        className="bg-white rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col modal-enter">
        <CabeceraModal titulo="Eliminación de información" detalle={`Activo ${r.codigo_activo}, ${fechaCorta(r.fecha)}`} onCerrar={onCerrar} />

        <div className="flex-1 overflow-y-auto px-6 py-4">
          <div className="mb-3"><BadgeEstado estado={r.estado} /></div>

          <SeccionH titulo="Datos del activo" />
          <dl className="grid grid-cols-2 gap-2 mb-4">
            <Dato l="Código de activo" v={r.codigo_activo} mono />
            <Dato l="Tipo de activo" v={r.tipo_activo} />
            <Dato l="Marca" v={r.marca} />
            <Dato l="Modelo" v={r.modelo} />
            <Dato l="Número de serie" v={r.numero_serie} mono ancho />
          </dl>

          <SeccionH titulo="Eliminación" />
          <dl className="grid grid-cols-2 gap-2 mb-4">
            <Dato l="Motivo" v={textoMotivo(r)} ancho />
            <Dato l="Tipo de eliminación" v={textoTipos(r)} ancho />
            <Dato l="Observaciones" v={r.observaciones} ancho />
          </dl>

          {fotos.length > 0 && (
            <>
              <SeccionH titulo="Imágenes" />
              <div className="grid grid-cols-2 gap-3 mb-4">
                {fotos.map((src, i) => (
                  <img key={i} src={src} alt={`Imagen ${i + 1}`} className="w-full h-40 object-contain bg-slate-50 rounded-xl border border-slate-200" />
                ))}
              </div>
            </>
          )}

          <SeccionH titulo="Elaborado por" />
          <dl className="grid grid-cols-2 gap-2">
            <Dato l="Nombre" v={r.elaborado_por} />
            <Dato l="Registrado por" v={r.tecnico_nombre} />
          </dl>
          {r.firma && (
            <img src={r.firma} alt="Firma" className="mt-2 w-full max-h-28 object-contain bg-white border border-slate-200 rounded-xl p-2" />
          )}
        </div>

        {errPdf && <p role="alert" className="mx-6 mb-3 text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-1.5">{errPdf}</p>}

        <div className="px-6 py-3 border-t border-slate-200 bg-slate-50 flex flex-col sm:flex-row gap-2 sm:items-center">
          {esSupervisor && (
            <select value={r.estado || ESTADO_INICIAL} disabled={actualizando} aria-label="Estado"
              onChange={e => onCambiarEstado(r.id, e.target.value)}
              className="border border-slate-300 rounded-xl px-3 py-1.5 text-sm bg-white text-slate-700 disabled:opacity-50">
              {ESTADOS.map(e => <option key={e}>{e}</option>)}
            </select>
          )}
          {puedeEliminar && (
            <button type="button" onClick={() => onEliminar(r)} disabled={actualizando}
              className="flex items-center justify-center gap-1.5 border border-red-200 bg-white text-red-700 hover:bg-red-50 text-sm font-medium px-3 py-1.5 rounded-xl disabled:opacity-50">
              <IoTrashOutline /> Eliminar
            </button>
          )}
          <div className="flex items-center gap-2 sm:ml-auto">
            <button type="button" onClick={() => onEditar(r)} className={BTN_PRI}><IoCreateOutline /> Editar</button>
            <button type="button" onClick={() => onPDF(r)} disabled={generando} className={BTN_SEC}>
              <IoDownloadOutline /> {generando ? 'Generando...' : 'PDF'}
            </button>
            <button type="button" onClick={onCerrar} className={BTN_SEC}>Cerrar</button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function EliminacionPage() {
  const [registros,    setRegistros]    = useState([]);
  const [cargando,     setCargando]     = useState(true);
  const [errCarga,     setErrCarga]     = useState('');
  const [perfil,       setPerfil]       = useState(null);
  const [accessToken,  setAccessToken]  = useState(null);

  const [busqueda,     setBusqueda]     = useState('');
  const [filtroEstado, setFiltroEstado] = useState('Todos');
  const [desde,        setDesde]        = useState('');
  const [hasta,        setHasta]        = useState('');

  const [modal,     setModal]     = useState(false);
  const [editando,  setEditando]  = useState(null);
  const [paso,      setPaso]      = useState('activo');
  const [form,      setForm]      = useState(VACIO);
  const [fotos,     setFotos]     = useState({ foto1: null, foto2: null });
  const [firma,     setFirma]     = useState(null);
  const [guardando, setGuardando] = useState(false);
  const [errModal,  setErrModal]  = useState('');
  const [inv,       setInv]       = useState(null);

  const [seleccion,    setSeleccion]    = useState(null);
  const [actualizando, setActualizando] = useState(false);
  const [generando,    setGenerando]    = useState(false);
  const [errDetalle,   setErrDetalle]   = useState('');

  const set = campo => valor => setForm(f => ({ ...f, [campo]: valor }));

  async function cargar() {
    setCargando(true);
    const { data, error } = await supabase.from('eliminacion_informacion')
      .select('*').order('created_at', { ascending: false });
    // 42P01 / PGRST205: la tabla todavía no existe en Supabase
    setErrCarga(!error ? '' : ['42P01', 'PGRST205'].includes(error.code)
      ? 'Falta crear la tabla de este módulo en Supabase (supabase/eliminacion_informacion.sql).'
      : `No se pudieron cargar los registros: ${error.message}`);
    setRegistros(data || []);
    setCargando(false);
  }

  useEffect(() => {
    async function init() {
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        setAccessToken(session.access_token);
        const { data } = await supabase.from('profiles').select('*').eq('id', session.user.id).single();
        setPerfil(data);
      }
      await cargar();
    }
    init();
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, session) => {
      setAccessToken(session?.access_token || null);
    });
    return () => subscription.unsubscribe();
  }, []);

  // Busca el activo en inventario mientras se escribe el código
  useEffect(() => {
    const codigo = form.codigo_activo.trim();
    let vigente = true;
    const espera = setTimeout(async () => {
      if (!modal || !codigo) { setInv(null); return; }
      const { data } = await supabase.from('inventario').select('activo,tipo,marca,modelo,serie')
        .eq('activo', codigo).limit(1).maybeSingle();
      if (vigente) setInv(data || null);
    }, 500);
    return () => { vigente = false; clearTimeout(espera); };
  }, [form.codigo_activo, modal]);

  function autocompletar() {
    setForm(f => ({
      ...f,
      tipo_activo:  inv.tipo   || f.tipo_activo,
      marca:        inv.marca  || f.marca,
      modelo:       inv.modelo || f.modelo,
      numero_serie: inv.serie  || f.numero_serie,
    }));
    setInv(null);
  }

  function srcFoto(f) {
    if (!f) return null;
    if (f.driveId) return `/api/drive-foto?id=${encodeURIComponent(f.driveId)}${accessToken ? `&token=${encodeURIComponent(accessToken)}` : ''}`;
    return f.dataUrl || null;
  }

  function abrirNuevo() {
    setEditando(null);
    setForm({ ...VACIO, fecha: hoyISO(), elaborado_por: perfil?.nombre || '' });
    setFotos({ foto1: null, foto2: null });
    setFirma(null); setErrModal(''); setInv(null); setPaso('activo'); setModal(true);
  }

  function abrirEdicion(r) {
    setSeleccion(null);
    setEditando(r);
    setForm(Object.fromEntries(CAMPOS_FORM.map(k => [k, r[k] ?? VACIO[k]])));
    const conVista = f => (f ? { ...f, preview: srcFoto(f) } : null);
    setFotos({ foto1: conVista(r.fotos?.foto1), foto2: conVista(r.fotos?.foto2) });
    setFirma(r.firma || null); setErrModal(''); setInv(null); setPaso('activo'); setModal(true);
  }

  function validar() {
    const faltas = [
      [!form.fecha,                  'Indica la fecha', 'activo'],
      [!form.codigo_activo.trim(),   'Indica el código de activo', 'activo'],
      [!/^\d+$/.test(form.codigo_activo.trim()), 'El código de activo solo debe llevar números', 'activo'],
      [!form.tipo_activo.trim(),     'Indica el tipo de activo', 'activo'],
      [!form.marca.trim(),           'Indica la marca', 'activo'],
      [!form.modelo.trim(),          'Indica el modelo', 'activo'],
      [!form.numero_serie.trim(),    'Indica el número de serie', 'activo'],
      [!form.motivo,                 'Selecciona el motivo de eliminación', 'eliminacion'],
      [form.motivo === 'Otro' && !form.motivo_otro.trim(), 'Especifica el otro motivo', 'eliminacion'],
      [!form.tipos.length,           'Selecciona al menos un tipo de eliminación', 'eliminacion'],
      [form.tipos.includes('Otro') && !form.tipo_otro.trim(), 'Especifica el otro tipo de eliminación', 'eliminacion'],
      [!fotos.foto1 && !fotos.foto2, 'Agrega al menos una imagen', 'imagenes'],
      [fotos.foto1?.uploading || fotos.foto2?.uploading, 'Espera a que las imágenes terminen de subir', 'imagenes'],
      [!form.elaborado_por.trim(),   'Indica quién elaboró el formato', 'firma'],
    ];
    return faltas.find(([falta]) => falta);
  }

  async function guardar(e) {
    e.preventDefault();
    // Enter en un paso intermedio avanza; solo el último paso guarda
    const i = PASOS.findIndex(p => p.key === paso);
    if (i < PASOS.length - 1) { setPaso(PASOS[i + 1].key); return; }

    const falta = validar();
    if (falta) { setErrModal(falta[1]); setPaso(falta[2]); return; }
    setErrModal('');
    setGuardando(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Tu sesión expiró, inicia sesión de nuevo');

      const foto = f => (f?.driveId ? { driveId: f.driveId } : f?.dataUrl ? { dataUrl: f.dataUrl } : null);
      const limpio = sanitizarObjeto(form);
      const fila = {
        ...limpio,
        motivo_otro: form.motivo === 'Otro' ? limpio.motivo_otro : null,
        tipo_otro:   form.tipos.includes('Otro') ? limpio.tipo_otro : null,
        fotos: { foto1: foto(fotos.foto1), foto2: foto(fotos.foto2) },
        firma,
      };
      // El estado sigue a la firma solo cuando la firma cambió (pudo firmarse en papel)
      if (!editando || firma !== (editando.firma || null)) {
        fila.estado = firma ? 'Firmada' : ESTADO_INICIAL;
      }

      const { error } = editando
        ? await supabase.from('eliminacion_informacion').update(fila).eq('id', editando.id)
        : await supabase.from('eliminacion_informacion').insert({ ...fila, tecnico_id: user.id, tecnico_nombre: perfil?.nombre || '' });
      if (error) throw error;

      setModal(false);
      await cargar();
    } catch (err) {
      setErrModal(`No se pudo guardar: ${err.message || 'intenta de nuevo'}`);
    } finally {
      setGuardando(false);
    }
  }

  async function cambiarEstado(id, estado) {
    setActualizando(true);
    const { error } = await supabase.from('eliminacion_informacion').update({ estado }).eq('id', id);
    if (error) setErrDetalle(`No se pudo cambiar el estado: ${error.message}`);
    else {
      setRegistros(prev => prev.map(r => (r.id === id ? { ...r, estado } : r)));
      setSeleccion(prev => (prev?.id === id ? { ...prev, estado } : prev));
    }
    setActualizando(false);
  }

  async function eliminar(r) {
    if (!confirm(`¿Eliminar el registro del activo ${r.codigo_activo}? Esta acción no se puede deshacer.`)) return;
    setActualizando(true); setErrDetalle('');
    const { data, error } = await supabase.from('eliminacion_informacion').delete().eq('id', r.id).select('id');
    if (error) setErrDetalle(`No se pudo eliminar: ${error.message}`);
    // Sin permiso la base no da error: simplemente no borra nada
    else if (!data?.length) setErrDetalle('No se eliminó: ya no existe o no tienes permiso para eliminarlo.');
    else {
      setRegistros(prev => prev.filter(x => x.id !== r.id));
      setSeleccion(null);
    }
    setActualizando(false);
  }

  async function bajarPDF(r) {
    setGenerando(true); setErrDetalle('');
    try {
      const fallidas = await descargarPdfEliminacion(r);
      if (fallidas.length) setErrDetalle(`El PDF se descargó sin ${fallidas.join(' ni ')}: no se pudo cargar la imagen.`);
    } catch (err) {
      setErrDetalle(`No se pudo generar el PDF: ${err.message}`);
    } finally {
      setGenerando(false);
    }
  }

  async function bajarExcel() {
    const XLSX = await import('xlsx');
    const hoja = XLSX.utils.json_to_sheet(filtrados.map(r => ({
      'Fecha': fechaCorta(r.fecha), 'Código de activo': r.codigo_activo, 'Tipo de activo': r.tipo_activo,
      'Marca': r.marca, 'Modelo': r.modelo, 'Número de serie': r.numero_serie,
      'Motivo': textoMotivo(r), 'Tipo de eliminación': textoTipos(r),
      'Observaciones': (r.observaciones || '').replace(/\n/g, ' '),
      'Elaborado por': r.elaborado_por, 'Registrado por': r.tecnico_nombre, 'Estado': r.estado,
    })));
    hoja['!cols'] = [12, 16, 18, 14, 18, 18, 26, 42, 42, 24, 24, 20].map(wch => ({ wch }));
    const libro = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(libro, hoja, 'Eliminación');
    XLSX.writeFile(libro, `Eliminacion_informacion_${hoyISO()}.xlsx`);
  }

  const q = busqueda.trim().toLowerCase();
  const filtrados = registros.filter(r =>
    (!q || [r.codigo_activo, r.tipo_activo, r.marca, r.modelo, r.numero_serie, r.elaborado_por, r.tecnico_nombre]
      .some(v => (v || '').toLowerCase().includes(q))) &&
    (filtroEstado === 'Todos' || r.estado === filtroEstado) &&
    (!desde || r.fecha >= desde) && (!hasta || r.fecha <= hasta));

  const indice    = PASOS.findIndex(p => p.key === paso);
  const hayFiltro = q || filtroEstado !== 'Todos' || desde || hasta;

  return (
    <div className="p-4 sm:p-5 space-y-3">
      <Encabezado titulo="Eliminación de Información" detalle="Borrado de medios de almacenamiento, formato GINFS-F-1621">
        <button type="button" onClick={abrirNuevo} className={BTN_PRI}><IoAddOutline className="text-base" /> Nueva eliminación</button>
      </Encabezado>

      {!cargando && !errCarga && (
        <Metricas items={[
          { l: 'Total', v: registros.length },
          { l: 'Pendiente de firmar', v: registros.filter(r => r.estado !== 'Firmada').length, tono: 'aviso' },
          { l: 'Firmadas', v: registros.filter(r => r.estado === 'Firmada').length, tono: 'ok' },
        ]} />
      )}

      {/* ── Filtros ── */}
      <div className="flex flex-col lg:flex-row lg:items-center gap-2">
        <div className="relative flex-1">
          <IoSearchOutline aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input type="text" value={busqueda} onChange={e => setBusqueda(e.target.value)}
            placeholder="Buscar por código, activo, serie, responsable..." aria-label="Buscar"
            className="w-full pl-9 pr-3 py-1.5 border border-slate-300 rounded-xl text-sm bg-white placeholder-slate-400 focus:border-indigo-500 focus:outline-none" />
        </div>
        <select value={filtroEstado} onChange={e => setFiltroEstado(e.target.value)} aria-label="Filtrar por estado"
          className="border border-slate-300 rounded-xl px-3 py-1.5 text-sm bg-white text-slate-700">
          {['Todos', ...ESTADOS].map(e => <option key={e}>{e}</option>)}
        </select>
        <div className="flex flex-col sm:flex-row gap-2">
          <label className="flex flex-1 items-center gap-1.5 text-xs text-slate-500">Desde
            <input type="date" value={desde} onChange={e => setDesde(e.target.value)}
              className="flex-1 min-w-0 border border-slate-300 rounded-xl px-2 py-1.5 text-sm bg-white text-slate-700" />
          </label>
          <label className="flex flex-1 items-center gap-1.5 text-xs text-slate-500">Hasta
            <input type="date" value={hasta} onChange={e => setHasta(e.target.value)}
              className="flex-1 min-w-0 border border-slate-300 rounded-xl px-2 py-1.5 text-sm bg-white text-slate-700" />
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
          <p className="text-sm font-medium text-slate-800">Sin registros</p>
          <p className="text-xs text-slate-500 mt-1">{hayFiltro ? 'Prueba con otros filtros' : 'Usa "Nueva eliminación" para llenar el primer formato'}</p>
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
          <div role="dialog" aria-modal="true" aria-label={editando ? 'Editar eliminación' : 'Nueva eliminación'}
            className="bg-white rounded-2xl w-full max-w-2xl flex flex-col max-h-[92vh] modal-enter">
            <CabeceraModal titulo={editando ? 'Editar eliminación' : 'Nueva eliminación'} detalle="Formato GINFS-F-1621" onCerrar={() => setModal(false)} />

            <div className="flex overflow-x-auto border-b border-slate-200 bg-slate-50 px-2 shrink-0">
              {PASOS.map((p, i) => (
                <button key={p.key} type="button" onClick={() => setPaso(p.key)} aria-current={paso === p.key ? 'step' : undefined}
                  className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium shrink-0 border-b-2 ${paso === p.key ? 'text-indigo-700 border-indigo-600' : 'text-slate-500 hover:text-slate-700 border-transparent'}`}>
                  <span className={`w-5 h-5 rounded-full text-[11px] flex items-center justify-center ${paso === p.key ? 'bg-indigo-600 text-white' : 'bg-slate-300 text-slate-600'}`}>{i + 1}</span>
                  {p.label}
                </button>
              ))}
            </div>

            <form onSubmit={guardar} className="flex flex-col flex-1 overflow-hidden">
              <div className="flex-1 overflow-y-auto px-6 py-5">
                {paso === 'activo' && (
                  <>
                    <SeccionH titulo="Datos del activo" />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
                      <Campo label="Fecha" type="date" value={form.fecha} onChange={set('fecha')} />
                      <Campo label="Código de Activo" value={form.codigo_activo} onChange={v => set('codigo_activo')(v.replace(/\D/g, ''))} inputMode="numeric" placeholder="Solo números, se busca en inventario" />
                    </div>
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
                      <Campo label="Tipo de Activo" value={form.tipo_activo} onChange={set('tipo_activo')} placeholder="Laptop, Desktop, Disco duro..." />
                      <Campo label="Marca" value={form.marca} onChange={set('marca')} />
                      <Campo label="Modelo" value={form.modelo} onChange={set('modelo')} />
                      <Campo label="Número de Serie" value={form.numero_serie} onChange={set('numero_serie')} />
                    </div>
                  </>
                )}

                {paso === 'eliminacion' && (
                  <>
                    <SeccionH titulo="Motivo de eliminación" />
                    <div role="radiogroup" aria-label="Motivo de eliminación" className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 mb-3">
                      {MOTIVOS.map(m => (
                        <label key={m} className={`flex items-center gap-2 px-2.5 py-1.5 border rounded text-sm cursor-pointer ${form.motivo === m ? 'border-indigo-600 bg-indigo-50 text-indigo-700 font-medium' : 'border-slate-300 text-slate-700 hover:bg-slate-50'}`}>
                          <input type="radio" name="motivo" checked={form.motivo === m} onChange={() => set('motivo')(m)} className="accent-indigo-600" />
                          {m}
                        </label>
                      ))}
                    </div>
                    {form.motivo === 'Otro' && (
                      <CampoRenglones label="Especifique el motivo" value={form.motivo_otro} onChange={set('motivo_otro')} limites={RENGLONES_OTRO} />
                    )}

                    <SeccionH titulo="Tipo de eliminación" />
                    <p className="text-xs text-slate-500 mb-2">Puedes marcar más de uno</p>
                    {TIPOS.map(t => (
                      <Check key={t} label={t} value={form.tipos.includes(t)}
                        onChange={v => setForm(f => ({ ...f, tipos: TIPOS.filter(x => (x === t ? v : f.tipos.includes(x))) }))} />
                    ))}
                    {form.tipos.includes('Otro') && (
                      <CampoRenglones label="Especifique el tipo de eliminación" value={form.tipo_otro} onChange={set('tipo_otro')} limites={RENGLONES_OTRO} />
                    )}

                    <SeccionH titulo="Observaciones" />
                    <CampoRenglones label="Observaciones (opcional)" value={form.observaciones} onChange={set('observaciones')} limites={RENGLONES_OBSERVACIONES} />
                  </>
                )}

                {paso === 'imagenes' && (
                  <>
                    <p className="text-xs text-slate-500 mb-3">Evidencia de la eliminación. Aparecen en el cuadro &quot;Imágenes&quot; del PDF, una o dos.</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <FotoInput label="Imagen 1" valor={fotos.foto1} onChange={v => setFotos(f => ({ ...f, foto1: v }))} />
                      <FotoInput label="Imagen 2" valor={fotos.foto2} onChange={v => setFotos(f => ({ ...f, foto2: v }))} />
                    </div>
                  </>
                )}

                {paso === 'firma' && (
                  <>
                    <Campo label="Elaborado por" value={form.elaborado_por} onChange={set('elaborado_por')} />
                    <FirmaCanvas firma={firma} onChange={setFirma} />
                  </>
                )}
              </div>

              {errModal && <p role="alert" className="mx-6 mb-3 text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-1.5">{errModal}</p>}

              <div className="flex gap-3 px-6 py-3 border-t border-slate-200 bg-slate-50 rounded-b-2xl">
                <button type="button" onClick={() => (indice === 0 ? setModal(false) : setPaso(PASOS[indice - 1].key))} className={`${BTN_SEC} flex-1`}>
                  {indice === 0 ? 'Cancelar' : 'Anterior'}
                </button>
                <button type="submit" disabled={guardando} className={`${BTN_PRI} flex-1`}>
                  {indice < PASOS.length - 1 ? 'Siguiente' : guardando ? 'Guardando...' : editando ? 'Guardar cambios' : 'Guardar eliminación'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {seleccion && (
        <ModalDetalle r={seleccion} onCerrar={() => setSeleccion(null)} onEditar={abrirEdicion}
          onPDF={bajarPDF} generando={generando} errPdf={errDetalle} srcFoto={srcFoto}
          esSupervisor={perfil?.rol === 'supervisor'} onCambiarEstado={cambiarEstado} actualizando={actualizando}
          puedeEliminar={perfil?.rol === 'supervisor' || (!!perfil && seleccion.tecnico_id === perfil.id)} onEliminar={eliminar} />
      )}
    </div>
  );
}
