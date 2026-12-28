import { useEffect, useRef, type CSSProperties, type MouseEvent, type PointerEvent } from 'react';
import type { Voice } from '@/data/press';
import { reducedMotion } from '@/lib/motionPreference';
import { photoHeight, stripHeight } from '@/lib/scene/journey';
import { viewportSize } from '@/lib/viewport';

/** Pixel al secondo: si legge una didascalia prima che esca. */
const DRIFT = 26;
/** Millisecondi fermi all'arrivo: la prima foto si guarda intera. */
const REST = 2600;
/** Oltre questo spostamento è un trascinamento, e al rilascio il link non si apre. */
const GRAB = 6;

/** L'altezza di una voce è una frazione della striscia: da lì vengono foto, cartello e larghezza. */
const sized = (v: Voice): CSSProperties | undefined => {
  if (!v.ratio && !v.scale) return undefined;
  return { '--h': `calc(var(--vh) * ${v.scale ?? 1})`, ...(v.ratio ? { width: `calc(var(--h) * ${v.ratio.toFixed(3)})` } : {}) } as CSSProperties;
};

function Card({ v, copy }: { v: Voice; copy: boolean }) {
  // una foto che non porta da nessuna parte: si guarda e basta
  if (!v.href && v.media) {
    return (
      <li style={sized(v)}>
        <figure className="vo-shot">
          <img src={v.media.src} alt={copy ? '' : v.media.alt} loading="lazy" draggable={false} />
          <figcaption className="t-ui"><span>{v.top}</span><span>{v.text}</span></figcaption>
        </figure>
      </li>
    );
  }
  // senza foto e senza pagina da aprire: resta un cartello, con lo stesso peso degli altri
  if (!v.href) {
    return (
      <li className="vo-quote" style={sized(v)}>
        <div><p className="vo-sign">{v.text}</p><span className="t-ui"><span>{v.top}</span></span></div>
      </li>
    );
  }
  return (
    <li className={v.media ? undefined : 'vo-quote'} style={sized(v)}>
      <a href={v.href} target="_blank" rel="noreferrer" draggable={false} tabIndex={copy ? -1 : undefined}>
        {v.media
          ? <img src={v.media.src} alt={v.media.alt} loading="lazy" draggable={false} />
          : <blockquote cite={v.href}>«{v.text}»</blockquote>}
        <span className="t-ui">{v.media ? <><span>{v.top}</span><span>{v.text}</span></> : <span>{v.top}</span>}</span>
      </a>
    </li>
  );
}

/**
 * Una striscia di interviste, o di docenze, che scorre piano da sé. Il cursore sopra la ferma, il mouse la trascina,
 * il dito la muove come ogni cosa che si scorre di lato. È scritta più volte: arrivata in fondo alla prima copia ricomincia senza salti.
 * Se è corta ne servono tre, altrimenti su uno schermo largo la seconda copia finirebbe prima del bordo.
 */
export default function Voices({ items, label, copies = 2, photos = false }: { items: Voice[]; label: string; copies?: number; /** foto da guardare, non anteprime: la striscia è più alta */ photos?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const hold = useRef(false);
  const drag = useRef<{ id: number; x: number; from: number; moved: boolean } | null>(null);
  const moved = useRef(false);

  useEffect(() => {
    const el = box.current;
    if (!el) return undefined;
    const size = () => el.style.setProperty('--vh', `${(photos ? photoHeight : stripHeight)(...viewportSize())}px`);
    size();
    addEventListener('resize', size);
    let raf = 0;
    let last = performance.now();
    let x = 0;
    let since = 0;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      // ferma finché la tappa non è a fuoco, e mentre qualcuno la guarda da vicino
      if (!el.closest('.sb')?.classList.contains('on')) since = now;
      if (hold.current || drag.current || now - since < REST) { x = el.scrollLeft; return; }
      const [a, b] = el.children as unknown as HTMLElement[];
      const lap = b.offsetLeft - a.offsetLeft;
      x += DRIFT * dt;
      if (x >= lap) x -= lap;
      // il browser arrotonda lo scorrimento: la posizione vera si tiene a parte, altrimenti a questa velocità non partirebbe
      el.scrollLeft = x;
    };
    if (!reducedMotion) raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); removeEventListener('resize', size); };
  }, [photos]);

  const down = (e: PointerEvent<HTMLDivElement>) => {
    moved.current = false;
    // il dito scorre da solo, e da lì in poi comanda lui
    if (e.pointerType !== 'mouse') { hold.current = true; return; }
    if (e.button === 0) drag.current = { id: e.pointerId, x: e.clientX, from: e.currentTarget.scrollLeft, moved: false };
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x;
    if (!d.moved && Math.abs(dx) < GRAB) return;
    if (!d.moved) { d.moved = moved.current = true; e.currentTarget.setPointerCapture(d.id); }
    e.currentTarget.scrollLeft = d.from - dx;
  };
  const up = () => { drag.current = null; };

  return (
    <div
      ref={box}
      className="vo"
      onPointerEnter={(e) => { if (e.pointerType === 'mouse') hold.current = true; }}
      onPointerLeave={(e) => { if (e.pointerType === 'mouse') { hold.current = false; up(); } }}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onFocus={(e) => { if (e.target.matches(':focus-visible')) hold.current = true; }}
      onBlur={() => { hold.current = false; }}
      onClickCapture={(e: MouseEvent) => { if (moved.current) { e.preventDefault(); e.stopPropagation(); moved.current = false; } }}
    >
      {Array.from({ length: copies }, (_, n) => (
        <ul key={n} aria-label={n ? undefined : label} aria-hidden={n ? true : undefined}>
          {items.map((v) => <Card key={v.top + v.text} v={v} copy={n > 0} />)}
        </ul>
      ))}
    </div>
  );
}
