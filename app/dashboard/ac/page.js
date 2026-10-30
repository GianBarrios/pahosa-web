'use client';
import { useEffect, useState, useCallback } from 'react';
import { supabase } from '../../../lib/supabase';

// ── Constantes ────────────────────────────────────────────────────────────────
const AREAS     = ['AGRICOLA', 'EXTRACTORA', 'TALLER'];
const CULTIVOS  = ['Palma', 'Banano', 'Plátano'];
const CAPACIDADES = ['12000', '18000', '24000', '36000', '60000'];
const REFRIGERANTE_GRS = { '12000':480, '18000':560, '24000':910, '36000':1850, '60000':2200 };
const EMPRESAS_DEFAULT = [
  'AGROSERVICIOS EL TRIUNFO S.A',
  'INVERSIONES TROPICALES DE GUATEMALA S.A',
  'SERVICIOS VARIOS S.A',
  'SANTA ROSA S.A',
];

const VACIO = {
  activo:'', numero_orden:'', responsable:'', ubicacion:'', anio_servicio:'',
  empresa:'', unidad_negocio:'', marca:'', capacidad:'', cultivo:'',
  area:'', refrigerante:'', estado:'Activo', fecha_baja:'',
};

const ESTADO_CAP = { 'Abierta':'bg-[#f5f5f5] text-[#0a0a0a]', 'Resuelta':'bg-[#f5f5f5] text-[#0a0a0a]' };

function Spinner() {
  return (
    <div className="flex justify-center py-20">
      <svg className="w-8 h-8 animate-spin text-[#0a0a0a]" viewBox="0 0 24 24" fill="none">
        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
      </svg>
    </div>
  );
}

function Campo({ label, value, onChange, placeholder = '', type = 'text' }) {
  return (
    <div>
      <label className="block text-xs font-semibold text-[#171717] mb-1">{label}</label>
      <input type={type} value={value} onChange={e => onChange(e.target.value.toUpperCase())} placeholder={placeholder}
        className="w-full border border-[#e5e5e5] rounded-[18px] px-3.5 py-2.5 text-sm text-[#0a0a0a] uppercase placeholder-[#737373] bg-white focus:border-[#0a0a0a] focus:outline-none" />
    </div>
  );
}

function Selector({ label, opciones, valor, onChange }) {
  return (
    <div>
      <label className="block text-xs font-semibold text-[#171717] mb-1">{label}</label>
      <div className="flex flex-wrap gap-2">
        {opciones.map(o => (
          <button key={o} type="button" onClick={() => onChange(valor === o ? '' : o)}
            className={`px-3 py-1.5 rounded-[18px] text-xs font-bold border transition-all ${
              valor === o
                ? 'bg-[#0a0a0a] text-[#0a0a0a] border-[#0a0a0a]'
                : 'bg-[#f5f5f5] text-[#171717] border-[#e5e5e5] hover:border-[#171717]'
            }`}>
            {o}
          </button>
        ))}
      </div>
    </div>
  );
}

// ── Modal ─────────────────────────────────────────────────────────────────────
function ModalAC({ visible, onClose, registro, onGuardado, perfil }) {
  const esNuevo = !registro?.id;
  const [form, setForm]       = useState(VACIO);
  const [guardando, setGuard] = useState(false);
  const [error, setError]     = useState('');

  useEffect(() => {
    if (!visible) return;
    setForm(registro ? { ...VACIO, ...registro, estado: registro.estado || 'Activo' } : VACIO);
    setError('');
  }, [visible, registro]);

  const set = campo => val => setForm(f => ({ ...f, [campo]: val }));
  const setU = campo => val => setForm(f => ({ ...f, [campo]: val.toUpperCase() }));

  const grs = REFRIGERANTE_GRS[form.capacidad] ?? 0;

  async function guardar(e) {
    e.preventDefault();
    if (!form.activo.trim()) { setError('El campo Activo es obligatorio.'); return; }
    if (form.estado === 'De baja' && !form.fecha_baja) { setError('Ingresa la fecha de baja.'); return; }
    setGuard(true); setError('');
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error('No autenticado');
      const fila = {
        tecnico_id: session.user.id,
        activo: form.activo.trim(), numero_orden: form.numero_orden.trim() || null,
        responsable: form.responsable, ubicacion: form.ubicacion,
        anio_servicio: form.anio_servicio || null, empresa: form.empresa || null,
        unidad_negocio: form.unidad_negocio || null, marca: form.marca, capacidad: form.capacidad,
        cultivo: form.cultivo, area: form.area, refrigerante: form.refrigerante,
        refrigerante_grs: grs,
        estado: form.estado || 'Activo',
        fecha_baja: form.estado === 'De baja' ? form.fecha_baja : null,
      };
      if (esNuevo) {
        const { error } = await supabase.from('inventario_ac').insert(fila);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('inventario_ac').update(fila).eq('id', registro.id);
        if (error) throw error;
      }
      onGuardado();
    } catch (err) { setError(err.message); }
    finally { setGuard(false); }
  }

  if (!visible) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-end bg-black/40 backdrop-blur-sm">
      <div className="w-full max-w-lg bg-white h-full overflow-y-auto shadow-2xl flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#e5e5e5] bg-[#0a0a0a] sticky top-0 z-10">
          <div>
            <h2 className="text-base font-bold text-white">{esNuevo ? 'Nuevo Aire A/C' : 'Editar Equipo'}</h2>
            <p className="text-xs text-[#171717] mt-0.5">Inventario de Aire Acondicionado</p>
          </div>
          <button onClick={onClose} className="text-[#e5e5e5] hover:text-white p-1.5 rounded-[18px] hover:bg-white/10">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12"/>
            </svg>
          </button>
        </div>

        {/* Formulario */}
        <form onSubmit={guardar} className="flex-1 p-6 space-y-4">
          {error && <p className="text-[#e7000b] text-xs bg-[#fee2e2] border border-[#e7000b] rounded-[18px] px-3 py-2">{error}</p>}

          <p className="text-[10px] font-bold text-[#737373] uppercase tracking-widest">Estado</p>
          <div className="flex gap-2">
            {['Activo', 'De baja'].map(op => (
              <button key={op} type="button" onClick={() => set('estado')(op)}
                className={`flex-1 py-2 rounded-[18px] text-xs font-bold border transition-all ${
                  form.estado === op
                    ? op === 'Activo' ? 'bg-[#0a0a0a] text-[#0a0a0a] border-[#0a0a0a]' : 'bg-[#0a0a0a] text-white border-[#0a0a0a]'
                    : 'bg-[#f5f5f5] text-[#171717] border-[#e5e5e5] hover:border-[#737373]'
                }`}>
                {op}
              </button>
            ))}
          </div>
          {form.estado === 'De baja' && (
            <Campo label="Fecha de baja *" type="date" value={form.fecha_baja} onChange={set('fecha_baja')} />
          )}

          <p className="text-[10px] font-bold text-[#737373] uppercase tracking-widest pt-2">Identificación</p>
          <Campo label="Activo *" value={form.activo} onChange={set('activo')} placeholder="CÓDIGO DE ACTIVO" />
          <Campo label="Número de orden" value={form.numero_orden} onChange={set('numero_orden')} placeholder="NÚMERO DE ORDEN" />
          <Campo label="Responsable" value={form.responsable} onChange={set('responsable')} />
          <Campo label="Ubicación" value={form.ubicacion} onChange={set('ubicacion')} />
          <Campo label="Año de servicio (DD/MM/YYYY)" value={form.anio_servicio} onChange={set('anio_servicio')} placeholder="01/01/2024" />

          <div className="border-t border-[#e5e5e5] pt-4">
            <p className="text-[10px] font-bold text-[#737373] uppercase tracking-widest mb-3">Empresa</p>
            <Selector label="Empresa" opciones={EMPRESAS_DEFAULT} valor={form.empresa} onChange={set('empresa')} />
            <div className="mt-3">
              <Campo label="Unidad de Negocio" value={form.unidad_negocio} onChange={setU('unidad_negocio')} placeholder="EJ: 1.01A" />
            </div>
          </div>

          <div className="border-t border-[#e5e5e5] pt-4">
            <p className="text-[10px] font-bold text-[#737373] uppercase tracking-widest mb-3">Equipo</p>
            <Campo label="Marca" value={form.marca} onChange={set('marca')} />
            <div className="mt-3">
              <Selector label="Cultivo" opciones={CULTIVOS} valor={form.cultivo} onChange={set('cultivo')} />
            </div>
            <div className="mt-3">
              <Selector label="Área" opciones={AREAS} valor={form.area} onChange={set('area')} />
            </div>
          </div>

          <div className="border-t border-[#e5e5e5] pt-4">
            <p className="text-[10px] font-bold text-[#737373] uppercase tracking-widest mb-3">Refrigeración</p>
            <Campo label="Refrigerante" value={form.refrigerante} onChange={set('refrigerante')} placeholder="EJ: R-410A" />
            <div className="mt-3">
              <Selector label="Capacidad (BTU)" opciones={CAPACIDADES} valor={form.capacidad} onChange={set('capacidad')} />
            </div>
            {grs > 0 && (
              <div className="mt-3 bg-[#f5f5f5] border border-[#f5f5f5] rounded-[18px] px-3 py-2 text-xs text-[#0a0a0a] font-semibold">
                Refrigerante automático: <strong>{grs} grs</strong>
              </div>
            )}
          </div>

          <div className="sticky bottom-0 bg-white border-t border-[#e5e5e5] pt-4 mt-4 -mx-6 px-6 pb-6">
            <button type="submit" disabled={guardando}
              className="w-full bg-[#0a0a0a] hover:bg-[#0a0a0a] disabled:bg-[#e5e5e5] text-[#0a0a0a] font-bold rounded-[18px] py-3 text-sm transition-colors">
              {guardando ? 'Guardando...' : esNuevo ? '➕  Guardar equipo' : '💾  Guardar cambios'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── Página principal ──────────────────────────────────────────────────────────
export default function AcPage() {
  const [registros,  setRegistros]  = useState([]);
  const [cargando,   setCargando]   = useState(true);
  const [busqueda,   setBusqueda]   = useState('');
  const [filtroArea, setFiltroArea] = useState('');
  const [filtroEstado, setFiltroEstado] = useState('');
  const [modal,      setModal]      = useState(false);
  const [seleccion,  setSeleccion]  = useState(null);
  const [perfil,     setPerfil]     = useState(null);

  const cargar = useCallback(async () => {
    setCargando(true);
    const { data } = await supabase.from('inventario_ac').select('*').order('created_at', { ascending: false });
    setRegistros(data || []);
    setCargando(false);
  }, []);

  useEffect(() => {
    cargar();
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (!session) return;
      const { data } = await supabase.from('profiles').select('*').eq('id', session.user.id).single();
      setPerfil(data);
    });
  }, [cargar]);

  async function eliminar(id) {
    if (!confirm('¿Eliminar este equipo?')) return;
    await supabase.from('inventario_ac').delete().eq('id', id);
    cargar();
  }

  const filtrados = registros.filter(r => {
    const q = busqueda.toLowerCase();
    const okQ = !q || [r.activo, r.numero_orden, r.marca, r.empresa, r.ubicacion, r.cultivo, r.area, r.unidad_negocio]
      .some(v => (v || '').toLowerCase().includes(q));
    const okA = !filtroArea || r.area === filtroArea;
    const okE = !filtroEstado || (r.estado || 'Activo') === filtroEstado;
    return okQ && okA && okE;
  });

  return (
    <div className="p-4 sm:p-6 space-y-4 bg-[#f5f5f5] min-h-full">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-black text-[#0a0a0a]">Aire Acondicionado</h1>
          <p className="text-xs text-[#737373] mt-0.5">Inventario de equipos de A/C · {registros.length} registros</p>
        </div>
        <button onClick={() => { setSeleccion(null); setModal(true); }}
          className="flex items-center gap-2 bg-[#0a0a0a] hover:bg-[#0a0a0a] text-[#0a0a0a] text-sm font-bold rounded-[18px] px-4 py-2.5 shadow-sm transition-colors">
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15"/>
          </svg>
          Nuevo equipo
        </button>
      </div>

      {/* Filtros */}
      <div className="flex flex-col sm:flex-row gap-3 bg-white border border-[#e5e5e5] rounded-[24px] p-4 shadow-sm">
        <div className="relative flex-1">
          <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#737373]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 15.803a7.5 7.5 0 0010.607 0z"/>
          </svg>
          <input type="text" placeholder="Buscar activo, N° orden, marca, empresa, ubicación..."
            value={busqueda} onChange={e => setBusqueda(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 border border-[#e5e5e5] rounded-[18px] text-sm bg-white focus:border-[#0a0a0a] focus:outline-none" />
        </div>
        <select value={filtroArea} onChange={e => setFiltroArea(e.target.value)}
          className="border border-[#e5e5e5] rounded-[18px] px-3 py-2 text-sm bg-white focus:border-[#0a0a0a] focus:outline-none min-w-[140px] text-[#0a0a0a]">
          <option value="">Todas las áreas</option>
          {AREAS.map(a => <option key={a}>{a}</option>)}
        </select>
        <select value={filtroEstado} onChange={e => setFiltroEstado(e.target.value)}
          className="border border-[#e5e5e5] rounded-[18px] px-3 py-2 text-sm bg-white focus:border-[#0a0a0a] focus:outline-none min-w-[130px] text-[#0a0a0a]">
          <option value="">Todos los estados</option>
          <option value="Activo">Activo</option>
          <option value="De baja">De baja</option>
        </select>
        {(busqueda || filtroArea || filtroEstado) && (
          <button onClick={() => { setBusqueda(''); setFiltroArea(''); setFiltroEstado(''); }}
            className="text-xs text-[#737373] hover:text-[#0a0a0a] border border-[#e5e5e5] rounded-[18px] px-3 py-2 transition-colors">
            ✕ Limpiar
          </button>
        )}
      </div>

      {/* Contador */}
      <p className="text-xs text-[#737373] font-medium px-1">
        {filtrados.length} equipo{filtrados.length !== 1 ? 's' : ''}{(busqueda || filtroArea || filtroEstado) ? ' encontrados' : ' registrados'}
      </p>

      {/* Tabla */}
      {cargando ? <Spinner /> : filtrados.length === 0 ? (
        <div className="bg-white rounded-[24px] border border-[#e5e5e5] shadow-sm py-20 text-center">
          <p className="text-4xl mb-3">❄️</p>
          <p className="text-[#171717] font-bold text-sm">Sin registros</p>
          <p className="text-[#737373] text-xs mt-1">{busqueda || filtroArea || filtroEstado ? 'Prueba con otros filtros' : 'Agrega el primer equipo de A/C'}</p>
        </div>
      ) : (
        <div className="bg-white rounded-[24px] border border-[#e5e5e5] shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#e5e5e5] bg-[#f5f5f5]">
                  <th className="text-left px-4 py-3 text-[11px] font-bold text-[#737373] uppercase tracking-wide">Activo</th>
                  <th className="text-left px-4 py-3 text-[11px] font-bold text-[#737373] uppercase tracking-wide">Estado</th>
                  <th className="text-left px-4 py-3 text-[11px] font-bold text-[#737373] uppercase tracking-wide hidden sm:table-cell">N° Orden</th>
                  <th className="text-left px-4 py-3 text-[11px] font-bold text-[#737373] uppercase tracking-wide hidden sm:table-cell">Marca</th>
                  <th className="text-left px-4 py-3 text-[11px] font-bold text-[#737373] uppercase tracking-wide hidden md:table-cell">Capacidad</th>
                  <th className="text-left px-4 py-3 text-[11px] font-bold text-[#737373] uppercase tracking-wide hidden lg:table-cell">Empresa</th>
                  <th className="text-left px-4 py-3 text-[11px] font-bold text-[#737373] uppercase tracking-wide hidden lg:table-cell">Área</th>
                  <th className="text-left px-4 py-3 text-[11px] font-bold text-[#737373] uppercase tracking-wide hidden xl:table-cell">Cultivo</th>
                  <th className="text-left px-4 py-3 text-[11px] font-bold text-[#737373] uppercase tracking-wide hidden xl:table-cell">Ubicación</th>
                  <th className="px-4 py-3 text-[11px] font-bold text-[#737373] uppercase tracking-wide">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e5e5e5]">
                {filtrados.map(r => (
                  <tr key={r.id} className="hover:bg-[#f5f5f5] transition-colors">
                    <td className="px-4 py-3">
                      <span className="font-bold text-[#0a0a0a] bg-[#f5f5f5] border border-[#f5f5f5] rounded-[18px] px-2 py-0.5 text-xs">{r.activo || '—'}</span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`text-xs font-semibold rounded-full px-2 py-0.5 border ${
                        (r.estado || 'Activo') === 'Activo'
                          ? 'bg-[#f5f5f5] text-[#0a0a0a] border-[#f5f5f5]'
                          : 'bg-[#e5e5e5] text-[#171717] border-[#e5e5e5]'
                      }`}>
                        {r.estado || 'Activo'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-[#171717] text-xs hidden sm:table-cell">{r.numero_orden || '—'}</td>
                    <td className="px-4 py-3 text-[#0a0a0a] hidden sm:table-cell">{r.marca || '—'}</td>
                    <td className="px-4 py-3 hidden md:table-cell">
                      {r.capacidad ? (
                        <span className="text-xs font-semibold bg-[#e5e5e5] text-[#171717] rounded-[18px] px-2 py-0.5">
                          {r.capacidad} BTU
                        </span>
                      ) : '—'}
                    </td>
                    <td className="px-4 py-3 text-[#171717] text-xs hidden lg:table-cell max-w-[150px] truncate">{r.empresa || '—'}</td>
                    <td className="px-4 py-3 hidden lg:table-cell">
                      {r.area ? (
                        <span className="text-xs font-semibold bg-[#f5f5f5] text-[#0a0a0a] border border-[#f5f5f5] rounded-full px-2 py-0.5">{r.area}</span>
                      ) : '—'}
                    </td>
                    <td className="px-4 py-3 text-[#171717] text-xs hidden xl:table-cell">{r.cultivo || '—'}</td>
                    <td className="px-4 py-3 text-[#737373] text-xs hidden xl:table-cell max-w-[120px] truncate">{r.ubicacion || '—'}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <button onClick={() => { setSeleccion(r); setModal(true); }}
                          className="text-[#0a0a0a] hover:text-[#0a0a0a] text-xs font-semibold hover:underline">Editar</button>
                        <span className="text-[#e5e5e5]">|</span>
                        <button onClick={() => eliminar(r.id)}
                          className="text-[#e7000b] hover:text-[#e7000b] text-xs font-semibold hover:underline">Eliminar</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ModalAC visible={modal} onClose={() => setModal(false)} registro={seleccion}
        onGuardado={() => { setModal(false); cargar(); }} perfil={perfil} />
    </div>
  );
}
