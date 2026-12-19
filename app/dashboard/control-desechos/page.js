'use client';
import { useEffect, useState, useCallback } from 'react';
import { supabase } from '../../../lib/supabase';
import Ico from '../../components/Ico';

const ACCENT = '#4F46E5';
const MAX_REGISTROS = 20; // la plantilla solo tiene espacio para 20 filas (13-32)

function registroVacio() {
  return {
    fecha: new Date().toISOString().slice(0, 10),
    descripcion: '',
    organico: '', papelCarton: '', plastico: '', metal: '', vidrio: '', inorganico: '',
    tipoManejo: '', disposicionFinal: '',
  };
}

const VACIO = {
  empresa: '', area: '', observaciones: '', responsable: '', reviso: '',
  registros: [registroVacio()],
};

function s(v) { return (v || '').toString().trim(); }

// ── Excel: llena template_control_desechos.xlsx (hoja GAMS-F-213) ───────────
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

const FILAS_REGISTRO = Array.from({ length: 20 }, (_, i) => 13 + i);
const HOJA = 'GAMS-F-213';

async function descargarExcel(f) {
  const JSZip = (await import('jszip')).default;

  const resp = await fetch('/template_control_desechos.xlsx');
  const arrayBuf = await resp.arrayBuffer();
  const zip = await JSZip.loadAsync(arrayBuf);

  const wbXml = await zip.file('xl/workbook.xml').async('string');
  const mSheet = wbXml.match(new RegExp(`<sheet[^>]+name="${HOJA}"[^>]+r:id="(rId\\d+)"`));
  const relsXml = await zip.file('xl/_rels/workbook.xml.rels').async('string');
  const mRel = relsXml.match(new RegExp(`Id="${mSheet[1]}"[^>]+Target="([^"]+)"`));
  const hojaFile = mRel[1].startsWith('worksheets/') ? `xl/${mRel[1]}` : `xl/worksheets/${mRel[1]}`;
  let xml = await zip.file(hojaFile).async('string');

  xml = setCeldaXml(xml, 'C7', f.empresa);
  xml = setCeldaXml(xml, 'J7', f.area);

  (f.registros || []).slice(0, FILAS_REGISTRO.length).forEach((r, i) => {
    const fila = FILAS_REGISTRO[i];
    xml = setCeldaXml(xml, `B${fila}`, fechaDDMMYYYY(r.fecha));
    xml = setCeldaXml(xml, `C${fila}`, r.descripcion);
    xml = setCeldaXml(xml, `E${fila}`, r.organico);
    xml = setCeldaXml(xml, `F${fila}`, r.papelCarton);
    xml = setCeldaXml(xml, `G${fila}`, r.plastico);
    xml = setCeldaXml(xml, `H${fila}`, r.metal);
    xml = setCeldaXml(xml, `I${fila}`, r.vidrio);
    xml = setCeldaXml(xml, `J${fila}`, r.inorganico);
    xml = setCeldaXml(xml, `K${fila}`, r.tipoManejo);
    xml = setCeldaXml(xml, `L${fila}`, r.disposicionFinal);
  });

  xml = setCeldaXml(xml, 'B36', f.observaciones);
  xml = setCeldaXml(xml, 'D38', f.responsable);
  xml = setCeldaXml(xml, 'J38', f.reviso);

  zip.file(hojaFile, xml);
  const outputBuf = await zip.generateAsync({ type: 'arraybuffer', compression: 'DEFLATE' });

  const san = (v) => (v || '').toString().trim().toUpperCase()
    .replace(/[^A-Z0-9]/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '');
  descargarBlob(
    new Blob([outputBuf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
    `DESECHOS_${san(f.empresa)}_${san(f.area)}.xlsx`
  );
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
      <label className="block text-xs font-semibold text-slate-600 mb-1">
        {label}{optional && <span className="text-slate-400 font-normal ml-1">(opcional)</span>}
      </label>
      {textarea ? (
        <textarea value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} rows={3}
          className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm bg-white focus:border-indigo-400 focus:outline-none resize-none" />
      ) : (
        <input type="text" value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder}
          className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm bg-white focus:border-indigo-400 focus:outline-none" />
      )}
    </div>
  );
}

/* ── Fila de registro ─────────────────────────────────────────────────────── */
function FilaRegistro({ item, index, onChange, onEliminar, permiteEliminar }) {
  const set = (campo) => (val) => onChange(index, { ...item, [campo]: val });
  const kgCampos = [
    ['organico', 'Orgánico'], ['papelCarton', 'Papel y Cartón'], ['plastico', 'Plástico'],
    ['metal', 'Metal'], ['vidrio', 'Vidrio'], ['inorganico', 'Inorgánico no reciclable'],
  ];
  return (
    <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-xs font-bold text-teal-700 uppercase tracking-wide">Registro {index + 1}</p>
        {permiteEliminar && (
          <button type="button" onClick={() => onEliminar(index)}
            className="text-xs text-red-400 hover:text-red-600 font-semibold">Eliminar</button>
        )}
      </div>
      <Campo label="Fecha" value={item.fecha} onChange={set('fecha')} placeholder="AAAA-MM-DD" />
      <Campo label="Descripción" value={item.descripcion} onChange={set('descripcion')} placeholder="Ej: Desechos de oficina" optional />

      <div>
        <label className="block text-xs font-semibold text-slate-600 mb-1">Kilogramos por tipo</label>
        <div className="grid grid-cols-3 gap-2">
          {kgCampos.map(([campo, label]) => (
            <div key={campo}>
              <p className="text-[10px] text-slate-500 mb-0.5">{label}</p>
              <input type="text" value={item[campo]} onChange={e => set(campo)(e.target.value)}
                placeholder="0" className="w-full border border-slate-300 rounded-lg px-2 py-1.5 text-xs text-center bg-white focus:border-indigo-400 focus:outline-none" />
            </div>
          ))}
        </div>
      </div>

      <Campo label="Tipo de manejo" value={item.tipoManejo} onChange={set('tipoManejo')} placeholder="Ej: Recolección municipal" optional />
      <Campo label="Disposición final" value={item.disposicionFinal} onChange={set('disposicionFinal')} placeholder="Ej: Relleno sanitario" optional />
    </div>
  );
}

/* ── Modal formulario ─────────────────────────────────────────────────────── */
function ModalFicha({ visible, onClose, registro, onGuardado }) {
  const esNuevo = !registro?.id;
  const [form, setForm] = useState({ ...VACIO });
  const [guardando, setG] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!visible) return;
    setForm(registro
      ? { ...VACIO, ...registro, registros: registro.registros?.length ? registro.registros : [registroVacio()] }
      : { ...VACIO, registros: [registroVacio()] });
    setError('');
  }, [visible, registro]);

  const set = campo => val => setForm(f => ({ ...f, [campo]: val }));

  function cambiarRegistro(index, nuevo) {
    setForm(f => { const registros = [...f.registros]; registros[index] = nuevo; return { ...f, registros }; });
  }
  function agregarRegistro() {
    if (form.registros.length >= MAX_REGISTROS) return;
    setForm(f => ({ ...f, registros: [...f.registros, registroVacio()] }));
  }
  function eliminarRegistro(index) {
    setForm(f => ({ ...f, registros: f.registros.filter((_, i) => i !== index) }));
  }

  async function guardar(e) {
    e.preventDefault();
    if (!s(form.empresa)) { setError('La empresa es obligatoria.'); return; }
    const registrosValidos = form.registros.filter(r =>
      s(r.descripcion) || r.organico || r.papelCarton || r.plastico || r.metal || r.vidrio || r.inorganico
    );
    if (registrosValidos.length === 0) { setError('Agrega al menos un registro con descripción o cantidad.'); return; }

    setG(true); setError('');
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const fila = {
        tecnico_id:    session?.user?.id ?? null,
        empresa:       s(form.empresa),
        area:          s(form.area),
        observaciones: s(form.observaciones),
        responsable:   s(form.responsable),
        reviso:        s(form.reviso),
        registros:     registrosValidos,
      };
      const { error: err } = esNuevo
        ? await supabase.from('control_desechos').insert(fila)
        : await supabase.from('control_desechos').update(fila).eq('id', registro.id);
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
            <h2 className="text-base font-bold text-white"><Ico e="🗑" /> {esNuevo ? 'Nueva Ficha de Desechos' : 'Editar Ficha de Desechos'}</h2>
            <p className="text-xs text-white/70 mt-0.5">Control de Desechos Ordinarios</p>
          </div>
          <button onClick={onClose} className="text-white/70 hover:text-white p-1.5 rounded-lg hover:bg-white/10">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12"/>
            </svg>
          </button>
        </div>

        <form onSubmit={guardar} className="flex-1 p-6 space-y-5">
          {error && <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-xl px-3 py-2">{error}</p>}

          <div className="space-y-3">
            <p className="text-xs font-bold text-slate-500 uppercase tracking-wide">Datos generales</p>
            <Campo label="Empresa *" value={form.empresa} onChange={set('empresa')} placeholder="Ej: Agroservicios el Triunfo" />
            <Campo label="Área" value={form.area} onChange={set('area')} optional />
          </div>

          <div className="space-y-3 border-t border-slate-100 pt-4">
            <p className="text-xs font-bold text-slate-500 uppercase tracking-wide">Registros ({form.registros.length}/{MAX_REGISTROS})</p>
            {form.registros.map((r, i) => (
              <FilaRegistro key={i} item={r} index={i} onChange={cambiarRegistro}
                onEliminar={eliminarRegistro} permiteEliminar={form.registros.length > 1} />
            ))}
            <button type="button" onClick={agregarRegistro} disabled={form.registros.length >= MAX_REGISTROS}
              className="w-full border-2 border-dashed border-teal-300 text-teal-700 rounded-xl py-2.5 text-sm font-bold disabled:opacity-40">
              ＋ Agregar registro
            </button>
          </div>

          <Campo label="Observaciones" value={form.observaciones} onChange={set('observaciones')} textarea optional />

          <div className="space-y-3 border-t border-slate-100 pt-4">
            <p className="text-xs font-bold text-slate-500 uppercase tracking-wide">Firmas</p>
            <Campo label="Responsable" value={form.responsable} onChange={set('responsable')} optional />
            <Campo label="Revisó" value={form.reviso} onChange={set('reviso')} optional />
          </div>

          <div className="sticky bottom-0 bg-white border-t border-slate-100 pt-4 pb-2 -mx-6 px-6 mt-4">
            <button type="submit" disabled={guardando}
              className="w-full text-white font-bold rounded-xl py-3 text-sm transition-colors disabled:opacity-40"
              style={{ background: ACCENT }}>
              {guardando ? 'Guardando...' : esNuevo ? 'Guardar Ficha' : 'Guardar cambios'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ── Tarjeta ───────────────────────────────────────────────────────────────── */
function TarjetaFicha({ f, onEditar, onEliminar, onDescargar }) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden hover:shadow-md transition-shadow">
      
      <div className="p-4">
        <div className="flex items-start justify-between gap-2 mb-3">
          <div className="flex-1 min-w-0">
            <p className="font-bold text-slate-800 text-sm leading-tight"><Ico e="🗑" /> {f.empresa || '—'}</p>
            {f.area && <p className="text-xs text-slate-500 mt-0.5"><Ico e="📍" /> {f.area}</p>}
          </div>
        </div>

        <div className="space-y-1 text-xs text-slate-500 mb-3">
          <p><Ico e="📦" /> {f.registros?.length || 0} registro(s)</p>
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-2.5">
          <button onClick={() => onDescargar(f)} className="text-xs text-teal-600 hover:text-teal-800 font-semibold hover:underline">Excel</button>
          <button onClick={() => onEditar(f)} className="text-xs text-blue-600 hover:text-blue-800 font-semibold hover:underline">Editar</button>
          <button onClick={() => onEliminar(f.id)} className="text-xs text-red-400 hover:text-red-600 font-semibold hover:underline">Eliminar</button>
        </div>
      </div>
    </div>
  );
}

/* ── Página principal ─────────────────────────────────────────────────────── */
export default function ControlDesechosPage() {
  const [lista,     setLista]     = useState([]);
  const [cargando,  setCargando]  = useState(true);
  const [busqueda,  setBusqueda]  = useState('');
  const [modal,     setModal]     = useState(false);
  const [seleccion, setSeleccion] = useState(null);

  const cargar = useCallback(async () => {
    setCargando(true);
    const { data } = await supabase.from('control_desechos').select('*').order('created_at', { ascending: false });
    setLista(data || []);
    setCargando(false);
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  async function eliminar(id) {
    if (!confirm('¿Eliminar esta ficha de desechos?')) return;
    await supabase.from('control_desechos').delete().eq('id', id);
    cargar();
  }

  const filtrados = lista.filter(f => {
    const q = busqueda.toLowerCase();
    return !q || [
      f.empresa, f.area, ...(f.registros || []).map(r => r.descripcion),
    ].some(v => (v || '').toLowerCase().includes(q));
  });

  return (
    <div className="p-4 sm:p-6 space-y-4 bg-slate-50 min-h-full">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-black text-slate-800">Control de Desechos Ordinarios</h1>
          <p className="text-xs text-slate-400 mt-0.5">Fichas de registro de desechos (GAMS-F-213)</p>
        </div>
        <button onClick={() => { setSeleccion(null); setModal(true); }}
          className="flex items-center gap-2 text-white text-sm font-bold rounded-xl px-4 py-2.5 shadow-sm"
          style={{ background: ACCENT }}>
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15"/>
          </svg>
          Nueva Ficha
        </button>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
        <div className="relative flex-1">
          <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 15.803a7.5 7.5 0 0010.607 0z"/>
          </svg>
          <input type="text" placeholder="Buscar por empresa, área, descripción..."
            value={busqueda} onChange={e => setBusqueda(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 border border-slate-300 rounded-xl text-sm bg-white focus:outline-none" />
        </div>
        {busqueda && (
          <button onClick={() => setBusqueda('')}
            className="text-xs text-slate-400 hover:text-slate-700 border border-slate-200 rounded-xl px-3 py-2">
            ✕ Limpiar
          </button>
        )}
      </div>

      <p className="text-xs text-slate-500 font-medium px-1">{filtrados.length} ficha(s)</p>

      {cargando ? <Spinner /> : filtrados.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm py-20 text-center">
          <p className="text-4xl mb-3"><Ico e="🗑" /></p>
          <p className="text-slate-600 font-bold text-sm">Sin fichas de desechos</p>
          <p className="text-slate-400 text-xs mt-1">{busqueda ? 'Prueba con otra búsqueda' : 'Registra la primera ficha'}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtrados.map(f => (
            <TarjetaFicha key={f.id} f={f}
              onEditar={row => { setSeleccion(row); setModal(true); }}
              onEliminar={eliminar}
              onDescargar={descargarExcel} />
          ))}
        </div>
      )}

      <ModalFicha visible={modal} onClose={() => setModal(false)}
        registro={seleccion} onGuardado={() => { setModal(false); cargar(); }} />
    </div>
  );
}
