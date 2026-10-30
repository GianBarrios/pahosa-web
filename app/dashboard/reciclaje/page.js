'use client';
import { useEffect, useState, useCallback } from 'react';
import { supabase } from '../../../lib/supabase';

const ACCENT = '#0a0a0a';
const INK    = '#fafafa';
const MAX_EQUIPOS = 15; // la plantilla solo tiene espacio para 15 filas (24-38)

const REMITENTE = {
  departamento: 'INFORMATICA',
  empresa:      'Agroservicios el Triunfo S.A',
  direccion:    'Kilometro 151.5 Carretera al Semillero, Tiquisate',
  nombre:       'Cristian Leal',
};
const AUTORIZADO_POR = 'Amner Castillo';
const PREPARADO_POR  = 'Gianfranco Barrios';

function equipoVacio() {
  return { codigoActivo: '', cantidad: '1', um: 'UN', noSerie: '', codigo: '', descripcion: '' };
}

const VACIO = {
  fecha: new Date().toISOString().slice(0, 10),
  destinatarioEmpresa: '', destinatarioDireccion: '',
  destinatarioNombre: '', recibidoPor: '',
  motivoEnvio: '', observaciones: '',
  equipos: [equipoVacio()],
};

function s(v) { return (v || '').toString().trim(); }

// ── Excel: llena template_reciclaje.xlsx (hoja FSG-03 AUTORIZACION ACTIVOS) ──
function escaparXml(str) {
  return str.toString()
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/\r\n/g, '\n').replace(/\r/g, '\n')
    .replace(/\n/g, '&#10;');
}
function extraerEstilo(attrs) {
  const m = attrs.match(/s="(\d+)"/);
  return m ? ` s="${m[1]}"` : '';
}
function setCeldaXml(xml, ref, valor) {
  if (valor === null || valor === undefined || valor.toString().trim() === '') return xml;
  const safe = escaparXml(valor.toString());
  const celdaNueva = (attrs) =>
    `<c r="${ref}"${extraerEstilo(attrs)} t="inlineStr"><is><t xml:space="preserve">${safe}</t></is></c>`;

  const reSC = new RegExp(`<c r="${ref}"([^/]*)/>`);
  if (reSC.test(xml)) return xml.replace(reSC, (_, a) => celdaNueva(a));

  const reCC = new RegExp(`<c r="${ref}"([^>]*)>[\\s\\S]*?</c>`);
  if (reCC.test(xml)) return xml.replace(reCC, (_, a) => celdaNueva(a));

  const rowNum = ref.match(/\d+$/)[0];
  const reRow = new RegExp(`(<row[^>]+r="${rowNum}"[^>]*>)([\\s\\S]*?)(</row>)`);
  if (reRow.test(xml)) {
    const nuevaCelda = `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${safe}</t></is></c>`;
    return xml.replace(reRow, (_, o, c, e) => `${o}${c}${nuevaCelda}${e}`);
  }

  const nuevaFila = `<row r="${rowNum}"><c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${safe}</t></is></c></row>`;
  return xml.replace('</sheetData>', `${nuevaFila}</sheetData>`);
}

function descargarBlob(blob, nombre) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = nombre;
  document.body.appendChild(a); a.click(); a.remove();
  URL.revokeObjectURL(url);
}

function fechaDDMMYYYY(fechaISO) {
  if (!fechaISO) return '';
  const [y, m, d] = fechaISO.split('-');
  return d && m && y ? `${d}/${m}/${y}` : fechaISO;
}

const FILAS_EQUIPO = [24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38];
const HOJA = 'FSG-03 AUTORIZACION ACTIVOS';

async function descargarExcel(r) {
  const JSZip = (await import('jszip')).default;

  const resp = await fetch('/template_reciclaje.xlsx');
  const arrayBuf = await resp.arrayBuffer();
  const zip = await JSZip.loadAsync(arrayBuf);

  const wbXml = await zip.file('xl/workbook.xml').async('string');
  const mSheet = wbXml.match(new RegExp(`<sheet[^>]+name="${HOJA}"[^>]+r:id="(rId\\d+)"`));
  const relsXml = await zip.file('xl/_rels/workbook.xml.rels').async('string');
  const mRel = relsXml.match(new RegExp(`Id="${mSheet[1]}"[^>]+Target="([^"]+)"`));
  const hojaFile = mRel[1].startsWith('worksheets/') ? `xl/${mRel[1]}` : `xl/worksheets/${mRel[1]}`;
  let xml = await zip.file(hojaFile).async('string');

  xml = setCeldaXml(xml, 'W3', r.numero);
  xml = setCeldaXml(xml, 'Y8', r.numero);
  xml = setCeldaXml(xml, 'U3', fechaDDMMYYYY(r.fecha));
  xml = setCeldaXml(xml, 'U8', fechaDDMMYYYY(r.fecha));

  xml = setCeldaXml(xml, 'F11', REMITENTE.departamento);
  xml = setCeldaXml(xml, 'F12', REMITENTE.empresa);
  xml = setCeldaXml(xml, 'E13', REMITENTE.direccion);
  xml = setCeldaXml(xml, 'F14', REMITENTE.nombre);

  xml = setCeldaXml(xml, 'R11', r.destinatario_empresa);
  xml = setCeldaXml(xml, 'R12', r.destinatario_direccion);
  xml = setCeldaXml(xml, 'R13', r.destinatario_nombre);
  xml = setCeldaXml(xml, 'R14', r.recibido_por);

  xml = setCeldaXml(xml, 'C18', r.motivo_envio);
  xml = setCeldaXml(xml, 'C21', r.observaciones);

  (r.equipos || []).slice(0, FILAS_EQUIPO.length).forEach((eq, i) => {
    const fila = FILAS_EQUIPO[i];
    xml = setCeldaXml(xml, `C${fila}`, eq.cantidad || '1');
    xml = setCeldaXml(xml, `E${fila}`, eq.um || 'UN');
    xml = setCeldaXml(xml, `F${fila}`, eq.noSerie);
    xml = setCeldaXml(xml, `J${fila}`, eq.codigo);
    xml = setCeldaXml(xml, `L${fila}`, eq.descripcion);
  });

  xml = setCeldaXml(xml, 'C40', AUTORIZADO_POR);
  xml = setCeldaXml(xml, 'K40', PREPARADO_POR);

  zip.file(hojaFile, xml);
  const outputBuf = await zip.generateAsync({ type: 'arraybuffer', compression: 'DEFLATE' });

  const san = (v) => (v || '').toString().trim().toUpperCase()
    .replace(/[^A-Z0-9]/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '');
  descargarBlob(
    new Blob([outputBuf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
    `RECICLAJE_${san(r.numero)}_${san(r.destinatario_empresa)}.xlsx`
  );
}

// ── Búsqueda de equipo por código de activo en Bajas ya registradas ─────────
async function buscarBajaPorActivo(codigoActivo) {
  const codigo = s(codigoActivo);
  if (!codigo) return null;
  const { data, error } = await supabase
    .from('registros')
    .select('diagnostico')
    .filter('diagnostico->>codigoActivo', 'eq', codigo)
    .limit(1)
    .maybeSingle();
  if (error || !data) return null;
  const d = data.diagnostico || {};
  return {
    codigo:      d.codigoActivo || codigo,
    descripcion: [d.equipo, d.marcaModelo].filter(Boolean).join(' - '),
  };
}

function Spinner() {
  return (
    <div className="flex justify-center py-20">
      <svg className="w-8 h-8 animate-spin" style={{ color: ACCENT }} viewBox="0 0 24 24" fill="none">
        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
      </svg>
    </div>
  );
}

function Campo({ label, value, onChange, placeholder = '', textarea, optional }) {
  return (
    <div>
      <label className="block text-xs font-semibold text-[#171717] mb-1">
        {label}{optional && <span className="text-[#737373] font-normal ml-1">(opcional)</span>}
      </label>
      {textarea ? (
        <textarea value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} rows={3}
          className="w-full border border-[#e5e5e5] rounded-[18px] px-3.5 py-2.5 text-sm bg-white focus:border-[#0a0a0a] focus:outline-none resize-none" />
      ) : (
        <input type="text" value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder}
          className="w-full border border-[#e5e5e5] rounded-[18px] px-3.5 py-2.5 text-sm bg-white focus:border-[#0a0a0a] focus:outline-none" />
      )}
    </div>
  );
}

/* ── Fila de equipo (con búsqueda por código de activo) ──────────────────── */
function FilaEquipo({ item, index, onChange, onEliminar, permiteEliminar }) {
  const [buscando, setBuscando] = useState(false);
  const set = (campo) => (val) => onChange(index, { ...item, [campo]: val });

  useEffect(() => {
    const codigo = s(item.codigoActivo);
    if (!codigo) return;
    const t = setTimeout(async () => {
      setBuscando(true);
      const baja = await buscarBajaPorActivo(codigo);
      setBuscando(false);
      if (baja) onChange(index, { ...item, codigo: baja.codigo, descripcion: baja.descripcion });
    }, 600);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item.codigoActivo]);

  return (
    <div className="bg-[#f5f5f5] border border-[#e5e5e5] rounded-[18px] p-3 space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-xs font-bold text-[#0a0a0a] uppercase tracking-wide">Equipo {index + 1}</p>
        {permiteEliminar && (
          <button type="button" onClick={() => onEliminar(index)}
            className="text-xs text-[#e7000b] hover:text-[#e7000b] font-semibold">Eliminar</button>
        )}
      </div>
      <Campo label="Código de activo" value={item.codigoActivo} onChange={set('codigoActivo')} optional placeholder="Ej: 12345" />
      {buscando && <p className="text-[11px] text-[#737373]">Buscando en bajas registradas...</p>}
      <div className="grid grid-cols-2 gap-3">
        <Campo label="Cantidad" value={item.cantidad} onChange={set('cantidad')} />
        <Campo label="U/M" value={item.um} onChange={set('um')} />
      </div>
      <Campo label="No. de serie" value={item.noSerie} onChange={set('noSerie')} optional />
      <Campo label="Código" value={item.codigo} onChange={set('codigo')} optional />
      <Campo label="Descripción" value={item.descripcion} onChange={set('descripcion')} optional />
    </div>
  );
}

/* ── Modal formulario ─────────────────────────────────────────────────────── */
function ModalReciclaje({ visible, onClose, registro, onGuardado }) {
  const esNuevo = !registro?.id;
  const [form, setForm] = useState({ ...VACIO });
  const [guardando, setG] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!visible) return;
    setForm(registro
      ? { ...VACIO, ...registro, equipos: registro.equipos?.length ? registro.equipos : [equipoVacio()] }
      : { ...VACIO, equipos: [equipoVacio()] });
    setError('');
  }, [visible, registro]);

  const set = campo => val => setForm(f => ({ ...f, [campo]: val }));

  function cambiarEquipo(index, nuevo) {
    setForm(f => { const equipos = [...f.equipos]; equipos[index] = nuevo; return { ...f, equipos }; });
  }
  function agregarEquipo() {
    if (form.equipos.length >= MAX_EQUIPOS) return;
    setForm(f => ({ ...f, equipos: [...f.equipos, equipoVacio()] }));
  }
  function eliminarEquipo(index) {
    setForm(f => ({ ...f, equipos: f.equipos.filter((_, i) => i !== index) }));
  }

  async function guardar(e) {
    e.preventDefault();
    if (!s(form.destinatarioEmpresa)) { setError('La empresa destinataria es obligatoria.'); return; }
    const equiposValidos = form.equipos.filter(eq => s(eq.descripcion) || s(eq.codigo) || s(eq.noSerie));
    if (equiposValidos.length === 0) { setError('Agrega al menos un equipo con código, serie o descripción.'); return; }

    setG(true); setError('');
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const fila = {
        tecnico_id:              session?.user?.id ?? null,
        fecha:                   form.fecha || new Date().toISOString().slice(0, 10),
        destinatario_empresa:    s(form.destinatarioEmpresa),
        destinatario_direccion:  s(form.destinatarioDireccion),
        destinatario_nombre:     s(form.destinatarioNombre),
        recibido_por:            s(form.recibidoPor),
        motivo_envio:            s(form.motivoEnvio),
        observaciones:           s(form.observaciones),
        equipos:                 equiposValidos,
      };
      const { error: err } = esNuevo
        ? await supabase.from('reciclaje').insert(fila)
        : await supabase.from('reciclaje').update(fila).eq('id', registro.id);
      if (err) throw err;
      onGuardado();
    } catch (err) { setError(err.message); }
    finally { setG(false); }
  }

  if (!visible) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-end bg-black/40 backdrop-blur-sm">
      <div className="w-full max-w-lg bg-white h-full overflow-y-auto shadow-2xl flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 sticky top-0 z-10" style={{ background: ACCENT }}>
          <div>
            <h2 className="text-base font-bold" style={{ color: INK }}>♻️ {esNuevo ? 'Nueva Acta de Reciclaje' : 'Editar Acta de Reciclaje'}</h2>
            <p className="text-xs mt-0.5" style={{ color: INK, opacity: 0.7 }}>Envío de desechos informáticos</p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-[18px] hover:bg-black/5" style={{ color: INK, opacity: 0.7 }}>
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12"/>
            </svg>
          </button>
        </div>

        <form onSubmit={guardar} className="flex-1 p-6 space-y-5">
          {error && <p className="text-xs text-[#e7000b] bg-[#fee2e2] border border-[#e7000b] rounded-[18px] px-3 py-2">{error}</p>}

          <Campo label="📅 Fecha del envío" value={form.fecha} onChange={set('fecha')} placeholder="AAAA-MM-DD" />

          <div className="space-y-3 border-t border-[#e5e5e5] pt-4">
            <p className="text-xs font-bold text-[#737373] uppercase tracking-wide">Destinatario</p>
            <Campo label="🏢 Empresa *" value={form.destinatarioEmpresa} onChange={set('destinatarioEmpresa')} placeholder="Ej: Recicladora Guatemala S.A." />
            <Campo label="📍 Dirección" value={form.destinatarioDireccion} onChange={set('destinatarioDireccion')} optional />
            <Campo label="👤 Destinatario (nombre)" value={form.destinatarioNombre} onChange={set('destinatarioNombre')} optional />
            <Campo label="✍️ Recibido por" value={form.recibidoPor} onChange={set('recibidoPor')} optional />
          </div>

          <Campo label="📝 Motivo del envío" value={form.motivoEnvio} onChange={set('motivoEnvio')} textarea
            placeholder="Ej: Equipos dados de baja, sin posibilidad de reparación" optional />
          <Campo label="🗒️ Observaciones" value={form.observaciones} onChange={set('observaciones')} textarea optional />

          <div className="space-y-3 border-t border-[#e5e5e5] pt-4">
            <p className="text-xs font-bold text-[#737373] uppercase tracking-wide">Equipos ({form.equipos.length}/{MAX_EQUIPOS})</p>
            {form.equipos.map((eq, i) => (
              <FilaEquipo key={i} item={eq} index={i} onChange={cambiarEquipo}
                onEliminar={eliminarEquipo} permiteEliminar={form.equipos.length > 1} />
            ))}
            <button type="button" onClick={agregarEquipo} disabled={form.equipos.length >= MAX_EQUIPOS}
              className="w-full border-2 border-dashed rounded-[18px] py-2.5 text-sm font-bold disabled:opacity-40"
              style={{ borderColor: ACCENT, color: INK }}>
              ＋ Agregar equipo
            </button>
          </div>

          <div className="sticky bottom-0 bg-white border-t border-[#e5e5e5] pt-4 pb-2 -mx-6 px-6 mt-4">
            <button type="submit" disabled={guardando}
              className="w-full font-bold rounded-[18px] py-3 text-sm transition-colors disabled:opacity-40"
              style={{ background: ACCENT, color: INK }}>
              {guardando ? 'Guardando...' : esNuevo ? '♻️ Guardar Acta' : '💾 Guardar cambios'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ── Tarjeta ───────────────────────────────────────────────────────────────── */
function TarjetaReciclaje({ r, onEditar, onEliminar, onDescargar }) {
  return (
    <div className="bg-white rounded-[24px] border border-[#e5e5e5] shadow-sm overflow-hidden hover:shadow-md transition-shadow">
      <div className="h-1.5" style={{ background: ACCENT }} />
      <div className="p-4">
        <div className="flex items-start justify-between gap-2 mb-3">
          <div className="flex-1 min-w-0">
            <p className="font-bold text-[#0a0a0a] text-sm leading-tight">♻️ {r.destinatario_empresa || '—'}</p>
            {r.destinatario_nombre && <p className="text-xs text-[#737373] mt-0.5">👤 {r.destinatario_nombre}</p>}
          </div>
          {r.numero && (
            <span className="text-[10px] font-bold border rounded-full px-2.5 py-1 shrink-0 bg-[#f5f5f5] text-[#0a0a0a] border-[#f5f5f5]">
              No. {r.numero}
            </span>
          )}
        </div>

        <div className="space-y-1 text-xs text-[#737373] mb-3">
          <p>📅 {r.fecha}</p>
          <p>📦 {r.equipos?.length || 0} equipo(s)</p>
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-[#e5e5e5] pt-2.5">
          <button onClick={() => onDescargar(r)} className="text-xs text-[#171717] hover:text-[#0a0a0a] font-semibold hover:underline">Excel</button>
          <button onClick={() => onEditar(r)} className="text-xs text-[#0a0a0a] hover:text-[#0a0a0a] font-semibold hover:underline">Editar</button>
          <button onClick={() => onEliminar(r.id)} className="text-xs text-[#e7000b] hover:text-[#e7000b] font-semibold hover:underline">Eliminar</button>
        </div>
      </div>
    </div>
  );
}

/* ── Página principal ─────────────────────────────────────────────────────── */
export default function ReciclajePage() {
  const [lista,     setLista]     = useState([]);
  const [cargando,  setCargando]  = useState(true);
  const [busqueda,  setBusqueda]  = useState('');
  const [modal,     setModal]     = useState(false);
  const [seleccion, setSeleccion] = useState(null);

  const cargar = useCallback(async () => {
    setCargando(true);
    const { data } = await supabase.from('reciclaje').select('*').order('created_at', { ascending: false });
    setLista(data || []);
    setCargando(false);
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  async function eliminar(id) {
    if (!confirm('¿Eliminar esta acta de reciclaje?')) return;
    await supabase.from('reciclaje').delete().eq('id', id);
    cargar();
  }

  const filtrados = lista.filter(r => {
    const q = busqueda.toLowerCase();
    return !q || [
      r.destinatario_empresa, r.destinatario_nombre, r.motivo_envio, String(r.numero || ''),
      ...(r.equipos || []).map(eq => eq.descripcion),
    ].some(v => (v || '').toLowerCase().includes(q));
  });

  return (
    <div className="p-4 sm:p-6 space-y-4 bg-[#f5f5f5] min-h-full">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-black text-[#0a0a0a]">♻️ Reciclaje</h1>
          <p className="text-xs text-[#737373] mt-0.5">Actas de envío de desechos informáticos</p>
        </div>
        <button onClick={() => { setSeleccion(null); setModal(true); }}
          className="flex items-center gap-2 text-sm font-bold rounded-[18px] px-4 py-2.5 shadow-sm"
          style={{ background: ACCENT, color: INK }}>
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15"/>
          </svg>
          Nueva Acta
        </button>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 bg-white border border-[#e5e5e5] rounded-[24px] p-4 shadow-sm">
        <div className="relative flex-1">
          <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#737373]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 15.803a7.5 7.5 0 0010.607 0z"/>
          </svg>
          <input type="text" placeholder="Buscar por empresa, destinatario, equipo..."
            value={busqueda} onChange={e => setBusqueda(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 border border-[#e5e5e5] rounded-[18px] text-sm bg-white focus:outline-none" />
        </div>
        {busqueda && (
          <button onClick={() => setBusqueda('')}
            className="text-xs text-[#737373] hover:text-[#0a0a0a] border border-[#e5e5e5] rounded-[18px] px-3 py-2">
            ✕ Limpiar
          </button>
        )}
      </div>

      <p className="text-xs text-[#737373] font-medium px-1">{filtrados.length} acta(s)</p>

      {cargando ? <Spinner /> : filtrados.length === 0 ? (
        <div className="bg-white rounded-[24px] border border-[#e5e5e5] shadow-sm py-20 text-center">
          <p className="text-4xl mb-3">♻️</p>
          <p className="text-[#171717] font-bold text-sm">Sin actas de reciclaje</p>
          <p className="text-[#737373] text-xs mt-1">{busqueda ? 'Prueba con otra búsqueda' : 'Registra el primer envío'}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtrados.map(r => (
            <TarjetaReciclaje key={r.id} r={r}
              onEditar={row => { setSeleccion(row); setModal(true); }}
              onEliminar={eliminar}
              onDescargar={descargarExcel} />
          ))}
        </div>
      )}

      <ModalReciclaje visible={modal} onClose={() => setModal(false)}
        registro={seleccion} onGuardado={() => { setModal(false); cargar(); }} />
    </div>
  );
}
