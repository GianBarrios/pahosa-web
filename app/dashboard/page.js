'use client';
import { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import { supabase } from '../../lib/supabase';
import { filtrarPorArea } from '../../lib/acceso';

/* ─────────────────────────────────────────────
   CONSTANTES
───────────────────────────────────────────── */
const ESTADO_COLOR = {
  'Pendiente de firmar': '#f59e0b',
  'Firmado':             '#3b82f6',
  'Firmadas':            '#3b82f6',
  'Enviado a Gerencia':  '#6366f1',
  'Entregadas a AF':     '#8b5cf6',
  'De baja':             '#94a3b8',
  'Procesado':           '#10b981',
};
const ESTADO_BG = {
  'Pendiente de firmar': 'bg-amber-100 text-amber-800 border-amber-200',
  'Firmado':             'bg-blue-100 text-blue-800 border-blue-200',
  'Firmadas':            'bg-blue-100 text-blue-800 border-blue-200',
  'Enviado a Gerencia':  'bg-indigo-100 text-indigo-800 border-indigo-200',
  'Entregadas a AF':     'bg-purple-100 text-purple-800 border-purple-200',
  'De baja':             'bg-slate-100 text-slate-700 border-slate-200',
  'Procesado':           'bg-emerald-100 text-emerald-800 border-emerald-200',
};
const MESES_ES = ['Enero','Febrero','Marzo','Abril','Mayo','Junio',
                  'Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
const DIAS_SEMANA = ['Lu','Ma','Mi','Ju','Vi','Sá','Do'];
const BARRAS_CONFIG = [
  { label: 'Pendiente de firmar', color: '#f59e0b' },
  { label: 'Firmado',             color: '#3b82f6' },
  { label: 'Enviado a Gerencia',  color: '#6366f1' },
  { label: 'Entregadas a AF',     color: '#8b5cf6' },
  { label: 'De baja',             color: '#94a3b8' },
  { label: 'Procesado',           color: '#10b981' },
];
const AVATAR_COLORS = [
  'bg-emerald-500','bg-teal-500','bg-cyan-600',
  'bg-sky-600','bg-indigo-500','bg-violet-500',
  'bg-rose-500','bg-amber-500',
];

/* ─────────────────────────────────────────────
   HELPERS
───────────────────────────────────────────── */
function iniciales(n) {
  return (n||'U').split(' ').slice(0,2).map(p=>p[0]).join('').toUpperCase();
}
function avatarColor(n) {
  return AVATAR_COLORS[(n||'U').charCodeAt(0) % AVATAR_COLORS.length];
}

/* "HH:MM" 24h  →  "08:30 AM" / "02:15 PM" */
function fmt12h(str) {
  if (!str) return '—';
  const [h, m] = str.split(':').map(Number);
  if (isNaN(h) || isNaN(m)) return str;
  const period = h >= 12 ? 'PM' : 'AM';
  const h12    = h % 12 || 12;
  return `${String(h12).padStart(2,'0')}:${String(m).padStart(2,'0')} ${period}`;
}

/* "YYYY-MM-DD"  →  "lun., 16 de jun. de 2026" */
function fmtFechaCorte(str) {
  if (!str) return '—';
  const [y, mo, d] = str.split('-').map(Number);
  if (isNaN(y) || isNaN(mo) || isNaN(d)) return str;
  return new Date(y, mo - 1, d).toLocaleDateString('es-CR', {
    weekday: 'short', day: 'numeric', month: 'short', year: 'numeric',
  });
}

function rangoDesde(tipo) {
  const hoy = new Date();
  hoy.setHours(0,0,0,0);
  if (tipo === 'hoy')   return hoy;
  if (tipo === 'semana') {
    const d = new Date(hoy);
    d.setDate(hoy.getDate() - ((hoy.getDay()+6)%7));
    return d;
  }
  if (tipo === 'mes') return new Date(hoy.getFullYear(), hoy.getMonth(), 1);
  if (tipo === 'anio') return new Date(hoy.getFullYear(), 0, 1);
  return null; // 'todo'
}

/* Filtra cualquier array según el filtro activo.
   campo: nombre del campo de fecha ('created_at', 'fecha', 'fecha_inicio', etc.) */
function filtrarItems(items, filtro, campo = 'created_at') {
  if (!items?.length || filtro.tipo === 'todo') return items || [];
  function getDate(item) {
    const v = item[campo];
    if (!v) return null;
    if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) return new Date(v + 'T00:00:00');
    return new Date(v);
  }
  if (filtro.tipo === 'dia') {
    const d = filtro.dia;
    const fin = new Date(d); fin.setDate(fin.getDate() + 1);
    return items.filter(r => { const t = getDate(r); return t && t >= d && t < fin; });
  }
  if (filtro.tipo === 'rango' && filtro.desde && filtro.hasta) {
    const desde = new Date(filtro.desde + 'T00:00:00');
    const hasta = new Date(filtro.hasta + 'T23:59:59');
    return items.filter(r => { const t = getDate(r); return t && t >= desde && t <= hasta; });
  }
  const desde = rangoDesde(filtro.tipo);
  if (!desde) return items;
  return items.filter(r => { const t = getDate(r); return t && t >= desde; });
}

function fmtFiltroFecha(iso) {
  if (!iso) return '';
  const d = new Date(iso + 'T00:00:00');
  return `${d.getDate()} ${MESES_ES[d.getMonth()].slice(0,3)} ${d.getFullYear()}`;
}

function etiquetaFiltro(filtro) {
  if (filtro.tipo === 'hoy')   return 'Hoy';
  if (filtro.tipo === 'semana') return 'Esta semana';
  if (filtro.tipo === 'mes')   return `${MESES_ES[new Date().getMonth()]} ${new Date().getFullYear()}`;
  if (filtro.tipo === 'anio')  return `Año ${new Date().getFullYear()}`;
  if (filtro.tipo === 'dia') {
    const d = filtro.dia;
    return `${d.getDate()} ${MESES_ES[d.getMonth()]} ${d.getFullYear()}`;
  }
  if (filtro.tipo === 'rango') {
    const desde = filtro.desde ? fmtFiltroFecha(filtro.desde) : '?';
    const hasta = filtro.hasta ? fmtFiltroFecha(filtro.hasta) : '?';
    return `${desde} — ${hasta}`;
  }
  return 'Todo el historial';
}

/* ─────────────────────────────────────────────
   DONUT PROGRESS
───────────────────────────────────────────── */
function DonutProgress({ percent, color='#1A6B35' }) {
  const r = 54, circ = 2*Math.PI*r;
  const offset = circ - (Math.min(percent,100)/100)*circ;
  return (
    <div className="relative w-32 h-32">
      <svg className="w-full h-full -rotate-90" viewBox="0 0 140 140">
        <circle cx="70" cy="70" r={r} fill="none" stroke="#e2e8f0" strokeWidth="16"/>
        <circle cx="70" cy="70" r={r} fill="none" stroke={color} strokeWidth="16"
          strokeDasharray={circ} strokeDashoffset={offset} strokeLinecap="round"/>
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-2xl font-black text-slate-800">{percent}%</span>
        <span className="text-[10px] text-slate-500 font-medium">procesadas</span>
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
   KPI CARD
───────────────────────────────────────────── */
function StatCard({ titulo, valor, sub, icono, bg, gradient, onClick }) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag onClick={onClick} type={onClick ? 'button' : undefined}
      className={`w-full glass-card rounded-2xl p-4 flex items-center gap-4 text-left ${
        onClick ? 'glass-card-hover cursor-pointer' : ''
      }`}>
      <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${gradient ? '' : bg}`}
        style={gradient ? { background: `linear-gradient(135deg, ${gradient[0]}, ${gradient[1]})` } : undefined}>
        {icono}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-xs text-slate-400 font-medium">{titulo}</p>
        <p className="text-2xl font-black text-slate-800 leading-tight">{valor}</p>
        {sub && <p className="text-xs text-slate-400 mt-0.5">{sub}</p>}
      </div>
      {onClick && (
        <svg className="w-4 h-4 text-slate-300 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5"/>
        </svg>
      )}
    </Tag>
  );
}

/* ─────────────────────────────────────────────
   BARRA PROGRESO
───────────────────────────────────────────── */
function BarraProgreso({ label, valor, max, color }) {
  const pct = max > 0 ? Math.round((valor/max)*100) : 0;
  return (
    <div className="mb-3">
      <div className="flex justify-between text-xs mb-1">
        <span className="font-medium text-slate-700">{label}</span>
        <span className="text-slate-400">{valor} ({pct}%)</span>
      </div>
      <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
        <div className="h-full rounded-full transition-all duration-700"
          style={{ width:`${pct}%`, background:color }} />
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────
   CARD TECNICO
───────────────────────────────────────────── */
function TecnicoCard({ perfil, total, procesadas }) {
  const color = avatarColor(perfil.nombre);
  const pct = total > 0 ? Math.round((procesadas/total)*100) : 0;
  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 flex flex-col gap-3 hover:shadow-[0_4px_16px_rgba(26,107,53,0.15)] hover:border-green-200 transition-all">
      <div className="flex items-center gap-3">
        <div className={`w-10 h-10 rounded-xl ${color} flex items-center justify-center font-bold text-white text-sm shrink-0`}>
          {iniciales(perfil.nombre)}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-bold text-slate-800 truncate">{perfil.nombre||'Usuario'}</p>
          <span className={`inline-flex items-center text-[10px] font-semibold rounded-full px-2 py-0.5 mt-0.5 ${
            perfil.rol==='supervisor'
              ? 'bg-amber-100 text-amber-800 border border-amber-200'
              : 'bg-slate-100 text-slate-600 border border-slate-200'
          }`}>
            {perfil.rol==='supervisor'?'Supervisor':'Técnico'}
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
            <span className="text-slate-600 font-semibold">{pct}%</span>
          </div>
          <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
            <div className="h-full rounded-full bg-[#1A6B35]" style={{ width:`${pct}%` }} />
          </div>
        </div>
      )}
    </div>
  );
}

/* ─────────────────────────────────────────────
   CALENDARIO INTERACTIVO (filtro)
───────────────────────────────────────────── */
function CalendarioFiltro({ todosRegistros, filtro, setFiltro }) {
  const hoy = new Date();
  const [calMes,  setCalMes]  = useState(hoy.getMonth());
  const [calAnio, setCalAnio] = useState(hoy.getFullYear());

  const primerDia   = new Date(calAnio, calMes, 1).getDay();
  const offsetLun   = (primerDia + 6) % 7;
  const diasEnMes   = new Date(calAnio, calMes+1, 0).getDate();

  // Días del mes visible que tienen registros
  const diasConReg = useMemo(() => {
    const s = new Set();
    todosRegistros.forEach(r => {
      const d = new Date(r.created_at);
      if (d.getFullYear()===calAnio && d.getMonth()===calMes) s.add(d.getDate());
    });
    return s;
  }, [todosRegistros, calMes, calAnio]);

  const celdas = [];
  for (let i=0; i<offsetLun; i++) celdas.push(null);
  for (let d=1; d<=diasEnMes; d++) celdas.push(d);

  const esDiaActivo = (d) => {
    if (filtro.tipo === 'dia') {
      const fd = filtro.dia;
      return fd.getDate()===d && fd.getMonth()===calMes && fd.getFullYear()===calAnio;
    }
    if (filtro.tipo === 'rango' && filtro.desde && filtro.hasta) {
      const fecha   = new Date(calAnio, calMes, d);
      const desde   = new Date(filtro.desde + 'T00:00:00');
      const hasta   = new Date(filtro.hasta + 'T23:59:59');
      return fecha >= desde && fecha <= hasta;
    }
    return false;
  };
  const esHoy = (d) => {
    return d===hoy.getDate() && calMes===hoy.getMonth() && calAnio===hoy.getFullYear();
  };

  const mesAnterior = () => {
    if (calMes===0) { setCalMes(11); setCalAnio(y=>y-1); }
    else setCalMes(m=>m-1);
  };
  const mesSiguiente = () => {
    if (calMes===11) { setCalMes(0); setCalAnio(y=>y+1); }
    else setCalMes(m=>m+1);
  };
  const clickDia = (d) => {
    const fecha = new Date(calAnio, calMes, d, 0, 0, 0, 0);
    if (filtro.tipo==='dia' && esDiaActivo(d)) {
      setFiltro({ tipo:'todo' }); // deseleccionar
    } else {
      setFiltro({ tipo:'dia', dia: fecha });
    }
  };

  return (
    <div>
      {/* Navegación de mes */}
      <div className="flex items-center justify-between mb-3">
        <button onClick={mesAnterior}
          className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-slate-100 text-slate-500 hover:text-slate-800 transition-colors">
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5"/>
          </svg>
        </button>
        <h3 className="text-sm font-bold text-slate-800">{MESES_ES[calMes]} {calAnio}</h3>
        <button onClick={mesSiguiente}
          className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-slate-100 text-slate-500 hover:text-slate-800 transition-colors">
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5"/>
          </svg>
        </button>
      </div>

      {/* Cabecera días */}
      <div className="grid grid-cols-7 gap-0.5 mb-1">
        {DIAS_SEMANA.map(d => (
          <div key={d} className="text-center text-[10px] font-bold text-slate-400 py-1">{d}</div>
        ))}
      </div>

      {/* Grilla días */}
      <div className="grid grid-cols-7 gap-0.5">
        {celdas.map((d, i) => {
          if (!d) return <div key={`e${i}`}/>;
          const activo    = esDiaActivo(d);
          const hoyFlag   = esHoy(d);
          const tieneReg  = diasConReg.has(d);
          return (
            <button
              key={d}
              onClick={() => clickDia(d)}
              disabled={!tieneReg && !hoyFlag}
              className={`
                relative text-center text-xs py-1.5 rounded-lg font-medium transition-all
                ${activo
                  ? 'bg-[#1A6B35] text-white shadow-sm ring-2 ring-[#1A6B35]/30'
                  : hoyFlag
                    ? 'bg-[#0d2818] text-white shadow-sm'
                    : tieneReg
                      ? 'bg-green-50 text-green-700 hover:bg-green-100 cursor-pointer'
                      : 'text-slate-300 cursor-default'}
              `}
            >
              {d}
              {tieneReg && !activo && !hoyFlag && (
                <span className="absolute bottom-0.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-green-400"/>
              )}
            </button>
          );
        })}
      </div>

      {/* Leyenda */}
      <div className="mt-3 flex items-center gap-3 text-[10px] text-slate-400">
        <span className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-green-400 inline-block"/>
          Con registros
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-[#0d2818] inline-block"/>
          Hoy
        </span>
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────
   ÍCONOS
───────────────────────────────────────────── */
function IcoListCheck() {
  return <svg className="w-5 h-5 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4"/>
  </svg>;
}
function IcoCheck() {
  return <svg className="w-5 h-5 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/>
  </svg>;
}
function IcoBox() {
  return <svg className="w-5 h-5 text-amber-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M20.25 7.5l-.625 10.632a2.25 2.25 0 01-2.247 2.118H6.622a2.25 2.25 0 01-2.247-2.118L3.75 7.5m8.25 3v6.75m0 0l-3-3m3 3l3-3M3.375 7.5h17.25c.621 0 1.125-.504 1.125-1.125v-1.5c0-.621-.504-1.125-1.125-1.125H3.375c-.621 0-1.125.504-1.125 1.125v1.5c0 .621.504 1.125 1.125 1.125z"/>
  </svg>;
}
function IcoClock() {
  return <svg className="w-5 h-5 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z"/>
  </svg>;
}

/* ─────────────────────────────────────────────
   HELPERS GRÁFICA
───────────────────────────────────────────── */
function mesKey(date) {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;
}
function ultimos6Meses() {
  const hoy = new Date();
  return Array.from({ length: 6 }, (_, i) => {
    const d = new Date(hoy.getFullYear(), hoy.getMonth() - (5 - i), 1);
    return { key: mesKey(d), label: MESES_ES[d.getMonth()].slice(0,3) };
  });
}
/** Devuelve los meses a mostrar en la gráfica según el filtro activo */
function mesesGrafica(filtro) {
  const hoy = new Date();
  if (filtro.tipo === 'anio') {
    return Array.from({ length: 12 }, (_, i) => {
      const d = new Date(hoy.getFullYear(), i, 1);
      return { key: mesKey(d), label: MESES_ES[i].slice(0,3) };
    });
  }
  if (filtro.tipo === 'rango' && filtro.desde && filtro.hasta) {
    const desde = new Date(filtro.desde + 'T00:00:00');
    const hasta = new Date(filtro.hasta + 'T23:59:59');
    const meses = [];
    let cur = new Date(desde.getFullYear(), desde.getMonth(), 1);
    while (cur <= hasta && meses.length < 24) {
      meses.push({ key: mesKey(cur), label: MESES_ES[cur.getMonth()].slice(0,3) });
      cur = new Date(cur.getFullYear(), cur.getMonth() + 1, 1);
    }
    return meses.length > 0 ? meses : ultimos6Meses();
  }
  return ultimos6Meses();
}
function contarPorMes(items, meses) {
  const cnts = {};
  for (const it of (items||[])) {
    const k = mesKey(it.created_at);
    cnts[k] = (cnts[k]||0) + 1;
  }
  return meses.map(m => cnts[m.key] || 0);
}

/* ─────────────────────────────────────────────
   GRÁFICA DE LÍNEAS SVG
───────────────────────────────────────────── */
function GraficaLineas({ series, meses }) {
  const W = 520, H = 170;
  const PAD = { top: 14, right: 16, bottom: 28, left: 30 };
  const pw = W - PAD.left - PAD.right;
  const ph = H - PAD.top  - PAD.bottom;
  const n  = meses.length;

  const allVals = series.flatMap(s => s.data);
  const maxVal  = Math.max(...allVals, 1);
  const tickMax = Math.ceil(maxVal / 5) * 5 || 5;
  const ticks   = [0, 1, 2, 3, 4].map(i => Math.round((tickMax / 4) * i));

  const xPos = (i) => PAD.left + (n > 1 ? (i / (n-1)) * pw : pw/2);
  const yPos = (v) => PAD.top + ph - (v / tickMax) * ph;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" style={{ display:'block' }}>
      {/* Grid */}
      {ticks.map(t => (
        <line key={t} x1={PAD.left} y1={yPos(t)} x2={W-PAD.right} y2={yPos(t)}
          stroke="#f1f5f9" strokeWidth="1"/>
      ))}
      {/* Y labels */}
      {ticks.filter(t=>t>0).map(t => (
        <text key={t} x={PAD.left-4} y={yPos(t)+3.5}
          textAnchor="end" fontSize="8.5" fill="#94a3b8">{t}</text>
      ))}
      {/* X labels */}
      {meses.map((m,i) => (
        <text key={m.key} x={xPos(i)} y={H-7}
          textAnchor="middle" fontSize="8.5" fill="#94a3b8">{m.label}</text>
      ))}
      {/* Lines + dots */}
      {series.map(serie => {
        const d = serie.data.map((v,i) =>
          `${i===0?'M':'L'} ${xPos(i).toFixed(1)} ${yPos(v).toFixed(1)}`
        ).join(' ');
        return (
          <g key={serie.label}>
            <path d={d} fill="none" stroke={serie.color}
              strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round"/>
            {serie.data.map((v,i) => (
              <circle key={i} cx={xPos(i)} cy={yPos(v)} r="3.5"
                fill="white" stroke={serie.color} strokeWidth="2"/>
            ))}
          </g>
        );
      })}
    </svg>
  );
}

/* ─────────────────────────────────────────────
   GRÁFICA DE BARRAS SVG
───────────────────────────────────────────── */
function GraficaBarras({ series, meses }) {
  const W = 520, H = 170;
  const PAD = { top: 14, right: 16, bottom: 28, left: 30 };
  const pw  = W - PAD.left - PAD.right;
  const ph  = H - PAD.top  - PAD.bottom;
  const n   = meses.length;

  const allVals = series.flatMap(s => s.data);
  const maxVal  = Math.max(...allVals, 1);
  const tickMax = Math.ceil(maxVal / 5) * 5 || 5;
  const ticks   = [0,1,2,3,4].map(i => Math.round((tickMax/4)*i));

  const gap     = 3;
  const groupW  = pw / Math.max(n, 1);
  const barW    = Math.max(4, (groupW - gap * (series.length + 1)) / series.length);

  const yBot  = PAD.top + ph;
  const barH  = (v) => (v / tickMax) * ph;
  const barX  = (gi, si) =>
    PAD.left + gi * groupW + (groupW - series.length * barW - gap * (series.length - 1)) / 2 + si * (barW + gap);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" style={{ display:'block' }}>
      {/* Grid */}
      {ticks.map(t => (
        <line key={t} x1={PAD.left} y1={yBot - barH(t)} x2={W-PAD.right} y2={yBot - barH(t)}
          stroke="#f1f5f9" strokeWidth="1"/>
      ))}
      {/* Y labels */}
      {ticks.filter(t=>t>0).map(t => (
        <text key={t} x={PAD.left-4} y={yBot - barH(t) + 3.5}
          textAnchor="end" fontSize="8.5" fill="#94a3b8">{t}</text>
      ))}
      {/* X labels */}
      {meses.map((m,i) => (
        <text key={m.key} x={PAD.left + i*groupW + groupW/2} y={H-7}
          textAnchor="middle" fontSize="8.5" fill="#94a3b8">{m.label}</text>
      ))}
      {/* Bars */}
      {meses.map((_, gi) =>
        series.map((serie, si) => {
          const v = serie.data[gi] || 0;
          const h = Math.max(barH(v), v > 0 ? 2 : 0);
          return (
            <rect key={`${gi}-${si}`}
              x={barX(gi, si)} y={yBot - h}
              width={barW} height={h}
              fill={serie.color} rx="2" opacity="0.9"/>
          );
        })
      )}
    </svg>
  );
}

/* ─────────────────────────────────────────────
   GRÁFICA DE CORTES (barras horizontales por evento)
───────────────────────────────────────────── */
function GraficaCortes({ datos }) {
  // datos: array de { fecha, localidad, minutos_corte_energia, minutos_corte_red }
  // Mostrar los últimos 10 eventos
  const eventos = datos.slice(-10);
  if (!eventos.length) return (
    <div className="flex items-center justify-center h-32 text-slate-400 text-sm">
      Sin datos de cortes registrados
    </div>
  );

  const maxMin = Math.max(...eventos.map(e => Math.max(e.minutos_corte_energia || 0, e.minutos_corte_red || 0)), 1);
  const barMax = Math.ceil(maxMin / 30) * 30 || 60;

  return (
    <div className="space-y-3">
      {eventos.map((ev, i) => {
        const pctEnerg = Math.min(((ev.minutos_corte_energia || 0) / barMax) * 100, 100);
        const pctRed   = Math.min(((ev.minutos_corte_red    || 0) / barMax) * 100, 100);
        const fmtMin   = m => !m ? '—' : m < 60 ? `${m}m` : `${Math.floor(m/60)}h${m%60?` ${m%60}m`:''}`;
        return (
          <div key={ev.id || i} className="group">
            <div className="flex items-center justify-between mb-1">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-xs font-bold text-slate-700 truncate max-w-[130px]" title={ev.localidad}>
                  {ev.localidad || '—'}
                </span>
                {ev.servidores_apagados && (
                  <span className="text-[10px] font-semibold bg-blue-100 text-blue-700 rounded-full px-2 py-0.5 shrink-0">🖥 Serv.</span>
                )}
              </div>
              <div className="flex flex-col items-end shrink-0 ml-2 gap-0.5">
                <span className="text-[10px] text-slate-500 font-medium">{fmtFechaCorte(ev.fecha)}</span>
                {ev.inicio_corte && ev.fin_corte && (
                  <span className="text-[10px] text-amber-600 font-semibold">
                    {fmt12h(ev.inicio_corte)} → {fmt12h(ev.fin_corte)}
                  </span>
                )}
              </div>
            </div>
            {/* Barra energía */}
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[10px] text-amber-600 font-semibold w-14 shrink-0 text-right">⚡ {fmtMin(ev.minutos_corte_energia)}</span>
              <div className="flex-1 h-4 bg-amber-50 rounded-full overflow-hidden border border-amber-100">
                <div className="h-full rounded-full bg-amber-400 transition-all duration-700"
                  style={{ width: `${pctEnerg}%` }} />
              </div>
            </div>
            {/* Barra red */}
            {ev.servidores_apagados && (
              <div className="flex items-center gap-2">
                <span className="text-[10px] text-blue-600 font-semibold w-14 shrink-0 text-right">🌐 {fmtMin(ev.minutos_corte_red)}</span>
                <div className="flex-1 h-4 bg-blue-50 rounded-full overflow-hidden border border-blue-100">
                  <div className="h-full rounded-full bg-blue-400 transition-all duration-700"
                    style={{ width: `${pctRed}%` }} />
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/* ─────────────────────────────────────────────
   GRÁFICA VERTICAL CORTES DE ENERGÍA
───────────────────────────────────────────── */
function GraficaVerticalCortes({ datos }) {
  const eventos = datos.slice(-10);
  if (!eventos.length) return (
    <div className="flex items-center justify-center h-32 text-slate-400 text-xs">
      Sin datos registrados
    </div>
  );

  const maxMin = Math.max(
    ...eventos.flatMap(e => [e.minutos_corte_energia || 0, e.minutos_corte_red || 0]), 1
  );
  const barMax = Math.ceil(maxMin / 30) * 30 || 60;
  const H = 100; // altura máxima de barra en px

  return (
    <div>
      <div className="flex items-end gap-1 h-28 pb-1">
        {eventos.map((ev, i) => {
          const hEnerg = Math.max(((ev.minutos_corte_energia || 0) / barMax) * H, (ev.minutos_corte_energia || 0) > 0 ? 4 : 0);
          const hRed   = Math.max(((ev.minutos_corte_red    || 0) / barMax) * H, (ev.servidores_apagados && (ev.minutos_corte_red || 0) > 0) ? 4 : 0);
          return (
            <div key={ev.id || i} className="flex-1 flex flex-col items-center gap-0.5 min-w-0">
              <div className="flex items-end gap-px w-full justify-center">
                <div className="flex-1 max-w-[10px] rounded-t-sm bg-amber-400 transition-all duration-700"
                  style={{ height: `${hEnerg}px` }}
                  title={`⚡ Energía: ${ev.minutos_corte_energia || 0}m`} />
                {ev.servidores_apagados && (
                  <div className="flex-1 max-w-[10px] rounded-t-sm bg-blue-400 transition-all duration-700"
                    style={{ height: `${hRed}px` }}
                    title={`🌐 Red: ${ev.minutos_corte_red || 0}m`} />
                )}
              </div>
              <span className="text-[8px] text-slate-400 truncate w-full text-center leading-tight"
                title={ev.localidad}>
                {(ev.localidad || '?').slice(0, 6)}
              </span>
            </div>
          );
        })}
      </div>
      <div className="flex items-center justify-center gap-4 mt-2 text-[10px] text-slate-400">
        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-sm bg-amber-400 inline-block"/>⚡ Energía</span>
        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-sm bg-blue-400 inline-block"/>🌐 Red</span>
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────
   SIDEBAR CAÍDAS DE RED
───────────────────────────────────────────── */
function PanelCasoRed({ caso, onClose, onCerrado }) {
  const [comentarios, setComentarios] = useState([]);
  const [nuevo,       setNuevo]       = useState('');
  const [guardando,   setGuardando]   = useState(false);
  const [cerrando,    setCerrando]    = useState(false);

  useEffect(() => {
    if (!caso) return;
    setNuevo('');
    supabase.from('comentarios_red').select('*')
      .eq('incidencia_id', caso.id).order('created_at', { ascending: true })
      .then(({ data }) => setComentarios(data || []));
  }, [caso]);

  async function agregar() {
    if (!nuevo.trim()) return;
    setGuardando(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      await supabase.from('comentarios_red').insert({
        incidencia_id: caso.id,
        tecnico_id:    session?.user?.id ?? null,
        comentario:    nuevo.trim(),
      });
      setNuevo('');
      const { data } = await supabase.from('comentarios_red').select('*')
        .eq('incidencia_id', caso.id).order('created_at', { ascending: true });
      setComentarios(data || []);
    } catch (e) { alert(e.message); }
    finally { setGuardando(false); }
  }

  async function cerrar() {
    if (!confirm('¿Cerrar esta caída de red?')) return;
    setCerrando(true);
    try {
      await supabase.from('incidencias_red').update({ estado: 'cerrado' }).eq('id', caso.id);
      onCerrado?.();
      onClose();
    } catch (e) { alert(e.message); }
    finally { setCerrando(false); }
  }

  if (!caso) return null;
  const abierto = caso.estado === 'abierto';

  return (
    <div className="fixed inset-0 z-50 flex" onClick={onClose}>
      <div className="flex-1 bg-black/40 backdrop-blur-sm" />
      <div className="w-full max-w-80 bg-white h-full shadow-2xl flex flex-col overflow-hidden" onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className="p-4 flex items-center justify-between shrink-0" style={{ background: abierto ? '#1E40AF' : '#166534' }}>
          <div>
            <p className="text-white font-black text-sm">🌐 Caída de Red</p>
            <p className="text-blue-200 text-[11px] mt-0.5">
              {caso.tipo === 'starlink' ? '🛰 Starlink' : '📶 Claro'} · {abierto ? '🔴 Abierta' : '✅ Cerrada'}
            </p>
          </div>
          <button onClick={onClose} className="text-white/70 hover:text-white p-1.5 rounded-lg hover:bg-white/10">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12"/>
            </svg>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Info */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2">
            {caso.numero_ticket && (
              <div className="flex gap-2"><span className="text-[11px] font-bold text-slate-400 w-20 shrink-0">🎫 Ticket</span>
                <span className="text-xs font-semibold text-slate-700">{caso.numero_ticket}</span></div>
            )}
            <div className="flex gap-2"><span className="text-[11px] font-bold text-slate-400 w-20 shrink-0">📅 Inicio</span>
              <span className="text-xs font-semibold text-slate-700">{caso.fecha_inicio}</span></div>
            {caso.hora_inicio && (
              <div className="flex gap-2"><span className="text-[11px] font-bold text-slate-400 w-20 shrink-0">🕐 Hora</span>
                <span className="text-xs font-semibold text-slate-700">{caso.hora_inicio}</span></div>
            )}
          </div>

          {/* Avances */}
          <div>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wide mb-2">💬 Avances</p>
            {comentarios.length === 0
              ? <p className="text-xs text-slate-400 italic text-center py-6 bg-slate-50 rounded-xl border border-slate-200">Sin avances registrados</p>
              : <div className="space-y-2">
                  {comentarios.map((c, i) => (
                    <div key={c.id || i} className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                      <p className="text-xs text-slate-700 leading-relaxed">{c.comentario}</p>
                      <p className="text-[10px] text-slate-400 mt-1.5 text-right">
                        {new Date(c.created_at).toLocaleDateString('es-CR',{day:'numeric',month:'short'})}
                        {' '}{new Date(c.created_at).toLocaleTimeString('es-CR',{hour:'2-digit',minute:'2-digit'})}
                      </p>
                    </div>
                  ))}
                </div>
            }
          </div>

          {/* Agregar avance + cerrar (solo si abierto) */}
          {abierto && (
            <div className="space-y-2">
              <textarea value={nuevo} onChange={e => setNuevo(e.target.value)}
                placeholder="Agregar avance..." rows={3}
                className="w-full border border-slate-300 rounded-xl px-3 py-2.5 text-sm bg-white focus:border-blue-400 focus:outline-none resize-none"/>
              <button onClick={agregar} disabled={guardando || !nuevo.trim()}
                className="w-full py-2.5 rounded-xl text-sm font-bold text-white disabled:opacity-40 transition-colors"
                style={{ backgroundColor: '#1E40AF' }}>
                {guardando ? 'Guardando...' : '➕ Agregar avance'}
              </button>
              <button onClick={cerrar} disabled={cerrando}
                className="w-full py-2.5 rounded-xl text-sm font-bold text-white disabled:opacity-40 transition-colors bg-emerald-600 hover:bg-emerald-700">
                {cerrando ? 'Cerrando...' : '✅ Cerrar caída de red'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function PanelDetalleReq({ req, onClose, onCerrado }) {
  if (!req) return null;
  const [itemsActivos, setItemsActivos] = useState([]);
  const [numReq,       setNumReq]       = useState('');
  const [guardando,    setGuardando]    = useState(false);
  const [error,        setError]        = useState('');

  const items = req.items?.length ? req.items : req.tipo ? [{ tipo: req.tipo }] : [];

  useEffect(() => {
    setNumReq(''); setError('');
    setItemsActivos(items.map(i => ({
      tipo:               i.tipo || i.nombre || 'Equipo',
      nombre_responsable: i.nombre_responsable || '',
      unidad_negocio:     i.unidad_negocio || '',
      principal:          '',
      secundario:         '',
    })));
  }, [req?.id]);

  function setItemField(idx, campo, val) {
    setItemsActivos(arr => arr.map((item, i) => i === idx ? { ...item, [campo]: val } : item));
  }

  async function guardar() {
    setGuardando(true); setError('');
    try {
      const orig = req.items?.length ? req.items : [{ tipo: req.tipo || 'Equipo' }];
      const itemsSaved = orig.map((oi, idx) => ({
        ...oi,
        codigo_principal:  itemsActivos[idx]?.principal.trim()  || null,
        codigo_secundario: itemsActivos[idx]?.secundario.trim() || null,
      }));
      const primero = itemsSaved[0] || {};
      const { error: err } = await supabase.from('requerimientos').update({
        items:                    itemsSaved,
        codigo_activo_principal:  primero.codigo_principal  || null,
        codigo_activo_secundario: primero.codigo_secundario || null,
        numero_requerimiento:     numReq.trim() || null,
        estado:                   'completado',
      }).eq('id', req.id);
      if (err) throw err;
      onCerrado?.();
      onClose();
    } catch (e) { setError(e.message); }
    finally { setGuardando(false); }
  }

  function FilaD({ label, valor }) {
    if (!valor) return null;
    return (
      <div className="flex gap-2">
        <span className="text-[11px] font-bold text-slate-400 w-28 shrink-0">{label}</span>
        <span className="text-xs font-semibold text-slate-700 flex-1">{valor}</span>
      </div>
    );
  }

  const inputCls = 'w-full border border-slate-300 rounded-xl px-3 py-2 text-sm bg-white focus:border-emerald-400 focus:outline-none';

  return (
    <div className="fixed inset-0 z-50 flex" onClick={onClose}>
      <div className="flex-1 bg-black/40 backdrop-blur-sm" />
      <div className="w-full max-w-96 bg-white h-full shadow-2xl flex flex-col overflow-hidden" onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className="p-4 flex items-start justify-between shrink-0" style={{ background: '#B45309' }}>
          <div className="flex-1 min-w-0 pr-2">
            <p className="text-white font-black text-sm">📋 Requerimiento pendiente</p>
            <p className="text-amber-200 text-[11px] mt-1">
              {items.length} artículo{items.length !== 1 ? 's' : ''}
              {req.fecha ? ` · ${req.fecha}` : ''}
            </p>
          </div>
          <button onClick={onClose} className="text-white/70 hover:text-white p-1.5 rounded-lg hover:bg-white/10 shrink-0">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12"/>
            </svg>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">

          {/* Campos de activos — primero y visible de inmediato */}
          <div className="border-2 border-emerald-400 rounded-xl overflow-hidden">
            <div className="px-4 py-3" style={{ background: '#166534' }}>
              <p className="text-white font-black text-sm">🏷 Activos Fijos — Completar requerimiento</p>
              <p className="text-emerald-200 text-[11px] mt-0.5">Ingresa los códigos de activo y el número de requerimiento</p>
            </div>
            <div className="p-4 space-y-4 bg-white">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  📝 Número de requerimiento <span className="text-slate-400 font-normal">(opcional)</span>
                </label>
                <input className={inputCls} value={numReq}
                  onChange={e => setNumReq(e.target.value.toUpperCase())}
                  placeholder="Ej: REQ-2026-0042" />
              </div>
              {itemsActivos.map((item, idx) => (
                <div key={idx} className="space-y-2 pt-2 border-t border-slate-100">
                  <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wide">
                    Artículo {idx + 1}: {item.tipo}
                  </p>
                  {item.nombre_responsable && (
                    <p className="text-xs text-slate-500">
                      👤 {item.nombre_responsable}
                      {item.unidad_negocio && ` · 🏢 ${item.unidad_negocio}`}
                    </p>
                  )}
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      🏷 Código activo principal <span className="text-slate-400 font-normal">(opcional)</span>
                    </label>
                    <input className={inputCls} value={item.principal}
                      onChange={e => setItemField(idx, 'principal', e.target.value.toUpperCase())}
                      placeholder="Ej: 00123" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      🏷 Código activo secundario <span className="text-slate-400 font-normal">(opcional)</span>
                    </label>
                    <input className={inputCls} value={item.secundario}
                      onChange={e => setItemField(idx, 'secundario', e.target.value.toUpperCase())}
                      placeholder="Ej: 00456" />
                  </div>
                </div>
              ))}
              {error && <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-xl px-3 py-2">{error}</p>}
              <button onClick={guardar} disabled={guardando}
                className="w-full py-3 rounded-xl text-sm font-bold text-white disabled:opacity-40 transition-colors"
                style={{ background: '#16a34a' }}>
                {guardando ? 'Guardando...' : '✅ Marcar como completado'}
              </button>
            </div>
          </div>

          {/* Datos generales */}
          {(req.nombre_autoriza || req.numero_requerimiento) && (
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-1.5">
              <FilaD label="✅ Autoriza" valor={req.nombre_autoriza} />
              <FilaD label="📝 N.º req." valor={req.numero_requerimiento} />
            </div>
          )}

          {/* Artículos */}
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">📦 Artículos ({items.length})</p>
          {items.map((item, idx) => (
            <div key={idx} className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
              <div className="flex items-center gap-3 px-3 py-2.5 border-b border-slate-100" style={{ background: '#FEF9F0' }}>
                <span className="w-6 h-6 rounded-full flex items-center justify-center text-white text-[11px] font-black shrink-0"
                  style={{ background: '#B45309' }}>{idx + 1}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-black text-slate-800 truncate">{item.tipo || item.nombre || '—'}</p>
                  {item.codigo_articulo && (
                    <p className="text-[10px] font-bold mt-0.5" style={{ color: '#B45309' }}>#{item.codigo_articulo}</p>
                  )}
                </div>
              </div>
              <div className="px-3 py-2.5 space-y-1.5">
                {item.nombre_responsable
                  ? <FilaD label="👤 Responsable" valor={item.nombre_responsable} />
                  : <p className="text-[11px] text-slate-400 italic">Sin responsable</p>}
                {item.codigo_responsable && <FilaD label="🔢 Código"  valor={item.codigo_responsable} />}
                {item.unidad_negocio    && <FilaD label="🏢 Unidad"   valor={item.unidad_negocio} />}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function fechaHoyISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function proyectoAtrasado(p) {
  if (!p.fecha_fin || p.estado === 'Finalizado') return false;
  return p.fecha_fin < fechaHoyISO();
}

function ProyectosSidebar() {
  const [proyectos, setProyectos] = useState([]);
  const [cargando,  setCargando]  = useState(true);

  function cargar() {
    Promise.all([
      supabase.from('proyectos').select('*')
        .neq('estado', 'Finalizado').order('fecha_fin', { ascending: true, nullsFirst: false }),
      supabase.auth.getSession(),
    ]).then(async ([{ data }, { data: { session } }]) => {
      let perfil = null;
      if (session) {
        const { data: perf } = await supabase.from('profiles').select('rol, areas_permitidas').eq('id', session.user.id).single();
        perfil = perf;
      }
      setProyectos(filtrarPorArea(data || [], perfil, 'area'));
      setCargando(false);
    });
  }

  useEffect(() => { cargar(); }, []);

  const ordenados = [...proyectos].sort((a, b) => {
    const atA = proyectoAtrasado(a), atB = proyectoAtrasado(b);
    if (atA !== atB) return atA ? -1 : 1;
    return 0;
  });
  const atrasadosCount = proyectos.filter(proyectoAtrasado).length;

  return (
    <div className="flex-1 min-h-0 glass-card rounded-2xl flex flex-col overflow-hidden">
      <div className="h-1" style={{ background: 'linear-gradient(90deg,#4F46E5,#818CF8)' }} />
      {/* Header */}
      <div className="px-4 pt-3.5 pb-3 border-b border-white/50 shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-xl flex items-center justify-center text-base shrink-0" style={{ background: 'linear-gradient(135deg,#4F46E5,#818CF8)' }}>📁</span>
            <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wide">Proyectos</h3>
          </div>
          <div className="flex items-center gap-1.5">
            {atrasadosCount > 0 && (
              <span className="text-[11px] font-black bg-red-600 text-white rounded-full px-2.5 py-1 shadow-sm shadow-red-200">
                {atrasadosCount} ⛔
              </span>
            )}
            <span className="text-[11px] font-black bg-indigo-500 text-white rounded-full px-2.5 py-1 shadow-sm shadow-indigo-200">
              {proyectos.length}
            </span>
          </div>
        </div>
      </div>

      {/* Lista */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {cargando ? (
          <div className="flex justify-center py-6">
            <svg className="w-5 h-5 animate-spin text-indigo-500" viewBox="0 0 24 24" fill="none">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
            </svg>
          </div>
        ) : ordenados.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <span className="w-12 h-12 rounded-full bg-emerald-50 flex items-center justify-center text-2xl mb-2">✅</span>
            <p className="text-xs font-bold text-slate-500">Sin proyectos activos</p>
          </div>
        ) : (
          ordenados.map(p => {
            const atrasado = proyectoAtrasado(p);
            return (
              <Link key={p.id} href="/dashboard/proyectos"
                className={`group block w-full text-left rounded-xl border-l-4 border-y border-r p-3 transition-all cursor-pointer ${
                  atrasado
                    ? 'border-l-red-500 border-red-200 bg-red-50 hover:bg-red-100 hover:shadow-sm'
                    : 'border-l-indigo-400 border-indigo-100 bg-indigo-50/70 hover:bg-indigo-100 hover:shadow-sm'
                }`}>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className={`text-[10px] font-bold ${atrasado ? 'text-red-700' : 'text-indigo-700'}`}>
                    {atrasado ? '⛔ ATRASADO' : p.estado}
                  </span>
                  <span className="text-[10px] text-slate-400">{p.porcentaje_avance ?? 0}%</span>
                </div>
                <p className="text-[12px] font-bold text-slate-700 truncate">{p.nombre}</p>
                <div className="flex items-center justify-between mt-1.5">
                  {p.area && <span className="text-[10px] text-slate-500 truncate">🏷 {p.area}</span>}
                  {p.fecha_fin && (
                    <span className={`text-[10px] shrink-0 ${atrasado ? 'text-red-600 font-semibold' : 'text-slate-400'}`}>
                      🏁 {p.fecha_fin}
                    </span>
                  )}
                </div>
              </Link>
            );
          })
        )}
      </div>
    </div>
  );
}

function RequerimientosSidebar() {
  const [pendientes,   setPendientes]   = useState([]);
  const [cargando,     setCargando]     = useState(true);
  const [seleccionado, setSeleccionado] = useState(null);

  function cargar() {
    supabase.from('requerimientos').select('*')
      .eq('estado', 'pendiente').order('fecha', { ascending: false })
      .then(({ data }) => { setPendientes(data || []); setCargando(false); });
  }

  useEffect(() => { cargar(); }, []);

  return (
    <>
    <div className="flex-1 min-h-0 bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-col overflow-hidden">
      <div className="h-1" style={{ background: 'linear-gradient(90deg,#F59E0B,#FBBF24)' }} />
      {/* Header */}
      <div className="px-4 pt-3.5 pb-3 border-b border-slate-100 shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-xl bg-amber-100 flex items-center justify-center text-base shrink-0">📋</span>
            <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wide">Requerimientos</h3>
          </div>
          <span className="text-[11px] font-black bg-amber-500 text-white rounded-full px-2.5 py-1 shadow-sm shadow-amber-200">
            {pendientes.length}
          </span>
        </div>
      </div>

      {/* Lista */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {cargando ? (
          <div className="flex justify-center py-6">
            <svg className="w-5 h-5 animate-spin text-amber-500" viewBox="0 0 24 24" fill="none">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
            </svg>
          </div>
        ) : pendientes.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <span className="w-12 h-12 rounded-full bg-emerald-50 flex items-center justify-center text-2xl mb-2">✅</span>
            <p className="text-xs font-bold text-slate-500">Sin requerimientos pendientes</p>
          </div>
        ) : (
          pendientes.map(r => {
            const its = r.items?.length ? r.items : (r.tipo ? [{ tipo: r.tipo }] : []);
            const responsables = [...new Set(its.map(i => i.nombre_responsable).filter(Boolean))];
            return (
              <button key={r.id} onClick={() => setSeleccionado(r)}
                className="group w-full text-left rounded-xl border-l-4 border-l-amber-400 border-y border-r border-amber-100 bg-amber-50/70 hover:bg-amber-100 hover:shadow-sm p-3 transition-all cursor-pointer">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="text-[10px] font-bold text-amber-700">
                    📋 {its.length} artículo{its.length !== 1 ? 's' : ''}
                  </span>
                  <span className="text-[10px] text-slate-400">{r.fecha}</span>
                </div>
                {its.slice(0, 2).map((it, i) => (
                  <div key={i} className="flex items-center gap-1.5 mt-1">
                    <span className="w-4 h-4 rounded-full bg-amber-400 text-white text-[9px] font-black flex items-center justify-center shrink-0">
                      {i + 1}
                    </span>
                    <span className="text-[11px] font-semibold text-slate-700 truncate">{it.tipo || '—'}</span>
                  </div>
                ))}
                {its.length > 2 && (
                  <p className="text-[10px] text-slate-400 italic mt-1 ml-5">+{its.length - 2} más...</p>
                )}
                {responsables.length > 0 && (
                  <p className="text-[10px] text-slate-500 mt-1.5 truncate">
                    👤 {responsables.join(' · ')}
                  </p>
                )}
              </button>
            );
          })
        )}
      </div>
    </div>

    {seleccionado && (
      <PanelDetalleReq req={seleccionado}
        onClose={() => setSeleccionado(null)}
        onCerrado={() => { setSeleccionado(null); cargar(); }} />
    )}
    </>
  );
}

function CaidasRedSidebar() {
  const [redCasos,       setRedCasos]       = useState([]);
  const [casoSeleccion,  setCasoSeleccion]  = useState(null);
  const [cargando,       setCargando]       = useState(true);

  function cargar() {
    supabase.from('incidencias_red').select('*').order('fecha_inicio', { ascending: false })
      .then(({ data }) => { setRedCasos(data || []); setCargando(false); });
  }

  useEffect(() => { cargar(); }, []);

  const abiertos = redCasos.filter(r => r.estado === 'abierto');
  const cerrados = redCasos.filter(r => r.estado === 'cerrado');

  return (
    <>
      <div className="flex-1 min-h-0 bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-col overflow-hidden">
        <div className="h-1" style={{ background: 'linear-gradient(90deg,#2563EB,#38BDF8)' }} />
        {/* Header */}
        <div className="px-4 pt-3.5 pb-3 border-b border-slate-100 shrink-0">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-xl bg-blue-100 flex items-center justify-center text-base shrink-0">🌐</span>
              <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wide">Caídas de Red</h3>
            </div>
            <div className="flex gap-1.5">
              <span className="text-[11px] font-black bg-red-500 text-white rounded-full px-2.5 py-1 shadow-sm shadow-red-200">
                {abiertos.length}
              </span>
              <span className="text-[11px] font-black bg-emerald-500 text-white rounded-full px-2.5 py-1 shadow-sm shadow-emerald-200">
                {cerrados.length}
              </span>
            </div>
          </div>
        </div>

        {/* Lista */}
        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {cargando ? (
            <div className="flex justify-center py-8">
              <svg className="w-6 h-6 animate-spin text-blue-500" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
              </svg>
            </div>
          ) : abiertos.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <span className="w-12 h-12 rounded-full bg-emerald-50 flex items-center justify-center text-2xl mb-2">✅</span>
              <p className="text-xs font-bold text-slate-500">Sin caídas activas</p>
              <p className="text-[10px] text-slate-400 mt-0.5">Todos los casos están cerrados</p>
            </div>
          ) : (
            abiertos.map(c => (
              <button key={c.id} onClick={() => setCasoSeleccion(c)}
                className="w-full text-left rounded-xl border-l-4 border-l-red-400 border-y border-r border-red-100 bg-red-50/70 p-3 transition-all hover:bg-red-100 hover:shadow-sm">
                <div className="flex items-center gap-2 mb-1">
                  <span className="w-2 h-2 rounded-full shrink-0 bg-red-400 animate-pulse"/>
                  <span className="text-xs font-bold text-slate-700 truncate flex-1">
                    {c.numero_ticket ? `Ticket: ${c.numero_ticket}` : 'Sin ticket'}
                  </span>
                  <span className={`text-[10px] font-bold rounded-full px-1.5 py-0.5 shrink-0 ${
                    c.tipo === 'starlink' ? 'bg-indigo-100 text-indigo-700' : 'bg-sky-100 text-sky-700'
                  }`}>
                    {c.tipo === 'starlink' ? '🛰' : '📶'}
                  </span>
                </div>
                <div className="text-[10px] text-slate-400 ml-4">
                  {c.fecha_inicio}{c.hora_inicio ? ` · ${c.hora_inicio}` : ''}
                </div>
              </button>
            ))
          )}
        </div>
      </div>

      {casoSeleccion && (
        <PanelCasoRed caso={casoSeleccion}
          onClose={() => setCasoSeleccion(null)}
          onCerrado={() => { setCasoSeleccion(null); cargar(); }} />
      )}
    </>
  );
}

/* ─────────────────────────────────────────────
   PANEL DETALLE INCIDENCIA A/C
───────────────────────────────────────────── */
function PanelCasoAC({ caso, onClose, onCerrado }) {
  const [comentarios, setComentarios] = useState([]);
  const [nuevo,       setNuevo]       = useState('');
  const [guardando,   setGuardando]   = useState(false);
  const [cerrando,    setCerrando]    = useState(false);

  useEffect(() => {
    if (!caso) return;
    setNuevo('');
    supabase.from('comentarios_ac').select('*')
      .eq('incidencia_id', caso.id).order('created_at', { ascending: true })
      .then(({ data }) => setComentarios(data || []));
  }, [caso]);

  async function agregar() {
    if (!nuevo.trim()) return;
    setGuardando(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      await supabase.from('comentarios_ac').insert({
        incidencia_id: caso.id,
        tecnico_id:    session?.user?.id ?? null,
        comentario:    nuevo.trim(),
      });
      setNuevo('');
      const { data } = await supabase.from('comentarios_ac').select('*')
        .eq('incidencia_id', caso.id).order('created_at', { ascending: true });
      setComentarios(data || []);
    } catch (e) { alert(e.message); }
    finally { setGuardando(false); }
  }

  async function cerrar() {
    if (!confirm('¿Cerrar esta incidencia de A/C?')) return;
    setCerrando(true);
    try {
      await supabase.from('incidencias_ac').update({ estado: 'cerrado' }).eq('id', caso.id);
      onCerrado?.();
      onClose();
    } catch (e) { alert(e.message); }
    finally { setCerrando(false); }
  }

  if (!caso) return null;
  const abierto = caso.estado === 'abierto';

  return (
    <div className="fixed inset-0 z-50 flex" onClick={onClose}>
      <div className="flex-1 bg-black/40 backdrop-blur-sm" />
      <div className="w-full max-w-80 bg-white h-full shadow-2xl flex flex-col overflow-hidden" onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className="p-4 flex items-center justify-between shrink-0" style={{ background: abierto ? '#0891B2' : '#166534' }}>
          <div>
            <p className="text-white font-black text-sm">❄️ Aire Acondicionado</p>
            <p className="text-cyan-100 text-[11px] mt-0.5">
              {abierto ? '🔴 Abierta' : '✅ Cerrada'}
            </p>
          </div>
          <button onClick={onClose} className="text-white/70 hover:text-white p-1.5 rounded-lg hover:bg-white/10">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12"/>
            </svg>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Info */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2">
            {caso.numero_ticket && (
              <div className="flex gap-2">
                <span className="text-[11px] font-bold text-slate-400 w-20 shrink-0">🎫 Ticket</span>
                <span className="text-xs font-semibold text-slate-700">{caso.numero_ticket}</span>
              </div>
            )}
            <div className="flex gap-2">
              <span className="text-[11px] font-bold text-slate-400 w-20 shrink-0">🏷 Activo</span>
              <span className="text-xs font-semibold text-slate-700">{caso.codigo_activo || '—'}</span>
            </div>
            <div className="flex gap-2">
              <span className="text-[11px] font-bold text-slate-400 w-20 shrink-0">📅 Fecha</span>
              <span className="text-xs font-semibold text-slate-700">{caso.fecha}</span>
            </div>
            {caso.ubicacion && (
              <div className="flex gap-2">
                <span className="text-[11px] font-bold text-slate-400 w-20 shrink-0">📍 Ubicación</span>
                <span className="text-xs font-semibold text-slate-700">{caso.ubicacion}</span>
              </div>
            )}
            {caso.area && (
              <div className="flex gap-2">
                <span className="text-[11px] font-bold text-slate-400 w-20 shrink-0">📂 Área</span>
                <span className="text-xs font-semibold text-slate-700">{caso.area}</span>
              </div>
            )}
            {caso.capacidad && (
              <div className="flex gap-2">
                <span className="text-[11px] font-bold text-slate-400 w-20 shrink-0">🌡 Capacidad</span>
                <span className="text-xs font-semibold text-slate-700">{caso.capacidad} BTU</span>
              </div>
            )}
            {caso.comentarios && (
              <div className="flex gap-2">
                <span className="text-[11px] font-bold text-slate-400 w-20 shrink-0">💬 Detalle</span>
                <span className="text-xs font-semibold text-slate-700 flex-1">{caso.comentarios}</span>
              </div>
            )}
          </div>

          {/* Avances */}
          <div>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wide mb-2">💬 Avances</p>
            {comentarios.length === 0
              ? <p className="text-xs text-slate-400 italic text-center py-6 bg-slate-50 rounded-xl border border-slate-200">Sin avances registrados</p>
              : <div className="space-y-2">
                  {comentarios.map((c, i) => (
                    <div key={c.id || i} className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                      <p className="text-xs text-slate-700 leading-relaxed">{c.comentario}</p>
                      <p className="text-[10px] text-slate-400 mt-1.5 text-right">
                        {new Date(c.created_at).toLocaleDateString('es-CR', { day: 'numeric', month: 'short' })}
                        {' '}{new Date(c.created_at).toLocaleTimeString('es-CR', { hour: '2-digit', minute: '2-digit' })}
                      </p>
                    </div>
                  ))}
                </div>
            }
          </div>

          {/* Agregar avance + cerrar (solo si abierto) */}
          {abierto && (
            <div className="space-y-2">
              <textarea value={nuevo} onChange={e => setNuevo(e.target.value)}
                placeholder="Agregar avance..." rows={3}
                className="w-full border border-slate-300 rounded-xl px-3 py-2.5 text-sm bg-white focus:border-cyan-400 focus:outline-none resize-none"/>
              <button onClick={agregar} disabled={guardando || !nuevo.trim()}
                className="w-full py-2.5 rounded-xl text-sm font-bold text-white disabled:opacity-40 transition-colors"
                style={{ backgroundColor: '#0891B2' }}>
                {guardando ? 'Guardando...' : '➕ Agregar avance'}
              </button>
              <button onClick={cerrar} disabled={cerrando}
                className="w-full py-2.5 rounded-xl text-sm font-bold text-white disabled:opacity-40 transition-colors bg-emerald-600 hover:bg-emerald-700">
                {cerrando ? 'Cerrando...' : '✅ Cerrar incidencia A/C'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────
   SIDEBAR INCIDENCIAS A/C
───────────────────────────────────────────── */
function IncidenciasACSidebar() {
  const [casos,         setCasos]         = useState([]);
  const [cargando,      setCargando]      = useState(true);
  const [casoSeleccion, setCasoSeleccion] = useState(null);

  function cargar() {
    supabase.from('incidencias_ac').select('*')
      .order('fecha', { ascending: false })
      .then(({ data }) => { setCasos(data || []); setCargando(false); });
  }

  useEffect(() => { cargar(); }, []);

  const abiertos = casos.filter(c => c.estado === 'abierto');
  const cerrados = casos.filter(c => c.estado === 'cerrado');

  return (
    <>
    <div className="flex-1 min-h-0 bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-col overflow-hidden">
      <div className="h-1" style={{ background: 'linear-gradient(90deg,#0891B2,#22D3EE)' }} />
      {/* Header */}
      <div className="px-4 pt-3.5 pb-3 border-b border-slate-100 shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-xl bg-cyan-100 flex items-center justify-center text-base shrink-0">❄️</span>
            <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wide">Incidencias A/C</h3>
          </div>
          <div className="flex gap-1.5">
            <span className="text-[11px] font-black bg-red-500 text-white rounded-full px-2.5 py-1 shadow-sm shadow-red-200">
              {abiertos.length}
            </span>
            <span className="text-[11px] font-black bg-emerald-500 text-white rounded-full px-2.5 py-1 shadow-sm shadow-emerald-200">
              {cerrados.length}
            </span>
          </div>
        </div>
      </div>

      {/* Lista */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {cargando ? (
          <div className="flex justify-center py-8">
            <svg className="w-6 h-6 animate-spin text-cyan-500" viewBox="0 0 24 24" fill="none">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
            </svg>
          </div>
        ) : abiertos.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <span className="w-12 h-12 rounded-full bg-emerald-50 flex items-center justify-center text-2xl mb-2">✅</span>
            <p className="text-xs font-bold text-slate-500">Sin incidencias activas</p>
            <p className="text-[10px] text-slate-400 mt-0.5">Todos los A/C están operativos</p>
          </div>
        ) : (
          abiertos.map(c => (
            <button key={c.id} onClick={() => setCasoSeleccion(c)}
              className="w-full text-left rounded-xl border-l-4 border-l-cyan-400 border-y border-r border-cyan-100 bg-cyan-50/70 p-3 transition-all hover:bg-cyan-100 hover:shadow-sm cursor-pointer">
              <div className="flex items-center gap-2 mb-1">
                <span className="w-2 h-2 rounded-full shrink-0 bg-cyan-500 animate-pulse"/>
                <span className="text-xs font-bold text-slate-700 truncate flex-1">
                  Activo: {c.codigo_activo || '—'}
                </span>
                {c.numero_ticket && (
                  <span className="text-[10px] font-semibold bg-cyan-100 text-cyan-700 rounded-full px-1.5 py-0.5 shrink-0">
                    🎫 {c.numero_ticket}
                  </span>
                )}
              </div>
              {(c.ubicacion || c.area) && (
                <p className="text-[10px] text-slate-500 ml-4 truncate">
                  {[c.ubicacion, c.area].filter(Boolean).join(' · ')}
                </p>
              )}
              <p className="text-[10px] text-slate-400 ml-4 mt-0.5">{c.fecha}</p>
            </button>
          ))
        )}
      </div>
    </div>

    {casoSeleccion && (
      <PanelCasoAC caso={casoSeleccion}
        onClose={() => setCasoSeleccion(null)}
        onCerrado={() => { setCasoSeleccion(null); cargar(); }} />
    )}
    </>
  );
}

/* ─────────────────────────────────────────────
   MODAL: DETALLE DE GRAMOS AGREGADOS
───────────────────────────────────────────── */
function ModalDetalleGramos({ visible, onClose, detalle, total, etiqueta }) {
  if (!visible) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl max-h-[80vh] flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 shrink-0">
          <div>
            <h3 className="text-sm font-bold text-slate-800">🧊 Gramos de refrigerante agregados</h3>
            <p className="text-xs text-slate-400 mt-0.5">{etiqueta} · {total.toLocaleString('es-CR')} grs en total</p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700 p-1 rounded-lg hover:bg-slate-100 shrink-0">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12"/>
            </svg>
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {detalle.length === 0 ? (
            <p className="text-sm text-slate-400 italic text-center py-8">Sin gramos agregados en este período</p>
          ) : (
            detalle.map(m => (
              <div key={m.id} className="flex items-center justify-between gap-3 border border-cyan-100 bg-cyan-50/60 rounded-xl px-3 py-2.5">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-800 truncate">❄️ {m.equipo || 'Equipo sin código'}</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {fmtFechaCorte(m.fecha)}{m.finca ? ` · ${m.finca}` : ''}
                  </p>
                </div>
                <span className="text-sm font-black text-cyan-700 shrink-0">{m.gramos_refrigerante} grs</span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────
   PAGE PRINCIPAL
───────────────────────────────────────────── */
export default function DashboardPage() {
  const [registros,         setRegistros]         = useState([]);
  const [entregas,          setEntregas]          = useState([]);
  const [invComputo,        setInvComputo]        = useState([]);
  const [invAC,             setInvAC]             = useState([]);
  const [invAntenas,        setInvAntenas]        = useState([]);
  const [invImpresoras,     setInvImpresoras]     = useState([]);
  const [perfiles,          setPerfiles]          = useState([]);
  const [incidenciasEnerg,  setIncidenciasEnerg]  = useState([]);
  const [incidenciasRed,    setIncidenciasRed]    = useState([]);
  const [mantenimientos,    setMantenimientos]    = useState([]);
  const [nombreUsuario,     setNombreUsuario]     = useState('');
  const [cargando,          setCargando]          = useState(true);

  // Filtro de fecha: tipo puede ser 'todo','hoy','semana','mes','anio','dia'
  const [filtro, setFiltro] = useState({ tipo: 'mes' });
  const [modalGramos, setModalGramos] = useState(false);

  useEffect(() => {
    async function cargar() {
      const [
        { data: regs },
        { data: ent },
        { data: comp },
        { data: ac },
        { data: ant },
        { data: impr },
        { data: profs },
        { data: incEnerg },
        { data: incRed },
        { data: mants },
        { data: { session } },
      ] = await Promise.all([
        supabase.from('registros').select('*').order('created_at', { ascending: false }),
        supabase.from('entregas').select('id, created_at'),
        supabase.from('inventario').select('id, created_at'),
        supabase.from('inventario_ac').select('id, created_at'),
        supabase.from('inventario_antenas').select('id, created_at'),
        supabase.from('impresoras').select('id, created_at'),
        supabase.from('profiles').select('id, nombre, rol'),
        supabase.from('incidencias_energia').select('*').order('fecha', { ascending: true }),
        supabase.from('incidencias_red').select('*').order('fecha_inicio', { ascending: false }),
        supabase.from('mantenimientos').select('id, tipo, fecha, equipo, gramos_refrigerante, finca').eq('tipo', 'Aires'),
        supabase.auth.getSession(),
      ]);
      setRegistros(regs         || []);
      setEntregas(ent           || []);
      setInvComputo(comp        || []);
      setInvAC(ac               || []);
      setInvAntenas(ant         || []);
      setInvImpresoras(impr     || []);
      setPerfiles(profs         || []);
      setIncidenciasEnerg(incEnerg || []);
      setIncidenciasRed(incRed  || []);
      setMantenimientos(mants   || []);
      if (session) {
        const userId = session.user.id;
        const perfil = (profs||[]).find(p=>p.id===userId);
        setNombreUsuario(perfil?.nombre || session.user.email?.split('@')[0] || 'Usuario');
      }
      setCargando(false);
    }
    cargar();
  }, []);

  /* ── Filtrar registros según periodo ── */
  const registrosFiltrados = useMemo(() => {
    if (filtro.tipo === 'todo') return registros;
    if (filtro.tipo === 'dia') {
      const d = filtro.dia;
      const fin = new Date(d); fin.setDate(fin.getDate()+1);
      return registros.filter(r => {
        const t = new Date(r.created_at);
        return t >= d && t < fin;
      });
    }
    if (filtro.tipo === 'rango' && filtro.desde && filtro.hasta) {
      const desde = new Date(filtro.desde + 'T00:00:00');
      const hasta = new Date(filtro.hasta + 'T23:59:59');
      return registros.filter(r => {
        const t = new Date(r.created_at);
        return t >= desde && t <= hasta;
      });
    }
    const desde = rangoDesde(filtro.tipo);
    if (!desde) return registros;
    return registros.filter(r => new Date(r.created_at) >= desde);
  }, [registros, filtro]);

  /* ── Filtrar entregas según el mismo periodo ── */
  const entregasFiltradas   = useMemo(() => filtrarItems(entregas,          filtro),                   [entregas,          filtro]);

  /* ── Filtrar inventario, incidencias y red ── */
  const invComputoF         = useMemo(() => filtrarItems(invComputo,        filtro),                   [invComputo,        filtro]);
  const invACF              = useMemo(() => filtrarItems(invAC,             filtro),                   [invAC,             filtro]);
  const invAntenasF         = useMemo(() => filtrarItems(invAntenas,        filtro),                   [invAntenas,        filtro]);
  const invImpF             = useMemo(() => filtrarItems(invImpresoras,     filtro),                   [invImpresoras,     filtro]);
  const incEnergF           = useMemo(() => filtrarItems(incidenciasEnerg,  filtro, 'fecha'),          [incidenciasEnerg,  filtro]);
  const incRedF             = useMemo(() => filtrarItems(incidenciasRed,    filtro, 'fecha_inicio'),   [incidenciasRed,    filtro]);
  const mantenimientosF     = useMemo(() => filtrarItems(mantenimientos,    filtro, 'fecha'),          [mantenimientos,    filtro]);
  const gramosAgregados     = useMemo(
    () => mantenimientosF.reduce((s, m) => s + (m.gramos_refrigerante || 0), 0),
    [mantenimientosF]
  );
  const detalleGramos = useMemo(
    () => mantenimientosF
      .filter(m => (m.gramos_refrigerante || 0) > 0)
      .sort((a, b) => (b.fecha || '').localeCompare(a.fecha || '')),
    [mantenimientosF]
  );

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

  /* ── Cálculos sobre datos filtrados ── */
  const totalBajas      = registrosFiltrados.length;
  const procesadas      = registrosFiltrados.filter(r=>r.estado==='Procesado').length;
  const pendientes      = registrosFiltrados.filter(r=>!r.estado||r.estado==='Pendiente de firmar').length;
  const pctProcesadas   = totalBajas > 0 ? Math.round((procesadas/totalBajas)*100) : 0;
  const totalInventario = invComputoF.length + invACF.length + invAntenasF.length + invImpF.length;

  const conteoEstados = registrosFiltrados.reduce((acc, r) => {
    const e = r.estado || 'Pendiente de firmar';
    acc[e] = (acc[e]||0)+1;
    return acc;
  }, {});

  const ultimas5 = registrosFiltrados.slice(0, 5);

  /* ── Gráficas: meses dinámicos según filtro ── */
  const mesesGraf = mesesGrafica(filtro);

  // Líneas: desglose del inventario por categoría (datos filtrados)
  const seriesLineas = [
    { label:'Cómputo',     color:'#3b82f6', data: contarPorMes(invComputoF, mesesGraf) },
    { label:'Aire A/C',   color:'#06b6d4', data: contarPorMes(invACF,      mesesGraf) },
    { label:'Antenas',    color:'#f59e0b', data: contarPorMes(invAntenasF, mesesGraf) },
    { label:'Impresoras', color:'#7c3aed', data: contarPorMes(invImpF,     mesesGraf) },
  ];

  // Barras: inventario total, bajas y entregas por mes (datos filtrados)
  const invNuevoF = [...invComputoF, ...invACF, ...invAntenasF, ...invImpF];
  const seriesBarras = [
    { label:'Inventario', color:'#f59e0b', data: contarPorMes(invNuevoF,           mesesGraf) },
    { label:'Bajas',      color:'#1A6B35', data: contarPorMes(registrosFiltrados,  mesesGraf) },
    { label:'Entregas',   color:'#3b82f6', data: contarPorMes(entregasFiltradas,   mesesGraf) },
  ];

  const ahora   = new Date();
  const fechaHoy = ahora.toLocaleDateString('es-MX', {
    weekday:'long', day:'numeric', month:'long', year:'numeric',
  });

  const FILTROS_RAPIDOS = [
    { tipo:'hoy',    label:'Hoy' },
    { tipo:'semana', label:'Semana' },
    { tipo:'mes',    label:'Mes' },
    { tipo:'anio',   label:'Año' },
    { tipo:'todo',   label:'Todo' },
  ];

  /* ── Render ── */
  return (
    <div className="flex h-full bg-slate-50">

      {/* ══════════════════════════════════
          CONTENIDO PRINCIPAL
      ══════════════════════════════════ */}
      <div className="flex-1 overflow-auto p-6 space-y-5 min-w-0">

        {/* 1. BANNER BIENVENIDA */}
        <div className="glass-card rounded-2xl px-6 py-4 flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-500 font-medium mb-0.5">Panel de Control</p>
            <h1 className="text-xl font-black text-slate-800">
              Bienvenido, <span className="text-[#1A6B35]">{nombreUsuario}</span>
            </h1>
          </div>
          <div className="hidden sm:flex items-center gap-2 bg-white/70 border border-white/80 rounded-xl px-3 py-2">
            <svg className="w-4 h-4 text-[#1A6B35] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5"/>
            </svg>
            <span className="capitalize text-xs font-medium text-slate-500">{fechaHoy}</span>
          </div>
        </div>

        {/* 1b. PROYECTOS ACTIVOS — visible en mobile/tablet (en xl aparece en el sidebar derecho) */}
        <div className="xl:hidden">
          <ProyectosSidebar />
        </div>

        {/* 2. FILTROS + GRAMOS AGREGADOS EN EL PERÍODO */}
        <div className="flex flex-col lg:flex-row gap-4 items-start">
        <div className="flex-1 min-w-0 w-full bg-white rounded-2xl border border-slate-200 shadow-sm px-4 py-3">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-semibold text-slate-500 shrink-0">Mostrando:</span>
            {FILTROS_RAPIDOS.map(f => (
              <button
                key={f.tipo}
                onClick={() => setFiltro({ tipo: f.tipo })}
                className={`px-4 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                  filtro.tipo === f.tipo
                    ? 'bg-[#1A6B35] text-white shadow-sm'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {f.label}
              </button>
            ))}
            <button
              onClick={() => setFiltro({ tipo: 'rango', desde: '', hasta: '' })}
              className={`px-4 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                filtro.tipo === 'rango'
                  ? 'bg-[#1A6B35] text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              Personalizado
            </button>
            <span className="ml-auto text-xs text-slate-400 font-medium">
              {etiquetaFiltro(filtro)} · {totalBajas} registro{totalBajas!==1?'s':''}
            </span>
          </div>

          {/* Solo se muestra cuando el período es "Personalizado" */}
          {filtro.tipo === 'rango' && (
            <div className="flex items-center gap-2 flex-wrap border-t border-slate-100 mt-3 pt-3">
              <div className="flex items-center gap-1.5">
                <label className="text-xs text-slate-400">Desde</label>
                <input
                  type="date"
                  value={filtro.desde || ''}
                  onChange={e => setFiltro(prev => ({ tipo: 'rango', desde: e.target.value, hasta: prev.hasta || '' }))}
                  className="text-xs border border-[#1A6B35] bg-green-50 text-[#1A6B35] font-semibold rounded-lg px-2 py-1.5 outline-none cursor-pointer"
                />
              </div>
              <span className="text-slate-300 text-sm">→</span>
              <div className="flex items-center gap-1.5">
                <label className="text-xs text-slate-400">Hasta</label>
                <input
                  type="date"
                  value={filtro.hasta || ''}
                  onChange={e => setFiltro(prev => ({ tipo: 'rango', desde: prev.desde || '', hasta: e.target.value }))}
                  className="text-xs border border-[#1A6B35] bg-green-50 text-[#1A6B35] font-semibold rounded-lg px-2 py-1.5 outline-none cursor-pointer"
                />
              </div>
            </div>
          )}
        </div>

        <div className="w-full lg:w-96 shrink-0">
          <StatCard
            onClick={() => setModalGramos(true)}
            titulo={`Gramos agregados · ${etiquetaFiltro(filtro)}`}
            valor={`${gramosAgregados.toLocaleString('es-CR')} grs`}
            sub={`En ${mantenimientosF.length} mantenimiento${mantenimientosF.length !== 1 ? 's' : ''} de Aires A/C`}
            gradient={['#0EA5E9', '#38BDF8']}
            icono={
              <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v18m0-18c-2.5 2.5-4 5-4 7.5a4 4 0 008 0c0-2.5-1.5-5-4-7.5z"/>
              </svg>
            }
          />
        </div>
        </div>

        {/* 3-4. GRÁFICAS LADO A LADO */}
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">

        {/* Gráfica de líneas — Inventario por categoría */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-800">Inventario por categoría</h3>
              <p className="text-xs text-slate-400 mt-0.5">Equipos nuevos registrados por mes · {etiquetaFiltro(filtro)}</p>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
              {seriesLineas.map(s => (
                <div key={s.label} className="flex items-center gap-1.5">
                  <span className="w-3 h-0.5 rounded-full inline-block shrink-0" style={{background:s.color}}/>
                  <span className="text-[11px] text-slate-500 font-medium whitespace-nowrap">{s.label}</span>
                </div>
              ))}
            </div>
          </div>
          <GraficaLineas series={seriesLineas} meses={mesesGraf}/>
          {/* Totales del período */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4 pt-4 border-t border-slate-100">
            <div className="bg-blue-50 rounded-xl p-3 text-center border border-blue-100">
              <p className="text-[10px] text-blue-600 font-semibold uppercase tracking-wide mb-1">Cómputo</p>
              <p className="text-2xl font-black text-blue-700">{invComputoF.length}</p>
              <p className="text-[10px] text-slate-400 mt-0.5">{etiquetaFiltro(filtro)}</p>
            </div>
            <div className="bg-cyan-50 rounded-xl p-3 text-center border border-cyan-100">
              <p className="text-[10px] text-cyan-600 font-semibold uppercase tracking-wide mb-1">Aire A/C</p>
              <p className="text-2xl font-black text-cyan-700">{invACF.length}</p>
              <p className="text-[10px] text-slate-400 mt-0.5">{etiquetaFiltro(filtro)}</p>
            </div>
            <div className="bg-amber-50 rounded-xl p-3 text-center border border-amber-100">
              <p className="text-[10px] text-amber-600 font-semibold uppercase tracking-wide mb-1">Antenas</p>
              <p className="text-2xl font-black text-amber-700">{invAntenasF.length}</p>
              <p className="text-[10px] text-slate-400 mt-0.5">{etiquetaFiltro(filtro)}</p>
            </div>
            <div className="bg-violet-50 rounded-xl p-3 text-center border border-violet-100">
              <p className="text-[10px] text-violet-600 font-semibold uppercase tracking-wide mb-1">Impresoras</p>
              <p className="text-2xl font-black text-violet-700">{invImpF.length}</p>
              <p className="text-[10px] text-slate-400 mt-0.5">{etiquetaFiltro(filtro)}</p>
            </div>
          </div>
        </div>

        {/* Gráfica de barras — Actividad mensual */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-800">Actividad mensual</h3>
              <p className="text-xs text-slate-400 mt-0.5">Inventario · Bajas · Entregas · {etiquetaFiltro(filtro)}</p>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
              {seriesBarras.map(s => (
                <div key={s.label} className="flex items-center gap-1.5">
                  <span className="w-3 h-2.5 rounded inline-block shrink-0" style={{background:s.color, opacity:0.9}}/>
                  <span className="text-[11px] text-slate-500 font-medium whitespace-nowrap">{s.label}</span>
                </div>
              ))}
            </div>
          </div>
          <GraficaBarras series={seriesBarras} meses={mesesGraf}/>
          {/* KPI chips dinámicos según filtro */}
          <div className="grid grid-cols-3 gap-3 mt-4 pt-4 border-t border-slate-100">
            <div className="bg-slate-50 rounded-xl p-3 text-center">
              <p className="text-[10px] text-slate-400 font-semibold uppercase tracking-wide mb-1">Inventario total</p>
              <p className="text-2xl font-black text-slate-800">{totalInventario}</p>
              <p className="text-[10px] text-slate-400 mt-0.5">equipos registrados</p>
            </div>
            <div className="bg-green-50 rounded-xl p-3 text-center border border-green-100">
              <p className="text-[10px] text-[#1A6B35] font-semibold uppercase tracking-wide mb-1">Bajas</p>
              <p className="text-2xl font-black text-[#1A6B35]">{totalBajas}</p>
              <p className="text-[10px] text-slate-400 mt-0.5 truncate">{etiquetaFiltro(filtro)}</p>
            </div>
            <div className="bg-blue-50 rounded-xl p-3 text-center border border-blue-100">
              <p className="text-[10px] text-blue-600 font-semibold uppercase tracking-wide mb-1">Entregas</p>
              <p className="text-2xl font-black text-blue-700">{entregasFiltradas.length}</p>
              <p className="text-[10px] text-slate-400 mt-0.5 truncate">{etiquetaFiltro(filtro)}</p>
            </div>
          </div>
        </div>

        </div>{/* fin grid graficas */}

        {/* 5+6. CORTES DE ENERGÍA + CAÍDAS DE RED — lado a lado */}
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">

          {/* ── CORTES DE ENERGÍA (izquierda) ── */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 flex flex-col">
            <div className="mb-4">
              <h3 className="text-sm font-bold text-slate-800">⚡ Cortes de Energía y Red</h3>
              <p className="text-xs text-slate-400 mt-0.5">{etiquetaFiltro(filtro)} · {incEnergF.length} registros</p>
            </div>

            {/* KPIs resumen */}
            <div className="grid grid-cols-3 gap-2 mb-4">
              <div className="bg-amber-50 rounded-xl p-3 text-center border border-amber-100">
                <p className="text-[10px] text-amber-600 font-semibold uppercase tracking-wide mb-1">Cortes</p>
                <p className="text-2xl font-black text-amber-700">{incEnergF.length}</p>
                <p className="text-[10px] text-slate-400 mt-0.5">{etiquetaFiltro(filtro)}</p>
              </div>
              <div className="bg-yellow-50 rounded-xl p-3 text-center border border-yellow-100">
                <p className="text-[10px] text-yellow-700 font-semibold uppercase tracking-wide mb-1">Sin energía</p>
                <p className="text-xl font-black text-yellow-700">
                  {(() => {
                    const t = incEnergF.reduce((s,r) => s + (r.minutos_corte_energia||0), 0);
                    return t === 0 ? '—' : t < 60 ? `${t}m` : `${Math.floor(t/60)}h${t%60?` ${t%60}m`:''}`;
                  })()}
                </p>
                <p className="text-[10px] text-slate-400 mt-0.5">acumulado</p>
              </div>
              <div className="bg-blue-50 rounded-xl p-3 text-center border border-blue-100">
                <p className="text-[10px] text-blue-600 font-semibold uppercase tracking-wide mb-1">Sin red</p>
                <p className="text-xl font-black text-blue-700">
                  {(() => {
                    const t = incEnergF.reduce((s,r) => s + (r.minutos_corte_red||0), 0);
                    return t === 0 ? '—' : t < 60 ? `${t}m` : `${Math.floor(t/60)}h${t%60?` ${t%60}m`:''}`;
                  })()}
                </p>
                <p className="text-[10px] text-slate-400 mt-0.5">acumulado</p>
              </div>
            </div>

            {/* Gráfica vertical */}
            <div className="flex-1">
              <GraficaVerticalCortes datos={incEnergF} />
            </div>
          </div>

          {/* ── CAÍDAS DE RED (derecha) ── */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 flex flex-col">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-bold text-slate-800">🌐 Caídas de Red</h3>
                <p className="text-xs text-slate-400 mt-0.5">Incidencias de conectividad · {etiquetaFiltro(filtro)}</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold bg-red-50 text-red-600 border border-red-200 rounded-full px-2 py-0.5">
                  {incRedF.filter(r => r.estado === 'abierto').length} abiertas
                </span>
                <span className="text-[10px] font-bold bg-emerald-50 text-emerald-600 border border-emerald-200 rounded-full px-2 py-0.5">
                  {incRedF.filter(r => r.estado === 'cerrado').length} cerradas
                </span>
              </div>
            </div>

            {/* Lista */}
            <div className="flex-1 space-y-2 overflow-y-auto">
              {incRedF.length === 0 ? (
                <div className="flex items-center justify-center h-24 text-slate-400 text-sm">
                  Sin caídas de red en el período
                </div>
              ) : (
                incRedF.slice(0, 10).map((ev, i) => {
                  const abierto = ev.estado === 'abierto';
                  return (
                    <div key={ev.id || i}
                      className={`rounded-xl border p-3 flex items-start gap-3 ${abierto ? 'bg-red-50 border-red-100' : 'bg-emerald-50 border-emerald-100'}`}>
                      <div className={`mt-0.5 w-2.5 h-2.5 rounded-full shrink-0 ${abierto ? 'bg-red-400' : 'bg-emerald-400'}`}/>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-bold text-slate-700">
                            {ev.numero_ticket ? `Ticket: ${ev.numero_ticket}` : 'Sin ticket'}
                          </span>
                          <span className={`text-[10px] font-semibold rounded-full px-2 py-0.5 ${
                            ev.tipo === 'starlink' ? 'bg-indigo-100 text-indigo-700' : 'bg-sky-100 text-sky-700'
                          }`}>
                            {ev.tipo === 'starlink' ? '🛰 Starlink' : '📶 Claro'}
                          </span>
                          <span className={`text-[10px] font-bold rounded-full px-2 py-0.5 ${abierto ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'}`}>
                            {abierto ? '🔴 Abierta' : '✅ Cerrada'}
                          </span>
                        </div>
                        <div className="mt-1 flex items-center gap-3 text-[10px] text-slate-500 flex-wrap">
                          <span>📅 {fmtFechaCorte(ev.fecha_inicio)}</span>
                          {ev.hora_inicio && <span>🕐 {fmt12h(ev.hora_inicio)}</span>}
                          {!abierto && ev.hora_fin && (
                            <span className="text-emerald-600 font-semibold">→ {fmt12h(ev.hora_fin)}</span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* KPI row inferior */}
            {incRedF.length > 0 && (
              <div className="grid grid-cols-3 gap-2 mt-4 pt-4 border-t border-slate-100">
                <div className="bg-blue-50 rounded-xl p-2.5 text-center border border-blue-100">
                  <p className="text-[10px] text-blue-600 font-semibold uppercase tracking-wide mb-0.5">Total</p>
                  <p className="text-xl font-black text-blue-700">{incRedF.length}</p>
                </div>
                <div className="bg-red-50 rounded-xl p-2.5 text-center border border-red-100">
                  <p className="text-[10px] text-red-600 font-semibold uppercase tracking-wide mb-0.5">Abiertas</p>
                  <p className="text-xl font-black text-red-600">{incRedF.filter(r => r.estado === 'abierto').length}</p>
                </div>
                <div className="bg-emerald-50 rounded-xl p-2.5 text-center border border-emerald-100">
                  <p className="text-[10px] text-emerald-600 font-semibold uppercase tracking-wide mb-0.5">Cerradas</p>
                  <p className="text-xl font-black text-emerald-700">{incRedF.filter(r => r.estado === 'cerrado').length}</p>
                </div>
              </div>
            )}
          </div>

        </div>{/* fin grid cortes + caídas */}

      </div>

      {/* ══════════════════════════════════
          SIDEBAR DERECHO — CALENDARIO FILTRO
      ══════════════════════════════════ */}
      <div className="w-72 shrink-0 p-4 gap-4 border-l border-slate-200 bg-white hidden xl:flex xl:flex-col h-full overflow-hidden">

        {/* Proyectos activos (no finalizados / atrasados) */}
        <ProyectosSidebar />

        {/* Requerimientos pendientes */}
        <RequerimientosSidebar />

        {/* Incidencias Aire Acondicionado */}
        <IncidenciasACSidebar />

        {/* Caídas de Red — casos abiertos */}
        <CaidasRedSidebar />

      </div>

      <ModalDetalleGramos visible={modalGramos} onClose={() => setModalGramos(false)}
        detalle={detalleGramos} total={gramosAgregados} etiqueta={etiquetaFiltro(filtro)} />
    </div>
  );
}
