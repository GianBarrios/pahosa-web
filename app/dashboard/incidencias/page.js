'use client';
import { useEffect, useState, useCallback } from 'react';
import { supabase } from '../../../lib/supabase';

/* ─────────────────────────────────────────────
   HELPERS
───────────────────────────────────────────── */
function fmt12h(str) {
  if (!str) return '—';
  const [h, m] = str.split(':').map(Number);
  if (isNaN(h) || isNaN(m)) return str;
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 || 12;
  return `${String(h12).padStart(2,'0')}:${String(m).padStart(2,'0')} ${period}`;
}
function fmtFecha(str) {
  if (!str) return '—';
  const [y, mo, d] = str.split('-').map(Number);
  if (isNaN(y) || isNaN(mo) || isNaN(d)) return str;
  return new Date(y, mo - 1, d).toLocaleDateString('es-CR', {
    weekday: 'short', day: 'numeric', month: 'long', year: 'numeric',
  });
}
function calcMinutos(inicio, fin) {
  if (!inicio || !fin) return null;
  const [h1, m1] = inicio.split(':').map(Number);
  const [h2, m2] = fin.split(':').map(Number);
  const diff = (h2 * 60 + m2) - (h1 * 60 + m1);
  return diff > 0 ? diff : null;
}
function fmtMin(m) {
  if (!m) return '—';
  return m < 60 ? `${m}m` : `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}m` : ''}`;
}

/* ─────────────────────────────────────────────
   TIPOS
───────────────────────────────────────────── */
const TIPOS_INCIDENCIA = [
  {
    key: 'energia', label: 'Energía Eléctrica', emoji: '⚡',
    desc: 'Corte de luz y apagado de servidores',
    color: '#92400E', bg: '#FFFBEB', borde: '#FDE68A',
  },
  {
    key: 'red', label: 'Caída de Red', emoji: '🌐',
    desc: 'Corte de conectividad Claro o Starlink',
    color: '#1E40AF', bg: '#EFF6FF', borde: '#BFDBFE',
  },
];

/* ─────────────────────────────────────────────
   COMPONENTES COMPARTIDOS
───────────────────────────────────────────── */
function Spinner() {
  return (
    <div className="flex justify-center py-20">
      <svg className="w-8 h-8 animate-spin text-[#1e3a5f]" viewBox="0 0 24 24" fill="none">
        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
      </svg>
    </div>
  );
}

/* Panel lateral (equivalente al bottom-sheet del móvil) */
function PanelLateral({ visible, onClose, titulo, subtitulo, headerColor = '#1e3a5f', children, footer }) {
  if (!visible) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-stretch justify-end">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose}/>
      <div className="relative w-full max-w-lg bg-white h-full flex flex-col shadow-2xl">
        <div className="px-6 py-4 border-b border-white/10 shrink-0" style={{ backgroundColor: headerColor }}>
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-white">{titulo}</h2>
              <p className="text-xs mt-0.5" style={{ color: 'rgba(255,255,255,0.6)' }}>{subtitulo}</p>
            </div>
            <button onClick={onClose}
              className="text-white/60 hover:text-white p-1.5 rounded-lg hover:bg-white/10 transition-colors">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12"/>
              </svg>
            </button>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-5 space-y-4">{children}</div>
        {footer && (
          <div className="shrink-0 border-t border-slate-200 px-5 py-4 bg-white">{footer}</div>
        )}
      </div>
    </div>
  );
}

function Campo({ label, children }) {
  return (
    <div>
      <label className="block text-xs font-semibold text-slate-600 mb-1.5">{label}</label>
      {children}
    </div>
  );
}
const inputCls = "w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm text-slate-800 bg-white focus:border-blue-400 focus:outline-none placeholder-slate-400";

function SectionDivider({ label }) {
  return (
    <div className="flex items-center gap-3 my-1">
      <div className="flex-1 h-px bg-slate-200"/>
      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">{label}</span>
      <div className="flex-1 h-px bg-slate-200"/>
    </div>
  );
}

function BtnPrimary({ onClick, disabled, color = '#1e3a5f', children }) {
  return (
    <button onClick={onClick} disabled={disabled}
      className="w-full text-white font-bold rounded-xl py-3 text-sm transition-colors disabled:opacity-50"
      style={{ backgroundColor: color }}>
      {children}
    </button>
  );
}

/* ─────────────────────────────────────────────
   MODAL SELECTOR TIPO
───────────────────────────────────────────── */
function ModalTipoSelector({ visible, onClose, onSelect }) {
  if (!visible) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose}/>
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-sm mx-4 overflow-hidden">
        <div className="px-6 py-4" style={{ backgroundColor: '#1e3a5f' }}>
          <h2 className="text-base font-bold text-white">Nueva Incidencia</h2>
          <p className="text-xs text-white/60 mt-0.5">Selecciona el tipo de incidencia</p>
        </div>
        <div className="p-4 space-y-3">
          {TIPOS_INCIDENCIA.map(t => (
            <button key={t.key} onClick={() => onSelect(t.key)}
              className="w-full flex items-center gap-4 p-4 rounded-xl border-2 text-left transition-all hover:shadow-md active:scale-[0.99]"
              style={{ backgroundColor: t.bg, borderColor: t.borde }}>
              <div className="w-12 h-12 rounded-xl flex items-center justify-center text-2xl shrink-0"
                style={{ backgroundColor: t.borde }}>{t.emoji}</div>
              <div className="flex-1 min-w-0">
                <p className="font-bold text-sm" style={{ color: t.color }}>{t.label}</p>
                <p className="text-xs text-slate-500 mt-0.5">{t.desc}</p>
              </div>
              <span className="text-slate-300 text-2xl font-light">›</span>
            </button>
          ))}
        </div>
        <div className="px-4 pb-4">
          <button onClick={onClose} className="w-full text-xs text-slate-400 hover:text-slate-600 py-2 transition-colors">
            Cancelar
          </button>
        </div>
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────
   MODAL ENERGÍA ELÉCTRICA
───────────────────────────────────────────── */
const VACIO_ENERGIA = {
  fecha: '', localidad: '',
  inicio_corte: '', fin_corte: '',
  servidores_apagados: false,
  inicio_apagado: '', fin_apagado: '',
};

function ModalEnergia({ visible, onClose, registro, onGuardado }) {
  const esNuevo = !registro?.id;
  const [form, setForm]       = useState(VACIO_ENERGIA);
  const [guardando, setGuard] = useState(false);
  const [error, setError]     = useState('');

  useEffect(() => {
    if (!visible) return;
    if (registro) {
      setForm({ ...VACIO_ENERGIA, ...registro, servidores_apagados: !!registro.servidores_apagados });
    } else {
      setForm({ ...VACIO_ENERGIA, fecha: new Date().toISOString().split('T')[0] });
    }
    setError('');
  }, [visible, registro]);

  const set = campo => val => setForm(f => ({ ...f, [campo]: val }));
  const minEnergia = calcMinutos(form.inicio_corte, form.fin_corte);
  const minRed     = form.servidores_apagados ? calcMinutos(form.inicio_apagado, form.fin_apagado) : null;

  async function guardar() {
    if (!form.localidad.trim()) { setError('Ingresa la localidad.'); return; }
    if (!form.fecha)             { setError('Ingresa la fecha.');    return; }
    setGuard(true); setError('');
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const fila = {
        tecnico_id:            session?.user?.id ?? null,
        fecha:                 form.fecha,
        localidad:             form.localidad.toUpperCase(),
        inicio_corte:          form.inicio_corte  || null,
        fin_corte:             form.fin_corte     || null,
        servidores_apagados:   form.servidores_apagados,
        inicio_apagado:        form.servidores_apagados ? (form.inicio_apagado || null) : null,
        fin_apagado:           form.servidores_apagados ? (form.fin_apagado    || null) : null,
        minutos_corte_energia: minEnergia,
        minutos_corte_red:     form.servidores_apagados ? minRed : null,
      };
      const { error: err } = esNuevo
        ? await supabase.from('incidencias_energia').insert(fila)
        : await supabase.from('incidencias_energia').update(fila).eq('id', registro.id);
      if (err) throw err;
      onGuardado();
    } catch (e) { setError(e.message); }
    finally { setGuard(false); }
  }

  return (
    <PanelLateral visible={visible} onClose={onClose}
      titulo={`⚡ ${esNuevo ? 'Nueva incidencia' : 'Editar incidencia'}`}
      subtitulo="Energía Eléctrica" headerColor="#1e3a5f"
      footer={
        <div className="space-y-2">
          {error && <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-xl px-3 py-2">{error}</p>}
          <BtnPrimary onClick={guardar} disabled={guardando} color="#1e3a5f">
            {guardando ? 'Guardando...' : esNuevo ? '➕  Registrar incidencia' : '💾  Guardar cambios'}
          </BtnPrimary>
        </div>
      }>

      <div className="grid grid-cols-2 gap-3">
        <Campo label="📅 Fecha">
          <input type="date" value={form.fecha} onChange={e => set('fecha')(e.target.value)} className={inputCls}/>
        </Campo>
        <Campo label="📍 Localidad / Finca">
          <input type="text" value={form.localidad} onChange={e => set('localidad')(e.target.value)}
            placeholder="Ej: Finca Central" className={inputCls}/>
        </Campo>
      </div>

      <SectionDivider label="⚡ Corte de energía" />
      <div className="grid grid-cols-2 gap-3">
        <Campo label="Hora inicio corte">
          <input type="time" value={form.inicio_corte} onChange={e => set('inicio_corte')(e.target.value)} className={inputCls}/>
        </Campo>
        <Campo label="Hora fin corte">
          <input type="time" value={form.fin_corte} onChange={e => set('fin_corte')(e.target.value)} className={inputCls}/>
        </Campo>
      </div>
      {minEnergia !== null && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-2.5 flex items-center gap-2">
          <span>⚡</span>
          <span className="text-sm text-amber-800">Duración corte energía: <strong>{fmtMin(minEnergia)}</strong></span>
        </div>
      )}

      {/* Toggle servidores */}
      <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 flex items-center justify-between">
        <span className="text-sm font-semibold text-slate-700">🖥 ¿Se apagaron los servidores?</span>
        <div className="flex gap-2">
          <button onClick={() => set('servidores_apagados')(true)}
            className={`px-4 py-1.5 rounded-lg text-sm font-bold border-2 transition-all ${form.servidores_apagados ? 'bg-green-700 text-white border-green-700' : 'bg-white text-slate-500 border-slate-300'}`}>
            Sí
          </button>
          <button onClick={() => set('servidores_apagados')(false)}
            className={`px-4 py-1.5 rounded-lg text-sm font-bold border-2 transition-all ${!form.servidores_apagados ? 'bg-slate-600 text-white border-slate-600' : 'bg-white text-slate-500 border-slate-300'}`}>
            No
          </button>
        </div>
      </div>

      {form.servidores_apagados && (
        <>
          <SectionDivider label="🖥 Apagado de servidores" />
          <div className="grid grid-cols-2 gap-3">
            <Campo label="Inicio apagado">
              <input type="time" value={form.inicio_apagado} onChange={e => set('inicio_apagado')(e.target.value)} className={inputCls}/>
            </Campo>
            <Campo label="Fin apagado">
              <input type="time" value={form.fin_apagado} onChange={e => set('fin_apagado')(e.target.value)} className={inputCls}/>
            </Campo>
          </div>
          {(minEnergia !== null || minRed !== null) && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 space-y-1.5">
              {minEnergia !== null && (
                <div className="flex items-center gap-2 text-sm">
                  <span>⚡</span><span className="flex-1 text-amber-800">Corte energía:</span>
                  <strong className="text-amber-900">{fmtMin(minEnergia)}</strong>
                </div>
              )}
              {minRed !== null && (
                <div className="flex items-center gap-2 text-sm">
                  <span>🌐</span><span className="flex-1 text-blue-800">Corte red (servidores):</span>
                  <strong className="text-blue-900">{fmtMin(minRed)}</strong>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </PanelLateral>
  );
}

/* ─────────────────────────────────────────────
   MODAL CAÍDA DE RED — NUEVA
───────────────────────────────────────────── */
const VACIO_RED = { fecha_inicio: '', numero_ticket: '', tipo: 'claro', hora_inicio: '' };

function ModalRed({ visible, onClose, onGuardado }) {
  const [form, setForm]       = useState(VACIO_RED);
  const [guardando, setGuard] = useState(false);
  const [error, setError]     = useState('');

  useEffect(() => {
    if (!visible) return;
    setForm({ ...VACIO_RED, fecha_inicio: new Date().toISOString().split('T')[0] });
    setError('');
  }, [visible]);

  const set = campo => val => setForm(f => ({ ...f, [campo]: val }));

  async function guardar() {
    if (!form.fecha_inicio) { setError('Selecciona la fecha de inicio.'); return; }
    setGuard(true); setError('');
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const fila = {
        tecnico_id:    session?.user?.id ?? null,
        fecha_inicio:  form.fecha_inicio,
        hora_inicio:   form.hora_inicio    || null,
        numero_ticket: form.numero_ticket  || null,
        tipo:          form.tipo,
        estado:        'abierto',
      };
      const { error: err } = await supabase.from('incidencias_red').insert(fila);
      if (err) throw err;
      onGuardado();
    } catch (e) { setError(e.message); }
    finally { setGuard(false); }
  }

  return (
    <PanelLateral visible={visible} onClose={onClose}
      titulo="🌐 Caída de Red" subtitulo="Nueva incidencia de conectividad"
      headerColor="#1E40AF"
      footer={
        <div className="space-y-2">
          {error && <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-xl px-3 py-2">{error}</p>}
          <BtnPrimary onClick={guardar} disabled={guardando} color="#1E40AF">
            {guardando ? 'Guardando...' : '📋  Registrar incidencia'}
          </BtnPrimary>
        </div>
      }>

      <Campo label="📅 Fecha de inicio">
        <input type="date" value={form.fecha_inicio} onChange={e => set('fecha_inicio')(e.target.value)} className={inputCls}/>
      </Campo>

      <Campo label="🎫 Número de ticket">
        <input type="text" value={form.numero_ticket} onChange={e => set('numero_ticket')(e.target.value)}
          placeholder="Ej: TKT-12345" className={inputCls}/>
      </Campo>

      <Campo label="📡 Tipo de caída">
        <div className="grid grid-cols-2 gap-3">
          {[['claro','📶 Claro'],['starlink','🛰 Starlink']].map(([k,l]) => (
            <button key={k} onClick={() => set('tipo')(k)}
              className={`py-3 rounded-xl border-2 font-bold text-sm transition-all ${
                form.tipo === k
                  ? 'bg-blue-700 text-white border-blue-700'
                  : 'bg-blue-50 text-blue-700 border-blue-200 hover:border-blue-400'
              }`}>
              {l}
            </button>
          ))}
        </div>
      </Campo>

      <Campo label="🕐 Hora de inicio">
        <input type="time" value={form.hora_inicio} onChange={e => set('hora_inicio')(e.target.value)} className={inputCls}/>
      </Campo>
    </PanelLateral>
  );
}

/* ─────────────────────────────────────────────
   MODAL FINALIZAR / VER CAÍDA DE RED
───────────────────────────────────────────── */
function ModalFinalizarRed({ visible, onClose, registro, onGuardado }) {
  const [form, setForm]       = useState({ fecha_fin: '', hora_fin: '' });
  const [guardando, setGuard] = useState(false);
  const [error, setError]     = useState('');

  useEffect(() => {
    if (!visible || !registro) return;
    setForm({ fecha_fin: registro.fecha_fin || new Date().toISOString().split('T')[0], hora_fin: registro.hora_fin || '' });
    setError('');
  }, [visible, registro]);

  const set = campo => val => setForm(f => ({ ...f, [campo]: val }));
  const yaCerrado = registro?.estado === 'cerrado';

  async function finalizar() {
    setGuard(true); setError('');
    try {
      const { error: err } = await supabase
        .from('incidencias_red')
        .update({ estado: 'cerrado', fecha_fin: form.fecha_fin || null, hora_fin: form.hora_fin || null })
        .eq('id', registro.id);
      if (err) throw err;
      onGuardado();
    } catch (e) { setError(e.message); }
    finally { setGuard(false); }
  }

  if (!registro) return null;

  return (
    <PanelLateral visible={visible} onClose={onClose}
      titulo={`🌐 ${yaCerrado ? 'Incidencia cerrada' : 'Finalizar incidencia'}`}
      subtitulo={`Caída de Red · ${registro.tipo === 'starlink' ? '🛰 Starlink' : '📶 Claro'}`}
      headerColor={yaCerrado ? '#166534' : '#1E40AF'}
      footer={
        <div className="space-y-2">
          {error && <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-xl px-3 py-2">{error}</p>}
          <BtnPrimary onClick={finalizar} disabled={guardando} color={yaCerrado ? '#166534' : '#1E40AF'}>
            {guardando ? 'Guardando...' : yaCerrado ? '✏️  Actualizar cierre' : '✅  Cerrar incidencia'}
          </BtnPrimary>
        </div>
      }>

      {/* Resumen de apertura */}
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2.5">
        {registro.numero_ticket && (
          <div className="flex items-center gap-3">
            <span className="text-xs font-bold text-slate-400 w-24 shrink-0">🎫 Ticket</span>
            <span className="text-sm font-semibold text-slate-700">{registro.numero_ticket}</span>
          </div>
        )}
        <div className="flex items-center gap-3">
          <span className="text-xs font-bold text-slate-400 w-24 shrink-0">📅 Inicio</span>
          <span className="text-sm font-semibold text-slate-700">{fmtFecha(registro.fecha_inicio)}</span>
        </div>
        {registro.hora_inicio && (
          <div className="flex items-center gap-3">
            <span className="text-xs font-bold text-slate-400 w-24 shrink-0">🕐 Hora inicio</span>
            <span className="text-sm font-semibold text-slate-700">{fmt12h(registro.hora_inicio)}</span>
          </div>
        )}
      </div>

      <SectionDivider label="Finalización del caso" />

      <Campo label="📅 Fecha de cierre">
        <input type="date" value={form.fecha_fin} onChange={e => set('fecha_fin')(e.target.value)} className={inputCls}/>
      </Campo>
      <Campo label="🕐 Hora de cierre">
        <input type="time" value={form.hora_fin} onChange={e => set('hora_fin')(e.target.value)} className={inputCls}/>
      </Campo>
    </PanelLateral>
  );
}

/* ─────────────────────────────────────────────
   TARJETAS
───────────────────────────────────────────── */
function TarjetaEnergia({ item, onEditar }) {
  return (
    <div onClick={() => onEditar(item)}
      className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden hover:shadow-md hover:border-amber-300 transition-all cursor-pointer">
      <div className="h-1 bg-amber-400"/>
      <div className="p-4">
        <div className="flex items-start justify-between gap-2 mb-1.5">
          <div className="min-w-0">
            <p className="text-[11px] font-bold text-amber-700">⚡ Energía Eléctrica</p>
            <p className="text-sm font-black text-slate-800 mt-0.5 truncate">{item.localidad || '—'}</p>
          </div>
          <div className="text-right shrink-0">
            <p className="text-[10px] text-slate-400">{fmtFecha(item.fecha)}</p>
            {item.servidores_apagados && (
              <span className="inline-block mt-1 text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200 rounded-full px-2 py-0.5">
                🖥 Servidores
              </span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap mt-2">
          {item.inicio_corte && item.fin_corte && (
            <span className="text-xs text-slate-500">{fmt12h(item.inicio_corte)} → {fmt12h(item.fin_corte)}</span>
          )}
          {item.minutos_corte_energia != null && (
            <span className="text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200 rounded-lg px-2 py-0.5">
              ⚡ {fmtMin(item.minutos_corte_energia)}
            </span>
          )}
          {item.minutos_corte_red != null && (
            <span className="text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200 rounded-lg px-2 py-0.5">
              🌐 {fmtMin(item.minutos_corte_red)}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

function TarjetaRed({ item, onEditar }) {
  const abierto = item.estado === 'abierto';
  return (
    <div onClick={() => onEditar(item)}
      className={`bg-white rounded-2xl border shadow-sm overflow-hidden hover:shadow-md transition-all cursor-pointer ${
        abierto ? 'border-red-200 hover:border-red-300' : 'border-emerald-200 hover:border-emerald-300'
      }`}>
      <div className={`h-1 ${abierto ? 'bg-red-400' : 'bg-emerald-400'}`}/>
      <div className="p-4">
        <div className="flex items-start justify-between gap-2 mb-1.5">
          <div className="min-w-0">
            <p className="text-[11px] font-bold text-blue-700">🌐 Caída de Red</p>
            <p className="text-sm font-black text-slate-800 mt-0.5 truncate">
              {item.numero_ticket ? `Ticket: ${item.numero_ticket}` : 'Sin número de ticket'}
            </p>
          </div>
          <span className={`text-[10px] font-bold rounded-full px-2.5 py-1 shrink-0 border ${
            abierto ? 'bg-red-50 text-red-700 border-red-200' : 'bg-emerald-50 text-emerald-700 border-emerald-200'
          }`}>
            {abierto ? '🔴 Abierta' : '✅ Cerrada'}
          </span>
        </div>
        <div className="flex items-center gap-2 flex-wrap text-xs text-slate-500 mt-1">
          <span className={`font-semibold ${item.tipo === 'starlink' ? 'text-indigo-600' : 'text-sky-600'}`}>
            {item.tipo === 'starlink' ? '🛰 Starlink' : '📶 Claro'}
          </span>
          <span className="text-slate-300">·</span>
          <span>{fmtFecha(item.fecha_inicio)}</span>
          {item.hora_inicio && <><span className="text-slate-300">·</span><span>Inicio: {fmt12h(item.hora_inicio)}</span></>}
          {!abierto && item.hora_fin && (
            <><span className="text-slate-300">·</span>
            <span className="text-emerald-600 font-semibold">Cierre: {fmt12h(item.hora_fin)}</span></>
          )}
        </div>
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────
   PÁGINA PRINCIPAL
───────────────────────────────────────────── */
export default function IncidenciasPage() {
  const [lista,         setLista]         = useState([]);
  const [cargando,      setCargando]      = useState(true);
  const [busqueda,      setBusqueda]      = useState('');
  const [tabActivo,     setTabActivo]     = useState('todas');

  const [modalTipo,     setModalTipo]     = useState(false);
  const [modalEnerg,    setModalEnerg]    = useState(false);
  const [modalRed,      setModalRed]      = useState(false);
  const [modalFinalRed, setModalFinalRed] = useState(false);
  const [seleccion,     setSeleccion]     = useState(null);
  const [seleccionRed,  setSeleccionRed]  = useState(null);

  const cargar = useCallback(async () => {
    setCargando(true);
    const [{ data: energData }, { data: redData }] = await Promise.all([
      supabase.from('incidencias_energia').select('*').order('fecha',        { ascending: false }),
      supabase.from('incidencias_red').select('*').order('fecha_inicio', { ascending: false }),
    ]);
    const energ = (energData || []).map(r => ({ ...r, _tipo: 'energia' }));
    const red   = (redData   || []).map(r => ({ ...r, _tipo: 'red' }));
    const todo  = [...energ, ...red].sort((a, b) => {
      const da = a._tipo === 'energia' ? (a.fecha || '') : (a.fecha_inicio || '');
      const db = b._tipo === 'energia' ? (b.fecha || '') : (b.fecha_inicio || '');
      return db.localeCompare(da);
    });
    setLista(todo);
    setCargando(false);
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  /* KPIs */
  const energiaItems    = lista.filter(r => r._tipo === 'energia');
  const redItems        = lista.filter(r => r._tipo === 'red');
  const totalMinEnergia = energiaItems.reduce((s, r) => s + (r.minutos_corte_energia || 0), 0);
  const redesAbiertas   = redItems.filter(r => r.estado === 'abierto').length;

  /* Filtros */
  const filtrados = lista.filter(r => {
    const okTab = tabActivo === 'todas' ? true : tabActivo === 'energia' ? r._tipo === 'energia' : r._tipo === 'red';
    if (!okTab) return false;
    const q = busqueda.toLowerCase();
    if (!q) return true;
    if (r._tipo === 'energia') return [r.localidad, r.fecha].some(v => (v || '').toLowerCase().includes(q));
    if (r._tipo === 'red')     return [r.numero_ticket, r.tipo, r.fecha_inicio].some(v => (v || '').toLowerCase().includes(q));
    return true;
  });

  function onSelectTipo(tipo) {
    setModalTipo(false);
    if (tipo === 'energia') { setSeleccion(null); setModalEnerg(true); }
    else if (tipo === 'red') { setModalRed(true); }
  }

  function abrirEditar(item) {
    if (item._tipo === 'red') { setSeleccionRed(item); setModalFinalRed(true); }
    else { setSeleccion(item); setModalEnerg(true); }
  }

  return (
    <div className="p-4 sm:p-6 space-y-4 bg-slate-50 min-h-full">

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-black text-slate-800">Incidencias</h1>
          <p className="text-xs text-slate-400 mt-0.5">Energía Eléctrica · Caídas de Red</p>
        </div>
        <button onClick={() => setModalTipo(true)}
          className="flex items-center gap-2 bg-[#1e3a5f] hover:bg-[#162d4a] text-white text-sm font-bold rounded-xl px-4 py-2.5 shadow-sm transition-colors">
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15"/>
          </svg>
          Nueva incidencia
        </button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4">
          <p className="text-2xl font-black text-amber-700">{energiaItems.length}</p>
          <p className="text-xs text-slate-500 mt-0.5">⚡ Cortes energía</p>
        </div>
        <div className="bg-yellow-50 border border-yellow-200 rounded-2xl p-4">
          <p className="text-xl font-black text-yellow-700">{fmtMin(totalMinEnergia)}</p>
          <p className="text-xs text-slate-500 mt-0.5">⏱ Sin energía</p>
        </div>
        <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4">
          <p className="text-2xl font-black text-blue-700">{redItems.length}</p>
          <p className="text-xs text-slate-500 mt-0.5">🌐 Caídas de red</p>
        </div>
        <div className="bg-red-50 border border-red-200 rounded-2xl p-4">
          <p className="text-2xl font-black text-red-600">{redesAbiertas}</p>
          <p className="text-xs text-slate-500 mt-0.5">🔴 Abiertas</p>
        </div>
      </div>

      {/* Tabs + Búsqueda */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-3">
        <div className="flex gap-1 bg-slate-100 rounded-xl p-1">
          {[
            { key: 'todas',   label: '📋 Todas' },
            { key: 'energia', label: '⚡ Energía' },
            { key: 'red',     label: '🌐 Red' },
          ].map(t => (
            <button key={t.key} onClick={() => setTabActivo(t.key)}
              className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-all ${
                tabActivo === t.key ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'
              }`}>
              {t.label}
            </button>
          ))}
        </div>
        <div className="relative">
          <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 15.803a7.5 7.5 0 0010.607 0z"/>
          </svg>
          <input type="text" placeholder="Buscar por localidad, ticket, fecha..."
            value={busqueda} onChange={e => setBusqueda(e.target.value)}
            className="w-full pl-10 pr-9 py-2.5 border border-slate-300 rounded-xl text-sm bg-white focus:border-blue-400 focus:outline-none"/>
          {busqueda && (
            <button onClick={() => setBusqueda('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">✕</button>
          )}
        </div>
      </div>

      <p className="text-xs text-slate-500 font-medium px-1">
        {filtrados.length} incidencia{filtrados.length !== 1 ? 's' : ''}
      </p>

      {/* Lista */}
      {cargando ? <Spinner /> : filtrados.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm py-20 text-center">
          <p className="text-4xl mb-3">⚡</p>
          <p className="text-slate-600 font-bold text-sm">Sin incidencias</p>
          <p className="text-slate-400 text-xs mt-1">
            {busqueda ? 'Prueba con otros términos' : 'Haz clic en "Nueva incidencia" para registrar'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtrados.map(item =>
            item._tipo === 'red'
              ? <TarjetaRed     key={`red_${item.id}`}     item={item} onEditar={abrirEditar}/>
              : <TarjetaEnergia key={`energia_${item.id}`} item={item} onEditar={abrirEditar}/>
          )}
        </div>
      )}

      {/* Modales */}
      <ModalTipoSelector visible={modalTipo}     onClose={() => setModalTipo(false)} onSelect={onSelectTipo}/>
      <ModalEnergia      visible={modalEnerg}    onClose={() => setModalEnerg(false)}
        registro={seleccion} onGuardado={() => { setModalEnerg(false); cargar(); }}/>
      <ModalRed          visible={modalRed}      onClose={() => setModalRed(false)}
        onGuardado={() => { setModalRed(false); cargar(); }}/>
      <ModalFinalizarRed visible={modalFinalRed} onClose={() => setModalFinalRed(false)}
        registro={seleccionRed} onGuardado={() => { setModalFinalRed(false); cargar(); }}/>
    </div>
  );
}
