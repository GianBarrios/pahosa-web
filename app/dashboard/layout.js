'use client';
import { useEffect, useState, useRef, useCallback } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '../../lib/supabase';
import { moduloPermitido } from '../../lib/acceso';

const INACTIVIDAD_MS  = 10 * 60 * 1000; // 10 minutos → cerrar sesión
const ADVERTENCIA_MS  = 30 * 1000;       // avisar 30 s antes

/* ── Íconos SVG ── */
function IcoDashboard({ cls }) {
  return (
    <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6A2.25 2.25 0 016 3.75h2.25A2.25 2.25 0 0110.5 6v2.25a2.25 2.25 0 01-2.25 2.25H6a2.25 2.25 0 01-2.25-2.25V6zM3.75 15.75A2.25 2.25 0 016 13.5h2.25a2.25 2.25 0 012.25 2.25V18a2.25 2.25 0 01-2.25 2.25H6A2.25 2.25 0 013.75 18v-2.25zM13.5 6a2.25 2.25 0 012.25-2.25H18A2.25 2.25 0 0120.25 6v2.25A2.25 2.25 0 0118 10.5h-2.25a2.25 2.25 0 01-2.25-2.25V6zM13.5 15.75a2.25 2.25 0 012.25-2.25H18a2.25 2.25 0 012.25 2.25V18A2.25 2.25 0 0118 20.25h-2.25A2.25 2.25 0 0113.5 18v-2.25z" />
    </svg>
  );
}
function IcoBajas({ cls }) {
  return (
    <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 13.5l3 3m0 0l3-3m-3 3v-6m1.06-4.19l-2.12-2.12a1.5 1.5 0 00-1.061-.44H4.5A2.25 2.25 0 002.25 6v12a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9a2.25 2.25 0 00-2.25-2.25h-5.379a1.5 1.5 0 01-1.06-.44z" />
    </svg>
  );
}
function IcoInventario({ cls }) {
  return (
    <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M20.25 7.5l-.625 10.632a2.25 2.25 0 01-2.247 2.118H6.622a2.25 2.25 0 01-2.247-2.118L3.75 7.5M10 11.25h4M3.375 7.5h17.25c.621 0 1.125-.504 1.125-1.125v-1.5c0-.621-.504-1.125-1.125-1.125H3.375c-.621 0-1.125.504-1.125 1.125v1.5c0 .621.504 1.125 1.125 1.125z" />
    </svg>
  );
}
function IcoUsuarios({ cls }) {
  return (
    <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z" />
    </svg>
  );
}
function IcoConfiguracion({ cls }) {
  return (
    <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M9.594 3.94c.09-.542.56-.94 1.11-.94h2.593c.55 0 1.02.398 1.11.94l.213 1.281c.063.374.313.686.645.87.074.04.147.083.22.127.325.196.72.257 1.075.124l1.217-.456a1.125 1.125 0 011.37.49l1.296 2.247a1.125 1.125 0 01-.26 1.431l-1.003.827c-.293.24-.438.613-.431.992a6.759 6.759 0 010 .255c-.007.378.138.75.43.99l1.005.828c.424.35.534.955.26 1.43l-1.298 2.247a1.125 1.125 0 01-1.369.491l-1.217-.456c-.355-.133-.75-.072-1.076.124a6.47 6.47 0 01-.22.128c-.331.183-.581.495-.644.869l-.213 1.28c-.09.543-.56.941-1.11.941h-2.594c-.55 0-1.02-.398-1.11-.94l-.213-1.281c-.062-.374-.312-.686-.644-.87a6.52 6.52 0 01-.22-.127c-.325-.196-.72-.257-1.076-.124l-1.217.456a1.125 1.125 0 01-1.369-.49l-1.297-2.247a1.125 1.125 0 01.26-1.431l1.004-.827c.292-.24.437-.613.43-.992a6.932 6.932 0 010-.255c.007-.378-.138-.75-.43-.99l-1.004-.828a1.125 1.125 0 01-.26-1.43l1.296-2.247a1.125 1.125 0 011.37-.491l1.216.456c.356.133.751.072 1.076-.124.072-.044.146-.087.22-.128.332-.183.582-.495.644-.869l.214-1.28z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
    </svg>
  );
}
function IcoSalir({ cls }) {
  return (
    <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 9V5.25A2.25 2.25 0 0013.5 3h-6a2.25 2.25 0 00-2.25 2.25v13.5A2.25 2.25 0 007.5 21h6a2.25 2.25 0 002.25-2.25V15m3 0l3-3m0 0l-3-3m3 3H9" />
    </svg>
  );
}
function IcoPerfil({ cls }) {
  return (
    <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
    </svg>
  );
}
function IcoReporte({ cls }) {
  return (
    <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3" />
    </svg>
  );
}
function IcoSala({ cls }) {
  return (
    <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 21h16.5M4.5 3h15M5.25 3v18m13.5-18v18M9 6.75h1.5m-1.5 3h1.5m-1.5 3h1.5m3-6H15m-1.5 3H15m-1.5 3H15M9 21v-3.375c0-.621.504-1.125 1.125-1.125h3.75c.621 0 1.125.504 1.125 1.125V21" />
    </svg>
  );
}
function IcoEntrega({ cls }) {
  return (
    <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h3.75M9 15h3.75M9 18h3.75m3 .75H18a2.25 2.25 0 002.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 00-1.123-.08m-5.801 0c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 00.75-.75 2.25 2.25 0 00-.1-.664m-5.8 0A2.251 2.251 0 0113.5 2.25H15c1.012 0 1.867.668 2.15 1.586m-5.8 0c-.376.023-.75.05-1.124.08C9.095 4.01 8.25 4.973 8.25 6.108V8.25m0 0H4.875c-.621 0-1.125.504-1.125 1.125v11.25c0 .621.504 1.125 1.125 1.125h9.75c.621 0 1.125-.504 1.125-1.125V9.375c0-.621-.504-1.125-1.125-1.125H8.25z" />
    </svg>
  );
}
function IcoReciclaje({ cls }) {
  return (
    <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M9.75 3.104v5.714a2.25 2.25 0 01-.659 1.591L5 14.5M9.75 3.104c-.251.023-.501.05-.75.082m.75-.082a24.301 24.301 0 014.5 0m0 0v5.714c0 .597.237 1.17.659 1.591L19.8 15.3M14.25 3.104c.251.023.501.05.75.082M19.8 15.3l-1.57.393A9.065 9.065 0 0112 15a9.065 9.065 0 00-6.23-.693L5 14.5m14.8.8l1.402 1.402c1.232 1.232.65 3.318-1.067 3.611A48.309 48.309 0 0112 21c-2.773 0-5.491-.235-8.135-.687-1.718-.293-2.3-2.379-1.067-3.61L5 14.5" />
    </svg>
  );
}
function IcoBasura({ cls }) {
  return (
    <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
    </svg>
  );
}
function IcoUps({ cls }) {
  return (
    <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 13.5l10.5-11.25L12 10.5h8.25L9.75 21.75 12 13.5H3.75z" />
    </svg>
  );
}
function IcoImpresora({ cls }) {
  return (
    <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M6.72 13.829c-.24.03-.48.062-.72.096m.72-.096a42.415 42.415 0 0110.56 0m-10.56 0L6.34 18m10.94-4.171c.24.03.48.062.72.096m-.72-.096L17.66 18m0 0l.229 2.523a1.125 1.125 0 01-1.12 1.227H7.231c-.662 0-1.18-.568-1.12-1.227L6.34 18m11.318 0h1.091A2.25 2.25 0 0021 15.75V9.456c0-1.081-.768-2.015-1.837-2.175a48.055 48.055 0 00-1.913-.247M6.34 18H5.25A2.25 2.25 0 013 15.75V9.456c0-1.081.768-2.015 1.837-2.175a48.041 48.041 0 011.913-.247m10.5 0a48.536 48.536 0 00-10.5 0m10.5 0V3.375c0-.621-.504-1.125-1.125-1.125h-8.25c-.621 0-1.125.504-1.125 1.125v3.659M18 10.5h.008v.008H18V10.5zm-3 0h.008v.008H15V10.5z" />
    </svg>
  );
}
function IcoAC({ cls }) {
  return (
    <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v2.25m6.364.386l-1.591 1.591M21 12h-2.25m-.386 6.364l-1.591-1.591M12 18.75V21m-4.773-4.227l-1.591 1.591M5.25 12H3m4.227-4.773L5.636 5.636M15.75 12a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0z" />
    </svg>
  );
}
function IcoIncidencias({ cls }) {
  return (
    <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
    </svg>
  );
}
function IcoMantenimiento({ cls }) {
  return (
    <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M11.42 15.17L17.25 21A2.652 2.652 0 0021 17.25l-5.877-5.877M11.42 15.17l2.496-3.03c.317-.384.74-.626 1.208-.766M11.42 15.17l-4.655 5.653a2.548 2.548 0 11-3.586-3.586l5.654-4.654m5.65-4.647l3.032-2.495a2.5 2.5 0 000-3.536L15.96 3.62a2.5 2.5 0 00-3.536 0l-2.496 3.032m5.65-4.647l-5.65 4.647" />
    </svg>
  );
}
function IcoInfra({ cls }) {
  return (
    <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 3v11.25A2.25 2.25 0 006 16.5h12M3.75 3h-1.5m1.5 0h16.5m0 0h1.5m-1.5 0v11.25A2.25 2.25 0 0118 16.5h-1.5m-15-13.5v13.5m7.5-13.5v13.5M12 3v13.5m4.5 0v4.5m-9 0v-4.5" />
    </svg>
  );
}
function IcoModelos({ cls }) {
  return (
    <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 001.5-1.5V6a1.5 1.5 0 00-1.5-1.5H3.75A1.5 1.5 0 002.25 6v12a1.5 1.5 0 001.5 1.5zm10.5-11.25h.008v.008h-.008V8.25zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z" />
    </svg>
  );
}
function IcoRequerimiento({ cls }) {
  return (
    <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h3.75M9 15h3.75M9 18h3.75m3 .75H18a2.25 2.25 0 002.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 00-1.123-.08m-5.801 0c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 00.75-.75 2.25 2.25 0 00-.1-.664m-5.8 0A2.251 2.251 0 0113.5 2.25H15c1.012 0 1.867.668 2.15 1.586m-5.8 0c-.376.023-.75.05-1.124.08C9.095 4.01 8.25 4.973 8.25 6.108V8.25m0 0H4.875c-.621 0-1.125.504-1.125 1.125v11.25c0 .621.504 1.125 1.125 1.125h9.75c.621 0 1.125-.504 1.125-1.125V9.375c0-.621-.504-1.125-1.125-1.125H8.25zM6.75 12h.008v.008H6.75V12zm0 3h.008v.008H6.75V15zm0 3h.008v.008H6.75V18z" />
    </svg>
  );
}
function IcoProyectos({ cls }) {
  return (
    <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M20.25 14.15v4.25c0 1.094-.787 2.036-1.872 2.18-2.087.277-4.216.42-6.378.42s-4.291-.143-6.378-.42c-1.085-.144-1.872-1.086-1.872-2.18v-4.25m16.5 0a2.18 2.18 0 00.75-1.653v-6.1c0-1.1-.9-2-2-2h-15c-1.1 0-2 .9-2 2v6.1c0 .648.278 1.231.75 1.653m16.5 0c-.09.12-.2.223-.325.312-1.46 1.023-3.96 1.688-6.675 1.688s-5.215-.665-6.675-1.688a1.99 1.99 0 01-.325-.312m14.25-6.112c-1.602.364-3.818.6-6.75.6s-5.148-.236-6.75-.6M9 6h6v-.75A2.25 2.25 0 0012.75 3h-1.5A2.25 2.25 0 009 5.25V6z" />
    </svg>
  );
}

const NAV_GRUPOS = [
  {
    grupo: null,  // sin etiqueta — principal
    items: [
      { href: '/dashboard', Ico: IcoDashboard, label: 'Dashboard', soloSupervisor: false },
    ],
  },
  {
    grupo: 'Inventarios',
    color: '#38BDF8',
    Ico: IcoInventario,
    items: [
      { href: '/dashboard/inventario',     Ico: IcoInventario, label: 'Equipos',         soloSupervisor: false },
      { href: '/dashboard/infraestructura', Ico: IcoInfra,      label: 'Infraestructura', soloSupervisor: false },
    ],
  },
  {
    grupo: 'Formatos',
    color: '#4ADE80',
    Ico: IcoEntrega,
    items: [
      { href: '/dashboard/bajas',    Ico: IcoBajas,    label: 'Bajas',             soloSupervisor: false },
      { href: '/dashboard/entregas', Ico: IcoEntrega, label: 'Entrega de Equipo', soloSupervisor: false },
      { href: '/dashboard/modelos',  Ico: IcoModelos, label: 'Modelos de Equipo', soloSupervisor: false },
    ],
  },
  {
    grupo: 'Reciclaje',
    color: '#2DD4BF',
    Ico: IcoReciclaje,
    items: [
      { href: '/dashboard/reciclaje', Ico: IcoReciclaje, label: 'Envío Desechos Informáticos', soloSupervisor: false },
      { href: '/dashboard/control-desechos', Ico: IcoBasura, label: 'Control de Desechos Ordinarios', soloSupervisor: false },
    ],
  },
  {
    grupo: 'Informes',
    color: '#C084FC',
    Ico: IcoSala,
    items: [
      { href: '/dashboard/sala',     Ico: IcoSala, label: 'Sala de Reuniones',  soloSupervisor: false },
      { href: '/dashboard/limpieza', Ico: IcoSala, label: 'Limpieza Gabinetes', soloSupervisor: false },
    ],
  },
  {
    grupo: 'Seguimiento',
    color: '#FBBF24',
    Ico: IcoMantenimiento,
    items: [
      { href: '/dashboard/incidencias',    Ico: IcoIncidencias,   label: 'Incidencias',    soloSupervisor: false },
      { href: '/dashboard/mantenimientos', Ico: IcoMantenimiento, label: 'Mantenimientos', soloSupervisor: false },
      { href: '/dashboard/requerimientos', Ico: IcoRequerimiento, label: 'Requerimientos', soloSupervisor: false },
      { href: '/dashboard/proyectos',      Ico: IcoProyectos,     label: 'Proyectos',      soloSupervisor: false },
    ],
  },
  {
    grupo: 'Administración',
    color: '#FB7185',
    Ico: IcoUsuarios,
    soloSupervisor: true,
    items: [
      { href: '/dashboard/reporteria', Ico: IcoReporte,  label: 'Reportería', soloSupervisor: true },
      { href: '/dashboard/usuarios',   Ico: IcoUsuarios, label: 'Usuarios',   soloSupervisor: true },
      { href: '/dashboard/configuracion', Ico: IcoConfiguracion, label: 'Configuración', soloSupervisor: true },
    ],
  },
];

function IcoChevron({ cls }) {
  return (
    <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
    </svg>
  );
}

function Avatar({ nombre, size = 'md' }) {
  const iniciales = (nombre || 'U').split(' ').slice(0, 2).map(p => p[0]).join('').toUpperCase();
  const colores = ['bg-emerald-500','bg-teal-500','bg-cyan-600','bg-sky-600','bg-indigo-500','bg-violet-500'];
  const color   = colores[(nombre || 'U').charCodeAt(0) % colores.length];
  const sz      = size === 'sm' ? 'w-8 h-8 text-xs' : 'w-10 h-10 text-sm';
  return (
    <div className={`${sz} ${color} rounded-xl flex items-center justify-center font-bold text-white shrink-0`}>
      {iniciales}
    </div>
  );
}

export default function DashboardLayout({ children }) {
  const router   = useRouter();
  const pathname = usePathname();
  const [perfil,      setPerfil]      = useState(null);
  const [cargando,    setCargando]    = useState(true);
  const [menuOpen,    setMenuOpen]    = useState(false);
  const [advertencia, setAdvertencia] = useState(false); // banner "30s para cerrar"
  const [segundos,    setSegundos]    = useState(30);    // cuenta regresiva
  const [abiertos,    setAbiertos]    = useState({});    // grupos del menú móvil abiertos/cerrados
  const [openGroup,   setOpenGroup]   = useState(null);  // dropdown de escritorio abierto
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const navRef   = useRef(null);
  const timerCuenta     = useRef(null);
  const timerSesion     = useRef(null);
  const ultimaActividad = useRef(Date.now());

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (!session) { router.replace('/login'); return; }
      const { data } = await supabase.from('profiles').select('*').eq('id', session.user.id).single();
      setPerfil(data);
      setCargando(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, session) => {
      if (!session) router.replace('/login');
    });
    return () => subscription.unsubscribe();
  }, [router]);

  // ── Auto-bloqueo por inactividad ──────────────────────────────────────────
  // Se mide con marcas de tiempo (Date.now) en vez de depender de un único
  // setTimeout largo: los navegadores pausan los timers cuando la pestaña
  // queda en segundo plano o el equipo se suspende, así que ese setTimeout
  // puede no disparar nunca al volver. Un intervalo corto que recalcula el
  // tiempo transcurrido real se autocorrige apenas la pestaña vuelve a
  // primer plano.
  const cerrarPorInactividad = useCallback(async () => {
    clearInterval(timerCuenta.current);
    clearInterval(timerSesion.current);
    setAdvertencia(false);
    await supabase.auth.signOut();
    router.replace('/login?razon=inactividad');
  }, [router]);

  const marcarActividad = useCallback(() => {
    ultimaActividad.current = Date.now();
  }, []);

  const verificarInactividad = useCallback(() => {
    const restante = INACTIVIDAD_MS - (Date.now() - ultimaActividad.current);
    if (restante <= 0) { cerrarPorInactividad(); return; }
    if (restante <= ADVERTENCIA_MS) {
      setAdvertencia(true);
      setSegundos(Math.max(1, Math.ceil(restante / 1000)));
    } else {
      setAdvertencia(false);
    }
  }, [cerrarPorInactividad]);

  // ── Verificación de sesión válida ──────────────────────────────────────────
  // Si el token expiró y no pudo refrescarse (p. ej. el equipo estuvo
  // suspendido más tiempo del que dura la sesión), detectarlo aquí evita que
  // el usuario siga trabajando con una sesión muerta y pierda lo que intente
  // guardar sin darse cuenta.
  const verificarSesion = useCallback(async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      clearInterval(timerCuenta.current);
      clearInterval(timerSesion.current);
      router.replace('/login?razon=sesion');
    }
  }, [router]);

  useEffect(() => {
    if (cargando) return;
    const eventos = ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart', 'click'];
    eventos.forEach(e => document.addEventListener(e, marcarActividad, true));

    const alVolverVisible = () => {
      if (document.visibilityState !== 'visible') return;
      verificarInactividad();
      verificarSesion();
    };
    document.addEventListener('visibilitychange', alVolverVisible);

    verificarInactividad();
    timerCuenta.current = setInterval(verificarInactividad, 1000);
    timerSesion.current  = setInterval(verificarSesion, 60 * 1000);

    return () => {
      clearInterval(timerCuenta.current);
      clearInterval(timerSesion.current);
      eventos.forEach(e => document.removeEventListener(e, marcarActividad, true));
      document.removeEventListener('visibilitychange', alVolverVisible);
    };
  }, [cargando, marcarActividad, verificarInactividad, verificarSesion]);

  // Bloquea el acceso directo (por URL) a un módulo que el supervisor no le asignó
  // al técnico. Es la misma capa de protección que ya tiene el resto del panel
  // (solo interfaz), no reemplaza una regla de seguridad en el servidor.
  useEffect(() => {
    if (cargando || !perfil || perfil.rol === 'supervisor') return;
    const lista = perfil.modulos_permitidos;
    if (!Array.isArray(lista) || lista.length === 0) return;
    const rutaPermitida =
      pathname === '/dashboard' ||
      pathname.startsWith('/dashboard/perfil') ||
      lista.some(href => pathname === href || pathname.startsWith(`${href}/`));
    if (!rutaPermitida) router.replace('/dashboard');
  }, [cargando, perfil, pathname, router]);

  // Abre automáticamente el grupo que contiene la página activa
  useEffect(() => {
    const grupoActivo = NAV_GRUPOS.find(g =>
      g.grupo && g.items.some(i =>
        pathname === i.href || (i.href !== '/dashboard' && pathname.startsWith(i.href))
      )
    );
    if (grupoActivo) {
      setAbiertos(prev => ({ ...prev, [grupoActivo.grupo]: true }));
    }
  }, [pathname]);

  // Cierra los dropdowns de escritorio y el menú móvil al cambiar de página
  useEffect(() => {
    setOpenGroup(null);
    setUserMenuOpen(false);
    setMenuOpen(false);
  }, [pathname]);

  // Cierra los dropdowns del navbar al hacer clic fuera de ellos
  useEffect(() => {
    function alClicFuera(e) {
      if (navRef.current && !navRef.current.contains(e.target)) {
        setOpenGroup(null);
        setUserMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', alClicFuera);
    return () => document.removeEventListener('mousedown', alClicFuera);
  }, []);

  const toggleGrupo = (nombre) =>
    setAbiertos(prev => ({ ...prev, [nombre]: !prev[nombre] }));

  async function cerrarSesion() {
    clearInterval(timerCuenta.current);
    clearInterval(timerSesion.current);
    await supabase.auth.signOut();
    router.replace('/login');
  }

  if (cargando) {
    return (
      <div className="flex items-center justify-center h-full bg-slate-900">
        <div className="flex flex-col items-center gap-3">
          <svg className="w-8 h-8 animate-spin text-green-400" viewBox="0 0 24 24" fill="none">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
          </svg>
          <p className="text-green-400 text-sm font-medium">Cargando...</p>
        </div>
      </div>
    );
  }

  const esSupervisor = perfil?.rol === 'supervisor';

  /* NavItem vertical — usado solo en el panel móvil (acordeón) */
  function NavItem({ item, onClick, accent }) {
    const activo = pathname === item.href || (item.href !== '/dashboard' && pathname.startsWith(item.href));
    return (
      <Link
        href={item.href}
        onClick={onClick}
        className={`group flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-[13px] font-medium transition-all ${
          activo
            ? 'bg-white/12 text-white border border-white/15'
            : 'text-slate-400 hover:bg-white/8 hover:text-white border border-transparent'
        }`}
      >
        <div
          className="flex items-center justify-center w-7 h-7 rounded-lg transition-colors shrink-0"
          style={activo ? { background: `${accent || '#4ADE80'}30`, color: accent || '#4ADE80' } : undefined}
        >
          <item.Ico cls={`w-[16px] h-[16px] ${!activo ? 'text-slate-400 group-hover:text-white' : ''}`} />
        </div>
        <span className="truncate">{item.label}</span>
        {activo && <div className="ml-auto w-1.5 h-1.5 rounded-full shrink-0" style={{ background: accent || '#4ADE80' }} />}
      </Link>
    );
  }

  /* Dropdown horizontal — un botón pill por grupo, abre un panel flotante */
  function GroupDropdown({ grupo }) {
    const isOpen = openGroup === grupo.grupo;
    const activo = grupo.items.some(i =>
      pathname === i.href || (i.href !== '/dashboard' && pathname.startsWith(i.href))
    );
    return (
      <div className="relative">
        <button
          onClick={() => setOpenGroup(isOpen ? null : grupo.grupo)}
          className={`flex items-center gap-1.5 pl-3 pr-2.5 py-2 rounded-full text-[13px] font-semibold transition-all ${
            isOpen || activo ? 'bg-white/14 text-white' : 'text-emerald-50/70 hover:text-white hover:bg-white/8'
          }`}
        >
          <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: grupo.color }} />
          {grupo.grupo}
          <IcoChevron cls={`w-3 h-3 shrink-0 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
        </button>

        {isOpen && (
          <div className="absolute left-0 top-full mt-2 w-60 rounded-2xl bg-[#0f3621]/97 backdrop-blur-xl border border-white/10 shadow-2xl shadow-black/50 p-1.5 z-50 origin-top animate-[fadeInScale_0.15s_ease-out]">
            {grupo.items.map(item => {
              const act = pathname === item.href || (item.href !== '/dashboard' && pathname.startsWith(item.href));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-[13px] font-medium transition-all ${
                    act ? 'bg-white/12 text-white' : 'text-slate-300 hover:bg-white/8 hover:text-white'
                  }`}
                >
                  <div
                    className="flex items-center justify-center w-7 h-7 rounded-lg shrink-0"
                    style={{ background: `${grupo.color}26`, color: grupo.color }}
                  >
                    <item.Ico cls="w-[15px] h-[15px]" />
                  </div>
                  <span className="truncate">{item.label}</span>
                  {act && <div className="ml-auto w-1.5 h-1.5 rounded-full shrink-0" style={{ background: grupo.color }} />}
                </Link>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  const gruposVisibles = NAV_GRUPOS
    .map(g => ({
      ...g,
      items: g.items.filter(i => (!i.soloSupervisor || esSupervisor) && (esSupervisor || moduloPermitido(perfil, i.href))),
    }))
    .filter(g => g.items.length > 0 && (!g.soloSupervisor || esSupervisor));

  return (
    <div className="min-h-screen dash-bg">
      {/* ── Navbar superior ── */}
      <header ref={navRef} className="sticky top-0 z-40 sidebar-bg border-b border-white/10 shadow-lg shadow-black/10">
        <div className="h-16 flex items-center justify-between gap-3 px-4 md:px-6">

          {/* Logo */}
          <Link href="/dashboard" className="flex items-center gap-2.5 shrink-0">
            <div className="w-9 h-9 rounded-xl bg-green-600/30 border border-green-500/30 flex items-center justify-center shrink-0">
              <IcoDashboard cls="w-[18px] h-[18px] text-green-300" />
            </div>
            <div className="hidden sm:block leading-none">
              <p className="text-white font-bold text-sm tracking-wide">Soporte Tecnico</p>
              <p className="text-slate-400 text-[10px] mt-0.5">Activos Fijos</p>
            </div>
          </Link>

          {/* Nav horizontal — escritorio */}
          <nav className="hidden md:flex items-center gap-1 flex-1 justify-center overflow-visible">
            {gruposVisibles.map((grupo, gi) =>
              grupo.grupo ? (
                <GroupDropdown key={gi} grupo={grupo} />
              ) : (
                grupo.items.map(item => {
                  const act = pathname === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`flex items-center gap-1.5 px-3.5 py-2 rounded-full text-[13px] font-semibold transition-all ${
                        act ? 'bg-white/14 text-white' : 'text-emerald-50/70 hover:text-white hover:bg-white/8'
                      }`}
                    >
                      <item.Ico cls="w-[15px] h-[15px]" />
                      {item.label}
                    </Link>
                  );
                })
              )
            )}
          </nav>

          {/* Usuario + hamburguesa */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="relative hidden md:block">
              <button
                onClick={() => setUserMenuOpen(o => !o)}
                className="flex items-center gap-2 pl-1.5 pr-2.5 py-1.5 rounded-full bg-white/8 hover:bg-white/14 border border-white/10 transition-all"
              >
                {perfil && <Avatar nombre={perfil.nombre} size="sm" />}
                <div className="hidden lg:block text-left leading-tight">
                  <p className="text-white text-xs font-semibold truncate max-w-[120px]">{perfil?.nombre || 'Usuario'}</p>
                  <p className="text-[10px] text-emerald-200/60">{esSupervisor ? 'Supervisor' : 'Técnico'}</p>
                </div>
                <IcoChevron cls={`w-3 h-3 text-emerald-100/60 shrink-0 transition-transform duration-200 ${userMenuOpen ? 'rotate-180' : ''}`} />
              </button>

              {userMenuOpen && (
                <div className="absolute right-0 top-full mt-2 w-56 rounded-2xl bg-[#0f3621]/97 backdrop-blur-xl border border-white/10 shadow-2xl shadow-black/50 p-1.5 z-50">
                  <div className="px-3 py-2.5 mb-1 border-b border-white/10">
                    <p className="text-white text-sm font-semibold truncate">{perfil?.nombre || 'Usuario'}</p>
                    <span className={`inline-flex items-center gap-1 text-[10px] font-medium rounded-full px-1.5 py-0.5 mt-1 ${
                      esSupervisor ? 'bg-amber-500/25 text-amber-300 border border-amber-500/30' : 'bg-slate-600/50 text-slate-300 border border-slate-500/30'
                    }`}>
                      {esSupervisor ? '★ Supervisor' : '⚙ Técnico'}
                    </span>
                  </div>
                  <Link
                    href="/dashboard/perfil"
                    className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-[13px] font-medium text-slate-300 hover:bg-white/8 hover:text-white transition-all"
                  >
                    <IcoPerfil cls="w-4 h-4" /> Mi Perfil
                  </Link>
                  <button
                    onClick={cerrarSesion}
                    className="flex items-center gap-2.5 w-full px-2.5 py-2 rounded-xl text-[13px] font-medium text-slate-300 hover:bg-red-500/15 hover:text-red-300 transition-all"
                  >
                    <IcoSalir cls="w-4 h-4" /> Cerrar sesión
                  </button>
                  <p className="text-slate-600 text-[10px] text-center mt-1 pt-1.5 border-t border-white/5">v2.0.0 — GCTS-F-722 / F-726</p>
                </div>
              )}
            </div>

            {perfil && (
              <span className="md:hidden">
                <Avatar nombre={perfil.nombre} size="sm" />
              </span>
            )}
            <button
              onClick={() => setMenuOpen(o => !o)}
              className="md:hidden text-slate-300 hover:text-white p-1.5 rounded-lg hover:bg-white/10 transition-all"
            >
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                {menuOpen
                  ? <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                  : <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" />}
              </svg>
            </button>
          </div>
        </div>

        {/* ── Menú móvil — panel desplegable bajo el navbar ── */}
        {menuOpen && (
          <div className="md:hidden border-t border-white/10 max-h-[calc(100vh-4rem)] overflow-y-auto">
            {perfil && (
              <div className="mx-3 mt-3 px-3 py-2.5 rounded-xl bg-white/6 border border-white/10">
                <div className="flex items-center gap-2.5">
                  <Avatar nombre={perfil.nombre} size="sm" />
                  <div className="flex-1 min-w-0">
                    <p className="text-white text-xs font-semibold truncate leading-tight">{perfil.nombre || 'Usuario'}</p>
                    <span className={`inline-flex items-center gap-1 text-[10px] font-medium rounded-full px-1.5 py-0.5 mt-0.5 ${
                      esSupervisor ? 'bg-amber-500/25 text-amber-300 border border-amber-500/30' : 'bg-slate-600/50 text-slate-300 border border-slate-500/30'
                    }`}>
                      {esSupervisor ? '★ Supervisor' : '⚙ Técnico'}
                    </span>
                  </div>
                </div>
              </div>
            )}

            <nav className="px-3 py-3">
              {/* Dashboard (sin grupo) como tile destacado */}
              {gruposVisibles.filter(g => !g.grupo).map((grupo, gi) => (
                <div key={gi} className="mb-3">
                  {grupo.items.map(item => (
                    <NavItem key={item.href} item={item} onClick={() => setMenuOpen(false)} />
                  ))}
                </div>
              ))}

              {/* Módulos agrupados — tarjetas con ícono que despliegan una grilla */}
              <div className="space-y-2">
                {gruposVisibles.filter(g => g.grupo).map((grupo, gi) => {
                  const abierto = !!abiertos[grupo.grupo];
                  return (
                    <div key={gi} className="rounded-2xl bg-white/5 border border-white/10 overflow-hidden">
                      <button
                        onClick={() => toggleGrupo(grupo.grupo)}
                        className="flex items-center w-full gap-3 px-3 py-3 transition-colors hover:bg-white/5 group"
                      >
                        <div
                          className="flex items-center justify-center w-10 h-10 rounded-xl shrink-0"
                          style={{ background: `${grupo.color}26`, color: grupo.color }}
                        >
                          {grupo.Ico ? <grupo.Ico cls="w-5 h-5" /> : <span className="w-2 h-2 rounded-full" style={{ background: grupo.color }} />}
                        </div>
                        <div className="flex-1 text-left min-w-0">
                          <p className="text-white text-sm font-bold truncate">{grupo.grupo}</p>
                          <p className="text-slate-400 text-[11px] mt-0.5">{grupo.items.length} módulo{grupo.items.length !== 1 ? 's' : ''}</p>
                        </div>
                        <IcoChevron cls={`w-4 h-4 shrink-0 transition-transform duration-200 ${
                          abierto ? 'rotate-180 text-white' : 'text-slate-500 group-hover:text-slate-300'
                        }`} />
                      </button>
                      {abierto && (
                        <div className="grid grid-cols-2 gap-2 px-3 pb-3 pt-1">
                          {grupo.items.map(item => {
                            const activo = pathname === item.href || (item.href !== '/dashboard' && pathname.startsWith(item.href));
                            return (
                              <Link
                                key={item.href}
                                href={item.href}
                                onClick={() => setMenuOpen(false)}
                                className={`flex flex-col items-center gap-2 text-center px-2 py-3.5 rounded-xl border transition-all ${
                                  activo
                                    ? 'bg-white/14 border-white/20'
                                    : 'bg-white/[0.03] border-white/8 hover:bg-white/8 hover:border-white/15'
                                }`}
                              >
                                <div
                                  className="flex items-center justify-center w-10 h-10 rounded-xl shrink-0"
                                  style={{ background: `${grupo.color}26`, color: grupo.color }}
                                >
                                  <item.Ico cls="w-5 h-5" />
                                </div>
                                <span className={`text-[12px] font-semibold leading-tight ${activo ? 'text-white' : 'text-slate-300'}`}>
                                  {item.label}
                                </span>
                              </Link>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </nav>

            <div className="px-3 pb-4">
              <div className="h-px bg-white/10 mb-2" />
              <NavItem item={{ href: '/dashboard/perfil', Ico: IcoPerfil, label: 'Mi Perfil' }} onClick={() => setMenuOpen(false)} />
              <button
                onClick={cerrarSesion}
                className="flex items-center gap-2.5 w-full px-2.5 py-2 rounded-xl text-[13px] font-medium text-slate-400 hover:bg-red-500/15 hover:text-red-300 border border-transparent hover:border-red-500/20 transition-all mt-0.5"
              >
                <div className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0">
                  <IcoSalir cls="w-[16px] h-[16px]" />
                </div>
                Cerrar sesión
              </button>
              <p className="text-slate-600 text-[10px] text-center mt-3">v2.0.0 — GCTS-F-722 / F-726</p>
            </div>
          </div>
        )}
      </header>

      {/* ── Contenido principal ── */}
      <main className="overflow-auto">
        {children}
      </main>

      {/* ── Banner de inactividad ── */}
      {advertencia && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3
                        bg-amber-900 border border-amber-500 text-amber-100 text-sm font-medium
                        rounded-2xl px-5 py-3 shadow-2xl animate-pulse">
          <svg className="w-5 h-5 text-amber-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
          </svg>
          <span>Sesión cerrará por inactividad en <strong>{segundos}s</strong></span>
          <button
            onClick={() => { marcarActividad(); setAdvertencia(false); }}
            className="ml-2 bg-amber-500 hover:bg-amber-400 text-amber-900 font-bold text-xs rounded-lg px-3 py-1.5 transition-colors">
            Seguir conectado
          </button>
        </div>
      )}
    </div>
  );
}
