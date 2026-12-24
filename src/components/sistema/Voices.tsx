import { useEffect, useRef, type MouseEvent, type PointerEvent } from 'react';
import { VOICES, type Voice } from '@/data/press';
import { reducedMotion } from '@/lib/motionPreference';
import { stripHeight } from '@/lib/scene/journey';
import { viewportSize } from '@/lib/viewport';

/** Pixel al secondo: si legge una didascalia prima che esca. */
const DRIFT = 26;
/** Millisecondi fermi all'arrivo: la prima foto si guarda intera. */
const REST = 2600;
/** Oltre questo spostamento è un trascinamento, e al rilascio il link non si apre. */
const GRAB = 6;

function Card({ v, copy }: { v: Voice; copy: boolean }) {
  return (
    <li className={v.media ? undefined : 'vo-quote'} style={v.ratio ? { width: `calc(var(--vh) * ${v.ratio.toFixed(3)})` } : undefined}>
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
 * Interviste, servizi e docenze in una striscia sola che scorre piano da sé. Il cursore sopra la ferma, il mouse la trascina,
 * il dito la muove come ogni cosa che si scorre di lato. È scritta due volte: arrivata in fondo alla prima copia ricomincia senza salti.
 */
export default function Voices() {
  const box = useRef<HTMLDivElement>(null);
  const hold = useRef(false);
  const drag = useRef<{ id: number; x: number; from: number; moved: boolean } | null>(null);
  const moved = useRef(false);

  useEffect(() => {
    const el = box.current;
    if (!el) return undefined;
    const size = () => el.style.setProperty('--vh', `${stripHeight(...viewportSize())}px`);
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
  }, []);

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
      <ul aria-label="Interviste e docenze">{VOICES.map((v) => <Card key={v.href + v.top} v={v} copy={false} />)}</ul>
      <ul aria-hidden="true">{VOICES.map((v) => <Card key={v.href + v.top} v={v} copy />)}</ul>
    </div>
  );
}
