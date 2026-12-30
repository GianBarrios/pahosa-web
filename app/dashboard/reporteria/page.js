'use client';
// Reportería: un Excel por formato, o uno solo con todos. Solo para supervisores.
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '../../../lib/supabase';
import { descargarReporteMultiHoja } from '../../../lib/generarReporteExcel';
import { GRUPOS, REPORTES, armarHojas, contarReportes } from '../../../lib/reportes';
import { etiquetaPeriodo, rangoDe } from '../../../lib/periodo';
import { IoDownloadOutline } from 'react-icons/io5';
import { Encabezado } from '../../components/Consola';
import { BTN_PRI, BTN_SEC } from '../../components/Ventana';
import { SelectorPeriodo } from '../Filtros';

const suma = v => (v || []).reduce((t, n) => t + (n || 0), 0);
const cifra = n => n.toLocaleString('es-GT');

function Fila({ reporte, cuentas, contando, espera, ocupado, bloqueado, onDescargar }) {
  const total = suma(cuentas);
  const fallo = !contando && cuentas?.some(n => n === null);
  return (
    <div className="flex flex-col sm:flex-row sm:items-center gap-x-4 gap-y-2 px-4 py-3">
      <div className="flex-1 min-w-0">
        <h3 className="text-sm font-semibold text-slate-900">{reporte.titulo}</h3>
        <p className="text-xs text-slate-500">{reporte.detalle}{reporte.sinPeriodo && ' No depende del período.'}</p>
        {reporte.hojas.length > 1 && !contando && (
          <p className="mt-1 flex flex-wrap gap-x-4 text-xs text-slate-600">
            {reporte.hojas.map((h, i) => <span key={h.nombre}>{h.nombre.replace('Inc. ', '')} <span className="font-mono text-slate-900">{cuentas?.[i] ?? '—'}</span></span>)}
          </p>
        )}
      </div>
      <p className="text-sm text-slate-500 sm:text-right tabular-nums whitespace-nowrap">
        {contando ? (espera ? '—' : 'Contando...') : fallo ? <span className="text-red-700">No se pudo contar</span>
          : <><span className="font-mono text-slate-900">{cifra(total)}</span> registro{total !== 1 ? 's' : ''}</>}
      </p>
      <button type="button" onClick={onDescargar} disabled={contando || bloqueado || (!fallo && total === 0)}
        aria-label={`Descargar Excel de ${reporte.titulo}`} className={`${BTN_SEC} w-full sm:w-40 shrink-0`}>
        <IoDownloadOutline aria-hidden="true" />{ocupado ? 'Generando...' : 'Descargar Excel'}
      </button>
    </div>
  );
}

export default function ReporteriaPage() {
  const router = useRouter();
  const [verificando, setVerificando] = useState(true);
  const [periodo,     setPeriodo]     = useState({ tipo: 'todo' });
  const [conteo,      setConteo]      = useState(null); // { de: período contado, n: { archivo: [por hoja] } }
  const [ocupado,     setOcupado]     = useState('');   // archivo que se está generando, o 'todo'
  const [error,       setError]       = useState('');

  // ── Verificar que el usuario sea supervisor ───────────────────────────────
  useEffect(() => {
    async function verificar() {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { router.replace('/login'); return; }
      const { data: perfil } = await supabase
        .from('profiles').select('rol').eq('id', session.user.id).single();
      if (perfil?.rol !== 'supervisor') { router.replace('/dashboard'); return; }
      setVerificando(false);
    }
    verificar();
  }, [router]);

  const incompleto = periodo.tipo === 'rango' && !rangoDe(periodo);

  useEffect(() => {
    if (verificando || incompleto) return undefined;
    let vigente = true;
    contarReportes(rangoDe(periodo)).then(n => { if (vigente) setConteo({ de: periodo, n }); });
    return () => { vigente = false; };
  }, [verificando, periodo, incompleto]);

  const contando = conteo?.de !== periodo;
  const n = contando ? {} : conteo.n;
  const conDatos = REPORTES.filter(r => suma(n[r.archivo]) > 0);

  async function descargar(clave, reportes, fileName) {
    setOcupado(clave); setError('');
    try {
      const rango = rangoDe(periodo);
      const hojas = await armarHojas(reportes, rango);
      // En el Excel de todos los formatos no se incluyen las hojas vacías
      await descargarReporteMultiHoja({ fileName, hojas: clave === 'todo' ? hojas.filter(h => h.rows.length) : hojas });
    } catch (e) {
      setError(`${e.message || 'No se pudo generar el Excel.'} Intenta de nuevo.`);
    } finally {
      setOcupado('');
    }
  }

  if (verificando) return <p className="p-5 text-sm text-slate-500">Verificando acceso...</p>;

  return (
    <div className="p-4 sm:p-5 space-y-3">
      <Encabezado titulo="Reportería" detalle="Exportar registros a Excel. Acceso exclusivo para supervisores." />

      <div className="bg-white border border-slate-200 rounded-2xl px-4 py-3 flex flex-wrap items-end gap-x-4 gap-y-3">
        <SelectorPeriodo periodo={periodo} onCambio={p => { setPeriodo(p); setError(''); }} />
        <button type="button" disabled={contando || !!ocupado || conDatos.length === 0} className={`${BTN_PRI} w-full sm:w-auto sm:ml-auto`}
          onClick={() => descargar('todo', conDatos, 'Reporte_General')}>
          <IoDownloadOutline aria-hidden="true" />{ocupado === 'todo' ? 'Generando...' : 'Descargar todo en un Excel'}
        </button>
      </div>
      {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
      <p className="text-xs text-slate-500">
        {incompleto ? 'Elige las dos fechas del período.' : <>Período: <strong className="text-slate-700">{etiquetaPeriodo(periodo, rangoDe(periodo))}</strong>, según el día en que se registró cada formato.</>}
      </p>

      {GRUPOS.map(g => (
        <section key={g} aria-label={g}>
          <h2 className="text-xs font-semibold text-slate-500 mb-1.5 mt-4">{g}</h2>
          <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-200">
            {REPORTES.filter(r => r.grupo === g).map(r => (
              <Fila key={r.archivo} reporte={r} cuentas={n[r.archivo]} contando={contando} espera={incompleto} ocupado={ocupado === r.archivo} bloqueado={!!ocupado}
                onDescargar={() => descargar(r.archivo, [r], r.archivo)} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
