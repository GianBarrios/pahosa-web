'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '../../../lib/supabase';
import { descargarReporteExcel } from '../../../lib/generarReporteExcel';

// ── Encabezados de cada reporte ───────────────────────────────────────────────

const HEADERS_BAJAS = [
  'N°', 'Fecha Creación', 'Estado', 'Técnico',
  'N° Compañía', 'Empresa', 'Nombre Responsable', 'Código Responsable', 'Área',
  'Código de Activo', 'Equipo', 'Marca y Modelo', 'Procesador',
  'Memoria RAM', 'Sistema Operativo', 'Disco Usado', 'Disco Libre', 'Tarjeta Madre',
  'Fecha de Baja', 'Motivo de Baja', 'Procede Cobro',
  'Colaborador a Cobrar', 'Código Colaborador',
  'Descripción de Falla', 'Causa de Falla', 'Solución', 'Observaciones',
  'Denuncia MP', 'Reclamo Seguro', 'Acta Notarial',
  'Factura Venta', 'Diagnóstico Técnico', 'Fotografía',
];

const HEADERS_INV = [
  'N°', 'Activo', 'Localidad', 'Fecha', 'Técnico', 'Ubicación',
  'Responsable Activo', 'Empresa', 'Orden C', 'Estado', 'Garantía',
  'Tipo', 'Marca', 'Modelo', 'Serie',
  'Host', 'MAC', 'IP',
  'Almacenamiento', 'RAM', 'Arquitectura', 'Familia', 'Generación/SKU', 'Frecuencia',
  'Observaciones',
];

// ── Conversión de registros a filas ───────────────────────────────────────────

function bajaAFila(reg, seq, nombreMap = {}) {
  const d = reg.diagnostico || {};
  const b = reg.bajas       || {};
  const motivos = [
    b.motivoFuncionalidad && 'Funcionalidad',
    b.motivoDeterioro     && 'Deterioro',
    b.motivoVenta         && 'Venta',
    b.motivoRobo          && 'Robo',
    b.motivoCatastrofe    && 'Catástrofe natural',
    b.motivoMalUso        && 'Mal uso',
  ].filter(Boolean).join(', ');

  const fecha = reg.created_at
    ? new Date(reg.created_at).toLocaleDateString('es-GT', { day:'2-digit', month:'2-digit', year:'numeric' })
    : '';

  // Obtener nombre del técnico: primero desde el JOIN de profiles,
  // como respaldo usar tecnico_nombre si existe en el registro
  const tecnicoNombre = nombreMap[reg.tecnico_id] || reg.tecnico_nombre || '';

  return [
    String(seq).padStart(4, '0'),
    fecha,
    reg.estado             || 'Pendiente de firmar',
    tecnicoNombre,
    b.numCompania          || '',
    d.empresa              || '',
    d.nombre               || '',
    d.codigo               || '',
    d.area                 || '',
    d.codigoActivo         || '',
    d.equipo               || '',
    d.marcaModelo          || '',
    d.procesador           || '',
    d.memoriaRam           || '',
    d.sistemaOperativo     || '',
    d.discoUsado           || '',
    d.discoLibre           || '',
    d.tarjetaMadre         || '',
    b.fechaBaja            || '',
    motivos,
    b.procedeSI ? 'Sí' : b.procedeNO ? 'No' : '',
    b.colaboradorCobrar    || '',
    b.codigoColaborador    || '',
    d.descripcionFalla     || '',
    d.causaFalla           || '',
    d.solucion             || '',
    d.observaciones        || '',
    b.denunciaMP        ? 'Sí' : 'No',
    b.reclamoSeguro     ? 'Sí' : 'No',
    b.actaNotarial      ? 'Sí' : 'No',
    b.facturaVenta      ? 'Sí' : 'No',
    b.diagnosticoTecnico? 'Sí' : 'No',
    b.fotografia        ? 'Sí' : 'No',
  ];
}

function equipoAFila(eq, seq) {
  return [
    String(seq).padStart(4, '0'),
    eq.activo             || '',
    eq.localidad          || '',
    eq.fecha              || '',
    eq.tecnico_nombre     || '',
    eq.ubicacion          || '',
    eq.responsable_activo || '',
    eq.empresa            || '',
    eq.orden_c            || '',
    eq.estado             || '',
    eq.garantia           || '',
    eq.tipo               || '',
    eq.marca              || '',
    eq.modelo             || '',
    eq.serie              || '',
    eq.host               || '',
    eq.mac                || '',
    eq.ip                 || '',
    eq.almacenamiento     || '',
    eq.ram                || '',
    eq.arq                || '',
    eq.familia            || '',
    eq.generacion_sku     || '',
    eq.frec               || '',
    eq.otros              || '',
  ];
}

// ── Componente tarjeta de reporte ─────────────────────────────────────────────

function TarjetaReporte({ titulo, descripcion, icono, colorBand, datos, cargando, onDescargar, descargando }) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      {/* Franja superior de color */}
      <div className={`h-1.5 ${colorBand}`} />

      <div className="p-6">
        {/* Título */}
        <div className="flex items-center gap-3 mb-1">
          <span className="text-2xl">{icono}</span>
          <h2 className="text-lg font-bold text-slate-900">{titulo}</h2>
        </div>
        <p className="text-sm text-slate-500 mb-5 ml-10">{descripcion}</p>

        {/* Contador */}
        <div className="flex items-center gap-3 mb-6">
          {cargando ? (
            <span className="text-sm text-slate-400">Cargando registros...</span>
          ) : (
            <>
              <span className="text-3xl font-black text-slate-800">{datos.length.toLocaleString()}</span>
              <span className="text-sm text-slate-500">registro{datos.length !== 1 ? 's' : ''} disponible{datos.length !== 1 ? 's' : ''}</span>
            </>
          )}
        </div>

        {/* Botón descargar */}
        <button
          onClick={onDescargar}
          disabled={cargando || descargando || datos.length === 0}
          className="w-full flex items-center justify-center gap-2.5 bg-green-700 hover:bg-green-600 active:bg-green-800 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold text-sm rounded-xl py-3 transition-colors shadow-sm"
        >
          {descargando ? (
            <>
              <svg className="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
              </svg>
              Generando Excel...
            </>
          ) : (
            <>
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3" />
              </svg>
              Descargar Excel ({datos.length} registros)
            </>
          )}
        </button>
      </div>
    </div>
  );
}

// ── Página principal ──────────────────────────────────────────────────────────

export default function ReporteriaPage() {
  const router = useRouter();
  const [verificando,  setVerificando]  = useState(true);
  const [bajas,        setBajas]        = useState([]);
  const [inventario,   setInventario]   = useState([]);
  const [nombreMap,    setNombreMap]    = useState({});
  const [cargandoB,    setCargandoB]    = useState(true);
  const [cargandoI,    setCargandoI]    = useState(true);
  const [descargandoB, setDescargandoB] = useState(false);
  const [descargandoI, setDescargandoI] = useState(false);

  // ── Verificar que el usuario sea supervisor ───────────────────────────────
  useEffect(() => {
    async function verificar() {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { router.replace('/login'); return; }
      const { data: perfil } = await supabase
        .from('profiles').select('rol').eq('id', session.user.id).single();
      if (perfil?.rol !== 'supervisor') { router.replace('/dashboard'); return; }
      setVerificando(false);
    }
    verificar();
  }, [router]);

  // ── Cargar datos ──────────────────────────────────────────────────────────
  useEffect(() => {
    if (verificando) return;

    // Cargar bajas, inventario y perfiles en paralelo
    Promise.all([
      supabase.from('registros').select('*').order('created_at', { ascending: true }),
      supabase.from('inventario').select('*').order('created_at', { ascending: true }),
      supabase.from('profiles').select('id, nombre'),
    ]).then(([{ data: bajasData }, { data: invData }, { data: perfiles }]) => {
      setBajas(bajasData || []);
      setCargandoB(false);
      setInventario(invData || []);
      setCargandoI(false);

      // Construir mapa id → nombre para resolver el técnico en el Excel
      const mapa = {};
      for (const p of (perfiles || [])) {
        mapa[p.id] = p.nombre;
      }
      setNombreMap(mapa);
    });
  }, [verificando]);

  // ── Descarga Bajas ────────────────────────────────────────────────────────
  async function descargarBajas() {
    setDescargandoB(true);
    try {
      const rows = bajas.map((r, i) => bajaAFila(r, i + 1, nombreMap));
      await descargarReporteExcel({
        fileName:  'Reporte_Bajas',
        sheetName: 'Bajas',
        headers:   HEADERS_BAJAS,
        rows,
      });
    } finally {
      setDescargandoB(false);
    }
  }

  // ── Descarga Inventario ───────────────────────────────────────────────────
  async function descargarInventario() {
    setDescargandoI(true);
    try {
      const rows = inventario.map((r, i) => equipoAFila(r, i + 1));
      await descargarReporteExcel({
        fileName:  'Reporte_Inventario',
        sheetName: 'Inventario',
        headers:   HEADERS_INV,
        rows,
      });
    } finally {
      setDescargandoI(false);
    }
  }

  // ── Pantalla de verificación ──────────────────────────────────────────────
  if (verificando) {
    return (
      <div className="flex items-center justify-center h-full">
        <svg className="w-8 h-8 animate-spin text-green-600" viewBox="0 0 24 24" fill="none">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
        </svg>
      </div>
    );
  }

  return (
    <div className="space-y-0">
      {/* ── Banner ── */}
      <div className="bg-gradient-to-r from-green-900 to-green-700 px-6 py-5">
        <div className="max-w-4xl mx-auto">
          <div className="flex items-center gap-3 mb-1">
            <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center">
              <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3" />
              </svg>
            </div>
            <div>
              <h1 className="text-xl font-bold text-white">Reportería</h1>
              <p className="text-green-200 text-sm">Exportar registros a Excel</p>
            </div>
          </div>

          {/* Aviso de acceso restringido */}
          <div className="mt-4 flex items-center gap-2 bg-amber-500/20 border border-amber-400/30 rounded-xl px-4 py-2.5 w-fit">
            <svg className="w-4 h-4 text-amber-300 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
            </svg>
            <span className="text-amber-200 text-xs font-medium">Acceso exclusivo para supervisores</span>
          </div>
        </div>
      </div>

      {/* ── Tarjetas ── */}
      <div className="p-6 max-w-4xl mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">

          <TarjetaReporte
            titulo="Bajas de Activos"
            descripcion="Todos los registros de bajas con diagnóstico, motivo, documentación y estado."
            icono="📋"
            colorBand="bg-green-600"
            datos={bajas}
            cargando={cargandoB}
            onDescargar={descargarBajas}
            descargando={descargandoB}
          />

          <TarjetaReporte
            titulo="Inventario de Equipos"
            descripcion="Todos los equipos registrados con especificaciones técnicas, red y ubicación."
            icono="🖥️"
            colorBand="bg-blue-600"
            datos={inventario}
            cargando={cargandoI}
            onDescargar={descargarInventario}
            descargando={descargandoI}
          />

        </div>

        {/* Nota informativa */}
        <div className="mt-6 flex items-start gap-3 bg-slate-100 border border-slate-200 rounded-xl px-4 py-3">
          <svg className="w-4 h-4 text-slate-500 mt-0.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M11.25 11.25l.041-.02a.75.75 0 011.063.852l-.708 2.836a.75.75 0 001.063.853l.041-.021M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9-3.75h.008v.008H12V8.25z" />
          </svg>
          <p className="text-sm text-slate-600">
            Los reportes incluyen <strong>todos los registros</strong> almacenados hasta el momento. El archivo se descarga directamente en tu equipo en formato <strong>.xlsx</strong> compatible con Excel y Google Sheets.
          </p>
        </div>
      </div>
    </div>
  );
}
