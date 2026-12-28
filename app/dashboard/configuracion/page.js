'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { IoAddOutline, IoSearchOutline } from 'react-icons/io5';
import { supabase } from '../../../lib/supabase';
import { AccionesFila, Encabezado, Estado, Tabla } from '../../components/Consola';
import { BTN_PRI } from '../../components/Ventana';
import Catalogo, { Aviso, CLS_CAMPO, TituloSeccion, Vacio, useCatalogo } from './Catalogo';

const SIN_AREA = 'Sin área asignada';

const CAMPOS_EMPRESA = [
  { key: 'numero', label: 'Número', soloNumeros: true, unico: true, ancho: 'sm:w-28', cls: 'font-mono' },
  { key: 'nombre', label: 'Nombre', cls: 'font-medium' },
];
const CAMPOS_PROVEEDOR = [
  { key: 'nombre',    label: 'Nombre', unico: true, cls: 'font-medium' },
  { key: 'direccion', label: 'Dirección', opcional: true },
];

const CAMPOS_ARTICULO = [
  { key: 'codigo', label: 'Código', ancho: 'sm:w-36', cls: 'font-mono' },
  { key: 'nombre', label: 'Nombre', cls: 'font-medium' },
  { key: 'categoria', label: 'Categoría', opciones: ['Activo', 'Artículo'], elegir: true, ancho: 'sm:w-48', celda: r => r.categoria || 'Sin categoría' },
  { key: 'estado', label: 'Estado', opciones: ['Activo', 'Inactivo'], ancho: 'sm:w-44', celda: r => <Estado valor={r.estado || 'Activo'} /> },
];

export default function ConfiguracionPage() {
  const [pestana,     setPestana]     = useState('areas');
  const [areas,       setAreas]       = useState([]);
  const [ubicaciones, setUbicaciones] = useState([]);
  const [cargando,    setCargando]    = useState(true);
  const [errCarga,    setErrCarga]    = useState('');
  const [guardando,   setGuardando]   = useState(false);
  const [error,       setError]       = useState({}); // { areas?, ubicaciones? }

  const [nuevaArea,      setNuevaArea]      = useState('');
  const [nuevaUbicacion, setNuevaUbicacion] = useState('');
  const [areaElegida,    setAreaElegida]    = useState('');
  const [busqueda,       setBusqueda]       = useState('');
  const [filtroArea,     setFiltroArea]     = useState('');

  const empresas    = useCatalogo('empresas', 'numero');
  const proveedores = useCatalogo('proveedores', 'nombre');
  const articulos   = useCatalogo('articulos', 'nombre');

  const cargar = useCallback(async () => {
    const [a, u] = await Promise.all([
      supabase.from('areas_atencion').select('*').order('nombre', { ascending: true }),
      supabase.from('ubicaciones_finca').select('*').order('nombre', { ascending: true }),
    ]);
    const err = a.error || u.error;
    setErrCarga(err ? `No se pudo cargar la configuración: ${err.message}` : '');
    if (!err) { setAreas(a.data || []); setUbicaciones(u.data || []); }
    setCargando(false);
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  // Si el área elegida ya no existe, se usa la primera
  const areaNueva = areas.some(a => a.nombre === areaElegida) ? areaElegida : areas[0]?.nombre || '';

  async function agregar(clave, tabla, fila, lista, limpiar) {
    if (!fila.nombre) return;
    if (lista.some(i => i.nombre === fila.nombre)) { setError({ [clave]: 'Ya existe en la lista.' }); return; }
    setGuardando(true); setError({});
    try {
      const { error: err } = await supabase.from(tabla).insert(fila);
      if (err) throw err;
      limpiar('');
      await cargar();
    } catch (err) { setError({ [clave]: err.message }); }
    finally { setGuardando(false); }
  }

  function agregarArea(e) {
    e.preventDefault();
    agregar('areas', 'areas_atencion', { nombre: nuevaArea.trim().toUpperCase() }, areas, setNuevaArea);
  }

  function agregarUbicacion(e) {
    e.preventDefault();
    if (!areaNueva) { setError({ ubicaciones: 'Primero agrega un área de atención.' }); return; }
    agregar('ubicaciones', 'ubicaciones_finca', { nombre: nuevaUbicacion.trim().toUpperCase(), area_atencion: areaNueva }, ubicaciones, setNuevaUbicacion);
  }

  async function eliminar(clave, tabla, r, aviso = '') {
    if (!confirm(`¿Eliminar "${r.nombre}" de la lista?${aviso}`)) return;
    setError({});
    const { data, error: err } = await supabase.from(tabla).delete().eq('id', r.id).select('id');
    // Sin permiso la base no da error: simplemente no borra nada
    if (err || !data?.length) setError({ [clave]: err?.message || 'No se eliminó: ya no existe o no tienes permiso.' });
    else if (clave === 'areas' && filtroArea === r.nombre) setFiltroArea('');
    cargar();
  }

  const conteo = useMemo(() => ubicaciones.reduce((acc, u) => {
    const k = u.area_atencion || SIN_AREA;
    acc[k] = (acc[k] || 0) + 1;
    return acc;
  }, {}), [ubicaciones]);

  const colsAreas = useMemo(() => [
    { t: 'Área',        v: r => r.nombre, cls: 'font-medium' },
    { t: 'Ubicaciones', v: r => conteo[r.nombre] || 0, c: r => String(conteo[r.nombre] || 0), cls: 'font-mono' },
  ], [conteo]);

  const colsUbicaciones = useMemo(() => [
    { t: 'Ubicación', v: r => r.nombre, cls: 'font-medium' },
    { t: 'Área de atención', v: r => r.area_atencion || '', c: r => r.area_atencion || <Estado texto={SIN_AREA} tono="aviso" /> },
  ], []);

  // Incluye áreas que ya no están en el catálogo pero siguen en alguna ubicación
  const opcionesFiltro = [...new Set([...areas.map(a => a.nombre), ...Object.keys(conteo).filter(k => k !== SIN_AREA)])].sort((a, b) => a.localeCompare(b, 'es'));
  if (conteo[SIN_AREA]) opcionesFiltro.push(SIN_AREA);

  const q         = busqueda.trim().toLowerCase();
  const filtradas = ubicaciones.filter(u =>
    (!q || u.nombre.toLowerCase().includes(q)) &&
    (!filtroArea || (u.area_atencion || SIN_AREA) === filtroArea));

  const contar   = (lista, listo) => (listo ? lista.length : '—');
  const PESTANAS = [
    { key: 'areas',       label: 'Áreas de atención',    n: contar(areas, !cargando && !errCarga) },
    { key: 'ubicaciones', label: 'Ubicaciones de finca', n: contar(ubicaciones, !cargando && !errCarga) },
    { key: 'empresas',    label: 'Empresas',             n: contar(empresas.filas, empresas.filas) },
    { key: 'proveedores', label: 'Proveedores',          n: contar(proveedores.filas, proveedores.filas) },
    { key: 'articulos',   label: 'Artículos',            n: contar(articulos.filas, articulos.filas) },
  ];
  const deAreas = pestana === 'areas' || pestana === 'ubicaciones';

  return (
    <div>
      <div className="bg-white px-4 sm:px-5 pt-4">
        <Encabezado titulo="Configuración" detalle="Listas que se usan en los demás módulos" />
        <div className="pestanas mt-2">
          {PESTANAS.map(p => (
            <button key={p.key} type="button" onClick={() => setPestana(p.key)} data-activa={pestana === p.key} className="pestana">
              {p.label} <span className="font-mono text-xs text-slate-500">{p.n}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="p-4 sm:p-5 space-y-3">
        {deAreas && errCarga && <Aviso>{errCarga}</Aviso>}
        {deAreas && cargando && (
          <p className="text-sm text-slate-500 bg-white border border-slate-200 rounded-xl px-4 py-10 text-center">Cargando configuración...</p>
        )}

        {deAreas && !cargando && (!errCarga || areas.length > 0) && (
          pestana === 'areas' ? (
          <section className="space-y-2 min-w-0">
            <TituloSeccion titulo="Áreas de atención" detalle="Clic en un área para ver sus ubicaciones" />
            <form onSubmit={agregarArea} className="flex gap-2">
              <input type="text" value={nuevaArea} onChange={e => setNuevaArea(e.target.value.toUpperCase())}
                placeholder="Nueva área" aria-label="Nueva área de atención" className={`${CLS_CAMPO} flex-1 min-w-0`} />
              <button type="submit" disabled={guardando || !nuevaArea.trim()} className={BTN_PRI}><IoAddOutline className="text-base" /> Agregar</button>
            </form>
            {error.areas && <Aviso>{error.areas}</Aviso>}
            {!areas.length ? <Vacio titulo="Sin áreas" detalle="Agrega la primera área de atención" /> : (
              <Tabla cols={colsAreas} filas={areas} onFila={r => { setFiltroArea(r.nombre); setBusqueda(''); setPestana('ubicaciones'); }}
                acciones={r => (
                  <div onClick={e => e.stopPropagation()}>
                    <AccionesFila onEliminar={() => eliminar('areas', 'areas_atencion', r,
                      conteo[r.nombre] ? `\n\nTiene ${conteo[r.nombre]} ubicación(es) asignada(s), que no se eliminan.` : '')} />
                  </div>
                )} />
            )}
          </section>
          ) : (
          <section className="space-y-2 min-w-0">
            <TituloSeccion titulo="Ubicaciones de finca" detalle="Fincas o localidades que cubre cada área" />
            <form onSubmit={agregarUbicacion} className="flex flex-col sm:flex-row gap-2">
              <input type="text" value={nuevaUbicacion} onChange={e => setNuevaUbicacion(e.target.value.toUpperCase())}
                placeholder="Nueva ubicación" aria-label="Nueva ubicación" className={`${CLS_CAMPO} flex-1 min-w-0`} />
              <select value={areaNueva} onChange={e => setAreaElegida(e.target.value)} aria-label="Área de la nueva ubicación" className={`${CLS_CAMPO} sm:w-44`}>
                {!areas.length && <option value="">Sin áreas registradas</option>}
                {areas.map(a => <option key={a.id} value={a.nombre}>{a.nombre}</option>)}
              </select>
              <button type="submit" disabled={guardando || !nuevaUbicacion.trim()} className={BTN_PRI}><IoAddOutline className="text-base" /> Agregar</button>
            </form>
            {error.ubicaciones && <Aviso>{error.ubicaciones}</Aviso>}

            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
              <div className="relative flex-1 min-w-0">
                <IoSearchOutline aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input type="text" value={busqueda} onChange={e => setBusqueda(e.target.value)}
                  placeholder="Buscar ubicación..." aria-label="Buscar ubicación" className={`${CLS_CAMPO} w-full pl-9`} />
              </div>
              <select value={filtroArea} onChange={e => setFiltroArea(e.target.value)} aria-label="Filtrar por área" className={`${CLS_CAMPO} sm:w-44`}>
                <option value="">Todas las áreas</option>
                {opcionesFiltro.map(a => <option key={a}>{a}</option>)}
              </select>
              <span className="text-xs text-slate-500 whitespace-nowrap">{filtradas.length} de {ubicaciones.length}</span>
            </div>

            {!filtradas.length ? (
              <Vacio titulo="Sin ubicaciones" detalle={q ? 'Prueba con otra búsqueda' : filtroArea ? `${filtroArea} todavía no tiene ubicaciones` : 'Agrega la primera ubicación'} />
            ) : (
              <Tabla cols={colsUbicaciones} filas={filtradas}
                acciones={r => <AccionesFila onEliminar={() => eliminar('ubicaciones', 'ubicaciones_finca', r)} />} />
            )}
          </section>
          )
        )}

        {pestana === 'empresas' && (
          <Catalogo titulo="Empresas" detalle="Número y nombre de cada empresa" vacio="Sin empresas"
            catalogo={empresas} campos={CAMPOS_EMPRESA} />
        )}
        {pestana === 'proveedores' && (
          <Catalogo titulo="Proveedores" detalle="Nombre y dirección de cada proveedor" vacio="Sin proveedores"
            catalogo={proveedores} campos={CAMPOS_PROVEEDOR} />
        )}
        {pestana === 'articulos' && (
          <Catalogo titulo="Artículos" detalle="En Requerimientos se eligen los que están en estado Activo" vacio="Sin artículos"
            catalogo={articulos} campos={CAMPOS_ARTICULO} />
        )}
      </div>
    </div>
  );
}
