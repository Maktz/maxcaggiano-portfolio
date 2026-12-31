import type { ProcessFigure } from '@/data/projects';
import { photoRows, ratioOfUrl } from '@/lib/mosaic';
import { altOf, thumbOf } from '@/lib/mediaSphere';
import Still from './Still';

/**
 * Le foto di chi c'era: tutte insieme, intere, con il nome di chi le ha scattate. Non si sfogliano come un documento,
 * perché una folla si guarda tutta in una volta. Un clic apre in grande quella scelta, e da lì si passa alle altre.
 */
export default function PhotosFigure({ fig, photos, onOpen }: { fig: ProcessFigure; photos: string[]; onOpen: (i: number) => void }) {
  const ratios = photos.map((u) => ratioOfUrl(u) ?? 1);
  return (
    <figure className="d-fig d-photos">
      {photoRows(ratios).map((row) => (
        <div key={row[0]} className="d-photo-row" style={{ gridTemplateColumns: row.map((i) => `${(ratios[i] * 100).toFixed(2)}fr`).join(' ') }}>
          {row.map((i) => (
            <button key={photos[i]} type="button" className="d-photo" onClick={() => onOpen(i)} aria-label={`Apri in grande la foto ${i + 1} di ${photos.length}: ${altOf(photos[i], fig.caption)}`}>
              <Still src={thumbOf(photos[i], row.length > 1 ? 720 : 1200)} alt="" loading="lazy" decoding="async" draggable={false} style={{ aspectRatio: String(ratios[i]) }} />
            </button>
          ))}
        </div>
      ))}
      <figcaption className="t-ui">{fig.caption}</figcaption>
    </figure>
  );
}
