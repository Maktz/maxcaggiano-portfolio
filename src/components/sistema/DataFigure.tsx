import Kern from './Kern';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { DataRow, ProcessFigure } from '@/data/projects';
import { amountOf } from '@/lib/resultText';
import Odometer from './Odometer';

/**
 * I dati di un progetto, vivi: le cifre girano e le barre crescono quando entrano in vista. Prima erano immagini.
 * Le righe senza titolo sono cifre grandi; quelle che ne hanno uno in comune diventano barre, misurate sulla più lunga.
 */
export default function DataFigure({ fig, rows }: { fig: ProcessFigure; rows: DataRow[] }) {
  const big = rows.filter((r) => !r.group);
  const groups = [...new Set(rows.map((r) => r.group).filter((g): g is string => !!g))];
  return (
    <figure className="d-fig d-data">
      {big.length > 0 && (
        <div className={big.length > 1 ? 'dt-big two' : 'dt-big'}>
          {big.map((r) => (
            <p key={r.label}>
              <span className="dt-n"><Odometer value={r.value} /> </span>
              <span className="t-body">{r.label}</span>
            </p>
          ))}
        </div>
      )}
      {groups.map((g) => <Bars key={g} title={g} rows={rows.filter((r) => r.group === g)} />)}
      <figcaption className="t-ui">{fig.caption}</figcaption>
    </figure>
  );
}

function Bars({ title, rows }: { title: string; rows: DataRow[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setOn(true); io.disconnect(); } }, { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const top = Math.max(...rows.map((r) => amountOf(r.value)), 1e-6);
  return (
    <div ref={ref} className="dt-group" data-on={on || undefined}>
      <h4><Kern>{title}</Kern></h4>
      <dl className="t-body">
        {rows.map((r, i) => (
          <div key={r.label} style={{ '--w': amountOf(r.value) / top, '--i': i } as CSSProperties}>
            <dt>{r.label}</dt>
            <dd><i aria-hidden="true" /><Odometer value={r.value} /></dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
