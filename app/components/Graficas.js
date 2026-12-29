'use client';
// Gráficas SVG del dashboard: líneas, columnas agrupadas o apiladas y detalle al pasar el cursor.
import { useEffect, useRef, useState } from 'react';

const ALTO_BASE = 190;
const MARGEN = { arriba: 10, derecha: 12, abajo: 24, izquierda: 32 };

/* Ancho real del contenedor: el texto conserva su tamaño en cualquier pantalla */
function useAncho() {
  const ref = useRef(null);
  const [ancho, setAncho] = useState(0);
  useEffect(() => {
    const obs = new ResizeObserver(([e]) => setAncho(e.contentRect.width));
    obs.observe(ref.current);
    return () => obs.disconnect();
  }, []);
  return [ref, ancho];
}

/* Marcas enteras y parejas del eje vertical */
function escala(max) {
  const bruto = Math.max(max, 1) / 4;
  const base  = 10 ** Math.floor(Math.log10(bruto));
  const paso  = Math.max(1, [1, 2, 5, 10].map(m => m * base).find(p => p >= bruto));
  const tope  = Math.ceil(Math.max(max, 1) / paso) * paso;
  return { tope, marcas: Array.from({ length: Math.round(tope / paso) + 1 }, (_, i) => i * paso) };
}

/* series: [{ label, color, data: [n por grupo] }]; grupos: [{ key, label, titulo? }] */
export function Grafica({ tipo, series, grupos, formato = v => v, alto: ALTO = ALTO_BASE, descripcion }) {
  const [ref, W] = useAncho();
  const [activo, setActivo] = useState(null);

  const pw = Math.max(W - MARGEN.izquierda - MARGEN.derecha, 0);
  const ph = ALTO - MARGEN.arriba - MARGEN.abajo;
  const n  = grupos.length;
  const { tope, marcas } = escala(Math.max(...(tipo === 'apiladas' ? grupos.map((_, i) => series.reduce((t, s) => t + (s.data[i] || 0), 0)) : series.flatMap(s => s.data)), 0));
  const gw = pw / Math.max(n, 1);
  const x  = i => MARGEN.izquierda + gw * (i + 0.5);
  const y  = v => MARGEN.arriba + ph - (v / tope) * ph;

  // Columnas delgadas, con 2 px de separación
  const bw = Math.max(2, Math.min(16, (gw * 0.7) / series.length - 2));
  const bx = (g, s) => x(g) - (series.length * (bw + 2) - 2) / 2 + s * (bw + 2);
  const columna = (px, v) => {
    const h = y(0) - y(v), r = Math.min(3, h, bw / 2);
    return `M${px},${y(0)} v${-(h - r)} q0,${-r} ${r},${-r} h${bw - 2 * r} q${r},0 ${r},${r} v${h - r} z`;
  };
  // Apiladas: 2 px entre tramos y solo el de arriba redondeado
  const ba = Math.max(3, Math.min(24, gw * 0.65));
  const pila = i => {
    let base = 0;
    const tramos = series.filter(s => s.data[i] > 0);
    return tramos.map((s, k) => {
      const y1 = y(base) - (k ? 2 : 0), y2 = y(base += s.data[i]), h = Math.max(y1 - y2, 1), r = k === tramos.length - 1 ? Math.min(3, h, ba / 2) : 0;
      return <path key={s.label} fill={s.color} d={`M${x(i) - ba / 2},${y1} v${-(h - r)} q0,${-r} ${r},${-r} h${ba - 2 * r} q${r},0 ${r},${r} v${h - r} z`} />;
    });
  };
  const cada = Math.max(1, Math.ceil(n / Math.max(1, Math.floor(pw / (Math.max(...grupos.map(g => g.label.length)) * 7 + 10))))); // etiquetas que caben

  return (
    <div ref={ref} className="relative" onMouseLeave={() => setActivo(null)}>
      {W > 0 && (
        <svg width={W} height={ALTO} role="img" aria-label={descripcion} className="block">
          {marcas.map(m => (
            <g key={m}>
              <line x1={MARGEN.izquierda} x2={W - MARGEN.derecha} y1={y(m)} y2={y(m)} stroke={m === 0 ? '#c3cad3' : '#eceef2'} />
              <text x={MARGEN.izquierda - 6} y={y(m) + 4} textAnchor="end" fontSize="11" fill="#596371">{m}</text>
            </g>
          ))}
          {grupos.map((g, i) => i % cada === 0 && (
            <text key={g.key} x={x(i)} y={ALTO - 7} textAnchor="middle" fontSize="11" fill="#596371">{g.label}</text>
          ))}
          {activo !== null && (tipo === 'lineas'
            ? <line x1={x(activo)} x2={x(activo)} y1={MARGEN.arriba} y2={y(0)} stroke="#6f7985" />
            : <rect x={x(activo) - gw / 2} y={MARGEN.arriba} width={gw} height={ph} fill="#14181d" opacity="0.05" />)}

          {tipo === 'lineas'
            ? series.map(s => (
                <g key={s.label}>
                  <path d={s.data.map((v, i) => `${i ? 'L' : 'M'}${x(i)},${y(v)}`).join('')} fill="none" stroke={s.color} strokeWidth="2" strokeLinejoin="round" />
                  {s.data.map((v, i) => (i === activo || n === 1) && (
                    <circle key={i} cx={x(i)} cy={y(v)} r="4" fill={s.color} stroke="#fff" strokeWidth="2" />
                  ))}
                </g>
              ))
            : tipo === 'apiladas' ? grupos.map((g, i) => <g key={g.key}>{pila(i)}</g>)
            : series.map((s, si) => s.data.map((v, i) => v > 0 && <path key={`${si}-${i}`} d={columna(bx(i, si), v)} fill={s.color} />))}

          {grupos.map((g, i) => (
            <rect key={g.key} x={x(i) - gw / 2} y={0} width={gw} height={ALTO} fill="transparent" onMouseEnter={() => setActivo(i)} onClick={() => setActivo(i)} />
          ))}
        </svg>
      )}
      {activo !== null && grupos[activo] && (
        <div className="pointer-events-none absolute top-1 z-10 bg-white border border-slate-300 rounded shadow-lg px-2.5 py-2 text-xs w-44"
          style={x(activo) > W / 2 ? { right: W - x(activo) + 10 } : { left: x(activo) + 10 }}>
          <p className="font-medium text-slate-900 mb-1">{grupos[activo].titulo || grupos[activo].label}</p>
          {series.map(s => (
            <p key={s.label} className="flex items-center gap-1.5 text-slate-600">
              <span className="w-2 h-2 rounded-sm shrink-0" style={{ background: s.color }} />{s.label}
              <span className="ml-auto font-mono text-slate-900">{formato(s.data[activo] || 0)}</span>
            </p>
          ))}
          {tipo === 'apiladas' && series.length > 1 && (
            <p className="flex mt-1 pt-1 border-t border-slate-200 text-slate-600">Total<span className="ml-auto font-mono text-slate-900">{formato(series.reduce((t, s) => t + (s.data[activo] || 0), 0))}</span></p>
          )}
        </div>
      )}
    </div>
  );
}

/* Leyenda con el total de cada serie */
export function Leyenda({ items }) {
  return (
    <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-600">
      {items.map(i => (
        <span key={i.label} className="inline-flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-sm shrink-0" style={{ background: i.color }} />{i.label}
          <span className="font-mono text-slate-900">{i.total}</span>
        </span>
      ))}
    </div>
  );
}
