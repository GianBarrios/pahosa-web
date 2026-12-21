'use client';
// Matriz anual de mantenimientos: una fila por equipo, una columna por mes.
import { useMemo, useState } from 'react';
import { IoChevronDown, IoChevronUp, IoWarning } from 'react-icons/io5';

export const MESES = ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'];
const MESES_LARGOS = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];

const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
const fechaCorta = iso => iso.split('-').reverse().join('/');

/** Días del mes de una lista de registros: "14", "03, 22" o, si son más, cuántos hay */
function dias(lista) {
  const d = [...new Set(lista.map(r => r.fecha.slice(8, 10)))].sort();
  return d.length <= 2 ? d.join(', ') : `×${lista.length}`;
}

function diasDesde(iso) {
  const [y, m, d] = iso.split('-').map(Number), hoy = new Date();
  return Math.round((Date.UTC(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()) - Date.UTC(y, m - 1, d)) / 86400000);
}
function haceCuanto(iso) {
  const n = diasDesde(iso);
  return n < 0 ? 'programado' : n === 0 ? 'hoy' : `hace ${plural(n, 'día', 'días')}`;
}

const CELDA     = 'flex-1 h-6 px-1 inline-flex items-center justify-center gap-1 rounded-sm border font-mono text-xs whitespace-nowrap';
const HECHO     = 'bg-indigo-50 border-indigo-200 text-indigo-800 hover:bg-indigo-100 hover:border-indigo-400';
const INC_ABIERTA = 'bg-red-600 border-red-600 text-white hover:bg-red-700';
const INC_CERRADA = 'bg-white border-red-300 text-red-700 hover:bg-red-50';
const ALTA      = 'bg-white border-emerald-400 text-emerald-800';

function Celda({ fila, mes, anio, futuro, onAbrir }) {
  const { regs, incs, valor } = fila.meses[mes];
  const cuando  = `${fila.label}, ${MESES_LARGOS[mes]} ${anio}`;
  const abierta = incs.some(i => i.estado === 'abierto');
  const textoRegs = plural(valor ?? regs.length, 'mantenimiento', 'mantenimientos');
  const textoIncs = plural(incs.length, 'incidencia', 'incidencias') + (abierta ? ', sin cerrar' : '');

  if (regs.length || incs.length) {
    return (
      <div className="flex gap-0.5">
        {regs.length > 0 && (
          <button type="button" onClick={() => onAbrir(fila, mes, false)} title={textoRegs} aria-label={`${cuando}: ${textoRegs}`} className={`${CELDA} ${HECHO}`}>
            {valor ?? dias(regs)}
          </button>
        )}
        {incs.length > 0 && (
          <button type="button" onClick={() => onAbrir(fila, mes, true)} title={textoIncs} aria-label={`${cuando}: ${textoIncs}`} className={`${CELDA} ${abierta ? INC_ABIERTA : INC_CERRADA}`}>
            <IoWarning aria-hidden="true" className="shrink-0" />{dias(incs)}
          </button>
        )}
      </div>
    );
  }
  if (fila.alta && anio * 12 + mes < fila.alta) return <div title="Antes de la instalación del equipo" className="h-6 rounded-sm antes-alta" />;
  if (fila.alta && anio * 12 + mes === fila.alta) return <div title="Mes de instalación del equipo" className={`${CELDA} w-full ${ALTA}`}>Alta</div>;
  return futuro ? null : <span title="Sin registro" className="text-slate-300">·</span>;
}

// El primer dato de contexto se ve desde pantallas medianas; el segundo, solo en las anchas
const clsDetalle = i => (i === 0 ? 'hidden lg:table-cell' : 'hidden 2xl:table-cell');

const ORDENES = { label: f => f.label, total: f => f.total, ultimo: f => f.ultimo || '' };

/**
 * filas: [{ id, label, detalles: [texto], meses: [{ regs, incs, valor? }], total, ultimo, alta }]
 *   valor: número a mostrar en vez del día. alta: mes de instalación como año × 12 + mes.
 * onAbrir(fila, mes, soloIncidencias)
 */
export default function Matriz({ filas, titulo, detalles, anio, onAbrir }) {
  const [orden, setOrden] = useState(null); // { k, asc }
  const vistas = useMemo(() => {
    if (!orden) return filas;
    const v = ORDENES[orden.k], signo = orden.asc ? 1 : -1;
    return [...filas].sort((a, b) => signo * String(v(a)).localeCompare(String(v(b)), 'es', { numeric: true }));
  }, [filas, orden]);
  const alternar = k => setOrden(o => (o?.k !== k ? { k, asc: true } : o.asc ? { k, asc: false } : null));

  const hoy = new Date(), mesHoy = hoy.getFullYear() * 12 + hoy.getMonth();
  const esHoy = m => anio * 12 + m === mesHoy;
  const totalMes = MESES.map((_, m) => filas.reduce((s, f) => s + (f.meses[m].valor ?? f.meses[m].regs.length), 0));

  const cabecera = (k, texto, cls) => (
    <th className={cls} aria-sort={orden?.k === k ? (orden.asc ? 'ascending' : 'descending') : undefined}>
      <button type="button" onClick={() => alternar(k)} title={`Ordenar por ${texto.toLowerCase()}`}
        className={`inline-flex items-center gap-1 ${orden?.k === k ? 'text-indigo-700' : 'hover:text-slate-900'}`}>
        {texto}{orden?.k === k && (orden.asc ? <IoChevronUp /> : <IoChevronDown />)}
      </button>
    </th>
  );

  return (
    <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
      <div className="overflow-x-auto">
        <table className="calendario w-full">
          <thead>
            <tr>
              {cabecera('label', titulo, 'fija')}
              {detalles.map((d, i) => <th key={d} className={clsDetalle(i)}>{d}</th>)}
              {MESES.map((m, i) => <th key={m} className={`mes ${esHoy(i) ? 'mes-actual' : ''}`} aria-current={esHoy(i) ? 'date' : undefined}>{m}</th>)}
              {cabecera('total', 'Total', 'num')}
              {cabecera('ultimo', 'Último', '')}
            </tr>
          </thead>
          <tbody>
            {vistas.map(f => (
              <tr key={f.id}>
                <th scope="row" className="fija" title={f.label}>{f.label}</th>
                {detalles.map((d, i) => <td key={d} className={`${clsDetalle(i)} detalle`} title={f.detalles[i]}>{f.detalles[i] || '—'}</td>)}
                {MESES.map((m, i) => (
                  <td key={m} className={`mes ${esHoy(i) ? 'mes-actual' : ''}`}>
                    <Celda fila={f} mes={i} anio={anio} futuro={anio * 12 + i >= mesHoy} onAbrir={onAbrir} />
                  </td>
                ))}
                <td className={`num font-mono ${f.total ? '' : 'text-amber-700'}`}>{f.total}</td>
                <td className="font-mono whitespace-nowrap" title={f.ultimo ? haceCuanto(f.ultimo) : undefined}>
                  {f.ultimo ? fechaCorta(f.ultimo) : <span className="text-slate-400">Nunca</span>}
                </td>
              </tr>
            ))}
          </tbody>
          {filas.length > 1 && (
            <tfoot>
              <tr>
                <th scope="row" className="fija">Total por mes</th>
                {detalles.map((d, i) => <td key={d} className={clsDetalle(i)} />)}
                {totalMes.map((n, i) => <td key={i} className={`mes font-mono ${esHoy(i) ? 'mes-actual' : ''}`}>{n}</td>)}
                <td className="num font-mono">{totalMes.reduce((a, b) => a + b, 0)}</td>
                <td />
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
}

/** Significado de cada celda */
export function Leyenda({ computadoras, aires }) {
  const item = (cls, muestra, texto) => (
    <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className={cls}>{muestra}</span>{texto}</span>
  );
  const caja = 'h-5 min-w-7 px-1 inline-flex items-center justify-center gap-0.5 rounded-sm border font-mono text-[11px]';
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-500">
      {item(`${caja} bg-indigo-50 border-indigo-200 text-indigo-800`, computadoras ? '5' : '14', computadoras ? 'Cantidad de mantenimientos' : 'Mantenimiento, día del mes')}
      {!computadoras && item(`${caja} bg-red-600 border-red-600 text-white`, <><IoWarning />14</>, 'Incidencia abierta')}
      {!computadoras && item(`${caja} bg-white border-red-300 text-red-700`, <><IoWarning />14</>, 'Incidencia cerrada')}
      {aires && item(`${caja} ${ALTA}`, 'Alta', 'Instalación')}
      {aires && item('h-5 w-7 rounded-sm antes-alta', '', 'Antes de instalar')}
    </div>
  );
}
