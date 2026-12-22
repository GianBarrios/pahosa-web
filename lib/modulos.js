// Módulos que un supervisor puede asignar/restringir a un técnico.
// Debe reflejar los items con soloSupervisor:false de NAV_GRUPOS en app/dashboard/layout.js.
export const MODULOS_ASIGNABLES = [
  { href: '/dashboard/inventario',       label: 'Equipos' },
  { href: '/dashboard/infraestructura',  label: 'Infraestructura' },
  { href: '/dashboard/activaciones',     label: 'Activación de Office' },
  { href: '/dashboard/bajas',            label: 'Bajas' },
  { href: '/dashboard/diagnosticos',     label: 'Diagnóstico Técnico' },
  { href: '/dashboard/eliminacion',      label: 'Eliminación de Información' },
  { href: '/dashboard/entregas',         label: 'Entrega de Equipo' },
  { href: '/dashboard/prestamos',        label: 'Préstamo de Equipo' },
  { href: '/dashboard/traslados',        label: 'Traslado de Activos' },
  { href: '/dashboard/modelos',          label: 'Modelos de Equipo' },
  { href: '/dashboard/reciclaje',        label: 'Envío Desechos Informáticos' },
  { href: '/dashboard/control-desechos', label: 'Control de Desechos Ordinarios' },
  { href: '/dashboard/sala',             label: 'Sala de Reuniones' },
  { href: '/dashboard/limpieza',         label: 'Limpieza Gabinetes' },
  { href: '/dashboard/incidencias',      label: 'Incidencias' },
  { href: '/dashboard/mantenimientos',   label: 'Mantenimientos' },
  { href: '/dashboard/requerimientos',   label: 'Requerimientos' },
  { href: '/dashboard/escalamientos',    label: 'Escalamientos' },
  { href: '/dashboard/proyectos',        label: 'Proyectos' },
];
