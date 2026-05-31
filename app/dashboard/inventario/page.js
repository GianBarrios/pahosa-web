'use client';
import { useEffect, useState } from 'react';
import { supabase } from '../../../lib/supabase';
import { sanitizarObjeto } from '../../../lib/sanitizar';

const EQUIPO_VACIO = {
  activo:'', localidad:'', fecha:'', tecnico:'', ubicacion:'',
  responsableActivo:'', empresa:'', ordenC:'', estado:'', garantia:'',
  tipo:'', marca:'', modelo:'', serie:'', host:'', mac:'', ip:'',
  almacenamiento:'', ram:'', arq:'', familia:'', generacionSKU:'', frec:'', otros:'',
};

function Campo({ label, value, onChange, placeholder = '', span2 = false }) {
  return (
    <div className={span2 ? 'sm:col-span-2' : ''}>
      <label className="block text-xs font-medium text-slate-600 mb-1.5">{label}</label>
      <input type="text" value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder}
        className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm text-slate-800 placeholder-slate-400 bg-white focus:border-green-500 focus:outline-none" />
    </div>
  );
}

function SeccionH({ titulo }) {
  return (
    <div className="sec-form sm:col-span-2">
      <span>{titulo}</span>
    </div>
  );
}

export default function InventarioPage() {
  const [equipos,    setEquipos]    = useState([]);
  const [cargando,   setCargando]   = useState(true);
  const [busqueda,   setBusqueda]   = useState('');
  const [filtroTipo, setFiltroTipo] = useState('Todos');
  const [perfil,     setPerfil]     = useState(null);

  const [modal,     setModal]     = useState(false);
  const [equipo,    setEquipo]    = useState(EQUIPO_VACIO);
  const [guardando, setGuardando] = useState(false);
  const [errModal,  setErrModal]  = useState('');

  const set = campo => val => setEquipo(e => ({ ...e, [campo]: val }));

  useEffect(() => {
    async function init() {
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        const { data: p } = await supabase.from('profiles').select('*').eq('id', session.user.id).single();
        setPerfil(p);
        setEquipo(eq => ({ ...eq, tecnico: p?.nombre || '' }));
      }
      await cargar();
    }
    init();
  }, []);

  async function cargar() {
    setCargando(true);
    const { data, error } = await supabase.from('inventario').select('*').order('created_at', { ascending: false });
    if (!error) setEquipos(data || []);
    setCargando(false);
  }

  async function guardarEquipo(e) {
    e.preventDefault();
    setErrModal('');
    setGuardando(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const user = session?.user;
      if (!user) throw new Error('No autenticado');

      // Siempre usar el nombre del usuario logueado como técnico
      const tecnicoNombre = perfil?.nombre || '';

      const eq = sanitizarObjeto(equipo);
      const { data: inserted, error } = await supabase.from('inventario').insert({
        tecnico_id:         user.id,
        activo:             eq.activo,
        localidad:          eq.localidad,
        fecha:              eq.fecha,
        tecnico_nombre:     tecnicoNombre,
        ubicacion:          eq.ubicacion,
        responsable_activo: eq.responsableActivo,
        empresa:            eq.empresa,
        orden_c:            eq.ordenC,
        estado:             eq.estado,
        garantia:           eq.garantia,
        tipo:               eq.tipo,
        marca:              eq.marca,
        modelo:             eq.modelo,
        serie:              eq.serie,
        host:               eq.host,
        mac:                eq.mac,
        ip:                 eq.ip,
        almacenamiento:     eq.almacenamiento,
        ram:                eq.ram,
        arq:                eq.arq,
        familia:            eq.familia,
        generacion_sku:     eq.generacionSKU,
        frec:               eq.frec,
        otros:              eq.otros,
      }).select().single();
      if (error) throw error;

      // Sincronizar con Excel (fire-and-forget)
      fetch('/api/sheets-sync', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          accion: 'crear_inventario',
          registro: {
            id:               inserted.id,
            activo:           inserted.activo,
            localidad:        inserted.localidad,
            fecha:            inserted.fecha,
            tecnico:          inserted.tecnico_nombre,
            ubicacion:        inserted.ubicacion,
            responsableActivo:inserted.responsable_activo,
            empresa:          inserted.empresa,
            ordenC:           inserted.orden_c,
            estado:           inserted.estado,
            garantia:         inserted.garantia,
            tipo:             inserted.tipo,
            marca:            inserted.marca,
            modelo:           inserted.modelo,
            serie:            inserted.serie,
            host:             inserted.host,
            mac:              inserted.mac,
            ip:               inserted.ip,
            almacenamiento:   inserted.almacenamiento,
            ram:              inserted.ram,
            arq:              inserted.arq,
            familia:          inserted.familia,
            generacionSKU:    inserted.generacion_sku,
            frec:             inserted.frec,
            otros:            inserted.otros,
          },
        }),
      }).catch(e => console.warn('[sheets-sync inventario web]', e));

      setModal(false);
      setEquipo({ ...EQUIPO_VACIO, tecnico: tecnicoNombre });
      await cargar();
    } catch (err) {
      setErrModal(err.message || 'Error al guardar');
    } finally {
      setGuardando(false);
    }
  }

  function abrirModal() {
    setEquipo({ ...EQUIPO_VACIO, tecnico: perfil?.nombre || '' });
    setErrModal('');
    setModal(true);
  }

  const tipos    = ['Todos', ...Array.from(new Set(equipos.map(e => e.tipo).filter(Boolean)))];
  const filtrados = equipos.filter(e => {
    const q = busqueda.toLowerCase();
    const ok = !q ||
      (e.activo             || '').toLowerCase().includes(q) ||
      (e.marca              || '').toLowerCase().includes(q) ||
      (e.modelo             || '').toLowerCase().includes(q) ||
      (e.serie              || '').toLowerCase().includes(q) ||
      (e.host               || '').toLowerCase().includes(q) ||
      (e.ip                 || '').toLowerCase().includes(q) ||
      (e.responsable_activo || '').toLowerCase().includes(q) ||
      (e.empresa            || '').toLowerCase().includes(q) ||
      (e.localidad          || '').toLowerCase().includes(q);
    return ok && (filtroTipo === 'Todos' || e.tipo === filtroTipo);
  });

  const COLS = [
    { key:'activo',             label:'Código Activo', mono:true  },
    { key:'tipo',               label:'Tipo'                       },
    { key:'marca',              label:'Marca'                      },
    { key:'modelo',             label:'Modelo'                     },
    { key:'serie',              label:'Serie',         mono:true   },
    { key:'host',               label:'Host'                       },
    { key:'ip',                 label:'IP',            mono:true   },
    { key:'empresa',            label:'Empresa'                    },
    { key:'localidad',          label:'Localidad'                  },
    { key:'responsable_activo', label:'Responsable'                },
    { key:'tecnico_nombre',     label:'Técnico'                    },
    { key:'estado',             label:'Estado'                     },
  ];

  return (
    <div className="space-y-0">
      {/* ── Banner ── */}
      <div className="bg-gradient-to-r from-blue-900 to-blue-700 px-6 py-5">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-white">Inventario</h1>
            <p className="text-blue-200 text-sm mt-0.5">Registro de equipos de activos fijos</p>
          </div>
          <button onClick={abrirModal}
            className="flex items-center gap-2 bg-white hover:bg-blue-50 text-blue-900 text-sm rounded-xl px-4 py-2.5 font-bold shadow">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
            </svg>
            Nuevo equipo
          </button>
        </div>
      </div>

      <div className="p-6 space-y-5 max-w-7xl mx-auto">
      {/* Filtros */}
      <div className="flex flex-col sm:flex-row gap-3 bg-white border border-slate-300 rounded-2xl p-4 shadow-sm">
        <div className="relative flex-1">
          <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" />
          </svg>
          <input type="text" placeholder="Buscar por activo, marca, modelo, serie, host, IP, empresa..."
            value={busqueda} onChange={e => setBusqueda(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 border border-slate-300 rounded-xl text-sm bg-white focus:border-green-500 focus:outline-none" />
        </div>
        <select value={filtroTipo} onChange={e => setFiltroTipo(e.target.value)}
          className="border border-slate-300 rounded-xl px-3 py-2 text-sm bg-white focus:border-green-500 focus:outline-none min-w-[140px] text-slate-700 font-medium">
          {tipos.map(t => <option key={t}>{t}</option>)}
        </select>
        <button onClick={cargar}
          className="flex items-center gap-2 bg-slate-700 hover:bg-slate-600 text-white text-sm rounded-xl px-4 py-2 font-medium">
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99" />
          </svg>
          Actualizar
        </button>
      </div>

      <p className="text-sm text-slate-600 font-medium">
        <span className="bg-slate-200 text-slate-800 rounded-full px-2.5 py-1 text-xs font-bold mr-2">{filtrados.length}</span>
        equipo{filtrados.length !== 1 ? 's' : ''}
        {filtroTipo !== 'Todos' && <span className="ml-2 text-blue-700 font-semibold">· {filtroTipo}</span>}
      </p>

      {/* Tabla */}
      {cargando ? (
        <div className="flex justify-center py-16 bg-white rounded-2xl border border-slate-300 shadow">
          <div className="flex flex-col items-center gap-3">
            <svg className="w-8 h-8 animate-spin text-green-600" viewBox="0 0 24 24" fill="none">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
            </svg>
            <p className="text-slate-600 text-sm font-medium">Cargando equipos...</p>
          </div>
        </div>
      ) : filtrados.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 bg-white rounded-2xl border border-slate-300 shadow">
          <div className="w-14 h-14 rounded-2xl bg-slate-100 flex items-center justify-center mb-3">
            <svg className="w-7 h-7 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M20.25 7.5l-.625 10.632a2.25 2.25 0 01-2.247 2.118H6.622a2.25 2.25 0 01-2.247-2.118L3.75 7.5M10 11.25h4M3.375 7.5h17.25c.621 0 1.125-.504 1.125-1.125v-1.5c0-.621-.504-1.125-1.125-1.125H3.375c-.621 0-1.125.504-1.125 1.125v1.5c0 .621.504 1.125 1.125 1.125z" />
            </svg>
          </div>
          <p className="text-slate-800 font-bold text-sm">Sin equipos</p>
          <p className="text-slate-500 text-xs mt-1">
            {busqueda || filtroTipo !== 'Todos' ? 'Prueba con otros filtros' : 'Aún no hay equipos en el inventario'}
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-300 shadow overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="thead-dark">
                <tr>
                  {COLS.map(c => (
                    <th key={c.key}>{c.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtrados.map(e => (
                  <tr key={e.id} className="table-row">
                    <td className="px-4 py-3.5 font-mono text-xs text-slate-900 font-bold whitespace-nowrap">{e.activo || '—'}</td>
                    <td className="px-4 py-3.5">
                      {e.tipo
                        ? <span className="inline-block text-xs bg-blue-100 text-blue-900 border border-blue-300 rounded-lg px-2 py-1 font-semibold">{e.tipo}</span>
                        : <span className="text-slate-400">—</span>}
                    </td>
                    <td className="px-4 py-3.5 text-slate-800 font-medium">{e.marca || '—'}</td>
                    <td className="px-4 py-3.5 text-slate-700">{e.modelo || '—'}</td>
                    <td className="px-4 py-3.5 font-mono text-xs text-slate-700 font-medium">{e.serie || '—'}</td>
                    <td className="px-4 py-3.5 text-slate-700">{e.host || '—'}</td>
                    <td className="px-4 py-3.5 font-mono text-xs text-slate-700 font-medium">{e.ip || '—'}</td>
                    <td className="px-4 py-3.5 text-slate-700">{e.empresa || '—'}</td>
                    <td className="px-4 py-3.5 text-slate-700">{e.localidad || '—'}</td>
                    <td className="px-4 py-3.5 text-slate-700">{e.responsable_activo || '—'}</td>
                    <td className="px-4 py-3.5 text-slate-700">{e.tecnico_nombre || '—'}</td>
                    <td className="px-4 py-3.5">
                      {e.estado
                        ? <span className="inline-block text-xs rounded-full px-2.5 py-1 bg-emerald-100 text-emerald-900 border border-emerald-300 font-semibold">{e.estado}</span>
                        : <span className="text-slate-400">—</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── Modal nuevo equipo ── */}
      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm px-4 py-6">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl flex flex-col max-h-[92vh] modal-enter border border-slate-300">
            <div className="flex items-center justify-between px-6 py-4 bg-slate-800 rounded-t-2xl">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-xl bg-blue-500/20 flex items-center justify-center">
                  <svg className="w-4 h-4 text-blue-300" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
                  </svg>
                </div>
                <h2 className="text-base font-bold text-white">Nuevo equipo</h2>
              </div>
              <button onClick={() => setModal(false)}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <form onSubmit={guardarEquipo} className="flex flex-col flex-1 overflow-hidden">
              <div className="flex-1 overflow-y-auto px-6 py-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-3">

                  <SeccionH titulo="Identificación" />
                  <Campo label="Código de Activo *" value={equipo.activo}    onChange={set('activo')}    placeholder="ej: ACT-001" />
                  <Campo label="Orden C"             value={equipo.ordenC}   onChange={set('ordenC')} />
                  <Campo label="Fecha"               value={equipo.fecha}    onChange={set('fecha')}    placeholder="DD/MM/AAAA" />
                  <Campo label="Estado"              value={equipo.estado}   onChange={set('estado')}   placeholder="Activo, Inactivo..." />
                  <Campo label="Garantía"            value={equipo.garantia} onChange={set('garantia')} />

                  <SeccionH titulo="Ubicación" />
                  <Campo label="Empresa"    value={equipo.empresa}    onChange={set('empresa')} />
                  <Campo label="Localidad"  value={equipo.localidad}  onChange={set('localidad')} />
                  <Campo label="Ubicación"  value={equipo.ubicacion}  onChange={set('ubicacion')} />
                  <Campo label="Responsable del activo" value={equipo.responsableActivo} onChange={set('responsableActivo')} />
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1.5">Técnico</label>
                    <div className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-500 bg-slate-50 flex items-center gap-2">
                      <svg className="w-3.5 h-3.5 text-slate-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
                      </svg>
                      {perfil?.nombre || 'Usuario actual'}
                    </div>
                  </div>

                  <SeccionH titulo="Equipo" />
                  <Campo label="Tipo"   value={equipo.tipo}   onChange={set('tipo')}   placeholder="Laptop, Desktop, Impresora..." />
                  <Campo label="Marca"  value={equipo.marca}  onChange={set('marca')}  placeholder="HP, Dell, Lenovo..." />
                  <Campo label="Modelo" value={equipo.modelo} onChange={set('modelo')} />
                  <Campo label="Serie"  value={equipo.serie}  onChange={set('serie')} />

                  <SeccionH titulo="Red" />
                  <Campo label="Host" value={equipo.host} onChange={set('host')} />
                  <Campo label="MAC"  value={equipo.mac}  onChange={set('mac')}  placeholder="00:00:00:00:00:00" />
                  <Campo label="IP"   value={equipo.ip}   onChange={set('ip')}   placeholder="192.168.1.xxx" />

                  <SeccionH titulo="Hardware" />
                  <Campo label="Almacenamiento" value={equipo.almacenamiento} onChange={set('almacenamiento')} placeholder="500 GB SSD" />
                  <Campo label="RAM"            value={equipo.ram}            onChange={set('ram')}            placeholder="8 GB DDR4" />
                  <Campo label="Arquitectura"   value={equipo.arq}            onChange={set('arq')}            placeholder="x64" />
                  <Campo label="Familia"        value={equipo.familia}        onChange={set('familia')} />
                  <Campo label="Generación/SKU" value={equipo.generacionSKU}  onChange={set('generacionSKU')} />
                  <Campo label="Frecuencia"     value={equipo.frec}           onChange={set('frec')}           placeholder="3.2 GHz" />
                  <Campo label="Otros"          value={equipo.otros}          onChange={set('otros')}          span2 />
                </div>
              </div>

              {errModal && (
                <div className="mx-6 mb-3 flex items-center gap-2 text-red-700 text-sm bg-red-50 border border-red-200 rounded-xl px-4 py-2.5">
                  <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
                  </svg>
                  {errModal}
                </div>
              )}

              <div className="flex gap-3 px-6 py-4 border-t border-slate-200 bg-slate-50 rounded-b-2xl">
                <button type="button" onClick={() => setModal(false)}
                  className="flex-1 border border-slate-300 text-slate-700 rounded-xl py-2.5 text-sm font-semibold hover:bg-slate-100">
                  Cancelar
                </button>
                <button type="submit" disabled={guardando}
                  className="flex-1 bg-green-700 hover:bg-green-600 disabled:opacity-60 text-white rounded-xl py-2.5 text-sm font-bold shadow-sm flex items-center justify-center gap-2">
                  {guardando ? (
                    <>
                      <svg className="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
                      </svg>
                      Guardando...
                    </>
                  ) : 'Guardar equipo'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      </div>
    </div>
  );
}
