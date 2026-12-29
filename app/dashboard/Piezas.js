// Piezas que comparten las secciones del dashboard.

export function Panel({ titulo, detalle, derecha, children }) {
  return (
    <section className="bg-white border border-slate-200 rounded-2xl min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-3 py-2 border-b border-slate-200">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">{titulo}</h2>
          {detalle && <p className="text-xs text-slate-500">{detalle}</p>}
        </div>
        {derecha}
      </div>
      <div className="p-3">{children}</div>
    </section>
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
