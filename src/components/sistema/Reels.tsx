import Kern from './Kern';
import { useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent, type Ref } from 'react';
import { LayoutGrid, Send } from 'lucide-react';
import type { Project } from '@/data/projects';
import type { WorkEntry } from '@/data/sistema';
import { SLOW, ease, sayPace } from '@/lib/drift';
import { askLoop, canLoop, dropLoop, runLoop } from '@/lib/loops';
import { altOf, posterOf } from '@/lib/mediaSphere';
import { duskOf, handOf, passage, travelOf } from '@/lib/passage';
import { pathOf } from '@/lib/projectPath';
import { cutSrc, edgeOf, placeCut, reelOf, seenOf, topLight, type ReelCut } from '@/lib/reels';
import { ss } from '@/lib/scene/math';
import { tintOf } from '@/lib/tints';
import { viewportSize } from '@/lib/viewport';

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
  onShare: (i: number) => void;
  /** la parete con tutti i lavori */
  onAll: () => void;
  /** a che punto è il reel davanti, da 0 a 1: lo mostra la barra */
}

/** Tenendo premuto più di così il reel si ferma e i testi si tolgono, come nei social. */
const HOLD_MS = 240;
/** Il video dopo parte un po' prima del taglio, da nascosto: arriva già in movimento. */
const ROLL_MS = 500;
/** Un taglio che non si carica non blocca il reel: dopo questo tempo si passa oltre. */
const WAIT_MS = 400;

/**
 * I lavori sul telefono: un feed di reel. Uno per progetto, a tutto schermo; il dito li spinge su e giù e la pagina
 * si ferma su uno alla volta. Un tocco apre il progetto, tenere premuto mette in pausa.
 * Sull'immagine restano nome, ruolo e tre azioni sulla stessa riga: aprire, condividere, vederli tutti. Il resto è già nella scheda.
 */
export default function Reels({ handle, projects, works, covered, onOpen, onShare, onAll }: Props) {
  const reels = useMemo(() => projects.map((p, i) => reelOf(p, works[i]?.shots?.tall)), [projects, works]);
  const [front, setFront] = useState(0);
  // ogni reel ricorda il suo taglio: se tornasse alla copertina appena perde il centro, cambierebbe immagine mentre esce
  const [cuts, setCuts] = useState<number[]>([]);
  const [held, setHeld] = useState(false);
  const [size, setSize] = useState<[number, number]>(viewportSize);
  const root = useRef<HTMLDivElement>(null);
  const boxes = useRef<(HTMLElement | null)[]>([]);
  const now = useRef({ front: 0, at: [] as number[], t: 0, last: 0, wait: 0, look: 0, pale: false, top: false, pace: 1 });
  const stopRef = useRef(false);
  stopRef.current = covered || held;
  const heldRef = useRef(false);
  heldRef.current = held;
  const coveredRef = useRef(covered);
  coveredRef.current = covered;
  // chi arriva su una scheda da un link non vede ancora il feed: i vicini e i loro tagli si preparano quando la chiude
  const [met, setMet] = useState(!covered);
  useEffect(() => { if (!covered) setMet(true); }, [covered]);

  useEffect(() => {
    const el = root.current;
    if (!el) return undefined;
    // i reel riempiono tutto quello che si vede, anche quando le barre del browser si tolgono
    const see = new ResizeObserver(() => setSize([el.clientWidth, el.clientHeight]));
    see.observe(el);
    return () => see.disconnect();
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
        // dalla scheda si può passare a un altro progetto: il reel da cui si era partiti torna intero
        const left = boxes.current[s.front];
        if (left?.dataset.go) settle(left);
        Object.assign(s, { front: at, t: 0, wait: 0, look: 0 });
        setFront(at);
        return s.top;
      }
      // chi è uscito del tutto riparte da capo la prossima volta
      if ((p < 0.02 || p > 0.98) && s.at.some((n, i) => n && i !== s.front)) {
        s.at = s.at.map((n, i) => (i === s.front ? n : 0));
        setCuts(s.at);
      }
      const el = boxes.current[s.front];
      const cuts = reels[s.front];
      const cut = s.at[s.front] ?? 0;
      const c = cuts?.[cut];
      if (!el || !c) return false;
      const layers = [...el.querySelectorAll<HTMLElement>('.cut')];
      const shown = layers.find((n) => n.dataset.i === String(cut));
      passage.face = { url: c.url, skin: c.url ? shown?.querySelector('img')?.currentSrc ?? posterOf(c.url)?.src : undefined };
      pass(el, shown, c, size);

      const video = shown?.querySelector('video');
      if (time - s.look > 250) {
        s.look = time;
        const seen = seenOf(shown, c);
        const light = seen ? topLight(seen, c, size[0], size[1]) : null;
        // due soglie: un fondo a metà strada non deve far lampeggiare i testi
        if (light !== null) s.pale = light > (s.pale ? 0.5 : 0.62);
        el.classList.toggle('pale', s.pale);
      }
      // in cima c'è il reel che esce finché non è uscito del tutto
      if (p <= 0.5 || p > 0.98) s.top = s.pale;
      const go = at === s.front && !stopRef.current;
      // tenendolo premuto l'immagine si ferma e il suono frena, senza spegnersi
      s.pace = ease(s.pace, heldRef.current ? SLOW : 1, dt / 1000);
      if (go || heldRef.current) sayPace(s.pace);
      if (video) runLoop(video, go);
      // con una finestra sopra non si scarica niente. Se no arrivano prima il prossimo taglio di questo reel, poi l'inizio di quello dopo
      if (!coveredRef.current) boxes.current.slice(s.front, s.front + 2).forEach((box, k) => {
        const soon = box?.querySelector<HTMLVideoElement>(`.cut[data-i="${((s.at[s.front + k] ?? 0) + 1) % (reels[s.front + k]?.length || 1)}"] video`);
        if (soon && !soon.src) askLoop(soon, k + 1);
      });
      // la tappa cade su un pixel intero: il primo reel può fermarsi un soffio prima di 1, ed è arrivato lo stesso
      const pale = s.top && (a >= 0 || p > 0.98) && at < reels.length;
      // durante il passaggio il montaggio aspetta: si torna sul taglio da cui si era partiti
      if (!go || el.dataset.go) return pale;
      s.t += dt;
      if (!canLoop || cuts.length < 2) return pale;
      const n = (cut + 1) % cuts.length;
      const next = layers.find((q) => q.dataset.i === String(n));
      const roll = next?.querySelector('video');
      if (roll && s.t > c.ms - ROLL_MS) runLoop(roll, true);
      if (s.t < c.ms) return pale;
      const im = next?.querySelector('img');
      const ready = roll ? roll.readyState >= 2 && !roll.paused : !!im?.complete && im.naturalWidth > 0;
      s.wait += dt;
      if (!ready && s.wait < WAIT_MS) return pale;
      // `look` a zero: il colore della testata si decide subito sul taglio nuovo, altrimenti il nome resta illeggibile per un attimo
      Object.assign(s, { t: 0, wait: 0, look: 0 });
      s.at = reels.map((_, i) => (i === s.front ? n : s.at[i] ?? 0));
      setCuts(s.at);
      return pale;
    },
  }), [reels, size]);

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
    <div ref={root} className={held ? 'reels held' : 'reels'}>
      {projects.map((p, i) => {
        const takes = reels[i];
        const on = i === front;
        const cut = cuts[i] ?? 0;
        const next = takes.length > 1 ? (cut + 1) % takes.length : -1;
        const was = takes.length > 2 ? (cut - 1 + takes.length) % takes.length : -1;
        return (
          <article
            key={p.title}
            ref={(el) => { boxes.current[i] = el; }}
            className="reel"
            aria-label={p.title}
            style={{ '--deep': takes[cut]?.flat?.color } as CSSProperties}
            onClick={open(i)}
            onPointerDown={down}
            onPointerMove={move}
            onPointerUp={up}
            onPointerCancel={up}
            onContextMenu={(e) => e.preventDefault()}
          >
            <i className="reel-dusk" />
            {/* i vicini hanno già pronto anche il taglio dopo la copertina: chi scorre in fretta non aspetta.
                Il taglio appena passato resta sotto a quello nuovo: fra i due non c'è mai il fondo */}
            {takes.map((c, k) => ((met ? Math.abs(i - front) < 2 : on) && (k === cut || k === next || (on && (k === 0 || k === was)))
              ? <Take key={c.key} c={c} i={k} state={k === cut ? 'on' : k === was && on ? 'was' : ''} size={size} title={p.title} />
              : null))}
            <div className="reel-over">
              <h2 className="w-name t-display"><Kern>{p.title}</Kern></h2>
              {works[i]?.role && <p className="t-body">{works[i].role}</p>}
              <div className="reel-go">
                <a href={pathOf(p)} className="send t-action" data-front={on || undefined} onClick={open(i)}>Apri il progetto</a>
                <button type="button" className="send plain" aria-label={`Condividi ${p.title}`} onClick={(e) => { e.stopPropagation(); onShare(i); }}>
                  <Send size={20} strokeWidth={1.6} aria-hidden="true" />
                </button>
                <button type="button" className="send plain" aria-label="Tutti i lavori" onClick={(e) => { e.stopPropagation(); onAll(); }}>
                  <LayoutGrid size={20} strokeWidth={1.6} aria-hidden="true" />
                </button>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}

/** Fine del passaggio: via ogni traccia, da tutti i tagli. Un'opacità dimenticata farebbe sparire quel taglio a ogni giro. */
const settle = (reel: HTMLElement): void => {
  delete reel.dataset.go;
  reel.style.setProperty('--dusk', duskOf(0).toFixed(3));
  reel.style.setProperty('--rest', '1');
  reel.querySelectorAll<HTMLElement>('.cut').forEach((n) => { n.style.transform = n.style.clipPath = n.style.opacity = ''; });
};

/** Il viaggio verso la scheda: il taglio che si vede si rimpicciolisce fino al suo posto nella sfera, attorno si fa buio. */
const pass = (reel: HTMLElement, shown: HTMLElement | undefined, c: ReelCut, [W, H]: [number, number]): void => {
  const k = passage.origin?.kind === 'reel' ? passage.at(performance.now()) : 0;
  if (k === 0 && !reel.dataset.go) return;
  if (k === 0) { settle(reel); return; }
  reel.dataset.go = '1';
  reel.style.setProperty('--dusk', duskOf(k).toFixed(3));
  reel.style.setProperty('--rest', (1 - ss(0, 0.26, k)).toFixed(3));
  if (!shown) return;
  if (!passage.to) { shown.style.transform = shown.style.clipPath = shown.style.opacity = ''; return; }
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
function Take({ c, i, state, size: [W, H], title }: { c: ReelCut; i: number; state: '' | 'on' | 'was'; size: [number, number]; title: string }) {
  const { box } = placeCut(c, W, H);
  const film = useRef<HTMLVideoElement | null>(null);
  const hold = useCallback((v: HTMLVideoElement | null) => { if (!v && film.current) dropLoop(film.current); film.current = v; }, []);
  return (
    <div
      className={`cut ${state}`.trim()}
      data-i={i}
      // una grafica intera porta con sé il suo fondo: senza, attorno si vedrebbe ancora il taglio di prima
      style={{ left: box.x, top: box.y, width: box.w, height: box.h, '--ms': `${c.ms}ms`, backgroundColor: tintOf(c.still ?? c.url ?? c.image), backgroundImage: c.still ? `url(${c.still})` : undefined, boxShadow: c.flat ? `0 0 0 100vmax ${c.flat.color}` : undefined } as CSSProperties}
    >
      {c.video ? (
        <video ref={hold} data-src={c.video} poster={c.still} muted loop playsInline preload="auto" tabIndex={-1} aria-label={altOf(c.url ?? '', title)} />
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
