'use client';
// Lista de Configuración con varios datos por registro (Empresas, Proveedores, Artículos): agregar, editar y eliminar.
import { useCallback, useEffect, useState } from 'react';
import { IoAddOutline, IoSearchOutline } from 'react-icons/io5';
import { supabase } from '../../../lib/supabase';
import { AccionesFila, Tabla } from '../../components/Consola';
import { BTN_PRI, BTN_SEC } from '../../components/Ventana';

export const CLS_CAMPO = 'border border-slate-300 rounded-xl px-3 py-1.5 text-sm bg-white text-slate-700 placeholder-slate-400 focus:border-indigo-500 focus:outline-none';

export function Aviso({ children }) {
  return <p role="alert" className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">{children}</p>;
}

export function Vacio({ titulo, detalle }) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl px-4 py-10 text-center">
      <p className="text-sm font-medium text-slate-800">{titulo}</p>
      <p className="text-xs text-slate-500 mt-1">{detalle}</p>
    </div>
  );
}

export function TituloSeccion({ titulo, detalle }) {
  return (
    <div>
      <h2 className="text-sm font-semibold text-slate-900">{titulo}</h2>
      <p className="text-xs text-slate-500">{detalle}</p>
    </div>
  );
}

/** Registros de `tabla` ordenados por `orden`. `filas` es null mientras carga o si falló. */
export function useCatalogo(tabla, orden) {
  const [filas, setFilas] = useState(null);
  const [error, setError] = useState('');
  const cargar = useCallback(async () => {
    const { data, error: err } = await supabase.from(tabla).select('*').order(orden, { ascending: true });
    setError(err ? `No se pudo cargar la lista: ${err.message}` : '');
    if (!err) setFilas([...(data || [])].sort((a, b) => (a[orden] || '').localeCompare(b[orden] || '', 'es', { numeric: true })));
  }, [tabla, orden]);
  useEffect(() => { cargar(); }, [cargar]);
  return { tabla, filas, error, cargar };
}

/**
 * campos: [{ key, label, opcional?, soloNumeros?, unico?, opciones?, elegir?, ancho?, cls?, celda? }]
 * El campo `unico` no se puede repetir en la lista. Con `opciones` se elige de ellas; la primera es la inicial,
 * salvo con `elegir`, que obliga a escoger una.
 */
export default function Catalogo({ titulo, detalle, catalogo, campos, vacio }) {
  const { tabla, filas, error: errCarga, cargar } = catalogo;
  const enBlanco = Object.fromEntries(campos.map(c => [c.key, (!c.elegir && c.opciones?.[0]) || '']));
  const [form,      setForm]      = useState(enBlanco);
  const [editando,  setEditando]  = useState(null); // id
  const [guardando, setGuardando] = useState(false);
  const [error,     setError]     = useState('');
  const [busqueda,  setBusqueda]  = useState('');

  const cols = campos.map(c => ({ t: c.label, v: r => r[c.key] || '', c: c.celda, cls: c.cls }));
  const q = busqueda.trim().toLowerCase();
  const visibles = (filas || []).filter(r => !q || campos.some(c => String(r[c.key] || '').toLowerCase().includes(q)));
  const completo = campos.every(c => c.opcional || form[c.key].trim());

  function limpiar() { setForm(enBlanco); setEditando(null); setError(''); }

  function editar(r) {
    setForm(Object.fromEntries(campos.map(c => [c.key, r[c.key] || enBlanco[c.key]])));
    setEditando(r.id); setError('');
  }

  async function guardar(e) {
    e.preventDefault();
    if (!completo) return;
    const fila     = Object.fromEntries(campos.map(c => [c.key, form[c.key].trim() || null]));
    const unico    = campos.find(c => c.unico);
    const repetido = unico ? `Ya existe un registro con ese ${unico.label.toLowerCase()}.` : 'Ese registro ya existe.';
    if (unico && filas.some(r => r.id !== editando && r[unico.key] === fila[unico.key])) { setError(repetido); return; }
    setGuardando(true); setError('');
    try {
      const { data, error: err } = editando
        ? await supabase.from(tabla).update(fila).eq('id', editando).select('id')
        : await supabase.from(tabla).insert(fila);
      if (err) throw err.code === '23505' ? new Error(repetido) : err;
      // Sin permiso la base no da error: simplemente no cambia nada
      if (editando && !data?.length) throw new Error('No se guardó: ya no existe o no tienes permiso.');
      limpiar();
      await cargar();
    } catch (err) { setError(err.message); }
    finally { setGuardando(false); }
  }

  async function eliminar(r) {
    if (!confirm(`¿Eliminar "${r.nombre}" de la lista?`)) return;
    const { data, error: err } = await supabase.from(tabla).delete().eq('id', r.id).select('id');
    if (err || !data?.length) setError(err?.message || 'No se eliminó: ya no existe o no tienes permiso.');
    else if (editando === r.id) limpiar();
    else setError('');
    cargar();
  }

  return (
    <section className="space-y-2 min-w-0">
      <TituloSeccion titulo={titulo} detalle={detalle} />
      {errCarga && <Aviso>{errCarga}</Aviso>}
      {!filas ? !errCarga && (
        <p className="text-sm text-slate-500 bg-white border border-slate-200 rounded-xl px-4 py-10 text-center">Cargando...</p>
      ) : (
        <>
          <form onSubmit={guardar} className="flex flex-col sm:flex-row gap-2">
            {campos.map(c => c.opciones ? (
              <select key={c.key} value={form[c.key]} onChange={e => setForm(f => ({ ...f, [c.key]: e.target.value }))}
                aria-label={`${titulo}: ${c.label}`} className={`${CLS_CAMPO} ${c.ancho || ''}`}>
                {c.elegir && <option value="" disabled>{c.label}</option>}
                {/* Un valor antiguo fuera de las opciones se muestra tal cual */}
                {[...new Set([...c.opciones, form[c.key]].filter(Boolean))].map(o => <option key={o} value={o}>{c.label}: {o}</option>)}
              </select>
            ) : (
              <input key={c.key} type="text" value={form[c.key]} inputMode={c.soloNumeros ? 'numeric' : undefined}
                onChange={e => { const v = e.target.value; setForm(f => ({ ...f, [c.key]: c.soloNumeros ? v.replace(/\D/g, '') : v.toUpperCase() })); }}
                placeholder={c.opcional ? `${c.label} (opcional)` : c.label} aria-label={`${titulo}: ${c.label}`}
                className={`${CLS_CAMPO} min-w-0 ${c.ancho || 'flex-1'}`} />
            ))}
            <button type="submit" disabled={guardando || !completo} className={BTN_PRI}>
              {editando ? 'Guardar' : <><IoAddOutline className="text-base" /> Agregar</>}
            </button>
            {editando && <button type="button" onClick={limpiar} className={BTN_SEC}>Cancelar</button>}
          </form>
          {error && <Aviso>{error}</Aviso>}
          {(filas.length > 10 || busqueda) && (
            <div className="flex items-center gap-2">
              <div className="relative flex-1 min-w-0">
                <IoSearchOutline aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input type="text" value={busqueda} onChange={e => setBusqueda(e.target.value)}
                  placeholder="Buscar..." aria-label={`Buscar en ${titulo}`} className={`${CLS_CAMPO} w-full pl-9`} />
              </div>
              <span className="text-xs text-slate-500 whitespace-nowrap">{visibles.length} de {filas.length}</span>
            </div>
          )}
          {!visibles.length ? <Vacio titulo={vacio} detalle={filas.length ? 'Prueba con otra búsqueda' : 'Usa el formulario de arriba para agregar el primer registro'} /> : (
            <Tabla cols={cols} filas={visibles} acciones={r => <AccionesFila onEditar={() => editar(r)} onEliminar={() => eliminar(r)} />} />
          )}
        </>
      )}
    </section>
  );
}
