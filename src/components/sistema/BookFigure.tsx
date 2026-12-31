import { useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import type { ProcessFigure } from '@/data/projects';
import { useSideWheel } from '@/hooks/useSideWheel';
import { thumbOf } from '@/lib/mediaSphere';
import { reducedMotion } from '@/lib/motionPreference';
import FigureKind from './FigureKind';
import Still from './Still';

/** Quanto deve correre il mouse perché sia una pagina girata e non un clic. */
const DRAG = 36;

/**
 * Un documento da sfogliare dentro il racconto: un brand book si capisce girandone le pagine, non guardandone una.
 * Le pagine girano solo se lo chiede chi guarda: con le due frecce, da tastiera, col trackpad, o trascinando la fila
 * con il dito o con il mouse. Prima seguivano il cursore, e scorrevano da sole mentre si passava sopra per leggere il resto.
 * Un clic apre in grande la pagina che si sta guardando.
 */
export default function BookFigure({ fig, pages, onOpen }: { fig: ProcessFigure; pages: string[]; onOpen: (page: number) => void }) {
  const viewRef = useRef<HTMLDivElement>(null);
  const stripRef = useRef<HTMLDivElement>(null);
  const from = useRef<number | null>(null);
  const dragged = useRef(false);
  const [page, setPage] = useState(0);
  // la pagina verso cui si sta andando: due clic veloci sulla freccia ne girano due, anche se la prima è ancora in viaggio
  const target = useRef({ page: 0, at: 0 });
  // le prime due pagine arrivano quando il documento si avvicina (lib/ahead.ts); quando si comincia a sfogliare servono tutte, o si vedrebbero buchi
  const [eager, setEager] = useState(false);

  const turn = (d: number) => {
    const el = stripRef.current;
    if (!el) return;
    setEager(true);
    const now = performance.now();
    const from = now - target.current.at < 450 ? target.current.page : page;
    target.current = { page: Math.max(0, Math.min(pages.length - 1, from + d)), at: now };
    el.scrollTo({ left: target.current.page * el.clientWidth, behavior: reducedMotion ? 'instant' : 'smooth' });
  };
  useSideWheel(viewRef, turn);

  // le frecce girano le pagine: non devono arrivare alla scheda, dove cambiano progetto
  const onKey = (e: KeyboardEvent) => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    e.stopPropagation();
    turn(d);
  };

  return (
    <figure className={fig.label === 'Archivio' ? 'd-fig d-book past' : 'd-fig d-book'} onKeyDown={onKey}>
      <FigureKind of={fig} />
      <div
        ref={viewRef}
        className="d-book-view"
        onPointerEnter={(e) => { if (e.pointerType === 'mouse') setEager(true); }}
        onPointerDown={(e) => {
          dragged.current = false;
          // il dito trascina già la fila da solo
          if (e.pointerType !== 'mouse' || e.button !== 0) return;
          from.current = e.clientX;
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerUp={(e) => {
          const dx = from.current === null ? 0 : e.clientX - from.current;
          from.current = null;
          if (Math.abs(dx) > DRAG) { dragged.current = true; turn(dx < 0 ? 1 : -1); }
        }}
        onPointerCancel={() => { from.current = null; }}
        onClick={() => { if (!dragged.current) onOpen(page); }}
      >
        <div
          ref={stripRef}
          className="d-book-strip"
          tabIndex={0}
          role="group"
          aria-label={`${fig.label || fig.caption}: ${pages.length} pagine, si sfogliano con le frecce`}
          onScroll={(e) => setPage(Math.round(e.currentTarget.scrollLeft / Math.max(1, e.currentTarget.clientWidth)))}
        >
          {pages.map((url, i) => (
            <Still key={url} src={thumbOf(url, 960)} alt={i ? '' : fig.caption} loading={eager ? 'eager' : 'lazy'} decoding="async" draggable={false} style={fig.ratio ? { aspectRatio: String(fig.ratio) } : undefined} />
          ))}
        </div>
      </div>
      <span className="d-book-line" style={{ '--at': `${((page + 1) / pages.length) * 100}%` } as CSSProperties} aria-hidden="true" />
      <figcaption className="t-ui">
        <span>{fig.caption}</span>
        <span className="d-book-nav">
          <button type="button" onClick={() => turn(-1)} disabled={page === 0} aria-label="Pagina precedente"><ArrowLeft aria-hidden="true" /></button>
          <button type="button" className="d-book-go" onClick={() => onOpen(page)} aria-label={`Apri in grande la pagina ${page + 1} di ${pages.length}`}>{page + 1}/{pages.length}</button>
          <button type="button" onClick={() => turn(1)} disabled={page === pages.length - 1} aria-label="Pagina successiva"><ArrowRight aria-hidden="true" /></button>
        </span>
      </figcaption>
    </figure>
  );
}
