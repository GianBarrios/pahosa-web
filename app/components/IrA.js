'use client';
// Buscador de módulos: Ctrl + K (o ⌘ K) abre la lista, escribir filtra y Enter entra.
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { IoSearchOutline } from 'react-icons/io5';

const plano = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export default function IrA({ modulos }) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [texto, setTexto]     = useState('');
  const [indice, setIndice]   = useState(0);
  const campo = useRef(null);

  const abrir  = () => { setTexto(''); setIndice(0); setAbierto(true); };
  const cerrar = () => setAbierto(false);

  useEffect(() => {
    const tecla = e => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); abrir(); }
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, []);
  useEffect(() => { if (abierto) campo.current?.focus(); }, [abierto]);

  const lista = modulos.filter(m => plano(`${m.grupo || ''} ${m.label}`).includes(plano(texto.trim())));
  const ir = m => { if (!m) return; cerrar(); router.push(m.href); };

  function teclas(e) {
    if (e.key === 'Escape')         cerrar();
    else if (e.key === 'ArrowDown') { e.preventDefault(); setIndice(i => Math.min(i + 1, lista.length - 1)); }
    else if (e.key === 'ArrowUp')   { e.preventDefault(); setIndice(i => Math.max(i - 1, 0)); }
    else if (e.key === 'Enter')     { e.preventDefault(); ir(lista[indice]); }
  }

  return (
    <>
      <button type="button" onClick={abrir}
        className="flex items-center gap-2 w-60 h-7 px-2 rounded border border-slate-300 bg-white text-xs text-slate-500 hover:border-slate-400">
        <IoSearchOutline className="text-sm" /> Ir a un módulo
        <kbd className="ml-auto font-mono text-[11px] text-slate-500 border border-slate-200 bg-slate-50 rounded-sm px-1">Ctrl K</kbd>
      </button>
      {abierto && (
        <div className="fixed inset-0 z-[60] bg-slate-950/40 flex justify-center items-start pt-[12vh] px-4" onClick={cerrar}>
          <div role="dialog" aria-label="Ir a un módulo" onClick={e => e.stopPropagation()} onKeyDown={teclas}
            className="modal-enter w-full max-w-lg bg-white border border-slate-300 rounded-2xl shadow-2xl overflow-hidden">
            <div className="flex items-center gap-2 px-3 border-b border-slate-200">
              <IoSearchOutline className="text-slate-500" />
              <input ref={campo} value={texto} onChange={e => { setTexto(e.target.value); setIndice(0); }}
                aria-label="Nombre del módulo" placeholder="Escribe el nombre del módulo"
                className="flex-1 h-11 text-sm placeholder-slate-400" style={{ boxShadow: 'none' }} />
            </div>
            <ul className="max-h-80 overflow-y-auto py-1">
              {lista.map((m, i) => (
                <li key={m.href}>
                  <button type="button" onClick={() => ir(m)} onMouseEnter={() => setIndice(i)}
                    className={`w-full flex items-center gap-2.5 px-3 h-8 text-sm text-left ${i === indice ? 'bg-indigo-50 text-indigo-900' : 'text-slate-700'}`}>
                    <span className="text-slate-500 shrink-0"><m.Ico cls="w-4 h-4" /></span> {m.label}
                    {m.grupo && <span className="ml-auto text-xs text-slate-500">{m.grupo}</span>}
                  </button>
                </li>
              ))}
              {lista.length === 0 && <li className="px-3 py-3 text-sm text-slate-500">Ningún módulo coincide con “{texto}”.</li>}
            </ul>
          </div>
        </div>
      )}
    </>
  );
}
