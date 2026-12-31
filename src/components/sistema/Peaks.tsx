import { forwardRef, type MouseEvent } from 'react';
import { SUMMITS } from '@/data/summits';
import Odometer from './Odometer';

interface Props {
  /** si è davanti alla carta: le quote girano mentre le cime crescono */
  on: boolean;
  onLift: (i: number) => void;
  onOpen: (path: string) => void;
}

/**
 * I nomi delle cime sulla carta, con la quota: quante persone sono venute. Sono link veri sopra la polvere, uno per scheda.
 * Dove stanno lo scrive la scena a ogni fotogramma (Experience), perché la terra sotto si muove.
 */
const Peaks = forwardRef<HTMLUListElement, Props>(function Peaks({ on, onLift, onOpen }, ref) {
  const open = (path: string) => (e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    onOpen(path);
  };
  return (
    <ul ref={ref} className="peaks" aria-label="Quante persone sono venute">
      {SUMMITS.map((s, i) => {
        const path = `/lavori/${s.slug}`;
        const said = `${s.over ? 'oltre ' : ''}${s.people}`;
        return (
          <li key={s.slug} className="peak">
            <a href={path} data-hang={1 + i * 3} onClick={open(path)} onPointerEnter={() => onLift(i)} onFocus={() => onLift(i)}>
              <span className="t-lead">{s.name}</span>
              <span className="t-ui">{on ? <Odometer value={said} /> : said}<span className="peak-who"> persone</span></span>
            </a>
          </li>
        );
      })}
    </ul>
  );
});

export default Peaks;
