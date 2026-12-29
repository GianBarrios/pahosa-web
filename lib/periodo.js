// Períodos del dashboard: qué fechas abarca un filtro, contra cuáles se compara y cómo se agrupan en una gráfica.
// filtro: { tipo: 'hoy' | 'semana' | 'mes' | 'anio' | 'todo' | 'rango', desde?, hasta? }
export const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const DIAS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const DIA = 86400000;

// Una fecha sin hora es del día local, no de UTC
const aFecha = v => (v ? new Date(/^\d{4}-\d{2}-\d{2}$/.test(v) ? `${v}T00:00:00` : v) : null);
const mover = (d, { anios = 0, meses = 0, dias = 0 }) => {
  const r = new Date(d.getFullYear() + anios, d.getMonth() + meses, 1, d.getHours(), d.getMinutes(), d.getSeconds());
  const ultimo = new Date(r.getFullYear(), r.getMonth() + 1, 0).getDate(); // 31 de marzo menos un mes es 28 de febrero
  r.setDate(Math.min(d.getDate(), ultimo) + dias);
  return r;
};

/** { desde, hasta, previo } del filtro; hasta no se incluye. null si abarca todo.
    previo compara el mismo tramo ya transcurrido: del 1 al 10 contra el 1 al 10 del mes anterior. */
export function rangoDe(filtro, ahora = new Date()) {
  const hoy = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate());
  const con = (desde, hasta, paso, texto) => ({ desde, hasta, previo: { desde: mover(desde, paso), hasta: mover(ahora, paso), texto } });
  if (filtro.tipo === 'hoy') return con(hoy, mover(hoy, { dias: 1 }), { dias: -1 }, 'ayer');
  if (filtro.tipo === 'semana') {
    const lunes = mover(hoy, { dias: -((hoy.getDay() + 6) % 7) });
    return con(lunes, mover(lunes, { dias: 7 }), { dias: -7 }, 'semana anterior');
  }
  if (filtro.tipo === 'mes')  return con(new Date(hoy.getFullYear(), hoy.getMonth(), 1), new Date(hoy.getFullYear(), hoy.getMonth() + 1, 1), { meses: -1 }, 'mes anterior');
  if (filtro.tipo === 'anio') return con(new Date(hoy.getFullYear(), 0, 1), new Date(hoy.getFullYear() + 1, 0, 1), { anios: -1 }, 'año anterior');
  if (filtro.tipo === 'rango' && filtro.desde && filtro.hasta && filtro.desde <= filtro.hasta) {
    const desde = aFecha(filtro.desde), hasta = mover(aFecha(filtro.hasta), { dias: 1 });
    const dias = Math.round((hasta - desde) / DIA);
    return { desde, hasta, previo: { desde: mover(desde, { dias: -dias }), hasta: desde, texto: dias === 1 ? 'día anterior' : `${dias} días anteriores` } };
  }
  return null;
}

/** Filas cuya fecha cae en el rango. Sin rango devuelve todas. */
export function enRango(filas, rango, campo = 'created_at') {
  if (!rango) return filas || [];
  return (filas || []).filter(r => { const t = aFecha(r[campo]); return t && t >= rango.desde && t < rango.hasta; });
}

const corta = d => `${d.getDate()} ${MESES[d.getMonth()].slice(0, 3).toLowerCase()} ${d.getFullYear()}`;
export function etiquetaPeriodo(filtro, rango) {
  if (filtro.tipo === 'hoy')    return 'Hoy';
  if (filtro.tipo === 'semana') return 'Esta semana';
  if (filtro.tipo === 'mes')    return `${MESES[rango.desde.getMonth()]} ${rango.desde.getFullYear()}`;
  if (filtro.tipo === 'anio')   return `Año ${rango.desde.getFullYear()}`;
  if (rango) return `${corta(rango.desde)} al ${corta(mover(rango.hasta, { dias: -1 }))}`;
  return 'Todo el historial';
}

const dos = n => String(n).padStart(2, '0');
const CLAVE = {
  hora: d => d.getHours(),
  dia:  d => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`,
  mes:  d => `${d.getFullYear()}-${dos(d.getMonth() + 1)}`,
  anio: d => d.getFullYear(),
};

/** Columnas de la gráfica según lo que dura el período: horas, días, meses o años.
    fechas: las que hay, para saber dónde empieza "todo el historial". Devuelve { por, grupos, contar }. */
export function agrupar(rango, fechas = [], ahora = new Date()) {
  let { desde, hasta } = rango || {};
  if (!rango) {
    const primera = fechas.reduce((m, f) => { const t = aFecha(f); return t && t < m ? t : m; }, ahora);
    desde = new Date(primera.getFullYear(), primera.getMonth(), 1);
    hasta = new Date(ahora.getFullYear(), ahora.getMonth() + 1, 1);
  }
  const dias = Math.round((hasta - desde) / DIA);
  const por  = dias <= 1 ? 'hora' : dias <= 31 ? 'dia' : dias <= 731 ? 'mes' : 'anio';
  const clave = CLAVE[por];
  const grupos = [];
  if (por === 'hora') for (let h = 0; h < 24; h += 1) grupos.push({ key: h, label: `${h}h`, titulo: `${dos(h)}:00 a ${dos(h)}:59` });
  else {
    const paso = por === 'dia' ? { dias: 1 } : por === 'mes' ? { meses: 1 } : { anios: 1 };
    let d = por === 'dia' ? desde : new Date(desde.getFullYear(), por === 'mes' ? desde.getMonth() : 0, 1);
    for (; d < hasta; d = mover(d, paso)) {
      const mes = MESES[d.getMonth()];
      grupos.push(por === 'dia' ? { key: clave(d), label: dias <= 7 ? `${DIAS[d.getDay()]} ${d.getDate()}` : String(d.getDate()), titulo: `${DIAS[d.getDay()]} ${d.getDate()} de ${mes.toLowerCase()}` }
        : por === 'mes' ? { key: clave(d), label: mes.slice(0, 3) + (dias > 366 ? ` ${String(d.getFullYear()).slice(2)}` : ''), titulo: `${mes} ${d.getFullYear()}` }
        : { key: clave(d), label: String(d.getFullYear()) });
    }
  }
  const contar = (filas, campo = 'created_at') => {
    const n = {};
    filas.forEach(r => { const f = aFecha(r[campo]); if (f) { const k = clave(f); n[k] = (n[k] || 0) + 1; } });
    return grupos.map(g => n[g.key] || 0);
  };
  return { por, grupos, contar };
}
