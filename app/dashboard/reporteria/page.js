'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '../../../lib/supabase';
import { descargarReporteExcel, descargarReporteMultiHoja } from '../../../lib/generarReporteExcel';

// ── Encabezados de cada reporte ───────────────────────────────────────────────

const HEADERS_BAJAS = [
  'ACTIVO', 'AREA', 'FECHA', 'ESTADO BAJA',
  'COD. RESPONSABLE', 'RESPONSABLE', 'COD EMPRESA', 'EMPRESA',
  'PUESTO', 'AREA LABORAL', 'DESCRIPCIÓN EQUIPO',
  'PROCESADOR', 'RAM', 'MARCA', 'MODELO', 'SERIE', 'TARJETA MADRE',
  'SISTEMA OPERATIVO', 'DISCO USADO', 'DISCO LIBRE',
  'FALLA', 'CAUSA', 'SOLUCIÓN', 'OBSERVACIONES',
  'EVALUADOR', 'GESTOR ACTIVOS', 'GERENTE DE AREA', 'COD GERENTE', 'PUESTO GERENTE',
  'TICKET BAJA', 'TIPO',
];

const HEADERS_INV = [
  'N°', 'Activo', 'Localidad', 'Fecha', 'Técnico', 'Ubicación',
  'Responsable Activo', 'Empresa', 'Orden C', 'Estado', 'Garantía',
  'Tipo', 'Marca', 'Modelo', 'Serie',
  'Host', 'MAC', 'IP',
  'Almacenamiento', 'RAM', 'Arquitectura', 'Familia', 'Generación/SKU', 'Frecuencia',
  'Observaciones',
];

const HEADERS_AC = [
  'N°', 'Activo', 'Responsable', 'Empresa', 'Unidad de Negocio',
  'Ubicación', 'Año de Servicio', 'Marca', 'Capacidad (BTU)',
  'Refrigerante', 'Refrigerante (grs)', 'Cultivo', 'Área',
];

const HEADERS_ANTENAS = [
  'N°', 'Nombre', 'Tipo', 'Modelo', 'IP', 'Ubicación',
];

const HEADERS_UPS = [
  'N°', 'Activo', 'Nombre', 'Serie', 'Antigüedad', 'Estado',
];

const HEADERS_IMP = [
  'N°', 'Activo', 'Empresa', 'Ubicación', 'Modelo', 'Serie',
  'IP', 'Modelo Tóner', 'Estado',
];

const HEADERS_ENERGIA = [
  'N°', 'Fecha', 'Localidad / Finca',
  'Inicio Corte', 'Fin Corte', 'Minutos Corte Energía',
  'Servidores Apagados', 'Inicio Apagado', 'Fin Apagado', 'Minutos Corte Red',
];

// ── Conversión de registros a filas ───────────────────────────────────────────

function bajaAFila(reg) {
  const d = reg.diagnostico || {};
  const b = reg.bajas       || {};

  const fechaCreacion = reg.created_at
    ? new Date(reg.created_at).toLocaleDateString('es-GT', { day:'2-digit', month:'2-digit', year:'numeric' })
    : '';

  // "Marca y Modelo" se captura hoy como un solo campo de texto; se separa
  // de forma heurística: la primera palabra como marca, el resto como modelo.
  const marcaModelo = (d.marcaModelo || '').trim();
  const espacio = marcaModelo.indexOf(' ');
  const marca  = espacio === -1 ? marcaModelo : marcaModelo.slice(0, espacio);
  const modelo = espacio === -1 ? ''          : marcaModelo.slice(espacio + 1);

  return [
    d.codigoActivo      || '',
    '', // Área (ubicación física del equipo) — aún no se captura en el formulario
    b.fechaBaja         || fechaCreacion,
    reg.estado          || 'Pendiente de firmar',
    d.codigo            || '',
    d.nombre            || '',
    b.numCompania       || '',
    d.empresa           || '',
    d.puesto            || '',
    d.area              || '',
    d.equipo            || '',
    d.procesador        || '',
    d.memoriaRam        || '',
    marca,
    modelo,
    '', // Serie — aún no se captura en el formulario
    d.tarjetaMadre      || '',
    d.sistemaOperativo  || '',
    d.discoUsado        || '',
    d.discoLibre        || '',
    d.descripcionFalla  || '',
    d.causaFalla        || '',
    d.solucion          || '',
    d.observaciones     || '',
    '', // Evaluador — aún no se captura en el formulario
    '', // Gestor Activos — aún no se captura en el formulario
    '', // Gerente de Área — aún no se captura en el formulario
    '', // Cod Gerente — aún no se captura en el formulario
    '', // Puesto Gerente — aún no se captura en el formulario
    '', // Ticket Baja — aún no se captura en el formulario
    '', // Tipo — aún no se captura en el formulario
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

function acAFila(r, seq) {
  return [
    String(seq).padStart(4, '0'),
    r.activo          || '',
    r.responsable     || '',
    r.empresa         || '',
    r.unidad_negocio  || '',
    r.ubicacion       || '',
    r.anio_servicio   || '',
    r.marca           || '',
    r.capacidad       || '',
    r.refrigerante    || '',
    String(r.refrigerante_grs || ''),
    r.cultivo         || '',
    r.area            || '',
  ];
}

function antenaAFila(r, seq) {
  return [
    String(seq).padStart(4, '0'),
    r.nombre    || '',
    r.tipo      || '',
    r.modelo    || '',
    r.ip        || '',
    r.ubicacion || '',
  ];
}

function upsAFila(r, seq) {
  return [
    String(seq).padStart(4, '0'),
    r.activo     || '',
    r.nombre     || '',
    r.serie      || '',
    r.antiguedad || '',
    r.estado     || '',
  ];
}

function impresoraAFila(r, seq) {
  return [
    String(seq).padStart(4, '0'),
    r.activo       || '',
    r.empresa      || '',
    r.ubicacion    || '',
    r.modelo       || '',
    r.serie        || '',
    r.ip           || '',
    r.modelo_toner || '',
    r.estado       || '',
  ];
}

function energiaAFila(r, seq) {
  return [
    String(seq).padStart(4, '0'),
    r.fecha             || '',
    r.localidad         || '',
    r.inicio_corte      || '',
    r.fin_corte         || '',
    r.minutos_corte_energia != null ? String(r.minutos_corte_energia) : '',
    r.servidores_apagados ? 'Sí' : 'No',
    r.inicio_apagado    || '',
    r.fin_apagado       || '',
    r.minutos_corte_red != null ? String(r.minutos_corte_red) : '',
  ];
}

// ── Componente tarjeta de reporte ─────────────────────────────────────────────

function TarjetaReporte({ titulo, descripcion, icono, colorBand, datos, cargando, onDescargar, descargando, breakdown }) {
  return (
    <div className="bg-white rounded-[24px] border border-[#e5e5e5] shadow-sm overflow-hidden">
      <div className={`h-1.5 ${colorBand}`} />

      <div className="p-6">
        <div className="flex items-center gap-3 mb-1">
          <span className="text-2xl">{icono}</span>
          <h2 className="text-lg font-bold text-[#0a0a0a]">{titulo}</h2>
        </div>
        <p className="text-sm text-[#737373] mb-5 ml-10">{descripcion}</p>

        {/* Contador principal */}
        <div className="flex items-center gap-3 mb-3">
          {cargando ? (
            <span className="text-sm text-[#737373]">Cargando registros...</span>
          ) : (
            <>
              <span className="text-3xl font-black text-[#0a0a0a]">{datos.length.toLocaleString()}</span>
              <span className="text-sm text-[#737373]">registro{datos.length !== 1 ? 's' : ''} disponible{datos.length !== 1 ? 's' : ''}</span>
            </>
          )}
        </div>

        {/* Desglose por categoría (opcional) */}
        {breakdown && !cargando && (
          <div className="flex flex-wrap gap-2 mb-5">
            {breakdown.map(b => (
              <span key={b.label} className="inline-flex items-center gap-1 bg-[#f5f5f5] border border-[#e5e5e5] rounded-[18px] px-2.5 py-1 text-xs font-semibold text-[#171717]">
                <span>{b.emoji}</span>
                <span>{b.label}</span>
                <span className="text-[#737373] font-normal">({b.n})</span>
              </span>
            ))}
          </div>
        )}

        {!breakdown && <div className="mb-6" />}

        {/* Botón descargar */}
        <button
          onClick={onDescargar}
          disabled={cargando || descargando || datos.length === 0}
          className="w-full flex items-center justify-center gap-2.5 bg-[#0a0a0a] hover:bg-[#0a0a0a] active:bg-[#0a0a0a] disabled:opacity-50 disabled:cursor-not-allowed text-[#0a0a0a] font-bold text-sm rounded-[18px] py-3 transition-colors shadow-sm"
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
  const [verificando,    setVerificando]    = useState(true);
  const [bajas,          setBajas]          = useState([]);
  const [invComputo,     setInvComputo]     = useState([]);
  const [invAC,          setInvAC]          = useState([]);
  const [invAntenas,     setInvAntenas]     = useState([]);
  const [invUPS,         setInvUPS]         = useState([]);
  const [invImpresoras,  setInvImpresoras]  = useState([]);
  const [incEnerg,       setIncEnerg]       = useState([]);
  const [nombreMap,      setNombreMap]      = useState({});
  const [cargandoB,      setCargandoB]      = useState(true);
  const [cargandoI,      setCargandoI]      = useState(true);
  const [cargandoE,      setCargandoE]      = useState(true);
  const [descargandoB,   setDescargandoB]   = useState(false);
  const [descargandoI,   setDescargandoI]   = useState(false);
  const [descargandoE,   setDescargandoE]   = useState(false);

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

    Promise.all([
      supabase.from('registros').select('*').order('created_at', { ascending: true }),
      supabase.from('inventario').select('*').order('created_at', { ascending: true }),
      supabase.from('inventario_ac').select('*').order('created_at', { ascending: true }),
      supabase.from('inventario_antenas').select('*').order('created_at', { ascending: true }),
      supabase.from('ups').select('*').order('created_at', { ascending: true }),
      supabase.from('impresoras').select('*').order('created_at', { ascending: true }),
      supabase.from('incidencias_energia').select('*').order('fecha', { ascending: true }),
      supabase.from('profiles').select('id, nombre'),
    ]).then(([
      { data: bajasData },
      { data: computoData },
      { data: acData },
      { data: antenasData },
      { data: upsData },
      { data: impData },
      { data: energData },
      { data: perfiles },
    ]) => {
      setBajas(bajasData || []);
      setCargandoB(false);
      setInvComputo(computoData   || []);
      setInvAC(acData             || []);
      setInvAntenas(antenasData   || []);
      setInvUPS(upsData           || []);
      setInvImpresoras(impData    || []);
      setCargandoI(false);
      setIncEnerg(energData       || []);
      setCargandoE(false);

      const mapa = {};
      for (const p of (perfiles || [])) mapa[p.id] = p.nombre;
      setNombreMap(mapa);
    });
  }, [verificando]);

  // ── Descarga Bajas ────────────────────────────────────────────────────────
  async function descargarBajas() {
    setDescargandoB(true);
    try {
      const rows = bajas.map(r => bajaAFila(r));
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

  // ── Descarga Incidencias Energía ─────────────────────────────────────────
  async function descargarEnergia() {
    setDescargandoE(true);
    try {
      const rows = incEnerg.map((r, i) => energiaAFila(r, i + 1));
      await descargarReporteExcel({
        fileName:  'Reporte_Incidencias_Energia',
        sheetName: 'Energía Eléctrica',
        headers:   HEADERS_ENERGIA,
        rows,
      });
    } finally {
      setDescargandoE(false);
    }
  }

  // ── Descarga Inventario (multi-hoja) ─────────────────────────────────────
  async function descargarInventario() {
    setDescargandoI(true);
    try {
      await descargarReporteMultiHoja({
        fileName: 'Reporte_Inventario',
        hojas: [
          { sheetName: 'Cómputo',           headers: HEADERS_INV,     rows: invComputo.map((r, i)    => equipoAFila(r, i + 1)) },
          { sheetName: 'Aire Acondicionado', headers: HEADERS_AC,      rows: invAC.map((r, i)         => acAFila(r, i + 1)) },
          { sheetName: 'Antenas',            headers: HEADERS_ANTENAS, rows: invAntenas.map((r, i)    => antenaAFila(r, i + 1)) },
          { sheetName: 'UPS',               headers: HEADERS_UPS,     rows: invUPS.map((r, i)        => upsAFila(r, i + 1)) },
          { sheetName: 'Impresoras',         headers: HEADERS_IMP,     rows: invImpresoras.map((r, i) => impresoraAFila(r, i + 1)) },
        ],
      });
    } finally {
      setDescargandoI(false);
    }
  }

  // ── Pantalla de verificación ──────────────────────────────────────────────
  if (verificando) {
    return (
      <div className="flex items-center justify-center h-full">
        <svg className="w-8 h-8 animate-spin text-[#0a0a0a]" viewBox="0 0 24 24" fill="none">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
        </svg>
      </div>
    );
  }

  return (
    <div className="space-y-0">
      {/* ── Banner ── */}
      <div className="bg-gradient-to-r from-[#0a0a0a] to-[#171717] px-6 py-5">
        <div className="max-w-4xl mx-auto">
          <div className="flex items-center gap-3 mb-1">
            <div className="w-9 h-9 rounded-[18px] bg-white/15 flex items-center justify-center">
              <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3" />
              </svg>
            </div>
            <div>
              <h1 className="text-xl font-bold text-white">Reportería</h1>
              <p className="text-[#f5f5f5] text-sm">Exportar registros a Excel</p>
            </div>
          </div>

          {/* Aviso de acceso restringido */}
          <div className="mt-4 flex items-center gap-2 bg-[#0a0a0a]/20 border border-[#171717]/30 rounded-[18px] px-4 py-2.5 w-fit">
            <svg className="w-4 h-4 text-[#171717] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
            </svg>
            <span className="text-[#f5f5f5] text-xs font-medium">Acceso exclusivo para supervisores</span>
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
            colorBand="bg-[#0a0a0a]"
            datos={bajas}
            cargando={cargandoB}
            onDescargar={descargarBajas}
            descargando={descargandoB}
          />

          <TarjetaReporte
            titulo="Incidencias de Energía Eléctrica"
            descripcion="Historial de cortes eléctricos: localidad, duración, servidores afectados y tiempos de red."
            icono="⚡"
            colorBand="bg-[#0a0a0a]"
            datos={incEnerg}
            cargando={cargandoE}
            onDescargar={descargarEnergia}
            descargando={descargandoE}
          />

          <TarjetaReporte
            titulo="Inventario de Equipos"
            descripcion="5 hojas: Cómputo, Aire Acondicionado, Antenas, UPS e Impresoras."
            icono="🖥️"
            colorBand="bg-[#0a0a0a]"
            datos={[...invComputo, ...invAC, ...invAntenas, ...invUPS, ...invImpresoras]}
            cargando={cargandoI}
            onDescargar={descargarInventario}
            descargando={descargandoI}
            breakdown={[
              { label: 'Cómputo',    n: invComputo.length,    emoji: '💻' },
              { label: 'A/C',        n: invAC.length,         emoji: '❄️' },
              { label: 'Antenas',    n: invAntenas.length,    emoji: '📡' },
              { label: 'UPS',        n: invUPS.length,        emoji: '🔋' },
              { label: 'Impresoras', n: invImpresoras.length, emoji: '🖨️' },
            ]}
          />

        </div>

        {/* Nota informativa */}
        <div className="mt-6 flex items-start gap-3 bg-[#e5e5e5] border border-[#e5e5e5] rounded-[18px] px-4 py-3">
          <svg className="w-4 h-4 text-[#737373] mt-0.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M11.25 11.25l.041-.02a.75.75 0 011.063.852l-.708 2.836a.75.75 0 001.063.853l.041-.021M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9-3.75h.008v.008H12V8.25z" />
          </svg>
          <p className="text-sm text-[#171717]">
            Los reportes incluyen <strong>todos los registros</strong> almacenados hasta el momento. El archivo se descarga directamente en tu equipo en formato <strong>.xlsx</strong> compatible con Excel y Google Sheets.
          </p>
        </div>
      </div>
    </div>
  );
}
