import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';
import { barSeats, gripAt, gripStep, gripX, ROOMY, type Grip } from '@/lib/scene/bar';
import type { Step } from '@/lib/scene/steps';
import SoundSwitch from './SoundSwitch';

/** L'azione del momento, a destra: cambia con il capitolo. */
export interface Tool { label: string; href?: string; onClick?: () => void }

interface Props {
  steps: Step[];
  /** la tappa su cui si è */
  active: number;
  tool: Tool;
  /** telefono in verticale: solo i tratti del capitolo, senza scritte né azione */
  slim: boolean;
  /** su telefono, all'apertura, il posto della tappa dice cosa faccio: il titolo lì riempie lo schermo da solo */
  intro: string;
  onGo: (i: number) => void;
  /** il cursore sta sul nome di una tappa: ci si affaccia. Null quando se ne va */
  onPeek: (i: number | null) => void;
  /** la barra trascinata: a che tappa si è, anche a metà fra due. Null quando la si lascia */
  onScrub: (pos: number | null) => void;
}

/** Quanto ci si deve spostare perché sia un trascinamento e non un clic mosso. */
const GRAB = 6;

/**
 * La barra in basso, la stessa in ogni capitolo: il percorso con tutte le sue tappe e, a destra, la cosa più utile
 * da fare lì. Il capitolo in cui si è sta aperto con i nomi, gli altri sono trattini. Si clicca una tappa per andarci,
 * oppure si prende la barra e la si trascina: la scena scorre sotto, avanti e indietro, come un montaggio.
 * Col Tab si entra una volta sola, sulla tappa attuale; con le frecce si passa da una all'altra.
 */
export default function RouteBar({ steps, active, tool, slim, intro, onGo, onPeek, onScrub }: Props) {
  const lane = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLElement>(null);
  const [W, setW] = useState(0);
  const [need, setNeed] = useState<number[]>();
  const [grip, setGrip] = useState<Grip | null>(null);
  const press = useRef<{ id: number; x: number; grip: Grip | null } | null>(null);
  // finito di trascinare, il browser manda comunque un clic: non deve portare da un'altra parte
  const dragged = useRef(false);

  useEffect(() => {
    const el = lane.current;
    if (!el) return undefined;
    const g = document.createElement('canvas').getContext('2d');
    // la larghezza vera dei nomi, nel carattere del momento: una stima dalle lettere tagliava i più corti
    const look = () => {
      setW(el.clientWidth);
      if (!g) return;
      const css = getComputedStyle(el);
      g.font = `${css.fontWeight} ${css.fontSize} ${css.fontFamily}`;
      const track = parseFloat(css.letterSpacing) || 0;
      setNeed(steps.map((s) => Math.ceil(g.measureText(s.short).width + track * s.short.length) + 2));
    };
    const see = new ResizeObserver(look);
    see.observe(el);
    let on = true;
    void document.fonts.ready.then(() => { if (on) look(); });
    return () => { on = false; see.disconnect(); };
  }, [steps]);

  const n = steps.length;
  const roomy = !slim && W > ROOMY;
  const seats = barSeats(steps.map((s) => s.chapter), active, W, roomy ? need : undefined, slim);
  const here = steps[active];
  // un capitolo di una sola tappa lo dice già il menu: scriverlo due volte non aggiunge niente
  const alone = steps.filter((s) => s.chapter === here.chapter).length === 1;

  const down = (e: PointerEvent) => {
    dragged.current = false;
    if (e.button !== 0 || (e.target as Element).closest('.bar-tool,.bar-snd')) return;
    press.current = { id: e.pointerId, x: e.clientX, grip: null };
  };
  const move = (e: PointerEvent) => {
    const p = press.current;
    if (!p || p.id !== e.pointerId || !lane.current) return;
    if (!p.grip) {
      if (Math.abs(e.clientX - p.x) < GRAB) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      p.x = e.clientX;
      p.grip = gripAt(e.clientX - lane.current.getBoundingClientRect().left, active, n, W);
      dragged.current = true;
      onPeek(null);
      setGrip(p.grip);
    }
    const at = gripStep(e.clientX - p.x, p.grip, n, W);
    // la testa segue il dito senza passare per lo stato: a ogni movimento, non a ogni disegno
    const a = Math.floor(at);
    const x = gripX(a, p.grip, n, W) + (at - a) * (gripX(Math.min(n - 1, a + 1), p.grip, n, W) - gripX(a, p.grip, n, W));
    head.current?.style.setProperty('--x', `${x.toFixed(1)}px`);
    onScrub(at);
  };
  const up = () => {
    if (press.current?.grip) { onScrub(null); setGrip(null); }
    press.current = null;
  };

  const keys = (e: KeyboardEvent, i: number) => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    (lane.current?.querySelectorAll('li')[i + d]?.firstElementChild as HTMLElement | null)?.focus();
  };

  const rest = seats[active];
  return (
    <nav
      className={['bar t-ui', grip ? 'grab' : '', roomy ? 'roomy' : ''].join(' ').trim()}
      aria-label="Percorso"
      data-grab
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onClickCapture={(e) => { if (dragged.current) { e.preventDefault(); e.stopPropagation(); dragged.current = false; } }}
    >
      <p className={!grip && active === 0 ? 'bar-now is-intro' : 'bar-now'} aria-hidden="true">{grip ? [here.tag, here.short === here.tag ? '' : here.short].join('  ') : active === 0 ? intro : alone || slim ? '' : here.tag}</p>
      <div ref={lane} className="bar-lane">
        <ol>
          {steps.map((s, i) => {
            const open = s.chapter === here.chapter;
            const seat = grip ? { x: gripX(i, grip, n, W), w: 1 } : seats[i];
            return (
              <li
                key={`${s.tag}${s.name}`}
                className={[s.first ? 'first' : '', open ? 'open' : '', i < active ? 'past' : '', i === active ? 'here' : ''].join(' ').trim() || undefined}
                style={{ '--x': `${seat.x.toFixed(1)}px`, '--w': `${seat.w.toFixed(1)}px`, '--r': (seat.x / Math.max(1, W)).toFixed(3) } as CSSProperties}
              >
                {open || roomy ? (
                  <button
                    type="button"
                    tabIndex={i === active ? 0 : -1}
                    aria-current={i === active ? 'step' : undefined}
                    aria-label={`${s.tag}: ${s.name}`}
                    onClick={() => onGo(i)}
                    onKeyDown={(e) => keys(e, i)}
                    onPointerEnter={(e) => { if (e.pointerType === 'mouse' && !press.current) onPeek(i); }}
                    onPointerLeave={(e) => { if (e.pointerType === 'mouse') onPeek(null); }}
                  >
                    <span>{s.short || (open ? '' : s.tag)}</span>
                  </button>
                ) : null}
              </li>
            );
          })}
        </ol>
        <i ref={head} className="bar-head" aria-hidden="true" style={grip || !rest ? undefined : ({ '--x': `${(rest.x + rest.w).toFixed(1)}px` } as CSSProperties)} />
      </div>
      <SoundSwitch />
      {/* sul telefono l'azione la fa già il menu, che sta subito sotto: due righe di voci si pestavano i piedi */}
      {slim ? null : tool.href ? (
        <a key={tool.label} className="bar-tool" href={tool.href} download>{tool.label}</a>
      ) : (
        <button key={tool.label} type="button" className="bar-tool" onClick={tool.onClick}>{tool.label}</button>
      )}
    </nav>
  );
}
