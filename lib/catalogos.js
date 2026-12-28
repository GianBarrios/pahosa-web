// Listados de Configuración que alimentan los formularios. Regla para todos los formatos:
//   Empresa / compañía → empresas.nombre      N° de compañía → empresas.numero de esa misma empresa
//   Ubicación / área donde labora → ubicaciones_finca      Localidad → areas_atencion
//   Destinatario de un envío → proveedores (nombre y dirección)
import { useEffect, useState } from 'react';
import { supabase } from './supabase';

const clave = t => String(t ?? '').trim().toUpperCase();

/** Opción del listado que corresponde a un texto, sin importar mayúsculas; '' si no está */
export const enListado = (opciones, texto) => (clave(texto) && opciones.find(o => clave(o) === clave(texto))) || '';

/** Números registrados con ese nombre de empresa (normalmente uno) */
export const numerosDeEmpresa = (empresas, nombre) =>
  clave(nombre) ? empresas.filter(e => clave(e.nombre) === clave(nombre)).map(e => e.numero) : [];

/** Número de la empresa, o '' si no está registrada o tiene más de uno */
export function numeroDeEmpresa(empresas, nombre) {
  const numeros = numerosDeEmpresa(empresas, nombre);
  return numeros.length === 1 ? numeros[0] : '';
}

/** Ficha de inventario con su empresa y localidad según los listados; vacías si no están en ellos */
export const fichaConListados = (ficha, { nombresEmpresas, areas }) => ({
  ...ficha,
  empresa:   nombresEmpresas.length ? enListado(nombresEmpresas, ficha.empresa) : ficha.empresa,
  localidad: areas.length ? enListado(areas, ficha.localidad) : ficha.localidad,
});

/** Destinatario de un envío según el proveedor elegido: su nombre, su dirección y otra vez su nombre */
export function destinoDeProveedor(proveedores, nombre) {
  const p = clave(nombre) && proveedores.find(x => clave(x.nombre) === clave(nombre));
  return p ? { empresa: p.nombre, direccion: String(p.direccion ?? '').trim(), nombre: p.nombre } : null;
}

const nombres = filas => [...new Set((filas || []).map(f => f.nombre).filter(Boolean))];

/** { empresas: [{numero,nombre}], nombresEmpresas, ubicaciones, areas } */
export function useCatalogos() {
  const [listas, setListas] = useState({ empresas: [], nombresEmpresas: [], ubicaciones: [], areas: [] });
  useEffect(() => {
    let vivo = true;
    const leer = (tabla, columnas, aplicar) => supabase.from(tabla).select(columnas).order('nombre')
      .then(({ data }) => { if (vivo) setListas(l => ({ ...l, ...aplicar(data || []) })); });
    leer('empresas', 'numero,nombre', d => ({ empresas: d, nombresEmpresas: nombres(d) }));
    leer('ubicaciones_finca', 'nombre', d => ({ ubicaciones: nombres(d) }));
    leer('areas_atencion', 'nombre', d => ({ areas: nombres(d) }));
    return () => { vivo = false; };
  }, []);
  return listas;
}

/** Proveedores [{nombre,direccion}]; se vuelven a leer cada vez que `activo` pasa a true */
export function useProveedores(activo = true) {
  const [proveedores, setProveedores] = useState([]);
  useEffect(() => {
    if (!activo) return;
    let vivo = true;
    supabase.from('proveedores').select('nombre,direccion').order('nombre')
      .then(({ data }) => { if (vivo && data) setProveedores(data); });
    return () => { vivo = false; };
  }, [activo]);
  return proveedores;
}
