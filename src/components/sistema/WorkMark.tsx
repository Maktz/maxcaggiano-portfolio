import Kern from './Kern';
import type { CSSProperties } from 'react';
import { MARKS } from '@/data/marks';
import type { WorkEntry } from '@/data/sistema';
import { slugOf } from '@/lib/projectPath';

/**
 * Chi è il lavoro davanti. Sopra una grafica che si presenta da sola va il nome, piccolo come una didascalia:
 * un marchio grande la coprirebbe. Il marchio, piatto e in una tinta sola, resta per le foto che non dicono di chi sono.
 */
export default function WorkMark({ work, tall }: { work: WorkEntry; tall: boolean }) {
  const mark = MARKS[slugOf(work.title)];
  if (!mark || work.shots?.[tall ? 'tall' : 'wide'].named) return <p className="w-name t-display"><Kern>{work.title}</Kern></p>;
  const [, , w, h] = mark.box;
  // un logo largo e uno alto devono pesare uguale: si pareggia l'area, non l'altezza
  const size = Math.min(150, Math.sqrt((26000 * h) / w));
  return (
    <svg className="w-mark" viewBox={mark.box.join(' ')} role="img" aria-label={work.title} style={{ '--mh': `${size.toFixed(1)}px`, aspectRatio: `${w} / ${h}` } as CSSProperties}>
      {mark.parts.map((p, i) => <path key={i} d={p.d} />)}
    </svg>
  );
}
