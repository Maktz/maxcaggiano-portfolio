import { useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent, type Ref } from 'react';
import { useCover } from '@/hooks/useCover';
import { usePlay, type Player } from '@/hooks/usePlay';
import { useScreen } from '@/hooks/useScreen';
import { reducedMotion } from '@/lib/motionPreference';
import { clamp, lerp } from '@/lib/scene/math';
import { sound } from '@/lib/sound/sound';
import { dialOf, shortWay, withStops } from '@/lib/toolbar/dial';
import { placesOf, type Chapter } from '@/lib/toolbar/places';
import { Spring } from '@/lib/toolbar/spring';
import { textWidth } from '@/lib/toolbar/textWidth';
import CallButton from './CallButton';

export interface ToolbarHandle {
  /** dove si è nel percorso, anche a metà fra due tappe */
  follow: (pos: number) => void;
}

interface Props {
  chapters: Chapter[];
  /** la tappa in cui si è, contandole tutte in fila */
  active: number;
  handle?: Ref<ToolbarHandle>;
  /** all'arrivo la ghiera dà un colpetto e il foglio della call si presenta, una volta */
  hello?: boolean;
  /** sopra c'è una finestra: la barra sta giù e ferma */
  covered?: boolean;
  player: Player;
  /** quanto resta ferma la tappa in cui si è mentre va da sola, in millisecondi */
  stay?: number;
  /** accanto al play prima di cominciare, sugli schermi larghi: cosa succede, e in quanto */
  intro: [string, string];
  playLabel: string;
  onGo: (i: number) => void;
  /** la pagina sta dov'è la mano, anche a metà fra due tappe; null quando la si lascia. Senza, girando si sceglie soltanto */
  onScrub?: (pos: number | null) => void;
  onCall: () => void;
}

/** Tacche piccole fra due tappe: fanno vedere che gira, e quando va da sola sono i secondi che passano. */
const FINE = 5;
/** Lanciata, non corre oltre queste tappe: di più sarebbe un salto alla cieca. */
const FLING = 3;
/** Quanto resta su dopo che il dito l'ha lasciata: il tempo di toccare la copertina accanto. */
const LINGER = 1500;
/** Andando da sola gira piano fin quasi alla tappa dopo; l'ultimo tratto lo fa insieme alla pagina. */
const CREEP = 0.8;
/** Da quanto lontano si guarda il cilindro delle copertine. */
const EYE = 900;
/** Oltre quest'angolo il cilindro gira dietro e non si disegna più. */
const BACK = 1.45;

const ICONS = {
  play: 'M4 1.5v17L18.5 10z',
  pause: 'M4 2h4.5v16H4zM11.5 2H16v16h-4.5z',
  again: 'M10 3.2V0l5 4.4-5 4.4V5.6a5.6 5.6 0 1 0 5.6 5.6H18A8 8 0 1 1 10 3.2z',
};

/** React 18 non conosce ancora `inert`: si passa come attributo vuoto. */
const inert = (v: boolean): object => (v ? { inert: '' } : {});

/** Il nome della tappa: quello nuovo entra dal lato verso cui si sta andando. */
function Slide({ text, at }: { text: string; at: number }) {
  const was = useRef(at);
  const [back, setBack] = useState(false);
  useEffect(() => { if (at !== was.current) { setBack(at < was.current); was.current = at; } }, [at]);
  return <span className="gd-slide"><span key={text} className={back ? 'back' : undefined}>{text}</span></span>;
}

/**
 * La barra in fondo allo schermo, la stessa in ogni pagina e sotto le schede dei progetti: un giradischi.
 * A sinistra la copertina di dove si è, con il play sopra: la pagina va avanti da sola e la ghiera gira con lei. In mezzo la ghiera
 * con le sezioni: presa con un dito si alza, e a ogni tacca c'è la copertina della sua tappa. A destra «Prenota una call».
 * Tutto quello che si trascina si può anche toccare, o fare con la tastiera.
 */
export default function Toolbar({ chapters, active, handle, hello, covered, player, stay = 6000, intro, playLabel, onGo, onScrub, onCall }: Props) {
  const places = useMemo(() => placesOf(chapters), [chapters]);
  const now = places[active]?.chapter ?? 0, n = chapters.length, end = places.length - 1;
  const { W, tall, short } = useScreen();
  const nav = useRef<HTMLElement>(null), zone = useRef<HTMLDivElement>(null), cv = useRef<HTMLCanvasElement>(null), band = useRef<HTMLDivElement>(null);
  const [sheet, setSheet] = useState(tall ? 116 : 206);
  const [ready, setReady] = useState(false);
  // `open`: aperta apposta, si chiude toccando fuori. `lift`: alzata finché c'è sopra il cursore o il dito
  const [open, setOpen] = useState(false);
  const [lift, setLift] = useState(false);
  // le copertine si scaricano la prima volta che si alza
  const [seen, setSeen] = useState(false);
  const up = (open || lift) && !covered;
  useEffect(() => { if (up) setSeen(true); }, [up]);
  const { play, ended, toggle, stop } = usePlay({ player, active, count: places.length, stay, off: !!covered || up, nav });
  const steps = player.kind === 'steps';

  useEffect(() => {
    let on = true;
    void document.fonts.load('700 30px MC').finally(() => { if (on) setReady(true); });
    // il foglio della call si allarga quando arriva la data
    const el = nav.current?.querySelector<HTMLElement>('.bar-call');
    const see = new ResizeObserver(() => { if (el) setSheet(el.offsetWidth); });
    if (el) see.observe(el);
    return () => { on = false; see.disconnect(); };
  }, [tall]);

  useEffect(() => { if (covered) setOpen(false); }, [covered]);
  useEffect(() => {
    if (!open) return undefined;
    const out = (e: Event) => { if (!nav.current?.contains(e.target as Node)) { e.preventDefault(); e.stopPropagation(); setOpen(false); } };
    // il primo Esc abbassa la barra, il secondo chiude la scheda che c'è sotto
    const key = (e: globalThis.KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); setOpen(false); } };
    const roll = () => setOpen(false);
    addEventListener('click', out, true);
    addEventListener('keydown', key, true);
    addEventListener('wheel', roll, { passive: true });
    return () => {
      removeEventListener('click', out, true);
      removeEventListener('keydown', key, true);
      removeEventListener('wheel', roll);
    };
  }, [open]);

  const m = useMemo(() => dialOf(W, tall, short, sheet), [W, tall, short, sheet]);
  // `ready`: con il carattere vero le larghezze cambiano
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const widths = useMemo(() => chapters.map((c) => textWidth(c.label, 700, m.big)), [chapters, m, ready]);

  // quello che la ghiera legge a ogni fotogramma, fra un disegno di React e l'altro
  const live = useRef({
    along: active, pos: new Spring(active, 150, 23), word: new Spring(now, 150, 22), up: new Spring(0, 260, 30),
    hand: false, fling: null as number | null, raw: active, notch: active, drawn: '', since: 0, creep: false, stay, active,
    /** scelta girando dove la pagina non segue la mano: si resta lì finché ci arriva anche lei */
    wait: null as { stop: number; until: number } | null,
  });
  Object.assign(live.current, { creep: play && steps && !reducedMotion, stay, active });
  live.current.up.to = up ? 1 : 0;
  const act = useRef({ onScrub, onGo });
  act.current = { onScrub, onGo };
  useEffect(() => { live.current.since = performance.now(); }, [active, play]);
  useEffect(() => { const s = live.current.word; s.to += shortWay(s.to, now, n); }, [now, n]);
  // il colpetto fa capire che gira, senza doverlo scrivere
  useEffect(() => { if (hello && !reducedMotion) { live.current.pos.v = 34; live.current.word.v = 9; } }, [hello]);
  useImperativeHandle(handle, () => ({ follow: (pos) => { live.current.along = pos; } }), []);

  useEffect(() => {
    const c = cv.current, g = c?.getContext('2d'), box = zone.current;
    if (!c || !g || !box) return undefined;
    const words = [...box.querySelectorAll<HTMLElement>('.gd-w')], cards = [...box.querySelectorAll<HTMLElement>('.gd-c')], d = Math.min(3, devicePixelRatio || 1);
    c.width = m.w * d;
    c.height = m.h * d;
    const css = getComputedStyle(c), root = document.documentElement, mid = m.w / 2, l = live.current;
    let raf = 0, was = performance.now();

    const land = (stop: number) => {
      l.fling = null;
      if (act.current.onScrub) { act.current.onScrub(null); return; }
      if (stop === l.active) return;
      l.wait = { stop, until: performance.now() + 1600 };
      act.current.onGo(stop);
    };
    const move = (t: number, dt: number) => {
      if (l.hand) return;
      if (l.fling !== null) {
        l.pos.to = l.fling;
        l.pos.step(dt);
        act.current.onScrub?.(clamp(l.pos.x, 0, end));
        if (Math.abs(l.pos.x - l.fling) < 0.02 && Math.abs(l.pos.v) < 0.1) land(l.fling);
        return;
      }
      if (l.wait) {
        if (t > l.wait.until || Math.abs(l.along - l.wait.stop) < 0.3) l.wait = null;
        else { l.pos.to = l.wait.stop; l.pos.step(dt); return; }
      }
      const still = Math.abs(l.along - l.active) < 0.01;
      if (l.creep) {
        l.pos.to = still ? l.active + CREEP * Math.min(1, (t - l.since) / l.stay) : Math.max(l.along, Math.min(l.pos.to, Math.ceil(l.along)));
        l.pos.step(dt);
        return;
      }
      // seguendo la pagina non serve la molla: la muove già lei. Serve dopo un salto, e per tornare sulla tacca
      l.pos.to = l.along;
      if (!still && Math.abs(l.along - l.pos.x) < 0.35 && Math.abs(l.pos.v) < 1) l.pos.set(l.along);
      else l.pos.step(dt);
    };

    const tick = (t: number) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.05, Math.max(0, (t - was) / 1000));
      was = t;
      move(t, dt);
      const pos = l.pos.x, turn = l.word.step(dt), o = l.up.step(dt), ink = css.color, acc = root.style.getPropertyValue('--acc') || ink;
      // ogni tappa che passa sotto il segno fa uno scatto, ma solo se la gira una mano
      if ((l.hand || l.fling !== null) && Math.round(pos) !== l.notch) sound.notch(Math.round(pos));
      l.notch = Math.round(pos);
      const key = `${pos.toFixed(3)} ${turn.toFixed(3)} ${o.toFixed(3)} ${ink} ${acc}`;
      if (key === l.drawn) return;
      l.drawn = key;

      const R = lerp(m.r, m.far, o), step = lerp(m.pitch, m.wide, o) / R, eye = EYE / lerp(0.12, 1, clamp(o));
      // dove cade sullo schermo un punto del cilindro: vale per le tacche e per le copertine, così restano in fila
      const at = (a: number) => (R * Math.sin(a) * eye) / (eye + R * (1 - Math.cos(a)));
      g.setTransform(d, 0, 0, d, 0, 0);
      g.clearRect(0, 0, m.w, m.h);
      const reach = Math.ceil(BACK / step);
      g.fillStyle = ink;
      for (let k = Math.floor((pos - reach) * FINE); k <= (pos + reach) * FINE; k++) {
        const a = (k / FINE - pos) * step;
        if (Math.abs(a) > BACK) continue;
        const i = k / FINE, main = k % FINE === 0 && i >= 0 && i <= end, cos = Math.cos(a), x = mid + at(a);
        const w = (main ? 2.5 : 1) * Math.max(0.5, cos), h = main ? m.long : m.long * 0.45;
        g.globalAlpha = (main ? 1 : 0.42) * clamp((cos - 0.12) / 0.4) * clamp(Math.min(x, m.w - x) / 26);
        g.fillRect(x - w / 2, m.top, w, h);
      }
      // il segno fisso: è la pagina che gli gira sotto
      g.globalAlpha = 1;
      g.fillStyle = acc;
      g.fillRect(mid - 2, m.top - (short ? 4 : 6), 4, m.long + (short ? 8 : 13));

      words.forEach((el, i) => {
        const f = ((((i - turn) % n) + n * 1.5) % n) - n / 2, a = f * m.turn, k = Math.min(1, Math.abs(f)), cos = Math.max(0, Math.cos(a));
        const size = lerp(1, m.small / m.big, k), see = clamp((cos - m.edge) / 0.2) * clamp((n / 2 - Math.abs(f)) / 0.35);
        el.style.transform = `translate(${(mid + m.r * Math.sin(a) - widths[i] / 2).toFixed(2)}px,0) scale(${(size * lerp(1, cos, 0.28)).toFixed(4)},${size.toFixed(4)})`;
        el.style.opacity = see.toFixed(3);
        el.style.fontWeight = String(Math.round(lerp(700, 500, k)));
        el.style.visibility = see > 0.02 ? 'visible' : 'hidden';
      });

      const low = `translateY(${((1 - o) * m.rise).toFixed(1)}px)`;
      if (band.current) band.current.style.transform = low;
      cards.forEach((el, i) => {
        const a = (i - pos) * step, cos = Math.cos(a), see = Math.abs(a) < 1.35 && o > 0.01;
        el.style.visibility = see ? 'visible' : 'hidden';
        if (!see) return;
        const s = lerp(0.84, 1, clamp(1 - Math.abs(i - pos)));
        el.style.transform = `${low} perspective(${EYE}px) translate3d(${(R * Math.sin(a)).toFixed(2)}px,0,${(R * (cos - 1)).toFixed(2)}px) rotateY(${a.toFixed(4)}rad) scale(${s.toFixed(4)})`;
        el.style.opacity = clamp((cos - 0.2) / 0.35).toFixed(3);
      });
    };
    l.drawn = '';
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [m, widths, n, end, short]);

  const later = useRef(0);
  const raise = useCallback((v: boolean, wait = 0) => {
    clearTimeout(later.current);
    if (wait) later.current = window.setTimeout(() => setLift(v), wait);
    else setLift(v);
  }, []);
  useEffect(() => () => clearTimeout(later.current), []);
  useEffect(() => { if (covered) raise(false); }, [covered, raise]);

  const drag = useRef<{ x: number; y: number; on: boolean; v: number; lx: number; lt: number } | null>(null);
  // il clic che arriva dopo averla girata non è una scelta
  const swallow = useRef(false);
  const pitch = () => lerp(m.pitch, m.wide, live.current.up.x);
  const down = (e: PointerEvent) => {
    swallow.current = false;
    if (e.button === 0) drag.current = { x: e.clientX, y: e.clientY, on: false, v: 0, lx: e.clientX, lt: e.timeStamp };
  };
  const move = (e: PointerEvent) => {
    const p = drag.current, l = live.current;
    if (!p) return;
    if (!p.on) {
      const dx = Math.abs(e.clientX - p.x), dy = Math.abs(e.clientY - p.y);
      if (Math.max(dx, dy) < 6) return;
      if (dy > dx) { drag.current = null; return; }
      Object.assign(p, { on: true, lx: e.clientX });
      Object.assign(l, { hand: true, fling: null, wait: null, raw: l.pos.x });
      stop();
      raise(true);
      zone.current?.setPointerCapture(e.pointerId);
      zone.current?.classList.add('grab');
    }
    // a piccoli passi: mentre si alza le tacche si allargano, e la mano deve restare attaccata alla sua
    const dt = Math.max(1, e.timeStamp - p.lt), dx = e.clientX - p.lx;
    p.v = p.v * 0.5 + (dx / dt) * 0.5;
    p.lx = e.clientX;
    p.lt = e.timeStamp;
    l.raw -= dx / pitch();
    l.pos.set(withStops(l.raw, end));
    onScrub?.(clamp(l.pos.x, 0, end));
  };
  const lift_ = (e: PointerEvent) => {
    const p = drag.current, l = live.current;
    drag.current = null;
    zone.current?.classList.remove('grab');
    if (!p?.on) return;
    swallow.current = true;
    l.hand = false;
    const v = e.timeStamp - p.lt > 90 ? 0 : -p.v / pitch();
    l.fling = clamp(Math.round(l.pos.x + clamp(v * 190, -FLING, FLING)), 0, end);
    l.pos.v = clamp(v * 1000, -14, 14);
    if (e.pointerType !== 'mouse') raise(false, LINGER);
  };
  const drop = () => {
    const l = live.current;
    drag.current = null;
    zone.current?.classList.remove('grab');
    if (!l.hand) return;
    l.hand = false;
    l.fling = clamp(Math.round(l.pos.x), 0, end);
    raise(false, LINGER);
  };
  const click = (e: MouseEvent) => {
    if (swallow.current) { swallow.current = false; e.preventDefault(); e.stopPropagation(); return; }
    // un tocco sulle tacche la alza
    if (e.target === cv.current?.parentElement && !up) setOpen(true);
  };
  const enter = (e: PointerEvent) => { if (e.pointerType === 'mouse') raise(true, 140); };
  const leave = (e: PointerEvent) => { if (e.pointerType === 'mouse' && !drag.current?.on) raise(false, 160); };
  // scelta fatta: scende, così si vede dove si è arrivati
  const go = (i: number) => { stop(); setOpen(false); raise(false, 350); onGo(i); };
  const keys = (e: KeyboardEvent) => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    // dentro la scheda di un progetto le frecce cambiano progetto: qui no
    e.stopPropagation();
    stop();
    onGo(clamp(active + d, 0, end));
  };

  const next = places[active + 1];
  const cover = useCover(places[active]?.cover, next?.cover);
  return (
    <nav ref={nav} className={['bar', up ? 'open' : ''].join(' ').trim()} aria-label="Menu e percorso" data-nohold>
      <div ref={band} className="gd-band" style={{ height: m.h + m.rise, transform: `translateY(${m.rise}px)` }} />
      <button
        type="button"
        className="gd-play"
        style={{ width: m.pic, height: m.h }}
        aria-label={play ? 'Pausa' : ended ? 'Ricomincia' : playLabel}
        onClick={() => { setOpen(false); raise(false); if (!play) sound.invite(); toggle(); }}
      >
        <img key={cover} src={cover} alt="" />
        <span><svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d={ICONS[play ? 'pause' : ended ? 'again' : 'play']} fill="currentColor" /></svg></span>
      </button>
      {!tall && (
        <button type="button" className="gd-now" style={{ left: m.pic, maxWidth: m.x0 - m.pic }} aria-expanded={open} aria-label={open ? 'Chiudi le copertine' : 'Apri le copertine'} onClick={() => setOpen(!open)}>
          <strong><Slide text={active ? places[active].short : intro[0]} at={active} /></strong>
          <span>{!active ? intro[1] : next ? `poi ${next.short}` : 'ricomincia'}</span>
        </button>
      )}
      <div
        ref={zone}
        className="gd-zone"
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={lift_}
        onPointerCancel={drop}
        onPointerEnter={enter}
        onPointerLeave={leave}
        onClickCapture={click}
      >
        <ul className="gd-box" style={{ height: m.rise }} {...inert(!up)}>
          {places.map((s) => (
            <li key={s.stop}>
              <button type="button" className="gd-c" data-hang={s.stop} style={{ width: m.side, left: m.cx - m.side / 2 }} aria-label={s.name} aria-current={s.stop === active ? 'step' : undefined} onClick={() => go(s.stop)}>
                {seen && <img src={s.cover} alt="" draggable={false} style={{ height: m.side }} />}
                <span>{s.short}</span>
              </button>
            </li>
          ))}
        </ul>
        <div className="gd-dial" style={{ left: m.x0, width: m.w, height: m.h }}>
          <canvas ref={cv} style={{ width: m.w, height: m.h }} aria-hidden="true" />
          <div className="gd-knob" role="slider" tabIndex={0} aria-label="Punto del percorso" aria-valuemin={1} aria-valuemax={places.length} aria-valuenow={active + 1} aria-valuetext={places[active]?.name} onKeyDown={keys} style={{ left: m.w / 2 }} />
          {chapters.map((c, i) => (
            <button
              key={c.label}
              type="button"
              className="gd-w"
              aria-current={i === now ? 'true' : undefined}
              aria-expanded={i === now ? up : undefined}
              style={{ fontSize: m.big }}
              onClick={() => (i === now ? setOpen(!open) : go(places.findIndex((p) => p.chapter === i)))}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>
      <CallButton small={tall} hello={hello && !seen} onClick={onCall} />
    </nav>
  );
}
