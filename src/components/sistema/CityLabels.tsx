import { forwardRef } from 'react';
import { CITIES } from '@/data/cities';

interface Props {
  active: number | null;
  onHover: (i: number | null) => void;
  onPick: (i: number) => void;
}

/**
 * I nomi delle città sull'anello: pulsanti veri sopra la polvere, così si toccano, si raggiungono col Tab
 * e un lettore di schermo li legge. Dove stanno lo scrive la scena a ogni fotogramma (Experience).
 */
const CityLabels = forwardRef<HTMLUListElement, Props>(function CityLabels({ active, onHover, onPick }, ref) {
  return (
    <ul ref={ref} className={active === null ? 'cities' : 'cities has-on'} aria-label="Dove sono i brand con cui ho lavorato">
      {CITIES.map((c, i) => (
        <li key={c.name} className="city">
          <button
            type="button"
            className={active === i ? 't-action on' : 't-action'}
            aria-pressed={active === i}
            aria-controls="city-info"
            onClick={() => onPick(i)}
            onPointerEnter={(e) => { if (e.pointerType === 'mouse') onHover(i); }}
            onPointerLeave={(e) => { if (e.pointerType === 'mouse') onHover(null); }}
          >
            <span>{c.name}</span>
          </button>
        </li>
      ))}
    </ul>
  );
});

export default CityLabels;
