import { useEffect, useImperativeHandle, useMemo, useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent, type Ref } from 'react';
import { Images, Send } from 'lucide-react';
import type { Project } from '@/data/projects';
import type { WorkEntry } from '@/data/sistema';
import { canLoop, runLoop } from '@/lib/loops';
import { altOf, posterOf } from '@/lib/mediaSphere';
import { duskOf, handOf, passage, travelOf } from '@/lib/passage';
import { pathOf } from '@/lib/projectPath';
import { cutSrc, placeCut, reelOf, topLight, type ReelCut } from '@/lib/reels';
import { ss } from '@/lib/scene/math';

/** A ogni fotogramma la scena dice quali due voci sono in vista e a che punto è il passaggio fra l'una e l'altra. */
export interface ReelsHandle {
  /** restituisce se in cima il reel è chiaro */
  tick: (slide: { a: number; b: number; p: number }) => boolean;
}

interface Props {
  handle: Ref<ReelsHandle>;
  projects: Project[];
  works: WorkEntry[];
  /** sopra c'è una finestra: il montaggio si ferma */
  covered: boolean;
  onOpen: (i: number) => void;
  /** a che punto è il reel davanti, da 0 a 1: lo mostra la barra */
  onProgress: (v: number) => void;
}

/** Tenendo premuto più di così il reel si ferma e i testi si tolgono, come nei social. */
const HOLD_MS = 240;
/** Il video dopo parte un po' prima del taglio, da nascosto: arriva già in movimento. */
const ROLL_MS = 500;
/** Un taglio che non si carica non blocca il reel: dopo questo tempo si passa oltre. */
const WAIT_MS = 1600;

/**
 * I lavori sul telefono: un feed di reel. Uno per progetto, a tutto schermo; il dito li spinge su e giù e la pagina
 * si ferma su uno alla volta. Un tocco apre il progetto, tenere premuto mette in pausa.
 */
export default function Reels({ handle, projects, works, covered, onOpen, onProgress }: Props) {
  const reels = useMemo(() => projects.map((p, i) => reelOf(p, works[i]?.shots?.tall)), [projects, works]);
  const [front, setFront] = useState(0);
  const [cut, setCut] = useState(0);
  const [held, setHeld] = useState(false);
  const [size, setSize] = useState<[number, number]>(() => [innerWidth, innerHeight]);
  const boxes = useRef<(HTMLElement | null)[]>([]);
  const now = useRef({ front: 0, cut: 0, t: 0, last: 0, wait: 0, look: 0, pale: false, top: false });
  const stopRef = useRef(false);
  stopRef.current = covered || held;

  useEffect(() => {
    const fit = () => setSize([innerWidth, innerHeight]);
    addEventListener('resize', fit);
    return () => removeEventListener('resize', fit);
  }, []);

  useImperativeHandle(handle, () => ({
    tick: ({ a, b, p }) => {
      const s = now.current;
      const time = performance.now();
      const dt = Math.min(60, time - s.last);
      s.last = time;
      // lo spazio fra due reel segue il dito: uno esce mentre l'altro lo spinge
      boxes.current.forEach((el, i) => {
        if (!el) return;
        const y = i === a ? -p : i === b ? 1 - p : 2;
        const on = Math.abs(y) < 0.999;
        el.style.visibility = on ? 'visible' : 'hidden';
        el.inert = i !== s.front || !on;
        if (on) el.style.transform = `translate3d(0,${(y * 100).toFixed(3)}%,0)`;
      });
      const at = p > 0.5 ? b : a;
      if (at !== s.front && at >= 0 && at < reels.length) {
        Object.assign(s, { front: at, cut: 0, t: 0, wait: 0 });
        setFront(at);
        setCut(0);
        return s.top;
      }
      const el = boxes.current[s.front];
      const cuts = reels[s.front];
      const c = cuts?.[s.cut];
      if (!el || !c) return false;
      const layers = [...el.querySelectorAll<HTMLElement>('.cut')];
      const shown = layers.find((n) => n.dataset.i === String(s.cut));
      passage.face = { url: c.url, skin: c.url ? shown?.querySelector('img')?.currentSrc ?? posterOf(c.url)?.src : undefined };
      pass(el, shown, c, size);

      const video = shown?.querySelector('video');
      if (time - s.look > 250) {
        s.look = time;
        const seen = video ?? shown?.querySelector('img');
        const light = seen ? topLight(seen, c, size[0], size[1]) : null;
        // due soglie: un fondo a metà strada non deve far lampeggiare i testi
        if (light !== null) s.pale = light > (s.pale ? 0.5 : 0.62);
        el.classList.toggle('pale', s.pale);
      }
      // in cima c'è il reel che esce finché non è uscito del tutto
      if (p <= 0.5 || p > 0.98) s.top = s.pale;
      const go = at === s.front && !stopRef.current;
      if (video) runLoop(video, go);
      const pale = s.top && a >= 0 && at < reels.length;
      if (!go) return pale;
      s.t += dt;
      const total = cuts.reduce((n, k) => n + k.ms, 0);
      onProgress(Math.min(1, (cuts.slice(0, s.cut).reduce((n, k) => n + k.ms, 0) + Math.min(s.t, c.ms)) / total));
      if (!canLoop || cuts.length < 2) return pale;
      const n = (s.cut + 1) % cuts.length;
      const next = layers.find((q) => q.dataset.i === String(n));
      const roll = next?.querySelector('video');
      if (roll && s.t > c.ms - ROLL_MS) runLoop(roll, true);
      if (s.t < c.ms) return pale;
      const im = next?.querySelector('img');
      const ready = roll ? roll.readyState >= 2 && !roll.paused : !!im?.complete && im.naturalWidth > 0;
      s.wait += dt;
      if (!ready && s.wait < WAIT_MS) return pale;
      Object.assign(s, { cut: n, t: 0, wait: 0 });
      setCut(n);
      return pale;
    },
  }), [reels, size, onProgress]);

  // premuto a lungo si ferma; lasciandolo riprende, e quel tocco non apre niente
  const press = useRef({ timer: 0, held: false, x: 0, y: 0 });
  const down = (e: PointerEvent) => {
    if ((e.target as Element).closest('a,button')) return;
    const q = press.current;
    Object.assign(q, { held: false, x: e.clientX, y: e.clientY });
    clearTimeout(q.timer);
    q.timer = window.setTimeout(() => { q.held = true; setHeld(true); }, HOLD_MS);
  };
  const up = () => { clearTimeout(press.current.timer); setHeld(false); };
  const move = (e: PointerEvent) => { const q = press.current; if (Math.hypot(e.clientX - q.x, e.clientY - q.y) > 9) up(); };
  useEffect(() => () => clearTimeout(press.current.timer), []);
  const open = (i: number) => (e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    // il link sta dentro il reel, che si tocca tutto: senza fermarlo il tocco aprirebbe la scheda due volte
    e.stopPropagation();
    if (!press.current.held) onOpen(i);
    press.current.held = false;
  };

  return (
    <div className={held ? 'reels held' : 'reels'}>
      {projects.map((p, i) => {
        const cuts = reels[i];
        const on = i === front;
        const next = cuts.length > 1 ? (cut + 1) % cuts.length : -1;
        return (
          <article
            key={p.title}
            ref={(el) => { boxes.current[i] = el; }}
            className="reel"
            aria-label={p.title}
            style={{ '--deep': cuts[on ? cut : 0]?.flat?.color } as CSSProperties}
            onClick={open(i)}
            onPointerDown={down}
            onPointerMove={move}
            onPointerUp={up}
            onPointerCancel={up}
            onContextMenu={(e) => e.preventDefault()}
          >
            <i className="reel-dusk" />
            {/* chi è lontano tiene solo la copertina: gli altri tagli si caricano quando tocca a lui */}
            {cuts.map((c, k) => (Math.abs(i - front) < 2 && (k === 0 || (on && (k === cut || k === next)))
              ? <Take key={c.key} c={c} i={k} on={on ? k === cut : k === 0} size={size} title={p.title} />
              : null))}
            <div className="reel-over">
              <div className="reel-row">
                <Caption name={p.title} role={works[i]?.role} text={p.brief} />
                <Rail project={p} count={p.galleryImages.length} onOpen={open(i)} />
              </div>
              <a href={pathOf(p)} className="send t-action" data-front={on || undefined} onClick={open(i)}>Apri il progetto</a>
            </div>
          </article>
        );
      })}
    </div>
  );
}

/** Il viaggio verso la scheda: il taglio che si vede si rimpicciolisce fino al suo posto nella sfera, attorno si fa buio. */
const pass = (reel: HTMLElement, shown: HTMLElement | undefined, c: ReelCut, [W, H]: [number, number]): void => {
  const k = passage.origin?.kind === 'reel' ? passage.at(performance.now()) : 0;
  if (k === 0 && !reel.dataset.go) return;
  if (k > 0) reel.dataset.go = '1'; else delete reel.dataset.go;
  reel.style.setProperty('--dusk', duskOf(k).toFixed(3));
  reel.style.setProperty('--rest', (1 - ss(0, 0.26, k)).toFixed(3));
  if (!shown) return;
  if (k === 0 || !passage.to) { shown.style.transform = shown.style.clipPath = shown.style.opacity = ''; return; }
  const { box, art: [x0, y0, x1, y1] } = placeCut(c, W, H);
  const m = travelOf(k);
  const to = passage.to;
  // la grafica è una parte del taglio: è lei che deve combaciare con la scheda, il resto si ritaglia via
  const gw = (x1 - x0) * box.w, gh = (y1 - y0) * box.h;
  const s = Math.max(to.w / gw, to.h / gh);
  const cx = box.x + ((x0 + x1) / 2) * box.w, cy = box.y + ((y0 + y1) / 2) * box.h;
  const z = 1 + (s - 1) * m;
  const px = cx + (to.x + to.w / 2 - cx) * m, py = cy + (to.y + to.h / 2 - cy) * m;
  // l'origine è l'angolo del taglio: si sposta in modo che il centro della grafica cada dove deve
  shown.style.transform = `translate(${(px - (cx - box.x) * z - box.x).toFixed(2)}px,${(py - (cy - box.y) * z - box.y).toFixed(2)}px) scale(${z.toFixed(4)})`;
  // quanto della grafica resta fuori quando la scheda ha un'altra proporzione
  const ox = (1 - to.w / s / gw) / 2 * (x1 - x0), oy = (1 - to.h / s / gh) / 2 * (y1 - y0);
  const pc = (v: number) => `${(v * m * 100).toFixed(2)}%`;
  shown.style.clipPath = `inset(${pc(y0 + oy)} ${pc(1 - x1 + ox)} ${pc(1 - y1 + oy)} ${pc(x0 + ox)})`;
  shown.style.opacity = (1 - ss(0.4, 1, handOf(k)) * ss(0.7, 0.84, k)).toFixed(3);
};

/** Un taglio: un'immagine che si avvicina appena, o un pezzo di video muto. */
function Take({ c, i, on, size: [W, H], title }: { c: ReelCut; i: number; on: boolean; size: [number, number]; title: string }) {
  const { box } = placeCut(c, W, H);
  return (
    <div
      className={on ? 'cut on' : 'cut'}
      data-i={i}
      style={{ left: box.x, top: box.y, width: box.w, height: box.h, '--ms': `${c.ms}ms` } as CSSProperties}
    >
      {c.video ? (
        <video src={c.video} muted loop playsInline preload="auto" tabIndex={-1} aria-label={altOf(c.url ?? '', title)} />
      ) : (
        <img
          src={cutSrc(c, W, H)}
          crossOrigin="anonymous"
          alt={c.url ? altOf(c.url, title) : title}
          draggable={false}
          decoding="async"
          onLoad={(e) => {
            const color = c.shot?.whole && edgeOf(e.currentTarget);
            if (color) e.currentTarget.closest<HTMLElement>('.reel')?.style.setProperty('--edge-c', color);
          }}
        />
      )}
    </div>
  );
}

/** Il colore del bordo di una grafica su fondo piatto: attorno si continua con quello. */
const edgeOf = (im: HTMLImageElement): string | undefined => {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 8;
  const g = cv.getContext('2d');
  if (!g) return undefined;
  try {
    g.drawImage(im, 0, 0, 8, 8);
    const [r, v, b] = g.getImageData(0, 0, 1, 1).data;
    return `rgb(${r} ${v} ${b})`;
  } catch { return undefined; }
};

/** Il nome del lavoro, il ruolo e la didascalia: due righe, e tutta se la si tocca. */
function Caption({ name, role, text }: { name: string; role?: string; text: string }) {
  const [full, setFull] = useState(false);
  return (
    <div className="reel-text">
      <h2 className="w-name t-display">{name}</h2>
      {role && <p className="t-ui">{role}</p>}
      {text && (
        <button type="button" className="reel-cap t-body" aria-expanded={full} onClick={(e) => { e.stopPropagation(); setFull(!full); }}>
          <span>{text}</span>
        </button>
      )}
    </div>
  );
}

/** Le due azioni a lato: quante immagini ci sono dentro, e manda il lavoro a qualcuno. */
function Rail({ project, count, onOpen }: { project: Project; count: number; onOpen: (e: MouseEvent) => void }) {
  const [sent, setSent] = useState(false);
  const share = async (e: MouseEvent) => {
    e.stopPropagation();
    const data = { title: `${project.title}, Max Caggiano`, url: `${location.origin}${pathOf(project)}` };
    try {
      if (navigator.share) await navigator.share(data);
      else { await navigator.clipboard.writeText(data.url); setSent(true); window.setTimeout(() => setSent(false), 1800); }
    } catch { /* chi chiude la finestra di condivisione ha cambiato idea: non è un errore */ }
  };
  return (
    <div className="reel-rail t-ui">
      <button type="button" onClick={(e) => { e.stopPropagation(); onOpen(e); }} aria-label={`${count} immagini e video: apri il progetto`}>
        <Images aria-hidden="true" /><span>{count}</span>
      </button>
      <button type="button" onClick={(e) => { void share(e); }} aria-label={`Invia il link di ${project.title}`}>
        <Send aria-hidden="true" /><span role="status">{sent ? 'Copiato' : 'Invia'}</span>
      </button>
    </div>
  );
}
