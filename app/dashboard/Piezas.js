'use client';
// Piezas que comparten las secciones del dashboard.
import { useState } from 'react';
import { TONOS } from '../components/Consola';

export function Panel({ titulo, detalle, derecha, className = '', children }) {
  return (
    <section className={`bg-white border border-slate-200 rounded-2xl min-w-0 flex flex-col ${className}`}>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 pt-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">{titulo}</h2>
          {detalle && <p className="text-xs text-slate-500">{detalle}</p>}
        </div>
        {derecha}
      </div>
      <div className="px-4 pt-3 pb-4 flex-1 min-h-0">{children}</div>
    </section>
  );
}

export function Seccion({ titulo, detalle, children }) {
  return (
    <section className="space-y-3 pt-2">
      <div className="flex flex-wrap items-baseline gap-x-3">
        <h2 className="text-base font-semibold text-slate-900">{titulo}</h2>
        {detalle && <p className="text-xs text-slate-500">{detalle}</p>}
      </div>
      {children}
    </section>
  );
}

export const Vacio = ({ children }) => <p className="py-10 text-center text-xs text-slate-500">{children}</p>;

/* Indicador. previo: { n, texto } del período con el que se compara */
export function Indicador({ titulo, valor, n, nota, pie, previo, tono, onClick }) {
  const Caja = onClick ? 'button' : 'div';
  const dif = previo ? n - previo.n : 0;
  const cambio = !previo ? pie
    : dif === 0 ? `Sin cambio vs. ${previo.texto}`
    : previo.n === 0 ? `${previo.texto[0].toUpperCase()}${previo.texto.slice(1)}: 0`
    : `${dif > 0 ? '▲' : '▼'} ${Math.abs(Math.round((dif / previo.n) * 100))}% vs. ${previo.texto}`;
  return (
    <Caja type={onClick ? 'button' : undefined} onClick={onClick}
      className={`bg-white border border-slate-200 rounded-2xl px-4 py-3 text-left min-w-0 flex flex-col justify-start ${onClick ? 'hover:border-indigo-400' : ''}`}>
      <span className="flex items-center gap-1.5 text-xs text-slate-500">
        {tono && <span aria-hidden="true" className="w-2 h-2 rounded-full shrink-0" style={{ background: TONOS[tono] }} />}{titulo}
      </span>
      <span className="block text-[28px] leading-9 font-semibold text-slate-900">{valor}</span>
      <span className="block text-xs text-slate-600">{nota}</span>
      {cambio && <span className="block text-xs text-slate-500">{cambio}</span>}
    </Caja>
  );
}

/* Barras horizontales. items: [{ id, label, n, aviso?, tono? }]. Con onElegir cada barra sirve de filtro. */
export function Barras({ items, elegido, onElegir, visibles = 8, vacio = 'Sin registros en el período' }) {
  const [todas, setTodas] = useState(false);
  const max   = Math.max(...items.map(i => i.n), 1);
  const lista = todas ? items : items.filter((i, k) => k < visibles || i.id === elegido);
  const resto = items.length - visibles;
  if (!items.length) return <Vacio>{vacio}</Vacio>;
  const Fila = onElegir ? 'button' : 'div';
  return (
    <div className="-mx-2">
      {lista.map(i => (
        <Fila key={i.id} type={onElegir ? 'button' : undefined} onClick={onElegir && (() => onElegir(i.id === elegido ? '' : i.id))}
          aria-pressed={onElegir ? i.id === elegido : undefined} title={onElegir && (i.id === elegido ? 'Quitar este filtro' : `Filtrar por ${i.label}`)}
          className={`block w-full text-left px-2 py-1.5 rounded ${i.id === elegido ? 'bg-indigo-50' : ''} ${onElegir ? 'hover:bg-slate-100' : ''} ${elegido && i.id !== elegido ? 'opacity-50' : ''}`}>
          <span className="flex items-baseline justify-between gap-3 text-xs">
            <span className="truncate text-slate-700">{i.label}</span>
            <span className="shrink-0 text-slate-500">{i.aviso && <span className="mr-2">{i.aviso}</span>}<span className="font-mono text-slate-900">{i.n}</span></span>
          </span>
          <span className="block mt-1 h-2 rounded-r bg-slate-100">
            <span className="block h-full rounded-r" style={{ width: `${(i.n / max) * 100}%`, background: i.tono ? TONOS[i.tono] : '#2a78d6' }} />
          </span>
        </Fila>
      ))}
      {resto > 0 && (
        <button type="button" onClick={() => setTodas(v => !v)} className="mt-1 px-2 text-xs text-indigo-600 hover:underline">
          {todas ? 'Ver menos' : `Ver ${resto} más`}
        </button>
      )}
    </div>
  );
}

/* Dona de estados. partes: [{ label, n, tono }]; centro: el dato principal */
export function Dona({ partes, centro, nota }) {
  const [activa, setActiva] = useState(null);
  const total = partes.reduce((s, p) => s + p.n, 0);
  const R = 58, largo = 2 * Math.PI * R;
  const conDatos = partes.filter(p => p.n > 0);
  const hueco = conDatos.length > 1 ? 3 : 0;
  let acumulado = 0;
  const vista = conDatos.find(p => p.label === activa);
  return (
    <div className="flex flex-col items-center gap-4">
      <div className="relative w-40 h-40">
        <svg viewBox="0 0 160 160" className="w-full h-full -rotate-90" role="img" aria-label={partes.map(p => `${p.label}: ${p.n}`).join(', ')}>
          {total === 0 && <circle cx="80" cy="80" r={R} fill="none" stroke="#eceef2" strokeWidth="20" />}
          {conDatos.map(p => {
            const tramo = (p.n / total) * largo, inicio = acumulado;
            acumulado += tramo;
            return (
              <circle key={p.label} cx="80" cy="80" r={R} fill="none" stroke={TONOS[p.tono]} strokeWidth={activa === p.label ? 24 : 20}
                strokeDasharray={`${Math.max(tramo - hueco, 1)} ${largo}`} strokeDashoffset={-inicio}
                onMouseEnter={() => setActiva(p.label)} onMouseLeave={() => setActiva(null)} />
            );
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
          <span className="text-2xl font-semibold text-slate-900">{vista ? vista.n : centro}</span>
          <span className="text-xs text-slate-500">{vista ? vista.label.toLowerCase() : nota}</span>
        </div>
      </div>
      <ul className="w-full space-y-1.5 text-xs">
        {partes.map(p => (
          <li key={p.label} onMouseEnter={() => setActiva(p.label)} onMouseLeave={() => setActiva(null)} className="flex items-center gap-2 text-slate-700">
            <span aria-hidden="true" className="w-2 h-2 rounded-full shrink-0" style={{ background: TONOS[p.tono] }} />{p.label}
            <span className="ml-auto font-mono text-slate-900">{p.n}</span>
            <span className="w-9 text-right text-slate-500">{total ? Math.round((p.n / total) * 100) : 0}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* Fila de las listas de pendientes */
export const FILA_LISTA = 'block w-full text-left px-3 py-2 hover:bg-indigo-50';
export function ContenidoFila({ titulo, dato, detalle, aviso, estado }) {
  return (
    <>
      <span className="flex items-baseline justify-between gap-2">
        <span className="text-xs font-medium text-slate-900 truncate">{titulo}</span>
        {dato && <span className="font-mono text-[11px] text-slate-500 shrink-0">{dato}</span>}
      </span>
      <span className="flex items-baseline justify-between gap-2 text-xs text-slate-500">
        <span className="truncate">{detalle}</span>
        {aviso && <span className="text-red-700 shrink-0">{aviso}</span>}
        {estado && <span className="shrink-0">{estado}</span>}
      </span>
    </>
  );
}
