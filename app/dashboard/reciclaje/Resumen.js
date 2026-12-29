'use client';
import { useMemo, useState } from 'react';
import { IoCopyOutline, IoDownloadOutline } from 'react-icons/io5';
import { BTN_PRI, BTN_SEC, CabeceraModal } from '../../components/Ventana';
import { resumirActas, textoResumen, totalDe } from '../../../lib/resumenReciclaje';

/** Cuántos equipos de cada tipo llevan las actas recibidas. Sin elegir insumos, cuenta todos. */
export default function Resumen({ actas, onCerrar }) {
  const [elegidos, setElegidos] = useState([]);
  const [aviso, setAviso] = useState('');
  const grupos = useMemo(() => resumirActas(actas), [actas]);
  const usados = elegidos.length ? grupos.filter(g => elegidos.includes(g.tipo)) : grupos;
  const alternar = tipo => { setAviso(''); setElegidos(l => (l.includes(tipo) ? l.filter(t => t !== tipo) : [...l, tipo])); };

  async function copiar() {
    try {
      await navigator.clipboard.writeText(textoResumen(usados, actas.length));
      setAviso('Resumen copiado');
    } catch {
      setAviso('No se pudo copiar. Descarga el Excel.');
    }
  }

  async function descargar() {
    const XLSX = await import('xlsx');
    const libro = XLSX.utils.book_new();
    const resumen = XLSX.utils.aoa_to_sheet([['Insumo', 'Cantidad'], ...usados.map(g => [g.tipo, g.cantidad]), ['TOTAL', totalDe(usados)]]);
    resumen['!cols'] = [{ wch: 40 }, { wch: 10 }];
    const detalle = XLSX.utils.aoa_to_sheet([
      ['Insumo', 'Cantidad', 'U/M', 'Descripción', 'Código', 'No. de serie', 'Acta', 'Fecha', 'Empresa'],
      ...usados.flatMap(g => g.equipos.map(e => [g.tipo, e.cantidad, e.um, e.descripcion, e.codigo, e.noSerie, e.acta, e.fecha, e.empresa])),
    ]);
    detalle['!cols'] = [26, 10, 8, 44, 14, 22, 8, 12, 32].map(wch => ({ wch }));
    XLSX.utils.book_append_sheet(libro, resumen, 'Resumen');
    XLSX.utils.book_append_sheet(libro, detalle, 'Detalle');
    XLSX.writeFile(libro, `RESUMEN_RECICLAJE_${new Date().toLocaleDateString('en-CA')}.xlsx`);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" role="dialog" aria-modal="true" aria-label="Resumen de lo enviado"
      onKeyDown={e => { if (e.key === 'Escape') onCerrar(); }}>
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-xl max-h-[90vh] flex flex-col">
        <CabeceraModal titulo="Resumen de lo enviado" detalle={`${actas.length} ${actas.length === 1 ? 'acta' : 'actas'}`} onCerrar={onCerrar} />
        <div className="flex items-center justify-between gap-3 px-6 py-2.5 border-b border-slate-200 text-xs text-slate-600">
          <span>Marca uno o varios insumos para contar solo esos.</span>
          {elegidos.length > 0 && <button type="button" onClick={() => setElegidos([])} className="text-indigo-600 hover:underline shrink-0">Quitar selección</button>}
        </div>

        <div className="overflow-y-auto flex-1 px-6 py-2 divide-y divide-slate-100">
          {grupos.length === 0 && <p className="text-sm text-slate-500 py-6 text-center">Estas actas no tienen equipos.</p>}
          {grupos.map(g => {
            const activo = elegidos.includes(g.tipo);
            return (
              <div key={g.tipo} className="py-2">
                <label className="flex items-center gap-3 cursor-pointer">
                  <input type="checkbox" checked={activo} onChange={() => alternar(g.tipo)} className="w-4 h-4 shrink-0 accent-indigo-600" />
                  <span className={`flex-1 min-w-0 break-words text-sm ${elegidos.length && !activo ? 'text-slate-500' : 'text-slate-900 font-medium'}`}>{g.tipo}</span>
                  <span className={`font-mono text-sm ${elegidos.length && !activo ? 'text-slate-500' : 'text-slate-900 font-medium'}`}>{g.cantidad}</span>
                </label>
                {activo && (
                  <ul className="ml-7 mt-1.5 space-y-1">
                    {g.detalle.map(d => (
                      <li key={d.descripcion} className="flex justify-between gap-3 text-xs text-slate-600">
                        <span className="min-w-0 break-words">{d.descripcion}</span><span className="font-mono">{Math.round(d.cantidad * 100) / 100}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>

        <div className="border-t border-slate-200 px-6 py-3 space-y-3">
          <div className="flex items-baseline justify-between">
            <span className="text-sm text-slate-600">{elegidos.length ? `Total de ${elegidos.length} ${elegidos.length === 1 ? 'insumo' : 'insumos'}` : 'Total enviado'}</span>
            <span className="text-xl font-medium text-slate-900 tabular-nums">{totalDe(usados)}</span>
          </div>
          <div className="flex items-center justify-end gap-2 flex-wrap">
            <span role="status" className="text-xs text-slate-600 mr-auto">{aviso}</span>
            <button type="button" onClick={copiar} disabled={!usados.length} className={BTN_SEC}><IoCopyOutline /> Copiar</button>
            <button type="button" onClick={descargar} disabled={!usados.length} className={BTN_PRI}><IoDownloadOutline /> Descargar Excel</button>
          </div>
        </div>
      </div>
    </div>
  );
}
