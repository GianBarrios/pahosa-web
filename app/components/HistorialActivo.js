'use client';
// Relación de un equipo del inventario con sus documentos. Usa supabase/conexion_inventario.sql.
import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { Estado } from './Consola';

export const claveActivo = codigo => String(codigo ?? '').trim().toUpperCase();

/** Préstamos sin devolver, por código de activo: { [clave]: préstamo } */
export async function prestamosVigentes() {
  const { data } = await supabase.from('prestamos_equipo')
    .select('id,codigo_activo,nombre_colaborador,fecha_devolucion').eq('estado', 'Prestado').not('codigo_activo', 'is', null);
  return Object.fromEntries((data || []).map(p => [claveActivo(p.codigo_activo), p]));
}

/** Bajas, entregas, traslados, préstamos y activaciones de Office de un activo */
export default function HistorialActivo({ codigo }) {
  const [docs,  setDocs]  = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let vigente = true;
    setDocs(null); setError('');
    supabase.rpc('historial_activo', { codigo }).then(({ data, error: err }) => {
      if (!vigente) return;
      if (err) setError(`No se pudo cargar el historial: ${err.message}`);
      else setDocs(data || []);
    });
    return () => { vigente = false; };
  }, [codigo]);

  if (error) return <p role="alert" className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">{error}</p>;
  if (!docs) return <p className="text-xs text-slate-500">Cargando historial...</p>;
  if (!docs.length) return <p className="text-xs text-slate-500">Sin documentos registrados con este código.</p>;
  return (
    <ul className="border border-slate-200 rounded-xl divide-y divide-slate-100">
      {docs.map(d => (
        <li key={`${d.tipo}-${d.id}`} className="px-3 py-2 text-xs">
          <div className="flex items-center justify-between gap-3">
            <span className="font-medium text-slate-900">{d.tipo}</span>
            <span className="font-mono text-slate-500">{new Date(d.fecha).toLocaleDateString('es-GT', { day: '2-digit', month: '2-digit', year: 'numeric' })}</span>
          </div>
          <div className="flex items-start justify-between gap-3 mt-0.5 text-slate-600">
            <span className="min-w-0 break-words">{d.detalle}</span>
            {d.estado && <Estado valor={d.estado} />}
          </div>
        </li>
      ))}
    </ul>
  );
}
