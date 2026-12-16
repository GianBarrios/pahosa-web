'use client';
import { useEffect, useState, useCallback, useRef } from 'react';
import { supabase } from '../../../lib/supabase';

/* ─────────────────────────────────────────────
   HELPERS
───────────────────────────────────────────── */
// Fecha local (evita el desfase de zona horaria que da toISOString/UTC)
function fechaHoy() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}

const EQUIPO_LABELS = { laptop: 'Laptop', amplificador: 'Amplificador', ups: 'UPS', aire: 'Aire' };
const DANO_LABELS   = { garantia: 'Garantía', equipo_quemado: 'Equipo quemado' };

function fmtDateTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  return d.toLocaleDateString('es-CR', { day: 'numeric', month: 'short' }) +
    '  ' + d.toLocaleTimeString('es-CR', { hour: '2-digit', minute: '2-digit' });
}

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
  {
    key: 'equipo', label: 'Equipo Dañado', emoji: '🔧',
    desc: 'Laptop, amplificador, UPS, aire acondicionado',
    color: '#6D28D9', bg: '#F5F3FF', borde: '#DDD6FE',
  },
  {
    key: 'ac', label: 'Aire Acondicionado', emoji: '❄️',
    desc: 'Incidencias en equipos de A/C',
    color: '#0891B2', bg: '#ECFEFF', borde: '#A5F3FC',
  },
  {
    key: 'ups', label: 'UPS', emoji: '🔋',
    desc: 'Incidencias en sistemas de alimentación ininterrumpida',
    color: '#0F766E', bg: '#F0FDFA', borde: '#99F6E4',
  },
  {
    key: 'impresora', label: 'Impresoras', emoji: '🖨️',
    desc: 'Incidencias en impresoras y multifuncionales',
    color: '#C2410C', bg: '#FFF7ED', borde: '#FED7AA',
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
      setForm({ ...VACIO_ENERGIA, fecha: fechaHoy() });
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
    setForm({ ...VACIO_RED, fecha_inicio: fechaHoy() });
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
  const [comentarios,     setComentarios]     = useState([]);
  const [nuevoComentario, setNuevoComentario] = useState('');
  const [guardandoCom,    setGuardandoCom]    = useState(false);
  const [modoFinalizar,   setModoFinalizar]   = useState(false);
  const [formFin,         setFormFin]         = useState({ fecha_fin: '', hora_fin: '' });
  const [guardandoFin,    setGuardandoFin]    = useState(false);
  const [errorFin,        setErrorFin]        = useState('');

  const abierto = registro?.estado === 'abierto';

  async function cargarComentarios() {
    if (!registro?.id) return;
    const { data } = await supabase
      .from('comentarios_red')
      .select('*')
      .eq('incidencia_id', registro.id)
      .order('created_at', { ascending: true });
    setComentarios(data || []);
  }

  useEffect(() => {
    if (!visible || !registro) return;
    setNuevoComentario('');
    setModoFinalizar(false);
    setErrorFin('');
    setFormFin({ fecha_fin: fechaHoy(), hora_fin: '' });
    cargarComentarios();
  }, [visible, registro]);

  async function agregarComentario() {
    if (!nuevoComentario.trim()) return;
    setGuardandoCom(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const { error } = await supabase.from('comentarios_red').insert({
        incidencia_id: registro.id,
        tecnico_id:    session?.user?.id ?? null,
        comentario:    nuevoComentario.trim(),
      });
      if (error) throw error;
      setNuevoComentario('');
      cargarComentarios();
    } catch (e) { alert(e.message); }
    finally { setGuardandoCom(false); }
  }

  async function finalizar() {
    setGuardandoFin(true); setErrorFin('');
    try {
      const { error } = await supabase
        .from('incidencias_red')
        .update({ estado: 'cerrado', fecha_fin: formFin.fecha_fin || null, hora_fin: formFin.hora_fin || null })
        .eq('id', registro.id);
      if (error) throw error;
      onGuardado();
    } catch (e) { setErrorFin(e.message); }
    finally { setGuardandoFin(false); }
  }

  if (!registro) return null;

  return (
    <PanelLateral visible={visible} onClose={onClose}
      titulo={`🌐 ${abierto ? 'Caída de Red' : 'Incidencia cerrada'}`}
      subtitulo={`${abierto ? '🔴 Caso abierto' : '✅ Caso cerrado'} · ${registro.tipo === 'starlink' ? '🛰 Starlink' : '📶 Claro'}`}
      headerColor={abierto ? '#1E40AF' : '#166534'}>

      {/* Info del caso */}
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2.5">
        {registro.numero_ticket && (
          <div className="flex gap-3"><span className="text-xs font-bold text-slate-400 w-24 shrink-0">🎫 Ticket</span>
            <span className="text-sm font-semibold text-slate-700">{registro.numero_ticket}</span></div>
        )}
        <div className="flex gap-3"><span className="text-xs font-bold text-slate-400 w-24 shrink-0">📅 Inicio</span>
          <span className="text-sm font-semibold text-slate-700">{fmtFecha(registro.fecha_inicio)}</span></div>
        {registro.hora_inicio && (
          <div className="flex gap-3"><span className="text-xs font-bold text-slate-400 w-24 shrink-0">🕐 Hora inicio</span>
            <span className="text-sm font-semibold text-slate-700">{fmt12h(registro.hora_inicio)}</span></div>
        )}
      </div>

      {/* Avances */}
      <SectionDivider label="💬 Avances" />
      {comentarios.length === 0
        ? <p className="text-xs text-slate-400 italic text-center py-4 bg-slate-50 rounded-xl border border-slate-200">Sin avances registrados aún</p>
        : <div className="space-y-2">
            {comentarios.map((c, i) => (
              <div key={c.id || i} className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                <p className="text-sm text-slate-700 leading-relaxed">{c.comentario}</p>
                <p className="text-[10px] text-slate-400 mt-2 text-right">{fmtDateTime(c.created_at)}</p>
              </div>
            ))}
          </div>
      }

      {/* Agregar avance */}
      {abierto && (
        <div className="space-y-2">
          <textarea value={nuevoComentario} onChange={e => setNuevoComentario(e.target.value)}
            placeholder="Agregar avance o comentario..." rows={3}
            className={inputCls + ' resize-none'}/>
          <button onClick={agregarComentario} disabled={guardandoCom || !nuevoComentario.trim()}
            className="w-full py-2.5 rounded-xl text-sm font-bold text-white transition-colors disabled:opacity-40"
            style={{ backgroundColor: '#1E40AF' }}>
            {guardandoCom ? 'Guardando...' : '➕ Agregar avance'}
          </button>
        </div>
      )}

      {/* Cerrar caso */}
      {abierto && (
        <>
          <SectionDivider label="✅ Cerrar incidencia" />
          {!modoFinalizar
            ? <button onClick={() => setModoFinalizar(true)}
                className="w-full py-2.5 rounded-xl text-sm font-bold text-emerald-700 bg-emerald-50 border-2 border-emerald-300 hover:bg-emerald-100 transition-colors">
                ✅ Finalizar incidencia
              </button>
            : <div className="space-y-3">
                <Campo label="📅 Fecha de cierre">
                  <input type="date" value={formFin.fecha_fin} onChange={e => setFormFin(f => ({ ...f, fecha_fin: e.target.value }))} className={inputCls}/>
                </Campo>
                <Campo label="🕐 Hora de cierre">
                  <input type="time" value={formFin.hora_fin} onChange={e => setFormFin(f => ({ ...f, hora_fin: e.target.value }))} className={inputCls}/>
                </Campo>
                {errorFin && <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-xl px-3 py-2">{errorFin}</p>}
                <BtnPrimary onClick={finalizar} disabled={guardandoFin} color="#166534">
                  {guardandoFin ? 'Guardando...' : '✅ Cerrar incidencia'}
                </BtnPrimary>
              </div>
          }
        </>
      )}

      {/* Info cierre (si ya cerrado) */}
      {!abierto && (registro.fecha_fin || registro.hora_fin) && (
        <>
          <SectionDivider label="✅ Cierre de la incidencia" />
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 space-y-2">
            {registro.fecha_fin && <div className="flex gap-3"><span className="text-xs font-bold text-emerald-600 w-24 shrink-0">📅 Fecha cierre</span><span className="text-sm font-semibold text-slate-700">{fmtFecha(registro.fecha_fin)}</span></div>}
            {registro.hora_fin  && <div className="flex gap-3"><span className="text-xs font-bold text-emerald-600 w-24 shrink-0">🕐 Hora cierre</span><span className="text-sm font-semibold text-slate-700">{fmt12h(registro.hora_fin)}</span></div>}
          </div>
        </>
      )}
    </PanelLateral>
  );
}

/* ─────────────────────────────────────────────
   MODAL EQUIPO DAÑADO — NUEVO CASO
───────────────────────────────────────────── */
const VACIO_EQUIPO = { fecha: '', equipo: '', tipo_dano: '', numero_activo: '', detalle_falla: '' };

function ModalEquipo({ visible, onClose, onGuardado }) {
  const [form, setForm]       = useState(VACIO_EQUIPO);
  const [guardando, setGuard] = useState(false);
  const [error, setError]     = useState('');

  useEffect(() => {
    if (!visible) return;
    setForm({ ...VACIO_EQUIPO, fecha: fechaHoy() });
    setError('');
  }, [visible]);

  const set = campo => val => setForm(f => ({ ...f, [campo]: val }));

  async function guardar() {
    if (!form.fecha)  { setError('Selecciona la fecha.'); return; }
    if (!form.equipo) { setError('Selecciona el equipo.'); return; }
    setGuard(true); setError('');
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const { error: err } = await supabase.from('incidencias_equipos').insert({
        tecnico_id:    session?.user?.id ?? null,
        fecha:         form.fecha,
        equipo:        form.equipo,
        tipo_dano:     form.tipo_dano     || null,
        numero_activo: form.numero_activo || null,
        detalle_falla: form.detalle_falla || null,
        estado:        'abierto',
      });
      if (err) throw err;
      onGuardado();
    } catch (e) { setError(e.message); }
    finally { setGuard(false); }
  }

  const chipCls = (activo) =>
    `px-4 py-2 rounded-xl border-2 font-bold text-sm transition-all ${
      activo ? 'bg-violet-700 text-white border-violet-700'
             : 'bg-violet-50 text-violet-700 border-violet-200 hover:border-violet-400'
    }`;

  return (
    <PanelLateral visible={visible} onClose={onClose}
      titulo="🔧 Equipo Dañado" subtitulo="Abrir nuevo caso"
      headerColor="#6D28D9"
      footer={
        <div className="space-y-2">
          {error && <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-xl px-3 py-2">{error}</p>}
          <BtnPrimary onClick={guardar} disabled={guardando} color="#6D28D9">
            {guardando ? 'Guardando...' : '🔧  Abrir caso'}
          </BtnPrimary>
        </div>
      }>

      <Campo label="📅 Fecha">
        <input type="date" value={form.fecha} onChange={e => set('fecha')(e.target.value)} className={inputCls}/>
      </Campo>

      <Campo label="🖥 Equipo">
        <div className="flex flex-wrap gap-2">
          {['laptop','amplificador','ups','aire'].map(op => (
            <button key={op} onClick={() => set('equipo')(op)} className={chipCls(form.equipo === op)}>
              {EQUIPO_LABELS[op]}
            </button>
          ))}
        </div>
      </Campo>

      <Campo label="⚠️ Tipo de daño">
        <div className="flex flex-wrap gap-2">
          {['garantia','equipo_quemado'].map(op => (
            <button key={op} onClick={() => set('tipo_dano')(op)} className={chipCls(form.tipo_dano === op)}>
              {DANO_LABELS[op]}
            </button>
          ))}
        </div>
      </Campo>

      <Campo label="🏷 Número de activo">
        <input type="text" value={form.numero_activo} onChange={e => set('numero_activo')(e.target.value)}
          placeholder="Ej: ACT-0012345" className={inputCls}/>
      </Campo>

      <Campo label="📝 Detalle de la falla">
        <textarea value={form.detalle_falla} onChange={e => set('detalle_falla')(e.target.value)}
          placeholder="Describe el problema con detalle..." rows={4}
          className={inputCls + ' resize-none'}/>
      </Campo>
    </PanelLateral>
  );
}

/* ─────────────────────────────────────────────
   MODAL EQUIPO — VER / COMENTAR / CERRAR
───────────────────────────────────────────── */
function ModalVerEquipo({ visible, onClose, registro, onGuardado }) {
  const [comentarios,     setComentarios]     = useState([]);
  const [nuevoComentario, setNuevoComentario] = useState('');
  const [guardandoCom,    setGuardandoCom]    = useState(false);
  const [modoFinalizar,   setModoFinalizar]   = useState(false);
  const [formFin,         setFormFin]         = useState({ fecha_fin: '', comentario_fin: '' });
  const [guardandoFin,    setGuardandoFin]    = useState(false);
  const [errorFin,        setErrorFin]        = useState('');

  const abierto = registro?.estado === 'abierto';

  async function cargarComentarios() {
    if (!registro?.id) return;
    const { data } = await supabase
      .from('comentarios_equipo')
      .select('*')
      .eq('incidencia_id', registro.id)
      .order('created_at', { ascending: true });
    setComentarios(data || []);
  }

  useEffect(() => {
    if (!visible || !registro) return;
    setNuevoComentario('');
    setModoFinalizar(false);
    setErrorFin('');
    setFormFin({ fecha_fin: fechaHoy(), comentario_fin: '' });
    cargarComentarios();
  }, [visible, registro]);

  async function agregarComentario() {
    if (!nuevoComentario.trim()) return;
    setGuardandoCom(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const { error } = await supabase.from('comentarios_equipo').insert({
        incidencia_id: registro.id,
        tecnico_id:    session?.user?.id ?? null,
        comentario:    nuevoComentario.trim(),
      });
      if (error) throw error;
      setNuevoComentario('');
      cargarComentarios();
    } catch (e) { alert(e.message); }
    finally { setGuardandoCom(false); }
  }

  async function finalizar() {
    setGuardandoFin(true); setErrorFin('');
    try {
      const { error } = await supabase
        .from('incidencias_equipos')
        .update({ estado: 'cerrado', fecha_fin: formFin.fecha_fin || null, comentario_fin: formFin.comentario_fin || null })
        .eq('id', registro.id);
      if (error) throw error;
      onGuardado();
    } catch (e) { setErrorFin(e.message); }
    finally { setGuardandoFin(false); }
  }

  if (!registro) return null;

  return (
    <PanelLateral visible={visible} onClose={onClose}
      titulo={`🔧 ${EQUIPO_LABELS[registro.equipo] || registro.equipo}`}
      subtitulo={`${abierto ? '🔴 Caso abierto' : '✅ Caso cerrado'}${registro.tipo_dano ? `  ·  ${DANO_LABELS[registro.tipo_dano]}` : ''}`}
      headerColor={abierto ? '#6D28D9' : '#166534'}>

      {/* Info */}
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2.5">
        <div className="flex gap-3"><span className="text-xs font-bold text-slate-400 w-28 shrink-0">📅 Fecha</span><span className="text-sm font-semibold text-slate-700">{fmtFecha(registro.fecha)}</span></div>
        {registro.numero_activo && <div className="flex gap-3"><span className="text-xs font-bold text-slate-400 w-28 shrink-0">🏷 Activo</span><span className="text-sm font-semibold text-slate-700">{registro.numero_activo}</span></div>}
        {registro.detalle_falla && <div className="flex gap-3"><span className="text-xs font-bold text-slate-400 w-28 shrink-0 mt-0.5">📝 Falla</span><span className="text-sm text-slate-700">{registro.detalle_falla}</span></div>}
      </div>

      {/* Avances */}
      <SectionDivider label="💬 Avances" />
      {comentarios.length === 0
        ? <p className="text-xs text-slate-400 italic text-center py-4 bg-slate-50 rounded-xl border border-slate-200">Sin avances registrados aún</p>
        : <div className="space-y-2">
            {comentarios.map((c, i) => (
              <div key={c.id || i} className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                <p className="text-sm text-slate-700 leading-relaxed">{c.comentario}</p>
                <p className="text-[10px] text-slate-400 mt-2 text-right">{fmtDateTime(c.created_at)}</p>
              </div>
            ))}
          </div>
      }

      {/* Agregar avance */}
      {abierto && (
        <div className="space-y-2">
          <textarea value={nuevoComentario} onChange={e => setNuevoComentario(e.target.value)}
            placeholder="Agregar avance o comentario..." rows={3}
            className={inputCls + ' resize-none'}/>
          <button onClick={agregarComentario} disabled={guardandoCom || !nuevoComentario.trim()}
            className="w-full py-2.5 rounded-xl text-sm font-bold text-white transition-colors disabled:opacity-40"
            style={{ backgroundColor: '#6D28D9' }}>
            {guardandoCom ? 'Guardando...' : '➕ Agregar avance'}
          </button>
        </div>
      )}

      {/* Cerrar caso */}
      {abierto && (
        <>
          <SectionDivider label="✅ Cerrar caso" />
          {!modoFinalizar
            ? <button onClick={() => setModoFinalizar(true)}
                className="w-full py-2.5 rounded-xl text-sm font-bold text-emerald-700 bg-emerald-50 border-2 border-emerald-300 hover:bg-emerald-100 transition-colors">
                ✅ Finalizar caso
              </button>
            : <div className="space-y-3">
                <Campo label="📅 Fecha de cierre">
                  <input type="date" value={formFin.fecha_fin} onChange={e => setFormFin(f => ({ ...f, fecha_fin: e.target.value }))} className={inputCls}/>
                </Campo>
                <Campo label="💬 Comentario de cierre (opcional)">
                  <textarea value={formFin.comentario_fin} onChange={e => setFormFin(f => ({ ...f, comentario_fin: e.target.value }))}
                    placeholder="Notas sobre la resolución..." rows={3} className={inputCls + ' resize-none'}/>
                </Campo>
                {errorFin && <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-xl px-3 py-2">{errorFin}</p>}
                <BtnPrimary onClick={finalizar} disabled={guardandoFin} color="#166534">
                  {guardandoFin ? 'Guardando...' : '✅ Cerrar caso'}
                </BtnPrimary>
              </div>
          }
        </>
      )}

      {/* Info cierre (si ya cerrado) */}
      {!abierto && (registro.fecha_fin || registro.comentario_fin) && (
        <>
          <SectionDivider label="✅ Cierre del caso" />
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 space-y-2">
            {registro.fecha_fin && <div className="flex gap-3"><span className="text-xs font-bold text-emerald-600 w-28 shrink-0">📅 Fecha cierre</span><span className="text-sm font-semibold text-slate-700">{fmtFecha(registro.fecha_fin)}</span></div>}
            {registro.comentario_fin && <div className="flex gap-3"><span className="text-xs font-bold text-emerald-600 w-28 shrink-0 mt-0.5">💬 Resolución</span><span className="text-sm text-slate-700">{registro.comentario_fin}</span></div>}
          </div>
        </>
      )}
    </PanelLateral>
  );
}

/* ─────────────────────────────────────────────
   TARJETAS
───────────────────────────────────────────── */
/* Cuadro base tipo "ticket": franja de color sólida arriba con ícono+categoría
   y chip de estado, cuerpo blanco debajo. Da identidad fuerte a cada tipo de
   incidencia sin depender del estado abierto/cerrado. */
function TarjetaBase({ color, emoji, label, abierto, textoAbierto = 'ABIERTO', textoCerrado = 'CERRADO', onClick, children }) {
  return (
    <div onClick={onClick}
      className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden hover:shadow-lg hover:-translate-y-0.5 transition-all cursor-pointer">
      <div className="flex items-center justify-between gap-2 pl-3.5 pr-3 py-2.5" style={{ backgroundColor: color }}>
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-base leading-none">{emoji}</span>
          <span className="text-[11px] font-black text-white uppercase tracking-wider truncate">{label}</span>
        </div>
        {abierto !== undefined && (
          <span className={`shrink-0 inline-flex items-center gap-1.5 text-[10px] font-black rounded-full pl-1.5 pr-2.5 py-1 text-white ${
            abierto ? 'bg-red-600' : 'bg-white/15'
          }`}>
            <span className={`w-1.5 h-1.5 rounded-full ${abierto ? 'bg-white animate-pulse' : 'bg-emerald-300'}`}/>
            {abierto ? textoAbierto : textoCerrado}
          </span>
        )}
      </div>
      <div className="p-4 border-l-4 rounded-bl-2xl" style={{ borderColor: color }}>
        {children}
      </div>
    </div>
  );
}

function TarjetaEnergia({ item, onEditar }) {
  return (
    <TarjetaBase color="#92400E" emoji="⚡" label="Energía Eléctrica" onClick={() => onEditar(item)}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-black text-slate-800 truncate">{item.localidad || '—'}</p>
        <p className="text-[10px] text-slate-400 font-semibold shrink-0">{fmtFecha(item.fecha)}</p>
      </div>
      <div className="flex items-center gap-1.5 flex-wrap mt-2.5">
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
        {item.servidores_apagados && (
          <span className="text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200 rounded-full px-2 py-0.5">
            🖥 Servidores
          </span>
        )}
      </div>
    </TarjetaBase>
  );
}

function TarjetaRed({ item, onEditar }) {
  const abierto = item.estado === 'abierto';
  return (
    <TarjetaBase color="#1E40AF" emoji="🌐" label="Caída de Red" abierto={abierto}
      textoAbierto="ABIERTA" textoCerrado="CERRADA" onClick={() => onEditar(item)}>
      <p className="text-sm font-black text-slate-800 truncate">
        {item.numero_ticket ? `Ticket: ${item.numero_ticket}` : 'Sin número de ticket'}
      </p>
      <div className="flex items-center gap-2 flex-wrap text-xs text-slate-500 mt-1.5">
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
    </TarjetaBase>
  );
}

function TarjetaEquipo({ item, onEditar }) {
  const abierto = item.estado === 'abierto';
  return (
    <TarjetaBase color="#6D28D9" emoji="🔧" label="Equipo Dañado" abierto={abierto} onClick={() => onEditar(item)}>
      <p className="text-sm font-black text-slate-800 truncate">
        {EQUIPO_LABELS[item.equipo] || item.equipo || '—'}
      </p>
      <div className="flex items-center gap-2 flex-wrap text-xs text-slate-500 mt-1.5">
        {item.tipo_dano && (
          <span className="font-semibold text-violet-600">{DANO_LABELS[item.tipo_dano] || item.tipo_dano}</span>
        )}
        {item.tipo_dano && item.numero_activo && <span className="text-slate-300">·</span>}
        {item.numero_activo && <span>Activo: {item.numero_activo}</span>}
        <span className="text-slate-300">·</span>
        <span>{fmtFecha(item.fecha)}</span>
      </div>
      {item.detalle_falla && (
        <p className="text-xs text-slate-500 mt-2.5 line-clamp-2 leading-relaxed bg-slate-50 border border-slate-100 rounded-lg px-2.5 py-1.5">
          {item.detalle_falla}
        </p>
      )}
    </TarjetaBase>
  );
}

/* ─────────────────────────────────────────────
   AIRE ACONDICIONADO
───────────────────────────────────────────── */
const VACIO_AC = { fecha: '', numero_ticket: '', codigo_activo: '', ubicacion: '', area: '', capacidad: '', comentarios: '' };

function ModalAC({ visible, onClose, onGuardado }) {
  const [form,            setForm]            = useState(VACIO_AC);
  const [guardando,       setGuard]           = useState(false);
  const [equipos,         setEquipos]         = useState([]);
  const [cargandoEquipos, setCargandoEquipos] = useState(false);
  const [error,           setError]           = useState('');

  useEffect(() => {
    if (!visible) return;
    setForm({ ...VACIO_AC, fecha: fechaHoy() });
    setError('');
    setCargandoEquipos(true);
    supabase.from('inventario_ac').select('activo, ubicacion, area, capacidad')
      .order('ubicacion', { ascending: true })
      .then(({ data }) => { setEquipos(data || []); setCargandoEquipos(false); });
  }, [visible]);

  const set = campo => val => setForm(f => ({ ...f, [campo]: val }));

  const ubicaciones = [...new Set(equipos.map(e => (e.ubicacion || '').trim()).filter(Boolean))].sort();
  const equiposDeUbicacion = equipos.filter(e => (e.ubicacion || '').trim() === form.ubicacion);

  function elegirUbicacion(ubicacion) {
    setForm(f => ({ ...f, ubicacion, codigo_activo: '', area: '', capacidad: '' }));
  }

  function elegirEquipo(codigo) {
    const eq = equipos.find(e => e.activo === codigo);
    setForm(f => ({ ...f, codigo_activo: codigo, area: eq?.area || '', capacidad: eq?.capacidad || '' }));
  }

  async function guardar() {
    if (!form.fecha)              { setError('Selecciona la fecha.');              return; }
    if (!form.ubicacion)          { setError('Selecciona la ubicación.');          return; }
    if (!form.codigo_activo.trim()) { setError('Selecciona el equipo.'); return; }
    setGuard(true); setError('');
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const { error: err } = await supabase.from('incidencias_ac').insert({
        tecnico_id:    session?.user?.id ?? null,
        fecha:         form.fecha,
        numero_ticket: form.numero_ticket.trim() || null,
        codigo_activo: form.codigo_activo.trim(),
        ubicacion:     form.ubicacion  || null,
        area:          form.area       || null,
        capacidad:     form.capacidad  || null,
        comentarios:   form.comentarios.trim().toUpperCase() || null,
        estado:        'abierto',
      });
      if (err) throw err;
      onGuardado();
    } catch (e) { setError(e.message); }
    finally { setGuard(false); }
  }

  return (
    <PanelLateral visible={visible} onClose={onClose}
      titulo="❄️ Aire Acondicionado" subtitulo="Nueva incidencia"
      headerColor="#0891B2"
      footer={
        <div className="space-y-2">
          {error && <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-xl px-3 py-2">{error}</p>}
          <BtnPrimary onClick={guardar} disabled={guardando} color="#0891B2">
            {guardando ? 'Guardando...' : '❄️  Registrar incidencia'}
          </BtnPrimary>
        </div>
      }>

      <Campo label="📅 Fecha">
        <input type="date" value={form.fecha} onChange={e => set('fecha')(e.target.value)} className={inputCls}/>
      </Campo>

      <Campo label="🎫 N° de Ticket (opcional)">
        <input type="text" value={form.numero_ticket} onChange={e => set('numero_ticket')(e.target.value)}
          placeholder="Ej: TKT-001" className={inputCls}/>
      </Campo>

      <Campo label="📍 Ubicación">
        <select value={form.ubicacion} onChange={e => elegirUbicacion(e.target.value)} className={inputCls}>
          <option value="">{cargandoEquipos ? 'Cargando ubicaciones...' : 'Selecciona la ubicación'}</option>
          {ubicaciones.map(u => <option key={u} value={u}>{u}</option>)}
        </select>
      </Campo>

      <Campo label="🏷 Equipo (código de activo)">
        <select value={form.codigo_activo} onChange={e => elegirEquipo(e.target.value)} className={inputCls} disabled={!form.ubicacion}>
          <option value="">{!form.ubicacion ? 'Primero elige la ubicación' : 'Selecciona el equipo'}</option>
          {equiposDeUbicacion.map(e => (
            <option key={e.activo} value={e.activo}>{e.activo}{e.capacidad ? ` — ${e.capacidad} BTU` : ''}</option>
          ))}
        </select>
      </Campo>

      {form.codigo_activo && (form.area || form.capacidad) && (
        <div className="bg-cyan-50 border border-cyan-200 rounded-xl p-3 space-y-1.5">
          <p className="text-xs font-bold text-cyan-700 mb-2">❄️ Información del equipo</p>
          {form.area      && <div className="flex gap-2 text-sm"><span className="text-cyan-600 font-semibold w-20">📂 Área</span><span className="text-slate-700">{form.area}</span></div>}
          {form.capacidad && <div className="flex gap-2 text-sm"><span className="text-cyan-600 font-semibold w-20">🌡 Capacidad</span><span className="text-slate-700">{form.capacidad} BTU</span></div>}
        </div>
      )}

      <Campo label="💬 Comentarios">
        <textarea value={form.comentarios} onChange={e => set('comentarios')(e.target.value.toUpperCase())}
          placeholder="Describe el problema o incidencia..." rows={4}
          className={inputCls + ' resize-none'}/>
      </Campo>
    </PanelLateral>
  );
}

function ModalVerAC({ visible, onClose, registro, onGuardado }) {
  const [comentarios,     setComentarios]     = useState([]);
  const [nuevoComentario, setNuevoComentario] = useState('');
  const [guardandoCom,    setGuardandoCom]    = useState(false);
  const [modoFinalizar,   setModoFinalizar]   = useState(false);
  const [fechaFin,        setFechaFin]        = useState('');
  const [guardandoFin,    setGuardandoFin]    = useState(false);
  const [errorFin,        setErrorFin]        = useState('');

  const abierto = registro?.estado === 'abierto';

  async function cargarComentarios() {
    if (!registro?.id) return;
    const { data } = await supabase.from('comentarios_ac').select('*')
      .eq('incidencia_id', registro.id).order('created_at', { ascending: true });
    setComentarios(data || []);
  }

  useEffect(() => {
    if (!visible || !registro) return;
    setNuevoComentario(''); setModoFinalizar(false); setErrorFin('');
    setFechaFin(fechaHoy());
    cargarComentarios();
  }, [visible, registro]);

  async function agregarComentario() {
    if (!nuevoComentario.trim()) return;
    setGuardandoCom(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const { error } = await supabase.from('comentarios_ac').insert({
        incidencia_id: registro.id,
        tecnico_id:    session?.user?.id ?? null,
        comentario:    nuevoComentario.trim().toUpperCase(),
      });
      if (error) throw error;
      setNuevoComentario(''); cargarComentarios();
    } catch (e) { alert(e.message); }
    finally { setGuardandoCom(false); }
  }

  async function finalizar() {
    setGuardandoFin(true); setErrorFin('');
    try {
      const { error } = await supabase.from('incidencias_ac')
        .update({ estado: 'cerrado', fecha_fin: fechaFin || null }).eq('id', registro.id);
      if (error) throw error;
      onGuardado();
    } catch (e) { setErrorFin(e.message); }
    finally { setGuardandoFin(false); }
  }

  if (!registro) return null;

  return (
    <PanelLateral visible={visible} onClose={onClose}
      titulo={`❄️ Aire Acondicionado`}
      subtitulo={`${abierto ? '🔴 Caso abierto' : '✅ Caso cerrado'} · Activo ${registro.codigo_activo}`}
      headerColor={abierto ? '#0891B2' : '#166534'}>

      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2.5">
        {registro.numero_ticket && <div className="flex gap-3"><span className="text-xs font-bold text-slate-400 w-24 shrink-0">🎫 Ticket</span><span className="text-sm font-semibold text-slate-700">{registro.numero_ticket}</span></div>}
        <div className="flex gap-3"><span className="text-xs font-bold text-slate-400 w-24 shrink-0">🏷 Activo</span><span className="text-sm font-semibold text-slate-700">{registro.codigo_activo}</span></div>
        <div className="flex gap-3"><span className="text-xs font-bold text-slate-400 w-24 shrink-0">📅 Fecha</span><span className="text-sm font-semibold text-slate-700">{fmtFecha(registro.fecha)}</span></div>
        {registro.ubicacion && <div className="flex gap-3"><span className="text-xs font-bold text-slate-400 w-24 shrink-0">📍 Ubicación</span><span className="text-sm text-slate-700">{registro.ubicacion}</span></div>}
        {registro.area      && <div className="flex gap-3"><span className="text-xs font-bold text-slate-400 w-24 shrink-0">📂 Área</span><span className="text-sm text-slate-700">{registro.area}</span></div>}
        {registro.capacidad && <div className="flex gap-3"><span className="text-xs font-bold text-slate-400 w-24 shrink-0">🌡 Capacidad</span><span className="text-sm text-slate-700">{registro.capacidad} BTU</span></div>}
        {registro.comentarios && <div className="flex gap-3"><span className="text-xs font-bold text-slate-400 w-24 shrink-0 mt-0.5">💬 Detalle</span><span className="text-sm text-slate-700">{registro.comentarios}</span></div>}
      </div>

      <SectionDivider label="💬 Avances" />
      {comentarios.length === 0
        ? <p className="text-xs text-slate-400 italic text-center py-4 bg-slate-50 rounded-xl border border-slate-200">Sin avances registrados aún</p>
        : <div className="space-y-2">
            {comentarios.map((c, i) => (
              <div key={c.id || i} className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                <p className="text-sm text-slate-700 leading-relaxed">{c.comentario}</p>
                <p className="text-[10px] text-slate-400 mt-2 text-right">{fmtDateTime(c.created_at)}</p>
              </div>
            ))}
          </div>
      }

      {abierto && (
        <div className="space-y-2">
          <textarea value={nuevoComentario} onChange={e => setNuevoComentario(e.target.value.toUpperCase())}
            placeholder="Agregar avance o comentario..." rows={3}
            className={inputCls + ' resize-none'}/>
          <button onClick={agregarComentario} disabled={guardandoCom || !nuevoComentario.trim()}
            className="w-full py-2.5 rounded-xl text-sm font-bold text-white transition-colors disabled:opacity-40"
            style={{ backgroundColor: '#0891B2' }}>
            {guardandoCom ? 'Guardando...' : '➕ Agregar avance'}
          </button>
        </div>
      )}

      {abierto && (
        <>
          <SectionDivider label="✅ Cerrar incidencia" />
          {!modoFinalizar
            ? <button onClick={() => setModoFinalizar(true)}
                className="w-full py-2.5 rounded-xl text-sm font-bold text-emerald-700 bg-emerald-50 border-2 border-emerald-300 hover:bg-emerald-100 transition-colors">
                ✅ Finalizar incidencia
              </button>
            : <div className="space-y-3">
                <Campo label="📅 Fecha de cierre">
                  <input type="date" value={fechaFin} onChange={e => setFechaFin(e.target.value)} className={inputCls}/>
                </Campo>
                {errorFin && <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-xl px-3 py-2">{errorFin}</p>}
                <BtnPrimary onClick={finalizar} disabled={guardandoFin} color="#166534">
                  {guardandoFin ? 'Guardando...' : '✅ Cerrar incidencia'}
                </BtnPrimary>
              </div>
          }
        </>
      )}

      {!abierto && registro.fecha_fin && (
        <>
          <SectionDivider label="✅ Cierre de la incidencia" />
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4">
            <div className="flex gap-3"><span className="text-xs font-bold text-emerald-600 w-24 shrink-0">📅 Fecha cierre</span><span className="text-sm font-semibold text-slate-700">{fmtFecha(registro.fecha_fin)}</span></div>
          </div>
        </>
      )}
    </PanelLateral>
  );
}

function TarjetaAC({ item, onEditar }) {
  const abierto = item.estado === 'abierto';
  return (
    <TarjetaBase color="#0891B2" emoji="❄️" label="Aire Acondicionado" abierto={abierto} onClick={() => onEditar(item)}>
      <p className="text-sm font-black text-slate-800 truncate">
        Activo: {item.codigo_activo || '—'}
      </p>
      <div className="flex items-center gap-2 flex-wrap text-xs text-slate-500 mt-1.5">
        {item.area && <span className="font-semibold text-cyan-600">{item.area}</span>}
        {item.area && item.ubicacion && <span className="text-slate-300">·</span>}
        {item.ubicacion && <span>{item.ubicacion}</span>}
        <span className="text-slate-300">·</span>
        <span>{fmtFecha(item.fecha)}</span>
      </div>
      {item.numero_ticket && (
        <p className="text-xs text-slate-400 mt-1.5">🎫 {item.numero_ticket}</p>
      )}
      {item.comentarios && (
        <p className="text-xs text-slate-500 mt-2.5 line-clamp-2 leading-relaxed bg-slate-50 border border-slate-100 rounded-lg px-2.5 py-1.5">
          {item.comentarios}
        </p>
      )}
    </TarjetaBase>
  );
}

/* ─────────────────────────────────────────────
   MODAL UPS
───────────────────────────────────────────── */
const VACIO_UPS = {
  fecha: '', ups_id: '', ups_nombre: '', ups_serie: '', comentarios: '',
};

function ModalUPS({ visible, onClose, onGuardado }) {
  const [form,      setForm]      = useState(VACIO_UPS);
  const [listaUps,  setListaUps]  = useState([]);
  const [busqueda,  setBusqueda]  = useState('');
  const [guardando, setGuard]     = useState(false);
  const [error,     setError]     = useState('');

  useEffect(() => {
    if (!visible) return;
    setForm({ ...VACIO_UPS, fecha: fechaHoy() });
    setBusqueda('');
    setError('');
    supabase.from('ups').select('id, nombre, serie').order('nombre')
      .then(({ data }) => setListaUps(data || []));
  }, [visible]);

  const set = campo => val => setForm(f => ({ ...f, [campo]: val }));

  function seleccionar(u) {
    setForm(f => ({ ...f, ups_id: u.id, ups_nombre: u.nombre, ups_serie: u.serie || '' }));
    setBusqueda('');
  }

  const q = busqueda.trim().toLowerCase();
  const resultados = q
    ? listaUps.filter(u => [u.nombre, u.serie].some(v => (v || '').toLowerCase().includes(q)))
    : [];

  async function guardar() {
    if (!form.fecha)  { setError('Selecciona la fecha.');              return; }
    if (!form.ups_id) { setError('Selecciona un UPS del inventario.'); return; }
    setGuard(true); setError('');
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const { error: err } = await supabase.from('incidencias_ups').insert({
        tecnico_id:  session?.user?.id ?? null,
        fecha:       form.fecha,
        ups_id:      form.ups_id,
        ups_nombre:  form.ups_nombre,
        ups_serie:   form.ups_serie || null,
        comentarios: form.comentarios.trim().toUpperCase() || null,
        estado:      'abierto',
      });
      if (err) throw err;
      onGuardado();
    } catch (e) { setError(e.message); }
    finally { setGuard(false); }
  }

  return (
    <PanelLateral visible={visible} onClose={onClose}
      titulo="🔋 UPS" subtitulo="Nueva incidencia"
      headerColor="#0F766E"
      footer={
        <div className="space-y-2">
          {error && <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-xl px-3 py-2">{error}</p>}
          <BtnPrimary onClick={guardar} disabled={guardando} color="#0F766E">
            {guardando ? 'Guardando...' : '🔋  Registrar incidencia'}
          </BtnPrimary>
        </div>
      }>

      <Campo label="🔎 Buscar UPS">
        <input type="text" value={busqueda} onChange={e => setBusqueda(e.target.value)}
          placeholder="Nombre o serie del UPS..." className={inputCls}/>
      </Campo>

      {q && (
        <div className="max-h-48 overflow-y-auto space-y-1 border border-slate-200 rounded-xl p-1.5 bg-slate-50">
          {resultados.length === 0
            ? <p className="text-xs text-slate-400 italic text-center py-3">Sin resultados</p>
            : resultados.map(u => (
                <button key={u.id} onClick={() => seleccionar(u)}
                  className="w-full text-left px-3 py-2 rounded-lg bg-white border border-slate-200 hover:border-teal-300 hover:bg-teal-50 transition-colors">
                  <p className="text-sm font-semibold text-slate-700">{u.nombre}</p>
                  {u.serie && <p className="text-xs text-slate-400">Serie: {u.serie}</p>}
                </button>
              ))
          }
        </div>
      )}

      {form.ups_id && (
        <div className="bg-teal-50 border border-teal-200 rounded-xl p-3 space-y-1.5">
          <p className="text-xs font-bold text-teal-700 mb-1">🔋 UPS seleccionado</p>
          <div className="flex gap-2 text-sm"><span className="text-teal-600 font-semibold w-16">Nombre</span><span className="text-slate-700">{form.ups_nombre}</span></div>
          {form.ups_serie && <div className="flex gap-2 text-sm"><span className="text-teal-600 font-semibold w-16">Serie</span><span className="text-slate-700">{form.ups_serie}</span></div>}
        </div>
      )}

      <Campo label="📅 Fecha">
        <input type="date" value={form.fecha} onChange={e => set('fecha')(e.target.value)} className={inputCls}/>
      </Campo>

      <Campo label="💬 Observaciones">
        <textarea value={form.comentarios} onChange={e => set('comentarios')(e.target.value.toUpperCase())}
          placeholder="Describe el problema o incidencia..." rows={4}
          className={inputCls + ' resize-none'}/>
      </Campo>
    </PanelLateral>
  );
}

function ModalVerUPS({ visible, onClose, registro, onGuardado }) {
  const [comentarios,     setComentarios]     = useState([]);
  const [nuevoComentario, setNuevoComentario] = useState('');
  const [guardandoCom,    setGuardandoCom]    = useState(false);
  const [modoFinalizar,   setModoFinalizar]   = useState(false);
  const [fechaFin,        setFechaFin]        = useState('');
  const [guardandoFin,    setGuardandoFin]    = useState(false);
  const [errorFin,        setErrorFin]        = useState('');

  const abierto = registro?.estado === 'abierto';

  async function cargarComentarios() {
    if (!registro?.id) return;
    const { data } = await supabase.from('comentarios_ups').select('*')
      .eq('incidencia_id', registro.id).order('created_at', { ascending: true });
    setComentarios(data || []);
  }

  useEffect(() => {
    if (!visible || !registro) return;
    setNuevoComentario(''); setModoFinalizar(false); setErrorFin('');
    setFechaFin(fechaHoy());
    cargarComentarios();
  }, [visible, registro]);

  async function agregarComentario() {
    if (!nuevoComentario.trim()) return;
    setGuardandoCom(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const { error } = await supabase.from('comentarios_ups').insert({
        incidencia_id: registro.id,
        tecnico_id:    session?.user?.id ?? null,
        comentario:    nuevoComentario.trim().toUpperCase(),
      });
      if (error) throw error;
      setNuevoComentario(''); cargarComentarios();
    } catch (e) { alert(e.message); }
    finally { setGuardandoCom(false); }
  }

  async function finalizar() {
    setGuardandoFin(true); setErrorFin('');
    try {
      const { error } = await supabase.from('incidencias_ups')
        .update({ estado: 'cerrado', fecha_fin: fechaFin || null }).eq('id', registro.id);
      if (error) throw error;
      onGuardado();
    } catch (e) { setErrorFin(e.message); }
    finally { setGuardandoFin(false); }
  }

  if (!registro) return null;

  return (
    <PanelLateral visible={visible} onClose={onClose}
      titulo={`🔋 UPS`}
      subtitulo={`${abierto ? '🔴 Caso abierto' : '✅ Caso cerrado'} · ${registro.ups_nombre || ''}`}
      headerColor={abierto ? '#0F766E' : '#166534'}>

      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2.5">
        <div className="flex gap-3"><span className="text-xs font-bold text-slate-400 w-24 shrink-0">🔋 UPS</span><span className="text-sm font-semibold text-slate-700">{registro.ups_nombre}</span></div>
        {registro.ups_serie && <div className="flex gap-3"><span className="text-xs font-bold text-slate-400 w-24 shrink-0">🔢 Serie</span><span className="text-sm text-slate-700">{registro.ups_serie}</span></div>}
        <div className="flex gap-3"><span className="text-xs font-bold text-slate-400 w-24 shrink-0">📅 Fecha</span><span className="text-sm font-semibold text-slate-700">{fmtFecha(registro.fecha)}</span></div>
        {registro.comentarios && <div className="flex gap-3"><span className="text-xs font-bold text-slate-400 w-24 shrink-0 mt-0.5">💬 Detalle</span><span className="text-sm text-slate-700">{registro.comentarios}</span></div>}
      </div>

      <SectionDivider label="💬 Avances" />
      {comentarios.length === 0
        ? <p className="text-xs text-slate-400 italic text-center py-4 bg-slate-50 rounded-xl border border-slate-200">Sin avances registrados aún</p>
        : <div className="space-y-2">
            {comentarios.map((c, i) => (
              <div key={c.id || i} className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                <p className="text-sm text-slate-700 leading-relaxed">{c.comentario}</p>
                <p className="text-[10px] text-slate-400 mt-2 text-right">{fmtDateTime(c.created_at)}</p>
              </div>
            ))}
          </div>
      }

      {abierto && (
        <div className="space-y-2">
          <textarea value={nuevoComentario} onChange={e => setNuevoComentario(e.target.value.toUpperCase())}
            placeholder="Agregar avance o comentario..." rows={3}
            className={inputCls + ' resize-none'}/>
          <button onClick={agregarComentario} disabled={guardandoCom || !nuevoComentario.trim()}
            className="w-full py-2.5 rounded-xl text-sm font-bold text-white transition-colors disabled:opacity-40"
            style={{ backgroundColor: '#0F766E' }}>
            {guardandoCom ? 'Guardando...' : '➕ Agregar avance'}
          </button>
        </div>
      )}

      {abierto && (
        <>
          <SectionDivider label="✅ Cerrar incidencia" />
          {!modoFinalizar
            ? <button onClick={() => setModoFinalizar(true)}
                className="w-full py-2.5 rounded-xl text-sm font-bold text-emerald-700 bg-emerald-50 border-2 border-emerald-300 hover:bg-emerald-100 transition-colors">
                ✅ Finalizar incidencia
              </button>
            : <div className="space-y-3">
                <Campo label="📅 Fecha de cierre">
                  <input type="date" value={fechaFin} onChange={e => setFechaFin(e.target.value)} className={inputCls}/>
                </Campo>
                {errorFin && <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-xl px-3 py-2">{errorFin}</p>}
                <BtnPrimary onClick={finalizar} disabled={guardandoFin} color="#166534">
                  {guardandoFin ? 'Guardando...' : '✅ Cerrar incidencia'}
                </BtnPrimary>
              </div>
          }
        </>
      )}

      {!abierto && registro.fecha_fin && (
        <>
          <SectionDivider label="✅ Cierre de la incidencia" />
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4">
            <div className="flex gap-3"><span className="text-xs font-bold text-emerald-600 w-24 shrink-0">📅 Fecha cierre</span><span className="text-sm font-semibold text-slate-700">{fmtFecha(registro.fecha_fin)}</span></div>
          </div>
        </>
      )}
    </PanelLateral>
  );
}

function TarjetaUPS({ item, onEditar }) {
  const abierto = item.estado === 'abierto';
  return (
    <TarjetaBase color="#0F766E" emoji="🔋" label="UPS" abierto={abierto} onClick={() => onEditar(item)}>
      <p className="text-sm font-black text-slate-800 truncate">
        {item.ups_nombre || '—'}
      </p>
      <div className="flex items-center gap-2 flex-wrap text-xs text-slate-500 mt-1.5">
        {item.ups_serie && <span className="font-semibold text-teal-600">Serie: {item.ups_serie}</span>}
        {item.ups_serie && <span className="text-slate-300">·</span>}
        <span>{fmtFecha(item.fecha)}</span>
      </div>
      {item.comentarios && (
        <p className="text-xs text-slate-500 mt-2.5 line-clamp-2 leading-relaxed bg-slate-50 border border-slate-100 rounded-lg px-2.5 py-1.5">
          {item.comentarios}
        </p>
      )}
    </TarjetaBase>
  );
}

/* ─────────────────────────────────────────────
   MODAL IMPRESORAS
───────────────────────────────────────────── */
const VACIO_IMPRESORA = {
  fecha: '', impresora_id: '', impresora_modelo: '', impresora_activo: '', comentarios: '',
};

function ModalImpresora({ visible, onClose, onGuardado }) {
  const [form,          setForm]          = useState(VACIO_IMPRESORA);
  const [listaImpresoras, setListaImpresoras] = useState([]);
  const [busqueda,      setBusqueda]      = useState('');
  const [guardando,     setGuard]         = useState(false);
  const [error,         setError]         = useState('');

  useEffect(() => {
    if (!visible) return;
    setForm({ ...VACIO_IMPRESORA, fecha: fechaHoy() });
    setBusqueda('');
    setError('');
    supabase.from('impresoras').select('id, activo, modelo, ubicacion').order('modelo')
      .then(({ data }) => setListaImpresoras(data || []));
  }, [visible]);

  const set = campo => val => setForm(f => ({ ...f, [campo]: val }));

  function seleccionar(i) {
    setForm(f => ({ ...f, impresora_id: i.id, impresora_modelo: i.modelo, impresora_activo: i.activo || '' }));
    setBusqueda('');
  }

  const q = busqueda.trim().toLowerCase();
  const resultados = q
    ? listaImpresoras.filter(i => [i.modelo, i.activo, i.ubicacion].some(v => (v || '').toLowerCase().includes(q)))
    : [];

  async function guardar() {
    if (!form.fecha)        { setError('Selecciona la fecha.');                return; }
    if (!form.impresora_id) { setError('Selecciona una impresora del inventario.'); return; }
    setGuard(true); setError('');
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const { error: err } = await supabase.from('incidencias_impresoras').insert({
        tecnico_id:        session?.user?.id ?? null,
        fecha:             form.fecha,
        impresora_id:      form.impresora_id,
        impresora_modelo:  form.impresora_modelo,
        impresora_activo:  form.impresora_activo || null,
        comentarios:       form.comentarios.trim().toUpperCase() || null,
        estado:            'abierto',
      });
      if (err) throw err;
      onGuardado();
    } catch (e) { setError(e.message); }
    finally { setGuard(false); }
  }

  return (
    <PanelLateral visible={visible} onClose={onClose}
      titulo="🖨️ Impresoras" subtitulo="Nueva incidencia"
      headerColor="#C2410C"
      footer={
        <div className="space-y-2">
          {error && <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-xl px-3 py-2">{error}</p>}
          <BtnPrimary onClick={guardar} disabled={guardando} color="#C2410C">
            {guardando ? 'Guardando...' : '🖨️  Registrar incidencia'}
          </BtnPrimary>
        </div>
      }>

      <Campo label="🔎 Buscar impresora">
        <input type="text" value={busqueda} onChange={e => setBusqueda(e.target.value)}
          placeholder="Modelo, código de activo o ubicación..." className={inputCls}/>
      </Campo>

      {q && (
        <div className="max-h-48 overflow-y-auto space-y-1 border border-slate-200 rounded-xl p-1.5 bg-slate-50">
          {resultados.length === 0
            ? <p className="text-xs text-slate-400 italic text-center py-3">Sin resultados</p>
            : resultados.map(i => (
                <button key={i.id} onClick={() => seleccionar(i)}
                  className="w-full text-left px-3 py-2 rounded-lg bg-white border border-slate-200 hover:border-orange-300 hover:bg-orange-50 transition-colors">
                  <p className="text-sm font-semibold text-slate-700">{i.modelo}</p>
                  <p className="text-xs text-slate-400">
                    {[i.activo ? `Activo: ${i.activo}` : null, i.ubicacion].filter(Boolean).join(' · ')}
                  </p>
                </button>
              ))
          }
        </div>
      )}

      {form.impresora_id && (
        <div className="bg-orange-50 border border-orange-200 rounded-xl p-3 space-y-1.5">
          <p className="text-xs font-bold text-orange-700 mb-1">🖨️ Impresora seleccionada</p>
          <div className="flex gap-2 text-sm"><span className="text-orange-600 font-semibold w-16">Modelo</span><span className="text-slate-700">{form.impresora_modelo}</span></div>
          {form.impresora_activo && <div className="flex gap-2 text-sm"><span className="text-orange-600 font-semibold w-16">Activo</span><span className="text-slate-700">{form.impresora_activo}</span></div>}
        </div>
      )}

      <Campo label="📅 Fecha">
        <input type="date" value={form.fecha} onChange={e => set('fecha')(e.target.value)} className={inputCls}/>
      </Campo>

      <Campo label="💬 Observaciones">
        <textarea value={form.comentarios} onChange={e => set('comentarios')(e.target.value.toUpperCase())}
          placeholder="Describe el problema o incidencia..." rows={4}
          className={inputCls + ' resize-none'}/>
      </Campo>
    </PanelLateral>
  );
}

function ModalVerImpresora({ visible, onClose, registro, onGuardado }) {
  const [comentarios,     setComentarios]     = useState([]);
  const [nuevoComentario, setNuevoComentario] = useState('');
  const [guardandoCom,    setGuardandoCom]    = useState(false);
  const [modoFinalizar,   setModoFinalizar]   = useState(false);
  const [fechaFin,        setFechaFin]        = useState('');
  const [guardandoFin,    setGuardandoFin]    = useState(false);
  const [errorFin,        setErrorFin]        = useState('');

  const abierto = registro?.estado === 'abierto';

  async function cargarComentarios() {
    if (!registro?.id) return;
    const { data } = await supabase.from('comentarios_impresora').select('*')
      .eq('incidencia_id', registro.id).order('created_at', { ascending: true });
    setComentarios(data || []);
  }

  useEffect(() => {
    if (!visible || !registro) return;
    setNuevoComentario(''); setModoFinalizar(false); setErrorFin('');
    setFechaFin(fechaHoy());
    cargarComentarios();
  }, [visible, registro]);

  async function agregarComentario() {
    if (!nuevoComentario.trim()) return;
    setGuardandoCom(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const { error } = await supabase.from('comentarios_impresora').insert({
        incidencia_id: registro.id,
        tecnico_id:    session?.user?.id ?? null,
        comentario:    nuevoComentario.trim().toUpperCase(),
      });
      if (error) throw error;
      setNuevoComentario(''); cargarComentarios();
    } catch (e) { alert(e.message); }
    finally { setGuardandoCom(false); }
  }

  async function finalizar() {
    setGuardandoFin(true); setErrorFin('');
    try {
      const { error } = await supabase.from('incidencias_impresoras')
        .update({ estado: 'cerrado', fecha_fin: fechaFin || null }).eq('id', registro.id);
      if (error) throw error;
      onGuardado();
    } catch (e) { setErrorFin(e.message); }
    finally { setGuardandoFin(false); }
  }

  if (!registro) return null;

  return (
    <PanelLateral visible={visible} onClose={onClose}
      titulo={`🖨️ Impresoras`}
      subtitulo={`${abierto ? '🔴 Caso abierto' : '✅ Caso cerrado'} · ${registro.impresora_modelo || ''}`}
      headerColor={abierto ? '#C2410C' : '#166534'}>

      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2.5">
        <div className="flex gap-3"><span className="text-xs font-bold text-slate-400 w-24 shrink-0">🖨️ Modelo</span><span className="text-sm font-semibold text-slate-700">{registro.impresora_modelo}</span></div>
        {registro.impresora_activo && <div className="flex gap-3"><span className="text-xs font-bold text-slate-400 w-24 shrink-0">🏷 Activo</span><span className="text-sm text-slate-700">{registro.impresora_activo}</span></div>}
        <div className="flex gap-3"><span className="text-xs font-bold text-slate-400 w-24 shrink-0">📅 Fecha</span><span className="text-sm font-semibold text-slate-700">{fmtFecha(registro.fecha)}</span></div>
        {registro.comentarios && <div className="flex gap-3"><span className="text-xs font-bold text-slate-400 w-24 shrink-0 mt-0.5">💬 Detalle</span><span className="text-sm text-slate-700">{registro.comentarios}</span></div>}
      </div>

      <SectionDivider label="💬 Avances" />
      {comentarios.length === 0
        ? <p className="text-xs text-slate-400 italic text-center py-4 bg-slate-50 rounded-xl border border-slate-200">Sin avances registrados aún</p>
        : <div className="space-y-2">
            {comentarios.map((c, i) => (
              <div key={c.id || i} className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                <p className="text-sm text-slate-700 leading-relaxed">{c.comentario}</p>
                <p className="text-[10px] text-slate-400 mt-2 text-right">{fmtDateTime(c.created_at)}</p>
              </div>
            ))}
          </div>
      }

      {abierto && (
        <div className="space-y-2">
          <textarea value={nuevoComentario} onChange={e => setNuevoComentario(e.target.value.toUpperCase())}
            placeholder="Agregar avance o comentario..." rows={3}
            className={inputCls + ' resize-none'}/>
          <button onClick={agregarComentario} disabled={guardandoCom || !nuevoComentario.trim()}
            className="w-full py-2.5 rounded-xl text-sm font-bold text-white transition-colors disabled:opacity-40"
            style={{ backgroundColor: '#C2410C' }}>
            {guardandoCom ? 'Guardando...' : '➕ Agregar avance'}
          </button>
        </div>
      )}

      {abierto && (
        <>
          <SectionDivider label="✅ Cerrar incidencia" />
          {!modoFinalizar
            ? <button onClick={() => setModoFinalizar(true)}
                className="w-full py-2.5 rounded-xl text-sm font-bold text-emerald-700 bg-emerald-50 border-2 border-emerald-300 hover:bg-emerald-100 transition-colors">
                ✅ Finalizar incidencia
              </button>
            : <div className="space-y-3">
                <Campo label="📅 Fecha de cierre">
                  <input type="date" value={fechaFin} onChange={e => setFechaFin(e.target.value)} className={inputCls}/>
                </Campo>
                {errorFin && <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-xl px-3 py-2">{errorFin}</p>}
                <BtnPrimary onClick={finalizar} disabled={guardandoFin} color="#166534">
                  {guardandoFin ? 'Guardando...' : '✅ Cerrar incidencia'}
                </BtnPrimary>
              </div>
          }
        </>
      )}

      {!abierto && registro.fecha_fin && (
        <>
          <SectionDivider label="✅ Cierre de la incidencia" />
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4">
            <div className="flex gap-3"><span className="text-xs font-bold text-emerald-600 w-24 shrink-0">📅 Fecha cierre</span><span className="text-sm font-semibold text-slate-700">{fmtFecha(registro.fecha_fin)}</span></div>
          </div>
        </>
      )}
    </PanelLateral>
  );
}

function TarjetaImpresora({ item, onEditar }) {
  const abierto = item.estado === 'abierto';
  return (
    <TarjetaBase color="#C2410C" emoji="🖨️" label="Impresora" abierto={abierto} onClick={() => onEditar(item)}>
      <p className="text-sm font-black text-slate-800 truncate">
        {item.impresora_modelo || '—'}
      </p>
      <div className="flex items-center gap-2 flex-wrap text-xs text-slate-500 mt-1.5">
        {item.impresora_activo && <span className="font-semibold text-orange-600">Activo: {item.impresora_activo}</span>}
        {item.impresora_activo && <span className="text-slate-300">·</span>}
        <span>{fmtFecha(item.fecha)}</span>
      </div>
      {item.comentarios && (
        <p className="text-xs text-slate-500 mt-2.5 line-clamp-2 leading-relaxed bg-slate-50 border border-slate-100 rounded-lg px-2.5 py-1.5">
          {item.comentarios}
        </p>
      )}
    </TarjetaBase>
  );
}

/* ─────────────────────────────────────────────
   PÁGINA PRINCIPAL
───────────────────────────────────────────── */
export default function IncidenciasPage() {
  const [lista,           setLista]           = useState([]);
  const [cargando,        setCargando]        = useState(true);
  const [busqueda,        setBusqueda]        = useState('');
  const [tabActivo,       setTabActivo]       = useState('todas');

  const [modalTipo,       setModalTipo]       = useState(false);
  const [modalEnerg,      setModalEnerg]      = useState(false);
  const [modalRed,        setModalRed]        = useState(false);
  const [modalFinalRed,   setModalFinalRed]   = useState(false);
  const [modalEquipo,     setModalEquipo]     = useState(false);
  const [modalVerEquipo,  setModalVerEquipo]  = useState(false);
  const [modalAC,         setModalAC]         = useState(false);
  const [modalVerAC,      setModalVerAC]      = useState(false);
  const [modalUPS,        setModalUPS]        = useState(false);
  const [modalVerUPS,     setModalVerUPS]     = useState(false);
  const [modalImpresora,    setModalImpresora]    = useState(false);
  const [modalVerImpresora, setModalVerImpresora] = useState(false);
  const [seleccion,       setSeleccion]       = useState(null);
  const [seleccionRed,    setSeleccionRed]    = useState(null);
  const [seleccionEquipo, setSeleccionEquipo] = useState(null);
  const [seleccionAC,     setSeleccionAC]     = useState(null);
  const [seleccionUPS,    setSeleccionUPS]    = useState(null);
  const [seleccionImpresora, setSeleccionImpresora] = useState(null);

  const cargar = useCallback(async () => {
    setCargando(true);
    const [{ data: energData }, { data: redData }, { data: equipoData }, { data: acData }, { data: upsData }, { data: impresoraData }] = await Promise.all([
      supabase.from('incidencias_energia').select('*').order('fecha',        { ascending: false }),
      supabase.from('incidencias_red').select('*').order('fecha_inicio',     { ascending: false }),
      supabase.from('incidencias_equipos').select('*').order('fecha',        { ascending: false }),
      supabase.from('incidencias_ac').select('*').order('fecha',             { ascending: false }),
      supabase.from('incidencias_ups').select('*').order('fecha',            { ascending: false }),
      supabase.from('incidencias_impresoras').select('*').order('fecha',     { ascending: false }),
    ]);
    const energ     = (energData     || []).map(r => ({ ...r, _tipo: 'energia' }));
    const red       = (redData       || []).map(r => ({ ...r, _tipo: 'red' }));
    const equipo    = (equipoData    || []).map(r => ({ ...r, _tipo: 'equipo' }));
    const ac        = (acData        || []).map(r => ({ ...r, _tipo: 'ac' }));
    const ups       = (upsData       || []).map(r => ({ ...r, _tipo: 'ups' }));
    const impresora = (impresoraData || []).map(r => ({ ...r, _tipo: 'impresora' }));
    const todo   = [...energ, ...red, ...equipo, ...ac, ...ups, ...impresora].sort((a, b) => {
      const da = a._tipo === 'red' ? (a.fecha_inicio || '') : (a.fecha || '');
      const db = b._tipo === 'red' ? (b.fecha_inicio || '') : (b.fecha || '');
      return db.localeCompare(da);
    });
    setLista(todo);
    setCargando(false);
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  /* KPIs */
  const energiaItems    = lista.filter(r => r._tipo === 'energia');
  const redItems        = lista.filter(r => r._tipo === 'red');
  const equipoItems     = lista.filter(r => r._tipo === 'equipo');
  const acItems         = lista.filter(r => r._tipo === 'ac');
  const upsItems        = lista.filter(r => r._tipo === 'ups');
  const impresoraItems  = lista.filter(r => r._tipo === 'impresora');
  const totalMinEnergia = energiaItems.reduce((s, r) => s + (r.minutos_corte_energia || 0), 0);
  const casosAbiertos   = [...redItems, ...equipoItems, ...acItems, ...upsItems, ...impresoraItems].filter(r => r.estado === 'abierto').length;

  /* Filtros */
  const filtrados = lista.filter(r => {
    const okTab = tabActivo === 'todas'     ? true
                : tabActivo === 'energia'   ? r._tipo === 'energia'
                : tabActivo === 'red'       ? r._tipo === 'red'
                : tabActivo === 'equipo'    ? r._tipo === 'equipo'
                : tabActivo === 'ac'        ? r._tipo === 'ac'
                : tabActivo === 'ups'       ? r._tipo === 'ups'
                : r._tipo === 'impresora';
    if (!okTab) return false;
    const q = busqueda.toLowerCase();
    if (!q) return true;
    if (r._tipo === 'energia')   return [r.localidad, r.fecha].some(v => (v || '').toLowerCase().includes(q));
    if (r._tipo === 'red')       return [r.numero_ticket, r.tipo, r.fecha_inicio].some(v => (v || '').toLowerCase().includes(q));
    if (r._tipo === 'equipo')    return [r.equipo, r.numero_activo, r.detalle_falla, r.fecha].some(v => (v || '').toLowerCase().includes(q));
    if (r._tipo === 'ac')        return [r.codigo_activo, r.numero_ticket, r.ubicacion, r.area, r.comentarios, r.fecha].some(v => (v || '').toLowerCase().includes(q));
    if (r._tipo === 'ups')       return [r.ups_nombre, r.ups_serie, r.comentarios, r.fecha].some(v => (v || '').toLowerCase().includes(q));
    if (r._tipo === 'impresora') return [r.impresora_modelo, r.impresora_activo, r.comentarios, r.fecha].some(v => (v || '').toLowerCase().includes(q));
    return true;
  });

  function onSelectTipo(tipo) {
    setModalTipo(false);
    if (tipo === 'energia')        { setSeleccion(null); setModalEnerg(true); }
    else if (tipo === 'red')       { setModalRed(true); }
    else if (tipo === 'equipo')    { setModalEquipo(true); }
    else if (tipo === 'ac')        { setModalAC(true); }
    else if (tipo === 'ups')       { setModalUPS(true); }
    else if (tipo === 'impresora') { setModalImpresora(true); }
  }

  function abrirEditar(item) {
    if (item._tipo === 'red')            { setSeleccionRed(item);       setModalFinalRed(true); }
    else if (item._tipo === 'equipo')    { setSeleccionEquipo(item);    setModalVerEquipo(true); }
    else if (item._tipo === 'ac')        { setSeleccionAC(item);        setModalVerAC(true); }
    else if (item._tipo === 'ups')       { setSeleccionUPS(item);       setModalVerUPS(true); }
    else if (item._tipo === 'impresora') { setSeleccionImpresora(item); setModalVerImpresora(true); }
    else                                 { setSeleccion(item);          setModalEnerg(true); }
  }

  return (
    <div className="p-4 sm:p-6 space-y-4 bg-slate-50 min-h-full">

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-black text-slate-800">Incidencias</h1>
          <p className="text-xs text-slate-400 mt-0.5">Energía · Caídas de Red · Equipos Dañados</p>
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
        <div className="bg-violet-50 border border-violet-200 rounded-2xl p-4">
          <p className="text-2xl font-black text-violet-700">{equipoItems.length}</p>
          <p className="text-xs text-slate-500 mt-0.5">🔧 Equipos dañados</p>
        </div>
        <div className="bg-red-50 border border-red-200 rounded-2xl p-4">
          <p className="text-2xl font-black text-red-600">{casosAbiertos}</p>
          <p className="text-xs text-slate-500 mt-0.5">🔴 Casos abiertos</p>
        </div>
      </div>

      {/* Tabs + Búsqueda */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-3">
        <div className="flex gap-1 bg-slate-100 rounded-xl p-1">
          {[
            { key: 'todas',   label: '📋 Todas' },
            { key: 'energia', label: '⚡ Energía' },
            { key: 'red',     label: '🌐 Red' },
            { key: 'equipo',  label: '🔧 Equipos' },
            { key: 'ac',      label: '❄️ A/C' },
            { key: 'ups',     label: '🔋 UPS' },
            { key: 'impresora', label: '🖨️ Impresoras' },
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
          <input type="text" placeholder="Buscar por localidad, ticket, equipo, activo..."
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
            item._tipo === 'red'    ? <TarjetaRed     key={`red_${item.id}`}     item={item} onEditar={abrirEditar}/> :
            item._tipo === 'equipo' ? <TarjetaEquipo  key={`equipo_${item.id}`}  item={item} onEditar={abrirEditar}/> :
            item._tipo === 'ac'     ? <TarjetaAC      key={`ac_${item.id}`}      item={item} onEditar={abrirEditar}/> :
            item._tipo === 'ups'    ? <TarjetaUPS     key={`ups_${item.id}`}     item={item} onEditar={abrirEditar}/> :
            item._tipo === 'impresora' ? <TarjetaImpresora key={`impresora_${item.id}`} item={item} onEditar={abrirEditar}/> :
                                      <TarjetaEnergia key={`energia_${item.id}`} item={item} onEditar={abrirEditar}/>
          )}
        </div>
      )}

      {/* Modales */}
      <ModalTipoSelector visible={modalTipo}        onClose={() => setModalTipo(false)}       onSelect={onSelectTipo}/>
      <ModalEnergia      visible={modalEnerg}        onClose={() => setModalEnerg(false)}
        registro={seleccion} onGuardado={() => { setModalEnerg(false); cargar(); }}/>
      <ModalRed          visible={modalRed}          onClose={() => setModalRed(false)}
        onGuardado={() => { setModalRed(false); cargar(); }}/>
      <ModalFinalizarRed visible={modalFinalRed}     onClose={() => setModalFinalRed(false)}
        registro={seleccionRed}    onGuardado={() => { setModalFinalRed(false); cargar(); }}/>
      <ModalEquipo       visible={modalEquipo}       onClose={() => setModalEquipo(false)}
        onGuardado={() => { setModalEquipo(false); cargar(); }}/>
      <ModalVerEquipo    visible={modalVerEquipo}    onClose={() => setModalVerEquipo(false)}
        registro={seleccionEquipo} onGuardado={() => { setModalVerEquipo(false); cargar(); }}/>
      <ModalAC           visible={modalAC}           onClose={() => setModalAC(false)}
        onGuardado={() => { setModalAC(false); cargar(); }}/>
      <ModalVerAC        visible={modalVerAC}        onClose={() => setModalVerAC(false)}
        registro={seleccionAC}     onGuardado={() => { setModalVerAC(false); cargar(); }}/>
      <ModalUPS          visible={modalUPS}          onClose={() => setModalUPS(false)}
        onGuardado={() => { setModalUPS(false); cargar(); }}/>
      <ModalVerUPS       visible={modalVerUPS}       onClose={() => setModalVerUPS(false)}
        registro={seleccionUPS}    onGuardado={() => { setModalVerUPS(false); cargar(); }}/>
      <ModalImpresora    visible={modalImpresora}    onClose={() => setModalImpresora(false)}
        onGuardado={() => { setModalImpresora(false); cargar(); }}/>
      <ModalVerImpresora visible={modalVerImpresora} onClose={() => setModalVerImpresora(false)}
        registro={seleccionImpresora} onGuardado={() => { setModalVerImpresora(false); cargar(); }}/>
    </div>
  );
}
