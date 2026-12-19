'use client';
// Lista desplegable con buscador, dibujada en la página (no usa el <select> del sistema).
// opciones: [{ value, label }]
import { useEffect, useId, useRef, useState } from 'react';
import { IoCheckmarkOutline, IoChevronDownOutline, IoSearchOutline } from 'react-icons/io5';

const normal = t => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export default function Desplegable({ label, value, onChange, opciones, placeholder = 'Seleccionar' }) {
  const id = useId();
  const [abierto, setAbierto] = useState(false);
  const [filtro,  setFiltro]  = useState('');
  const [foco,    setFoco]    = useState(0);
  const caja  = useRef(null);
  const boton = useRef(null);
  const lista = useRef(null);

  const actual    = opciones.find(o => o.value === value);
  const filtradas = opciones.filter(o => normal(o.label).includes(normal(filtro.trim())));

  useEffect(() => {
    if (!abierto) return;
    const fuera = e => { if (!caja.current?.contains(e.target)) setAbierto(false); };
    document.addEventListener('pointerdown', fuera);
    return () => document.removeEventListener('pointerdown', fuera);
  }, [abierto]);

  // Mantiene a la vista la opción resaltada
  useEffect(() => {
    if (abierto) lista.current?.children[foco]?.scrollIntoView({ block: 'nearest' });
  }, [abierto, foco]);

  function abrir() {
    setFiltro('');
    setFoco(Math.max(0, opciones.findIndex(o => o.value === value)));
    setAbierto(true);
  }

  function cerrar() {
    setAbierto(false);
    boton.current?.focus();
  }

  function elegir(o) {
    onChange(o.value);
    cerrar();
  }

  function teclas(e) {
    if (e.key === 'ArrowDown')    { e.preventDefault(); setFoco(f => Math.min(f + 1, filtradas.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setFoco(f => Math.max(f - 1, 0)); }
    // Enter elige la opción; no debe enviar el formulario
    else if (e.key === 'Enter')   { e.preventDefault(); if (filtradas[foco]) elegir(filtradas[foco]); }
    else if (e.key === 'Escape')  { e.preventDefault(); cerrar(); }
    else if (e.key === 'Tab')     setAbierto(false);
  }

  return (
    <div ref={caja} className="relative">
      <span id={`${id}-l`} className="block text-sm font-medium text-slate-700 mb-1.5">{label}</span>
      <button ref={boton} type="button" id={`${id}-b`} onClick={() => (abierto ? setAbierto(false) : abrir())}
        onKeyDown={e => { if (!abierto && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); abrir(); } }}
        aria-haspopup="listbox" aria-expanded={abierto} aria-labelledby={`${id}-l ${id}-b`}
        className={`w-full flex items-center gap-2 px-3 py-1.5 border rounded-xl text-sm text-left bg-white ${abierto ? 'border-indigo-600' : 'border-slate-300 hover:border-slate-400'}`}>
        <span className={`flex-1 truncate ${actual ? 'text-slate-900' : 'text-slate-400'}`}>{actual?.label || placeholder}</span>
        <IoChevronDownOutline aria-hidden="true" className={`shrink-0 text-slate-500 ${abierto ? 'rotate-180' : ''}`} />
      </button>

      {abierto && (
        <div className="absolute z-20 left-0 right-0 top-full mt-1 bg-white border border-slate-300 rounded-xl shadow-lg overflow-hidden">
          <div className="flex items-center gap-2 px-3 border-b border-slate-200">
            <IoSearchOutline aria-hidden="true" className="shrink-0 text-slate-400" />
            <input type="text" autoFocus value={filtro} onKeyDown={teclas}
              onChange={e => { setFiltro(e.target.value); setFoco(0); }}
              placeholder="Buscar..." autoComplete="off" aria-label={`Buscar: ${label}`}
              role="combobox" aria-expanded="true" aria-controls={`${id}-o`}
              aria-activedescendant={filtradas[foco] ? `${id}-${foco}` : undefined}
              className="flex-1 min-w-0 py-2 text-sm text-slate-900 placeholder-slate-400 bg-transparent focus:outline-none" style={{ boxShadow: 'none' }} />
          </div>
          <ul ref={lista} id={`${id}-o`} role="listbox" aria-labelledby={`${id}-l`} className="max-h-52 overflow-y-auto py-1">
            {filtradas.map((o, i) => {
              const elegida = o.value === value;
              return (
                <li key={o.label} id={`${id}-${i}`} role="option" aria-selected={elegida}
                  onClick={() => elegir(o)} onMouseMove={() => setFoco(i)}
                  className={`flex items-center gap-2 px-3 py-1.5 text-sm cursor-pointer ${i === foco ? 'bg-slate-100' : ''} ${elegida ? 'text-indigo-700 font-medium' : 'text-slate-700'}`}>
                  <span className="flex-1 truncate">{o.label}</span>
                  {elegida && <IoCheckmarkOutline aria-hidden="true" className="shrink-0" />}
                </li>
              );
            })}
          </ul>
          {!filtradas.length && <p className="px-3 pb-3 text-sm text-slate-500">Sin resultados</p>}
        </div>
      )}
    </div>
  );
}
