'use client';
// Datos de todos los formatos para el dashboard: qué se registró, quién y qué queda por atender.
// Para agregar un formato nuevo basta con sumarlo a FORMATOS.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { filtrarPorArea, moduloPermitido } from '../../lib/acceso';
import { ESTADOS as EST_ACTIVACION, estadoDe, nombreCompleto } from '../../lib/activaciones';
import { TONO_PRIORIDAD } from '../../lib/escalamientos';
import { estadoVisible } from '../../lib/prestamos';
import { traerTodo } from '../../lib/traerTodo';
import { Estado } from '../components/Consola';
import { ContenidoFila, FILA_LISTA, Panel, Vacio } from './Piezas';

const unir = (...v) => v.filter(Boolean).join(' · ');
const abierta = r => r.estado === 'abierto' && ['abierta', 'mal'];

/* pendiente(fila, hoy): [qué le falta, tono] si alguien debe atenderla, o nada.
   detalle(fila): lo que la identifica. fecha(fila): cuándo se hizo, si no es cuando se registró. */
const FORMATOS = [
  { grupo: 'Formatos', label: 'Bajas', href: 'bajas', tabla: 'registros', campos: 'estado, tecnico_nombre, diagnostico',
    pendiente: r => (!r.estado || r.estado === 'Pendiente de firmar') && ['por firmar', 'aviso'],
    detalle: r => unir(r.diagnostico?.codigoActivo, r.diagnostico?.equipo) },
  { grupo: 'Formatos', label: 'Entrega de Equipo', href: 'entregas', tabla: 'entregas' },
  { grupo: 'Formatos', label: 'Préstamo de Equipo', href: 'prestamos', tabla: 'prestamos_equipo',
    campos: 'tecnico_nombre, estado, fecha_devolucion, nombre_colaborador, solicitud',
    pendiente: (r, hoy) => estadoVisible(r, hoy) === 'Vencido' && ['vencido', 'mal'],
    detalle: r => unir(r.nombre_colaborador, r.solicitud) },
  { grupo: 'Formatos', label: 'Traslado de Activos', href: 'traslados', tabla: 'traslados_activos',
    campos: 'tecnico_nombre, estado, codigo_activo, recibe_nombre',
    pendiente: r => r.estado === 'Pendiente de firmar' && ['por firmar', 'aviso'],
    detalle: r => unir(r.codigo_activo, r.recibe_nombre) },
  { grupo: 'Formatos', label: 'Diagnóstico Técnico', href: 'diagnosticos', tabla: 'diagnosticos_tecnicos',
    campos: 'tecnico_nombre, estado, codigo_activo, equipo',
    pendiente: r => r.estado === 'Pendiente de firmar' && ['por firmar', 'aviso'],
    detalle: r => unir(r.codigo_activo, r.equipo) },
  { grupo: 'Formatos', label: 'Eliminación de Información', href: 'eliminacion', tabla: 'eliminacion_informacion',
    campos: 'tecnico_nombre, estado, codigo_activo, tipo_activo',
    pendiente: r => (r.estado === 'Por realizar' ? ['por realizar', 'info'] : r.estado === 'Pendiente de firmar' && ['por firmar', 'aviso']),
    detalle: r => unir(r.codigo_activo, r.tipo_activo) },
  { grupo: 'Formatos', label: 'Activación de Office', href: 'activaciones', tabla: 'activaciones_office',
    campos: 'tecnico_nombre, fotos, codigo_activo, nombre, apellido',
    pendiente: r => estadoDe(r) === EST_ACTIVACION[0] && ['sin fotos', 'aviso'],
    detalle: r => unir(r.codigo_activo, nombreCompleto(r)) },
  { grupo: 'Reciclaje', label: 'Envío Desechos Informáticos', href: 'reciclaje', tabla: 'reciclaje' },
  { grupo: 'Reciclaje', label: 'Desechos Ordinarios', href: 'control-desechos', tabla: 'control_desechos' },
  { grupo: 'Informes', label: 'Sala de Reuniones', href: 'sala', tabla: 'sala_reuniones' },
  { grupo: 'Informes', label: 'Limpieza Gabinetes', href: 'limpieza', tabla: 'limpieza_biometricos' },
  { grupo: 'Seguimiento', label: 'Escalamientos', href: 'escalamientos', tabla: 'escalamientos', area: 'sede',
    campos: 'tecnico_nombre, estado, prioridad, servicio_afectado, sede',
    pendiente: r => r.estado !== 'Resuelto' && ['sin resolver', TONO_PRIORIDAD[r.prioridad] === 'mal' ? 'mal' : 'aviso'],
    detalle: r => unir(r.prioridad && `Prioridad ${r.prioridad.toLowerCase()}`, r.servicio_afectado, r.sede) },
  { grupo: 'Seguimiento', label: 'Mantenimientos', href: 'mantenimientos', tabla: 'mantenimientos', campos: 'fecha',
    fecha: r => r.fecha },
  { grupo: 'Seguimiento', label: 'Requerimientos', href: 'requerimientos', tabla: 'requerimientos', campos: 'estado, items',
    pendiente: r => r.estado === 'pendiente' && ['pendiente', 'aviso'],
    detalle: r => (r.items || []).map(i => i.tipo).filter(Boolean).join(', ') },
  { grupo: 'Seguimiento', label: 'Requerimientos de Tóner', href: 'requerimientos', tabla: 'requerimientos_toner', campos: 'estado',
    pendiente: r => r.estado !== 'completado' && ['por recibir', 'aviso'] },
  { grupo: 'Seguimiento', label: 'Incidencias de Equipos', href: 'incidencias', tabla: 'incidencias_equipos',
    campos: 'estado, equipo, numero_activo', pendiente: abierta, detalle: r => unir(r.numero_activo, (r.equipo || '').toUpperCase()) },
  { grupo: 'Seguimiento', label: 'Incidencias de Impresoras', href: 'incidencias', tabla: 'incidencias_impresoras',
    campos: 'estado, impresora_modelo, impresora_activo', pendiente: abierta, detalle: r => unir(r.impresora_activo, r.impresora_modelo) },
  { grupo: 'Seguimiento', label: 'Incidencias de UPS', href: 'incidencias', tabla: 'incidencias_ups',
    campos: 'estado, ups_nombre', pendiente: abierta, detalle: r => r.ups_nombre },
];
export const GRUPOS = [...new Set(FORMATOS.map(f => f.grupo))];

const hoyISO = () => new Date().toLocaleDateString('en-CA');
const URGENCIA = { mal: 0, info: 1, aviso: 2 };

/** { tabla: filas } cuando terminan todas, o null mientras cargan. Una tabla que falla queda en null y no afecta a las demás. */
export function useFormatos() {
  const [datos, setDatos] = useState(null);
  useEffect(() => {
    Promise.all(FORMATOS.map(async f => [f.tabla, await traerTodo(f.tabla, ['id, created_at, tecnico_id', f.campos].filter(Boolean).join(', '))]))
      .then(pares => setDatos(Object.fromEntries(pares)));
  }, []);
  return datos;
}

/** Formatos que la persona puede ver, cada uno con sus filas. A cada fila le añade quién la hizo y su pendiente [texto, tono]. */
export function prepararFormatos(datos, perfil, nombres) {
  const hoy = hoyISO();
  return FORMATOS.filter(f => moduloPermitido(perfil, `/dashboard/${f.href}`)).map(f => {
    const filas = f.area ? filtrarPorArea(datos[f.tabla], perfil, f.area) : datos[f.tabla];
    return {
      ...f, fallo: !filas,
      filas: (filas || []).map(r => ({
        ...r, created_at: f.fecha?.(r) || r.created_at, formato: f, pendiente: f.pendiente?.(r, hoy) || null,
        quien: { id: r.tecnico_id || 'sin', nombre: nombres[r.tecnico_id] || r.tecnico_nombre || (r.tecnico_id ? 'Otro técnico' : 'Sin técnico') },
      })),
    };
  });
}

const VISIBLES = 40;

/** Todo lo pendiente en una sola lista: primero lo más urgente y, dentro de eso, lo más antiguo */
export function PanelPorAtender({ filas, className }) {
  const lista = [...filas].sort((a, b) => URGENCIA[a.pendiente[1]] - URGENCIA[b.pendiente[1]] || String(a.created_at).localeCompare(String(b.created_at)));
  const resto = lista.length - VISIBLES;
  return (
    <Panel titulo="Por atender" detalle="De todas las fechas, primero lo urgente" className={className}
      derecha={<span className="text-xs text-slate-500">{lista.length} en total</span>}>
      {lista.length === 0 ? <Vacio>No hay nada pendiente</Vacio> : (
        <div className="-mx-4 -mb-4 h-[340px] overflow-y-auto border-t border-slate-200 divide-y divide-slate-100">
          {lista.slice(0, VISIBLES).map(r => (
            <Link key={`${r.formato.tabla}-${r.id}`} href={`/dashboard/${r.formato.href}`} className={FILA_LISTA}>
              <ContenidoFila titulo={r.formato.label} dato={new Date(r.created_at).toLocaleDateString('en-CA')}
                detalle={r.formato.detalle?.(r)} estado={<Estado tono={r.pendiente[1]} texto={r.pendiente[0]} />} />
            </Link>
          ))}
          {resto > 0 && <p className="px-3 py-2 text-xs text-slate-500">Y {resto} más. Filtra por formato para verlos.</p>}
        </div>
      )}
    </Panel>
  );
}
