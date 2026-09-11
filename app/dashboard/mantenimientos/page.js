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
function MultiSelectorUps({ upsSel, listaUps, onToggle, onCampo }) {
  const [busqueda, setBusqueda] = useState('');
  if (listaUps.length === 0) return (
    <p className="text-sm text-slate-400 italic py-2">No hay UPS registrados en inventario</p>
  );

  const q = busqueda.trim().toLowerCase();
  const visibles = listaUps.filter(u => {
    if (u.id in upsSel) return true; // mantener seleccionados a la vista aunque no coincidan con la búsqueda
    if (!q) return false; // esperar a que se escriba algo antes de mostrar la lista
    return [u.nombre, u.serie].some(v => (v || '').toLowerCase().includes(q));
  });

  return (
    <div>
      <div className="relative mb-2">
        <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 15.803a7.5 7.5 0 0010.607 0z"/>
        </svg>
        <input type="text" value={busqueda} onChange={e => setBusqueda(e.target.value)}
          placeholder="Buscar por nombre o serie..."
          className="w-full pl-10 pr-3.5 py-2.5 border border-slate-300 rounded-xl text-sm bg-white focus:border-emerald-400 focus:outline-none" />
      </div>
      {visibles.length === 0 ? (
        <p className="text-sm text-slate-400 italic py-2">
          {q ? <>Ningún UPS coincide con &quot;{busqueda}&quot;</> : 'Escribe para buscar un UPS por nombre o serie'}
        </p>
      ) : (
      <div className="space-y-2">
      {visibles.map(u => {
        const sel = u.id in upsSel;
        const datos = upsSel[u.id] || { fecha: '', obs: '' };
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
              <div className="border-t border-emerald-200 px-3 pb-2.5 pt-2 bg-emerald-50 space-y-2">
                <div>
                  <label className="block text-[10px] font-bold text-emerald-700 mb-1">Fecha</label>
                  <input type="date" value={datos.fecha}
                    onChange={e => onCampo(u.id, 'fecha', e.target.value)}
                    className="w-full border border-emerald-200 rounded-lg px-2.5 py-2 text-xs bg-white focus:border-emerald-400 focus:outline-none" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-emerald-700 mb-1">Observaciones de este UPS</label>
                  <textarea value={datos.obs} onChange={e => onCampo(u.id, 'obs', e.target.value)}
                    placeholder="Trabajo realizado, notas adicionales..."
                    rows={2}
                    className="w-full border border-emerald-200 rounded-lg px-2.5 py-2 text-xs bg-white focus:border-emerald-400 focus:outline-none resize-none" />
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

/* ── Multi-selector de impresoras (Ricoh / Canella / Xerox) ──────────────── */
function MultiSelectorImpresoras({ tipoKey, impSel, listaImpresoras, onToggle, onCampo }) {
  const [busqueda, setBusqueda] = useState('');
  const equipos = listaImpresoras.filter(p => (p.empresa || '').toUpperCase().includes(tipoKey.toUpperCase()));

  if (equipos.length === 0) return (
    <p className="text-sm text-slate-400 italic py-2">No hay impresoras {tipoKey} registradas en inventario</p>
  );

  const q = busqueda.trim().toLowerCase();
  const visibles = equipos.filter(p => {
    if (p.id in impSel) return true; // mantener seleccionados a la vista aunque no coincidan con la búsqueda
    if (!q) return false; // esperar a que se escriba algo antes de mostrar la lista
    return [p.modelo, p.activo, p.ubicacion].some(v => (v || '').toString().toLowerCase().includes(q));
  });

  return (
    <div>
      <div className="relative mb-2">
        <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 15.803a7.5 7.5 0 0010.607 0z"/>
        </svg>
        <input type="text" value={busqueda} onChange={e => setBusqueda(e.target.value)}
          placeholder="Buscar por modelo, activo o ubicación..."
          className="w-full pl-10 pr-3.5 py-2.5 border border-slate-300 rounded-xl text-sm bg-white focus:border-violet-400 focus:outline-none" />
      </div>
      {visibles.length === 0 ? (
        <p className="text-sm text-slate-400 italic py-2">
          {q ? <>Ninguna impresora coincide con &quot;{busqueda}&quot;</> : 'Escribe para buscar una impresora'}
        </p>
      ) : (
      <div className="space-y-2">
      {visibles.map(p => {
        const sel = p.id in impSel;
        const datos = impSel[p.id] || { fecha: '', obs: '' };
        return (
          <div key={p.id} className={`border rounded-xl overflow-hidden transition-colors ${
            sel ? 'border-violet-300' : 'border-slate-200'
          }`}>
            <button type="button" onClick={() => onToggle(p.id)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 text-left transition-colors ${
                sel ? 'bg-violet-50' : 'bg-white hover:bg-slate-50'
              }`}>
              <div className={`w-5 h-5 rounded flex items-center justify-center border-2 transition-all shrink-0 ${
                sel ? 'border-violet-500 bg-violet-500' : 'border-slate-300 bg-white'
              }`}>
                {sel && <span className="text-white text-[11px] font-black">✓</span>}
              </div>
              <div className="flex-1 min-w-0">
                <p className={`text-sm font-bold ${sel ? 'text-violet-700' : 'text-slate-700'}`}>🖨️ {p.modelo || 'SIN MODELO'}</p>
                <p className="text-[11px] text-slate-400">
                  {[p.activo ? `Activo: ${p.activo}` : null, p.ubicacion].filter(Boolean).join(' · ') || '—'}
                </p>
              </div>
            </button>
            {sel && (
              <div className="border-t border-violet-200 px-3 pb-2.5 pt-2 bg-violet-50 space-y-2">
                <div>
                  <label className="block text-[10px] font-bold text-violet-700 mb-1">Fecha</label>
                  <input type="date" value={datos.fecha}
                    onChange={e => onCampo(p.id, 'fecha', e.target.value)}
                    className="w-full border border-violet-200 rounded-lg px-2.5 py-2 text-xs bg-white focus:border-violet-400 focus:outline-none" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-violet-700 mb-1">Observaciones de este equipo</label>
                  <textarea value={datos.obs} onChange={e => onCampo(p.id, 'obs', e.target.value)}
                    placeholder="Trabajo realizado, notas adicionales..."
                    rows={2}
                    className="w-full border border-violet-200 rounded-lg px-2.5 py-2 text-xs bg-white focus:border-violet-400 focus:outline-none resize-none" />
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
    return [a.activo, a.numero_orden, a.marca, a.ubicacion].some(v => (v || '').toLowerCase().includes(q));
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
        const datos = acSel[a.id] || { fecha: '', costo: '', gramos: 0 };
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
                <p className={`text-sm font-bold ${sel ? 'text-cyan-700' : 'text-slate-700'}`}>
                  ❄️ {a.activo}{a.numero_orden ? ` · Orden ${a.numero_orden}` : ''}
                </p>
                <p className="text-[11px] text-slate-400">
                  {[a.marca, a.capacidad ? `${a.capacidad} BTU` : null, a.ubicacion].filter(Boolean).join(' · ') || '—'}
                </p>
              </div>
            </button>
            {sel && (
              <div className="border-t border-cyan-200 px-3 pb-2.5 pt-2 bg-cyan-50 space-y-2">
                {a.cultivo && (
                  <p className="text-[11px] text-cyan-800">
                    <span className="font-bold">🌱 Cultivo:</span> {a.cultivo}
                  </p>
                )}
                <div>
                  <label className="block text-[10px] font-bold text-cyan-700 mb-1">Fecha</label>
                  <input type="date" value={datos.fecha}
                    onChange={e => onCampo(a.id, 'fecha', e.target.value)}
                    className="w-full border border-cyan-200 rounded-lg px-2.5 py-2 text-xs bg-white focus:border-cyan-400 focus:outline-none" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-cyan-700 mb-1">Costo</label>
                  <input type="number" min="0" step="0.01" value={datos.costo}
                    onChange={e => onCampo(a.id, 'costo', e.target.value)}
                    placeholder="Ej: 5000"
                    className="w-full border border-cyan-200 rounded-lg px-2.5 py-2 text-xs bg-white focus:border-cyan-400 focus:outline-none" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-cyan-700 mb-1">Cantidad en gramos</label>
                  <input type="number" min="0" value={datos.gramos}
                    onChange={e => onCampo(a.id, 'gramos', e.target.value)}
                    className="w-full border border-cyan-200 rounded-lg px-2.5 py-2 text-xs bg-white focus:border-cyan-400 focus:outline-none" />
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
  fecha: '', tipo: 'Computadoras', equipos: [], ups_sel: {}, ac_sel: {}, imp_sel: {},
  descripcion: '', observaciones: '', finca: '', proxima_fecha: '',
};

const TIPOS_IMPRESORA = ['Ricoh', 'Canella', 'Xerox'];

function ModalMantenimiento({ visible, onClose, registro, onGuardado }) {
  const esNuevo = !registro?.id;
  const [form,     setForm]    = useState({ ...VACIO_FORM });
  const [guardando, setG]      = useState(false);
  const [error,    setError]   = useState('');
  const [listaUps, setListaUps] = useState([]);
  const [listaAc,  setListaAc]  = useState([]);
  const [listaImpresoras, setListaImpresoras] = useState([]);

  const tipo   = tipoInfo(form.tipo);
  const esUps  = form.tipo === 'UPS';
  const esAires = form.tipo === 'Aires';
  const esImpresora = TIPOS_IMPRESORA.includes(form.tipo);

  useEffect(() => {
    if (!visible) return;
    if (registro) {
      const tipoKey = TIPOS_MANT.find(t => t.key === registro.tipo)?.key || 'Computadoras';
      setForm({
        ...VACIO_FORM, ...registro,
        tipo:    tipoKey,
        equipos: Array.isArray(registro.equipos) ? registro.equipos
                 : registro.equipo ? [registro.equipo] : [],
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
    setError('');
  }, [visible, registro]);

  // Intenta preseleccionar la impresora al editar un registro Ricoh/Canella/Xerox
  // (no hay id vinculado, se cruza por texto contra activo/modelo una vez cargado el inventario)
  useEffect(() => {
    if (!visible || !registro || listaImpresoras.length === 0) return;
    const tipoKey = TIPOS_MANT.find(t => t.key === registro.tipo)?.key;
    if (!TIPOS_IMPRESORA.includes(tipoKey)) return;
    const texto = (registro.equipo || '').toUpperCase();
    if (!texto) return;
    const match = listaImpresoras.find(p =>
      (p.modelo && p.modelo.toUpperCase() === texto) || (p.activo && String(p.activo).toUpperCase() === texto)
    );
    if (match) {
      setForm(f => ({ ...f, imp_sel: { [match.id]: {
        fecha: registro.fecha || fechaHoy(),
        obs:   registro.observaciones || '',
      } } }));
    }
  }, [visible, registro, listaImpresoras]);

  useEffect(() => {
    if (visible) {
      supabase.from('ups').select('id, nombre, serie').order('nombre')
        .then(({ data }) => setListaUps(data || []));
      supabase.from('inventario_ac').select('id, activo, numero_orden, marca, capacidad, ubicacion, cultivo, refrigerante_grs').order('activo')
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
    if (!esUps && !esAires && !esImpresora && !form.descripcion.trim()) { setError('La descripción es obligatoria.'); return; }
    setG(true); setError('');
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const uid = session?.user?.id ?? null;
      if (esUps) {
        for (const [upsId, datos] of upsEntries) {
          const ups = listaUps.find(u => u.id === upsId);
          const { error: err } = await supabase.from('mantenimientos').insert({
            tecnico_id:       uid,
            fecha:            datos.fecha           || null,
            tipo:             'UPS',
            ups_id:           upsId,
            equipo:           ups?.nombre           || null,
            descripcion:      null,
            finca:            form.finca.trim().toUpperCase() || null,
            observaciones:    (datos.obs || '').trim().toUpperCase() || null,
          });
          if (err) throw err;
        }
      } else if (esImpresora) {
        for (const [impId, datos] of impEntries) {
          const imp = listaImpresoras.find(p => p.id === impId);
          const { error: err } = await supabase.from('mantenimientos').insert({
            tecnico_id:       uid,
            fecha:            datos.fecha           || null,
            tipo:             form.tipo,
            equipo:           imp?.modelo || imp?.activo || imp?.ubicacion || null,
            descripcion:      null,
            finca:            form.finca.trim().toUpperCase() || null,
            observaciones:    (datos.obs || '').trim().toUpperCase() || null,
          });
          if (err) throw err;
        }
      } else if (esAires) {
        for (const [acId, datos] of acEntries) {
          const ac = listaAc.find(a => a.id === acId);
          const { error: err } = await supabase.from('mantenimientos').insert({
            tecnico_id:          uid,
            fecha:               datos.fecha           || null,
            tipo:                'Aires',
            ac_id:               acId,
            equipo:              ac?.activo            || null,
            descripcion:         null,
            costo:               datos.costo !== '' && datos.costo != null ? Number(datos.costo) : null,
            gramos_refrigerante: datos.gramos !== '' && datos.gramos != null ? Number(datos.gramos) : 0,
            finca:               form.finca.trim().toUpperCase() || null,
            observaciones:       null,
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

          {/* Fecha (Aires/UPS/impresoras la manejan por equipo, más abajo) */}
          {!esAires && !esUps && !esImpresora && (
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">📅 Fecha</label>
              <input type="date" value={form.fecha} onChange={e => set('fecha')(e.target.value)} className={accentCls} />
            </div>
          )}

          {/* Equipos / UPS / Aires / Impresoras */}
          {esUps ? (
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-2">
                🔋 UPS{Object.keys(form.ups_sel).length > 0 ? ` (${Object.keys(form.ups_sel).length} seleccionados)` : ' *'}
              </label>
              <MultiSelectorUps upsSel={form.ups_sel} listaUps={listaUps}
                onToggle={toggleUps} onCampo={setCampoUps} />
            </div>
          ) : esAires ? (
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-2">
                ❄️ Equipos de A/C{Object.keys(form.ac_sel).length > 0 ? ` (${Object.keys(form.ac_sel).length} seleccionados)` : ' *'}
              </label>
              <MultiSelectorAires acSel={form.ac_sel} listaAc={listaAc}
                onToggle={toggleAc} onCampo={setCampoAc} />
            </div>
          ) : esImpresora ? (
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-2">
                🖨️ Equipos {tipo.key}{Object.keys(form.imp_sel).length > 0 ? ` (${Object.keys(form.imp_sel).length} seleccionados)` : ' *'}
              </label>
              <MultiSelectorImpresoras tipoKey={form.tipo} impSel={form.imp_sel} listaImpresoras={listaImpresoras}
                onToggle={toggleImp} onCampo={setCampoImp} />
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

          {/* Finca */}
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">📍 Finca / Localidad</label>
            <input type="text" value={form.finca}
              onChange={e => set('finca')(e.target.value.toUpperCase())}
              placeholder="Nombre de la finca o localidad" className={accentCls} />
          </div>

          {/* Observaciones (solo tipos genéricos; UPS, Aires e impresoras usan observación por equipo) */}
          {!esUps && !esAires && !esImpresora && (
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">📎 Observaciones</label>
              <textarea value={form.observaciones} onChange={e => set('observaciones')(e.target.value.toUpperCase())}
                placeholder="Repuestos utilizados, notas adicionales..." rows={3}
                className={accentCls + ' resize-none'} />
            </div>
          )}

          {/* Próxima fecha (solo tipos genéricos) */}
          {!esUps && !esAires && !esImpresora && (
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

/* ── Meses ───────────────────────────────────────────────────────────────── */
const MESES = ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'];

function equipoTextoDe(r) {
  return Array.isArray(r.equipos) && r.equipos.length ? r.equipos.join(' · ') : (r.equipo || '');
}

/* Filas del calendario según el tipo seleccionado */
function filasParaTipo(tipoKey, { listaAc, listaUps, listaImpresoras }) {
  if (tipoKey === 'Computadoras') return [{ id: '__computadoras__', label: 'COMPUTADORAS' }];
  if (tipoKey === 'Aires')        return listaAc.map(a => ({ id: a.id, label: a.activo || 'SIN CÓDIGO', ac: a }));
  if (tipoKey === 'UPS')          return listaUps.map(u => ({ id: u.id, label: u.nombre || 'SIN NOMBRE' }));
  // Ricoh / Canella / Xerox → inventario de impresoras filtrado por marca (empresa)
  return listaImpresoras
    .filter(p => (p.empresa || '').toUpperCase().includes(tipoKey.toUpperCase()))
    .map(p => ({ id: p.id, label: p.ubicacion || p.modelo || p.activo || 'SIN UBICACIÓN', impresora: p }));
}

/* Registros que caen en una fila+mes+año dados */
function registrosDeCelda(tipoKey, fila, mes, anio, registros) {
  return registros.filter(r => {
    if (r.tipo !== tipoKey || !r.fecha) return false;
    const [y, m] = r.fecha.split('-').map(Number);
    if (y !== anio || (m - 1) !== mes) return false;
    if (tipoKey === 'Computadoras') return true;
    if (tipoKey === 'Aires') return r.ac_id === fila.id;
    if (tipoKey === 'UPS')   return r.ups_id === fila.id;
    // Ricoh / Canella / Xerox: coincidencia de texto contra activo/modelo de la impresora
    const claves = [fila.impresora?.activo, fila.impresora?.modelo].filter(Boolean).map(v => v.toUpperCase());
    if (claves.length === 0) return false;
    const tags = Array.isArray(r.equipos) && r.equipos.length ? r.equipos : (r.equipo ? [r.equipo] : []);
    return tags.some(tag => {
      const t = (tag || '').toUpperCase();
      return claves.some(k => t === k || t.includes(k) || k.includes(t));
    });
  });
}

/* ── Modal de detalle de una celda ──────────────────────────────────────── */
function ModalDetalleCelda({ visible, onClose, titulo, registros, onEditar, onEliminar }) {
  if (!visible) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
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
          {registros.map(r => (
            <div key={r.id} className="border border-slate-200 rounded-xl p-3">
              <p className="text-[10px] text-slate-400 font-semibold mb-1">{fmtFecha(r.fecha)}</p>
              {r.descripcion && <p className="text-sm text-slate-700 mb-1">{r.descripcion}</p>}
              {equipoTextoDe(r) && <p className="text-xs text-slate-500 mb-1">🔧 {equipoTextoDe(r)}</p>}
              <div className="flex flex-wrap gap-1.5 mb-1.5">
                {r.gramos_refrigerante != null && (
                  <span className="text-[10px] text-cyan-700 bg-cyan-50 border border-cyan-200 rounded-lg px-2 py-0.5">
                    🧊 {r.gramos_refrigerante} grs
                  </span>
                )}
                {r.costo != null && (
                  <span className="text-[10px] text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-2 py-0.5">
                    💰 {r.costo}
                  </span>
                )}
                {r.finca && (
                  <span className="text-[10px] text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-2 py-0.5">
                    📍 {r.finca}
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

  const cargar = useCallback(async () => {
    setCargando(true);
    const [{ data: mants }, { data: acs }, { data: upss }, { data: imps }] = await Promise.all([
      supabase.from('mantenimientos').select('*').order('fecha', { ascending: false }),
      supabase.from('inventario_ac').select('id, activo').order('activo'),
      supabase.from('ups').select('id, nombre').order('nombre'),
      supabase.from('impresoras').select('id, activo, empresa, modelo, ubicacion').order('ubicacion'),
    ]);
    setRegistros(mants || []);
    setListaAc(acs || []);
    setListaUps(upss || []);
    setListaImpresoras(imps || []);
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
  const q = busqueda.trim().toLowerCase();
  const filas = filasParaTipo(tipoActivo, { listaAc, listaUps, listaImpresoras })
    .filter(f => !q || f.label.toLowerCase().includes(q));

  function abrirCelda(fila, mesIdx) {
    const regs = registrosDeCelda(tipoActivo, fila, mesIdx, anio, registros);
    if (regs.length === 0) return;
    setCelda({ titulo: `${fila.label} · ${MESES[mesIdx]} ${anio}`, registros: regs });
  }

  return (
    <div className="p-4 sm:p-6 space-y-4 bg-slate-50 min-h-full">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h1 className="text-xl font-black text-slate-800">🔧 Mantenimientos</h1>
          <p className="text-xs text-slate-400 mt-0.5">Calendario anual de mantenimientos técnicos</p>
        </div>
        <button onClick={() => { setSeleccion(null); setModal(true); }}
          className="flex items-center gap-2 bg-[#7c2d12] hover:bg-[#9a3412] text-white text-sm font-bold rounded-xl px-4 py-2.5 shadow-sm transition-colors">
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15"/>
          </svg>
          Nuevo mantenimiento
        </button>
      </div>

      {/* Selector de tipo */}
      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
        {TIPOS_MANT.map(t => (
          <button key={t.key} onClick={() => setTipoActivo(t.key)}
            className={`flex items-center justify-center gap-1.5 px-2.5 py-2.5 rounded-xl border text-xs font-bold transition-all ${
              tipoActivo === t.key ? 'text-white border-transparent shadow-sm' : 'text-slate-600 border-slate-200 bg-white hover:border-slate-300'
            }`}
            style={tipoActivo === t.key ? { background: t.color } : {}}>
            <span>{t.emoji}</span>
            <span>{t.key}</span>
          </button>
        ))}
      </div>

      {/* Año + búsqueda */}
      <div className="flex flex-col sm:flex-row gap-3 bg-white border border-slate-200 rounded-2xl p-3 shadow-sm">
        <div className="flex items-center gap-2 shrink-0">
          <button onClick={() => setAnio(a => a - 1)}
            className="w-8 h-8 rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 flex items-center justify-center">‹</button>
          <span className="text-sm font-bold text-slate-700 w-14 text-center">{anio}</span>
          <button onClick={() => setAnio(a => a + 1)}
            className="w-8 h-8 rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 flex items-center justify-center">›</button>
        </div>
        <div className="relative flex-1">
          <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 15.803a7.5 7.5 0 0010.607 0z"/>
          </svg>
          <input type="text" placeholder={`Buscar en ${tipo.key}...`}
            value={busqueda} onChange={e => setBusqueda(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-slate-300 rounded-xl text-sm bg-white focus:border-orange-400 focus:outline-none" />
        </div>
      </div>

      {/* Calendario */}
      {cargando ? <Spinner /> : filas.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm py-20 text-center">
          <p className="text-4xl mb-3">{tipo.emoji}</p>
          <p className="text-slate-600 font-bold text-sm">Sin equipos para {tipo.key}</p>
          <p className="text-slate-400 text-xs mt-1">
            {q ? 'Prueba con otra búsqueda' : 'Registra equipos en el inventario correspondiente'}
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-slate-100">
                  <th className="sticky left-0 z-10 bg-slate-100 text-left px-3 py-2.5 font-bold text-slate-500 uppercase tracking-wide border-r border-slate-200 min-w-[160px]">
                    {tipoActivo === 'Aires' ? 'N° de activo'
                      : tipoActivo === 'Computadoras' ? 'Equipo'
                      : tipoActivo === 'UPS' ? 'Nombre'
                      : 'Ubicación'}
                  </th>
                  {MESES.map(m => (
                    <th key={m} className="px-2 py-2.5 font-bold text-slate-500 uppercase tracking-wide text-center border-l border-slate-200 min-w-[44px]">{m}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filas.map((fila, i) => (
                  <tr key={fila.id} className={i % 2 === 0 ? 'bg-white' : 'bg-slate-50/60'}>
                    <td className="sticky left-0 z-10 px-3 py-2 font-semibold text-slate-700 border-r border-slate-200 truncate max-w-[200px]"
                      style={{ background: i % 2 === 0 ? '#fff' : '#f8fafc' }}>
                      {fila.label}
                    </td>
                    {MESES.map((_, mesIdx) => {
                      const regs = registrosDeCelda(tipoActivo, fila, mesIdx, anio, registros);
                      const marcado = regs.length > 0;
                      return (
                        <td key={mesIdx} className="p-0.5 border-l border-slate-100 text-center">
                          <button type="button" onClick={() => abrirCelda(fila, mesIdx)}
                            title={marcado ? `${regs.length} registro${regs.length !== 1 ? 's' : ''}` : ''}
                            className={`w-full h-8 rounded-md flex items-center justify-center transition-colors ${
                              marcado ? 'bg-blue-500 hover:bg-blue-600 cursor-pointer' : 'bg-transparent cursor-default'
                            }`}>
                            {marcado && <span className="text-white text-[11px]">🔧</span>}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ModalMantenimiento visible={modal} onClose={() => setModal(false)}
        registro={seleccion} onGuardado={() => { setModal(false); cargar(); }} />

      <ModalDetalleCelda visible={!!celda} onClose={() => setCelda(null)}
        titulo={celda?.titulo || ''} registros={celda?.registros || []}
        onEditar={r => { setCelda(null); setSeleccion(r); setModal(true); }}
        onEliminar={eliminar} />
    </div>
  );
}
