'use client';
import { useEffect, useState, useRef } from 'react';
import { supabase } from '../../../lib/supabase';
import { abrirPDF, descargarPdfsBajas } from '../../../lib/generarPdf';
import { descargarExcel } from '../../../lib/generarExcel';
import { sanitizarObjeto } from '../../../lib/sanitizar';
import { enListado, numeroDeEmpresa, numerosDeEmpresa, useCatalogos } from '../../../lib/catalogos';
import { IoDownloadOutline } from 'react-icons/io5';
import Ico from '../../components/Ico';
import { BTN_PRI } from '../../components/Ventana';
import { Encabezado, Estado, Metricas, Tabla } from '../../components/Consola';
import { Campo, CampoLineas, CampoListado, Check, FotoInput, PanelFirmas, SeccionH } from '../../components/Formulario';
import { FIRMANTES, NOTA_GERENTE, firmasDe, limpiarBaja, nombresDe } from '../../../lib/firmasBaja';

const ESTADOS = ['Todos', 'Pendiente de firmar', 'Firmadas', 'Enviado a Gerencia', 'Entregadas a AF', 'De baja'];
const MESES_ES     = ['Enero','Febrero','Marzo','Abril','Mayo','Junio',
                      'Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];

function fechaLocalISO(fechaStr) {
  const d = new Date(fechaStr);
  if (isNaN(d)) return '';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function fechaHoyISO() {
  return fechaLocalISO(new Date());
}


const ESTADO_CFG = {
  'Pendiente de firmar': { bg:'bg-amber-100',   text:'text-amber-900',   dot:'bg-amber-500',   border:'border-amber-300'   },
  'Firmado':             { bg:'bg-blue-100',    text:'text-blue-900',    dot:'bg-blue-500',    border:'border-blue-300'    },
  'Procesado':           { bg:'bg-emerald-100', text:'text-emerald-900', dot:'bg-emerald-600', border:'border-emerald-300' },
  'Rechazado':           { bg:'bg-red-100',     text:'text-red-900',     dot:'bg-red-500',     border:'border-red-300'     },
  'Firmadas':            { bg:'bg-blue-100',    text:'text-blue-900',    dot:'bg-blue-500',    border:'border-blue-300'    },
  'Enviado a Gerencia':  { bg:'bg-indigo-100',  text:'text-indigo-900',  dot:'bg-indigo-500',  border:'border-indigo-300'  },
  'Entregadas a AF':     { bg:'bg-purple-100',  text:'text-purple-900',  dot:'bg-purple-500',  border:'border-purple-300'  },
  'De baja':             { bg:'bg-slate-200',   text:'text-slate-800',   dot:'bg-slate-500',   border:'border-slate-400'   },
};

const BadgeEstado = ({ estado }) => <Estado valor={estado || 'Pendiente de firmar'} />;

const DIAG_VACIO = {
  nombre:'', codigo:'', empresa:'', puesto:'', area:'',
  codigoActivo:'', procesador:'', equipo:'', memoriaRam:'',
  marcaModelo:'', tarjetaMadre:'', sistemaOperativo:'',
  discoUsado:'', discoLibre:'',
  descripcionFalla:'', causaFalla:'', solucion:'', observaciones:'',
};
const BAJAS_VACIO = {
  numCompania:'', fechaBaja:'',
  motivoFuncionalidad:false, motivoDeterioro:false, motivoVenta:false,
  motivoRobo:false, motivoCatastrofe:false, motivoMalUso:false,
  procedeSI:false, procedeNO:false, colaboradorCobrar:'', codigoColaborador:'',
  estado:'Pendiente de firmar',
  denunciaMP:false, reclamoSeguro:false, actaNotarial:false,
  facturaVenta:false, diagnosticoTecnico:false, fotografia:false,
};

const campoFirma = quien => FIRMANTES.find(f => f.key === quien);

function motivoBaja(b) {
  if (!b) return '';
  if (b.motivoFuncionalidad) return 'Funcionalidad';
  if (b.motivoDeterioro)     return 'Deterioro';
  if (b.motivoVenta)         return 'Venta';
  if (b.motivoRobo)          return 'Robo';
  if (b.motivoCatastrofe)    return 'Catástrofe natural';
  if (b.motivoMalUso)        return 'Mal uso';
  return '';
}

/* ── Columnas del historial ── */
const COLS_BAJAS = [
  { t: 'Código',  v: r => r.diagnostico?.codigoActivo, cls: 'font-mono whitespace-nowrap' },
  { t: 'Equipo',  v: r => r.diagnostico?.marcaModelo || r.diagnostico?.equipo || 'Sin equipo', cls: 'font-medium' },
  { t: 'Empresa', v: r => r.diagnostico?.empresa, oculta: 'hidden lg:table-cell' },
  { t: 'Motivo',  v: r => motivoBaja(r.bajas || {}), oculta: 'hidden md:table-cell' },
  { t: 'Técnico', v: r => r.tecnico_nombre, oculta: 'hidden md:table-cell' },
  { t: 'Fecha',   v: r => r.created_at, cls: 'whitespace-nowrap', oculta: 'hidden sm:table-cell',
    c: r => new Date(r.created_at).toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' }) },
  { t: 'Estado',  v: r => r.estado || 'Pendiente de firmar', c: r => <BadgeEstado estado={r.estado} /> },
];

/* ── Modal de detalle de baja ── */
const DOCS_BAJA = [
  ['denunciaMP',         'Denuncia en MP'],
  ['reclamoSeguro',      'Reclamo de seguro'],
  ['actaNotarial',       'Acta notarial'],
  ['facturaVenta',       'Factura por venta'],
  ['diagnosticoTecnico', 'Diagnóstico técnico'],
  ['fotografia',         'Fotografía'],
];

function ModalDetalleBaja({ r, onCerrar, esSupervisor, onCambiarEstado, actualizando, onAbrirPDF, onDescargarExcel, srcFoto, onEditar }) {
  if (!r) return null;
  const d = r.diagnostico || {}, b = r.bajas || {};
  const foto1 = srcFoto(r.fotos?.foto1);
  const foto2 = srcFoto(r.fotos?.foto2);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50" onClick={onCerrar}>
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col modal-enter"
        onClick={e => e.stopPropagation()}>

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-slate-900 rounded-t-2xl">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-indigo-500/20 flex items-center justify-center">
              <svg className="w-4 h-4 text-indigo-300" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h3.75M9 15h3.75M9 18h3.75m3 .75H18a2.25 2.25 0 002.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 00-1.123-.08m-5.801 0c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 00.75-.75 2.25 2.25 0 00-.1-.664m-5.8 0A2.251 2.251 0 0113.5 2.25H15c1.012 0 1.867.668 2.15 1.586m-5.8 0c-.376.023-.75.05-1.124.08C9.095 4.01 8.25 4.973 8.25 6.108V8.25m0 0H4.875c-.621 0-1.125.504-1.125 1.125v11.25c0 .621.504 1.125 1.125 1.125h9.75c.621 0 1.125-.504 1.125-1.125V9.375c0-.621-.504-1.125-1.125-1.125H8.25z" />
              </svg>
            </div>
            <div>
              <h2 className="text-base font-bold text-white">Detalle de Baja</h2>
              <p className="text-indigo-300 text-xs">{new Date(r.created_at).toLocaleDateString('es-MX', { day:'2-digit', month:'long', year:'numeric' })}</p>
            </div>
          </div>
          <button onClick={onCerrar} className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-300 hover:text-white hover:bg-white/10">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Contenido */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">

          {/* Estado + Motivo */}
          <div className="flex items-center gap-2 flex-wrap">
            <BadgeEstado estado={r.estado} />
            {motivoBaja(b) && (
              <span className="inline-flex items-center gap-1 text-xs bg-slate-100 text-slate-700 border border-slate-200 rounded px-2.5 py-1 font-medium">
                <Ico e="📋" /> {motivoBaja(b)}
              </span>
            )}
          </div>

          {/* Responsable */}
          <section>
            <h3 className="text-xs font-bold text-indigo-700 border-l-2 border-indigo-500 pl-2 mb-3">Responsable del activo</h3>
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2 bg-slate-50 rounded-xl p-3">
                <p className="text-xs text-slate-500 mb-0.5">Nombre</p>
                <p className="text-sm font-semibold text-slate-800">{d.nombre || '—'}</p>
              </div>
              <div className="bg-slate-50 rounded-xl p-3">
                <p className="text-xs text-slate-500 mb-0.5">Código</p>
                <p className="text-sm font-mono font-medium text-slate-700">{d.codigo || '—'}</p>
              </div>
              <div className="bg-slate-50 rounded-xl p-3">
                <p className="text-xs text-slate-500 mb-0.5">Empresa</p>
                <p className="text-sm font-medium text-slate-700">{d.empresa || '—'}</p>
              </div>
              <div className="bg-slate-50 rounded-xl p-3">
                <p className="text-xs text-slate-500 mb-0.5">Puesto</p>
                <p className="text-sm font-medium text-slate-700">{d.puesto || '—'}</p>
              </div>
              <div className="bg-slate-50 rounded-xl p-3">
                <p className="text-xs text-slate-500 mb-0.5">Área</p>
                <p className="text-sm font-medium text-slate-700">{d.area || '—'}</p>
              </div>
            </div>
          </section>

          {/* Equipo */}
          <section>
            <h3 className="text-xs font-bold text-indigo-700 border-l-2 border-indigo-500 pl-2 mb-3">Descripción del equipo</h3>
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-slate-50 rounded-xl p-3">
                <p className="text-xs text-slate-500 mb-0.5">Código de activo</p>
                <p className="text-sm font-mono font-bold text-slate-800">{d.codigoActivo || '—'}</p>
              </div>
              <div className="bg-slate-50 rounded-xl p-3">
                <p className="text-xs text-slate-500 mb-0.5">Tipo de equipo</p>
                <p className="text-sm font-medium text-slate-700">{d.equipo || '—'}</p>
              </div>
              <div className="col-span-2 bg-slate-50 rounded-xl p-3">
                <p className="text-xs text-slate-500 mb-0.5">Marca y Modelo</p>
                <p className="text-sm font-semibold text-slate-800">{d.marcaModelo || '—'}</p>
              </div>
              <div className="bg-slate-50 rounded-xl p-3">
                <p className="text-xs text-slate-500 mb-0.5">Procesador</p>
                <p className="text-sm font-medium text-slate-700">{d.procesador || '—'}</p>
              </div>
              <div className="bg-slate-50 rounded-xl p-3">
                <p className="text-xs text-slate-500 mb-0.5">RAM</p>
                <p className="text-sm font-medium text-slate-700">{d.memoriaRam || '—'}</p>
              </div>
              <div className="bg-slate-50 rounded-xl p-3">
                <p className="text-xs text-slate-500 mb-0.5">Disco usado</p>
                <p className="text-sm font-medium text-slate-700">{d.discoUsado || '—'}</p>
              </div>
              <div className="bg-slate-50 rounded-xl p-3">
                <p className="text-xs text-slate-500 mb-0.5">Disco libre</p>
                <p className="text-sm font-medium text-slate-700">{d.discoLibre || '—'}</p>
              </div>
              <div className="col-span-2 bg-slate-50 rounded-xl p-3">
                <p className="text-xs text-slate-500 mb-0.5">Sistema Operativo</p>
                <p className="text-sm font-medium text-slate-700">{d.sistemaOperativo || '—'}</p>
              </div>
            </div>
          </section>

          {/* Diagnóstico */}
          <section>
            <h3 className="text-xs font-bold text-indigo-700 border-l-2 border-indigo-500 pl-2 mb-3">Diagnóstico técnico</h3>
            <div className="space-y-2">
              {[
                ['Descripción de la falla', d.descripcionFalla],
                ['Causa de la falla',        d.causaFalla],
                ['Solución',                 d.solucion],
                ['Observaciones',            d.observaciones],
              ].filter(([, v]) => v).map(([lbl, val]) => (
                <div key={lbl} className="bg-slate-50 rounded-xl p-3">
                  <p className="text-xs text-slate-500 mb-0.5">{lbl}</p>
                  <p className="text-sm text-slate-700 whitespace-pre-line leading-snug">{val}</p>
                </div>
              ))}
            </div>
          </section>

          {/* Datos de baja */}
          <section>
            <h3 className="text-xs font-bold text-indigo-700 border-l-2 border-indigo-500 pl-2 mb-3">Datos de baja</h3>
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-slate-50 rounded-xl p-3">
                <p className="text-xs text-slate-500 mb-0.5">N° Compañía</p>
                <p className="text-sm font-mono font-medium text-slate-700">{b.numCompania || '—'}</p>
              </div>
              <div className="bg-slate-50 rounded-xl p-3">
                <p className="text-xs text-slate-500 mb-0.5">Fecha de baja</p>
                <p className="text-sm font-medium text-slate-700">{b.fechaBaja || '—'}</p>
              </div>
              <div className="bg-slate-50 rounded-xl p-3">
                <p className="text-xs text-slate-500 mb-0.5">Procede cobro</p>
                <p className="text-sm font-medium text-slate-700">{b.procedeSI ? 'Sí' : b.procedeNO ? 'No' : '—'}</p>
              </div>
              {b.procedeSI && (
                <div className="bg-slate-50 rounded-xl p-3">
                  <p className="text-xs text-slate-500 mb-0.5">Colaborador a cobrar</p>
                  <p className="text-sm font-medium text-slate-700">{b.colaboradorCobrar || '—'}{b.codigoColaborador ? ` (${b.codigoColaborador})` : ''}</p>
                </div>
              )}
            </div>
            {DOCS_BAJA.some(([k]) => b[k]) && (
              <div className="mt-3 bg-slate-50 rounded-xl p-3">
                <p className="text-xs text-slate-500 mb-2">Documentos que acompañan</p>
                <div className="flex flex-wrap gap-1.5">
                  {DOCS_BAJA.filter(([k]) => b[k]).map(([k, lbl]) => (
                    <span key={k} className="text-[11px] bg-indigo-100 text-indigo-800 border border-indigo-200 rounded px-2 py-0.5 font-semibold">✓ {lbl}</span>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* Fotos */}
          {(foto1 || foto2) && (
            <section>
              <h3 className="text-xs font-bold text-indigo-700 border-l-2 border-indigo-500 pl-2 mb-3">Fotografías</h3>
              <div className="grid grid-cols-2 gap-3">
                {foto1 && (
                  <div>
                    <p className="text-[11px] text-slate-400 mb-1.5">Foto 1</p>
                    <img src={foto1} alt="Foto 1" className="w-full h-36 object-cover rounded-xl border border-slate-200" />
                  </div>
                )}
                {foto2 && (
                  <div>
                    <p className="text-[11px] text-slate-400 mb-1.5">Foto 2</p>
                    <img src={foto2} alt="Foto 2" className="w-full h-36 object-cover rounded-xl border border-slate-200" />
                  </div>
                )}
              </div>
            </section>
          )}

          {/* Firmas */}
          <section>
            <h3 className="text-xs font-bold text-indigo-700 border-l-2 border-indigo-500 pl-2 mb-3">Firmas</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {FIRMANTES.map(({ key, titulo }) => (
                <div key={key} className="bg-slate-50 rounded-xl p-3">
                  <p className="text-xs text-slate-500 mb-0.5">{titulo}</p>
                  <p className="text-sm font-medium text-slate-700 mb-2">{nombresDe(b, d)[key] || '—'}</p>
                  {firmasDe(b)[key]
                    ? <img src={firmasDe(b)[key]} alt={`Firma: ${titulo}`} className="w-full h-20 object-contain bg-white border border-slate-200 rounded-lg" />
                    : <p className="text-xs text-amber-700">Sin firma</p>}
                </div>
              ))}
            </div>
          </section>

          {/* Técnico */}
          <div className="bg-slate-50 rounded-xl p-3">
            <p className="text-xs text-slate-500 mb-0.5">Registrado por</p>
            <p className="text-sm font-semibold text-slate-800">{r.tecnico_nombre || '—'}</p>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-100 bg-slate-50 rounded-b-2xl flex flex-col sm:flex-row gap-3 items-center">
          {esSupervisor && (
            <select value={r.estado || 'Pendiente de firmar'} disabled={actualizando === r.id}
              onChange={e => onCambiarEstado(r.id, e.target.value)}
              className="border border-slate-300 rounded-xl px-3 py-2 text-xs bg-white focus:border-indigo-500 focus:outline-none font-semibold text-slate-700 disabled:opacity-50">
              {ESTADOS.filter(e => e !== 'Todos').map(e => <option key={e}>{e}</option>)}
            </select>
          )}
          <div className="flex items-center gap-2 sm:ml-auto">
            <button onClick={() => onEditar(r)}
              className="flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium px-4 py-2 rounded-xl transition-colors">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zm0 0L19.5 7.125" />
              </svg>
              Editar
            </button>
            <button onClick={() => onAbrirPDF(r)}
              className="flex items-center gap-1.5 border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-sm font-medium px-4 py-2 rounded-xl transition-colors">
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                <path d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4z" />
              </svg>
              PDF
            </button>
            <button onClick={() => onDescargarExcel(r)}
              className="flex items-center gap-1.5 border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-sm font-medium px-4 py-2 rounded-xl transition-colors">
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                <path d="M3 3a1 1 0 000 2v8a2 2 0 002 2h2.586l-1.293 1.293a1 1 0 101.414 1.414L10 15.414l2.293 2.293a1 1 0 001.414-1.414L12.414 15H15a2 2 0 002-2V5a1 1 0 100-2H3zm11 4a1 1 0 10-2 0v4a1 1 0 102 0V7zm-3 1a1 1 0 10-2 0v3a1 1 0 102 0V8zM8 9a1 1 0 00-2 0v2a1 1 0 102 0V9z" />
              </svg>
              Excel
            </button>
            <button onClick={onCerrar} className="bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-medium px-4 py-2 rounded-xl transition-colors">
              Cerrar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function BajasPage() {
  const [registros,    setRegistros]    = useState([]);
  const [cargando,     setCargando]     = useState(true);
  const [busqueda,     setBusqueda]     = useState('');
  const [filtroEstado, setFiltroEstado] = useState('Todos');
  const [filtroDesde,  setFiltroDesde]  = useState('');
  const [filtroHasta,  setFiltroHasta]  = useState('');
  const [actualizando, setActualizando] = useState(null);
  const [perfil,       setPerfil]       = useState(null);

  const [modal,          setModal]          = useState(false);
  const [tab,            setTab]            = useState('diagnostico');
  const [diag,           setDiag]          = useState(DIAG_VACIO);
  const [bajas,          setBajas]         = useState(BAJAS_VACIO);
  const [fotos,          setFotos]         = useState({ foto1: null, foto2: null });
  const [guardando,      setGuardando]     = useState(false);
  const [errModal,       setErrModal]      = useState('');
  const [modoEdicion,    setModoEdicion]   = useState(false);
  const [registroEditando, setRegistroEditando] = useState(null);

  const [invEncontrado, setInvEncontrado] = useState(null);
  const { empresas, nombresEmpresas, ubicaciones } = useCatalogos();
  const debounceRef = useRef(null);
  const [seleccion,    setSeleccion]    = useState(null);
  const [marcadas,     setMarcadas]     = useState([]);     // ids de las bajas elegidas para descargar
  const [avance,       setAvance]       = useState(null);   // cuántos PDF van, o null si no se está descargando
  const [avisoPdf,     setAvisoPdf]     = useState('');
  const [accessToken,  setAccessToken]  = useState(null);

  useEffect(() => {
    async function init() {
      const { data: { session } } = await supabase.auth.getSession();
      let p = null;
      if (session) {
        setAccessToken(session.access_token);
        const { data: perfData } = await supabase.from('profiles').select('*').eq('id', session.user.id).single();
        p = perfData;
        setPerfil(p);
      }
      await cargarRegistros(p);
    }
    init();
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, session) => {
      setAccessToken(session?.access_token || null);
    });
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    setInvEncontrado(null);
    if (!diag.codigoActivo?.trim()) return;
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      const { data } = await supabase.from('inventario').select('*')
        .ilike('activo', diag.codigoActivo.trim()).limit(1).maybeSingle();
      if (data) setInvEncontrado(data);
    }, 600);
    return () => clearTimeout(debounceRef.current);
  }, [diag.codigoActivo]);

  // El N° de compañía es el que está registrado con esa empresa
  function elegirEmpresa(empresa) {
    setDiag(d => ({ ...d, empresa }));
    if (empresas.length) setBajas(b => ({ ...b, numCompania: numeroDeEmpresa(empresas, empresa) }));
  }

  function autocompletar() {
    if (!invEncontrado) return;
    const empresaInv = empresas.length ? enListado(nombresEmpresas, invEncontrado.empresa) : invEncontrado.empresa;
    if (empresaInv) elegirEmpresa(empresaInv);
    setDiag(d => ({
      ...d,
      nombre:      invEncontrado.responsable_activo || d.nombre,
      equipo:      invEncontrado.tipo               || d.equipo,
      memoriaRam:  invEncontrado.ram                || d.memoriaRam,
      marcaModelo: [invEncontrado.marca, invEncontrado.modelo].filter(Boolean).join(' ') || d.marcaModelo,
      procesador:  [invEncontrado.familia, invEncontrado.frec].filter(Boolean).join(' ') || d.procesador,
    }));
    setInvEncontrado(null);
  }

  async function cargarRegistros(perfilActual) {
    setCargando(true);
    const { data: { user } } = await supabase.auth.getUser();
    const { data, error } = await supabase
      .from('registros')
      .select('*')
      .order('created_at', { ascending: false });

    if (!error) {
      // Para registros viejos sin tecnico_nombre: si el tecnico_id coincide con
      // el usuario actual (siempre podemos leer nuestro propio perfil), usamos
      // el nombre del perfil como respaldo.
      const p = perfilActual ?? perfil;
      setRegistros((data || []).map(r => ({
        ...r,
        tecnico_nombre: r.tecnico_nombre ||
          (r.tecnico_id === user?.id ? p?.nombre : null) ||
          '',
      })));
    } else {
      setRegistros([]);
    }
    setCargando(false);
  }

  async function cambiarEstado(id, nuevoEstado) {
    setActualizando(id);
    const { error } = await supabase.from('registros').update({ estado: nuevoEstado }).eq('id', id);
    if (!error) {
      setRegistros(prev => prev.map(r => r.id === id ? { ...r, estado: nuevoEstado } : r));
      setSeleccion(prev => prev?.id === id ? { ...prev, estado: nuevoEstado } : prev);
    }
    setActualizando(null);

    // Sincronizar estado con Google Sheets (no bloquea si falla)
    fetch('/api/sheets-sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        accion: 'actualizar_estado',
        registro: { id, estado: nuevoEstado },
      }),
    }).catch(e => console.warn('[sheets-sync estado]', e));
  }

  async function guardarBaja(e) {
    e.preventDefault();
    setErrModal('');

    // ── Validar campos requeridos ──
    const requeridos = [
      [diag.nombre,           'Nombre del responsable',   'diagnostico'],
      [diag.codigo,           'Código del responsable',   'diagnostico'],
      [diag.empresa,          'Empresa',                  'diagnostico'],
      [diag.area,             'Área',                     'diagnostico'],
      [diag.codigoActivo,     'Código de Activo',         'diagnostico'],
      [diag.equipo,           'Equipo (tipo)',             'diagnostico'],
      [diag.marcaModelo,      'Marca y Modelo',           'diagnostico'],
      [diag.sistemaOperativo, 'Sistema Operativo',        'diagnostico'],
      [diag.descripcionFalla, 'Descripción de la Falla',  'diagnostico'],
      [diag.causaFalla,       'Causa de la Falla',        'diagnostico'],
      [diag.solucion,         'Solución',                 'diagnostico'],
    ];
    for (const [val, etiqueta, pestana] of requeridos) {
      if (!val?.trim()) {
        setErrModal(`Campo requerido: ${etiqueta}`);
        setTab(pestana);
        return;
      }
    }
    if (!bajas.numCompania?.trim()) {
      setErrModal('Campo requerido: N° de Compañía');
      setTab('baja'); return;
    }
    if (!bajas.fechaBaja) {
      setErrModal('Campo requerido: Fecha de Baja');
      setTab('baja'); return;
    }
    const tieneMotivo =
      bajas.motivoFuncionalidad || bajas.motivoDeterioro || bajas.motivoVenta ||
      bajas.motivoRobo || bajas.motivoCatastrofe || bajas.motivoMalUso;
    if (!tieneMotivo) {
      setErrModal('Selecciona un Motivo de Baja');
      setTab('baja'); return;
    }
    if (!bajas.procedeSI && !bajas.procedeNO) {
      setErrModal('Indica si Procede Cobro');
      setTab('baja'); return;
    }
    if (!fotos.foto1 && !fotos.foto2) {
      setErrModal('Agrega al menos una fotografía');
      setTab('fotos'); return;
    }
    if (fotos.foto1?.uploading || fotos.foto2?.uploading) {
      setErrModal('Espera a que las fotos terminen de subir.');
      return;
    }

    setGuardando(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('No autenticado');

      // Guardar solo referencia a Drive (driveId) — nunca el base64 completo
      function serializarFoto(f) {
        if (!f) return null;
        if (f.driveId) return { driveId: f.driveId }; // ← Google Drive
        if (f.dataUrl) return { dataUrl: f.dataUrl };  // ← respaldo si Drive falló
        return null;
      }

      const fotosGuardadas = {
        foto1: serializarFoto(fotos.foto1),
        foto2: serializarFoto(fotos.foto2),
      };

      if (modoEdicion && registroEditando) {
        // ── ACTUALIZAR registro existente ──
        const { error } = await supabase.from('registros').update({
          diagnostico: sanitizarObjeto(diag),
          bajas:       limpiarBaja(bajas, sanitizarObjeto),
          fotos:       fotosGuardadas,
          estado:      bajas.estado || 'Pendiente de firmar',
        }).eq('id', registroEditando.id);
        if (error) throw error;

        setModal(false); setModoEdicion(false); setRegistroEditando(null);
        setDiag(DIAG_VACIO); setBajas(BAJAS_VACIO); setFotos({ foto1: null, foto2: null }); setTab('diagnostico');
        await cargarRegistros();
        return;
      }

      // ── CREAR nuevo registro ──
      // Obtener nombre del técnico ANTES del insert para guardarlo en el registro
      const { data: perfilData } = await supabase
        .from('profiles').select('nombre').eq('id', user.id).single();
      const tecnicoNombreGuardado = perfilData?.nombre || '';

      const { data: inserted, error } = await supabase.from('registros').insert({
        tecnico_id:    user.id,
        tecnico_nombre: tecnicoNombreGuardado,
        diagnostico:   sanitizarObjeto(diag),
        bajas:         limpiarBaja(bajas, sanitizarObjeto),
        fotos:         fotosGuardadas,
        archivos:      {},
        estado:        bajas.estado || 'Pendiente de firmar',
      }).select().single();
      if (error) throw error;

      // Sincronizar con Google Sheets (no bloquea si falla)
      fetch('/api/sheets-sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          accion: 'crear',
          registro: {
            ...inserted,
            fotos:         fotosGuardadas,
            fechaCreacion: inserted.created_at,
            tecnicoNombre: tecnicoNombreGuardado,
          },
        }),
      }).catch(e => console.warn('[sheets-sync]', e));

      setModal(false);
      setDiag(DIAG_VACIO); setBajas(BAJAS_VACIO); setFotos({ foto1: null, foto2: null }); setTab('diagnostico');
      await cargarRegistros();
    } catch (err) {
      setErrModal(err.message || 'Error al guardar');
    } finally {
      setGuardando(false);
    }
  }

  function abrirModal() {
    setModoEdicion(false); setRegistroEditando(null);
    setModal(true); setTab('diagnostico'); setDiag(DIAG_VACIO); setBajas(BAJAS_VACIO);
    setFotos({ foto1: null, foto2: null }); setErrModal(''); setInvEncontrado(null);
  }

  function abrirEdicion(r) {
    setModoEdicion(true); setRegistroEditando(r);
    setSeleccion(null);    // cerrar modal de detalle
    setDiag({ ...DIAG_VACIO, ...(r.diagnostico || {}) });
    setBajas({ ...BAJAS_VACIO, ...(r.bajas || {}) });
    // Reconstruir fotos para que FotoInput muestre preview
    setFotos({
      foto1: r.fotos?.foto1 ? { ...r.fotos.foto1, preview: srcFoto(r.fotos.foto1) } : null,
      foto2: r.fotos?.foto2 ? { ...r.fotos.foto2, preview: srcFoto(r.fotos.foto2) } : null,
    });
    setErrModal(''); setInvEncontrado(null);
    setTab('diagnostico'); setModal(true);
  }

  function srcFoto(f) {
    if (!f) return null;
    // driveId  → proxy autenticado /api/drive-foto
    // url      → Supabase Storage (registros del móvil) → proxy /api/foto
    // dataUrl  → base64 inline (registros viejos / respaldo)
    if (f.driveId)  return `/api/drive-foto?id=${encodeURIComponent(f.driveId)}${accessToken ? `&token=${encodeURIComponent(accessToken)}` : ''}`;
    if (f.url)      return f.url;
    if (f.dataUrl)  return f.dataUrl;
    return null;
  }

  const esSupervisor = perfil?.rol === 'supervisor';

  /* Meses con registros — formato 'YYYY-MM', ordenados de reciente a antiguo */
  const mesesDisponibles = (() => {
    const set = new Set();
    registros.forEach(r => {
      const d = new Date(r.created_at);
      set.add(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
    });
    return [...set].sort((a, b) => b.localeCompare(a));
  })();

  /* El mes es un atajo de las fechas Desde y Hasta */
  const finDeMes   = mk => { const [a, m] = mk.split('-').map(Number); return `${mk}-${new Date(a, m, 0).getDate()}`; };
  const mesElegido = mesesDisponibles.find(mk => filtroDesde === `${mk}-01` && filtroHasta === finDeMes(mk)) || '';
  function elegirMes(mk) {
    setFiltroDesde(mk && `${mk}-01`);
    setFiltroHasta(mk && finDeMes(mk));
  }

  const filtrados = registros.filter(r => {
    const d = r.diagnostico || {}, b = r.bajas || {};
    const q = busqueda.toLowerCase();
    const tecnicoNombre = (r.tecnico_nombre || '').toLowerCase();
    const ok = !q ||
      (d.codigoActivo || '').toLowerCase().includes(q) ||
      (d.nombre       || '').toLowerCase().includes(q) ||
      (d.empresa      || '').toLowerCase().includes(q) ||
      (d.equipo       || '').toLowerCase().includes(q) ||
      (d.marcaModelo  || '').toLowerCase().includes(q) ||
      (b.numCompania  || '').toLowerCase().includes(q) ||
      tecnicoNombre.includes(q);
    const fechaReg = fechaLocalISO(r.created_at);
    const okDesde = !filtroDesde || fechaReg >= filtroDesde;
    const okHasta = !filtroHasta || fechaReg <= filtroHasta;
    return ok && (filtroEstado === 'Todos' || r.estado === filtroEstado) && okDesde && okHasta;
  });

  /* ── Selección para descargar ── */
  const elegidas = registros.filter(r => marcadas.includes(r.id));
  const ocultas  = elegidas.filter(r => !filtrados.includes(r)).length;
  const todas    = filtrados.length > 0 && filtrados.every(r => marcadas.includes(r.id));
  const marcar   = id => setMarcadas(l => (l.includes(id) ? l.filter(x => x !== id) : [...l, id]));
  function marcarTodas() {
    const ids = filtrados.map(r => r.id);
    setMarcadas(l => (todas ? l.filter(id => !ids.includes(id)) : [...new Set([...l, ...ids])]));
  }
  async function descargarElegidas() {
    setAvance(0); setAvisoPdf('');
    try {
      const { fallidas, sinFotos } = await descargarPdfsBajas(elegidas, setAvance);
      setAvisoPdf([
        fallidas.length && `No se pudo generar el PDF de: ${fallidas.join(', ')}.`,
        sinFotos.length && `Se descargaron sin alguna de sus fotos: ${sinFotos.join(', ')}.`,
      ].filter(Boolean).join(' '));
    } catch (e) {
      setAvisoPdf(`No se pudieron descargar los PDF: ${e.message}`);
    } finally { setAvance(null); }
  }
  const columnas = [
    { t: 'Elegir', v: r => (marcadas.includes(r.id) ? 0 : 1), cls: 'w-16', c: r => (
      // Sin propagar: el clic en la fila abre el detalle
      <label onClick={e => e.stopPropagation()} className="inline-flex p-2 -m-2 cursor-pointer">
        <input type="checkbox" checked={marcadas.includes(r.id)} onChange={() => marcar(r.id)} disabled={avance !== null}
          aria-label={`Elegir la baja ${r.diagnostico?.codigoActivo || ''}`} className="w-4 h-4 accent-indigo-600 cursor-pointer" />
      </label>
    ) },
    ...COLS_BAJAS,
  ];

  const tabs = [
    { key:'diagnostico', label:'Diagnóstico', num: 1 },
    { key:'baja',        label:'Datos de baja', num: 2 },
    { key:'fotos',       label:'Fotos', num: 3 },
    { key:'firma',       label:'Firmas', num: 4 },
  ];

  return (
    <div className="space-y-0">
      <div className="p-4 sm:p-5 space-y-3">
        <Encabezado titulo="Bajas" detalle="Gestión de reportes de baja de activos">
          <button onClick={abrirModal}
            className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm rounded-xl px-3 py-1.5 font-bold">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
            </svg>
            Nueva baja
          </button>
        </Encabezado>

      {/* ── Tarjetas de totales ── */}
      {!cargando && (() => {
        const total      = registros.length;
        const pendientes = registros.filter(r => (r.estado || 'Pendiente de firmar') === 'Pendiente de firmar').length;
        const firmadas   = registros.filter(r => r.estado === 'Firmadas').length;
        const enGerencia = registros.filter(r => r.estado === 'Enviado a Gerencia').length;
        const entregadas = registros.filter(r => r.estado === 'Entregadas a AF').length;
        const deBaja     = registros.filter(r => r.estado === 'De baja').length;
        return (
          <Metricas items={[
            { l: 'Total',               v: total },
            { l: 'Pendiente de firmar', v: pendientes, tono: 'aviso' },
            { l: 'Firmadas',            v: firmadas,   tono: 'info' },
            { l: 'Enviado a Gerencia',  v: enGerencia, tono: 'info' },
            { l: 'Entregadas a AF',     v: entregadas, tono: 'info' },
            { l: 'De baja',             v: deBaja,     tono: 'neutro' },
          ]} />
        );
      })()}

      {/* ── Filtros ── */}
      <div className="flex flex-wrap gap-2">
        {/* Fila 1: búsqueda + estado + conteo + actualizar */}
        <div className="w-full flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" />
            </svg>
            <input type="text" placeholder="Buscar por código, equipo, empresa, técnico..."
              value={busqueda} onChange={e => setBusqueda(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 border border-slate-300 rounded-xl text-sm bg-white placeholder-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100" />
          </div>
          <select value={filtroEstado} onChange={e => setFiltroEstado(e.target.value)}
            className="border border-slate-300 rounded-xl px-3 py-1.5 text-sm bg-white focus:border-indigo-500 focus:outline-none min-w-[160px] text-slate-700 font-medium">
            {ESTADOS.map(e => <option key={e}>{e}</option>)}
          </select>
          <div className="flex items-center gap-2 px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-600 shrink-0">
            <span className="text-indigo-700 font-bold">{filtrados.length}</span>
            <span>registro{filtrados.length !== 1 ? 's' : ''}</span>
          </div>
          <button onClick={cargarRegistros}
            className="flex items-center gap-2 px-3 py-1.5 bg-white border border-slate-200 hover:border-indigo-300 text-slate-600 hover:text-indigo-700 rounded-xl text-sm font-medium transition-colors shrink-0">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99" />
            </svg>
            Actualizar
          </button>
        </div>

        {/* Fila 1b: filtro por rango de fecha */}
        <div className="w-full min-w-0 sm:w-auto sm:flex-1 sm:min-w-[420px] flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <div className="flex items-center gap-2 flex-1">
            <label className="text-xs font-semibold text-slate-500 shrink-0">Desde</label>
            <input type="date" value={filtroDesde} onChange={e => setFiltroDesde(e.target.value)}
              className="flex-1 border border-slate-300 rounded-xl px-3 py-2 text-sm bg-white focus:border-indigo-500 focus:outline-none text-slate-700" />
          </div>
          <div className="flex items-center gap-2 flex-1">
            <label className="text-xs font-semibold text-slate-500 shrink-0">Hasta</label>
            <input type="date" value={filtroHasta} onChange={e => setFiltroHasta(e.target.value)}
              className="flex-1 border border-slate-300 rounded-xl px-3 py-2 text-sm bg-white focus:border-indigo-500 focus:outline-none text-slate-700" />
          </div>
          <button onClick={() => { const hoy = fechaHoyISO(); setFiltroDesde(hoy); setFiltroHasta(hoy); }}
            className="px-4 py-2 bg-white border border-slate-200 hover:border-indigo-300 text-slate-600 hover:text-indigo-700 rounded-xl text-sm font-medium transition-colors shrink-0">
            Hoy
          </button>
          {(filtroDesde || filtroHasta) && (
            <button onClick={() => { setFiltroDesde(''); setFiltroHasta(''); }}
              className="px-3 py-2 text-xs text-slate-400 hover:text-slate-700 border border-slate-200 rounded-xl transition-colors shrink-0">
              ✕ Limpiar fechas
            </button>
          )}
        </div>

        {/* Mes completo */}
        <label className="flex items-center gap-2 w-full sm:w-auto">
          <span className="text-xs font-semibold text-slate-500 shrink-0">Mes</span>
          <select value={mesElegido} onChange={e => elegirMes(e.target.value)}
            className="flex-1 border border-slate-300 rounded-xl px-3 py-1.5 text-sm bg-white focus:border-indigo-400 focus:outline-none text-slate-700 font-medium min-w-[180px]">
            <option value="">Todos los meses</option>
            {mesesDisponibles.map(mk => {
              const [anio, mes] = mk.split('-').map(Number);
              return <option key={mk} value={mk}>{MESES_ES[mes - 1]} {anio}</option>;
            })}
          </select>
        </label>
      </div>

      {/* Tabla */}
      {cargando ? (
        <div className="flex justify-center py-16 bg-white rounded-2xl border border-slate-300 shadow">
          <div className="flex flex-col items-center gap-3">
            <svg className="w-8 h-8 animate-spin text-indigo-600" viewBox="0 0 24 24" fill="none">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
            </svg>
            <p className="text-slate-600 text-sm font-medium">Cargando registros...</p>
          </div>
        </div>
      ) : filtrados.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 bg-white rounded-2xl border border-slate-300 shadow">
          <div className="w-14 h-14 rounded-2xl bg-slate-100 flex items-center justify-center mb-3">
            <svg className="w-7 h-7 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 13.5l3 3m0 0l3-3m-3 3v-6m1.06-4.19l-2.12-2.12a1.5 1.5 0 00-1.061-.44H4.5A2.25 2.25 0 002.25 6v12a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9a2.25 2.25 0 00-2.25-2.25h-5.379a1.5 1.5 0 01-1.06-.44z" />
            </svg>
          </div>
          <p className="text-slate-800 font-bold text-sm">Sin registros</p>
          <p className="text-slate-500 text-xs mt-1">
            {busqueda || filtroEstado !== 'Todos' || filtroDesde || filtroHasta ? 'Prueba con otros filtros' : 'Aún no hay bajas registradas'}
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 bg-white border border-slate-200 rounded-2xl px-3 py-2 text-sm text-slate-700">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={todas} onChange={marcarTodas} disabled={avance !== null} className="w-4 h-4 accent-indigo-600 cursor-pointer" />
              Elegir {filtrados.length === 1 ? 'la baja' : `las ${filtrados.length} bajas`} de la lista
            </label>
            {elegidas.length > 0 && (
              <span className="text-xs text-slate-500">
                {elegidas.length} elegida{elegidas.length !== 1 ? 's' : ''}{ocultas > 0 && `, ${ocultas} fuera de los filtros actuales`}
                <button type="button" onClick={() => setMarcadas([])} disabled={avance !== null} className="ml-3 text-indigo-600 hover:underline">Quitar selección</button>
              </span>
            )}
            <button type="button" onClick={descargarElegidas} disabled={!elegidas.length || avance !== null} className={`${BTN_PRI} sm:ml-auto`}>
              <IoDownloadOutline aria-hidden="true" className="text-base" />
              {avance !== null ? `Generando ${avance} de ${elegidas.length}...` : elegidas.length ? `Descargar PDF (${elegidas.length})` : 'Descargar PDF'}
            </button>
          </div>
          {avisoPdf && <p role="alert" className="text-sm text-red-700">{avisoPdf}</p>}
        <Tabla cols={columnas} filas={filtrados} onFila={setSeleccion} />
        </div>
      )}

      {/* ── Modal nueva baja ── */}
      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 px-4 py-6">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl flex flex-col max-h-[92vh] modal-enter border border-slate-300">
            {/* Header oscuro */}
            <div className="flex items-center justify-between px-6 py-4 bg-slate-900 rounded-t-2xl">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-xl bg-indigo-500/20 flex items-center justify-center">
                  <svg className="w-4 h-4 text-indigo-300" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
                  </svg>
                </div>
                <h2 className="text-base font-bold text-white">{modoEdicion ? 'Editar baja' : 'Nueva baja'}</h2>
              </div>
              <button onClick={() => setModal(false)}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Tabs */}
            <div className="flex overflow-x-auto border-b border-slate-200 bg-slate-50 px-2 shrink-0">
              {tabs.map((t) => (
                <button key={t.key} onClick={() => setTab(t.key)}
                  className={`flex items-center gap-2 px-4 py-3 text-sm font-semibold transition-colors relative shrink-0 ${
                    tab === t.key ? 'text-indigo-700' : 'text-slate-500 hover:text-slate-700'
                  }`}>
                  <span className={`w-5 h-5 rounded-full text-[11px] font-bold flex items-center justify-center ${
                    tab === t.key ? 'bg-indigo-600 text-white' : 'bg-slate-300 text-slate-600'
                  }`}>{t.num}</span>
                  {t.label}
                  {tab === t.key && <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-600 rounded-t-full" />}
                </button>
              ))}
            </div>

            <form onSubmit={guardarBaja} className="flex flex-col flex-1 overflow-hidden">
              <div className="flex-1 overflow-y-auto px-6 py-5">

                {/* ── TAB DIAGNÓSTICO ── */}
                {tab === 'diagnostico' && (
                  <>
                    <SeccionH titulo="Datos del usuario responsable" />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
                      <Campo label="Nombre" value={diag.nombre} onChange={v => setDiag(d => ({...d, nombre:v}))} />
                      <Campo label="Código" value={diag.codigo} onChange={v => setDiag(d => ({...d, codigo:v}))} />
                      <CampoListado label="Empresa" value={diag.empresa} onChange={elegirEmpresa} opciones={nombresEmpresas} />
                      <Campo label="Puesto" value={diag.puesto} onChange={v => setDiag(d => ({...d, puesto:v}))} />
                      <CampoListado label="Área en donde labora" opciones={ubicaciones} value={diag.area} onChange={v => setDiag(d => ({...d, area:v}))} />
                    </div>

                    <SeccionH titulo="Descripción del equipo" />
                    <Campo label="Código de Activo" value={diag.codigoActivo}
                      onChange={v => setDiag(d => ({...d, codigoActivo:v}))}
                      placeholder="Busca en inventario automáticamente" />

                    {invEncontrado && (
                      <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 mb-4 flex items-start gap-3">
                        <div className="w-8 h-8 rounded-lg bg-emerald-100 flex items-center justify-center shrink-0">
                          <svg className="w-4 h-4 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M20.25 7.5l-.625 10.632a2.25 2.25 0 01-2.247 2.118H6.622a2.25 2.25 0 01-2.247-2.118L3.75 7.5M10 11.25h4M3.375 7.5h17.25c.621 0 1.125-.504 1.125-1.125v-1.5c0-.621-.504-1.125-1.125-1.125H3.375c-.621 0-1.125.504-1.125 1.125v1.5c0 .621.504 1.125 1.125 1.125z" />
                          </svg>
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-bold text-emerald-800">Equipo encontrado en inventario</p>
                          <p className="text-xs text-emerald-700 mt-0.5">
                            {[invEncontrado.marca, invEncontrado.modelo].filter(Boolean).join(' ')}
                          </p>
                          <p className="text-xs text-emerald-600">
                            {[invEncontrado.tipo, invEncontrado.empresa].filter(Boolean).join(' · ')}
                          </p>
                          <div className="flex gap-2 mt-2.5">
                            <button type="button" onClick={autocompletar}
                              className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs rounded-lg px-3 py-1.5 font-semibold">
                              Autocompletar
                            </button>
                            <button type="button" onClick={() => setInvEncontrado(null)}
                              className="border border-emerald-300 text-emerald-700 text-xs rounded-lg px-3 py-1.5">
                              Ignorar
                            </button>
                          </div>
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
                      <Campo label="Equipo (tipo)" value={diag.equipo} onChange={v => setDiag(d => ({...d, equipo:v}))} placeholder="Laptop, Desktop..." />
                      <Campo label="Marca y Modelo" value={diag.marcaModelo} onChange={v => setDiag(d => ({...d, marcaModelo:v}))} placeholder="HP ProBook 450 G5" />
                      <Campo label="Procesador" value={diag.procesador} onChange={v => setDiag(d => ({...d, procesador:v}))} placeholder="Intel Core i5-8400" />
                      <Campo label="Memoria RAM" value={diag.memoriaRam} onChange={v => setDiag(d => ({...d, memoriaRam:v}))} placeholder="8 GB DDR4" />
                      <Campo label="Tarjeta Madre" value={diag.tarjetaMadre} onChange={v => setDiag(d => ({...d, tarjetaMadre:v}))} />
                      <Campo label="Sistema Operativo" value={diag.sistemaOperativo} onChange={v => setDiag(d => ({...d, sistemaOperativo:v}))} placeholder="Windows 10 Pro 64-bit" />
                      <Campo label="Disco Duro Usado" value={diag.discoUsado} onChange={v => setDiag(d => ({...d, discoUsado:v}))} placeholder="200 GB" />
                      <Campo label="Disco Duro Libre" value={diag.discoLibre} onChange={v => setDiag(d => ({...d, discoLibre:v}))} placeholder="300 GB" />
                    </div>

                    <SeccionH titulo="Diagnóstico" />
                    <CampoLineas label="Descripción de la Falla" value={diag.descripcionFalla} onChange={v => setDiag(d => ({...d, descripcionFalla:v}))} />
                    <CampoLineas label="Causa de la Falla" value={diag.causaFalla} onChange={v => setDiag(d => ({...d, causaFalla:v}))} />
                    <CampoLineas label="Solución" value={diag.solucion} onChange={v => setDiag(d => ({...d, solucion:v}))} />
                    <Campo label="Observaciones (Listar SW Licenciado)" value={diag.observaciones} onChange={v => setDiag(d => ({...d, observaciones:v}))} multiline />
                  </>
                )}

                {/* ── TAB BAJA ── */}
                {tab === 'baja' && (
                  <>
                    <SeccionH titulo="Datos del activo" />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
                      <CampoListado label="N° de Compañía" value={bajas.numCompania} onChange={v => setBajas(b => ({...b, numCompania:v}))}
                        opciones={numerosDeEmpresa(empresas, diag.empresa)} libre={!empresas.length}
                        ayuda={diag.empresa ? 'Elige el número de la empresa' : 'Se llena al elegir la empresa en Diagnóstico'} />
                      <Campo label="Fecha de Baja" value={bajas.fechaBaja} onChange={v => setBajas(b => ({...b, fechaBaja:v}))} type="date" />
                    </div>

                    <SeccionH titulo="Motivo de baja" />
                    <p className="text-xs text-slate-400 mb-2 italic">Selecciona solo un motivo</p>
                    <div className="flex flex-wrap gap-2 mb-4">
                      {[
                        ['motivoFuncionalidad', 'Funcionalidad'],
                        ['motivoDeterioro',     'Deterioro'],
                        ['motivoVenta',         'Venta'],
                        ['motivoRobo',          'Robo'],
                        ['motivoCatastrofe',    'Catástrofe natural'],
                        ['motivoMalUso',        'Mal uso'],
                      ].map(([campo, etiqueta]) => (
                        <button type="button" key={campo}
                          onClick={() => setBajas(b => ({
                            ...b,
                            motivoFuncionalidad: false, motivoDeterioro: false, motivoVenta: false,
                            motivoRobo: false, motivoCatastrofe: false, motivoMalUso: false,
                            [campo]: true,
                          }))}
                          className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold border transition-all ${
                            bajas[campo]
                              ? 'border-indigo-700 bg-indigo-700 text-white shadow-sm'
                              : 'border-slate-300 text-slate-700 hover:border-indigo-500 hover:text-indigo-800 bg-white'
                          }`}>
                          <span className={`w-3 h-3 rounded-full border-2 shrink-0 ${
                            bajas[campo] ? 'border-white bg-white/40' : 'border-slate-400'
                          }`} />
                          {etiqueta}
                        </button>
                      ))}
                    </div>

                    <SeccionH titulo="Procede cobro" />
                    <div className="flex gap-6 mb-4 bg-slate-100 border border-slate-300 rounded-xl p-4">
                      {[['SI','procedeSI'],['NO','procedeNO']].map(([lbl, key]) => (
                        <label key={key} className="flex items-center gap-2.5 cursor-pointer">
                          <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${bajas[key] ? 'border-indigo-600' : 'border-slate-300'}`}>
                            {bajas[key] && <div className="w-2 h-2 rounded-full bg-indigo-600" />}
                          </div>
                          <input type="radio" name="procede" checked={!!bajas[key]}
                            onChange={() => setBajas(b => ({...b, procedeSI: key==='procedeSI', procedeNO: key==='procedeNO'}))}
                            className="sr-only" />
                          <span className="text-sm text-slate-700 font-medium">{lbl}</span>
                        </label>
                      ))}
                    </div>
                    {bajas.procedeSI && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
                        <Campo label="Colaborador a cobrar"   value={bajas.colaboradorCobrar}  onChange={v => setBajas(b => ({...b, colaboradorCobrar:v}))} />
                        <Campo label="Código del colaborador" value={bajas.codigoColaborador}  onChange={v => setBajas(b => ({...b, codigoColaborador:v}))} />
                      </div>
                    )}

                    <SeccionH titulo="Estado del expediente" />
                    <div className="flex flex-wrap gap-2 mb-4">
                      {ESTADOS.slice(1).map(op => (
                        <button type="button" key={op}
                          onClick={() => setBajas(b => ({...b, estado: b.estado === op ? '' : op}))}
                          className={`rounded-xl px-4 py-2 text-xs font-semibold border transition-all ${
                            bajas.estado === op
                              ? 'border-indigo-700 bg-indigo-700 text-white shadow-sm'
                              : 'border-slate-300 text-slate-700 hover:border-indigo-500 hover:text-indigo-800 bg-white font-medium'
                          }`}>
                          {op}
                        </button>
                      ))}
                    </div>

                    <SeccionH titulo="Documentos que acompañan" />
                    <div className="grid grid-cols-2 gap-x-6 bg-slate-100 border border-slate-300 rounded-xl p-4">
                      <Check label="Denuncia en MP"       value={bajas.denunciaMP}         onChange={v => setBajas(b => ({...b, denunciaMP:v}))} />
                      <Check label="Reclamo de seguro"    value={bajas.reclamoSeguro}      onChange={v => setBajas(b => ({...b, reclamoSeguro:v}))} />
                      <Check label="Acta notarial"        value={bajas.actaNotarial}       onChange={v => setBajas(b => ({...b, actaNotarial:v}))} />
                      <Check label="Factura por venta"    value={bajas.facturaVenta}       onChange={v => setBajas(b => ({...b, facturaVenta:v}))} />
                      <Check label="Diagnóstico técnico"  value={bajas.diagnosticoTecnico} onChange={v => setBajas(b => ({...b, diagnosticoTecnico:v}))} />
                      <Check label="Fotografía"           value={bajas.fotografia}         onChange={v => setBajas(b => ({...b, fotografia:v}))} />
                    </div>
                  </>
                )}

                {/* ── TAB FOTOS ── */}
                {tab === 'fotos' && (
                  <>
                    <p className="text-xs text-slate-500 mb-4 bg-blue-50 border border-blue-100 rounded-xl px-3 py-2.5">
                      Las fotos se guardarán junto al reporte y aparecerán en la hoja FOTOS del Excel descargado.
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <FotoInput label="Foto 1" valor={fotos.foto1} onChange={v => setFotos(f => ({...f, foto1: v}))} />
                      <FotoInput label="Foto 2" valor={fotos.foto2} onChange={v => setFotos(f => ({...f, foto2: v}))} />
                    </div>
                  </>
                )}

                {tab === 'firma' && (
                  <PanelFirmas firmantes={FIRMANTES} nota={NOTA_GERENTE} firmas={firmasDe(bajas)} nombres={nombresDe(bajas, diag)}
                    onFirma={(quien, v) => setBajas(b => ({ ...b, [campoFirma(quien).firma]: v }))}
                    onNombre={(quien, v) => (campoFirma(quien).nombre
                      ? setBajas(b => ({ ...b, [campoFirma(quien).nombre]: v.slice(0, 50) }))
                      : setDiag(d => ({ ...d, nombre: v })))} />
                )}
              </div>

              {errModal && (
                <div className="mx-6 mb-3 flex items-center gap-2 text-red-700 text-sm bg-red-50 border border-red-200 rounded-xl px-3 py-1.5">
                  <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
                  </svg>
                  {errModal}
                </div>
              )}

              <div className="flex gap-3 px-6 py-4 border-t border-slate-200 bg-slate-50 rounded-b-2xl">
                {tab === 'diagnostico' && <>
                  <button type="button" onClick={() => setModal(false)}
                    className="flex-1 border border-slate-300 text-slate-700 rounded-xl py-2.5 text-sm font-semibold hover:bg-slate-100">
                    Cancelar
                  </button>
                  <button type="button" onClick={() => setTab('baja')}
                    className="flex-1 bg-indigo-700 hover:bg-indigo-600 text-white rounded-xl py-2.5 text-sm font-bold shadow-sm">
                    Siguiente →
                  </button>
                </>}
                {tab === 'baja' && <>
                  <button type="button" onClick={() => setTab('diagnostico')}
                    className="flex-1 border border-slate-300 text-slate-700 rounded-xl py-2.5 text-sm font-semibold hover:bg-slate-100">
                    ← Anterior
                  </button>
                  <button type="button" onClick={() => setTab('fotos')}
                    className="flex-1 bg-indigo-700 hover:bg-indigo-600 text-white rounded-xl py-2.5 text-sm font-bold shadow-sm">
                    Siguiente →
                  </button>
                </>}
                {tab === 'fotos' && <>
                  <button type="button" onClick={() => setTab('baja')}
                    className="flex-1 border border-slate-300 text-slate-700 rounded-xl py-2.5 text-sm font-semibold hover:bg-slate-100">
                    ← Anterior
                  </button>
                  <button type="button" onClick={() => setTab('firma')}
                    className="flex-1 bg-indigo-700 hover:bg-indigo-600 text-white rounded-xl py-2.5 text-sm font-bold shadow-sm">
                    Siguiente →
                  </button>
                </>}
                {tab === 'firma' && <>
                  <button type="button" onClick={() => setTab('fotos')}
                    className="flex-1 border border-slate-300 text-slate-700 rounded-xl py-2.5 text-sm font-semibold hover:bg-slate-100">
                    ← Anterior
                  </button>
                  <button type="submit" disabled={guardando}
                    className="flex-1 bg-indigo-700 hover:bg-indigo-600 disabled:opacity-60 text-white rounded-xl py-2.5 text-sm font-bold shadow-sm flex items-center justify-center gap-2">
                    {guardando ? (
                      <>
                        <svg className="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
                        </svg>
                        Guardando...
                      </>
                    ) : modoEdicion ? 'Guardar cambios' : 'Guardar baja'}
                  </button>
                </>}
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Modal detalle de baja ── */}
      {seleccion && (
        <ModalDetalleBaja
          r={seleccion}
          onCerrar={() => setSeleccion(null)}
          esSupervisor={esSupervisor}
          onCambiarEstado={cambiarEstado}
          actualizando={actualizando}
          onAbrirPDF={abrirPDF}
          onDescargarExcel={r => descargarExcel(r.diagnostico, r.bajas, r.fotos)}
          srcFoto={srcFoto}
          onEditar={abrirEdicion}
        />
      )}
      </div>
    </div>
  );
}
