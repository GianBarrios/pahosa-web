'use client';
import { useEffect, useState, useCallback } from 'react';
import { supabase } from '../../../lib/supabase';

/* ── Tipos (igual que móvil) ─────────────────────────────────────────────── */
const TIPOS_MANT = [
  { key: 'Computadoras', emoji: '💻', color: '#0a0a0a', bg: '#f5f5f5', borde: '#f5f5f5' },
  { key: 'Aires',        emoji: '❄️',  color: '#e7000b', bg: '#f5f5f5', borde: '#e5e5e5' },
  { key: 'UPS',          emoji: '🔋', color: '#171717', bg: '#f5f5f5', borde: '#e5e5e5' },
  { key: 'Ricoh',        emoji: '🖨️', color: '#171717', bg: '#f5f5f5', borde: '#f5f5f5' },
  { key: 'Canella',      emoji: '🖨️', color: '#171717', bg: '#f5f5f5', borde: '#e5e5e5' },
  { key: 'Xerox',        emoji: '🖨️', color: '#0a0a0a', bg: '#e5e5e5', borde: '#737373' },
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
      <svg className="w-8 h-8 animate-spin text-[#0a0a0a]" viewBox="0 0 24 24" fill="none">
        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
      </svg>
    </div>
  );
}

/* ── Multi-selector de UPS ───────────────────────────────────────────────── */
function MultiSelectorUps({ upsSel, listaUps, onToggle, onCampo }) {
  const [busqueda, setBusqueda] = useState('');
  if (listaUps.length === 0) return (
    <p className="text-sm text-[#737373] italic py-2">No hay UPS registrados en inventario</p>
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
        <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#737373]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 15.803a7.5 7.5 0 0010.607 0z"/>
        </svg>
        <input type="text" value={busqueda} onChange={e => setBusqueda(e.target.value)}
          placeholder="Buscar por nombre o serie..."
          className="w-full pl-10 pr-3.5 py-2.5 border border-[#e5e5e5] rounded-[18px] text-sm bg-white focus:border-[#171717] focus:outline-none" />
      </div>
      {q && (
        resultados.length === 0 ? (
          <p className="text-sm text-[#737373] italic py-2 mb-2">Ningún UPS coincide con &quot;{busqueda}&quot;</p>
        ) : (
          <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1 mb-3">
            {resultados.map(u => (
              <button key={u.id} type="button" onClick={() => { onToggle(u.id); setBusqueda(''); }}
                className="w-full flex items-center gap-3 px-3 py-2.5 text-left border border-[#e5e5e5] rounded-[18px] bg-white hover:bg-[#f5f5f5] hover:border-[#171717] transition-colors">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-[#0a0a0a]">🔋 {u.nombre}</p>
                  {u.serie && <p className="text-[11px] text-[#737373]">Serie: {u.serie}</p>}
                </div>
                <span className="text-[#0a0a0a] text-lg font-black shrink-0">＋</span>
              </button>
            ))}
          </div>
        )
      )}
      {!q && seleccionados.length === 0 && (
        <p className="text-sm text-[#737373] italic py-2">Escribe para buscar un UPS por nombre o serie</p>
      )}

      {seleccionados.length > 0 && (
        <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
          {seleccionados.map(u => {
            const datos = upsSel[u.id] || { fecha: '', obs: '' };
            return (
              <div key={u.id} className="border border-[#171717] rounded-[24px] overflow-hidden">
                <div className="flex items-center gap-3 px-3 py-2.5 bg-[#f5f5f5]">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-[#0a0a0a]">🔋 {u.nombre}</p>
                    {u.serie && <p className="text-[11px] text-[#737373]">Serie: {u.serie}</p>}
                  </div>
                  <button type="button" onClick={() => onToggle(u.id)}
                    className="text-[#737373] hover:text-[#e7000b] text-sm font-black shrink-0 px-1">✕</button>
                </div>
                <div className="border-t border-[#f5f5f5] px-3 pb-2.5 pt-2 bg-[#f5f5f5] space-y-2">
                  <div>
                    <label className="block text-[10px] font-bold text-[#0a0a0a] mb-1">Fecha</label>
                    <input type="date" value={datos.fecha}
                      onChange={e => onCampo(u.id, 'fecha', e.target.value)}
                      className="w-full border border-[#f5f5f5] rounded-[18px] px-2.5 py-2 text-xs bg-white focus:border-[#171717] focus:outline-none" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-[#0a0a0a] mb-1">Observaciones de este UPS</label>
                    <textarea value={datos.obs} onChange={e => onCampo(u.id, 'obs', e.target.value)}
                      placeholder="Trabajo realizado, notas adicionales..."
                      rows={2}
                      className="w-full border border-[#f5f5f5] rounded-[18px] px-2.5 py-2 text-xs bg-white focus:border-[#171717] focus:outline-none resize-none" />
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
    <p className="text-sm text-[#737373] italic py-2">No hay impresoras {tipoKey} registradas en inventario</p>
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
        <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#737373]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 15.803a7.5 7.5 0 0010.607 0z"/>
        </svg>
        <input type="text" value={busqueda} onChange={e => setBusqueda(e.target.value)}
          placeholder="Buscar por modelo, activo o ubicación..."
          className="w-full pl-10 pr-3.5 py-2.5 border border-[#e5e5e5] rounded-[18px] text-sm bg-white focus:border-[#f5f5f5] focus:outline-none" />
      </div>
      {q && (
        resultados.length === 0 ? (
          <p className="text-sm text-[#737373] italic py-2 mb-2">Ninguna impresora coincide con &quot;{busqueda}&quot;</p>
        ) : (
          <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1 mb-3">
            {resultados.map(p => (
              <button key={p.id} type="button" onClick={() => { onToggle(p.id); setBusqueda(''); }}
                className="w-full flex items-center gap-3 px-3 py-2.5 text-left border border-[#e5e5e5] rounded-[18px] bg-white hover:bg-[#f5f5f5] hover:border-[#f5f5f5] transition-colors">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-[#0a0a0a]">🖨️ {p.modelo || 'SIN MODELO'}</p>
                  <p className="text-[11px] text-[#737373]">
                    {[p.activo ? `Activo: ${p.activo}` : null, p.ubicacion].filter(Boolean).join(' · ') || '—'}
                  </p>
                </div>
                <span className="text-[#f5f5f5] text-lg font-black shrink-0">＋</span>
              </button>
            ))}
          </div>
        )
      )}
      {!q && seleccionados.length === 0 && (
        <p className="text-sm text-[#737373] italic py-2">Escribe para buscar una impresora</p>
      )}

      {seleccionados.length > 0 && (
        <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
          {seleccionados.map(p => {
            const datos = impSel[p.id] || { fecha: '', obs: '' };
            return (
              <div key={p.id} className="border border-[#f5f5f5] rounded-[24px] overflow-hidden">
                <div className="flex items-center gap-3 px-3 py-2.5 bg-[#f5f5f5]">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-[#0a0a0a]">🖨️ {p.modelo || 'SIN MODELO'}</p>
                    <p className="text-[11px] text-[#737373]">
                      {[p.activo ? `Activo: ${p.activo}` : null, p.ubicacion].filter(Boolean).join(' · ') || '—'}
                    </p>
                  </div>
                  <button type="button" onClick={() => onToggle(p.id)}
                    className="text-[#737373] hover:text-[#e7000b] text-sm font-black shrink-0 px-1">✕</button>
                </div>
                <div className="border-t border-[#f5f5f5] px-3 pb-2.5 pt-2 bg-[#f5f5f5] space-y-2">
                  <div>
                    <label className="block text-[10px] font-bold text-[#0a0a0a] mb-1">Fecha</label>
                    <input type="date" value={datos.fecha}
                      onChange={e => onCampo(p.id, 'fecha', e.target.value)}
                      className="w-full border border-[#f5f5f5] rounded-[18px] px-2.5 py-2 text-xs bg-white focus:border-[#f5f5f5] focus:outline-none" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-[#0a0a0a] mb-1">Observaciones de este equipo</label>
                    <textarea value={datos.obs} onChange={e => onCampo(p.id, 'obs', e.target.value)}
                      placeholder="Trabajo realizado, notas adicionales..."
                      rows={2}
                      className="w-full border border-[#f5f5f5] rounded-[18px] px-2.5 py-2 text-xs bg-white focus:border-[#f5f5f5] focus:outline-none resize-none" />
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
    <p className="text-sm text-[#737373] italic py-2">No hay equipos de A/C registrados en inventario</p>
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
        <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#737373]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 15.803a7.5 7.5 0 0010.607 0z"/>
        </svg>
        <input type="text" value={busqueda} onChange={e => setBusqueda(e.target.value)}
          placeholder="Buscar por código de activo..."
          className="w-full pl-10 pr-3.5 py-2.5 border border-[#e5e5e5] rounded-[18px] text-sm bg-white focus:border-[#171717] focus:outline-none" />
      </div>
      {q && (
        resultados.length === 0 ? (
          <p className="text-sm text-[#737373] italic py-2 mb-2">Ningún equipo coincide con &quot;{busqueda}&quot;</p>
        ) : (
          <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1 mb-3">
            {resultados.map(a => (
              <button key={a.id} type="button" onClick={() => { onToggle(a.id); setBusqueda(''); }}
                className="w-full flex items-center gap-3 px-3 py-2.5 text-left border border-[#e5e5e5] rounded-[18px] bg-white hover:bg-[#f5f5f5] hover:border-[#171717] transition-colors">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-[#0a0a0a]">
                    ❄️ {a.activo}
                  </p>
                  <p className="text-[11px] text-[#737373]">
                    {[a.marca, a.capacidad ? `${a.capacidad} BTU` : null, a.ubicacion].filter(Boolean).join(' · ') || '—'}
                  </p>
                </div>
                <span className="text-[#0a0a0a] text-lg font-black shrink-0">＋</span>
              </button>
            ))}
          </div>
        )
      )}
      {!q && seleccionados.length === 0 && (
        <p className="text-sm text-[#737373] italic py-2">Escribe para buscar un equipo por código de activo</p>
      )}

      {seleccionados.length > 0 && (
        <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
          {seleccionados.map(a => {
            const datos = acSel[a.id] || { fecha: '', costo: '', gramos: 0 };
            return (
              <div key={a.id} className="border border-[#171717] rounded-[24px] overflow-hidden">
                <div className="flex items-center gap-3 px-3 py-2.5 bg-[#f5f5f5]">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-[#0a0a0a]">
                      ❄️ {a.activo}
                    </p>
                    <p className="text-[11px] text-[#737373]">
                      {[a.marca, a.capacidad ? `${a.capacidad} BTU` : null, a.ubicacion].filter(Boolean).join(' · ') || '—'}
                    </p>
                  </div>
                  <button type="button" onClick={() => onToggle(a.id)}
                    className="text-[#737373] hover:text-[#e7000b] text-sm font-black shrink-0 px-1">✕</button>
                </div>
                <div className="border-t border-[#f5f5f5] px-3 pb-2.5 pt-2 bg-[#f5f5f5] space-y-2">
                  {a.cultivo && (
                    <p className="text-[11px] text-[#0a0a0a]">
                      <span className="font-bold">🌱 Cultivo:</span> {a.cultivo}
                    </p>
                  )}
                  {a.ubicacion && (
                    <p className="text-[11px] text-[#0a0a0a]">
                      <span className="font-bold">📍 Finca/Localidad:</span> {a.ubicacion}
                    </p>
                  )}
                  <div>
                    <label className="block text-[10px] font-bold text-[#0a0a0a] mb-1">Fecha</label>
                    <input type="date" value={datos.fecha}
                      onChange={e => onCampo(a.id, 'fecha', e.target.value)}
                      className="w-full border border-[#f5f5f5] rounded-[18px] px-2.5 py-2 text-xs bg-white focus:border-[#171717] focus:outline-none" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-[#0a0a0a] mb-1">Costo</label>
                    <input type="number" min="0" step="0.01" value={datos.costo}
                      onChange={e => onCampo(a.id, 'costo', e.target.value)}
                      placeholder="Ej: 5000"
                      className="w-full border border-[#f5f5f5] rounded-[18px] px-2.5 py-2 text-xs bg-white focus:border-[#171717] focus:outline-none" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-[#0a0a0a] mb-1">Cantidad en gramos</label>
                    <input type="number" min="0" value={datos.gramos}
                      onChange={e => onCampo(a.id, 'gramos', e.target.value)}
                      className="w-full border border-[#f5f5f5] rounded-[18px] px-2.5 py-2 text-xs bg-white focus:border-[#171717] focus:outline-none" />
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
  const esComputadoras = form.tipo === 'Computadoras';

  useEffect(() => {
    if (!visible) return;
    if (registro) {
      const tipoKey = TIPOS_MANT.find(t => t.key === registro.tipo)?.key || 'Computadoras';
      setForm({
        ...VACIO_FORM, ...registro,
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
    setError('');
  }, [visible, registro]);

  // Preselecciona la impresora al editar un registro Ricoh/Canella/Xerox.
  // Registros nuevos guardan impresora_id (vínculo exacto); los viejos, sin ese
  // campo, se cruzan por texto contra activo/modelo como respaldo.
  useEffect(() => {
    if (!visible || !registro || listaImpresoras.length === 0) return;
    const tipoKey = TIPOS_MANT.find(t => t.key === registro.tipo)?.key;
    if (!TIPOS_IMPRESORA.includes(tipoKey)) return;
    let match = registro.impresora_id ? listaImpresoras.find(p => p.id === registro.impresora_id) : null;
    if (!match) {
      const texto = (registro.equipo || '').toUpperCase();
      if (!texto) return;
      match = listaImpresoras.find(p =>
        (p.modelo && p.modelo.toUpperCase() === texto) || (p.activo && String(p.activo).toUpperCase() === texto)
      );
    }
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
            impresora_id:     impId,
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
            finca:               ac?.ubicacion || null,
            observaciones:       null,
          });
          if (err) throw err;
        }
      } else {
        const fila = {
          tecnico_id:       uid,
          fecha:            form.fecha                              || null,
          tipo:             form.tipo,
          cantidad:         form.cantidad !== '' && form.cantidad != null ? Number(form.cantidad) : null,
          descripcion:      null,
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

  const accentCls = `focus:outline-none border border-[#e5e5e5] rounded-[18px] px-3.5 py-2.5 text-sm bg-white w-full`;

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
          <button onClick={onClose} className="text-white/70 hover:text-white p-1.5 rounded-[18px] hover:bg-white/10">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12"/>
            </svg>
          </button>
        </div>

        <form onSubmit={guardar} className="flex-1 p-6 space-y-5">
          {error && <p className="text-[#e7000b] text-xs bg-[#fee2e2] border border-[#e7000b] rounded-[18px] px-3 py-2">{error}</p>}

          {/* Tipo */}
          <div>
            <label className="block text-xs font-semibold text-[#171717] mb-2">🏷 Tipo de mantenimiento</label>
            <div className="grid grid-cols-3 gap-2">
              {TIPOS_MANT.map(t => (
                <button key={t.key} type="button" onClick={() => set('tipo')(t.key)}
                  className={`flex items-center gap-2 px-2.5 py-2 rounded-[18px] border text-xs font-bold transition-all ${
                    form.tipo === t.key
                      ? 'text-white border-transparent shadow-sm'
                      : 'text-[#171717] border-[#e5e5e5] bg-[#f5f5f5] hover:border-[#e5e5e5]'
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
              <label className="block text-xs font-semibold text-[#171717] mb-1">📅 Fecha</label>
              <input type="date" value={form.fecha} onChange={e => set('fecha')(e.target.value)} className={accentCls} />
            </div>
          )}

          {/* Equipos / UPS / Aires / Impresoras */}
          {esUps ? (
            <div>
              <label className="block text-xs font-semibold text-[#171717] mb-2">
                🔋 UPS{Object.keys(form.ups_sel).length > 0 ? ` (${Object.keys(form.ups_sel).length} seleccionados)` : ' *'}
              </label>
              <MultiSelectorUps upsSel={form.ups_sel} listaUps={listaUps}
                onToggle={toggleUps} onCampo={setCampoUps} />
            </div>
          ) : esAires ? (
            <div>
              <label className="block text-xs font-semibold text-[#171717] mb-2">
                ❄️ Equipos de A/C{Object.keys(form.ac_sel).length > 0 ? ` (${Object.keys(form.ac_sel).length} seleccionados)` : ' *'}
              </label>
              <MultiSelectorAires acSel={form.ac_sel} listaAc={listaAc}
                onToggle={toggleAc} onCampo={setCampoAc} />
            </div>
          ) : esImpresora ? (
            <div>
              <label className="block text-xs font-semibold text-[#171717] mb-2">
                🖨️ Equipos {tipo.key}{Object.keys(form.imp_sel).length > 0 ? ` (${Object.keys(form.imp_sel).length} seleccionados)` : ' *'}
              </label>
              <MultiSelectorImpresoras tipoKey={form.tipo} impSel={form.imp_sel} listaImpresoras={listaImpresoras}
                onToggle={toggleImp} onCampo={setCampoImp} />
            </div>
          ) : (
            <div>
              <label className="block text-xs font-semibold text-[#171717] mb-1">🔢 Cantidad de mantenimientos *</label>
              <input type="number" min="0" value={form.cantidad}
                onChange={e => set('cantidad')(e.target.value)}
                placeholder="Ej: 5" className={accentCls} />
            </div>
          )}

          {/* Finca (Computadoras no la usa; Aires la toma automáticamente del inventario por equipo) */}
          {!esComputadoras && !esAires && (
            <div>
              <label className="block text-xs font-semibold text-[#171717] mb-1">📍 Finca / Localidad</label>
              <input type="text" value={form.finca}
                onChange={e => set('finca')(e.target.value.toUpperCase())}
                placeholder="Nombre de la finca o localidad" className={accentCls} />
            </div>
          )}

          {/* Observaciones (Computadoras la usa como campo único; UPS, Aires e impresoras usan observación por equipo) */}
          {esComputadoras && (
            <div>
              <label className="block text-xs font-semibold text-[#171717] mb-1">📎 Observaciones</label>
              <textarea value={form.observaciones} onChange={e => set('observaciones')(e.target.value.toUpperCase())}
                placeholder="Notas adicionales..." rows={3}
                className={accentCls + ' resize-none'} />
            </div>
          )}

          {/* Footer */}
          <div className="sticky bottom-0 bg-white border-t border-[#e5e5e5] pt-4 pb-2 -mx-6 px-6 mt-2">
            <button type="submit" disabled={guardando}
              className="w-full text-white font-bold rounded-[18px] py-3 text-sm transition-colors disabled:opacity-40"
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
  if (tipoKey === 'Computadoras') return [{ id: '__computadoras__', label: 'COMPUTADORAS' }];
  if (tipoKey === 'Aires')        return listaAc
    .filter(a => (a.estado || 'Activo') === 'Activo')
    .sort((a, b) => (Number(a.activo) || 0) - (Number(b.activo) || 0))
    .map(a => ({ id: a.id, label: a.activo || 'SIN CÓDIGO', ac: a }));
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
    // Ricoh / Canella / Xerox: vínculo exacto por impresora_id; los registros
    // viejos (sin ese campo) se cruzan por texto contra activo/modelo como respaldo
    if (r.impresora_id) return r.impresora_id === fila.id;
    const claves = [fila.impresora?.activo, fila.impresora?.modelo].filter(Boolean).map(v => v.toUpperCase());
    if (claves.length === 0) return false;
    const tags = Array.isArray(r.equipos) && r.equipos.length ? r.equipos : (r.equipo ? [r.equipo] : []);
    return tags.some(tag => {
      const t = (tag || '').toUpperCase();
      return claves.some(k => t === k || t.includes(k) || k.includes(t));
    });
  });
}

/* Incidencias de UPS que caen en una fila+mes+año dados */
function incidenciasUpsDeCelda(fila, mes, anio, incidencias) {
  return incidencias.filter(r => {
    if (!r.fecha || r.ups_id !== fila.id) return false;
    const [y, m] = r.fecha.split('-').map(Number);
    return y === anio && (m - 1) === mes;
  });
}

/* ── Modal de detalle de una celda ──────────────────────────────────────── */
function ModalDetalleCelda({ visible, onClose, titulo, registros, incidencias = [], onEditar, onEliminar }) {
  if (!visible) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <div className="w-full max-w-md bg-white rounded-[24px] shadow-2xl max-h-[80vh] flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#e5e5e5]">
          <h3 className="text-sm font-bold text-[#0a0a0a]">{titulo}</h3>
          <button onClick={onClose} className="text-[#737373] hover:text-[#0a0a0a] p-1 rounded-[18px] hover:bg-[#e5e5e5]">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12"/>
            </svg>
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
          {incidencias.map(r => (
            <div key={`inc_${r.id}`} className="border border-[#e7000b] bg-[#fee2e2]/60 rounded-[18px] p-3">
              <div className="flex items-center justify-between mb-1">
                <p className="text-[10px] text-[#e7000b] font-bold">⚠️ INCIDENCIA · {fmtFecha(r.fecha)}</p>
                <span className={`text-[10px] font-bold rounded-full px-2 py-0.5 border ${
                  r.estado === 'abierto' ? 'bg-[#fee2e2] text-[#e7000b] border-[#e7000b]' : 'bg-[#f5f5f5] text-[#0a0a0a] border-[#f5f5f5]'
                }`}>
                  {r.estado === 'abierto' ? '🔴 Abierta' : '✅ Cerrada'}
                </span>
              </div>
              {r.comentarios && <p className="text-xs text-[#171717] bg-white rounded-[18px] px-2 py-1.5 border border-[#fee2e2]">{r.comentarios}</p>}
              <p className="text-[10px] text-[#737373] mt-1.5">Gestiónala desde el módulo de Incidencias</p>
            </div>
          ))}
          {registros.map(r => (
            <div key={r.id} className="border border-[#e5e5e5] rounded-[18px] p-3">
              <p className="text-[10px] text-[#737373] font-semibold mb-1">{fmtFecha(r.fecha)}</p>
              {r.descripcion && <p className="text-sm text-[#0a0a0a] mb-1">{r.descripcion}</p>}
              {equipoTextoDe(r) && <p className="text-xs text-[#737373] mb-1">🔧 {equipoTextoDe(r)}</p>}
              <div className="flex flex-wrap gap-1.5 mb-1.5">
                {r.gramos_refrigerante != null && (
                  <span className="text-[10px] text-[#0a0a0a] bg-[#f5f5f5] border border-[#f5f5f5] rounded-[18px] px-2 py-0.5">
                    🧊 {r.gramos_refrigerante} grs
                  </span>
                )}
                {r.costo != null && (
                  <span className="text-[10px] text-[#0a0a0a] bg-[#f5f5f5] border border-[#f5f5f5] rounded-[18px] px-2 py-0.5">
                    💰 {r.costo}
                  </span>
                )}
                {r.cantidad != null && (
                  <span className="text-[10px] text-[#0a0a0a] bg-[#f5f5f5] border border-[#f5f5f5] rounded-[18px] px-2 py-0.5">
                    🔢 {r.cantidad} mantenimiento{r.cantidad !== 1 ? 's' : ''}
                  </span>
                )}
                {r.finca && (
                  <span className="text-[10px] text-[#171717] bg-[#f5f5f5] border border-[#e5e5e5] rounded-[18px] px-2 py-0.5">
                    📍 {r.finca}
                  </span>
                )}
              </div>
              {r.observaciones && <p className="text-xs text-[#171717] bg-[#f5f5f5] rounded-[18px] px-2 py-1.5 mb-1.5">{r.observaciones}</p>}
              <div className="flex items-center gap-3 pt-1">
                <button onClick={() => onEditar(r)} className="text-xs text-[#0a0a0a] hover:text-[#0a0a0a] font-semibold hover:underline">Editar</button>
                <button onClick={() => onEliminar(r.id)} className="text-xs text-[#e7000b] hover:text-[#e7000b] font-semibold hover:underline">Eliminar</button>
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
    const [{ data: mants }, { data: acs }, { data: upss }, { data: imps }, { data: incUps }] = await Promise.all([
      supabase.from('mantenimientos').select('*').order('fecha', { ascending: false }),
      supabase.from('inventario_ac').select('id, activo, anio_servicio, estado').order('activo'),
      supabase.from('ups').select('id, nombre').order('nombre'),
      supabase.from('impresoras').select('id, activo, empresa, modelo, ubicacion').order('ubicacion'),
      supabase.from('incidencias_ups').select('id, ups_id, fecha, estado, comentarios').order('fecha', { ascending: false }),
    ]);
    setRegistros(mants || []);
    setListaAc(acs || []);
    setListaUps(upss || []);
    setListaImpresoras(imps || []);
    setIncidenciasUps(incUps || []);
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
    const incs = tipoActivo === 'UPS' ? incidenciasUpsDeCelda(fila, mesIdx, anio, incidenciasUps) : [];
    if (regs.length === 0 && incs.length === 0) return;
    setCelda({ titulo: `${fila.label} · ${MESES[mesIdx]} ${anio}`, registros: regs, incidencias: incs });
  }

  function abrirCeldaIncidencias(fila, mesIdx) {
    const incs = incidenciasUpsDeCelda(fila, mesIdx, anio, incidenciasUps);
    if (incs.length === 0) return;
    setCelda({ titulo: `${fila.label} · ${MESES[mesIdx]} ${anio}`, registros: [], incidencias: incs });
  }

  return (
    <div className="p-4 sm:p-6 space-y-4 bg-[#f5f5f5] min-h-full">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h1 className="text-xl font-black text-[#0a0a0a]">🔧 Mantenimientos</h1>
          <p className="text-xs text-[#737373] mt-0.5">Calendario anual de mantenimientos técnicos</p>
        </div>
        <button onClick={() => { setSeleccion(null); setModal(true); }}
          className="flex items-center gap-2 bg-[#0a0a0a] hover:bg-[#171717] text-white hover:text-[#0a0a0a] text-sm font-bold rounded-[18px] px-4 py-2.5 shadow-sm transition-colors">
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
            className={`flex items-center justify-center gap-1.5 px-2.5 py-2.5 rounded-[18px] border text-xs font-bold transition-all ${
              tipoActivo === t.key ? 'text-white border-transparent shadow-sm' : 'text-[#171717] border-[#e5e5e5] bg-white hover:border-[#e5e5e5]'
            }`}
            style={tipoActivo === t.key ? { background: t.color } : {}}>
            <span>{t.emoji}</span>
            <span>{t.key}</span>
          </button>
        ))}
      </div>

      {/* Año + búsqueda */}
      <div className="flex flex-col sm:flex-row gap-3 bg-white border border-[#e5e5e5] rounded-[24px] p-3 shadow-sm">
        <div className="flex items-center gap-2 shrink-0">
          <button onClick={() => setAnio(a => a - 1)}
            className="w-8 h-8 rounded-[18px] border border-[#e5e5e5] text-[#737373] hover:bg-[#f5f5f5] flex items-center justify-center">‹</button>
          <span className="text-sm font-bold text-[#0a0a0a] w-14 text-center">{anio}</span>
          <button onClick={() => setAnio(a => a + 1)}
            className="w-8 h-8 rounded-[18px] border border-[#e5e5e5] text-[#737373] hover:bg-[#f5f5f5] flex items-center justify-center">›</button>
        </div>
        <div className="relative flex-1">
          <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#737373]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 15.803a7.5 7.5 0 0010.607 0z"/>
          </svg>
          <input type="text" placeholder={`Buscar en ${tipo.key}...`}
            value={busqueda} onChange={e => setBusqueda(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-[#e5e5e5] rounded-[18px] text-sm bg-white focus:border-[#171717] focus:outline-none" />
        </div>
      </div>

      {/* Calendario */}
      {cargando ? <Spinner /> : filas.length === 0 ? (
        <div className="bg-white rounded-[24px] border border-[#e5e5e5] shadow-sm py-20 text-center">
          <p className="text-4xl mb-3">{tipo.emoji}</p>
          <p className="text-[#171717] font-bold text-sm">Sin equipos para {tipo.key}</p>
          <p className="text-[#737373] text-xs mt-1">
            {q ? 'Prueba con otra búsqueda' : 'Registra equipos en el inventario correspondiente'}
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-[24px] border border-[#e5e5e5] shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-[#e5e5e5]">
                  <th className="sticky left-0 z-10 bg-[#e5e5e5] text-left px-3 py-2.5 font-bold text-[#737373] uppercase tracking-wide border-r border-[#e5e5e5] min-w-[160px]">
                    {tipoActivo === 'Aires' ? 'N° de activo'
                      : tipoActivo === 'Computadoras' ? 'Equipo'
                      : tipoActivo === 'UPS' ? 'Nombre'
                      : 'Ubicación'}
                  </th>
                  {MESES.map(m => (
                    <th key={m} className="px-2 py-2.5 font-bold text-[#737373] uppercase tracking-wide text-center border-l border-[#e5e5e5] min-w-[44px]">{m}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filas.map((fila, i) => (
                  <tr key={fila.id} className={i % 2 === 0 ? 'bg-white' : 'bg-[#f5f5f5]/60'}>
                    <td className="sticky left-0 z-10 px-3 py-2 font-semibold text-[#0a0a0a] border-r border-[#e5e5e5] truncate max-w-[200px]"
                      style={{ background: i % 2 === 0 ? '#fff' : '#f5f5f5' }}>
                      {fila.label}
                    </td>
                    {MESES.map((_, mesIdx) => {
                      const regs = registrosDeCelda(tipoActivo, fila, mesIdx, anio, registros);
                      const marcado = regs.length > 0;
                      const incs = tipoActivo === 'UPS' ? incidenciasUpsDeCelda(fila, mesIdx, anio, incidenciasUps) : [];
                      const hayIncidencia = incs.length > 0;
                      const instalacion = tipoActivo === 'Aires' ? parseAnioServicio(fila.ac?.anio_servicio) : null;
                      const esInstalacion = instalacion && instalacion.anio === anio && instalacion.mes === mesIdx + 1;
                      const antesInstalacion = instalacion && (anio < instalacion.anio || (anio === instalacion.anio && mesIdx + 1 < instalacion.mes));
                      const titulo = esInstalacion ? 'Mes de instalación del equipo'
                        : antesInstalacion ? 'Antes de la instalación del equipo'
                        : marcado && hayIncidencia ? `${regs.length} mantenimiento(s) · ${incs.length} incidencia(s)`
                        : hayIncidencia ? `${incs.length} incidencia${incs.length !== 1 ? 's' : ''}`
                        : marcado ? `${regs.length} registro${regs.length !== 1 ? 's' : ''}` : '';
                      return (
                        <td key={mesIdx} className="p-0.5 border-l border-[#e5e5e5] text-center">
                          {esInstalacion || antesInstalacion ? (
                            <div title={titulo}
                              className={`w-full h-8 rounded-md ${esInstalacion ? 'bg-[#0a0a0a]' : 'bg-[#0a0a0a]'}`}/>
                          ) : marcado && hayIncidencia ? (
                            <div title={titulo} className="w-full h-8 rounded-md overflow-hidden flex gap-px">
                              <button type="button" onClick={() => abrirCelda(fila, mesIdx)}
                                className="flex-1 h-full bg-[#0a0a0a] hover:bg-[#0a0a0a] flex items-center justify-center transition-colors">
                                <span className="text-white text-[10px]">🔧</span>
                              </button>
                              <button type="button" onClick={() => abrirCeldaIncidencias(fila, mesIdx)}
                                className="flex-1 h-full bg-[#e7000b] hover:bg-[#e7000b] flex items-center justify-center transition-colors">
                                <span className="text-white text-[10px]">⚠️</span>
                              </button>
                            </div>
                          ) : hayIncidencia ? (
                            <button type="button" onClick={() => abrirCeldaIncidencias(fila, mesIdx)} title={titulo}
                              className="w-full h-8 rounded-md flex items-center justify-center bg-[#e7000b] hover:bg-[#e7000b] transition-colors">
                              <span className="text-white text-[11px]">⚠️</span>
                            </button>
                          ) : marcado ? (
                            <button type="button" onClick={() => abrirCelda(fila, mesIdx)} title={titulo}
                              className="w-full h-8 rounded-md flex items-center justify-center bg-[#0a0a0a] hover:bg-[#0a0a0a] transition-colors">
                              <span className="text-white text-[11px]">🔧</span>
                            </button>
                          ) : (
                            <div className="w-full h-8"/>
                          )}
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
        titulo={celda?.titulo || ''} registros={celda?.registros || []} incidencias={celda?.incidencias || []}
        onEditar={r => { setCelda(null); setSeleccion(r); setModal(true); }}
        onEliminar={eliminar} />
    </div>
  );
}
