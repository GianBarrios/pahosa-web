'use client';
import { useEffect, useState, useCallback, useRef } from 'react';
import { supabase } from '../../../lib/supabase';

/* ── Tipos (igual que móvil) ─────────────────────────────────────────────── */
const TIPOS_MANT = [
  { key: 'Computadoras', emoji: '💻', color: '#1D4ED8', bg: '#EFF6FF', borde: '#BFDBFE' },
  { key: 'Aires',        emoji: '❄️',  color: '#0891B2', bg: '#ECFEFF', borde: '#A5F3FC' },
  { key: 'UPS',          emoji: '🔋', color: '#059669', bg: '#ECFDF5', borde: '#A7F3D0' },
  { key: 'Ricoh',        emoji: '🖨️', color: '#7C3AED', bg: '#F5F3FF', borde: '#DDD6FE' },
  { key: 'Canella',      emoji: '🖨️', color: '#EA580C', bg: '#FFF7ED', borde: '#FED7AA' },
  { key: 'Xerox',        emoji: '🖨️', color: '#0369A1', bg: '#E0F2FE', borde: '#BAE6FD' },
];

const ESTADOS    = ['Pendiente', 'En proceso', 'Completado'];
const PRIORIDADES = ['Alta', 'Media', 'Baja'];

function tipoInfo(key) {
  return TIPOS_MANT.find(t => t.key === key) || TIPOS_MANT[0];
}

const BADGE_ESTADO = {
  'Pendiente':  'bg-amber-100 text-amber-700 border-amber-200',
  'En proceso': 'bg-blue-100 text-blue-700 border-blue-200',
  'Completado': 'bg-emerald-100 text-emerald-700 border-emerald-200',
};
const DOT_ESTADO = {
  'Pendiente':  'bg-amber-400',
  'En proceso': 'bg-blue-400',
  'Completado': 'bg-emerald-400',
};
const BADGE_PRIO = {
  'Alta':  'bg-red-50 text-red-600 border-red-200',
  'Media': 'bg-amber-50 text-amber-600 border-amber-200',
  'Baja':  'bg-slate-100 text-slate-500 border-slate-200',
};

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

function Spinner() {
  return (
    <div className="flex justify-center py-20">
      <svg className="w-8 h-8 animate-spin text-orange-500" viewBox="0 0 24 24" fill="none">
        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
      </svg>
    </div>
  );
}

/* ── Multi-tag de equipos ────────────────────────────────────────────────── */
function MultiEquipos({ equipos, onAdd, onRemove, color }) {
  const [texto, setTexto] = useState('');
  const inputRef = useRef(null);
  function agregar() {
    const v = texto.trim().toUpperCase();
    if (!v) return;
    onAdd(v);
    setTexto('');
    inputRef.current?.focus();
  }
  return (
    <div>
      {equipos.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-2">
          {equipos.map((e, i) => (
            <span key={i} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border"
              style={{ color, borderColor: color, background: color + '15' }}>
              {e}
              <button type="button" onClick={() => onRemove(i)}
                className="text-sm leading-none opacity-60 hover:opacity-100 font-black">×</button>
            </span>
          ))}
        </div>
      )}
      <div className="flex gap-2">
        <input ref={inputRef} type="text" value={texto}
          onChange={e => setTexto(e.target.value.toUpperCase())}
          onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), agregar())}
          placeholder="Agregar equipo y presionar Enter..."
          className="flex-1 border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm bg-white focus:outline-none"
          style={{ focusBorderColor: color }} />
        <button type="button" onClick={agregar}
          className="px-3 py-2.5 rounded-xl text-sm font-bold text-white flex items-center gap-1"
          style={{ background: color }}>
          ＋
        </button>
      </div>
    </div>
  );
}

/* ── Multi-selector de UPS ───────────────────────────────────────────────── */
function MultiSelectorUps({ upsSel, listaUps, onToggle, onObs }) {
  const color = '#059669';
  if (listaUps.length === 0) return (
    <p className="text-sm text-slate-400 italic py-2">No hay UPS registrados en inventario</p>
  );
  return (
    <div className="space-y-2">
      {listaUps.map(u => {
        const sel = u.id in upsSel;
        return (
          <div key={u.id} className={`border rounded-xl overflow-hidden transition-colors ${
            sel ? 'border-emerald-300' : 'border-slate-200'
          }`}>
            <button type="button" onClick={() => onToggle(u.id)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 text-left transition-colors ${
                sel ? 'bg-emerald-50' : 'bg-white hover:bg-slate-50'
              }`}>
              <div className={`w-5 h-5 rounded flex items-center justify-center border-2 transition-all shrink-0 ${
                sel ? 'border-emerald-500 bg-emerald-500' : 'border-slate-300 bg-white'
              }`}>
                {sel && <span className="text-white text-[11px] font-black">✓</span>}
              </div>
              <div className="flex-1 min-w-0">
                <p className={`text-sm font-bold ${sel ? 'text-emerald-700' : 'text-slate-700'}`}>🔋 {u.nombre}</p>
                {u.serie && <p className="text-[11px] text-slate-400">Serie: {u.serie}</p>}
              </div>
            </button>
            {sel && (
              <div className="border-t border-emerald-200 px-3 pb-2.5 pt-2 bg-emerald-50">
                <label className="block text-[10px] font-bold text-emerald-700 mb-1">Observación de este UPS</label>
                <textarea value={upsSel[u.id]} onChange={e => onObs(u.id, e.target.value)}
                  placeholder="Trabajo realizado, notas adicionales..."
                  rows={2}
                  className="w-full border border-emerald-200 rounded-lg px-2.5 py-2 text-xs bg-white focus:border-emerald-400 focus:outline-none resize-none" />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/* ── Multi-selector de Aires (A/C) ───────────────────────────────────────── */
function MultiSelectorAires({ acSel, listaAc, onToggle, onCampo }) {
  const [busqueda, setBusqueda] = useState('');
  if (listaAc.length === 0) return (
    <p className="text-sm text-slate-400 italic py-2">No hay equipos de A/C registrados en inventario</p>
  );

  const q = busqueda.trim().toLowerCase();
  const visibles = listaAc.filter(a => {
    if (a.id in acSel) return true; // mantener seleccionados a la vista aunque no coincidan con la búsqueda
    if (!q) return false; // esperar a que se escriba algo antes de mostrar la lista
    return [a.activo, a.marca, a.ubicacion].some(v => (v || '').toLowerCase().includes(q));
  });

  return (
    <div>
      <div className="relative mb-2">
        <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 15.803a7.5 7.5 0 0010.607 0z"/>
        </svg>
        <input type="text" value={busqueda} onChange={e => setBusqueda(e.target.value)}
          placeholder="Buscar por código de activo..."
          className="w-full pl-10 pr-3.5 py-2.5 border border-slate-300 rounded-xl text-sm bg-white focus:border-cyan-400 focus:outline-none" />
      </div>
      {visibles.length === 0 ? (
        <p className="text-sm text-slate-400 italic py-2">
          {q ? <>Ningún equipo coincide con &quot;{busqueda}&quot;</> : 'Escribe para buscar un equipo por código de activo'}
        </p>
      ) : (
      <div className="space-y-2">
      {visibles.map(a => {
        const sel = a.id in acSel;
        const datos = acSel[a.id] || { gramos: '', obs: '' };
        return (
          <div key={a.id} className={`border rounded-xl overflow-hidden transition-colors ${
            sel ? 'border-cyan-300' : 'border-slate-200'
          }`}>
            <button type="button" onClick={() => onToggle(a.id)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 text-left transition-colors ${
                sel ? 'bg-cyan-50' : 'bg-white hover:bg-slate-50'
              }`}>
              <div className={`w-5 h-5 rounded flex items-center justify-center border-2 transition-all shrink-0 ${
                sel ? 'border-cyan-500 bg-cyan-500' : 'border-slate-300 bg-white'
              }`}>
                {sel && <span className="text-white text-[11px] font-black">✓</span>}
              </div>
              <div className="flex-1 min-w-0">
                <p className={`text-sm font-bold ${sel ? 'text-cyan-700' : 'text-slate-700'}`}>❄️ {a.activo}</p>
                <p className="text-[11px] text-slate-400">
                  {[a.marca, a.capacidad ? `${a.capacidad} BTU` : null, a.ubicacion].filter(Boolean).join(' · ') || '—'}
                </p>
              </div>
            </button>
            {sel && (
              <div className="border-t border-cyan-200 px-3 pb-2.5 pt-2 bg-cyan-50 space-y-2">
                <div>
                  <label className="block text-[10px] font-bold text-cyan-700 mb-1">Gramos de refrigerante agregado</label>
                  <input type="number" min="0" value={datos.gramos}
                    onChange={e => onCampo(a.id, 'gramos', e.target.value)}
                    placeholder={a.refrigerante_grs ? `Sugerido: ${a.refrigerante_grs} grs` : 'Ej: 500'}
                    className="w-full border border-cyan-200 rounded-lg px-2.5 py-2 text-xs bg-white focus:border-cyan-400 focus:outline-none" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-cyan-700 mb-1">Observaciones de este equipo</label>
                  <textarea value={datos.obs} onChange={e => onCampo(a.id, 'obs', e.target.value)}
                    placeholder="Trabajo realizado, notas adicionales..."
                    rows={2}
                    className="w-full border border-cyan-200 rounded-lg px-2.5 py-2 text-xs bg-white focus:border-cyan-400 focus:outline-none resize-none" />
                </div>
              </div>
            )}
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
  fecha: '', tipo: 'Computadoras', equipos: [], ups_sel: {}, ac_sel: {},
  tecnico_asignado: '', descripcion: '', estado: 'Pendiente',
  observaciones: '', prioridad: 'Media', finca: '', proxima_fecha: '',
};

function ModalMantenimiento({ visible, onClose, registro, onGuardado }) {
  const esNuevo = !registro?.id;
  const [form,     setForm]    = useState({ ...VACIO_FORM });
  const [guardando, setG]      = useState(false);
  const [error,    setError]   = useState('');
  const [listaUps, setListaUps] = useState([]);
  const [listaAc,  setListaAc]  = useState([]);

  const tipo   = tipoInfo(form.tipo);
  const esUps  = form.tipo === 'UPS';
  const esAires = form.tipo === 'Aires';

  useEffect(() => {
    if (!visible) return;
    if (registro) {
      const tipoKey = TIPOS_MANT.find(t => t.key === registro.tipo)?.key || 'Computadoras';
      setForm({
        ...VACIO_FORM, ...registro,
        tipo:    tipoKey,
        equipos: Array.isArray(registro.equipos) ? registro.equipos
                 : registro.equipo ? [registro.equipo] : [],
        ups_sel: registro.ups_id ? { [registro.ups_id]: registro.observaciones || '' } : {},
        ac_sel:  registro.ac_id ? { [registro.ac_id]: {
          gramos: registro.gramos_refrigerante ?? '',
          obs:    registro.observaciones || '',
        } } : {},
      });
    } else {
      setForm({ ...VACIO_FORM, fecha: fechaHoy() });
    }
    setError('');
  }, [visible, registro]);

  useEffect(() => {
    if (visible) {
      supabase.from('ups').select('id, nombre, serie').order('nombre')
        .then(({ data }) => setListaUps(data || []));
      supabase.from('inventario_ac').select('id, activo, marca, capacidad, ubicacion, refrigerante_grs').order('activo')
        .then(({ data }) => setListaAc(data || []));
    }
  }, [visible]);

  const set = campo => val => setForm(f => ({ ...f, [campo]: val }));

  function toggleUps(id) {
    setForm(f => {
      const sel = { ...f.ups_sel };
      if (id in sel) delete sel[id]; else sel[id] = '';
      return { ...f, ups_sel: sel };
    });
  }

  function toggleAc(id) {
    setForm(f => {
      const sel = { ...f.ac_sel };
      if (id in sel) {
        delete sel[id];
      } else {
        const ac = listaAc.find(a => a.id === id);
        sel[id] = { gramos: ac?.refrigerante_grs ?? '', obs: '' };
      }
      return { ...f, ac_sel: sel };
    });
  }

  function setCampoAc(id, campo, val) {
    setForm(f => ({ ...f, ac_sel: { ...f.ac_sel, [id]: { ...f.ac_sel[id], [campo]: val } } }));
  }

  async function guardar(e) {
    e.preventDefault();
    const upsEntries = Object.entries(form.ups_sel);
    const acEntries   = Object.entries(form.ac_sel);
    if (esUps && upsEntries.length === 0) { setError('Selecciona al menos un UPS.'); return; }
    if (esAires && acEntries.length === 0) { setError('Selecciona al menos un equipo de A/C.'); return; }
    if (!esUps && !esAires && !form.descripcion.trim()) { setError('La descripción es obligatoria.'); return; }
    setG(true); setError('');
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const uid = session?.user?.id ?? null;
      if (esUps) {
        for (const [upsId, obs] of upsEntries) {
          const ups = listaUps.find(u => u.id === upsId);
          const { error: err } = await supabase.from('mantenimientos').insert({
            tecnico_id:       uid,
            fecha:            form.fecha            || null,
            tipo:             'UPS',
            ups_id:           upsId,
            equipo:           ups?.nombre           || null,
            descripcion:      null,
            tecnico_asignado: form.tecnico_asignado.trim().toUpperCase() || null,
            estado:           form.estado,
            prioridad:        form.prioridad,
            finca:            form.finca.trim().toUpperCase() || null,
            observaciones:    obs.trim().toUpperCase() || null,
          });
          if (err) throw err;
        }
      } else if (esAires) {
        for (const [acId, datos] of acEntries) {
          const ac = listaAc.find(a => a.id === acId);
          const { error: err } = await supabase.from('mantenimientos').insert({
            tecnico_id:          uid,
            fecha:               form.fecha            || null,
            tipo:                'Aires',
            ac_id:               acId,
            equipo:              ac?.activo            || null,
            descripcion:         null,
            gramos_refrigerante: datos.gramos !== '' && datos.gramos != null ? Number(datos.gramos) : null,
            tecnico_asignado:    form.tecnico_asignado.trim().toUpperCase() || null,
            estado:              form.estado,
            prioridad:           form.prioridad,
            finca:               form.finca.trim().toUpperCase() || null,
            observaciones:       (datos.obs || '').trim().toUpperCase() || null,
          });
          if (err) throw err;
        }
      } else {
        const fila = {
          tecnico_id:       uid,
          fecha:            form.fecha                              || null,
          tipo:             form.tipo,
          equipos:          form.equipos,
          equipo:           form.equipos.join(' · ')               || null,
          descripcion:      form.descripcion.trim().toUpperCase()  || null,
          tecnico_asignado: form.tecnico_asignado.trim().toUpperCase() || null,
          estado:           form.estado,
          prioridad:        form.prioridad,
          finca:            form.finca.trim().toUpperCase()        || null,
          proxima_fecha:    form.proxima_fecha                     || null,
          observaciones:    form.observaciones.trim().toUpperCase() || null,
        };
        if (esNuevo) {
          const { error: err } = await supabase.from('mantenimientos').insert(fila);
          if (err) throw err;
        } else {
          const { error: err } = await supabase.from('mantenimientos').update(fila).eq('id', registro.id);
          if (err) throw err;
        }
      }
      onGuardado();
    } catch (err) { setError(err.message); }
    finally { setG(false); }
  }

  if (!visible) return null;

  const accentCls = `focus:outline-none border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm bg-white w-full`;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-end bg-black/40 backdrop-blur-sm">
      <div className="w-full max-w-lg bg-white h-full overflow-y-auto shadow-2xl flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b sticky top-0 z-10"
          style={{ background: tipo.color }}>
          <div>
            <h2 className="text-base font-bold text-white">
              {tipo.emoji} {esNuevo ? `Nuevo — ${tipo.key}` : `Editar — ${tipo.key}`}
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
            <label className="block text-xs font-semibold text-slate-600 mb-2">🏷 Tipo de mantenimiento</label>
            <div className="grid grid-cols-3 gap-2">
              {TIPOS_MANT.map(t => (
                <button key={t.key} type="button" onClick={() => set('tipo')(t.key)}
                  className={`flex items-center gap-2 px-2.5 py-2 rounded-xl border text-xs font-bold transition-all ${
                    form.tipo === t.key
                      ? 'text-white border-transparent shadow-sm'
                      : 'text-slate-600 border-slate-200 bg-slate-50 hover:border-slate-300'
                  }`}
                  style={form.tipo === t.key ? { background: t.color } : {}}>
                  <span>{t.emoji}</span>
                  <span>{t.key}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Fecha */}
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">📅 Fecha</label>
            <input type="date" value={form.fecha} onChange={e => set('fecha')(e.target.value)} className={accentCls} />
          </div>

          {/* Equipos / UPS / Aires */}
          {esUps ? (
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-2">
                🔋 UPS{Object.keys(form.ups_sel).length > 0 ? ` (${Object.keys(form.ups_sel).length} seleccionados)` : ' *'}
              </label>
              <MultiSelectorUps upsSel={form.ups_sel} listaUps={listaUps}
                onToggle={toggleUps}
                onObs={(id, obs) => setForm(f => ({ ...f, ups_sel: { ...f.ups_sel, [id]: obs } }))} />
            </div>
          ) : esAires ? (
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-2">
                ❄️ Equipos de A/C{Object.keys(form.ac_sel).length > 0 ? ` (${Object.keys(form.ac_sel).length} seleccionados)` : ' *'}
              </label>
              <MultiSelectorAires acSel={form.ac_sel} listaAc={listaAc}
                onToggle={toggleAc} onCampo={setCampoAc} />
            </div>
          ) : (
            <>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-2">
                  🔧 Equipos{form.equipos.length > 0 ? ` (${form.equipos.length})` : ''}
                </label>
                <MultiEquipos equipos={form.equipos} color={tipo.color}
                  onAdd={e => setForm(f => ({ ...f, equipos: [...f.equipos, e] }))}
                  onRemove={i => setForm(f => ({ ...f, equipos: f.equipos.filter((_, j) => j !== i) }))} />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">📝 Descripción del trabajo *</label>
                <textarea value={form.descripcion} onChange={e => set('descripcion')(e.target.value.toUpperCase())}
                  placeholder="Describe el trabajo realizado o a realizar..." rows={3}
                  className={accentCls + ' resize-none'} />
              </div>
            </>
          )}

          {/* Estado */}
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-2">📊 Estado</label>
            <div className="flex flex-wrap gap-2">
              {ESTADOS.map(e => (
                <button key={e} type="button" onClick={() => set('estado')(e)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all ${
                    form.estado === e ? 'text-white border-transparent' : 'bg-slate-50 text-slate-600 border-slate-300 hover:border-slate-400'
                  }`}
                  style={form.estado === e ? { background: tipo.color } : {}}>
                  {e}
                </button>
              ))}
            </div>
          </div>

          {/* Técnico */}
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">👤 Técnico responsable</label>
            <input type="text" value={form.tecnico_asignado}
              onChange={e => set('tecnico_asignado')(e.target.value.toUpperCase())}
              placeholder="Nombre del técnico" className={accentCls} />
          </div>

          {/* Finca */}
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">📍 Finca / Localidad</label>
            <input type="text" value={form.finca}
              onChange={e => set('finca')(e.target.value.toUpperCase())}
              placeholder="Nombre de la finca o localidad" className={accentCls} />
          </div>

          {/* Prioridad */}
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-2">⚡ Prioridad</label>
            <div className="flex gap-2">
              {PRIORIDADES.map(p => (
                <button key={p} type="button" onClick={() => set('prioridad')(p)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all flex-1 ${
                    form.prioridad === p ? 'text-white border-transparent' : 'bg-slate-50 text-slate-600 border-slate-300'
                  }`}
                  style={form.prioridad === p ? {
                    background: p === 'Alta' ? '#DC2626' : p === 'Media' ? '#D97706' : '#64748B'
                  } : {}}>
                  {p}
                </button>
              ))}
            </div>
          </div>

          {/* Observaciones (solo tipos genéricos; UPS y Aires usan observación por equipo) */}
          {!esUps && !esAires && (
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">📎 Observaciones</label>
              <textarea value={form.observaciones} onChange={e => set('observaciones')(e.target.value.toUpperCase())}
                placeholder="Repuestos utilizados, notas adicionales..." rows={3}
                className={accentCls + ' resize-none'} />
            </div>
          )}

          {/* Próxima fecha (solo tipos genéricos) */}
          {!esUps && !esAires && (
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">📅 Próxima fecha programada</label>
              <input type="date" value={form.proxima_fecha} onChange={e => set('proxima_fecha')(e.target.value)} className={accentCls} />
            </div>
          )}

          {/* Footer */}
          <div className="sticky bottom-0 bg-white border-t border-slate-100 pt-4 pb-2 -mx-6 px-6 mt-2">
            <button type="submit" disabled={guardando}
              className="w-full text-white font-bold rounded-xl py-3 text-sm transition-colors disabled:opacity-40"
              style={{ background: tipo.color }}>
              {guardando ? 'Guardando...' : esNuevo ? `${tipo.emoji} Registrar mantenimiento` : '💾 Guardar cambios'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ── Tarjeta ─────────────────────────────────────────────────────────────── */
function TarjetaMantenimiento({ mant, onEditar, onEliminar }) {
  const t = tipoInfo(mant.tipo);
  const equipoTexto = Array.isArray(mant.equipos) && mant.equipos.length
    ? mant.equipos.join(' · ')
    : (mant.equipo || null);

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden hover:shadow-md transition-shadow">
      <div className="h-1.5" style={{ background: t.color }} />
      <div className="p-4">
        <div className="flex items-start justify-between gap-2 mb-2">
          <div className="flex-1 min-w-0">
            {/* Tipo badge */}
            <div className="flex items-center gap-2 mb-1.5">
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full border"
                style={{ color: t.color, background: t.bg, borderColor: t.borde }}>
                {t.emoji} {mant.tipo || '—'}
              </span>
              {mant.prioridad && (
                <span className={`text-[10px] font-bold border rounded-full px-2 py-0.5 ${BADGE_PRIO[mant.prioridad] || 'bg-slate-100 text-slate-500 border-slate-200'}`}>
                  {mant.prioridad}
                </span>
              )}
            </div>
            {mant.descripcion && (
              <p className="font-bold text-slate-800 text-sm leading-tight line-clamp-2">{mant.descripcion}</p>
            )}
            {equipoTexto && !mant.descripcion && (
              <p className="font-bold text-slate-800 text-sm leading-tight">🔧 {equipoTexto}</p>
            )}
            {equipoTexto && mant.descripcion && (
              <p className="text-xs text-slate-500 mt-0.5 truncate">🔧 {equipoTexto}</p>
            )}
          </div>
          <span className={`text-[10px] font-bold border rounded-full px-2 py-0.5 shrink-0 ${BADGE_ESTADO[mant.estado] || 'bg-slate-100 text-slate-500 border-slate-200'}`}>
            {mant.estado || 'Pendiente'}
          </span>
        </div>

        {(mant.tecnico_asignado || mant.finca) && (
          <div className="flex flex-wrap gap-x-3 text-xs text-slate-500 mb-2">
            {mant.tecnico_asignado && <span>👤 {mant.tecnico_asignado}</span>}
            {mant.finca && <span>📍 {mant.finca}</span>}
          </div>
        )}

        {mant.gramos_refrigerante != null && (
          <p className="text-[10px] text-cyan-700 bg-cyan-50 border border-cyan-200 rounded-lg px-2 py-1 mb-2 inline-block">
            🧊 {mant.gramos_refrigerante} grs de refrigerante
          </p>
        )}

        {mant.observaciones && (
          <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 mb-2 line-clamp-2">
            {mant.observaciones}
          </p>
        )}

        {mant.proxima_fecha && (
          <p className="text-[10px] text-blue-600 bg-blue-50 border border-blue-200 rounded-lg px-2 py-1 mb-2">
            📅 Próximo: {fmtFecha(mant.proxima_fecha)}
          </p>
        )}

        <div className="flex items-center justify-between border-t border-slate-100 pt-2.5 mt-1">
          <p className="text-[10px] text-slate-400">{fmtFecha(mant.fecha)}</p>
          <div className="flex items-center gap-3">
            <button onClick={() => onEditar(mant)} className="text-xs text-blue-600 hover:text-blue-800 font-semibold hover:underline">Editar</button>
            <button onClick={() => onEliminar(mant.id)} className="text-xs text-red-400 hover:text-red-600 font-semibold hover:underline">Eliminar</button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ── Página principal ────────────────────────────────────────────────────── */
export default function MantenimientosPage() {
  const [registros,    setRegistros]    = useState([]);
  const [cargando,     setCargando]     = useState(true);
  const [busqueda,     setBusqueda]     = useState('');
  const [filtroEstado, setFiltroEstado] = useState('');
  const [filtroTipo,   setFiltroTipo]   = useState('');
  const [filtroPrio,   setFiltroPrio]   = useState('');
  const [modal,        setModal]        = useState(false);
  const [seleccion,    setSeleccion]    = useState(null);

  const cargar = useCallback(async () => {
    setCargando(true);
    const { data } = await supabase.from('mantenimientos').select('*').order('created_at', { ascending: false });
    setRegistros(data || []);
    setCargando(false);
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  async function eliminar(id) {
    if (!confirm('¿Eliminar este mantenimiento?')) return;
    await supabase.from('mantenimientos').delete().eq('id', id);
    cargar();
  }

  const filtrados = registros.filter(r => {
    const q  = busqueda.toLowerCase();
    const equipoTexto = Array.isArray(r.equipos) ? r.equipos.join(' ') : (r.equipo || '');
    const okQ = !q || [r.descripcion, equipoTexto, r.finca, r.tipo, r.tecnico_asignado, r.observaciones]
      .some(v => (v || '').toLowerCase().includes(q));
    const okE = !filtroEstado || r.estado === filtroEstado;
    const okT = !filtroTipo  || r.tipo  === filtroTipo;
    const okP = !filtroPrio  || r.prioridad === filtroPrio;
    return okQ && okE && okT && okP;
  });

  const stats = {
    pendientes:  registros.filter(r => r.estado === 'Pendiente').length,
    enProceso:   registros.filter(r => r.estado === 'En proceso').length,
    completados: registros.filter(r => r.estado === 'Completado').length,
    altas:       registros.filter(r => r.prioridad === 'Alta').length,
  };

  const hayFiltro = busqueda || filtroEstado || filtroTipo || filtroPrio;

  return (
    <div className="p-4 sm:p-6 space-y-4 bg-slate-50 min-h-full">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-black text-slate-800">🔧 Mantenimientos</h1>
          <p className="text-xs text-slate-400 mt-0.5">Registro y seguimiento de mantenimientos técnicos</p>
        </div>
        <button onClick={() => { setSeleccion(null); setModal(true); }}
          className="flex items-center gap-2 bg-[#7c2d12] hover:bg-[#9a3412] text-white text-sm font-bold rounded-xl px-4 py-2.5 shadow-sm transition-colors">
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15"/>
          </svg>
          Nuevo mantenimiento
        </button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4">
          <p className="text-2xl font-black text-amber-700">{stats.pendientes}</p>
          <p className="text-xs text-slate-500 mt-0.5">Pendientes</p>
        </div>
        <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4">
          <p className="text-2xl font-black text-blue-700">{stats.enProceso}</p>
          <p className="text-xs text-slate-500 mt-0.5">En proceso</p>
        </div>
        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4">
          <p className="text-2xl font-black text-emerald-700">{stats.completados}</p>
          <p className="text-xs text-slate-500 mt-0.5">Completados</p>
        </div>
        <div className="bg-red-50 border border-red-200 rounded-2xl p-4">
          <p className="text-2xl font-black text-red-700">{stats.altas}</p>
          <p className="text-xs text-slate-500 mt-0.5">Prioridad Alta</p>
        </div>
      </div>

      {/* Filtros */}
      <div className="flex flex-col sm:flex-row gap-3 bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
        <div className="relative flex-1">
          <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 15.803a7.5 7.5 0 0010.607 0z"/>
          </svg>
          <input type="text" placeholder="Buscar por descripción, equipo, finca..."
            value={busqueda} onChange={e => setBusqueda(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 border border-slate-300 rounded-xl text-sm bg-white focus:border-orange-400 focus:outline-none" />
        </div>
        <select value={filtroTipo} onChange={e => setFiltroTipo(e.target.value)}
          className="border border-slate-300 rounded-xl px-3 py-2 text-sm bg-white focus:border-orange-400 focus:outline-none min-w-[140px] text-slate-700">
          <option value="">Todos los tipos</option>
          {TIPOS_MANT.map(t => <option key={t.key} value={t.key}>{t.emoji} {t.key}</option>)}
        </select>
        <select value={filtroEstado} onChange={e => setFiltroEstado(e.target.value)}
          className="border border-slate-300 rounded-xl px-3 py-2 text-sm bg-white focus:border-orange-400 focus:outline-none min-w-[140px] text-slate-700">
          <option value="">Todos los estados</option>
          {ESTADOS.map(e => <option key={e}>{e}</option>)}
        </select>
        <select value={filtroPrio} onChange={e => setFiltroPrio(e.target.value)}
          className="border border-slate-300 rounded-xl px-3 py-2 text-sm bg-white focus:border-orange-400 focus:outline-none min-w-[120px] text-slate-700">
          <option value="">Toda prioridad</option>
          {PRIORIDADES.map(p => <option key={p}>{p}</option>)}
        </select>
        {hayFiltro && (
          <button onClick={() => { setBusqueda(''); setFiltroEstado(''); setFiltroTipo(''); setFiltroPrio(''); }}
            className="text-xs text-slate-400 hover:text-slate-700 border border-slate-200 rounded-xl px-3 py-2 transition-colors whitespace-nowrap">
            ✕ Limpiar
          </button>
        )}
      </div>

      <p className="text-xs text-slate-500 font-medium px-1">
        {filtrados.length} mantenimiento{filtrados.length !== 1 ? 's' : ''}{hayFiltro ? ' encontrados' : ''}
      </p>

      {/* Lista */}
      {cargando ? <Spinner /> : filtrados.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm py-20 text-center">
          <p className="text-4xl mb-3">🔧</p>
          <p className="text-slate-600 font-bold text-sm">Sin mantenimientos</p>
          <p className="text-slate-400 text-xs mt-1">
            {hayFiltro ? 'Prueba con otros filtros' : 'Registra el primer mantenimiento técnico'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtrados.map(mant => (
            <TarjetaMantenimiento key={mant.id} mant={mant}
              onEditar={m => { setSeleccion(m); setModal(true); }}
              onEliminar={eliminar} />
          ))}
        </div>
      )}

      <ModalMantenimiento visible={modal} onClose={() => setModal(false)}
        registro={seleccion} onGuardado={() => { setModal(false); cargar(); }} />
    </div>
  );
}
