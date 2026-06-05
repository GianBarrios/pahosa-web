'use client';
import { useEffect, useState } from 'react';
import {
  PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer,
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
  LineChart, Line,
} from 'recharts';
import { supabase } from '../../lib/supabase';

const MESES = ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'];

const ESTADO_CFG = {
  'Pendiente de firmar': { color: '#d97706', bg: 'bg-amber-100',   text: 'text-amber-900',   dot: 'bg-amber-500',   border: 'border-amber-300'   },
  'Firmado':             { color: '#2563eb', bg: 'bg-blue-100',    text: 'text-blue-900',    dot: 'bg-blue-500',    border: 'border-blue-300'    },
  'Procesado':           { color: '#16a34a', bg: 'bg-emerald-100', text: 'text-emerald-900', dot: 'bg-emerald-500', border: 'border-emerald-300' },
  'Rechazado':           { color: '#dc2626', bg: 'bg-red-100',     text: 'text-red-900',     dot: 'bg-red-500',     border: 'border-red-300'     },
};

function BadgeEstado({ estado }) {
  const cfg = ESTADO_CFG[estado] || { bg:'bg-slate-100', text:'text-slate-800', dot:'bg-slate-500', border:'border-slate-300' };
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs rounded-full px-2.5 py-1 font-semibold border ${cfg.bg} ${cfg.text} ${cfg.border}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
      {estado || 'Pendiente de firmar'}
    </span>
  );
}

function KpiCard({ icono, titulo, valor, sub, color, bgIcon }) {
  return (
    <div className="bg-white rounded-2xl border border-slate-300 shadow p-5 overflow-hidden relative card-hover">
      <div className={`absolute inset-x-0 top-0 h-1.5 ${color}`} />
      <div className="flex items-start justify-between pt-1">
        <div className="flex-1">
          <p className="text-slate-500 text-xs font-semibold uppercase tracking-wide">{titulo}</p>
          <p className="text-3xl font-bold text-slate-900 mt-2 mb-1">{valor}</p>
          {sub && <p className="text-slate-500 text-xs font-medium">{sub}</p>}
        </div>
        <div className={`w-12 h-12 rounded-2xl ${bgIcon} flex items-center justify-center text-2xl shadow-sm`}>
          {icono}
        </div>
      </div>
    </div>
  );
}

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-slate-900 border border-slate-700 rounded-xl shadow-xl px-3 py-2 text-sm">
      <p className="font-semibold text-white text-xs">{label}</p>
      {payload.map((p, i) => (
        <p key={i} style={{ color: p.color }} className="text-xs mt-0.5">
          {p.name}: <strong>{p.value}</strong>
        </p>
      ))}
    </div>
  );
};

export default function DashboardPage() {
  const [registros,    setRegistros]    = useState([]);
  const [invComputo,   setInvComputo]   = useState([]);
  const [invAC,        setInvAC]        = useState([]);
  const [invAntenas,   setInvAntenas]   = useState([]);
  const [cargando,     setCargando]     = useState(true);

  useEffect(() => {
    async function cargar() {
      const [{ data: regs }, { data: comp }, { data: ac }, { data: ant }] = await Promise.all([
        supabase.from('registros').select('*').order('created_at', { ascending: false }),
        supabase.from('inventario').select('id, created_at'),
        supabase.from('inventario_ac').select('id, created_at'),
        supabase.from('inventario_antenas').select('id, created_at'),
      ]);
      setRegistros(regs  || []);
      setInvComputo(comp || []);
      setInvAC(ac        || []);
      setInvAntenas(ant  || []);
      setCargando(false);
    }
    cargar();
  }, []);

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

  const totalBajas      = registros.length;
  const procesadas      = registros.filter(r => r.estado === 'Procesado').length;
  const totalInventario = invComputo.length + invAC.length + invAntenas.length;

  const estadoCounts = registros.reduce((acc, r) => {
    const e = r.estado || 'Pendiente de firmar';
    acc[e] = (acc[e] || 0) + 1;
    return acc;
  }, {});
  const pieData = Object.entries(estadoCounts).map(([name, value]) => ({ name, value }));

  const añoActual = new Date().getFullYear();
  const bajasPorMes = Array.from({ length: 12 }, (_, i) => ({
    mes: MESES[i],
    Bajas: registros.filter(r => {
      const d = new Date(r.created_at);
      return d.getFullYear() === añoActual && d.getMonth() === i;
    }).length,
  }));

  const todoInventario = [...invComputo, ...invAC, ...invAntenas];
  const invPorMes = Array.from({ length: 12 }, (_, i) => ({
    mes: MESES[i],
    Equipos: todoInventario.filter(e => {
      const d = new Date(e.created_at);
      return d.getFullYear() === añoActual && d.getMonth() <= i;
    }).length,
  }));

  const ultimas = registros.slice(0, 10);

  return (
    <div className="space-y-0">
      {/* ── Banner de página ── */}
      <div className="bg-gradient-to-r from-slate-800 to-slate-700 px-6 py-5">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-white">Dashboard</h1>
            <p className="text-slate-300 text-sm mt-0.5">Resumen general de activos y bajas — {añoActual}</p>
          </div>
          <div className="hidden sm:flex items-center gap-2 bg-white/10 backdrop-blur border border-white/20 rounded-xl px-3 py-2 text-sm text-slate-200">
            <svg className="w-4 h-4 text-slate-300" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5" />
            </svg>
            {new Date().toLocaleDateString('es-MX', { weekday:'long', day:'numeric', month:'long' })}
          </div>
        </div>
      </div>

      <div className="p-6 space-y-6 max-w-7xl mx-auto">
        {/* KPI Bajas */}
        <div>
          <p className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-3">📋 Formatos — Bajas</p>
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
            <KpiCard icono="📋" titulo="Total Bajas" valor={totalBajas}
              sub={`${procesadas} procesadas`}
              color="bg-gradient-to-r from-emerald-500 to-green-600"
              bgIcon="bg-emerald-100" />
            <KpiCard icono="📦" titulo="Total Inventario" valor={totalInventario}
              sub="Todos los equipos"
              color="bg-gradient-to-r from-violet-500 to-purple-600"
              bgIcon="bg-violet-100" />
          </div>
        </div>

        {/* KPI Inventario */}
        <div>
          <p className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-3">📦 Inventario por tipo</p>
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
            <KpiCard icono="💻" titulo="Cómputo"
              valor={invComputo.length}
              sub="Equipos de cómputo"
              color="bg-gradient-to-r from-blue-500 to-blue-600"
              bgIcon="bg-blue-100" />
            <KpiCard icono="❄️" titulo="Aire Acondicionado"
              valor={invAC.length}
              sub="Equipos de A/C"
              color="bg-gradient-to-r from-cyan-500 to-sky-600"
              bgIcon="bg-cyan-100" />
            <KpiCard icono="📡" titulo="Antenas"
              valor={invAntenas.length}
              sub="Antenas registradas"
              color="bg-gradient-to-r from-orange-500 to-amber-600"
              bgIcon="bg-orange-100" />
          </div>
        </div>

        {/* Gráficas */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Pie */}
          <div className="bg-white rounded-2xl border border-slate-300 shadow p-5">
            <div className="mb-4 pb-3 border-b border-slate-100">
              <h2 className="font-bold text-slate-800 text-sm">Distribución por estado</h2>
              <p className="text-slate-500 text-xs mt-0.5">Bajas clasificadas por su estado actual</p>
            </div>
            {pieData.length === 0 ? (
              <div className="flex items-center justify-center h-52 text-slate-400 text-sm">Sin datos disponibles</div>
            ) : (
              <ResponsiveContainer width="100%" height={230}>
                <PieChart>
                  <Pie data={pieData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={85} innerRadius={45}
                    paddingAngle={3}>
                    {pieData.map((entry, i) => (
                      <Cell key={i} fill={ESTADO_CFG[entry.name]?.color || '#8b5cf6'} />
                    ))}
                  </Pie>
                  <Tooltip content={<CustomTooltip />} />
                  <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize:'11px' }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>

          {/* Bar */}
          <div className="bg-white rounded-2xl border border-slate-300 shadow p-5">
            <div className="mb-4 pb-3 border-b border-slate-100">
              <h2 className="font-bold text-slate-800 text-sm">Bajas por mes</h2>
              <p className="text-slate-500 text-xs mt-0.5">Registros mensuales del año {añoActual}</p>
            </div>
            <ResponsiveContainer width="100%" height={230}>
              <BarChart data={bajasPorMes} margin={{ top: 5, right: 10, left: -25, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="mes" tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <Tooltip content={<CustomTooltip />} />
                <Bar dataKey="Bajas" fill="#16a34a" radius={[6,6,0,0]} maxBarSize={32} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Line */}
          <div className="bg-white rounded-2xl border border-slate-300 shadow p-5 lg:col-span-2">
            <div className="mb-4 pb-3 border-b border-slate-100">
              <h2 className="font-bold text-slate-800 text-sm">Inventario acumulado</h2>
              <p className="text-slate-500 text-xs mt-0.5">Total de equipos registrados hasta cada mes — {añoActual}</p>
            </div>
            <ResponsiveContainer width="100%" height={200}>
              <LineChart data={invPorMes} margin={{ top: 5, right: 10, left: -25, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="mes" tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <Tooltip content={<CustomTooltip />} />
                <Line type="monotone" dataKey="Equipos" stroke="#7c3aed" strokeWidth={2.5}
                  dot={{ r: 3, fill: '#7c3aed', strokeWidth: 2, stroke: '#fff' }}
                  activeDot={{ r: 5 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Últimas bajas */}
        <div className="bg-white rounded-2xl border border-slate-300 shadow overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
            <div>
              <h2 className="font-bold text-slate-800 text-sm">Últimas bajas registradas</h2>
              <p className="text-slate-500 text-xs mt-0.5">Los 10 registros más recientes</p>
            </div>
            <span className="bg-slate-200 text-slate-700 text-xs font-bold rounded-full px-3 py-1">{totalBajas} total</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="thead-dark">
                <tr>
                  {['Código Activo','Equipo','Técnico','Fecha','Estado'].map(h => (
                    <th key={h}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {ultimas.length === 0 && (
                  <tr><td colSpan={5} className="py-12 text-center text-slate-400 text-sm">Sin registros aún</td></tr>
                )}
                {ultimas.map(r => (
                  <tr key={r.id} className="table-row">
                    <td className="px-4 py-3.5 font-mono text-xs text-slate-800 font-bold">{r.diagnostico?.codigoActivo || '—'}</td>
                    <td className="px-4 py-3.5 text-slate-700 font-medium">{r.diagnostico?.equipo || r.diagnostico?.marcaModelo || '—'}</td>
                    <td className="px-4 py-3.5 text-slate-600">{r.diagnostico?.nombre || '—'}</td>
                    <td className="px-4 py-3.5 text-slate-500 text-xs whitespace-nowrap">
                      {r.created_at ? new Date(r.created_at).toLocaleDateString('es-MX') : '—'}
                    </td>
                    <td className="px-4 py-3.5">
                      <BadgeEstado estado={r.estado} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
