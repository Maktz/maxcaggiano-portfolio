import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { GalleryItem } from '@/data/projects';
import { SLOW, ease, sayPace } from '@/lib/drift';
import { canLoop, runLoop } from '@/lib/loops';
import { reducedMotion } from '@/lib/motionPreference';
import { clamp } from '@/lib/scene/math';
import { bloomOf, handOf, passage, travelOf, type Rect } from '@/lib/passage';
import { PITCH_MAX, altOf, facing, hasRoom, placeDirs, posterOf, rotate, stepSpring, cardSet, type Box, type Spring } from '@/lib/mediaSphere';
import LoopClip from './LoopClip';
import Still from './Still';

/** Durata come la scrive un lettore video: 1:05. */
const clock = (s: number) => {
  const t = Math.round(s);
  return t > 0 && Number.isFinite(t) ? `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}` : '';
};

const filmLabel = (s: number) => `Video ${clock(s)}`.trim();

/** Quante anteprime girano insieme: quelle davanti. Di più rallenterebbero il telefono per video che quasi non si vedono. */
const LIVE = 5;

/**
 * Un video sulla sfera: la sua anteprima e quanto dura. L'originale si apre solo in grande.
 * Un video appena caricato, ancora senza anteprima, mostra il suo primo fotogramma: pesa di più ma si vede.
 */
function Clip({ url, onSize, onLoop }: { url: string; onSize: (w: number, h: number) => void; onLoop: (v: HTMLVideoElement | null) => void }) {
  const poster = posterOf(url);
  const [seconds, setSeconds] = useState(poster?.seconds ?? 0);
  return (
    <>
      {poster ? (
        <LoopClip url={url} onLoop={onLoop} />
      ) : (
        <video
          src={`${url}#t=0.1`}
          muted
          playsInline
          preload="metadata"
          aria-hidden="true"
          onLoadedMetadata={(e) => {
            onSize(e.currentTarget.videoWidth, e.currentTarget.videoHeight);
            setSeconds(e.currentTarget.duration);
          }}
        />
      )}
      {/* un video che si muove si riconosce da solo: la scritta coprirebbe la grafica. Resta su quelli fermi */}
      {!(poster && canLoop) && <span className="ms-film t-ui" aria-hidden="true">{filmLabel(seconds)}</span>}
    </>
  );
}

interface Props {
  items: GalleryItem[];
  title: string;
  onOpen: (i: number) => void;
  /** elemento da portare davanti (per esempio quello aperto in grande): la sfera ci gira sopra */
  focus: number | null;
}

/** Il passaggio da un progetto all'altro, a scheda già aperta: qui non c'è una foto da cui partire. */
const BLOOM_MS = 900;

/**
 * Gli output di un progetto disposti su una sfera. Gli elementi guardano sempre chi legge:
 * la sfera si legge dalla profondità, con quelli dietro più piccoli e più spenti.
 * La rotella e il trascinamento la fanno girare; da sola ruota piano. Un clic apre l'elemento;
 * se è quasi coperto da quelli davanti prima lo porta avanti: di una striscia non si capisce cosa si sta aprendo.
 * I video che passano davanti si muovono da soli, con la loro anteprima leggera; quelli dietro si fermano.
 */
export default function MediaSphere({ items, title, onOpen, focus }: Props) {
  const stageRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const loops = useRef<(HTMLVideoElement | null)[]>([]);
  // con un elemento aperto in grande la sfera è coperta: le anteprime si fermano
  const covered = useRef(false);
  // sul telefono la scheda scorre e la sfera esce dallo schermo: lì i suoi video non li vede nessuno
  const away = useRef(false);
  covered.current = focus !== null;
  // si entra dalla copertina, o dall'immagine toccata nella parete: quella sta davanti
  const lead = useMemo(() => {
    const o = passage.origin;
    const same = (u: string) => u.split('?')[0];
    const url = o && 'url' in o ? o.url : undefined;
    return Math.max(0, url ? items.findIndex((g) => same(g.url) === same(url)) : 0);
  }, [items]);
  // la grafica in arrivo è già stata scaricata, a un'altra misura: si usa quel file. Chiederne uno nuovo a Sanity può
  // richiedere un secondo, e la grafica sparirebbe proprio quando si posa
  const [skin] = useState(() => {
    const o = passage.origin;
    if (o?.kind === 'image') return { src: o.url };
    return o?.kind === 'reel' && o.skin ? { src: o.skin, crossOrigin: 'anonymous' as const } : null;
  });
  const dirs = useMemo(() => placeDirs(items.length, lead), [items.length, lead]);
  const face = useMemo(() => (dirs[lead] ? facing(dirs[lead], 0) : { yaw: 0, pitch: 0 }), [dirs, lead]);
  // rotazione: valore attuale (molla) e bersaglio
  const yaw = useRef<Spring>({ x: face.yaw, v: 0 });
  const pitch = useRef<Spring>({ x: face.pitch, v: 0 });
  // finita l'apertura resta ferma un momento: prima si guarda, poi gira
  const target = useRef({ yaw: face.yaw, pitch: face.pitch, idleAt: performance.now() + 2600 });
  const born = useRef(performance.now());
  // formato misurato al caricamento, per i video e le immagini di cui il CMS non lo dice
  const ratios = useRef<(number | undefined)[]>([]);
  const measureRef = useRef<() => void>(() => {});
  const measured = (i: number, w: number, h: number) => {
    if (!w || !h) return;
    ratios.current[i] = w / h;
    measureRef.current();
  };

  // quali elementi si vedono abbastanza da aprirli al primo tocco
  const clear = useRef<boolean[]>([]);
  // com'era l'elemento quando il dito si è posato: premendo la sfera comincia già a girare
  const pressed = useRef(true);

  /** Gira la sfera finché l'elemento è davanti, e la lascia lì il tempo di guardarlo. */
  const bring = useCallback((i: number) => {
    if (!dirs[i]) return;
    const f = facing(dirs[i], target.current.yaw);
    target.current.yaw = f.yaw;
    target.current.pitch = f.pitch;
    target.current.idleAt = performance.now() + 6000;
  }, [dirs]);

  useEffect(() => {
    if (focus !== null) bring(focus);
  }, [focus, bring]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const tg = target.current;
    let raf = 0;
    let last = performance.now();
    let W = 0, H = 0, R = 0, P = 0;
    let pace = 1, over = false;
    // chi sta davanti sboccia per primo
    const rank = dirs.map((d) => (1 - (d[0] * dirs[lead][0] + d[1] * dirs[lead][1] + d[2] * dirs[lead][2])) / 2);
    /** Dove si posa la grafica in arrivo: davanti e al centro, alla misura che ha lì la sua scheda. */
    const landing = (box: DOMRect): Rect | null => {
      const el = cardRefs.current[lead];
      if (!el) return null;
      const k = (P / (P - R)) * 0.92;
      const w = el.offsetWidth * k, h = el.offsetHeight * k;
      return { x: box.left + (W - w) / 2, y: box.top + (H - h) / 2, w, h };
    };

    const measure = () => {
      W = stage.clientWidth;
      H = stage.clientHeight;
      R = Math.min(W, H) * 0.38;
      // prospettiva più forte: le schede davanti si avvicinano e si leggono, quelle dietro restano polvere
      P = R * 2.3;
      // misura base delle schede: la larghezza dipende dal formato, l'area resta simile.
      // Abbastanza grandi da apprezzare il lavoro davanti; la profondità fa il resto
      const base = Math.min(W, H) * (items.length > 12 ? 0.22 : 0.28);
      cardRefs.current.forEach((el, i) => {
        if (!el) return;
        const ratio = items[i]?.ratio ?? posterOf(items[i]?.url ?? '')?.ratio ?? ratios.current[i] ?? (items[i]?.tipo === 'video' ? 9 / 16 : 0.8);
        const k = Math.sqrt(ratio);
        el.style.width = `${base * k}px`;
        el.style.height = `${base / k}px`;
      });
    };
    measure();
    measureRef.current = measure;
    const ro = new ResizeObserver(measure);
    ro.observe(stage);

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (reducedMotion) {
        yaw.current.x = tg.yaw;
        pitch.current.x = tg.pitch;
      } else {
        // da sola gira piano, ma solo quando nessuno la sta toccando. Con il puntatore su una scheda rallenta: si riesce a prenderla
        pace = ease(pace, over ? SLOW : 1, dt);
        if (now > tg.idleAt) tg.yaw += dt * 0.07 * pace;
        if (!covered.current) sayPace(pace);
        stepSpring(yaw.current, tg.yaw, 5, dt);
        stepSpring(pitch.current, tg.pitch, 5, dt);
      }
      // il passaggio dal sito alla scheda, o lo sbocciare di un progetto aperto da un altro
      const go = passage.at(now);
      const own = clamp((now - born.current) / (reducedMotion ? 1 : BLOOM_MS));
      const still = go >= 1 && own >= 1;
      const origin = passage.origin;
      const box = still ? null : stage.getBoundingClientRect();
      if (box) passage.to = landing(box);
      const seen: { i: number; t: number; el: HTMLButtonElement; box: Box }[] = [];
      dirs.forEach((d, i) => {
        const el = cardRefs.current[i];
        if (!el) return;
        const v = rotate(d, yaw.current.x, pitch.current.x);
        const z = v[2] * R;
        const s = P / (P - z);
        // profondità 0 (dietro) → 1 (davanti)
        const t = (v[2] + 1) / 2;
        // dietro si spengono presto: grandi come sono, piene si sovrapporrebbero in un collage
        let op = 0.05 + 0.95 * t ** 2.4;
        let x = W / 2 + v[0] * R * s;
        let y = H / 2 - v[1] * R * s;
        let size = s * 0.92;
        if (!still) {
          const b = Math.min(bloomOf(go, rank[i]), bloomOf(0.34 + own * 0.66, rank[i]));
          x = W / 2 + (x - W / 2) * b;
          y = H / 2 + (y - H / 2) * b;
          if (i === lead && origin && go < 1) {
            // la grafica da cui si entra non sboccia: arriva, e resta davanti alle altre
            size += ((P / (P - R)) * 0.92 - size) * (1 - b);
            op = origin.kind === 'image' ? 1 : handOf(go);
            if (origin.kind === 'image' && box && passage.to) {
              const m = 1 - travelOf(go);
              const o = origin.rect;
              x += (o.x + o.w / 2 - box.left - W / 2) * m;
              y += (o.y + o.h / 2 - box.top - H / 2) * m;
              size += (Math.max(o.w / el.offsetWidth, o.h / el.offsetHeight) - size) * m;
            }
          } else {
            size *= 0.72 + 0.28 * b;
            op *= b;
          }
        }
        el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%) scale(${size.toFixed(3)})`;
        el.style.opacity = op.toFixed(3);
        el.style.zIndex = String(i === lead && origin && go < 0.9 ? 2000 : Math.round(t * 1000));
        // dietro la sfera le schede non si cliccano: si clicca quello che si vede
        const front = t > 0.42;
        el.style.pointerEvents = front ? 'auto' : 'none';
        if (!front) { clear.current[i] = false; el.tabIndex = -1; return; }
        const w = (el.offsetWidth * s * 0.92) / 2, h = (el.offsetHeight * s * 0.92) / 2;
        seen.push({ i, t, el, box: { x0: Math.max(0, x - w), y0: Math.max(0, y - h), x1: Math.min(W, x + w), y1: Math.min(H, y + h) } });
      });
      // fra quelle davanti, si aprono al primo tocco solo quelle che un dito riesce a prendere senza sbagliare
      seen.sort((a, b) => b.t - a.t);
      seen.forEach(({ i, el, box }, k) => {
        const live = hasRoom(box, seen.slice(0, k).map((o) => o.box));
        clear.current[i] = live;
        el.tabIndex = live ? 0 : -1;
      });
      const front = covered.current || away.current ? [] : seen.filter((o) => loops.current[o.i] && o.t > 0.58).slice(0, LIVE).map((o) => o.i);
      loops.current.forEach((v, i) => { if (v) runLoop(v, front.includes(i)); });
    };
    raf = requestAnimationFrame(frame);
    const eye = new IntersectionObserver(([e]) => { away.current = !e.isIntersecting; });
    eye.observe(stage);

    // la rotella fa girare la sfera; il trascinamento la fa girare in tutte e due le direzioni
    const hold = () => { tg.idleAt = performance.now() + 4000; };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      tg.yaw += Math.max(-120, Math.min(120, d)) * 0.0032;
      hold();
    };
    let drag: { x: number; y: number; id: number; moved: number } | null = null;
    const onDown = (e: PointerEvent) => {
      drag = { x: e.clientX, y: e.clientY, id: e.pointerId, moved: 0 };
      hold();
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') over = !drag && !!(e.target as Element | null)?.closest?.('.ms-card');
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      drag.x = e.clientX;
      drag.y = e.clientY;
      drag.moved += Math.abs(dx) + Math.abs(dy);
      tg.yaw += dx * 0.006;
      if (e.pointerType !== 'touch') tg.pitch = Math.max(-PITCH_MAX, Math.min(PITCH_MAX, tg.pitch + dy * 0.004));
      hold();
    };
    const onUp = () => {
      // un trascinamento non è un clic: si blocca il clic che lo segue
      if (drag && drag.moved > 8) {
        const stop = (ev: Event) => { ev.stopPropagation(); ev.preventDefault(); };
        stage.addEventListener('click', stop, { capture: true, once: true });
        setTimeout(() => stage.removeEventListener('click', stop, { capture: true }), 0);
      }
      drag = null;
    };
    stage.addEventListener('wheel', onWheel, { passive: false });
    stage.addEventListener('pointerdown', onDown);
    addEventListener('pointermove', onMove);
    addEventListener('pointerup', onUp);
    addEventListener('pointercancel', onUp);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      eye.disconnect();
      stage.removeEventListener('wheel', onWheel);
      stage.removeEventListener('pointerdown', onDown);
      removeEventListener('pointermove', onMove);
      removeEventListener('pointerup', onUp);
      removeEventListener('pointercancel', onUp);
    };
  }, [dirs, items, lead]);

  if (!items.length) return <div className="ms-stage ms-empty t-body">Le immagini di questo progetto arrivano presto.</div>;

  return (
    <div className="ms-stage" ref={stageRef} role="group" aria-label={`Lavori di ${title}: ${items.length} elementi`}>
      {items.map((g, i) => (
        <button
          key={g.url}
          type="button"
          className="ms-card"
          ref={(el) => { cardRefs.current[i] = el; }}
          onPointerDown={() => { pressed.current = clear.current[i] ?? true; }}
          // da tastiera (detail 0) l'elemento è già davanti: ce l'ha portato il fuoco
          onClick={(e) => (e.detail > 0 && !pressed.current ? bring(i) : onOpen(i))}
          // col tasto Tab la sfera gira sull'elemento che prende il fuoco
          onFocus={() => bring(i)}
          // e passa al successivo anche se in quel momento è dietro: altrimenti qualcuno verrebbe saltato.
          // Dopo l'ultimo, o prima del primo, il Tab esce dalla sfera da solo
          onKeyDown={(e) => {
            const next = e.key === 'Tab' ? cardRefs.current[i + (e.shiftKey ? -1 : 1)] : null;
            if (!next) return;
            e.preventDefault();
            e.stopPropagation();
            next.focus();
          }}
          // il nome comincia con le parole che si vedono: chi comanda a voce dice quello che legge
          aria-label={`${g.tipo === 'video' ? filmLabel(posterOf(g.url)?.seconds ?? 0) : 'Immagine'}, ${i + 1} di ${items.length}: ${altOf(g.url, title)}`}
        >
          {g.tipo === 'video' ? (
            <Clip url={g.url} onSize={(w, h) => measured(i, w, h)} onLoop={(v) => { loops.current[i] = v; }} />
          ) : (
            <Still
              {...(i === lead && skin ? skin : cardSet(g.url, i === lead))}
              alt={altOf(g.url, '')}
              loading={i === lead ? 'eager' : 'lazy'}
              decoding="async"
              draggable={false}
              onLoad={(e) => g.ratio || measured(i, e.currentTarget.naturalWidth, e.currentTarget.naturalHeight)}
            />
          )}
        </button>
      ))}
    </div>
  );
}
