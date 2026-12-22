import { forwardRef, useRef, type CSSProperties, type KeyboardEvent } from 'react';
import type { Step } from '@/lib/scene/steps';

interface Props {
  steps: Step[];
  /** la tappa su cui si è */
  active: number;
  onGo: (i: number) => void;
}

/**
 * Il percorso, in basso: una tappa per ogni sosta del viaggio, a distanza uguale. La linea si riempie mentre si scorre
 * e il granello in testa si posa sulla tappa. Sopra c'è scritto dove si è; passando sulle altre, dove portano.
 * Col Tab si entra una volta sola, sulla tappa attuale; con le frecce si passa da una all'altra.
 */
const RouteBar = forwardRef<HTMLElement, Props>(function RouteBar({ steps, active, onGo }, fill) {
  const ref = useRef<HTMLOListElement>(null);
  const keys = (e: KeyboardEvent, i: number) => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    (ref.current?.children[i + d]?.firstElementChild as HTMLElement | null)?.focus();
  };
  return (
    <nav className="bar t-ui" aria-label="Percorso">
      <i ref={fill} aria-hidden="true" />
      <ol ref={ref} style={{ '--n': steps.length - 1 } as CSSProperties}>
        {steps.map((s, i) => (
          <li key={`${s.tag}${s.name}`} className={[s.first ? 'first' : '', i < active ? 'past' : '', i === active ? 'here' : ''].join(' ').trim() || undefined} style={{ '--i': i } as CSSProperties}>
            <button type="button" tabIndex={i === active ? 0 : -1} aria-current={i === active ? 'step' : undefined} aria-label={`${s.tag}: ${s.name}`} onClick={() => onGo(i)} onKeyDown={(e) => keys(e, i)}>
              <span className="bar-tag">{s.tag}</span>
              <span className="bar-name">{s.name}</span>
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
});

export default RouteBar;
