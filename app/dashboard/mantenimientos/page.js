'use client';
import { useEffect, useMemo, useState, useCallback } from 'react';
import { IoAddOutline, IoChevronBack, IoChevronForward, IoSearchOutline } from 'react-icons/io5';
import { supabase } from '../../../lib/supabase';
import Ico from '../../components/Ico';
import { Encabezado, Metricas } from '../../components/Consola';
import { BTN_PRI } from '../../components/Ventana';
import Matriz, { Leyenda, MESES } from './Matriz';

/* ── Tipos (igual que móvil) ─────────────────────────────────────────────── */
const TIPOS_MANT = [
  { key: 'Computadoras', emoji: '💻', color: '#1D4ED8', bg: '#EFF6FF', borde: '#BFDBFE' },
  { key: 'Aires',        emoji: '❄️',  color: '#0891B2', bg: '#ECFEFF', borde: '#A5F3FC' },
  { key: 'UPS',          emoji: '🔋', color: '#059669', bg: '#ECFDF5', borde: '#A7F3D0' },
  { key: 'Ricoh',        emoji: '🖨️', color: '#7C3AED', bg: '#F5F3FF', borde: '#DDD6FE' },
  { key: 'Canella',      emoji: '🖨️', color: '#EA580C', bg: '#FFF7ED', borde: '#FED7AA' },
  { key: 'Xerox',        emoji: '🖨️', color: '#0369A1', bg: '#E0F2FE', borde: '#BAE6FD' },
];

function tipoInfo(key) {
  return TIPOS_MANT.find(t => t.key === key) || TIPOS_MANT[0];
}

function fechaHoy() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}
function fmtFecha(str) {
  if (!str) return '—';
  const [y, mo, d] = str.split('-').map(Number);
  if (isNaN(y)) return str;
  return new Date(y, mo - 1, d).toLocaleDateString('es-CR', { day: 'numeric', month: 'short', year: 'numeric' });
}
function fmtDateTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  return d.toLocaleDateString('es-CR', { day: 'numeric', month: 'short' }) +
    '  ' + d.toLocaleTimeString('es-CR', { hour: '2-digit', minute: '2-digit' });
}

/* ── Multi-selector de UPS ───────────────────────────────────────────────── */
function MultiSelectorUps({ upsSel, listaUps, onToggle, onCampo }) {
  const [busqueda, setBusqueda] = useState('');
  if (listaUps.length === 0) return (
    <p className="text-sm text-slate-400 italic py-2">No hay UPS registrados en inventario</p>
  );

  // Orden estable: los seleccionados se muestran del más reciente al más antiguo,
  // sin reordenarse al buscar nuevos (Object.keys conserva el orden de inserción).
  const seleccionados = Object.keys(upsSel).map(id => listaUps.find(u => u.id === id)).filter(Boolean).reverse();

  const q = busqueda.trim().toLowerCase();
  const resultados = q
    ? listaUps.filter(u => !(u.id in upsSel) && [u.nombre, u.serie].some(v => (v || '').toLowerCase().includes(q)))
    : [];

  return (
    <div>
      <div className="relative mb-2">
        <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 15.803a7.5 7.5 0 0010.607 0z"/>
        </svg>
        <input type="text" value={busqueda} onChange={e => setBusqueda(e.target.value)}
          placeholder="Buscar por nombre o serie..."
          className="w-full pl-10 pr-3.5 py-2.5 border border-slate-300 rounded-xl text-sm bg-white focus:border-indigo-400 focus:outline-none" />
      </div>
      {q && (
        resultados.length === 0 ? (
          <p className="text-sm text-slate-400 italic py-2 mb-2">Ningún UPS coincide con &quot;{busqueda}&quot;</p>
        ) : (
          <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1 mb-3">
            {resultados.map(u => (
              <button key={u.id} type="button" onClick={() => { onToggle(u.id); setBusqueda(''); }}
                className="w-full flex items-center gap-3 px-3 py-2.5 text-left border border-slate-200 rounded-xl bg-white hover:bg-emerald-50 hover:border-emerald-300 transition-colors">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-slate-700"><Ico e="🔋" /> {u.nombre}</p>
                  {u.serie && <p className="text-[11px] text-slate-400">Serie: {u.serie}</p>}
                </div>
                <span className="text-emerald-600 text-lg font-black shrink-0">＋</span>
              </button>
            ))}
          </div>
        )
      )}
      {!q && seleccionados.length === 0 && (
        <p className="text-sm text-slate-400 italic py-2">Escribe para buscar un UPS por nombre o serie</p>
      )}

      {seleccionados.length > 0 && (
        <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
          {seleccionados.map(u => {
            const datos = upsSel[u.id] || { fecha: '', obs: '' };
            return (
              <div key={u.id} className="border border-emerald-300 rounded-xl overflow-hidden">
                <div className="flex items-center gap-3 px-3 py-2.5 bg-emerald-50">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-emerald-700"><Ico e="🔋" /> {u.nombre}</p>
                    {u.serie && <p className="text-[11px] text-slate-400">Serie: {u.serie}</p>}
                  </div>
                  <button type="button" onClick={() => onToggle(u.id)}
                    className="text-slate-400 hover:text-red-500 text-sm font-black shrink-0 px-1">✕</button>
                </div>
                <div className="border-t border-emerald-200 px-3 pb-2.5 pt-2 bg-emerald-50 space-y-2">
                  <div>
                    <label className="block text-[11px] font-bold text-emerald-700 mb-1">Fecha</label>
                    <input type="date" value={datos.fecha}
                      onChange={e => onCampo(u.id, 'fecha', e.target.value)}
                      className="w-full border border-emerald-200 rounded-lg px-2.5 py-2 text-xs bg-white focus:border-indigo-400 focus:outline-none" />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-emerald-700 mb-1">Observaciones de este UPS</label>
                    <textarea value={datos.obs} onChange={e => onCampo(u.id, 'obs', e.target.value)}
                      placeholder="Trabajo realizado, notas adicionales..."
                      rows={2}
                      className="w-full border border-emerald-200 rounded-lg px-2.5 py-2 text-xs bg-white focus:border-indigo-400 focus:outline-none resize-none" />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ── Multi-selector de impresoras (Ricoh / Canella / Xerox) ──────────────── */
function MultiSelectorImpresoras({ tipoKey, impSel, listaImpresoras, onToggle, onCampo }) {
  const [busqueda, setBusqueda] = useState('');
  const equipos = listaImpresoras.filter(p => (p.empresa || '').toUpperCase().includes(tipoKey.toUpperCase()));

  if (equipos.length === 0) return (
    <p className="text-sm text-slate-400 italic py-2">No hay impresoras {tipoKey} registradas en inventario</p>
  );

  // Orden estable: los seleccionados se muestran del más reciente al más antiguo,
  // sin reordenarse al buscar nuevos (Object.keys conserva el orden de inserción).
  const seleccionados = Object.keys(impSel).map(id => equipos.find(p => p.id === id)).filter(Boolean).reverse();

  const q = busqueda.trim().toLowerCase();
  const resultados = q
    ? equipos.filter(p => !(p.id in impSel) && [p.modelo, p.activo, p.ubicacion].some(v => (v || '').toString().toLowerCase().includes(q)))
    : [];

  return (
    <div>
      <div className="relative mb-2">
        <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 15.803a7.5 7.5 0 0010.607 0z"/>
        </svg>
        <input type="text" value={busqueda} onChange={e => setBusqueda(e.target.value)}
          placeholder="Buscar por modelo, activo o ubicación..."
          className="w-full pl-10 pr-3.5 py-2.5 border border-slate-300 rounded-xl text-sm bg-white focus:border-indigo-400 focus:outline-none" />
      </div>
      {q && (
        resultados.length === 0 ? (
          <p className="text-sm text-slate-400 italic py-2 mb-2">Ninguna impresora coincide con &quot;{busqueda}&quot;</p>
        ) : (
          <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1 mb-3">
            {resultados.map(p => (
              <button key={p.id} type="button" onClick={() => { onToggle(p.id); setBusqueda(''); }}
                className="w-full flex items-center gap-3 px-3 py-2.5 text-left border border-slate-200 rounded-xl bg-white hover:bg-indigo-50 hover:border-indigo-300 transition-colors">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-slate-700"><Ico e="🖨" /> {p.modelo || 'SIN MODELO'}</p>
                  <p className="text-[11px] text-slate-400">
                    {[p.activo ? `Activo: ${p.activo}` : null, p.ubicacion].filter(Boolean).join(' · ') || '—'}
                  </p>
                </div>
                <span className="text-indigo-600 text-lg font-black shrink-0">＋</span>
              </button>
            ))}
          </div>
        )
      )}
      {!q && seleccionados.length === 0 && (
        <p className="text-sm text-slate-400 italic py-2">Escribe para buscar una impresora</p>
      )}

      {seleccionados.length > 0 && (
        <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
          {seleccionados.map(p => {
            const datos = impSel[p.id] || { fecha: '', obs: '' };
            return (
              <div key={p.id} className="border border-indigo-300 rounded-xl overflow-hidden">
                <div className="flex items-center gap-3 px-3 py-2.5 bg-indigo-50">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-indigo-700"><Ico e="🖨" /> {p.modelo || 'SIN MODELO'}</p>
                    <p className="text-[11px] text-slate-400">
                      {[p.activo ? `Activo: ${p.activo}` : null, p.ubicacion].filter(Boolean).join(' · ') || '—'}
                    </p>
                  </div>
                  <button type="button" onClick={() => onToggle(p.id)}
                    className="text-slate-400 hover:text-red-500 text-sm font-black shrink-0 px-1">✕</button>
                </div>
                <div className="border-t border-indigo-200 px-3 pb-2.5 pt-2 bg-indigo-50 space-y-2">
                  <div>
                    <label className="block text-[11px] font-bold text-indigo-700 mb-1">Fecha</label>
                    <input type="date" value={datos.fecha}
                      onChange={e => onCampo(p.id, 'fecha', e.target.value)}
                      className="w-full border border-indigo-200 rounded-lg px-2.5 py-2 text-xs bg-white focus:border-indigo-400 focus:outline-none" />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-indigo-700 mb-1">Observaciones de este equipo</label>
                    <textarea value={datos.obs} onChange={e => onCampo(p.id, 'obs', e.target.value)}
                      placeholder="Trabajo realizado, notas adicionales..."
                      rows={2}
                      className="w-full border border-indigo-200 rounded-lg px-2.5 py-2 text-xs bg-white focus:border-indigo-400 focus:outline-none resize-none" />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ── Multi-selector de Aires (A/C) ───────────────────────────────────────── */
function MultiSelectorAires({ acSel, listaAc, onToggle, onCampo }) {
  const [busqueda, setBusqueda] = useState('');
  if (listaAc.length === 0) return (
    <p className="text-sm text-slate-400 italic py-2">No hay equipos de A/C registrados en inventario</p>
  );

  // Orden estable: los seleccionados se muestran del más reciente al más antiguo,
  // sin reordenarse al buscar nuevos (Object.keys conserva el orden de inserción).
  const seleccionados = Object.keys(acSel).map(id => listaAc.find(a => a.id === id)).filter(Boolean).reverse();

  const q = busqueda.trim().toLowerCase();
  const resultados = q
    ? listaAc.filter(a => !(a.id in acSel) && (a.estado || 'Activo') === 'Activo'
        && [a.activo, a.marca, a.ubicacion].some(v => (v || '').toLowerCase().includes(q)))
    : [];

  return (
    <div>
      <div className="relative mb-2">
        <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 15.803a7.5 7.5 0 0010.607 0z"/>
        </svg>
        <input type="text" value={busqueda} onChange={e => setBusqueda(e.target.value)}
          placeholder="Buscar por código de activo..."
          className="w-full pl-10 pr-3.5 py-2.5 border border-slate-300 rounded-xl text-sm bg-white focus:border-indigo-400 focus:outline-none" />
      </div>
      {q && (
        resultados.length === 0 ? (
          <p className="text-sm text-slate-400 italic py-2 mb-2">Ningún equipo coincide con &quot;{busqueda}&quot;</p>
        ) : (
          <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1 mb-3">
            {resultados.map(a => (
              <button key={a.id} type="button" onClick={() => { onToggle(a.id); setBusqueda(''); }}
                className="w-full flex items-center gap-3 px-3 py-2.5 text-left border border-slate-200 rounded-xl bg-white hover:bg-indigo-50 hover:border-indigo-300 transition-colors">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-slate-700">
                    <Ico e="❄" /> {a.activo}
                  </p>
                  <p className="text-[11px] text-slate-400">
                    {[a.marca, a.capacidad ? `${a.capacidad} BTU` : null, a.ubicacion].filter(Boolean).join(' · ') || '—'}
                  </p>
                </div>
                <span className="text-indigo-600 text-lg font-black shrink-0">＋</span>
              </button>
            ))}
          </div>
        )
      )}
      {!q && seleccionados.length === 0 && (
        <p className="text-sm text-slate-400 italic py-2">Escribe para buscar un equipo por código de activo</p>
      )}

      {seleccionados.length > 0 && (
        <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
          {seleccionados.map(a => {
            const datos = acSel[a.id] || { fecha: '', costo: '', gramos: 0 };
            return (
              <div key={a.id} className="border border-indigo-300 rounded-xl overflow-hidden">
                <div className="flex items-center gap-3 px-3 py-2.5 bg-indigo-50">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-indigo-700">
                      <Ico e="❄" /> {a.activo}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {[a.marca, a.capacidad ? `${a.capacidad} BTU` : null, a.ubicacion].filter(Boolean).join(' · ') || '—'}
                    </p>
                  </div>
                  <button type="button" onClick={() => onToggle(a.id)}
                    className="text-slate-400 hover:text-red-500 text-sm font-black shrink-0 px-1">✕</button>
                </div>
                <div className="border-t border-indigo-200 px-3 pb-2.5 pt-2 bg-indigo-50 space-y-2">
                  {a.cultivo && (
                    <p className="text-[11px] text-indigo-800">
                      <span className="font-bold">Cultivo:</span> {a.cultivo}
                    </p>
                  )}
                  {a.ubicacion && (
                    <p className="text-[11px] text-indigo-800">
                      <span className="font-bold">Finca/Localidad:</span> {a.ubicacion}
                    </p>
                  )}
                  <div>
                    <label className="block text-[11px] font-bold text-indigo-700 mb-1">Fecha</label>
                    <input type="date" value={datos.fecha}
                      onChange={e => onCampo(a.id, 'fecha', e.target.value)}
                      className="w-full border border-indigo-200 rounded-lg px-2.5 py-2 text-xs bg-white focus:border-indigo-400 focus:outline-none" />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-indigo-700 mb-1">Costo</label>
                    <input type="number" min="0" step="0.01" value={datos.costo}
                      onChange={e => onCampo(a.id, 'costo', e.target.value)}
                      placeholder="Ej: 5000"
                      className="w-full border border-indigo-200 rounded-lg px-2.5 py-2 text-xs bg-white focus:border-indigo-400 focus:outline-none" />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-indigo-700 mb-1">Cantidad en gramos</label>
                    <input type="number" min="0" value={datos.gramos}
                      onChange={e => onCampo(a.id, 'gramos', e.target.value)}
                      className="w-full border border-indigo-200 rounded-lg px-2.5 py-2 text-xs bg-white focus:border-indigo-400 focus:outline-none" />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ── Modal formulario ────────────────────────────────────────────────────── */
const VACIO_FORM = {
  fecha: '', tipo: 'Computadoras', ups_sel: {}, ac_sel: {}, imp_sel: {},
  cantidad: '', descripcion: '', observaciones: '', finca: '',
};

const TIPOS_IMPRESORA = ['Ricoh', 'Canella', 'Xerox'];

const mayus = v => String(v || '').trim().toUpperCase();

/* Equipos escritos a mano en un registro (así los guarda la app), en mayúsculas */
function equiposEscritos(r) {
  return (Array.isArray(r.equipos) && r.equipos.length ? r.equipos : [r.equipo]).map(mayus).filter(Boolean);
}

async function insertar(fila) {
  const { error } = await supabase.from('mantenimientos').insert(fila);
  if (error) throw error;
}

/* Cambia el registro existente. Si pasa a otro equipo o tipo, suelta el vínculo anterior. */
async function actualizar(registro, fila) {
  const cambios = { ...fila };
  ['ups_id', 'ac_id', 'impresora_id'].forEach(k => { if (registro[k] && !fila[k]) cambios[k] = null; });
  if (!fila.equipo) {
    if (fila.tipo === registro.tipo) delete cambios.equipo; // ya no está en el inventario: conserva su nombre
    else cambios.equipo = null;
  }
  if (registro.equipos?.length && fila.equipo) cambios.equipos = [String(fila.equipo)];
  const { data, error } = await supabase.from('mantenimientos').update(cambios).eq('id', registro.id).select('id');
  if (error) throw error;
  if (!data?.length) throw new Error('No se guardó: el registro ya no existe o no tienes permiso para editarlo.');
}

function ModalMantenimiento({ visible, onClose, registro, onGuardado }) {
  const esNuevo = !registro?.id;
  const [form,     setForm]    = useState({ ...VACIO_FORM });
  const [guardando, setG]      = useState(false);
  const [error,    setError]   = useState('');
  const [originales, setOriginales] = useState([]); // equipos que ya tenía el registro editado
  const [listaUps, setListaUps] = useState([]);
  const [listaAc,  setListaAc]  = useState([]);
  const [listaImpresoras, setListaImpresoras] = useState([]);

  const tipo   = tipoInfo(form.tipo);
  const esUps  = form.tipo === 'UPS';
  const esAires = form.tipo === 'Aires';
  const esImpresora = TIPOS_IMPRESORA.includes(form.tipo);
  const esComputadoras = form.tipo === 'Computadoras';

  useEffect(() => {
    if (!visible) return;
    if (registro) {
      const tipoKey = TIPOS_MANT.find(t => t.key === registro.tipo)?.key || 'Computadoras';
      setForm({
        ...VACIO_FORM, ...registro,
        finca: registro.finca || '', observaciones: registro.observaciones || '',
        tipo:    tipoKey,
        ups_sel: registro.ups_id ? { [registro.ups_id]: {
          fecha: registro.fecha || fechaHoy(),
          obs:   registro.observaciones || '',
        } } : {},
        ac_sel:  registro.ac_id ? { [registro.ac_id]: {
          fecha:  registro.fecha || fechaHoy(),
          costo:  registro.costo ?? '',
          gramos: registro.gramos_refrigerante ?? 0,
        } } : {},
        imp_sel: {},
      });
    } else {
      setForm({ ...VACIO_FORM, fecha: fechaHoy() });
    }
    setOriginales([registro?.ups_id, registro?.ac_id].filter(Boolean));
    setError('');
  }, [visible, registro]);

  // Preselecciona la impresora al editar un registro Ricoh/Canella/Xerox.
  // Registros nuevos guardan impresora_id (vínculo exacto); los viejos, sin ese
  // campo, se cruzan por texto contra activo/modelo como respaldo.
  useEffect(() => {
    if (!visible || !registro || listaImpresoras.length === 0) return;
    const tipoKey = TIPOS_MANT.find(t => t.key === registro.tipo)?.key;
    if (!TIPOS_IMPRESORA.includes(tipoKey)) return;
    const vinculada = registro.impresora_id && listaImpresoras.find(p => p.id === registro.impresora_id);
    const matches = vinculada ? [vinculada] : equiposEscritos(registro).map(texto =>
      listaImpresoras.find(p => mayus(p.activo) === texto) || listaImpresoras.find(p => mayus(p.modelo) === texto)).filter(Boolean);
    if (matches.length) {
      const datos = { fecha: registro.fecha || fechaHoy(), obs: registro.observaciones || '' };
      setForm(f => ({ ...f, imp_sel: Object.fromEntries(matches.map(m => [m.id, datos])) }));
      setOriginales(matches.map(m => m.id));
    }
  }, [visible, registro, listaImpresoras]);

  // Igual para los Aires registrados desde la app, que solo traen el código escrito
  useEffect(() => {
    if (!visible || registro?.tipo !== 'Aires' || registro.ac_id || listaAc.length === 0) return;
    const escritos = equiposEscritos(registro);
    const matches = listaAc.filter(a => a.activo && escritos.includes(mayus(a.activo)));
    if (matches.length) {
      const datos = { fecha: registro.fecha || fechaHoy(), costo: registro.costo ?? '', gramos: registro.gramos_refrigerante ?? 0 };
      setForm(f => ({ ...f, ac_sel: Object.fromEntries(matches.map(m => [m.id, datos])) }));
      setOriginales(matches.map(m => m.id));
    }
  }, [visible, registro, listaAc]);

  useEffect(() => {
    if (visible) {
      supabase.from('ups').select('id, nombre, serie').order('nombre')
        .then(({ data }) => setListaUps(data || []));
      supabase.from('inventario_ac').select('id, activo, marca, capacidad, ubicacion, cultivo, refrigerante_grs, estado').order('activo')
        .then(({ data }) => setListaAc(data || []));
      supabase.from('impresoras').select('id, activo, empresa, modelo, ubicacion').order('modelo')
        .then(({ data }) => setListaImpresoras(data || []));
    }
  }, [visible]);

  const set = campo => val => setForm(f => ({ ...f, [campo]: val }));

  function toggleUps(id) {
    setForm(f => {
      const sel = { ...f.ups_sel };
      if (id in sel) {
        delete sel[id];
      } else {
        sel[id] = { fecha: fechaHoy(), obs: '' };
      }
      return { ...f, ups_sel: sel };
    });
  }

  function toggleAc(id) {
    setForm(f => {
      const sel = { ...f.ac_sel };
      if (id in sel) {
        delete sel[id];
      } else {
        sel[id] = { fecha: fechaHoy(), costo: '', gramos: 0 };
      }
      return { ...f, ac_sel: sel };
    });
  }

  function setCampoAc(id, campo, val) {
    setForm(f => ({ ...f, ac_sel: { ...f.ac_sel, [id]: { ...f.ac_sel[id], [campo]: val } } }));
  }

  function setCampoUps(id, campo, val) {
    setForm(f => ({ ...f, ups_sel: { ...f.ups_sel, [id]: { ...f.ups_sel[id], [campo]: val } } }));
  }

  function toggleImp(id) {
    setForm(f => {
      const sel = { ...f.imp_sel };
      if (id in sel) {
        delete sel[id];
      } else {
        sel[id] = { fecha: fechaHoy(), obs: '' };
      }
      return { ...f, imp_sel: sel };
    });
  }

  function setCampoImp(id, campo, val) {
    setForm(f => ({ ...f, imp_sel: { ...f.imp_sel, [id]: { ...f.imp_sel[id], [campo]: val } } }));
  }

  async function guardar(e) {
    e.preventDefault();
    const upsEntries = Object.entries(form.ups_sel);
    const acEntries   = Object.entries(form.ac_sel);
    const impEntries  = Object.entries(form.imp_sel);
    if (esUps && upsEntries.length === 0) { setError('Selecciona al menos un UPS.'); return; }
    if (esAires && acEntries.length === 0) { setError('Selecciona al menos un equipo de A/C.'); return; }
    if (esImpresora && impEntries.length === 0) { setError('Selecciona al menos un equipo.'); return; }
    if (esComputadoras && !String(form.cantidad).trim()) { setError('Ingresa la cantidad de mantenimientos.'); return; }
    setG(true); setError('');
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const uid = session?.user?.id ?? null;
      if (esComputadoras) {
        const fila = {
          tecnico_id:       uid,
          fecha:            form.fecha                              || null,
          tipo:             form.tipo,
          cantidad:         form.cantidad !== '' && form.cantidad != null ? Number(form.cantidad) : null,
          descripcion:      null,
          observaciones:    form.observaciones.trim().toUpperCase() || null,
        };
        if (esNuevo) await insertar(fila);
        else await actualizar(registro, fila);
      } else {
        // Un registro por equipo: { id del equipo, fila }
        const finca = form.finca.trim().toUpperCase() || null;
        const filas = esUps ? upsEntries.map(([id, datos]) => ({ id, fila: {
          fecha:         datos.fecha || null,
          tipo:          'UPS',
          ups_id:        id,
          equipo:        listaUps.find(u => u.id === id)?.nombre || null,
          finca,
          observaciones: (datos.obs || '').trim().toUpperCase() || null,
        } })) : esImpresora ? impEntries.map(([id, datos]) => {
          const imp = listaImpresoras.find(p => p.id === id);
          return { id, fila: {
            fecha:         datos.fecha || null,
            tipo:          form.tipo,
            impresora_id:  id,
            equipo:        imp?.modelo || imp?.activo || imp?.ubicacion || null,
            finca,
            observaciones: (datos.obs || '').trim().toUpperCase() || null,
          } };
        }) : acEntries.map(([id, datos]) => {
          const ac = listaAc.find(a => a.id === id);
          return { id, fila: {
            fecha:               datos.fecha || null,
            tipo:                'Aires',
            ac_id:               id,
            equipo:              ac?.activo || null,
            costo:               datos.costo !== '' && datos.costo != null ? Number(datos.costo) : null,
            gramos_refrigerante: datos.gramos !== '' && datos.gramos != null ? Number(datos.gramos) : 0,
            finca:               ac?.ubicacion || null,
          } };
        });
        const nueva = { tecnico_id: uid, descripcion: null, observaciones: null };
        if (esNuevo) {
          for (const { fila } of filas) await insertar({ ...nueva, ...fila });
        } else {
          // El registro editado se actualiza; solo los equipos añadidos crean registros nuevos
          const propio = filas.find(f => originales.includes(f.id)) || filas[0];
          await actualizar(registro, propio.fila);
          for (const f of filas) {
            if (f === propio) continue;
            // Un registro de la app puede traer varios equipos: al separarlos conservan sus datos
            const heredado = originales.includes(f.id)
              ? Object.fromEntries(['descripcion', 'observaciones', 'estado', 'tecnico_asignado'].filter(k => registro[k] != null).map(k => [k, registro[k]]))
              : {};
            await insertar({ ...nueva, ...heredado, ...f.fila });
          }
        }
      }
      onGuardado();
    } catch (err) { setError(err.message); }
    finally { setG(false); }
  }

  if (!visible) return null;

  const accentCls = `focus:outline-none border border-slate-300 rounded-xl px-3 py-2 text-sm bg-white w-full`;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-end bg-slate-950/50">
      <div className="w-full max-w-lg bg-white h-full overflow-y-auto shadow-2xl flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b sticky top-0 z-10"
          style={{ background: '#14181d' }}>
          <div>
            <h2 className="text-base font-bold text-white">
              <Ico e={tipo.emoji} /> {esNuevo ? `Nuevo — ${tipo.key}` : `Editar — ${tipo.key}`}
            </h2>
            <p className="text-xs text-white/70 mt-0.5">Registro de mantenimiento técnico</p>
          </div>
          <button onClick={onClose} className="text-white/70 hover:text-white p-1.5 rounded-lg hover:bg-white/10">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12"/>
            </svg>
          </button>
        </div>

        <form onSubmit={guardar} className="flex-1 p-6 space-y-5">
          {error && <p className="text-red-600 text-xs bg-red-50 border border-red-200 rounded-xl px-3 py-2">{error}</p>}

          {/* Tipo */}
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-2">Tipo de mantenimiento</label>
            <div className="grid grid-cols-3 gap-2">
              {TIPOS_MANT.map(t => (
                <button key={t.key} type="button" onClick={() => set('tipo')(t.key)}
                  className={`flex items-center gap-2 px-2.5 py-2 rounded-xl border text-xs font-bold transition-all ${
                    form.tipo === t.key
                      ? 'text-white border-transparent shadow-sm'
                      : 'text-slate-600 border-slate-200 bg-slate-50 hover:border-slate-300'
                  }`}
                  style={form.tipo === t.key ? { background: '#1c5fb0' } : {}}>
                  <span><Ico e={t.emoji} /></span>
                  <span>{t.key}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Fecha (Aires/UPS/impresoras la manejan por equipo, más abajo) */}
          {!esAires && !esUps && !esImpresora && (
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Fecha</label>
              <input type="date" value={form.fecha} onChange={e => set('fecha')(e.target.value)} className={accentCls} />
            </div>
          )}

          {/* Equipos / UPS / Aires / Impresoras */}
          {esUps ? (
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-2">
                UPS{Object.keys(form.ups_sel).length > 0 ? ` (${Object.keys(form.ups_sel).length} seleccionados)` : ' *'}
              </label>
              <MultiSelectorUps upsSel={form.ups_sel} listaUps={listaUps}
                onToggle={toggleUps} onCampo={setCampoUps} />
            </div>
          ) : esAires ? (
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-2">
                Equipos de A/C{Object.keys(form.ac_sel).length > 0 ? ` (${Object.keys(form.ac_sel).length} seleccionados)` : ' *'}
              </label>
              <MultiSelectorAires acSel={form.ac_sel} listaAc={listaAc}
                onToggle={toggleAc} onCampo={setCampoAc} />
            </div>
          ) : esImpresora ? (
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-2">
                Equipos {tipo.key}{Object.keys(form.imp_sel).length > 0 ? ` (${Object.keys(form.imp_sel).length} seleccionados)` : ' *'}
              </label>
              <MultiSelectorImpresoras tipoKey={form.tipo} impSel={form.imp_sel} listaImpresoras={listaImpresoras}
                onToggle={toggleImp} onCampo={setCampoImp} />
            </div>
          ) : (
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Cantidad de mantenimientos *</label>
              <input type="number" min="0" value={form.cantidad}
                onChange={e => set('cantidad')(e.target.value)}
                placeholder="Ej: 5" className={accentCls} />
            </div>
          )}

          {/* Finca (Computadoras no la usa; Aires la toma automáticamente del inventario por equipo) */}
          {!esComputadoras && !esAires && (
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Finca / Localidad</label>
              <input type="text" value={form.finca}
                onChange={e => set('finca')(e.target.value.toUpperCase())}
                placeholder="Nombre de la finca o localidad" className={accentCls} />
            </div>
          )}

          {/* Observaciones (Computadoras la usa como campo único; UPS, Aires e impresoras usan observación por equipo) */}
          {esComputadoras && (
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Observaciones</label>
              <textarea value={form.observaciones} onChange={e => set('observaciones')(e.target.value.toUpperCase())}
                placeholder="Notas adicionales..." rows={3}
                className={accentCls + ' resize-none'} />
            </div>
          )}

          {/* Footer */}
          <div className="sticky bottom-0 bg-white border-t border-slate-100 pt-4 pb-2 -mx-6 px-6 mt-2">
            <button type="submit" disabled={guardando}
              className="w-full text-white font-bold rounded-xl py-3 text-sm transition-colors disabled:opacity-40"
              style={{ background: '#1c5fb0' }}>
              {guardando ? 'Guardando...' : esNuevo ? `${tipo.emoji} Registrar mantenimiento` : 'Guardar cambios'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function equipoTextoDe(r) {
  return Array.isArray(r.equipos) && r.equipos.length ? r.equipos.join(' · ') : (r.equipo || '');
}

/* Parsea "Año de servicio" en formato DD/MM/YYYY → { anio, mes(1-12) } o null */
function parseAnioServicio(str) {
  if (!str) return null;
  const m = String(str).trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) return null;
  const mes = Number(m[2]), anio = Number(m[3]);
  if (!mes || mes < 1 || mes > 12 || !anio) return null;
  return { anio, mes };
}

/* Filas del calendario según el tipo seleccionado */
function filasParaTipo(tipoKey, { listaAc, listaUps, listaImpresoras }) {
  if (tipoKey === 'Computadoras') return [{ id: '__computadoras__', label: 'COMPUTADORAS', detalles: [] }];
  if (tipoKey === 'Aires')        return listaAc
    .filter(a => (a.estado || 'Activo') === 'Activo')
    .sort((a, b) => (Number(a.activo) || 0) - (Number(b.activo) || 0))
    .map(a => ({
      id: a.id, label: String(a.activo || 'SIN CÓDIGO'), ac: a,
      detalles: [a.ubicacion, [a.marca, a.capacidad && `${a.capacidad} BTU`].filter(Boolean).join(' ')],
    }));
  if (tipoKey === 'UPS')          return listaUps.map(u => ({ id: u.id, label: u.nombre || 'SIN NOMBRE', detalles: [u.serie] }));
  // Ricoh / Canella / Xerox → inventario de impresoras filtrado por marca (empresa)
  return listaImpresoras
    .filter(p => (p.empresa || '').toUpperCase().includes(tipoKey.toUpperCase()))
    .map(p => ({ id: p.id, label: p.ubicacion || p.modelo || p.activo || 'SIN UBICACIÓN', impresora: p, detalles: [p.modelo, p.activo] }));
}

// Encabezados de la matriz según el tipo: la columna fija y las de contexto (`detalles` de cada fila)
const COLUMNAS = {
  Computadoras: ['Equipo', []],
  Aires:        ['Activo', ['Ubicación', 'Equipo']],
  UPS:          ['Nombre', ['Serie']],
};
const COLUMNAS_IMPRESORA = ['Ubicación', ['Modelo', 'Activo']];

/* ¿El mantenimiento (ya filtrado por tipo) es del equipo de esta fila? */
function esRegistroDe(tipoKey, fila, r) {
  if (tipoKey === 'Computadoras') return true;
  if (tipoKey === 'Aires') {
    // Desde la app el aire se escribe a mano, sin ac_id: se cruza por su código exacto
    return r.ac_id ? r.ac_id === fila.id : !!fila.ac?.activo && equiposEscritos(r).includes(mayus(fila.ac.activo));
  }
  if (tipoKey === 'UPS')   return r.ups_id === fila.id;
  // Ricoh / Canella / Xerox: vínculo exacto por impresora_id; los registros
  // viejos (sin ese campo) se cruzan por texto contra activo/modelo como respaldo
  if (r.impresora_id) return r.impresora_id === fila.id;
  const claves = [fila.impresora?.activo, fila.impresora?.modelo].filter(Boolean).map(v => String(v).toUpperCase());
  if (claves.length === 0) return false;
  const tags = Array.isArray(r.equipos) && r.equipos.length ? r.equipos : (r.equipo ? [r.equipo] : []);
  return tags.some(tag => {
    const t = (tag || '').toUpperCase();
    return claves.some(k => t === k || t.includes(k) || k.includes(t));
  });
}

/* ¿La incidencia (de la tabla de este tipo) es del equipo de esta fila? */
function esIncidenciaDe(tipoKey, fila, r) {
  if (tipoKey === 'UPS') return r.ups_id === fila.id;
  if (tipoKey === 'Aires') {
    const activo = String(fila.ac?.activo || '').toUpperCase();
    return !!activo && String(r.codigo_activo || '').toUpperCase() === activo;
  }
  return r.impresora_id === fila.id; // Ricoh / Canella / Xerox
}

/* Reparte los registros de un equipo en los doce meses del año elegido */
function conMeses(tipoKey, fila, anio, registros, incidencias) {
  const propios = registros.filter(r => esRegistroDe(tipoKey, fila, r));
  const suyas   = incidencias.filter(r => esIncidenciaDe(tipoKey, fila, r));
  const delMes  = (lista, m) => lista.filter(r => r.fecha.startsWith(`${anio}-${String(m + 1).padStart(2, '0')}`));
  const meses   = MESES.map((_, m) => {
    const regs = delMes(propios, m);
    // Computadoras registra cuántas se atendieron, no un equipo por registro
    const valor = tipoKey === 'Computadoras' && regs.length ? regs.reduce((s, r) => s + (r.cantidad ?? 1), 0) : undefined;
    return { regs, incs: delMes(suyas, m), valor };
  });
  const alta = tipoKey === 'Aires' ? parseAnioServicio(fila.ac?.anio_servicio) : null;
  return {
    ...fila, meses,
    total:  meses.reduce((s, c) => s + (c.valor ?? c.regs.length), 0),
    ultimo: propios.reduce((max, r) => (r.fecha > max ? r.fecha : max), ''),
    alta:   alta && alta.anio * 12 + alta.mes - 1,
  };
}

function tablaComentariosPara(tipo) {
  if (tipo === 'UPS')   return 'comentarios_ups';
  if (tipo === 'Aires') return 'comentarios_ac';
  return 'comentarios_impresora'; // Ricoh / Canella / Xerox
}

/* ── Modal de detalle de una celda ──────────────────────────────────────── */
function ModalDetalleCelda({ visible, onClose, titulo, tipo, registros, incidencias = [], onEditar, onEliminar }) {
  const [avances, setAvances] = useState({}); // { [incidencia_id]: [...comentarios] }

  useEffect(() => {
    if (!visible || incidencias.length === 0) { setAvances({}); return; }
    const tabla = tablaComentariosPara(tipo);
    const ids = incidencias.map(r => r.id);
    supabase.from(tabla).select('*').in('incidencia_id', ids).order('created_at', { ascending: true })
      .then(({ data }) => {
        const porIncidencia = {};
        (data || []).forEach(c => {
          (porIncidencia[c.incidencia_id] ??= []).push(c);
        });
        setAvances(porIncidencia);
      });
  }, [visible, incidencias, tipo]);

  if (!visible) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl max-h-[80vh] flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <h3 className="text-sm font-bold text-slate-800">{titulo}</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700 p-1 rounded-lg hover:bg-slate-100">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12"/>
            </svg>
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
          {incidencias.map(r => (
            <div key={`inc_${r.id}`} className="border border-red-200 bg-red-50/60 rounded-xl p-3">
              <div className="flex items-center justify-between mb-1">
                <p className="text-[11px] text-red-500 font-bold">INCIDENCIA · {fmtFecha(r.fecha)}</p>
                <span className={`text-[11px] font-bold rounded px-2 py-0.5 border ${
                  r.estado === 'abierto' ? 'bg-red-100 text-red-700 border-red-300' : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                }`}>
                  {r.estado === 'abierto' ? 'Abierta' : 'Cerrada'}
                </span>
              </div>
              {r.comentarios && <p className="text-xs text-slate-600 bg-white rounded-lg px-2 py-1.5 border border-red-100">{r.comentarios}</p>}
              {(avances[r.id] || []).length > 0 && (
                <div className="mt-2 space-y-1.5">
                  <p className="text-[11px] font-bold text-red-400">Avances</p>
                  {avances[r.id].map((c, i) => (
                    <div key={c.id || i} className="bg-white rounded-lg px-2 py-1.5 border border-red-100">
                      <p className="text-xs text-slate-600">{c.comentario}</p>
                      <p className="text-[11px] text-slate-400 mt-1 text-right">{fmtDateTime(c.created_at)}</p>
                    </div>
                  ))}
                </div>
              )}
              <p className="text-[11px] text-slate-400 mt-1.5">Gestiónala desde el módulo de Incidencias</p>
            </div>
          ))}
          {registros.map(r => (
            <div key={r.id} className="border border-slate-200 rounded-xl p-3">
              <p className="text-[11px] text-slate-400 font-semibold mb-1">{fmtFecha(r.fecha)}</p>
              {r.descripcion && <p className="text-sm text-slate-700 mb-1">{r.descripcion}</p>}
              {equipoTextoDe(r) && <p className="text-xs text-slate-500 mb-1"><Ico e="🔧" /> {equipoTextoDe(r)}</p>}
              <div className="flex flex-wrap gap-1.5 mb-1.5">
                {r.gramos_refrigerante != null && (
                  <span className="text-[11px] text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-lg px-2 py-0.5">
                    <Ico e="🧊" /> {r.gramos_refrigerante} grs
                  </span>
                )}
                {r.costo != null && (
                  <span className="text-[11px] text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-2 py-0.5">
                    <Ico e="💰" /> {r.costo}
                  </span>
                )}
                {r.cantidad != null && (
                  <span className="text-[11px] text-blue-700 bg-blue-50 border border-blue-200 rounded-lg px-2 py-0.5">
                    <Ico e="🔢" /> {r.cantidad} mantenimiento{r.cantidad !== 1 ? 's' : ''}
                  </span>
                )}
                {r.finca && (
                  <span className="text-[11px] text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-2 py-0.5">
                    <Ico e="📍" /> {r.finca}
                  </span>
                )}
              </div>
              {r.observaciones && <p className="text-xs text-slate-600 bg-slate-50 rounded-lg px-2 py-1.5 mb-1.5">{r.observaciones}</p>}
              <div className="flex items-center gap-3 pt-1">
                <button onClick={() => onEditar(r)} className="text-xs text-blue-600 hover:text-blue-800 font-semibold hover:underline">Editar</button>
                <button onClick={() => onEliminar(r.id)} className="text-xs text-red-400 hover:text-red-600 font-semibold hover:underline">Eliminar</button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ── Página principal ────────────────────────────────────────────────────── */
export default function MantenimientosPage() {
  const [registros,       setRegistros]       = useState([]);
  const [incidenciasUps,  setIncidenciasUps]  = useState([]);
  const [incidenciasAc,   setIncidenciasAc]   = useState([]);
  const [incidenciasImp,  setIncidenciasImp]  = useState([]);
  const [listaAc,         setListaAc]         = useState([]);
  const [listaUps,        setListaUps]        = useState([]);
  const [listaImpresoras, setListaImpresoras] = useState([]);
  const [cargando,        setCargando]        = useState(true);
  const [tipoActivo,      setTipoActivo]      = useState('Computadoras');
  const [anio,            setAnio]            = useState(new Date().getFullYear());
  const [busqueda,        setBusqueda]        = useState('');
  const [modal,           setModal]           = useState(false);
  const [seleccion,       setSeleccion]       = useState(null);
  const [celda,           setCelda]           = useState(null); // { titulo, registros }
  const [filtro,          setFiltro]          = useState('');   // '' | 'sin' | 'inc'

  const cargar = useCallback(async () => {
    setCargando(true);
    const [{ data: mants }, { data: acs }, { data: upss }, { data: imps }, { data: incUps }, { data: incAc }, { data: incImp }] = await Promise.all([
      supabase.from('mantenimientos').select('*').order('fecha', { ascending: false }),
      supabase.from('inventario_ac').select('id, activo, marca, capacidad, ubicacion, anio_servicio, estado').order('activo'),
      supabase.from('ups').select('id, nombre, serie').order('nombre'),
      supabase.from('impresoras').select('id, activo, empresa, modelo, ubicacion').order('ubicacion'),
      supabase.from('incidencias_ups').select('id, ups_id, fecha, estado, comentarios').order('fecha', { ascending: false }),
      supabase.from('incidencias_ac').select('id, codigo_activo, fecha, estado, comentarios').order('fecha', { ascending: false }),
      supabase.from('incidencias_impresoras').select('id, impresora_id, fecha, estado, comentarios').order('fecha', { ascending: false }),
    ]);
    setRegistros(mants || []);
    setListaAc(acs || []);
    setListaUps(upss || []);
    setListaImpresoras(imps || []);
    setIncidenciasUps(incUps || []);
    setIncidenciasAc(incAc || []);
    setIncidenciasImp(incImp || []);
    setCargando(false);
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  async function eliminar(id) {
    if (!confirm('¿Eliminar este mantenimiento?')) return;
    await supabase.from('mantenimientos').delete().eq('id', id);
    setCelda(null);
    cargar();
  }

  const tipo = tipoInfo(tipoActivo);
  const esComputadoras = tipoActivo === 'Computadoras';
  const [titulo, detalles] = COLUMNAS[tipoActivo] || COLUMNAS_IMPRESORA;

  const todas = useMemo(() => {
    // Computadoras no tiene incidencias propias asociadas; los demás tipos sí.
    const incidencias = { UPS: incidenciasUps, Aires: incidenciasAc, Computadoras: [] }[tipoActivo] || incidenciasImp;
    const regs = registros.filter(r => r.tipo === tipoActivo && r.fecha);
    const incs = incidencias.filter(r => r.fecha);
    return filasParaTipo(tipoActivo, { listaAc, listaUps, listaImpresoras }).map(f => conMeses(tipoActivo, f, anio, regs, incs));
  }, [tipoActivo, anio, registros, listaAc, listaUps, listaImpresoras, incidenciasUps, incidenciasAc, incidenciasImp]);

  // Un equipo instalado después del año elegido no cuenta como pendiente
  const sinMantenimiento = f => f.total === 0 && !(f.alta && f.alta >= (anio + 1) * 12);
  const conIncidencia    = f => f.meses.some(m => m.incs.length);

  const q = busqueda.trim().toLowerCase();
  const filas = useMemo(() => todas.filter(f =>
    (!q || [f.label, ...f.detalles].some(v => String(v || '').toLowerCase().includes(q))) &&
    (filtro !== 'sin' || sinMantenimiento(f)) && (filtro !== 'inc' || conIncidencia(f)),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  ), [todas, q, filtro, anio]);

  const total    = todas.reduce((s, f) => s + f.total, 0);
  const abiertas = todas.reduce((s, f) => s + f.meses.reduce((n, m) => n + m.incs.filter(i => i.estado === 'abierto').length, 0), 0);
  const alternar = k => () => setFiltro(f => (f === k ? '' : k));
  const metricas = esComputadoras ? [
    { l: `Mantenimientos ${anio}`, v: total },
    { l: 'Meses con registro', v: todas[0].meses.filter(m => m.regs.length).length },
  ] : [
    { l: 'Equipos', v: todas.length, onClick: () => setFiltro(''), activa: !filtro },
    { l: `Sin mantenimiento ${anio}`, v: todas.filter(sinMantenimiento).length, tono: 'aviso', onClick: alternar('sin'), activa: filtro === 'sin' },
    { l: 'Con incidencias', v: todas.filter(conIncidencia).length, tono: 'mal', onClick: alternar('inc'), activa: filtro === 'inc' },
    { l: 'Incidencias abiertas', v: abiertas },
    { l: `Mantenimientos ${anio}`, v: total },
  ];

  function abrirCelda(fila, mes, soloIncidencias) {
    const { regs, incs } = fila.meses[mes];
    setCelda({ titulo: `${fila.label} · ${MESES[mes]} ${anio}`, tipo: tipoActivo, registros: soloIncidencias ? [] : regs, incidencias: incs });
  }

  const clsAnio = 'w-8 h-8 flex items-center justify-center text-slate-500 hover:bg-slate-50 hover:text-slate-900';

  return (
    <div className="p-4 sm:p-5 space-y-3 bg-slate-50 min-h-full">
      <Encabezado titulo="Mantenimientos" detalle="Matriz anual de mantenimientos técnicos por equipo">
        <button type="button" onClick={() => { setSeleccion(null); setModal(true); }} className={BTN_PRI}>
          <IoAddOutline className="text-base" /> Nuevo mantenimiento
        </button>
      </Encabezado>

      {/* Selector de tipo */}
      <div className="pestanas">
        {TIPOS_MANT.map(t => (
          <button key={t.key} onClick={() => { setTipoActivo(t.key); setFiltro(''); }} data-activa={tipoActivo === t.key} className="pestana">
            <span><Ico e={t.emoji} /></span>
            <span>{t.key}</span>
          </button>
        ))}
      </div>

      {!cargando && <Metricas items={metricas} />}

      {/* Año + búsqueda */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-2">
        <div className="self-start flex items-center shrink-0 bg-white border border-slate-300 rounded-xl overflow-hidden">
          <button type="button" onClick={() => setAnio(a => a - 1)} aria-label="Año anterior" className={clsAnio}><IoChevronBack /></button>
          <span className="w-14 text-center font-mono text-sm text-slate-900 border-x border-slate-200 leading-8">{anio}</span>
          <button type="button" onClick={() => setAnio(a => a + 1)} aria-label="Año siguiente" className={clsAnio}><IoChevronForward /></button>
        </div>
        {!esComputadoras && (
          <div className="relative flex-1">
            <IoSearchOutline aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input type="text" placeholder={`Buscar por ${[titulo, ...detalles].join(', ').toLowerCase()}...`} aria-label="Buscar"
              value={busqueda} onChange={e => setBusqueda(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 border border-slate-300 rounded-xl text-sm bg-white placeholder-slate-400 focus:border-indigo-500 focus:outline-none" />
          </div>
        )}
      </div>

      {/* Matriz */}
      {cargando ? (
        <p className="text-sm text-slate-500 bg-white border border-slate-200 rounded-xl px-4 py-10 text-center">Cargando registros...</p>
      ) : filas.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl px-4 py-10 text-center">
          <p className="text-sm font-medium text-slate-800">Sin equipos para {tipo.key}</p>
          <p className="text-xs text-slate-500 mt-1">
            {q || filtro ? 'Prueba con otra búsqueda o filtro' : 'Registra equipos en el inventario correspondiente'}
          </p>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
            <p className="text-xs text-slate-500">{esComputadoras ? `Año ${anio}` : `${filas.length} de ${todas.length} equipos`}</p>
            <Leyenda computadoras={esComputadoras} aires={tipoActivo === 'Aires'} />
          </div>
          <Matriz key={tipoActivo} filas={filas} titulo={titulo} detalles={detalles} anio={anio} onAbrir={abrirCelda} />
        </>
      )}

      <ModalMantenimiento visible={modal} onClose={() => setModal(false)}
        registro={seleccion} onGuardado={() => { setModal(false); cargar(); }} />

      <ModalDetalleCelda visible={!!celda} onClose={() => setCelda(null)}
        titulo={celda?.titulo || ''} tipo={celda?.tipo} registros={celda?.registros || []} incidencias={celda?.incidencias || []}
        onEditar={r => { setCelda(null); setSeleccion(r); setModal(true); }}
        onEliminar={eliminar} />
    </div>
  );
}
