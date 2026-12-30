import { useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type Ref } from 'react';
import { reducedMotion } from '@/lib/motionPreference';
import { sound } from '@/lib/sound/sound';
import { gripAt, gripStep, gripX, seatsOf, type Chapter, type Grip } from '@/lib/toolbar/seats';
import { Wire, type Span } from '@/lib/toolbar/wire';
import CallButton from './CallButton';
import SoundSwitch from './SoundSwitch';

export interface ToolbarHandle {
  /** quanto è pieno il tratto della tappa in cui si è, da 0 a 1 */
  fill: (v: number) => void;
}

interface Props {
  chapters: Chapter[];
  /** la tappa in cui si è, contandole tutte in fila */
  active: number;
  /** in quanto tempo la scena arriva a una tappa: la barra ci arriva insieme */
  pace?: number;
  handle?: Ref<ToolbarHandle>;
  /** il foglio della call si presenta una volta, all'arrivo */
  hello?: boolean;
  /** sopra c'è una finestra: la corda non sente il cursore */
  covered?: boolean;
  onGo: (i: number) => void;
  /** il cursore sta sul nome di una tappa: ci si affaccia. Null quando se ne va */
  onPeek?: (i: number | null) => void;
  /** la barra trascinata: a che tappa si è, anche a metà fra due. Null quando la si lascia */
  onScrub?: (pos: number | null) => void;
  onCall: () => void;
}

/** Quanto ci si deve spostare perché sia un trascinamento e non un clic mosso. */
const GRAB = 6;
/** Quanto si solleva la corda per far leggere il nome: sotto un dito di più, perché il dito copre. */
const LIFT = { mouse: 38, touch: 54 };

/**
 * La barra in fondo allo schermo, la stessa in ogni pagina e sopra le schede dei progetti. A sinistra il suono, a destra
 * «Prenota una call», in mezzo il menu, che è anche il percorso: il capitolo in cui si è sta aperto con i nomi delle sue tappe.
 * Il bordo in alto è una corda (lib/toolbar/wire.ts): i tratti accesi dicono fin dove si è arrivati, il cursore la pizzica,
 * e afferrandola si scorre tutto il sito come un montaggio. Dove i nomi non ci stanno resta «Menu».
 */
export default function Toolbar({ chapters, active, pace = 420, handle, hello, covered, onGo, onPeek, onScrub, onCall }: Props) {
  const bar = useRef<HTMLElement>(null);
  const lane = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const tip = useRef<HTMLParagraphElement>(null);
  const wire = useRef<Wire | null>(null);
  const [size, setSize] = useState({ W: 0, x: 0, wire: 0, top: 0 });
  const [ask, setAsk] = useState<{ labels: number[]; names: number[][] }>();
  const [over, setOver] = useState<string | null>(null);
  const [grip, setGrip] = useState<Grip | null>(null);
  const [menu, setMenu] = useState(false);
  const press = useRef<{ id: number; x: number; grip: Grip | null; lift: number } | null>(null);
  // finito di trascinare, il browser manda comunque un clic: non deve portare da un'altra parte
  const dragged = useRef(false);

  const flat = useMemo(() => chapters.flatMap((ch, c) => ch.stops.map((s, i) => ({ ...s, c, i }))), [chapters]);
  const first = useMemo(() => chapters.map((_, c) => chapters.slice(0, c).reduce((n, ch) => n + ch.stops.length, 0)), [chapters]);
  const here = flat[active] ?? flat[0];
  const open = here?.c ?? 0;

  useImperativeHandle(handle, () => ({ fill: (v) => wire.current?.fill(v) }), []);

  useEffect(() => {
    if (!canvas.current) return undefined;
    const w = new Wire(canvas.current, reducedMotion, sound.hear);
    wire.current = w;
    // acceso il suono la corda si sveglia da sola
    const off = sound.subscribe(() => w.wake());
    return () => { off(); w.dispose(); wire.current = null; };
  }, []);

  useEffect(() => {
    const nav = bar.current, el = lane.current;
    if (!nav || !el) return undefined;
    const g = document.createElement('canvas').getContext('2d');
    // le larghezze vere dei nomi, nel carattere del momento: una stima dalle lettere tagliava i più corti
    const look = () => {
      const b = nav.getBoundingClientRect(), l = el.getBoundingClientRect();
      const css = getComputedStyle(el);
      const call = nav.querySelector('.bar-call')?.getBoundingClientRect().left ?? b.right;
      setSize({ W: l.width - (parseFloat(css.paddingRight) || 0), x: l.left, wire: Math.round(call), top: innerHeight - nav.offsetHeight });
      if (!g) return;
      const track = parseFloat(css.letterSpacing) || 0;
      const wide = (text: string, weight: number) => {
        g.font = `${weight} ${css.fontSize} ${css.fontFamily}`;
        return Math.ceil(g.measureText(text).width + track * text.length) + 1;
      };
      setAsk({ labels: chapters.map((ch) => wide(ch.label, ch.stops.length === 1 ? 600 : 500)), names: chapters.map((ch) => ch.stops.map((s) => wide(s.short, 600))) });
    };
    const see = new ResizeObserver(look);
    see.observe(nav);
    see.observe(el);
    let on = true;
    void document.fonts.ready.then(() => { if (on) look(); });
    return () => { on = false; see.disconnect(); };
  }, [chapters]);

  const seats = useMemo(() => (ask && size.W ? seatsOf({ ...ask, open, at: here?.i ?? 0, W: size.W }) : null), [ask, size.W, open, here?.i]);
  const slim = seats?.fit === 'menu';
  const n = flat.length;
  // sul telefono i tratti del capitolo corrono per tutta la corda, da un bordo alla call
  const run = useMemo(() => (slim ? { x: 0, W: size.wire - 6 } : { x: size.x, W: size.W }), [slim, size]);

  useEffect(() => { wire.current?.size(size.wire); }, [size.wire]);
  useEffect(() => {
    if (!seats || !wire.current) return;
    const spans: Span[] = [];
    let at = 0;
    chapters.forEach((ch, c) => {
      const lit = over === `c${c}`;
      if (!ch.stops.length) { if (!slim && !grip) spans.push({ x: size.x + seats.labels[c], w: ask?.labels[c] ?? 0, on: lit ? 1 : 0, ghost: true }); return; }
      ch.stops.forEach((_, s) => {
        const i = first[c] + s;
        if (i === active) at = spans.length;
        const on = i <= active || lit || over === `s${i}` ? 1 : 0;
        // afferrata, ogni tratto finisce nel punto del righello in cui sta la sua tappa
        if (grip) { const a = i ? gripX(i - 1, grip, n, run.W) + 3 : 0; spans.push({ x: run.x + a, w: Math.max(0, gripX(i, grip, n, run.W) - a), on }); return; }
        const seat = slim && c === open ? { x: ((run.W + 4) / ch.stops.length) * s, w: (run.W + 4) / ch.stops.length - 4 } : seats.stops[c][s];
        spans.push({ x: run.x + seat.x, w: seat.w, on });
      });
    });
    wire.current.aim(spans, at, grip ? 160 : pace);
  }, [seats, ask, chapters, first, active, over, grip, pace, slim, size, run, n, open]);

  // il cursore pizzica la corda ogni volta che entra nella barra o ne esce
  useEffect(() => {
    if (covered) { wire.current?.away(); return undefined; }
    const move = (e: globalThis.PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const k = wire.current?.touch(e.clientX, size.top - e.clientY, e.timeStamp);
      if (k) sound.pluck(e.clientX / innerWidth, k);
    };
    const away = () => wire.current?.away();
    addEventListener('pointermove', move, { passive: true });
    document.addEventListener('pointerleave', away);
    return () => { removeEventListener('pointermove', move); document.removeEventListener('pointerleave', away); };
  }, [covered, size.top]);

  /** La corda si solleva in un punto, e lì dentro sta scritto dove si è. */
  const raise = useCallback((x: number, text: string, h: number) => {
    const w = (ask?.names.flat()[flat.findIndex((s) => s.short === text)] ?? 60) + 12;
    const at = Math.min(size.wire - w / 2 - 22, Math.max(w / 2 + 14, x));
    tip.current?.style.setProperty('--x', `${at.toFixed(1)}px`);
    tip.current?.style.setProperty('--h', `${h}px`);
    wire.current?.raise(at, w, h);
  }, [ask, flat, size.wire]);

  const down = (e: PointerEvent) => {
    dragged.current = false;
    if (e.button !== 0 || !onScrub || (e.target as Element).closest('.bar-panel')) return;
    press.current = { id: e.pointerId, x: e.clientX, grip: null, lift: e.pointerType === 'mouse' ? LIFT.mouse : LIFT.touch };
  };
  const move = (e: PointerEvent) => {
    const p = press.current;
    if (!p || p.id !== e.pointerId || !onScrub) return;
    if (!p.grip) {
      if (Math.abs(e.clientX - p.x) < GRAB) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      p.x = e.clientX;
      p.grip = gripAt(e.clientX - run.x, active, n, run.W);
      dragged.current = true;
      onPeek?.(null);
      setOver(null);
      setMenu(false);
      setGrip(p.grip);
    }
    const at = gripStep(e.clientX - p.x, p.grip, n, run.W);
    const a = Math.floor(at);
    const x0 = gripX(a, p.grip, n, run.W), x1 = gripX(Math.min(n - 1, a + 1), p.grip, n, run.W);
    raise(run.x + x0 + (at - a) * (x1 - x0), flat[Math.round(at)].short, p.lift);
    onScrub(at);
  };
  const up = () => {
    if (press.current?.grip) { onScrub?.(null); setGrip(null); wire.current?.raise(null); }
    press.current = null;
  };

  const keys = (e: KeyboardEvent) => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!d) return;
    const all = [...(lane.current?.querySelectorAll<HTMLElement>('.bar-ch,.bar-st:not([data-shut])') ?? [])];
    const i = all.indexOf(e.target as HTMLElement);
    if (i < 0) return;
    e.preventDefault();
    // dentro la scheda di un progetto le frecce cambiano progetto: qui no
    e.stopPropagation();
    all[i + d]?.focus();
  };

  useEffect(() => {
    if (!menu) return undefined;
    const esc = (e: globalThis.KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); setMenu(false); } };
    // fuori dal pannello resta solo il nome in alto, che riporta all'inizio
    const out = (e: globalThis.MouseEvent) => { if (!bar.current?.contains(e.target as Node)) setMenu(false); };
    addEventListener('keydown', esc, true);
    addEventListener('click', out);
    return () => { removeEventListener('keydown', esc, true); removeEventListener('click', out); };
  }, [menu]);
  useEffect(() => { if (!slim) setMenu(false); }, [slim]);

  /** Dove il nome non ci sta lo dice la corda, sollevandosi. */
  const hover = (key: string | null, i?: number, bare?: boolean) => (e: PointerEvent) => {
    if (e.pointerType !== 'mouse' || press.current?.grip) return;
    setOver(key);
    if (i !== undefined) onPeek?.(key ? i : null);
    if (!bare || i === undefined) return;
    const r = e.currentTarget.getBoundingClientRect();
    if (key) raise(r.left + r.width / 2, flat[i].short, 32);
    else wire.current?.raise(null);
  };
  const pick = (i: number) => { setMenu(false); wire.current?.raise(null); onGo(i); };
  const hinted = !grip && seats?.fit === 'one' && !!over?.startsWith('s') && over !== `s${active}`;
  // mentre la corda si abbassa il nome resta quello che si stava leggendo
  const said = useRef('');
  if (grip) said.current = here?.short ?? '';
  else if (hinted) said.current = flat[Number(over?.slice(1))]?.short ?? '';

  const voice = (ch: Chapter, c: number, className: string, style?: CSSProperties) => {
    const props = { className, style, 'aria-current': c === open ? ('true' as const) : undefined, onPointerEnter: hover(`c${c}`), onPointerLeave: hover(null) };
    return ch.href
      ? <a href={ch.href} {...props}>{ch.label}</a>
      : <button type="button" {...props} onClick={() => pick(first[c])}>{ch.label}</button>;
  };

  return (
    <nav
      ref={bar}
      className={['bar t-ui', grip ? 'grab' : '', menu ? 'open' : '', hinted ? 'hint' : ''].join(' ').trim()}
      data-fit={seats?.fit}
      aria-label="Menu e percorso"
      data-grab
      data-nohold
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onKeyDown={keys}
      onClickCapture={(e) => { if (dragged.current) { e.preventDefault(); e.stopPropagation(); dragged.current = false; } }}
    >
      <canvas ref={canvas} className="bar-wire" aria-hidden="true" />
      <SoundSwitch />
      <div ref={lane} className="bar-lane">
        {!slim && (
          <ol>
            {chapters.map((ch, c) => (
              <li key={ch.label}>
                {voice(ch, c, c === open && ch.stops.length < 2 ? 'bar-ch now' : 'bar-ch', { '--x': `${(seats?.labels[c] ?? 0).toFixed(1)}px` } as CSSProperties)}
                {ch.stops.length > 1 && (
                  <ol>
                    {ch.stops.map((s, k) => {
                      const i = first[c] + k;
                      const seat = seats?.stops[c][k] ?? { x: 0, w: 0 };
                      const shut = c !== open || seats?.fit === 'none';
                      const bare = seats?.fit === 'one' && i !== active;
                      return (
                        <li key={s.name}>
                          <button
                            type="button"
                            className="bar-st"
                            data-shut={shut || undefined}
                            data-bare={bare || undefined}
                            tabIndex={!shut && i === active ? 0 : -1}
                            aria-hidden={shut || undefined}
                            aria-current={i === active ? 'step' : undefined}
                            aria-label={`${s.short}: ${s.name}`}
                            style={{ '--x': `${seat.x.toFixed(1)}px`, '--w': `${seat.w.toFixed(1)}px` } as CSSProperties}
                            onClick={() => pick(i)}
                            onPointerEnter={hover(`s${i}`, i, bare)}
                            onPointerLeave={hover(null, i, bare)}
                          >
                            <span>{s.short}</span>
                          </button>
                        </li>
                      );
                    })}
                  </ol>
                )}
              </li>
            ))}
          </ol>
        )}
        {slim && <button type="button" className="bar-menu" aria-expanded={menu} aria-controls="bar-panel" onClick={() => setMenu(!menu)}>{menu ? 'Chiudi' : 'Menu'}</button>}
      </div>
      {slim && (
        <div id="bar-panel" className="bar-panel" aria-hidden={!menu}>
          <ul className="t-display">
            {/* all'inizio si torna dal nome, che resta in alto */}
            {chapters.map((ch, c) => (c ? <li key={ch.label} style={{ '--i': c } as CSSProperties}>{voice(ch, c, 'bar-big')}</li> : null))}
          </ul>
        </div>
      )}
      <CallButton hello={hello} onClick={() => { setMenu(false); onCall(); }} />
      <p ref={tip} className="bar-tip" aria-hidden="true">{said.current}</p>
    </nav>
  );
}
