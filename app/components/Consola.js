'use client';
// Piezas comunes de la interfaz: encabezado, métricas, estados, desgloses y tablas.
import { useMemo, useState } from 'react';
import { IoChevronDown, IoChevronUp, IoCreateOutline, IoDownloadOutline, IoTrashOutline } from 'react-icons/io5';

/* ── Encabezado ── */
export function Encabezado({ titulo, detalle, children }) {
  return (
    <div className="flex items-center justify-between gap-3 flex-wrap">
      <div className="min-w-0">
        <h1 className="titulo-pagina">{titulo}</h1>
        {detalle && <p className="detalle-pagina">{detalle}</p>}
      </div>
      {children && <div className="flex items-center gap-2 flex-wrap">{children}</div>}
    </div>
  );
}

/* ── Estados ── un punto de color más el texto; el color nunca va solo */
export const TONOS = { ok: '#1a7f4b', aviso: '#c47a00', mal: '#c4302b', info: '#1c5fb0', neutro: '#8b95a1' };
const TONO_DE = {
  'Activo': 'ok', 'Procesado': 'ok', 'Finalizado': 'ok', 'cerrado': 'ok', 'completado': 'ok',
  'Nuevo': 'info', 'Firmado': 'info', 'Firmadas': 'info', 'Enviado a Gerencia': 'info', 'Entregadas a AF': 'info',
  'Iniciado': 'info', 'En proceso': 'info',
  'Reparación': 'aviso', 'En mantenimiento': 'aviso', 'Proceso de baja': 'aviso', 'Pendiente de firmar': 'aviso',
  'Pausado': 'aviso', 'pendiente': 'aviso', 'pendiente de recibir': 'aviso',
  'Fuera de servicio': 'mal', 'Rechazado': 'mal', 'abierto': 'mal', 'Atrasado': 'mal',
};
export function Estado({ valor, texto, tono }) {
  if (!valor && !texto) return <span className="text-slate-400">—</span>;
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-slate-700">
      <span aria-hidden="true" className="w-2 h-2 rounded-full shrink-0" style={{ background: TONOS[tono || TONO_DE[valor] || 'neutro'] }} />
      {texto || valor}
    </span>
  );
}

/* ── Métricas ── una sola franja dividida en celdas.
   items: [{ l: etiqueta, v: valor, tono?, nota?, onClick?, activa? }] */
export function Metricas({ items }) {
  return (
    <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
      <div className="grid -mr-px -mb-px" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(104px, 1fr))' }}>
        {items.map(m => {
          const Celda = m.onClick ? 'button' : 'div';
          return (
            <Celda key={m.l} onClick={m.onClick} type={m.onClick ? 'button' : undefined}
              aria-pressed={m.onClick && m.activa !== undefined ? m.activa : undefined}
              className={`text-left px-3 py-2 min-w-0 border-r border-b border-slate-200 ${m.activa ? 'bg-indigo-50' : ''} ${m.onClick ? 'hover:bg-indigo-50' : ''}`}>
              <span className="flex items-center gap-1.5 text-xs text-slate-500" title={m.l}>
                {m.tono && <span aria-hidden="true" className="w-2 h-2 rounded-full shrink-0" style={{ background: TONOS[m.tono] }} />}
                <span className="truncate">{m.l}</span>
              </span>
              <span className="block text-xl leading-7 font-medium text-slate-900 tabular-nums">{m.v}</span>
              {m.nota && <span className="block text-xs text-slate-500 truncate" title={m.nota}>{m.nota}</span>}
            </Celda>
          );
        })}
      </div>
    </div>
  );
}

/* ── Desglose ── conteo por valor en columnas. Un solo color: la barra mide cantidad. */
export function Desglose({ titulo, conteos, visibles = 8 }) {
  const [todos, setTodos] = useState(false);
  const total = conteos.reduce((s, [, n]) => s + n, 0);
  const max   = Math.max(...conteos.map(([, n]) => n), 1);
  const lista = todos ? conteos : conteos.slice(0, visibles);
  const resto = conteos.length - visibles;
  return (
    <section className="bg-white border border-slate-200 rounded-2xl px-3 py-2.5 min-w-0">
      <div className="flex items-baseline justify-between gap-3 mb-1.5">
        <h3 className="text-xs font-medium text-slate-500">{titulo}</h3>
        {resto > 0 && (
          <button type="button" onClick={() => setTodos(v => !v)} className="text-xs text-indigo-600 hover:underline">
            {todos ? 'Ver menos' : `Ver ${resto} más`}
          </button>
        )}
      </div>
      {total === 0 ? <p className="text-xs text-slate-500">Sin datos</p> : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-5">
          {lista.map(([nombre, n]) => (
            <div key={nombre} title={`${nombre}: ${n} de ${total}`}
              className="grid grid-cols-[minmax(0,1fr)_56px_26px] items-center gap-2 h-6 text-xs text-slate-700">
              <span className="truncate">{nombre}</span>
              <span className="h-1.5 bg-slate-100"><span className="block h-full bg-indigo-500" style={{ width: `${(n / max) * 100}%` }} /></span>
              <span className="text-right font-mono">{n}</span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

/* ── Acciones por fila ── */
export function AccionesFila({ onEditar, onEliminar, onDescargar }) {
  const cls = 'w-7 h-6 inline-flex items-center justify-center rounded-sm text-base text-slate-500';
  return (
    <div className="flex items-center justify-end gap-0.5">
      {onDescargar && <button type="button" onClick={onDescargar} title="Descargar Excel" aria-label="Descargar Excel" className={`${cls} hover:bg-slate-200 hover:text-slate-900`}><IoDownloadOutline /></button>}
      {onEditar    && <button type="button" onClick={onEditar}    title="Editar"          aria-label="Editar"          className={`${cls} hover:bg-slate-200 hover:text-slate-900`}><IoCreateOutline /></button>}
      {onEliminar  && <button type="button" onClick={onEliminar}  title="Eliminar"        aria-label="Eliminar"        className={`${cls} hover:bg-red-100 hover:text-red-700`}><IoTrashOutline /></button>}
    </div>
  );
}

/* ── Tabla ── ordenable por columna; sin ordenar respeta el orden recibido.
   cols: [{ t: título, v: fila => valor para mostrar y ordenar, c?: fila => contenido, cls?, oculta? }] */
export function Tabla({ cols, filas, clave = r => r.id, onFila, acciones }) {
  const [orden, setOrden] = useState(null); // { i, asc }
  const vistas = useMemo(() => {
    if (!orden) return filas;
    const v = cols[orden.i].v;
    return [...filas].sort((a, b) => {
      const x = v(a) ?? '', y = v(b) ?? '';
      if (x === '' || y === '') return x === y ? 0 : x === '' ? 1 : -1;
      const r = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'es', { numeric: true });
      return orden.asc ? r : -r;
    });
  }, [filas, orden, cols]);
  const alternar = i => setOrden(o => (o?.i !== i ? { i, asc: true } : o.asc ? { i, asc: false } : null));

  return (
    <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr>
              {cols.map((c, i) => (
                <th key={c.t} className={c.oculta} aria-sort={orden?.i === i ? (orden.asc ? 'ascending' : 'descending') : undefined}>
                  <button type="button" onClick={() => alternar(i)} title={`Ordenar por ${c.t.toLowerCase()}`}
                    className={`inline-flex items-center gap-1 ${orden?.i === i ? 'text-indigo-700' : 'hover:text-slate-900'}`}>
                    {c.t}{orden?.i === i && (orden.asc ? <IoChevronUp /> : <IoChevronDown />)}
                  </button>
                </th>
              ))}
              {acciones && <th><span className="sr-only">Acciones</span></th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {vistas.map(r => (
              <tr key={clave(r)} onClick={onFila ? () => onFila(r) : undefined} tabIndex={onFila ? 0 : undefined}
                onKeyDown={onFila ? e => { if (e.key === 'Enter' && e.target === e.currentTarget) onFila(r); } : undefined}
                className={onFila ? 'cursor-pointer' : undefined}>
                {cols.map(c => (
                  <td key={c.t} className={`${c.cls || ''} ${c.oculta || ''}`}>{(c.c ? c.c(r) : c.v(r)) || '—'}</td>
                ))}
                {acciones && <td>{acciones(r)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
