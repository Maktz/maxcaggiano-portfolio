import { useEffect, useMemo, useRef, useState } from 'react';
import { PHOTOS } from '@/data/photos';
import { SLOW, ease, sayPace } from '@/lib/drift';
import { fibonacciDirs, rotate, stepSpring, type Spring } from '@/lib/mediaSphere';
import { reducedMotion } from '@/lib/motionPreference';
import { isShort, photoHeight, stripHeight } from '@/lib/scene/journey';
import { ss } from '@/lib/scene/math';
import { viewportSize } from '@/lib/viewport';
import Still from './Still';

/** Radianti al secondo: la nuvola fa un giro in poco più di un minuto. */
const DRIFT = 0.09;
const GRAB = 6;

/**
 * Le foto di Max, tutte insieme: una nuvola che gira piano attorno alla nebulosa, come polvere più grossa.
 * Una nuvola e non una sfera: larga quanto lo schermo, e ogni foto ha la sua distanza dal centro, così si coprono a caso.
 * Il cursore la rallenta, e la gira trascinandola, come il dito; una foto scelta viene avanti intera, e la sua didascalia sta sempre nello stesso punto.
 * `near`: si scaricano solo quando ci si avvicina. Per il browser sono sempre a schermo, e prenderebbero la rete al primo lavoro.
 */
export default function PhotoCloud({ story, near }: { story: string; near: boolean }) {
  const stage = useRef<HTMLDivElement>(null);
  const cards = useRef<(HTMLButtonElement | null)[]>([]);
  const [front, setFront] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const pickRef = useRef<number | null>(null);
  pickRef.current = picked;
  const spin = useRef(0);
  const moved = useRef(false);
  /** Il posto di ogni foto: le prime dell'elenco davanti, a destra e a sinistra; il resto dietro. */
  const seats = useMemo(() => {
    const free = fibonacciDirs(PHOTOS.length).map((d, i) => ({ d, k: 0.74 + 0.26 * (((i * 7) % 5) / 4) }));
    free.sort((a, b) => b.d[2] - a.d[2]);
    return free;
  }, []);

  useEffect(() => {
    const el = stage.current;
    if (!el) return undefined;
    let raf = 0, last = performance.now(), W = 0, H = 0, tall = false, shown = -1;
    const yaw: Spring = { x: 0, v: 0 };
    const near = PHOTOS.map((): Spring => ({ x: 0, v: 0 }));
    const veil: Spring = { x: 0, v: 0 };
    const foot = el.nextElementSibling as HTMLElement | null;
    const size = () => {
      const [vw, vh] = viewportSize();
      // quello che resta tolti il testo e la didascalia: si misurano, perché a ogni larghezza vanno a capo in modo diverso
      const note = (foot?.offsetHeight ?? 0) + (vh > vw ? 16 : 24);
      el.style.height = `${isShort(vw, vh) ? stripHeight(vw, vh) - 24 : photoHeight(vw, vh, note)}px`;
      W = el.clientWidth;
      H = el.clientHeight;
      tall = H > W * 0.7;
      // con più foto ognuna si stringe: la nuvola resta piena, non diventa un muro
      const base = Math.min(H * 0.6, W * 0.42) * Math.min(1, Math.max(0.74, Math.sqrt(14 / PHOTOS.length)));
      cards.current.forEach((c, i) => {
        if (!c) return;
        const k = Math.sqrt(PHOTOS[i].ratio);
        c.style.width = `${base * k}px`;
        c.style.height = `${base / k}px`;
      });
    };
    size();
    const ro = new ResizeObserver(size);
    ro.observe(el);
    if (foot) ro.observe(foot);
    addEventListener('resize', size);
    let drag: { id: number; x: number; from: number } | null = null;
    let hover = false;
    // il passo, da 0 a 1: sotto il puntatore rallenta, con una foto scelta si ferma
    let pace = 0;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      // lontano da questa tappa non si calcola niente
      if (el.closest<HTMLElement>('.sb')?.style.visibility === 'hidden') return;
      const pick = pickRef.current;
      pace = ease(pace, reducedMotion || drag || pick !== null ? 0 : hover ? SLOW : 1, dt);
      spin.current += DRIFT * dt * pace;
      sayPace(pace);
      stepSpring(yaw, spin.current, 7, dt);
      stepSpring(veil, pick === null ? 0 : 1, 9, dt);
      let best = -2, who = 0;
      seats.forEach(({ d, k }, i) => {
        const c = cards.current[i];
        if (!c) return;
        const s = near[i];
        stepSpring(s, pick === i ? 1 : 0, 9, dt);
        const v = rotate(d, yaw.x, 0);
        if (v[2] > best) { best = v[2]; who = i; }
        const t = (v[2] + 1) / 2;
        const p = 2.6 / (2.6 - v[2] * k);
        const x = W / 2 + v[0] * k * W * (tall ? 0.36 : 0.4) * p;
        // mai sopra il titolo né sul testo: in altezza ogni foto resta nello spazio della nuvola
        const half = Math.min(H / 2, (c.offsetHeight * p * 0.86) / 2);
        const y = Math.min(H - half, Math.max(half, H / 2 - d[1] * k * H * 0.36 * p));
        // intera, dentro lo spazio della nuvola
        const fit = Math.min((H * 0.98) / c.offsetHeight, (W * (tall ? 0.88 : 0.7)) / c.offsetWidth);
        const g = s.x;
        c.style.transform = `translate3d(${(x + (W / 2 - x) * g).toFixed(1)}px,${(y + (H / 2 - y) * g).toFixed(1)}px,0) translate(-50%,-50%) scale(${(p * 0.86 + (fit - p * 0.86) * g).toFixed(4)})`;
        const far = 0.16 + 0.84 * ss(0.05, 0.75, t);
        c.style.opacity = (far * (1 - 0.8 * veil.x) + (1 - far * (1 - 0.8 * veil.x)) * g).toFixed(3);
        c.style.zIndex = String(g > 0.02 ? 2000 : Math.round(t * 1000));
        c.style.pointerEvents = t > 0.35 || g > 0.5 ? 'auto' : 'none';
      });
      const now_ = pick ?? who;
      if (now_ !== shown) { shown = now_; setFront(now_); }
    };
    raf = requestAnimationFrame(tick);

    const down = (e: PointerEvent) => { moved.current = false; drag = { id: e.pointerId, x: e.clientX, from: spin.current }; };
    const move = (e: PointerEvent) => {
      if (!drag || drag.id !== e.pointerId) return;
      const dx = e.clientX - drag.x;
      if (Math.abs(dx) > GRAB && !moved.current) { moved.current = true; setPicked(null); }
      if (moved.current) spin.current = drag.from + (dx / W) * 4;
    };
    const up = () => { drag = null; };
    const enter = (e: PointerEvent) => { if (e.pointerType === 'mouse') hover = true; };
    const leave = () => { hover = false; };
    // un clic fuori, Esc, o andare avanti: la foto torna al suo posto
    const off = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !(e.target as Element).closest?.('.pc-card')) setPicked(null);
    };
    const gone = () => { if (pickRef.current !== null) setPicked(null); };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointerover', enter);
    el.addEventListener('pointerleave', leave);
    addEventListener('pointermove', move);
    addEventListener('pointerup', up);
    addEventListener('pointercancel', up);
    addEventListener('click', off);
    addEventListener('keydown', off);
    addEventListener('scroll', gone, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      removeEventListener('resize', size);
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointerover', enter);
      el.removeEventListener('pointerleave', leave);
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', up);
      removeEventListener('pointercancel', up);
      removeEventListener('click', off);
      removeEventListener('keydown', off);
      removeEventListener('scroll', gone);
    };
  }, [seats]);

  const now = PHOTOS[front];
  return (
    <div className="pc">
      <div className="pc-stage" ref={stage} role="group" aria-label={`Le mie foto: ${PHOTOS.length} scatti`}>
        {PHOTOS.map((p, i) => (
          <button
            key={p.src}
            type="button"
            className="pc-card"
            ref={(c) => { cards.current[i] = c; }}
            aria-label={`${p.alt}. ${p.top}`}
            aria-pressed={picked === i}
            onClick={() => { if (!moved.current) setPicked(picked === i ? null : i); }}
          >
            {/* la versione grande arriva solo per la foto scelta */}
            <Still src={near ? `/storia/${p.src}-s.webp` : undefined} alt="" decoding="async" draggable={false} />
            {picked === i && <img src={`/storia/${p.src}.jpg`} alt="" decoding="async" draggable={false} />}
          </button>
        ))}
      </div>
      <div className="pc-foot">
        <p className="t-body">{story}</p>
        <p className="t-ui pc-cap"><span>{now.top}</span><span>{now.text}</span></p>
      </div>
    </div>
  );
}
