'use client';
// Piezas de las ventanas de detalle y formulario de Eliminación y Escalamientos.
import { IoCloseOutline } from 'react-icons/io5';

export const BTN_SEC = 'flex items-center justify-center gap-1.5 border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-sm font-medium px-3 py-1.5 rounded-xl disabled:opacity-50';
export const BTN_PRI = 'flex items-center justify-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold px-3 py-1.5 rounded-xl disabled:opacity-60';
export const BTN_BORRAR = 'flex items-center justify-center gap-1.5 border border-red-200 bg-white text-red-700 hover:bg-red-50 text-sm font-medium px-3 py-1.5 rounded-xl disabled:opacity-50';

export function Dato({ l, v, ancho, mono }) {
  return (
    <div className={`bg-slate-50 rounded-xl p-3 min-w-0 ${ancho ? 'col-span-2' : ''}`}>
      <dt className="text-xs text-slate-500 mb-0.5">{l}</dt>
      <dd className={`text-sm font-medium text-slate-800 whitespace-pre-line break-words ${mono ? 'font-mono' : ''}`}>{v || '—'}</dd>
    </div>
  );
}

export function CabeceraModal({ titulo, detalle, onCerrar }) {
  return (
    <div className="flex items-center justify-between px-6 py-4 bg-slate-900 rounded-t-2xl">
      <div>
        <h2 className="text-base font-bold text-white">{titulo}</h2>
        {detalle && <p className="text-xs text-slate-300">{detalle}</p>}
      </div>
      <button type="button" onClick={onCerrar} aria-label="Cerrar"
        className="w-8 h-8 rounded-lg flex items-center justify-center text-xl text-slate-300 hover:text-white hover:bg-white/10">
        <IoCloseOutline />
      </button>
    </div>
  );
}

/** Pestañas numeradas de un formulario por pasos. pasos: [{ key, label }] */
export function Pasos({ pasos, actual, onIr }) {
  return (
    <div className="flex overflow-x-auto border-b border-slate-200 bg-slate-50 px-2 shrink-0">
      {pasos.map((p, i) => (
        <button key={p.key} type="button" onClick={() => onIr(p.key)} aria-current={actual === p.key ? 'step' : undefined}
          className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium shrink-0 border-b-2 ${actual === p.key ? 'text-indigo-700 border-indigo-600' : 'text-slate-500 hover:text-slate-700 border-transparent'}`}>
          <span className={`w-5 h-5 rounded-full text-[11px] flex items-center justify-center ${actual === p.key ? 'bg-indigo-600 text-white' : 'bg-slate-300 text-slate-600'}`}>{i + 1}</span>
          {p.label}
        </button>
      ))}
    </div>
  );
}
