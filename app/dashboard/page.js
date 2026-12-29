'use client';
import { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import { supabase } from '../../lib/supabase';
import { filtrarPorArea } from '../../lib/acceso';
import { cantidadDe, esArticulo } from '../../lib/requerimientos';
import Ico from '../components/Ico';
import { Encabezado, Estado, Metricas, Tabla } from '../components/Consola';
import { Grafica, Leyenda } from '../components/Graficas';
import { PanelFormatos, PanelPorAtender, resumirFormatos, useFormatos } from './Formatos';
import { ContenidoFila, FILA_LISTA, Panel } from './Piezas';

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
  'bg-emerald-500','bg-teal-500','bg-indigo-600',
  'bg-sky-600','bg-indigo-500','bg-indigo-500',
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
function DonutProgress({ percent, color='#1c5fb0' }) {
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
        <span className="text-[11px] text-slate-500 font-medium">procesadas</span>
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
    <span className={`inline-flex items-center text-[11px] font-semibold rounded px-2 py-0.5 border ${cls}`}>
      {estado || 'Pendiente de firmar'}
    </span>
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
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 flex flex-col gap-3 hover:shadow-[0_4px_16px_rgba(26,107,53,0.15)] hover:border-indigo-200 transition-all">
      <div className="flex items-center gap-3">
        <div className={`w-10 h-10 rounded-xl ${color} flex items-center justify-center font-bold text-white text-sm shrink-0`}>
          {iniciales(perfil.nombre)}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-bold text-slate-800 truncate">{perfil.nombre||'Usuario'}</p>
          <span className={`inline-flex items-center text-[11px] font-semibold rounded px-2 py-0.5 mt-0.5 ${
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
          <p className="text-[11px] text-slate-400 mt-0.5">Bajas</p>
        </div>
        <div className="bg-emerald-50 rounded-xl p-2.5 text-center">
          <p className="text-xl font-black text-emerald-700 leading-none">{procesadas}</p>
          <p className="text-[11px] text-slate-400 mt-0.5">Procesadas</p>
        </div>
      </div>
      {total > 0 && (
        <div>
          <div className="flex justify-between text-[11px] mb-1">
            <span className="text-slate-400">Eficiencia</span>
            <span className="text-slate-600 font-semibold">{pct}%</span>
          </div>
          <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
            <div className="h-full rounded-full bg-indigo-600" style={{ width:`${pct}%` }} />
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
          <div key={d} className="text-center text-[11px] font-bold text-slate-400 py-1">{d}</div>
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
                  ? 'bg-indigo-600 text-white shadow-sm ring-2 ring-indigo-600/30'
                  : hoyFlag
                    ? 'bg-slate-900 text-white shadow-sm'
                    : tieneReg
                      ? 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100 cursor-pointer'
                      : 'text-slate-300 cursor-default'}
              `}
            >
              {d}
              {tieneReg && !activo && !hoyFlag && (
                <span className="absolute bottom-0.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-indigo-400"/>
              )}
            </button>
          );
        })}
      </div>

      {/* Leyenda */}
      <div className="mt-3 flex items-center gap-3 text-[11px] text-slate-400">
        <span className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-indigo-400 inline-block"/>
          Con registros
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-slate-900 inline-block"/>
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
   PIEZAS DEL PANEL
───────────────────────────────────────────── */
// Orden fijo y validado para daltonismo; cada serie conserva su color con cualquier filtro
const SERIE = { azul: '#2a78d6', naranja: '#eb6834', verde: '#1baf7a', amarillo: '#eda100', violeta: '#6a4ce2' };

function duracion(t) {
  return t === 0 ? '—' : t < 60 ? `${t}m` : `${Math.floor(t / 60)}h${t % 60 ? ` ${t % 60}m` : ''}`;
}

/* Lista de la columna derecha. cuentas: [{ n, texto, tono }] */
function ListaPendientes({ titulo, cuentas, cargando, vacio, children }) {
  return (
    <section className="flex-1 min-h-0 bg-white border border-slate-200 xl:border-0 xl:border-b rounded-2xl xl:rounded-none flex flex-col overflow-hidden">
      <div className="flex items-center justify-between gap-2 px-3 h-9 shrink-0 bg-slate-50 border-b border-slate-200">
        <h3 className="text-xs font-semibold text-slate-900">{titulo}</h3>
        <span className="flex gap-3 text-xs">
          {cuentas.map(c => <Estado key={c.texto} tono={c.tono} texto={`${c.n} ${c.texto}`} />)}
        </span>
      </div>
      <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
        {cargando ? <p className="px-3 py-3 text-xs text-slate-500">Cargando...</p> : children?.length ? children : <p className="px-3 py-3 text-xs text-slate-500">{vacio}</p>}
      </div>
    </section>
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
                  <span className="text-[11px] font-semibold bg-blue-100 text-blue-700 rounded px-2 py-0.5 shrink-0">Serv.</span>
                )}
              </div>
              <div className="flex flex-col items-end shrink-0 ml-2 gap-0.5">
                <span className="text-[11px] text-slate-500 font-medium">{fmtFechaCorte(ev.fecha)}</span>
                {ev.inicio_corte && ev.fin_corte && (
                  <span className="text-[11px] text-amber-600 font-semibold">
                    {fmt12h(ev.inicio_corte)} → {fmt12h(ev.fin_corte)}
                  </span>
                )}
              </div>
            </div>
            {/* Barra energía */}
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[11px] text-amber-600 font-semibold w-14 shrink-0 text-right"><Ico e="⚡" /> {fmtMin(ev.minutos_corte_energia)}</span>
              <div className="flex-1 h-4 bg-amber-50 rounded-full overflow-hidden border border-amber-100">
                <div className="h-full rounded-full bg-amber-400 transition-all duration-700"
                  style={{ width: `${pctEnerg}%` }} />
              </div>
            </div>
            {/* Barra red */}
            {ev.servidores_apagados && (
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-blue-600 font-semibold w-14 shrink-0 text-right"><Ico e="🌐" /> {fmtMin(ev.minutos_corte_red)}</span>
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
  if (!eventos.length) return <p className="py-8 text-center text-xs text-slate-500">Sin cortes en el período</p>;
  return (
    <Grafica tipo="columnas" formato={v => (v ? duracion(v) : '0m')} descripcion="Minutos sin energía y sin red en los últimos cortes"
      grupos={eventos.map((e, i) => ({
        key: e.id || i, label: (e.localidad || '?').slice(0, 8), titulo: `${e.localidad || 'Sin localidad'}, ${fmtFechaCorte(e.fecha)}`,
      }))}
      series={[
        { label: 'Energía', color: SERIE.naranja, data: eventos.map(e => e.minutos_corte_energia || 0) },
        { label: 'Red',     color: SERIE.azul,    data: eventos.map(e => (e.servidores_apagados ? e.minutos_corte_red || 0 : 0)) },
      ]} />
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
      <div className="flex-1 bg-slate-950/50" />
      <div className="w-full max-w-80 bg-white h-full shadow-2xl flex flex-col overflow-hidden" onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className="p-4 flex items-center justify-between shrink-0" style={{ background: abierto ? '#1E40AF' : '#166534' }}>
          <div>
            <p className="text-white font-black text-sm">Caída de Red</p>
            <p className="text-blue-200 text-[11px] mt-0.5">
              {caso.tipo === 'starlink' ? 'Starlink' : 'Claro'} · {abierto ? 'Abierta' : 'Cerrada'}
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
              <div className="flex gap-2"><span className="text-[11px] font-bold text-slate-400 w-20 shrink-0">Ticket</span>
                <span className="text-xs font-semibold text-slate-700">{caso.numero_ticket}</span></div>
            )}
            <div className="flex gap-2"><span className="text-[11px] font-bold text-slate-400 w-20 shrink-0">Inicio</span>
              <span className="text-xs font-semibold text-slate-700">{caso.fecha_inicio}</span></div>
            {caso.hora_inicio && (
              <div className="flex gap-2"><span className="text-[11px] font-bold text-slate-400 w-20 shrink-0">Hora</span>
                <span className="text-xs font-semibold text-slate-700">{caso.hora_inicio}</span></div>
            )}
          </div>

          {/* Avances */}
          <div>
            <p className="text-[11px] font-bold text-slate-400 mb-2">Avances</p>
            {comentarios.length === 0
              ? <p className="text-xs text-slate-400 italic text-center py-6 bg-slate-50 rounded-xl border border-slate-200">Sin avances registrados</p>
              : <div className="space-y-2">
                  {comentarios.map((c, i) => (
                    <div key={c.id || i} className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                      <p className="text-xs text-slate-700 leading-relaxed">{c.comentario}</p>
                      <p className="text-[11px] text-slate-400 mt-1.5 text-right">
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
                className="w-full border border-slate-300 rounded-xl px-3 py-1.5 text-sm bg-white focus:border-blue-400 focus:outline-none resize-none"/>
              <button onClick={agregar} disabled={guardando || !nuevo.trim()}
                className="w-full py-2.5 rounded-xl text-sm font-bold text-white disabled:opacity-40 transition-colors"
                style={{ backgroundColor: '#1c5fb0' }}>
                {guardando ? 'Guardando...' : 'Agregar avance'}
              </button>
              <button onClick={cerrar} disabled={cerrando}
                className="w-full py-2.5 rounded-xl text-sm font-bold text-white disabled:opacity-40 transition-colors bg-indigo-600 hover:bg-indigo-700">
                {cerrando ? 'Cerrando...' : 'Cerrar caída de red'}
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
      categoria:          i.categoria,
      cantidad:           cantidadDe(i),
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

  const inputCls = 'w-full border border-slate-300 rounded-xl px-3 py-2 text-sm bg-white focus:border-indigo-400 focus:outline-none';

  return (
    <div className="fixed inset-0 z-50 flex" onClick={onClose}>
      <div className="flex-1 bg-slate-950/50" />
      <div className="w-full max-w-96 bg-white h-full shadow-2xl flex flex-col overflow-hidden" onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className="p-4 flex items-start justify-between shrink-0" style={{ background: '#14181d' }}>
          <div className="flex-1 min-w-0 pr-2">
            <p className="text-white font-black text-sm">Requerimiento pendiente</p>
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
            <div className="px-4 py-3" style={{ background: '#14181d' }}>
              <p className="text-white font-black text-sm">Completar requerimiento</p>
              <p className="text-emerald-200 text-[11px] mt-0.5">{items.every(esArticulo) ? 'Ingresa el número de requerimiento' : 'Ingresa los códigos de activo y el número de requerimiento'}</p>
            </div>
            <div className="p-4 space-y-4 bg-white">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Número de requerimiento <span className="text-slate-400 font-normal">(opcional)</span>
                </label>
                <input className={inputCls} value={numReq}
                  onChange={e => setNumReq(e.target.value.toUpperCase())}
                  placeholder="Ej: REQ-2026-0042" />
              </div>
              {itemsActivos.map((item, idx) => (
                <div key={idx} className="space-y-2 pt-2 border-t border-slate-100">
                  <p className="text-[11px] font-bold text-slate-500">
                    Artículo {idx + 1}: {item.tipo}{esArticulo(item) && ` × ${item.cantidad}`}
                  </p>
                  {item.nombre_responsable && (
                    <p className="text-xs text-slate-500">
                      <Ico e="👤" /> {item.nombre_responsable}
                      {item.unidad_negocio && ` · ${item.unidad_negocio}`}
                    </p>
                  )}
                  {!esArticulo(item) && (<>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Código activo principal <span className="text-slate-400 font-normal">(opcional)</span>
                    </label>
                    <input className={inputCls} value={item.principal}
                      onChange={e => setItemField(idx, 'principal', e.target.value.toUpperCase())}
                      placeholder="Ej: 00123" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Código activo secundario <span className="text-slate-400 font-normal">(opcional)</span>
                    </label>
                    <input className={inputCls} value={item.secundario}
                      onChange={e => setItemField(idx, 'secundario', e.target.value.toUpperCase())}
                      placeholder="Ej: 00456" />
                  </div>
                  </>)}
                </div>
              ))}
              {error && <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-xl px-3 py-2">{error}</p>}
              <button onClick={guardar} disabled={guardando}
                className="w-full py-3 rounded-xl text-sm font-bold text-white disabled:opacity-40 transition-colors"
                style={{ background: '#1c5fb0' }}>
                {guardando ? 'Guardando...' : 'Marcar como completado'}
              </button>
            </div>
          </div>

          {/* Datos generales */}
          {(req.nombre_autoriza || req.numero_requerimiento) && (
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-1.5">
              <FilaD label="Autoriza" valor={req.nombre_autoriza} />
              <FilaD label="N.º req." valor={req.numero_requerimiento} />
            </div>
          )}

          {/* Artículos */}
          <p className="text-[11px] font-bold text-slate-400">Artículos ({items.length})</p>
          {items.map((item, idx) => (
            <div key={idx} className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
              <div className="flex items-center gap-3 px-3 py-2.5 border-b border-slate-100" style={{ background: '#F5F6F8' }}>
                <span className="w-6 h-6 rounded-full flex items-center justify-center text-white text-[11px] font-black shrink-0"
                  style={{ background: '#14181d' }}>{idx + 1}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-black text-slate-800 truncate">{item.tipo || item.nombre || '—'}</p>
                  {item.codigo_articulo && (
                    <p className="text-[11px] font-bold mt-0.5" style={{ color: '#B45309' }}>#{item.codigo_articulo}</p>
                  )}
                </div>
              </div>
              <div className="px-3 py-2.5 space-y-1.5">
                {esArticulo(item) ? <FilaD label="Cantidad" valor={cantidadDe(item)} /> : item.nombre_responsable
                  ? <FilaD label="Responsable" valor={item.nombre_responsable} />
                  : <p className="text-[11px] text-slate-400 italic">Sin responsable</p>}
                {item.codigo_responsable && <FilaD label="Código"  valor={item.codigo_responsable} />}
                {item.unidad_negocio    && <FilaD label="Unidad"   valor={item.unidad_negocio} />}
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
    <ListaPendientes titulo="Proyectos" cargando={cargando} vacio="Sin proyectos activos"
      cuentas={[...(atrasadosCount > 0 ? [{ n: atrasadosCount, texto: 'atrasados', tono: 'mal' }] : []), { n: proyectos.length, texto: 'activos', tono: 'info' }]}>
      {ordenados.map(p => (
        <Link key={p.id} href="/dashboard/proyectos" className={FILA_LISTA}>
          <ContenidoFila titulo={p.nombre} dato={`${p.porcentaje_avance ?? 0}%`}
            detalle={[p.area, p.estado, p.fecha_fin && `Fin ${p.fecha_fin}`].filter(Boolean).join(' · ')}
            aviso={proyectoAtrasado(p) && 'Atrasado'} />
        </Link>
      ))}
    </ListaPendientes>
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
      <ListaPendientes titulo="Requerimientos" cargando={cargando} vacio="Sin requerimientos pendientes"
        cuentas={[{ n: pendientes.length, texto: 'pendientes', tono: 'aviso' }]}>
        {pendientes.map(r => {
          const its = r.items?.length ? r.items : (r.tipo ? [{ tipo: r.tipo }] : []);
          const responsables = [...new Set(its.map(i => i.nombre_responsable).filter(Boolean))];
          return (
            <button key={r.id} onClick={() => setSeleccionado(r)} className={FILA_LISTA}>
              <ContenidoFila dato={r.fecha}
                titulo={its.slice(0, 2).map(i => (i.tipo || '—') + (esArticulo(i) ? ` × ${cantidadDe(i)}` : '')).join(', ') + (its.length > 2 ? ` y ${its.length - 2} más` : '')}
                detalle={[`${its.length} artículo${its.length !== 1 ? 's' : ''}`, ...responsables].join(' · ')} />
            </button>
          );
        })}
      </ListaPendientes>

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
      <ListaPendientes titulo="Caídas de red" cargando={cargando} vacio="Sin caídas activas"
        cuentas={[{ n: abiertos.length, texto: 'abiertas', tono: 'mal' }, { n: cerrados.length, texto: 'cerradas', tono: 'ok' }]}>
        {abiertos.map(c => (
          <button key={c.id} onClick={() => setCasoSeleccion(c)} className={FILA_LISTA}>
            <ContenidoFila titulo={c.numero_ticket ? `Ticket ${c.numero_ticket}` : 'Sin ticket'} dato={c.fecha_inicio}
              detalle={[c.tipo === 'starlink' ? 'Starlink' : 'Claro', c.hora_inicio].filter(Boolean).join(' · ')} />
          </button>
        ))}
      </ListaPendientes>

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
      <div className="flex-1 bg-slate-950/50" />
      <div className="w-full max-w-80 bg-white h-full shadow-2xl flex flex-col overflow-hidden" onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className="p-4 flex items-center justify-between shrink-0" style={{ background: abierto ? '#0891B2' : '#166534' }}>
          <div>
            <p className="text-white font-black text-sm">Aire Acondicionado</p>
            <p className="text-indigo-100 text-[11px] mt-0.5">
              {abierto ? 'Abierta' : 'Cerrada'}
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
                <span className="text-[11px] font-bold text-slate-400 w-20 shrink-0">Ticket</span>
                <span className="text-xs font-semibold text-slate-700">{caso.numero_ticket}</span>
              </div>
            )}
            <div className="flex gap-2">
              <span className="text-[11px] font-bold text-slate-400 w-20 shrink-0">Activo</span>
              <span className="text-xs font-semibold text-slate-700">{caso.codigo_activo || '—'}</span>
            </div>
            <div className="flex gap-2">
              <span className="text-[11px] font-bold text-slate-400 w-20 shrink-0">Fecha</span>
              <span className="text-xs font-semibold text-slate-700">{caso.fecha}</span>
            </div>
            {caso.ubicacion && (
              <div className="flex gap-2">
                <span className="text-[11px] font-bold text-slate-400 w-20 shrink-0">Ubicación</span>
                <span className="text-xs font-semibold text-slate-700">{caso.ubicacion}</span>
              </div>
            )}
            {caso.area && (
              <div className="flex gap-2">
                <span className="text-[11px] font-bold text-slate-400 w-20 shrink-0">Área</span>
                <span className="text-xs font-semibold text-slate-700">{caso.area}</span>
              </div>
            )}
            {caso.capacidad && (
              <div className="flex gap-2">
                <span className="text-[11px] font-bold text-slate-400 w-20 shrink-0">Capacidad</span>
                <span className="text-xs font-semibold text-slate-700">{caso.capacidad} BTU</span>
              </div>
            )}
            {caso.comentarios && (
              <div className="flex gap-2">
                <span className="text-[11px] font-bold text-slate-400 w-20 shrink-0">Detalle</span>
                <span className="text-xs font-semibold text-slate-700 flex-1">{caso.comentarios}</span>
              </div>
            )}
          </div>

          {/* Avances */}
          <div>
            <p className="text-[11px] font-bold text-slate-400 mb-2">Avances</p>
            {comentarios.length === 0
              ? <p className="text-xs text-slate-400 italic text-center py-6 bg-slate-50 rounded-xl border border-slate-200">Sin avances registrados</p>
              : <div className="space-y-2">
                  {comentarios.map((c, i) => (
                    <div key={c.id || i} className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                      <p className="text-xs text-slate-700 leading-relaxed">{c.comentario}</p>
                      <p className="text-[11px] text-slate-400 mt-1.5 text-right">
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
                className="w-full border border-slate-300 rounded-xl px-3 py-1.5 text-sm bg-white focus:border-indigo-400 focus:outline-none resize-none"/>
              <button onClick={agregar} disabled={guardando || !nuevo.trim()}
                className="w-full py-2.5 rounded-xl text-sm font-bold text-white disabled:opacity-40 transition-colors"
                style={{ backgroundColor: '#1c5fb0' }}>
                {guardando ? 'Guardando...' : 'Agregar avance'}
              </button>
              <button onClick={cerrar} disabled={cerrando}
                className="w-full py-2.5 rounded-xl text-sm font-bold text-white disabled:opacity-40 transition-colors bg-indigo-600 hover:bg-indigo-700">
                {cerrando ? 'Cerrando...' : 'Cerrar incidencia A/C'}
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
      <ListaPendientes titulo="Incidencias A/C" cargando={cargando} vacio="Sin incidencias activas"
        cuentas={[{ n: abiertos.length, texto: 'abiertas', tono: 'mal' }, { n: cerrados.length, texto: 'cerradas', tono: 'ok' }]}>
        {abiertos.map(c => (
          <button key={c.id} onClick={() => setCasoSeleccion(c)} className={FILA_LISTA}>
            <ContenidoFila titulo={`Activo ${c.codigo_activo || '—'}`} dato={c.fecha}
              detalle={[c.ubicacion, c.area, c.numero_ticket && `Ticket ${c.numero_ticket}`].filter(Boolean).join(' · ')} />
          </button>
        ))}
      </ListaPendientes>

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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl max-h-[80vh] flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 shrink-0">
          <div>
            <h3 className="text-sm font-bold text-slate-800">Gramos de refrigerante agregados</h3>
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
              <div key={m.id} className="flex items-center justify-between gap-3 border border-indigo-100 bg-indigo-50/60 rounded-xl px-3 py-2.5">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-800 truncate"><Ico e="❄" /> {m.equipo || 'Equipo sin código'}</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {fmtFechaCorte(m.fecha)}{m.finca ? ` · ${m.finca}` : ''}
                  </p>
                </div>
                <span className="text-sm font-black text-indigo-700 shrink-0">{m.gramos_refrigerante} grs</span>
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
const COLS_CAIDAS = [
  { t: 'Ticket',    v: r => r.numero_ticket, c: r => r.numero_ticket || 'Sin ticket', cls: 'font-mono whitespace-nowrap' },
  { t: 'Proveedor', v: r => (r.tipo === 'starlink' ? 'Starlink' : 'Claro') },
  { t: 'Inicio',    v: r => `${r.fecha_inicio || ''} ${r.hora_inicio || ''}`,
    c: r => [r.fecha_inicio, r.hora_inicio && fmt12h(r.hora_inicio)].filter(Boolean).join(' ') },
  { t: 'Estado',    v: r => r.estado, c: r => <Estado tono={r.estado === 'abierto' ? 'mal' : 'ok'} texto={r.estado === 'abierto' ? 'Abierta' : ['Cerrada', r.hora_fin && fmt12h(r.hora_fin)].filter(Boolean).join(' ')} /> },
];

export default function DashboardPage() {
  const [registros,         setRegistros]         = useState([]);
  const [entregas,          setEntregas]          = useState([]);
  const [invComputo,        setInvComputo]        = useState([]);
  const [invAC,             setInvAC]             = useState([]);
  const [invAntenas,        setInvAntenas]        = useState([]);
  const [invImpresoras,     setInvImpresoras]     = useState([]);
  const [invUps,            setInvUps]            = useState([]);
  const [perfiles,          setPerfiles]          = useState([]);
  const [incidenciasEnerg,  setIncidenciasEnerg]  = useState([]);
  const [incidenciasRed,    setIncidenciasRed]    = useState([]);
  const [mantenimientos,    setMantenimientos]    = useState([]);
  const [nombreUsuario,     setNombreUsuario]     = useState('');
  const [miPerfil,          setMiPerfil]          = useState(null);
  const formatos = useFormatos();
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
        { data: upsData },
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
        supabase.from('ups').select('id, created_at'),
        supabase.from('profiles').select('id, nombre, rol, modulos_permitidos, areas_permitidas'),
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
      setInvUps(upsData         || []);
      setPerfiles(profs         || []);
      setIncidenciasEnerg(incEnerg || []);
      setIncidenciasRed(incRed  || []);
      setMantenimientos(mants   || []);
      if (session) {
        const userId = session.user.id;
        const perfil = (profs||[]).find(p=>p.id===userId);
        setMiPerfil(perfil || null);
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
  const invUpsF             = useMemo(() => filtrarItems(invUps,            filtro),                   [invUps,            filtro]);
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
          <svg className="w-8 h-8 animate-spin text-indigo-600" viewBox="0 0 24 24" fill="none">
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
  const totalInventario = invComputoF.length + invACF.length + invAntenasF.length + invImpF.length + invUpsF.length;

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
    { label:'Cómputo',    color: SERIE.azul,    total: invComputoF.length, data: contarPorMes(invComputoF, mesesGraf) },
    { label:'Aire A/C',   color: SERIE.naranja, total: invACF.length, data: contarPorMes(invACF,      mesesGraf) },
    { label:'Antenas',    color: SERIE.verde,   total: invAntenasF.length, data: contarPorMes(invAntenasF, mesesGraf) },
    { label:'Impresoras', color: SERIE.amarillo, total: invImpF.length, data: contarPorMes(invImpF,     mesesGraf) },
    { label:'UPS',        color: SERIE.violeta, total: invUpsF.length, data: contarPorMes(invUpsF,     mesesGraf) },
  ];

  // Todos los formatos: registrados en el período y pendientes de cualquier fecha
  const resumen    = resumirFormatos({ ...formatos, registros, entregas }, miPerfil);
  const porAtender = resumen.reduce((s, f) => s + f.pendientes.length, 0);
  const urgentes   = resumen.some(f => f.pendientes.some(p => p.tono === 'mal'));
  const otrosF     = filtrarItems(resumen.filter(f => f.otro).flatMap(f => f.filas || []), filtro);

  // Barras: inventario total, bajas, entregas y otros formatos por mes (datos filtrados)
  const invNuevoF = [...invComputoF, ...invACF, ...invAntenasF, ...invImpF, ...invUpsF];
  const seriesBarras = [
    { label:'Inventario', color: SERIE.azul,    total: totalInventario, data: contarPorMes(invNuevoF,           mesesGraf) },
    { label:'Bajas',      color: SERIE.naranja, total: totalBajas, data: contarPorMes(registrosFiltrados,  mesesGraf) },
    { label:'Entregas',   color: SERIE.verde,   total: entregasFiltradas.length, data: contarPorMes(entregasFiltradas,   mesesGraf) },
    { label:'Otros formatos', color: SERIE.amarillo, total: otrosF.length, data: contarPorMes(otrosF, mesesGraf) },
  ];

  const periodo = etiquetaFiltro(filtro);
  const suma    = campo => incEnergF.reduce((s, r) => s + (r[campo] || 0), 0);
  const redAbiertas = incRedF.filter(r => r.estado === 'abierto').length;
  const redCerradas = incRedF.filter(r => r.estado === 'cerrado').length;

  const FILTROS_RAPIDOS = [
    { tipo:'hoy',    label:'Hoy' },
    { tipo:'semana', label:'Semana' },
    { tipo:'mes',    label:'Mes' },
    { tipo:'anio',   label:'Año' },
    { tipo:'todo',   label:'Todo' },
  ];

  const claseFiltro = activo => `px-2.5 h-7 text-xs border-r border-slate-300 last:border-r-0 whitespace-nowrap ${
    activo ? 'bg-indigo-600 text-white' : 'bg-white text-slate-700 hover:bg-slate-100'}`;
  const claseFecha = 'text-xs border border-slate-300 bg-white text-slate-700 rounded px-2 h-7';

  /* ── Render ── */
  return (
    <div className="flex bg-slate-50">

      {/* ══════════════════════════════════
          CONTENIDO PRINCIPAL
      ══════════════════════════════════ */}
      <div className="flex-1 min-w-0 p-4 sm:p-5 space-y-3">

        {/* 1. ENCABEZADO + PERÍODO */}
        <Encabezado titulo="Panel de control" detalle={`Bienvenido, ${nombreUsuario}. Período: ${periodo}`}>
          {/* Solo se muestra cuando el período es "Personalizado" */}
          {filtro.tipo === 'rango' && (
            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <label className="flex items-center gap-1.5">Desde
                <input type="date" value={filtro.desde || ''} className={claseFecha}
                  onChange={e => setFiltro(prev => ({ tipo: 'rango', desde: e.target.value, hasta: prev.hasta || '' }))} />
              </label>
              <label className="flex items-center gap-1.5">Hasta
                <input type="date" value={filtro.hasta || ''} className={claseFecha}
                  onChange={e => setFiltro(prev => ({ tipo: 'rango', desde: prev.desde || '', hasta: e.target.value }))} />
              </label>
            </div>
          )}
          <div role="group" aria-label="Período" className="flex border border-slate-300 rounded overflow-hidden">
            {FILTROS_RAPIDOS.map(f => (
              <button key={f.tipo} onClick={() => setFiltro({ tipo: f.tipo })} aria-pressed={filtro.tipo === f.tipo}
                className={claseFiltro(filtro.tipo === f.tipo)}>
                {f.label}
              </button>
            ))}
            <button onClick={() => setFiltro({ tipo: 'rango', desde: '', hasta: '' })} aria-pressed={filtro.tipo === 'rango'}
              className={claseFiltro(filtro.tipo === 'rango')}>
              Personalizado
            </button>
          </div>
        </Encabezado>

        {/* 2. MÉTRICAS DEL PERÍODO */}
        <Metricas items={[
          { l: 'Inventario',      v: totalInventario,          nota: 'equipos' },
          { l: 'Bajas',           v: totalBajas,               nota: 'registros' },
          { l: 'Entregas',        v: entregasFiltradas.length, nota: 'equipos' },
          { l: 'Otros',           v: otrosF.length,            nota: 'formatos' },
          { l: 'Por atender',     v: porAtender, nota: 'en total', tono: urgentes ? 'mal' : porAtender ? 'aviso' : 'ok' },
          { l: 'Cortes',          v: incEnergF.length,         nota: 'de energía' },
          { l: 'Sin energía',     v: duracion(suma('minutos_corte_energia')), nota: 'acumulado' },
          { l: 'Sin red',         v: duracion(suma('minutos_corte_red')),     nota: 'acumulado' },
          { l: 'Caídas red',      v: redAbiertas, nota: 'abiertas', tono: redAbiertas ? 'mal' : 'ok' },
          { l: 'Gramos A/C', v: gramosAgregados.toLocaleString('es-CR'), onClick: () => setModalGramos(true),
            nota: `${mantenimientosF.length} servicio${mantenimientosF.length !== 1 ? 's' : ''}` },
        ]} />

        {/* 2b. PROYECTOS ACTIVOS — visible en mobile/tablet (en xl aparece en el sidebar derecho) */}
        <div className="xl:hidden">
          <ProyectosSidebar />
        </div>

        {/* 2c. FORMATOS Y PENDIENTES */}
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] gap-3 items-start">
          <PanelFormatos resumen={resumen} enPeriodo={filas => filtrarItems(filas, filtro)} periodo={periodo} />
          <PanelPorAtender resumen={resumen} />
        </div>

        {/* 3-4. GRÁFICAS LADO A LADO */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          <Panel titulo="Inventario por categoría" detalle={`Equipos nuevos por mes, ${periodo}`} derecha={<Leyenda items={seriesLineas} />}>
            <Grafica tipo="lineas" series={seriesLineas} grupos={mesesGraf} descripcion="Equipos nuevos por mes y categoría" />
          </Panel>
          <Panel titulo="Actividad mensual" detalle={`Registros por mes, ${periodo}`} derecha={<Leyenda items={seriesBarras} />}>
            <Grafica tipo="columnas" series={seriesBarras} grupos={mesesGraf} descripcion="Inventario, bajas, entregas y otros formatos por mes" />
          </Panel>
        </div>

        {/* 5+6. CORTES DE ENERGÍA + CAÍDAS DE RED — lado a lado */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 items-start">
          <Panel titulo="Cortes de energía y red" detalle={`Últimos 10 cortes en minutos, ${periodo}`}
            derecha={<Leyenda items={[
              { label: 'Energía', color: SERIE.naranja, total: duracion(suma('minutos_corte_energia')) },
              { label: 'Red',     color: SERIE.azul,    total: duracion(suma('minutos_corte_red')) },
            ]} />}>
            <GraficaVerticalCortes datos={incEnergF} />
          </Panel>

          <div className="space-y-2 min-w-0">
            <div className="flex items-baseline justify-between gap-3 pt-1">
              <h2 className="text-sm font-semibold text-slate-900">Caídas de red</h2>
              <p className="text-xs text-slate-500">{incRedF.length} en total, {redAbiertas} abiertas, {redCerradas} cerradas</p>
            </div>
            {incRedF.length === 0
              ? <p className="bg-white border border-slate-200 rounded-2xl py-8 text-center text-xs text-slate-500">Sin caídas de red en el período</p>
              : <Tabla cols={COLS_CAIDAS} filas={incRedF.slice(0, 10)} />}
          </div>
        </div>

      </div>

      {/* ══════════════════════════════════
          COLUMNA DERECHA — PENDIENTES
      ══════════════════════════════════ */}
      <div className="w-72 shrink-0 border-l border-slate-200 bg-white hidden xl:flex xl:flex-col sticky top-12 h-[calc(100vh-3rem)]">
        <ProyectosSidebar />
        <RequerimientosSidebar />
        <IncidenciasACSidebar />
        <CaidasRedSidebar />
      </div>

      <ModalDetalleGramos visible={modalGramos} onClose={() => setModalGramos(false)}
        detalle={detalleGramos} total={gramosAgregados} etiqueta={etiquetaFiltro(filtro)} />
    </div>
  );
}
