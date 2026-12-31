import { useEffect, useRef, type CSSProperties } from 'react';
import type { ProcessFigure } from '@/data/projects';
import { useSideWheel } from '@/hooks/useSideWheel';
import { altOf, thumbOf } from '@/lib/mediaSphere';
import { ratioOfUrl } from '@/lib/mosaic';

/** Quanto deve correre un dito perché sia una pagina girata e non un tocco. */
const SWIPE = 36;

/**
 * Un documento aperto in grande. Un clic sulla pagina passa alla successiva, come sfogliando; col dito si trascina di lato.
 * Fuori dalla pagina, o con Torna al progetto, si torna alla scheda.
 */
export default function BookView({ fig, pages, page, full, onPage, onClose }: {
  fig: ProcessFigure;
  pages: string[];
  page: number;
  full: number;
  onPage: (i: number) => void;
  onClose: () => void;
}) {
  const n = pages.length;
  // le foto hanno ognuna la sua forma, e il nome di chi le ha scattate le segue anche in grande
  const photos = fig.label === 'Foto';
  const ratio = (photos ? ratioOfUrl(pages[page]) : undefined) ?? fig.ratio ?? 16 / 9;
  const go = (d: number) => onPage((page + d + n) % n);
  const from = useRef<number | null>(null);
  const swiped = useRef(false);
  const viewRef = useRef<HTMLDivElement>(null);
  useSideWheel(viewRef, go);

  // le due pagine accanto si preparano prima: girare non deve mai aspettare
  useEffect(() => {
    [1, -1].forEach((d) => { new Image().src = thumbOf(pages[(page + d + n) % n], full); });
  }, [page, pages, n, full]);

  const outside = (e: { target: EventTarget; currentTarget: EventTarget }) => { if (e.target === e.currentTarget && !swiped.current) onClose(); };
  return (
    <div ref={viewRef} className="d-view" role="group" aria-label={`${fig.caption}, ${photos ? 'foto' : 'pagina'} ${page + 1} di ${n}`}>
      <div className="d-view-back" onClick={onClose} aria-hidden="true" />
      <button type="button" className="send t-action d-view-close" autoFocus onClick={onClose}>
        Torna al progetto
      </button>
      <figure
        className="d-view-media d-view-book"
        onClick={outside}
        onPointerDown={(e) => { from.current = e.clientX; swiped.current = false; }}
        onPointerUp={(e) => {
          const dx = from.current === null ? 0 : e.clientX - from.current;
          from.current = null;
          if (Math.abs(dx) > SWIPE) { swiped.current = true; go(dx < 0 ? 1 : -1); }
        }}
      >
        {/* la miniatura fa da fondo: se il file grande tarda, la pagina è già lì, solo meno nitida */}
        <img
          src={thumbOf(pages[page], full)}
          alt={photos ? altOf(pages[page], fig.caption) : `${fig.caption}, pagina ${page + 1}`}
          draggable={false}
          style={{ '--r': ratio, aspectRatio: String(ratio), backgroundImage: `url("${thumbOf(pages[page], 960)}")` } as CSSProperties}
          onClick={() => { if (!swiped.current) go(1); }}
        />
      </figure>
      <div className="d-view-bar t-ui" onClick={outside}>
        <span aria-live="polite">
          {page + 1}/{n}{photos && <span className="d-credit">{fig.caption}</span>}
        </span>
        <div className="d-actions">
          <button type="button" onClick={() => go(-1)}>Precedente</button>
          <button type="button" onClick={() => go(1)}>Successiva</button>
        </div>
      </div>
    </div>
  );
}
