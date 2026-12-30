'use client';
// Barra de filtros del dashboard: período, formato y técnico.
const PERIODOS = [['hoy', 'Hoy'], ['semana', 'Semana'], ['mes', 'Mes'], ['anio', 'Año'], ['todo', 'Todo'], ['rango', 'Personalizado']];
const CAMPO = 'h-8 text-xs border border-slate-300 bg-white text-slate-700 rounded px-2';
export const SIN_FILTROS = { periodo: { tipo: 'mes' }, formato: '', tecnico: '' };

/** Botones de período y, si es personalizado, sus dos fechas. */
export function SelectorPeriodo({ periodo, onCambio }) {
  return (
    <>
      <div className="min-w-0 max-w-full">
        <span className="block mb-1 text-xs text-slate-500">Período</span>
        <div role="group" aria-label="Período" className="flex flex-wrap border border-slate-300 rounded overflow-hidden">
          {PERIODOS.map(([tipo, label]) => (
            <button key={tipo} type="button" aria-pressed={periodo.tipo === tipo} onClick={() => onCambio(tipo === 'rango' ? { tipo, desde: '', hasta: '' } : { tipo })}
              className={`px-2.5 h-[30px] text-xs border-r border-slate-300 last:border-r-0 ${periodo.tipo === tipo ? 'bg-indigo-600 text-white' : 'bg-white text-slate-700 hover:bg-slate-100'}`}>
              {label}
            </button>
          ))}
        </div>
      </div>
      {periodo.tipo === 'rango' && ['desde', 'hasta'].map(k => (
        <label key={k} className="text-xs text-slate-500">
          <span className="block mb-1">{k === 'desde' ? 'Desde' : 'Hasta'}</span>
          <input type="date" value={periodo[k]} min={k === 'hasta' ? periodo.desde : undefined} max={k === 'desde' ? periodo.hasta : undefined}
            onChange={e => onCambio({ ...periodo, [k]: e.target.value })} className={CAMPO} />
        </label>
      ))}
    </>
  );
}

/* formatos: [{ grupo, tabla, label }]; tecnicos: [{ id, nombre }] */
export function BarraFiltros({ filtros, onCambio, formatos, tecnicos }) {
  const { periodo, formato, tecnico } = filtros;
  const cambiar = c => onCambio({ ...filtros, ...c });
  const grupos  = [...new Set(formatos.map(f => f.grupo))];
  const limpio  = periodo.tipo === 'mes' && !formato && !tecnico;
  return (
    <div role="search" aria-label="Filtros del dashboard" className="bg-white border border-slate-200 rounded-2xl px-4 py-3 flex flex-wrap items-end gap-x-4 gap-y-3">
      <SelectorPeriodo periodo={periodo} onCambio={p => cambiar({ periodo: p })} />
      <label className="text-xs text-slate-500 flex-1 min-w-[150px] max-w-[260px]">
        <span className="block mb-1">Formato</span>
        <select value={formato} onChange={e => cambiar({ formato: e.target.value })} className={`${CAMPO} w-full`}>
          <option value="">Todos</option>
          {grupos.map(g => (
            <optgroup key={g} label={g}>
              {formatos.filter(f => f.grupo === g).map(f => <option key={f.tabla} value={f.tabla}>{f.label}</option>)}
            </optgroup>
          ))}
        </select>
      </label>
      {(tecnicos.length > 1 || tecnico) && (
        <label className="text-xs text-slate-500 flex-1 min-w-[150px] max-w-[260px]">
          <span className="block mb-1">Técnico</span>
          <select value={tecnico} onChange={e => cambiar({ tecnico: e.target.value })} className={`${CAMPO} w-full`}>
            <option value="">Todos</option>
            {tecnicos.map(t => <option key={t.id} value={t.id}>{t.nombre}</option>)}
          </select>
        </label>
      )}
      {!limpio && <button type="button" onClick={() => onCambio(SIN_FILTROS)} className="h-8 text-xs text-indigo-600 hover:underline">Quitar filtros</button>}
    </div>
  );
}
