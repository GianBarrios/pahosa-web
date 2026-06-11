'use client';
import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';

/* ─────────────────────────────────────────────
   CONSTANTES DE COLORES POR ESTADO
───────────────────────────────────────────── */
const ESTADO_COLOR = {
  'Pendiente de firmar': '#f59e0b',
  'Firmado':             '#3b82f6',
  'Firmadas':            '#3b82f6',
  'Entregadas a AF':     '#8b5cf6',
  'De baja':             '#94a3b8',
  'Procesado':           '#10b981',
};

const ESTADO_BG = {
  'Pendiente de firmar': 'bg-amber-100 text-amber-800 border-amber-200',
  'Firmado':             'bg-blue-100 text-blue-800 border-blue-200',
  'Firmadas':            'bg-blue-100 text-blue-800 border-blue-200',
  'Entregadas a AF':     'bg-purple-100 text-purple-800 border-purple-200',
  'De baja':             'bg-slate-100 text-slate-700 border-slate-200',
  'Procesado':           'bg-emerald-100 text-emerald-800 border-emerald-200',
};

/* ─────────────────────────────────────────────
   HELPER: iniciales para avatar
───────────────────────────────────────────── */
function iniciales(nombre) {
  return (nombre || 'U')
    .split(' ')
    .slice(0, 2)
    .map(p => p[0])
    .join('')
    .toUpperCase();
}

const AVATAR_COLORS = [
  'bg-emerald-500', 'bg-teal-500', 'bg-cyan-600',
  'bg-sky-600',     'bg-indigo-500','bg-violet-500',
  'bg-rose-500',    'bg-amber-500',
];
function avatarColor(nombre) {
  return AVATAR_COLORS[(nombre || 'U').charCodeAt(0) % AVATAR_COLORS.length];
}

/* ─────────────────────────────────────────────
   DONUT PROGRESS (SVG puro)
───────────────────────────────────────────── */
function DonutProgress({ percent, color = '#1A6B35' }) {
  const r = 54;
  const circ = 2 * Math.PI * r;
  const offset = circ - (Math.min(percent, 100) / 100) * circ;
  return (
    <div className="relative w-36 h-36">
      <svg className="w-full h-full -rotate-90" viewBox="0 0 140 140">
        <circle cx="70" cy="70" r={r} fill="none" stroke="#e2e8f0" strokeWidth="16" />
        <circle
          cx="70" cy="70" r={r} fill="none"
          stroke={color} strokeWidth="16"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          strokeLinecap="round"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-3xl font-black text-slate-800">{percent}%</span>
        <span className="text-[10px] text-slate-500 font-medium">procesadas</span>
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────
   BARRA DE PROGRESO
───────────────────────────────────────────── */
function BarraProgreso({ label, valor, max, color }) {
  const pct = max > 0 ? Math.round((valor / max) * 100) : 0;
  return (
    <div className="mb-3">
      <div className="flex justify-between text-xs mb-1">
        <span className="font-medium text-slate-700">{label}</span>
        <span className="text-slate-400">{valor} ({pct}%)</span>
      </div>
      <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-700"
          style={{ width: `${pct}%`, background: color }}
        />
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────
   KPI CARD
───────────────────────────────────────────── */
function StatCard({ titulo, valor, sub, icono, bg }) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 flex items-center gap-4">
      <div className={`w-12 h-12 rounded-2xl ${bg} flex items-center justify-center shrink-0`}>
        {icono}
      </div>
      <div>
        <p className="text-xs text-slate-400 font-medium">{titulo}</p>
        <p className="text-2xl font-black text-slate-800 leading-tight">{valor}</p>
        {sub && <p className="text-xs text-slate-400 mt-0.5">{sub}</p>}
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────
   BADGE ESTADO
───────────────────────────────────────────── */
function BadgeEstado({ estado }) {
  const cls = ESTADO_BG[estado] || 'bg-slate-100 text-slate-700 border-slate-200';
  return (
    <span className={`inline-flex items-center text-[10px] font-semibold rounded-full px-2 py-0.5 border ${cls}`}>
      {estado || 'Pendiente de firmar'}
    </span>
  );
}

/* ─────────────────────────────────────────────
   CALENDARIO MINI (HTML/Tailwind puro)
───────────────────────────────────────────── */
function CalendarioMini({ registros }) {
  const hoy      = new Date();
  const anio     = hoy.getFullYear();
  const mes      = hoy.getMonth();
  const diaHoy   = hoy.getDate();

  const DIAS_SEMANA = ['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do'];
  const MESES_ES = [
    'Enero','Febrero','Marzo','Abril','Mayo','Junio',
    'Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre',
  ];

  // Primer día del mes (0=Dom…6=Sáb → convertir a Lu=0)
  const primerDia = new Date(anio, mes, 1).getDay();
  const offsetLun = (primerDia + 6) % 7; // lunes como primer día
  const diasEnMes = new Date(anio, mes + 1, 0).getDate();

  // Días del mes con registros
  const diasConRegistros = new Set(
    registros
      .filter(r => {
        const d = new Date(r.created_at);
        return d.getFullYear() === anio && d.getMonth() === mes;
      })
      .map(r => new Date(r.created_at).getDate())
  );

  const celdas = [];
  for (let i = 0; i < offsetLun; i++) celdas.push(null);
  for (let d = 1; d <= diasEnMes; d++) celdas.push(d);

  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-bold text-slate-800">
          {MESES_ES[mes]} {anio}
        </h3>
        <span className="text-xs text-slate-400 bg-slate-100 rounded-lg px-2 py-0.5 font-medium">
          Hoy: {diaHoy}
        </span>
      </div>
      <div className="grid grid-cols-7 gap-0.5 mb-1">
        {DIAS_SEMANA.map(d => (
          <div key={d} className="text-center text-[10px] font-bold text-slate-400 py-1">{d}</div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-0.5">
        {celdas.map((d, i) => {
          if (!d) return <div key={`e${i}`} />;
          const esHoy    = d === diaHoy;
          const tieneReg = diasConRegistros.has(d);
          return (
            <div
              key={d}
              className={`
                relative text-center text-xs py-1.5 rounded-lg font-medium transition-colors
                ${esHoy
                  ? 'bg-[#1A6B35] text-white shadow-sm'
                  : tieneReg
                    ? 'bg-green-50 text-green-700'
                    : 'text-slate-600 hover:bg-slate-50'}
              `}
            >
              {d}
              {tieneReg && !esHoy && (
                <span className="absolute bottom-0.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-green-400" />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────
   CARD DE TÉCNICO
───────────────────────────────────────────── */
function TecnicoCard({ perfil, total, procesadas }) {
  const color = avatarColor(perfil.nombre);
  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 flex flex-col gap-3 hover:shadow-[0_4px_16px_rgba(26,107,53,0.15)] hover:border-green-200 transition-all">
      <div className="flex items-center gap-3">
        <div className={`w-11 h-11 rounded-xl ${color} flex items-center justify-center font-bold text-white text-sm shrink-0`}>
          {iniciales(perfil.nombre)}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-bold text-slate-800 truncate">{perfil.nombre || 'Usuario'}</p>
          <span className={`inline-flex items-center text-[10px] font-semibold rounded-full px-2 py-0.5 mt-0.5 ${
            perfil.rol === 'supervisor'
              ? 'bg-amber-100 text-amber-800 border border-amber-200'
              : 'bg-slate-100 text-slate-600 border border-slate-200'
          }`}>
            {perfil.rol === 'supervisor' ? 'Supervisor' : 'Técnico'}
          </span>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="bg-slate-50 rounded-xl p-2.5 text-center">
          <p className="text-xl font-black text-slate-800 leading-none">{total}</p>
          <p className="text-[10px] text-slate-400 mt-0.5">Bajas</p>
        </div>
        <div className="bg-emerald-50 rounded-xl p-2.5 text-center">
          <p className="text-xl font-black text-emerald-700 leading-none">{procesadas}</p>
          <p className="text-[10px] text-slate-400 mt-0.5">Procesadas</p>
        </div>
      </div>
      {total > 0 && (
        <div>
          <div className="flex justify-between text-[10px] mb-1">
            <span className="text-slate-400">Eficiencia</span>
            <span className="text-slate-600 font-semibold">{Math.round((procesadas / total) * 100)}%</span>
          </div>
          <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full rounded-full bg-[#1A6B35]"
              style={{ width: `${Math.round((procesadas / total) * 100)}%` }}
            />
          </div>
        </div>
      )}
    </div>
  );
}

/* ─────────────────────────────────────────────
   ÍCONOS SVG INLINE
───────────────────────────────────────────── */
function IcoListCheck() {
  return (
    <svg className="w-6 h-6 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
    </svg>
  );
}
function IcoCheck() {
  return (
    <svg className="w-6 h-6 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  );
}
function IcoBox() {
  return (
    <svg className="w-6 h-6 text-amber-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M20.25 7.5l-.625 10.632a2.25 2.25 0 01-2.247 2.118H6.622a2.25 2.25 0 01-2.247-2.118L3.75 7.5m8.25 3v6.75m0 0l-3-3m3 3l3-3M3.375 7.5h17.25c.621 0 1.125-.504 1.125-1.125v-1.5c0-.621-.504-1.125-1.125-1.125H3.375c-.621 0-1.125.504-1.125 1.125v1.5c0 .621.504 1.125 1.125 1.125z" />
    </svg>
  );
}
function IcoClock() {
  return (
    <svg className="w-6 h-6 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  );
}

/* ─────────────────────────────────────────────
   PAGE PRINCIPAL
───────────────────────────────────────────── */
export default function DashboardPage() {
  const [registros,    setRegistros]    = useState([]);
  const [invComputo,   setInvComputo]   = useState([]);
  const [invAC,        setInvAC]        = useState([]);
  const [invAntenas,   setInvAntenas]   = useState([]);
  const [perfiles,     setPerfiles]     = useState([]);
  const [nombreUsuario,setNombreUsuario]= useState('');
  const [cargando,     setCargando]     = useState(true);

  useEffect(() => {
    async function cargar() {
      const [
        { data: regs },
        { data: comp },
        { data: ac },
        { data: ant },
        { data: profs },
        { data: { session } },
      ] = await Promise.all([
        supabase.from('registros').select('*').order('created_at', { ascending: false }),
        supabase.from('inventario').select('id, created_at'),
        supabase.from('inventario_ac').select('id, created_at'),
        supabase.from('inventario_antenas').select('id, created_at'),
        supabase.from('profiles').select('id, nombre, rol'),
        supabase.auth.getSession(),
      ]);

      setRegistros(regs   || []);
      setInvComputo(comp  || []);
      setInvAC(ac         || []);
      setInvAntenas(ant   || []);
      setPerfiles(profs   || []);

      if (session) {
        const userId = session.user.id;
        const perfil = (profs || []).find(p => p.id === userId);
        setNombreUsuario(perfil?.nombre || session.user.email?.split('@')[0] || 'Usuario');
      }

      setCargando(false);
    }
    cargar();
  }, []);

  /* ── Loader ── */
  if (cargando) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="flex flex-col items-center gap-3">
          <svg className="w-8 h-8 animate-spin text-green-600" viewBox="0 0 24 24" fill="none">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
          </svg>
          <p className="text-slate-600 text-sm font-medium">Cargando datos...</p>
        </div>
      </div>
    );
  }

  /* ── Cálculos ── */
  const totalBajas      = registros.length;
  const procesadas      = registros.filter(r => r.estado === 'Procesado').length;
  const totalInventario = invComputo.length + invAC.length + invAntenas.length;
  const pendientes      = registros.filter(r => !r.estado || r.estado === 'Pendiente de firmar').length;
  const pctProcesadas   = totalBajas > 0 ? Math.round((procesadas / totalBajas) * 100) : 0;

  // Conteo de estados para barras
  const conteoEstados = registros.reduce((acc, r) => {
    const e = r.estado || 'Pendiente de firmar';
    acc[e] = (acc[e] || 0) + 1;
    return acc;
  }, {});

  // Últimas 5 bajas
  const ultimas5 = registros.slice(0, 5);

  // Últimas 3 para sidebar
  const ultimas3 = registros.slice(0, 3);

  // Semana actual
  const ahora = new Date();
  const inicioSemana = new Date(ahora);
  inicioSemana.setDate(ahora.getDate() - ahora.getDay() + 1);
  inicioSemana.setHours(0, 0, 0, 0);
  const bajasEstaSemana = registros.filter(r => new Date(r.created_at) >= inicioSemana).length;

  // Días desde la última baja
  const ultimaBaja = registros[0];
  let diasDesdeUltima = 0;
  if (ultimaBaja) {
    const diff = ahora - new Date(ultimaBaja.created_at);
    diasDesdeUltima = Math.floor(diff / (1000 * 60 * 60 * 24));
  }

  // Solo primeros 4 perfiles para cards
  const perfilesMostrar = perfiles.slice(0, 4);

  // Fecha en español
  const fechaHoy = ahora.toLocaleDateString('es-MX', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  });

  const BARRAS_CONFIG = [
    { label: 'Pendiente de firmar', color: '#f59e0b' },
    { label: 'Firmado',             color: '#3b82f6' },
    { label: 'Entregadas a AF',     color: '#8b5cf6' },
    { label: 'De baja',             color: '#94a3b8' },
    { label: 'Procesado',           color: '#10b981' },
  ];

  /* ── Render ── */
  return (
    <div className="flex h-full bg-slate-50">

      {/* ════════════════════════════════════
          CONTENIDO PRINCIPAL
      ════════════════════════════════════ */}
      <div className="flex-1 overflow-auto p-6 space-y-6 min-w-0">

        {/* 1. BANNER BIENVENIDA */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm px-6 py-4 flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-400 font-medium mb-0.5">Panel de Control</p>
            <h1 className="text-xl font-black text-slate-800">
              Bienvenido, <span className="text-[#1A6B35]">{nombreUsuario}</span>
            </h1>
          </div>
          <div className="hidden sm:flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-500">
            <svg className="w-4 h-4 text-[#1A6B35] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5" />
            </svg>
            <span className="capitalize text-xs font-medium">{fechaHoy}</span>
          </div>
        </div>

        {/* 2. KPI CARDS */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            titulo="Total Bajas"
            valor={totalBajas}
            sub="Registros totales"
            bg="bg-blue-100"
            icono={<IcoListCheck />}
          />
          <StatCard
            titulo="Procesadas"
            valor={procesadas}
            sub={`${pctProcesadas}% completadas`}
            bg="bg-green-100"
            icono={<IcoCheck />}
          />
          <StatCard
            titulo="Total Inventario"
            valor={totalInventario}
            sub="Equipos registrados"
            bg="bg-amber-100"
            icono={<IcoBox />}
          />
          <StatCard
            titulo="Pendientes"
            valor={pendientes}
            sub="Por procesar"
            bg="bg-red-100"
            icono={<IcoClock />}
          />
        </div>

        {/* 3. GRID PRINCIPAL: izquierda + centro */}
        <div className="flex flex-col lg:flex-row gap-4">

          {/* ── COLUMNA IZQUIERDA ── */}
          <div className="flex flex-col gap-4 lg:w-72 shrink-0">

            {/* Donut progress */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 flex flex-col items-center gap-3">
              <div className="w-full flex items-center justify-between mb-1">
                <h3 className="text-sm font-bold text-slate-800">Progreso</h3>
                <span className="text-xs text-slate-400 bg-slate-50 border border-slate-200 rounded-lg px-2 py-0.5 font-medium">
                  {procesadas}/{totalBajas}
                </span>
              </div>
              <DonutProgress percent={pctProcesadas} color="#1A6B35" />
              <div className="w-full space-y-0.5">
                {BARRAS_CONFIG.map(b => {
                  const val = conteoEstados[b.label] || 0;
                  if (val === 0) return null;
                  return (
                    <div key={b.label} className="flex items-center gap-2 text-xs">
                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: b.color }} />
                      <span className="text-slate-600 flex-1 truncate">{b.label}</span>
                      <span className="font-bold text-slate-700">{val}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Actividad semanal */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
              <h3 className="text-sm font-bold text-slate-800 mb-1">Esta semana</h3>
              <div className="flex items-end gap-3 mt-3">
                <div className="flex flex-col items-center">
                  <span className="text-3xl font-black text-[#1A6B35]">{bajasEstaSemana}</span>
                  <span className="text-xs text-slate-400 mt-0.5">registros</span>
                </div>
                <div className="flex-1 border-l border-slate-100 pl-3">
                  <p className="text-xs text-slate-500 leading-relaxed">
                    {diasDesdeUltima === 0
                      ? 'Última baja registrada hoy'
                      : `Última baja hace ${diasDesdeUltima} día${diasDesdeUltima !== 1 ? 's' : ''}`}
                  </p>
                  {totalBajas > 0 && (
                    <p className="text-xs text-slate-400 mt-1">
                      Total histórico: <span className="font-bold text-slate-600">{totalBajas}</span>
                    </p>
                  )}
                </div>
              </div>
            </div>

          </div>

          {/* ── COLUMNA CENTRAL ── */}
          <div className="flex flex-col gap-4 flex-1 min-w-0">

            {/* Actividad reciente */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 flex-1">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-bold text-slate-800">Actividad reciente</h3>
                <span className="text-xs text-slate-400">Últimas 5 bajas</span>
              </div>
              <div className="space-y-2">
                {ultimas5.length === 0 && (
                  <p className="text-sm text-slate-400 text-center py-6">Sin registros aún</p>
                )}
                {ultimas5.map((r, i) => {
                  const color = ESTADO_COLOR[r.estado] || '#94a3b8';
                  const fecha = new Date(r.created_at).toLocaleDateString('es-MX', {
                    day: '2-digit', month: 'short',
                  });
                  return (
                    <div
                      key={r.id || i}
                      className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 hover:bg-slate-100 transition-colors"
                    >
                      <div
                        className="w-1 h-10 rounded-full shrink-0"
                        style={{ background: color }}
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-slate-800 truncate">
                          {r.diagnostico?.nombre || r.tecnico_nombre || 'Sin nombre'}
                        </p>
                        <p className="text-xs text-slate-400 truncate">
                          {r.diagnostico?.empresa || r.diagnostico?.area || '—'}
                        </p>
                      </div>
                      <div className="flex flex-col items-end gap-1 shrink-0">
                        <BadgeEstado estado={r.estado} />
                        <span className="text-[10px] text-slate-400">{fecha}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Card oscura motivacional */}
            <div className="bg-[#0d2818] rounded-2xl p-5 text-white">
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    <div className="w-6 h-6 rounded-full bg-green-500/30 flex items-center justify-center">
                      <svg className="w-3.5 h-3.5 text-green-300" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    </div>
                    <span className="text-green-300 text-xs font-bold uppercase tracking-wide">Sistema Actualizado</span>
                  </div>
                  <h3 className="text-base font-bold text-white mb-1">
                    Gestión de Activos Fijos
                  </h3>
                  <p className="text-green-200/70 text-xs leading-relaxed">
                    Controla el ciclo de vida completo de los equipos: inventario, bajas y entregas en un solo lugar.
                  </p>
                </div>
                <div className="shrink-0">
                  <div className="w-12 h-12 rounded-xl bg-green-600/30 border border-green-500/30 flex items-center justify-center">
                    <svg className="w-6 h-6 text-green-300" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 3v11.25A2.25 2.25 0 006 16.5h2.25M3.75 3h-1.5m1.5 0h16.5m0 0h1.5m-1.5 0v11.25A2.25 2.25 0 0118 16.5h-2.25m-7.5 0h7.5m-7.5 0l-1 3m8.5-3l1 3m0 0l.5 1.5m-.5-1.5h-9.5m0 0l-.5 1.5m.75-9l3-3 2.148 2.148A12.061 12.061 0 0116.5 7.605" />
                    </svg>
                  </div>
                </div>
              </div>
              <div className="mt-4 flex gap-2">
                <div className="bg-white/10 rounded-xl px-3 py-1.5 text-xs font-medium text-green-200">
                  {totalInventario} equipos
                </div>
                <div className="bg-white/10 rounded-xl px-3 py-1.5 text-xs font-medium text-green-200">
                  {totalBajas} bajas
                </div>
                <div className="bg-[#27AE60]/80 rounded-xl px-3 py-1.5 text-xs font-bold text-white ml-auto">
                  {pctProcesadas}% procesado
                </div>
              </div>
            </div>

          </div>
        </div>

        {/* Barras por estado */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-slate-800">Distribución por estado</h3>
            <span className="text-xs text-slate-400">{totalBajas} registros totales</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8">
            {BARRAS_CONFIG.map(b => (
              <BarraProgreso
                key={b.label}
                label={b.label}
                valor={conteoEstados[b.label] || 0}
                max={totalBajas}
                color={b.color}
              />
            ))}
          </div>
        </div>

        {/* 4. CARDS DE TÉCNICOS */}
        {perfilesMostrar.length > 0 && (
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-slate-800">Equipo técnico</h3>
              <span className="text-xs text-slate-400">{perfiles.length} miembros</span>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {perfilesMostrar.map(p => {
                const totalP     = registros.filter(r => r.tecnico_id === p.id || r.usuario_id === p.id).length;
                const procesadasP= registros.filter(r =>
                  (r.tecnico_id === p.id || r.usuario_id === p.id) && r.estado === 'Procesado'
                ).length;
                return (
                  <TecnicoCard
                    key={p.id}
                    perfil={p}
                    total={totalP}
                    procesadas={procesadasP}
                  />
                );
              })}
            </div>
          </div>
        )}

      </div>

      {/* ════════════════════════════════════
          SIDEBAR DERECHO
      ════════════════════════════════════ */}
      <div className="w-72 shrink-0 overflow-auto p-4 space-y-4 border-l border-slate-200 bg-white hidden xl:flex xl:flex-col">

        {/* Calendario mini */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4">
          <CalendarioMini registros={registros} />
        </div>

        {/* Próximas actividades */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 flex-1">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-slate-800">Actividad reciente</h3>
            <span className="text-xs text-slate-400">3 registros</span>
          </div>
          <div className="space-y-3">
            {ultimas3.length === 0 && (
              <p className="text-xs text-slate-400 text-center py-4">Sin actividad</p>
            )}
            {ultimas3.map((r, i) => {
              const color = ESTADO_COLOR[r.estado] || '#94a3b8';
              const fecha = new Date(r.created_at).toLocaleDateString('es-MX', {
                day: '2-digit', month: 'short', year: '2-digit',
              });
              return (
                <div key={r.id || i} className="flex items-start gap-2.5">
                  <div
                    className="w-2 h-2 rounded-full mt-1.5 shrink-0"
                    style={{ background: color }}
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-slate-800 truncate">
                      {r.diagnostico?.nombre || r.tecnico_nombre || 'Sin nombre'}
                    </p>
                    <p className="text-[10px] text-slate-400 truncate">
                      {r.diagnostico?.empresa || r.diagnostico?.area || '—'}
                    </p>
                    <div className="flex items-center gap-2 mt-1">
                      <BadgeEstado estado={r.estado} />
                      <span className="text-[10px] text-slate-400">{fecha}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Mini resumen inventario */}
        <div className="bg-gradient-to-br from-[#0d2818] to-[#163D25] rounded-2xl p-4 text-white">
          <h3 className="text-xs font-bold text-green-300 uppercase tracking-wide mb-3">Inventario</h3>
          <div className="space-y-2">
            {[
              { label: 'Cómputo',   val: invComputo.length,  color: 'bg-blue-400' },
              { label: 'Aire A/C',  val: invAC.length,       color: 'bg-cyan-400' },
              { label: 'Antenas',   val: invAntenas.length,  color: 'bg-orange-400' },
            ].map(item => (
              <div key={item.label} className="flex items-center gap-2">
                <span className={`w-2 h-2 rounded-full ${item.color} shrink-0`} />
                <span className="text-xs text-green-200 flex-1">{item.label}</span>
                <span className="text-xs font-bold text-white">{item.val}</span>
              </div>
            ))}
            <div className="border-t border-white/10 pt-2 mt-2 flex justify-between">
              <span className="text-xs text-green-300 font-medium">Total</span>
              <span className="text-sm font-black text-white">{totalInventario}</span>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
