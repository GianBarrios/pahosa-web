'use client';
import { useEffect, useRef, useState, useCallback } from 'react';
import { supabase } from '../../../lib/supabase';
import Ico from '../../components/Ico';
import { AccionesFila, Tabla } from '../../components/Consola';
import { CampoListado } from '../../components/Formulario';
import { destinoDeProveedor, useProveedores } from '../../../lib/catalogos';
import { BTN_SEC } from '../../components/Ventana';
import Resumen from './Resumen';

const ACCENT = '#1c5fb0';
const MAX_EQUIPOS = 15; // la plantilla solo tiene espacio para 15 filas (24-38)

const REMITENTE = {
  departamento: 'INFORMATICA',
  empresa:      'Agroservicios el Triunfo S.A',
  direccion:    'Kilometro 151.5 Carretera al Semillero, Tiquisate',
  nombre:       'Cristian Leal',
};
const AUTORIZADO_POR = 'Amner Castillo';
const PREPARADO_POR  = 'Gianfranco Barrios';

// Opciones de "Motivo del envío" — son los 12 checkboxes reales de la
// plantilla (shapes _x0000_s5121..5132 del control de formulario). El
// id de cada shape = 5120 + la posición (1-based) en este arreglo.
const MOTIVOS_RECICLAJE = [
  'Compra',
  'Préstamo',
  'Traslado',
  'Reclamo de Garantía',
  'Cotización de Reparación',
  'Reparación',
  'Devolución',
  'Cambio',
  'Inservible desechos informáticos',
  'Inventario',
  'Comisión',
  'Otros',
];
function shapeIdDeMotivo(motivo) {
  const idx = MOTIVOS_RECICLAJE.indexOf(motivo);
  return idx === -1 ? null : 5121 + idx;
}

function equipoVacio() {
  return { cantidad: '1', um: 'UN', noSerie: '', codigo: '', descripcion: '' };
}

// Las actas anteriores tenían aparte el código de activo
const conCodigo = ({ codigoActivo, ...eq }) => ({ ...eq, codigo: eq.codigo || codigoActivo || '' });

const VACIO = {
  fecha: new Date().toISOString().slice(0, 10),
  destinatarioEmpresa: '', destinatarioDireccion: '',
  destinatarioNombre: '', recibidoPor: '',
  motivos: [], motivoOtro: '', observaciones: '',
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

/** AAMMDD para el campo "No." (ej. 2026-09-03 → "260903") */
function fechaAAMMDD(fechaISO) {
  if (!fechaISO) return '';
  const [y, m, d] = fechaISO.split('-');
  return d && m && y ? `${y.slice(-2)}${m}${d}` : fechaISO;
}

const FILAS_EQUIPO = [24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38];
const HOJA = 'FSG-03 AUTORIZACION ACTIVOS';

// ── Checkboxes reales de "Motivo del envío" (controles de formulario) ───────
// Cada motivo es un shape VML (_x0000_s5121..5132, en xl/drawings/vmlDrawing1.vml)
// respaldado por xl/ctrlProps/ctrlPropN.xml (N = shapeId - 5120).

async function archivoVmlDeHoja(zip, hojaFile) {
  const nombreHoja = hojaFile.split('/').pop();
  const relsPath = hojaFile.replace(nombreHoja, `_rels/${nombreHoja}.rels`);
  const relsFile = zip.file(relsPath);
  if (!relsFile) return null;
  const relsXml = await relsFile.async('string');
  const m = relsXml.match(/Type="[^"]*\/vmlDrawing"[^>]*Target="([^"]+)"/);
  if (!m) return null;
  return `xl/${m[1].replace(/^\.\.\//, '')}`;
}

function marcarCheckboxVml(vmlXml, shapeId) {
  const re = new RegExp(`(<v:shape id="_x0000_s${shapeId}"[\\s\\S]*?<x:ClientData ObjectType="Checkbox">)`);
  return vmlXml.replace(re, `$1\n   <x:Checked>1</x:Checked>`);
}

function escribirTextoOtros(vmlXml, shapeId, texto) {
  const re = new RegExp(`(<v:shape id="_x0000_s${shapeId}"[\\s\\S]*?)_{5,}([\\s\\S]*?</v:shape>)`);
  const safe = texto.toString().trim().slice(0, 40);
  if (!safe) return vmlXml;
  return vmlXml.replace(re, `$1${escaparXml(safe)}$2`);
}

function marcarCtrlPropChecked(xml) {
  if (/checked=/.test(xml)) return xml.replace(/checked="[^"]*"/, 'checked="Checked"');
  return xml.replace('<formControlPr ', '<formControlPr checked="Checked" ');
}

async function aplicarMotivosCheckboxes(zip, hojaFile, motivos, motivoOtro) {
  const vmlPath = await archivoVmlDeHoja(zip, hojaFile);
  if (!vmlPath || !zip.file(vmlPath)) return;

  let vmlXml = await zip.file(vmlPath).async('string');
  const seleccionados = (motivos || []).filter(m => MOTIVOS_RECICLAJE.includes(m));

  for (const motivo of seleccionados) {
    const shapeId = shapeIdDeMotivo(motivo);
    if (!shapeId) continue;
    vmlXml = marcarCheckboxVml(vmlXml, shapeId);

    const ctrlPropPath = `xl/ctrlProps/ctrlProp${shapeId - 5120}.xml`;
    if (zip.file(ctrlPropPath)) {
      const ctrlXml = await zip.file(ctrlPropPath).async('string');
      zip.file(ctrlPropPath, marcarCtrlPropChecked(ctrlXml));
    }

    if (motivo === 'Otros' && motivoOtro?.trim()) {
      vmlXml = escribirTextoOtros(vmlXml, shapeId, motivoOtro);
    }
  }

  zip.file(vmlPath, vmlXml);
}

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

  xml = setCeldaXml(xml, 'W3', r.numero ? `/${r.numero}` : '');
  xml = setCeldaXml(xml, 'Y8', r.numero ? `/${r.numero}` : '');
  xml = setCeldaXml(xml, 'U3', fechaAAMMDD(r.fecha));
  xml = setCeldaXml(xml, 'U8', fechaAAMMDD(r.fecha));

  xml = setCeldaXml(xml, 'F11', REMITENTE.departamento);
  xml = setCeldaXml(xml, 'F12', REMITENTE.empresa);
  xml = setCeldaXml(xml, 'E13', REMITENTE.direccion);
  xml = setCeldaXml(xml, 'F14', REMITENTE.nombre);

  xml = setCeldaXml(xml, 'R11', r.destinatario_empresa);
  xml = setCeldaXml(xml, 'R12', r.destinatario_direccion);
  xml = setCeldaXml(xml, 'R13', r.destinatario_nombre);
  xml = setCeldaXml(xml, 'R14', r.recibido_por);

  // El motivo del envío se marca con los checkboxes reales más abajo, no se
  // escribe texto en C18 porque queda detrás de ellos.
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
  await aplicarMotivosCheckboxes(zip, hojaFile, r.motivos, r.motivo_envio);
  const outputBuf = await zip.generateAsync({ type: 'arraybuffer', compression: 'DEFLATE' });

  const san = (v) => (v || '').toString().trim().toUpperCase()
    .replace(/[^A-Z0-9]/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '');
  descargarBlob(
    new Blob([outputBuf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
    `RECICLAJE_${san(r.numero)}_${san(r.destinatario_empresa)}.xlsx`
  );
}

// ── Serie y descripción de un código de activo: del inventario o, si no está ahí, de su baja ──
async function buscarEquipo(codigo) {
  const { data: inv } = await supabase.from('inventario').select('tipo,marca,modelo,serie')
    .ilike('activo', codigo).limit(1).maybeSingle();
  if (inv) return { noSerie: s(inv.serie), descripcion: [inv.tipo, inv.marca, inv.modelo].map(s).filter(Boolean).join(' ') };

  const { data: baja } = await supabase.from('registros').select('diagnostico')
    .filter('diagnostico->>codigoActivo', 'eq', codigo).limit(1).maybeSingle();
  const d = baja?.diagnostico;
  return d ? { noSerie: '', descripcion: [d.equipo, d.marcaModelo].map(s).filter(Boolean).join(' ') } : null;
}

function Spinner() {
  return (
    <div className="flex justify-center py-12">
      <svg className="w-8 h-8 animate-spin" style={{ color: ACCENT }} viewBox="0 0 24 24" fill="none">
        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
      </svg>
    </div>
  );
}

function Campo({ label, value, onChange, placeholder = '', textarea, optional, fijo, ayuda }) {
  return (
    <div>
      <label className="block text-xs font-semibold text-slate-600 mb-1">
        {label}{optional && <span className="text-slate-400 font-normal ml-1">(opcional)</span>}
      </label>
      {textarea ? (
        <textarea value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} rows={3}
          className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm bg-white focus:border-indigo-400 focus:outline-none resize-none" />
      ) : (
        <input type="text" value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} readOnly={fijo}
          className={`w-full border border-slate-300 rounded-xl px-3 py-2 text-sm focus:border-indigo-400 focus:outline-none ${fijo ? 'bg-slate-100 text-slate-600' : 'bg-white'}`} />
      )}
      {ayuda && <p className="text-xs text-amber-700 mt-1.5">{ayuda}</p>}
    </div>
  );
}

/* ── Fila de equipo (con búsqueda por código de activo) ──────────────────── */
function FilaEquipo({ item, index, onChange, onEliminar, permiteEliminar }) {
  const [busqueda, setBusqueda] = useState(''); // '' | 'buscando' | 'no'
  const espera  = useRef(null);
  const llenado = useRef(null); // lo que puso la última búsqueda, para quitarlo si cambia el código
  const set = (campo) => (val) => onChange(index, eq => ({ ...eq, [campo]: val }));

  useEffect(() => () => clearTimeout(espera.current), []);

  function cambiarCodigo(codigo) {
    const antes = llenado.current;
    llenado.current = null;
    onChange(index, eq => ({
      ...eq, codigo,
      noSerie:     antes && eq.noSerie === antes.noSerie ? '' : eq.noSerie,
      descripcion: antes && eq.descripcion === antes.descripcion ? '' : eq.descripcion,
    }));
    clearTimeout(espera.current);
    setBusqueda('');
    const buscado = codigo.trim();
    if (!buscado || /^n\/?a?$/i.test(buscado)) return; // NA: equipo sin activo, se llena a mano
    const turno = setTimeout(async () => {
      setBusqueda('buscando');
      const hallado = await buscarEquipo(buscado);
      if (espera.current !== turno) return; // el código cambió mientras se buscaba
      setBusqueda(hallado ? '' : 'no');
      if (!hallado) return;
      llenado.current = hallado;
      onChange(index, eq => ({ ...eq, noSerie: hallado.noSerie || eq.noSerie, descripcion: hallado.descripcion || eq.descripcion }));
    }, 600);
    espera.current = turno;
  }

  return (
    <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-xs font-bold text-emerald-700">Equipo {index + 1}</p>
        {permiteEliminar && (
          <button type="button" onClick={() => onEliminar(index)}
            className="text-xs text-red-400 hover:text-red-600 font-semibold">Eliminar</button>
        )}
      </div>
      <Campo label="Código" value={item.codigo} onChange={cambiarCodigo} placeholder="Código de activo, o NA si no tiene"
        ayuda={busqueda === 'no' ? 'No se encontró ese activo. Escribe la serie y la descripción.' : ''} />
      {busqueda === 'buscando' && <p className="text-xs text-slate-500">Buscando el activo...</p>}
      <div className="grid grid-cols-2 gap-3">
        <Campo label="Cantidad" value={item.cantidad} onChange={set('cantidad')} />
        <Campo label="U/M" value={item.um} onChange={set('um')} />
      </div>
      <Campo label="No. de serie" value={item.noSerie} onChange={set('noSerie')} optional />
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
      ? {
          ...VACIO,
          fecha:                 registro.fecha || VACIO.fecha,
          destinatarioEmpresa:   registro.destinatario_empresa   || '',
          destinatarioDireccion: registro.destinatario_direccion || '',
          destinatarioNombre:    registro.destinatario_nombre    || '',
          recibidoPor:           registro.recibido_por           || '',
          motivos:               registro.motivos                || [],
          motivoOtro:            registro.motivo_envio            || '',
          observaciones:         registro.observaciones          || '',
          equipos: registro.equipos?.length ? registro.equipos.map(conCodigo) : [equipoVacio()],
        }
      : { ...VACIO, equipos: [equipoVacio()] });
    setError('');
  }, [visible, registro]);

  const set = campo => val => setForm(f => ({ ...f, [campo]: val }));

  // Destinatario: se elige un proveedor de Configuración y de ahí salen su dirección y su nombre
  const proveedores = useProveedores(visible);
  const destino = destinoDeProveedor(proveedores, form.destinatarioEmpresa);
  const sinElegir = proveedores.length > 0 && !form.destinatarioEmpresa;
  // Solo se bloquea lo que coincide con el proveedor: un acta antigua con otros datos los conserva y se puede corregir
  const direccionFija = sinElegir || (!!destino?.direccion && form.destinatarioDireccion === destino.direccion);
  const nombreFijo    = sinElegir || (!!destino && form.destinatarioNombre === destino.nombre);

  function elegirEmpresa(valor) {
    const d = proveedores.length ? destinoDeProveedor(proveedores, valor) : null;
    setForm(f => proveedores.length
      ? { ...f, destinatarioEmpresa: d?.empresa ?? valor, destinatarioDireccion: d?.direccion ?? '', destinatarioNombre: d?.nombre ?? '' }
      : { ...f, destinatarioEmpresa: valor });
  }

  function toggleMotivo(motivo) {
    setForm(f => {
      const activo = f.motivos.includes(motivo);
      const motivos = activo ? f.motivos.filter(m => m !== motivo) : [...f.motivos, motivo];
      return { ...f, motivos, motivoOtro: motivos.includes('Otros') ? f.motivoOtro : '' };
    });
  }

  function cambiarEquipo(index, nuevo) {
    setForm(f => { const equipos = [...f.equipos]; equipos[index] = nuevo(equipos[index]); return { ...f, equipos }; });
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
        motivos:                 form.motivos,
        motivo_envio:            s(form.motivoOtro),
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
    <div className="fixed inset-0 z-50 flex items-start justify-end bg-slate-950/50">
      <div className="w-full max-w-lg bg-white h-full overflow-y-auto shadow-2xl flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 sticky top-0 z-10" style={{ background: ACCENT }}>
          <div>
            <h2 className="text-base font-bold text-white"><Ico e="♻" /> {esNuevo ? 'Nueva Acta de Reciclaje' : 'Editar Acta de Reciclaje'}</h2>
            <p className="text-xs text-white/70 mt-0.5">Envío de desechos informáticos</p>
          </div>
          <button onClick={onClose} className="text-white/70 hover:text-white p-1.5 rounded-lg hover:bg-white/10">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12"/>
            </svg>
          </button>
        </div>

        <form onSubmit={guardar} className="flex-1 p-6 space-y-5">
          {error && <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-xl px-3 py-2">{error}</p>}

          <Campo label="Fecha del envío" value={form.fecha} onChange={set('fecha')} placeholder="AAAA-MM-DD" />

          <div className="space-y-3 border-t border-slate-100 pt-4">
            <p className="text-xs font-bold text-slate-500">Destinatario</p>
            <CampoListado label="Empresa *" value={form.destinatarioEmpresa} onChange={elegirEmpresa} opciones={proveedores.map(p => p.nombre)} />
            <Campo label="Dirección" value={form.destinatarioDireccion} onChange={set('destinatarioDireccion')} optional={!direccionFija}
              fijo={direccionFija} placeholder={sinElegir ? 'Se llena al elegir la empresa' : ''}
              ayuda={destino && !destino.direccion ? 'Este proveedor no tiene dirección registrada en Configuración.' : ''} />
            <Campo label="Destinatario (nombre)" value={form.destinatarioNombre} onChange={set('destinatarioNombre')} optional={!nombreFijo}
              fijo={nombreFijo} placeholder={sinElegir ? 'Se llena al elegir la empresa' : ''} />
            <Campo label="Recibido por" value={form.recibidoPor} onChange={set('recibidoPor')} optional />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-2">Motivo del envío <span className="text-slate-400 font-normal ml-1">(puedes elegir varios)</span></label>
            <div className="grid grid-cols-2 gap-2">
              {MOTIVOS_RECICLAJE.map(motivo => {
                const activo = form.motivos.includes(motivo);
                return (
                  <button key={motivo} type="button" onClick={() => toggleMotivo(motivo)}
                    className={`flex items-center gap-2 text-left text-xs rounded-xl border px-3 py-2 transition-all ${
                      activo ? 'bg-emerald-50 border-emerald-400 text-emerald-800 font-semibold' : 'bg-white border-slate-200 text-slate-600'
                    }`}>
                    <span><Ico e={activo ? '☑' : '☐'} /></span>
                    <span>{motivo}</span>
                  </button>
                );
              })}
            </div>
            {form.motivos.includes('Otros') && (
              <input type="text" value={form.motivoOtro} onChange={e => set('motivoOtro')(e.target.value)}
                placeholder="Especifica el motivo..."
                className="w-full mt-2 border border-slate-300 rounded-xl px-3 py-2 text-sm bg-white focus:border-indigo-400 focus:outline-none" />
            )}
          </div>
          <Campo label="Observaciones" value={form.observaciones} onChange={set('observaciones')} textarea optional />

          <div className="space-y-3 border-t border-slate-100 pt-4">
            <p className="text-xs font-bold text-slate-500">Equipos ({form.equipos.length}/{MAX_EQUIPOS})</p>
            {form.equipos.map((eq, i) => (
              <FilaEquipo key={i} item={eq} index={i} onChange={cambiarEquipo}
                onEliminar={eliminarEquipo} permiteEliminar={form.equipos.length > 1} />
            ))}
            <button type="button" onClick={agregarEquipo} disabled={form.equipos.length >= MAX_EQUIPOS}
              className="w-full border-2 border-dashed border-emerald-300 text-emerald-700 rounded-xl py-2.5 text-sm font-bold disabled:opacity-40">
              ＋ Agregar equipo
            </button>
          </div>

          <div className="sticky bottom-0 bg-white border-t border-slate-100 pt-4 pb-2 -mx-6 px-6 mt-4">
            <button type="submit" disabled={guardando}
              className="w-full text-white font-bold rounded-xl py-3 text-sm transition-colors disabled:opacity-40"
              style={{ background: ACCENT }}>
              {guardando ? 'Guardando...' : esNuevo ? 'Guardar Acta' : 'Guardar cambios'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ── Columnas del listado ── */
const COLS_ACTAS = [
  { t: 'No.',          v: r => r.numero, cls: 'font-mono whitespace-nowrap' },
  { t: 'Destinatario', v: r => r.destinatario_empresa, cls: 'font-medium' },
  { t: 'Contacto',     v: r => r.destinatario_nombre, oculta: 'hidden md:table-cell' },
  { t: 'Equipos',      v: r => r.equipos?.length || 0, c: r => String(r.equipos?.length || 0), cls: 'font-mono' },
  { t: 'Fecha',        v: r => r.fecha, cls: 'whitespace-nowrap' },
];

/* ── Página principal ─────────────────────────────────────────────────────── */
export default function ReciclajePage() {
  const [lista,     setLista]     = useState([]);
  const [cargando,  setCargando]  = useState(true);
  const [busqueda,  setBusqueda]  = useState('');
  const [modal,     setModal]     = useState(false);
  const [seleccion, setSeleccion] = useState(null);
  const [marcadas,  setMarcadas]  = useState([]); // actas elegidas para el resumen
  const [resumen,   setResumen]   = useState(false);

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
      r.destinatario_empresa, r.destinatario_nombre, (r.motivos || []).join(' '), String(r.numero || ''), r.fecha,
      ...(r.equipos || []).map(eq => eq.descripcion),
    ].some(v => (v || '').toLowerCase().includes(q));
  });

  const elegidas = lista.filter(r => marcadas.includes(r.id));
  const todasMarcadas = filtrados.length > 0 && filtrados.every(r => marcadas.includes(r.id));
  const marcar = id => setMarcadas(l => (l.includes(id) ? l.filter(x => x !== id) : [...l, id]));
  const columnas = [
    { t: 'Elegir', v: r => (marcadas.includes(r.id) ? 1 : 0), c: r => (
      <input type="checkbox" checked={marcadas.includes(r.id)} onChange={() => marcar(r.id)}
        aria-label={`Elegir el acta ${r.numero || ''}`} className="w-4 h-4 align-middle accent-indigo-600 cursor-pointer" />
    ) },
    ...COLS_ACTAS,
  ];

  return (
    <div className="p-4 sm:p-5 space-y-3 bg-slate-50 min-h-full">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="titulo-pagina">Envío Desechos Informáticos</h1>
          <p className="detalle-pagina">Actas de envío de desechos informáticos a reciclaje</p>
        </div>
        <div className="flex items-center gap-2">
        <button type="button" onClick={() => setResumen(true)} disabled={!elegidas.length && !filtrados.length} className={BTN_SEC}>
          {elegidas.length ? `Resumen (${elegidas.length})` : 'Resumen'}
        </button>
        <button onClick={() => { setSeleccion(null); setModal(true); }}
          className="flex items-center gap-2 text-white text-sm font-bold rounded-xl px-3 py-1.5 shadow-sm"
          style={{ background: ACCENT }}>
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15"/>
          </svg>
          Nueva Acta
        </button>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center gap-2">
        <div className="relative flex-1">
          <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 15.803a7.5 7.5 0 0010.607 0z"/>
          </svg>
          <input type="text" placeholder="Buscar por empresa, destinatario, equipo o fecha (2026-12)..."
            value={busqueda} onChange={e => setBusqueda(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 border border-slate-300 rounded-xl text-sm bg-white focus:outline-none" />
        </div>
        {busqueda && (
          <button onClick={() => setBusqueda('')}
            className="text-xs text-slate-400 hover:text-slate-700 border border-slate-200 rounded-xl px-3 py-2">
            ✕ Limpiar
          </button>
        )}
      </div>

      <div className="flex items-center gap-3 flex-wrap text-xs text-slate-500 font-medium px-1">
        <span>{filtrados.length} acta(s){elegidas.length > 0 && `, ${elegidas.length} elegida(s)`}</span>
        {filtrados.length > 0 && !todasMarcadas && (
          <button type="button" onClick={() => setMarcadas(l => [...new Set([...l, ...filtrados.map(r => r.id)])])} className="text-indigo-600 hover:underline">Elegir todas</button>
        )}
        {elegidas.length > 0 && <button type="button" onClick={() => setMarcadas([])} className="text-indigo-600 hover:underline">Quitar selección</button>}
      </div>

      {cargando ? <Spinner /> : filtrados.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm py-12 text-center">
          <p className="text-xl mb-2 text-slate-400"><Ico e="♻" /></p>
          <p className="text-slate-600 font-bold text-sm">Sin actas de reciclaje</p>
          <p className="text-slate-400 text-xs mt-1">{busqueda ? 'Prueba con otra búsqueda' : 'Registra el primer envío'}</p>
        </div>
      ) : (
        <Tabla cols={columnas} filas={filtrados} acciones={r => (
          <AccionesFila onDescargar={() => descargarExcel(r)} onEditar={() => { setSeleccion(r); setModal(true); }} onEliminar={() => eliminar(r.id)} />
        )} />
      )}

      {resumen && <Resumen actas={elegidas.length ? elegidas : filtrados} onCerrar={() => setResumen(false)} />}

      <ModalReciclaje visible={modal} onClose={() => setModal(false)}
        registro={seleccion} onGuardado={() => { setModal(false); cargar(); }} />
    </div>
  );
}
