'use client';
import { useEffect, useState, useCallback } from 'react';
import { supabase } from '../../../lib/supabase';

function Spinner() {
  return (
    <div className="flex justify-center py-10">
      <svg className="w-6 h-6 animate-spin text-slate-500" viewBox="0 0 24 24" fill="none">
        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
      </svg>
    </div>
  );
}

/* ── Gestor de catálogo genérico (lista simple: agregar / eliminar) ────────── */
function GestorCatalogo({ tabla, titulo, descripcion, emoji, color, placeholder }) {
  const [items,     setItems]     = useState([]);
  const [cargando,  setCargando]  = useState(true);
  const [nuevo,     setNuevo]     = useState('');
  const [guardando, setGuardando] = useState(false);
  const [error,     setError]     = useState('');

  const cargar = useCallback(async () => {
    setCargando(true);
    const { data } = await supabase.from(tabla).select('*').order('nombre', { ascending: true });
    setItems(data || []);
    setCargando(false);
  }, [tabla]);

  useEffect(() => { cargar(); }, [cargar]);

  async function agregar(e) {
    e.preventDefault();
    const nombre = nuevo.trim().toUpperCase();
    if (!nombre) return;
    if (items.some(i => i.nombre === nombre)) { setError('Ya existe en la lista.'); return; }
    setGuardando(true); setError('');
    try {
      const { error: err } = await supabase.from(tabla).insert({ nombre });
      if (err) throw err;
      setNuevo('');
      cargar();
    } catch (err) { setError(err.message); }
    finally { setGuardando(false); }
  }

  async function eliminar(id) {
    if (!confirm('¿Eliminar este elemento de la lista?')) return;
    await supabase.from(tabla).delete().eq('id', id);
    cargar();
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="h-1.5" style={{ background: color }} />
      <div className="p-5">
        <div className="flex items-center gap-2.5 mb-1">
          <span className="w-9 h-9 rounded-xl flex items-center justify-center text-lg shrink-0" style={{ background: `${color}22` }}>{emoji}</span>
          <div>
            <h2 className="text-sm font-bold text-slate-800">{titulo}</h2>
            <p className="text-xs text-slate-400">{descripcion}</p>
          </div>
        </div>

        <form onSubmit={agregar} className="flex gap-2 mt-4">
          <input type="text" value={nuevo} onChange={e => setNuevo(e.target.value.toUpperCase())}
            placeholder={placeholder}
            className="flex-1 border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm bg-white focus:outline-none" />
          <button type="submit" disabled={guardando}
            className="px-4 py-2.5 rounded-xl text-sm font-bold text-white shrink-0 disabled:opacity-50"
            style={{ background: color }}>
            ＋ Agregar
          </button>
        </form>
        {error && <p className="text-red-600 text-xs bg-red-50 border border-red-200 rounded-xl px-3 py-2 mt-2">{error}</p>}

        <div className="mt-4">
          {cargando ? <Spinner /> : items.length === 0 ? (
            <p className="text-sm text-slate-400 italic py-4 text-center">Sin elementos registrados</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {items.map(i => (
                <span key={i.id}
                  className="inline-flex items-center gap-2 pl-3 pr-1.5 py-1.5 rounded-full text-xs font-bold border"
                  style={{ color, borderColor: `${color}55`, background: `${color}15` }}>
                  {i.nombre}
                  <button type="button" onClick={() => eliminar(i.id)}
                    className="w-4 h-4 rounded-full flex items-center justify-center text-sm leading-none opacity-60 hover:opacity-100 hover:bg-black/10 font-black">×</button>
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function ConfiguracionPage() {
  return (
    <div className="p-4 sm:p-6 space-y-4 bg-slate-50 min-h-full">
      <div>
        <h1 className="text-xl font-black text-slate-800">⚙️ Configuración</h1>
        <p className="text-xs text-slate-400 mt-0.5">Ajustes generales del sistema</p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <GestorCatalogo
          tabla="areas_atencion"
          titulo="Áreas de atención"
          descripcion="Disponibles para seleccionar en los demás módulos"
          emoji="🗂️"
          color="#4F46E5"
          placeholder="Ej: SISTEMAS, REDES, SOPORTE..."
        />
        <GestorCatalogo
          tabla="ubicaciones_finca"
          titulo="Ubicaciones de finca"
          descripcion="Fincas o localidades que cubre el equipo"
          emoji="📍"
          color="#059669"
          placeholder="Ej: FINCA SAN JUAN..."
        />
      </div>
    </div>
  );
}
