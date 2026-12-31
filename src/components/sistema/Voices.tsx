import Kern from './Kern';
import { useEffect, useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent } from 'react';
import { ArrowLeft, ArrowRight, Pause, Play } from 'lucide-react';
import type { Voice } from '@/data/press';
import { SLOW, ease, sayPace, wrap } from '@/lib/drift';
import { reducedMotion } from '@/lib/motionPreference';
import { stripHeight } from '@/lib/scene/journey';
import { viewportSize } from '@/lib/viewport';
import Still from './Still';

/** Pixel al secondo: si legge una didascalia prima che esca. */
const DRIFT = 40;
/** Millisecondi prima di partire: abbastanza da vedere il titolo, non tanti da farla credere ferma. */
const REST = 700;
/** Quanto dura il passo da una voce all'altra con le frecce. */
const STEP_MS = 760;
/** La spinta massima di un lancio col mouse, in pixel al secondo. */
const FLING = 2600;
/** Oltre questo spostamento è un trascinamento, e al rilascio il link non si apre. */
const GRAB = 6;

/** L'altezza di una voce è una frazione della striscia: da lì vengono foto, cartello e larghezza. */
const sized = (v: Voice): CSSProperties | undefined => {
  if (!v.ratio && !v.scale) return undefined;
  return { '--h': `calc(var(--vh) * ${v.scale ?? 1})`, ...(v.ratio ? { width: `calc(var(--h) * ${v.ratio.toFixed(3)})` } : {}) } as CSSProperties;
};

function Card({ v, copy, near }: { v: Voice; copy: boolean; near: boolean }) {
  // una foto che non porta da nessuna parte: si guarda e basta
  if (!v.href && v.media) {
    return (
      <li style={sized(v)}>
        <figure className="vo-shot">
          <Still src={near ? v.media.src : undefined} alt={copy ? '' : v.media.alt} decoding="async" draggable={false} />
          <figcaption className="t-ui"><span>{v.top}</span><span>{v.text}</span></figcaption>
        </figure>
      </li>
    );
  }
  // senza foto e senza pagina da aprire: resta un cartello, con lo stesso peso degli altri
  if (!v.href) {
    return (
      <li className="vo-quote" style={sized(v)}>
        <div><p className="vo-sign"><Kern>{v.text}</Kern></p><span className="t-ui"><span>{v.top}</span></span></div>
      </li>
    );
  }
  return (
    <li className={v.media ? undefined : 'vo-quote'} style={sized(v)}>
      <a href={v.href} target="_blank" rel="noreferrer" draggable={false} tabIndex={copy ? -1 : undefined}>
        {v.media
          ? <Still src={near ? v.media.src : undefined} alt={v.media.alt} decoding="async" draggable={false} />
          : <blockquote cite={v.href}>«<Kern>{v.text}</Kern>»</blockquote>}
        <span className="t-ui">{v.media ? <><span>{v.top}</span><span>{v.text}</span></> : <span>{v.top}</span>}</span>
      </a>
    </li>
  );
}

/** Tutto quello che cambia fra un fotogramma e l'altro: non passa dallo stato, o ridisegnerebbe la striscia. */
interface Motion {
  /** pixel al secondo, con il segno */
  v: number;
  /** il verso: lo decide l'ultimo gesto */
  dir: 1 | -1;
  over: boolean;
  /** ferma perché qualcuno la sta usando in un altro modo: il dito che scorre, il tasto Tab */
  held: boolean;
  still: boolean;
  glide: { from: number; to: number; at: number } | null;
  since: number;
}

/**
 * Una striscia di interviste, o di docenze, che scorre piano da sé e non si ferma mai da sola. Sotto il cursore rallenta;
 * il mouse la trascina e la lancia, e lei prosegue da quella parte; le frecce vanno alla voce accanto; un tasto la ferma.
 * Il dito la muove come ogni cosa che si scorre di lato. È scritta più volte: arrivata in fondo a una copia ricomincia senza salti.
 * Se è corta ne servono tre, altrimenti su uno schermo largo la seconda copia finirebbe prima del bordo.
 * `near`: le foto si scaricano solo quando ci si avvicina, come quelle della nuvola (PhotoCloud).
 */
export default function Voices({ items, label, near, copies = 2 }: { items: Voice[]; label: string; near: boolean; copies?: number }) {
  const box = useRef<HTMLDivElement>(null);
  const [still, setStill] = useState(reducedMotion);
  const m = useRef<Motion>({ v: 0, dir: 1, over: false, held: false, still, glide: null, since: 0 });
  m.current.still = still;
  const drag = useRef<{ id: number; x: number; from: number; moved: boolean; at: number; last: number; v: number } | null>(null);
  const moved = useRef(false);
  const lap = () => {
    const [a, b] = (box.current?.children ?? []) as unknown as HTMLElement[];
    return b ? b.offsetLeft - a.offsetLeft : 0;
  };

  useEffect(() => {
    const el = box.current;
    if (!el) return undefined;
    const size = () => el.style.setProperty('--vh', `${stripHeight(...viewportSize())}px`);
    size();
    addEventListener('resize', size);
    let raf = 0;
    let last = performance.now();
    let x = 0;
    const s = m.current;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      // lontano da questa tappa sta ferma, e il dito che l'aveva presa la lascia: tornando riparte
      if (!el.closest('.sb')?.classList.contains('on')) { s.since = now; s.v = 0; s.held = false; s.glide = null; x = el.scrollLeft; return; }
      if (drag.current) { x = el.scrollLeft; return; }
      if (s.glide) {
        const k = Math.min(1, (now - s.glide.at) / (reducedMotion ? 1 : STEP_MS));
        x = s.glide.from + (s.glide.to - s.glide.from) * (1 - (1 - k) ** 4);
        el.scrollLeft = x;
        if (k < 1) return;
        s.glide = null;
        s.v = 0;
        s.since = now;
        return;
      }
      const want = s.still || s.held || now - s.since < REST ? 0 : DRIFT * s.dir * (s.over ? SLOW : 1);
      s.v = ease(s.v, want, dt);
      sayPace(Math.min(1, Math.abs(s.v) / DRIFT));
      if (!want && Math.abs(s.v) < 1) { s.v = 0; x = el.scrollLeft; return; }
      x = wrap(x + s.v * dt, lap());
      // il browser arrotonda lo scorrimento: la posizione vera si tiene a parte, altrimenti a questa velocità non partirebbe
      el.scrollLeft = x;
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); removeEventListener('resize', size); };
  }, []);

  /** Alla voce accanto. Premuta due volte in fretta ne passa due: si parte da dove si sta andando, non da dove si è. */
  const go = (d: 1 | -1) => {
    const el = box.current;
    if (!el) return;
    const turn = lap();
    const pad = parseFloat(getComputedStyle(el).paddingLeft);
    const starts = [...el.querySelectorAll<HTMLElement>('li')].map((li) => li.offsetLeft - pad);
    let from = wrap(el.scrollLeft, turn), at = m.current.glide?.to ?? from;
    if (m.current.glide) at = wrap(at, turn);
    // all'indietro dalla prima voce: si riparte dalla sua copia, che si vede uguale
    if (d < 0 && Math.min(from, at) < pad) { from += turn; at += turn; }
    if (at < from && d > 0) at = from;
    const to = d > 0 ? starts.find((x) => x > at + 8) : starts.filter((x) => x < at - 8).pop();
    if (to === undefined) return;
    m.current.dir = d;
    m.current.glide = { from, to, at: performance.now() };
  };

  const down = (e: PointerEvent<HTMLDivElement>) => {
    moved.current = false;
    // il dito scorre da solo, e finché si resta qui comanda lui
    if (e.pointerType !== 'mouse') { m.current.held = true; m.current.glide = null; return; }
    if (e.button === 0) drag.current = { id: e.pointerId, x: e.clientX, from: e.currentTarget.scrollLeft, moved: false, at: e.timeStamp, last: e.clientX, v: 0 };
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x;
    if (!d.moved && Math.abs(dx) < GRAB) return;
    if (!d.moved) { d.moved = moved.current = true; m.current.glide = null; e.currentTarget.setPointerCapture(d.id); }
    const dt = Math.max(1, e.timeStamp - d.at) / 1000;
    d.v += ((d.last - e.clientX) / dt - d.v) * 0.4;
    d.at = e.timeStamp;
    d.last = e.clientX;
    e.currentTarget.scrollLeft = wrap(d.from - dx, lap());
  };
  const up = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    drag.current = null;
    if (!d?.moved) return;
    // fermo in mano prima di lasciarla: resta dov'è e riprende il suo passo
    const v = e.timeStamp - d.at > 90 || reducedMotion ? 0 : Math.max(-FLING, Math.min(FLING, d.v));
    m.current.v = v;
    if (Math.abs(v) > 60) m.current.dir = v > 0 ? 1 : -1;
  };

  return (
    <div className="vo-wrap">
      <div className="vo-go" role="group" aria-label={`Comandi: ${label}`}>
        <button type="button" onClick={() => go(-1)} aria-label="Precedente"><ArrowLeft aria-hidden="true" /></button>
        <button type="button" onClick={() => setStill((v) => !v)} aria-label={still ? 'Fai scorrere' : 'Ferma'}>{still ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}</button>
        <button type="button" onClick={() => go(1)} aria-label="Successivo"><ArrowRight aria-hidden="true" /></button>
      </div>
      <div
        ref={box}
        className="vo"
        onPointerEnter={(e) => { if (e.pointerType === 'mouse') m.current.over = true; }}
        onPointerLeave={(e) => { if (e.pointerType === 'mouse') m.current.over = false; }}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onFocus={(e) => { if (e.target.matches(':focus-visible')) m.current.held = true; }}
        onBlur={() => { m.current.held = false; }}
        onClickCapture={(e: MouseEvent) => { if (moved.current) { e.preventDefault(); e.stopPropagation(); moved.current = false; } }}
      >
        {Array.from({ length: copies }, (_, n) => (
          <ul key={n} aria-label={n ? undefined : label} aria-hidden={n ? true : undefined}>
            {items.map((v) => <Card key={v.top + v.text} v={v} copy={n > 0} near={near} />)}
          </ul>
        ))}
      </div>
    </div>
  );
}
