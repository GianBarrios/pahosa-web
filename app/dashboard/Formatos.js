'use client';
// Resumen de todos los formatos en el dashboard: cuántos se registraron y qué queda por atender.
// Para agregar un formato nuevo basta con sumarlo a FORMATOS.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '../../lib/supabase';
import { filtrarPorArea, moduloPermitido } from '../../lib/acceso';
import { ESTADOS as EST_ACTIVACION, estadoDe, nombreCompleto } from '../../lib/activaciones';
import { TONO_PRIORIDAD } from '../../lib/escalamientos';
import { estadoVisible } from '../../lib/prestamos';
import { Estado, Tabla } from '../components/Consola';
import { ContenidoFila, FILA_LISTA, Panel } from './Piezas';

const unir = (...v) => v.filter(Boolean).join(' · ');
const abierta = r => r.estado === 'abierto' && ['abierta', 'mal'];

/* pendiente(fila, hoy): [qué le falta, tono] si alguien debe atenderla, o nada.
   detalle(fila): lo que la identifica. nota(filas, hoy): dato que no es un pendiente. */
const FORMATOS = [
  { grupo: 'Formatos', label: 'Bajas', href: 'bajas', tabla: 'registros',
    pendiente: r => (!r.estado || r.estado === 'Pendiente de firmar') && ['por firmar', 'aviso'],
    detalle: r => unir(r.diagnostico?.codigoActivo, r.diagnostico?.equipo) },
  { grupo: 'Formatos', label: 'Entrega de Equipo', href: 'entregas', tabla: 'entregas' },
  { grupo: 'Formatos', label: 'Préstamo de Equipo', href: 'prestamos', tabla: 'prestamos_equipo',
    campos: 'estado, fecha_devolucion, nombre_colaborador, solicitud',
    pendiente: (r, hoy) => estadoVisible(r, hoy) === 'Vencido' && ['vencido', 'mal'],
    detalle: r => unir(r.nombre_colaborador, r.solicitud),
    nota: (filas, hoy) => { const n = filas.filter(r => estadoVisible(r, hoy) === 'Prestado').length; return n && `${n} en préstamo`; } },
  { grupo: 'Formatos', label: 'Traslado de Activos', href: 'traslados', tabla: 'traslados_activos',
    campos: 'estado, codigo_activo, recibe_nombre',
    pendiente: r => r.estado === 'Pendiente de firmar' && ['por firmar', 'aviso'],
    detalle: r => unir(r.codigo_activo, r.recibe_nombre) },
  { grupo: 'Formatos', label: 'Diagnóstico Técnico', href: 'diagnosticos', tabla: 'diagnosticos_tecnicos',
    campos: 'estado, codigo_activo, equipo',
    pendiente: r => r.estado === 'Pendiente de firmar' && ['por firmar', 'aviso'],
    detalle: r => unir(r.codigo_activo, r.equipo) },
  { grupo: 'Formatos', label: 'Eliminación de Información', href: 'eliminacion', tabla: 'eliminacion_informacion',
    campos: 'estado, codigo_activo, tipo_activo',
    pendiente: r => (r.estado === 'Por realizar' ? ['por realizar', 'info'] : r.estado === 'Pendiente de firmar' && ['por firmar', 'aviso']),
    detalle: r => unir(r.codigo_activo, r.tipo_activo) },
  { grupo: 'Formatos', label: 'Activación de Office', href: 'activaciones', tabla: 'activaciones_office',
    campos: 'fotos, codigo_activo, nombre, apellido',
    pendiente: r => estadoDe(r) === EST_ACTIVACION[0] && ['sin fotos', 'aviso'],
    detalle: r => unir(r.codigo_activo, nombreCompleto(r)) },
  { grupo: 'Reciclaje', label: 'Envío Desechos Informáticos', href: 'reciclaje', tabla: 'reciclaje' },
  { grupo: 'Reciclaje', label: 'Desechos Ordinarios', href: 'control-desechos', tabla: 'control_desechos' },
  { grupo: 'Informes', label: 'Sala de Reuniones', href: 'sala', tabla: 'sala_reuniones' },
  { grupo: 'Informes', label: 'Limpieza Gabinetes', href: 'limpieza', tabla: 'limpieza_biometricos' },
  { grupo: 'Seguimiento', label: 'Escalamientos', href: 'escalamientos', tabla: 'escalamientos', area: 'sede',
    campos: 'estado, prioridad, servicio_afectado, sede',
    pendiente: r => r.estado !== 'Resuelto' && ['sin resolver', TONO_PRIORIDAD[r.prioridad] === 'mal' ? 'mal' : 'aviso'],
    detalle: r => unir(r.prioridad && `Prioridad ${r.prioridad.toLowerCase()}`, r.servicio_afectado, r.sede) },
  { grupo: 'Seguimiento', label: 'Mantenimientos', href: 'mantenimientos', tabla: 'mantenimientos' },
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
// El dashboard ya las consulta por su cuenta
const YA_CARGADAS = ['registros', 'entregas'];
// Se cuentan en la serie "Otros formatos" de la gráfica
const ES_OTRO_FORMATO = f => !YA_CARGADAS.includes(f.tabla) && ['Formatos', 'Reciclaje'].includes(f.grupo);

const hoyISO = () => new Date().toLocaleDateString('en-CA');
const URGENCIA = { mal: 0, info: 1, aviso: 2 };

/** { tabla: filas }. Una tabla que no se pudo leer queda en null y no afecta a las demás. */
export function useFormatos() {
  const [datos, setDatos] = useState({});
  useEffect(() => {
    FORMATOS.filter(f => !YA_CARGADAS.includes(f.tabla)).forEach(async f => {
      const { data, error } = await supabase.from(f.tabla).select(['id, created_at', f.campos].filter(Boolean).join(', '))
        .order('created_at', { ascending: false });
      setDatos(d => ({ ...d, [f.tabla]: error ? null : data || [] }));
    });
  }, []);
  return datos;
}

/** Une los datos con la configuración, solo de los módulos y áreas que la persona puede ver */
export function resumirFormatos(datos, perfil) {
  const hoy = hoyISO();
  return FORMATOS.filter(f => moduloPermitido(perfil, `/dashboard/${f.href}`)).map(f => {
    const filas = datos[f.tabla] && f.area ? filtrarPorArea(datos[f.tabla], perfil, f.area) : datos[f.tabla];
    const pendientes = (f.pendiente && filas ? filas : []).flatMap(r => {
      const p = f.pendiente(r, hoy);
      return p ? [{ id: `${f.tabla}-${r.id}`, formato: f, falta: p[0], tono: p[1], detalle: f.detalle?.(r), desde: r.created_at }] : [];
    });
    return { ...f, filas, pendientes, aviso: filas && f.nota?.(filas, hoy), otro: ES_OTRO_FORMATO(f) };
  });
}

const cuentas = pendientes => Object.values(pendientes.reduce((acc, p) => {
  const c = acc[p.falta] || (acc[p.falta] = { falta: p.falta, tono: p.tono, n: 0 });
  if (URGENCIA[p.tono] < URGENCIA[c.tono]) c.tono = p.tono;
  c.n += 1;
  return acc;
}, {}));
const PLURAL = { vencido: 'vencidos', abierta: 'abiertas', pendiente: 'pendientes' };

/** resumen: lo que devuelve resumirFormatos. enPeriodo: filtra filas con el período del dashboard. */
export function PanelFormatos({ resumen, enPeriodo, periodo }) {
  const cols = [
    { t: 'Formato', v: f => f.label, c: f => <Link href={`/dashboard/${f.href}`} className="text-indigo-700 hover:underline">{f.label}</Link> },
    { t: 'Registrados', v: f => (f.filas ? enPeriodo(f.filas).length : ''), cls: 'font-mono',
      c: f => (f.filas ? String(enPeriodo(f.filas).length) : f.filas === null ? 'No disponible' : '...') },
    { t: 'Por atender', v: f => f.pendientes.length, c: f => (f.pendientes.length || f.aviso ? (
      <span className="flex flex-wrap gap-x-3 gap-y-0.5">
        {cuentas(f.pendientes).map(c => <Estado key={c.falta} tono={c.tono} texto={`${c.n} ${c.n > 1 && PLURAL[c.falta] ? PLURAL[c.falta] : c.falta}`} />)}
        {f.aviso && <Estado tono="neutro" texto={f.aviso} />}
      </span>
    ) : <span className="text-slate-400">—</span>) },
  ];
  return (
    <div className="space-y-2 min-w-0">
      <div className="flex items-baseline justify-between gap-3 pt-1">
        <h2 className="text-sm font-semibold text-slate-900">Formatos y registros</h2>
        <p className="text-xs text-slate-500">Registrados: {periodo}. Por atender: todas las fechas</p>
      </div>
      <Tabla cols={cols} filas={resumen} clave={f => f.tabla} />
    </div>
  );
}

const VISIBLES = 40;

/** Todo lo pendiente en una sola lista: primero lo más urgente y, dentro de eso, lo más antiguo */
export function PanelPorAtender({ resumen }) {
  const lista = resumen.flatMap(f => f.pendientes)
    .sort((a, b) => URGENCIA[a.tono] - URGENCIA[b.tono] || String(a.desde).localeCompare(String(b.desde)));
  const resto = lista.length - VISIBLES;
  return (
    <Panel titulo="Por atender" detalle={lista.length ? 'Primero lo urgente y lo más antiguo' : null}
      derecha={<span className="text-xs text-slate-500">{lista.length} en total</span>}>
      {lista.length === 0 ? <p className="py-6 text-center text-xs text-slate-500">No hay nada pendiente</p> : (
        <div className="-m-3 max-h-[560px] overflow-y-auto divide-y divide-slate-100">
          {lista.slice(0, VISIBLES).map(p => (
            <Link key={p.id} href={`/dashboard/${p.formato.href}`} className={FILA_LISTA}>
              <ContenidoFila titulo={p.formato.label} dato={new Date(p.desde).toLocaleDateString('en-CA')}
                detalle={p.detalle} estado={<Estado tono={p.tono} texto={p.falta} />} />
            </Link>
          ))}
          {resto > 0 && <p className="px-3 py-2 text-xs text-slate-500">Y {resto} más. Ábrelos desde cada formato.</p>}
        </div>
      )}
    </Panel>
  );
}
