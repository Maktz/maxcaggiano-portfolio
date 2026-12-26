import { useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';
import type { ProcessFigure } from '@/data/projects';
import { thumbOf } from '@/lib/mediaSphere';

/**
 * Un documento da sfogliare dentro il racconto: un brand book si capisce girandone le pagine, non guardandone una.
 * Con il mouse le pagine seguono il cursore da un lato all'altro, col dito scorrono: è la stessa fila, che si sposta.
 * Un clic apre in grande la pagina che si sta guardando.
 */
export default function BookFigure({ fig, pages, onOpen }: { fig: ProcessFigure; pages: string[]; onOpen: (page: number) => void }) {
  const stripRef = useRef<HTMLDivElement>(null);
  const [page, setPage] = useState(0);
  // le pagine si scaricano man mano; con il mouse sopra servono tutte subito, o sfogliando si vedrebbero buchi
  const [eager, setEager] = useState(false);

  const show = (i: number) => {
    const el = stripRef.current;
    const to = Math.max(0, Math.min(pages.length - 1, i));
    el?.scrollTo({ left: to * el.clientWidth, behavior: 'instant' });
  };
  const follow = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse') return;
    const r = e.currentTarget.getBoundingClientRect();
    show(Math.floor(((e.clientX - r.left) / r.width) * pages.length));
  };
  // le frecce girano le pagine: non devono arrivare alla scheda, dove cambiano progetto
  const onKey = (e: KeyboardEvent) => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    e.stopPropagation();
    setEager(true);
    show(page + d);
  };

  return (
    <figure className={fig.label === 'Archivio' ? 'd-fig d-book past' : 'd-fig d-book'} onKeyDown={onKey}>
      {fig.label && <span className="d-fig-kind t-ui">{fig.label}</span>}
      <div className="d-book-view" onPointerEnter={(e) => { if (e.pointerType === 'mouse') setEager(true); }} onPointerMove={follow} onClick={() => onOpen(page)}>
        <div
          ref={stripRef}
          className="d-book-strip"
          tabIndex={0}
          role="group"
          aria-label={`${fig.label || fig.caption}: ${pages.length} pagine, si sfogliano con le frecce`}
          onScroll={(e) => setPage(Math.round(e.currentTarget.scrollLeft / Math.max(1, e.currentTarget.clientWidth)))}
        >
          {pages.map((url, i) => (
            <img key={url} src={thumbOf(url, 960)} alt={i ? '' : fig.caption} loading={eager || i < 2 ? 'eager' : 'lazy'} decoding="async" draggable={false} style={fig.ratio ? { aspectRatio: String(fig.ratio) } : undefined} />
          ))}
        </div>
      </div>
      <span className="d-book-line" style={{ '--at': `${((page + 1) / pages.length) * 100}%` } as CSSProperties} aria-hidden="true" />
      <figcaption className="t-ui">
        <span>{fig.caption}</span>
        <button type="button" className="d-book-go" onClick={() => onOpen(page)}>
          Sfoglia, {page + 1}/{pages.length}
        </button>
      </figcaption>
    </figure>
  );
}
