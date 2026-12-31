import Kern from './Kern';
import { useEffect, useRef, useState, type FocusEvent, type KeyboardEvent, type MouseEvent, type PointerEvent } from 'react';
import type { WorkMedia } from '@/data/allWorks';
import Odometer from './Odometer';
import { filmOf } from '@/lib/films';
import { fitText } from '@/lib/fitText';
import { reducedMotion as still } from '@/lib/motionPreference';

/** Una voce della parete: con `href` ha una scheda sua, senza si guarda soltanto. */
export interface WallWork { name: string; what: string; more?: string; media: WorkMedia[]; href?: string }

interface Props {
  works: WallWork[];
  /** schermo in verticale: le immagini di un lavoro stanno in fila invece che una sull'altra */
  tall: boolean;
  /** sopra c'è una finestra: qui sotto non scorre niente */
  paused: boolean;
  /** `from`: l'immagine da cui si entra nella scheda, dov'è adesso sullo schermo */
  onOpen: (href: string, from: HTMLElement | null) => void;
}

/** Quanto resta un'immagine, e quanto un video, prima di passare alla prossima. */
const LOOK = 2000;
const WATCH = 7000;

/** Un nome corto non si spezza a fine riga; uno lungo sì, altrimenti sul telefono uscirebbe. */
const WHOLE = 17;

interface Shown { cur: WorkMedia; prev: WorkMedia | null; n: number }

/**
 * Tutti i lavori insieme: i nomi scritti di seguito, grandi, come un testo solo, e accanto le immagini di quello acceso.
 * Finché nessuno tocca niente si accendono uno dopo l'altro; il cursore, il dito o il Tab prendono il comando.
 */
export default function AllWorks({ works, tall, paused, onOpen }: Props) {
  const [at, setAt] = useState(0);
  const [shot, setShot] = useState(0);
  const [held, setHeld] = useState(false);
  const work = works[at];
  const want = work.media[shot] ?? work.media[0];
  const [shown, setShown] = useState<Shown>({ cur: want, prev: null, n: 0 });
  const box = useRef<HTMLDivElement>(null);
  const text = useRef<HTMLUListElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  // in fila si mostrano le immagini del lavoro la cui prima foto è pronta: fino a quel momento restano quelle di prima
  const row = works.find((w) => w.media.includes(shown.cur)) ?? work;

  // l'immagine nuova entra solo quando è pronta: con una rete lenta si resta su quella di prima, mai su un vuoto
  useEffect(() => {
    let on = true;
    const im = new Image();
    im.src = want.src;
    void im.decode().catch(() => undefined).then(() => {
      if (on) setShown((s) => (s.cur === want ? s : { cur: want, prev: s.cur, n: s.n + 1 }));
    });
    return () => { on = false; };
  }, [want]);

  // la prossima si prepara mentre si guarda questa
  const next = work.media[shot + 1] ?? works[(at + 1) % works.length].media[0];
  const ready = shown.cur === want;
  useEffect(() => {
    if (!ready || paused || still) return undefined;
    new Image().src = next.src;
    // chi tiene il cursore su un nome vede girare le sue immagini, senza che il nome cambi
    if (held && work.media.length < 2) return undefined;
    const id = window.setTimeout(() => {
      if (shot + 1 < work.media.length) setShot(shot + 1);
      else { if (!held) setAt((at + 1) % works.length); setShot(0); }
    }, want.video ? WATCH : LOOK);
    return () => clearTimeout(id);
  }, [ready, paused, held, at, shot, want, next, work, works]);

  useEffect(() => {
    const b = box.current;
    const t = text.current;
    if (!b || !t) return undefined;
    let on = true;
    const look = () => { if (on && b.clientHeight) fitText(t, b, 15, 92); };
    const see = new ResizeObserver(look);
    see.observe(b);
    void document.fonts.ready.then(look);
    return () => { on = false; see.disconnect(); };
  }, [works]);

  // la fila scorre fino all'immagine di turno, a meno che il dito non la stia già muovendo
  useEffect(() => {
    const el = strip.current?.children[shot] as HTMLElement | undefined;
    if (el && !held) strip.current?.scrollTo({ left: el.offsetLeft, behavior: still ? 'auto' : 'smooth' });
  }, [shot, held, shown]);

  /** L'immagine che si sta guardando: da lì parte la scheda. In fila è quella più vicina al bordo sinistro. */
  const view = (): HTMLElement | null => {
    const all = [...(stage.current?.querySelectorAll<HTMLElement>('.aw-shot:not(.out)') ?? [])];
    const left = strip.current?.getBoundingClientRect().left ?? 0;
    return all.sort((a, b) => Math.abs(a.getBoundingClientRect().left - left) - Math.abs(b.getBoundingClientRect().left - left))[0] ?? null;
  };

  const point = (i: number) => {
    setHeld(true);
    if (i !== at) { setAt(i); setShot(0); }
  };
  const act = (i: number) => (e: MouseEvent | KeyboardEvent) => {
    if ('key' in e ? e.key !== 'Enter' && e.key !== ' ' : e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    const { href } = works[i];
    // col dito il primo tocco mostra il lavoro, il secondo apre la scheda. Il cursore l'ha già mostrato passandoci sopra
    if (i === at && href) onOpen(href, view());
    else point(i);
  };

  return (
    <div className="aw">
      <div ref={box} className="aw-box" onPointerLeave={(e) => { if (e.pointerType === 'mouse') setHeld(false); }} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setHeld(false); }}>
        <ul ref={text} className="aw-names" aria-label="Tutti i lavori">
          {works.map((w, i) => {
            const on = {
              className: w.name.length <= WHOLE ? 'aw-name whole' : 'aw-name',
              'aria-current': i === at ? ('true' as const) : undefined,
              onPointerEnter: (e: PointerEvent) => { if (e.pointerType === 'mouse') point(i); },
              onFocus: (e: FocusEvent) => { if (e.currentTarget.matches(':focus-visible')) point(i); },
              onClick: act(i),
            };
            return (
              <li key={w.name}>
                {w.href
                  ? <a href={w.href} {...on}><Kern>{w.name}</Kern></a>
                  : <span role="button" tabIndex={0} {...on} onKeyDown={act(i)}><Kern>{w.name}</Kern></span>}
                {i < works.length - 1 ? ', ' : '.'}
              </li>
            );
          })}
        </ul>
      </div>
      <figure className="aw-view">
        <div className={work.href ? 'aw-stage open' : 'aw-stage'} ref={stage} onClick={() => { if (work.href) onOpen(work.href, view()); }}>
          {tall ? (
            <div key={row.name} ref={strip} className="aw-strip" role="group" aria-label={`Immagini di ${work.name}`} tabIndex={0} onPointerDown={() => setHeld(true)}>
              {row.media.map((m) => <Shot key={m.src} media={m} />)}
            </div>
          ) : (
            <>
              {shown.prev && !still && <Shot key={shown.n - 1} media={shown.prev} out />}
              <Shot key={shown.n} media={shown.cur} />
            </>
          )}
        </div>
        <figcaption className="t-body">
          <span>
            {/* l'anno in fondo gira nei suoi rulli quando cambia lavoro: le parole si scambiano e basta */}
            {work.what.split(/(\d{4})/).map((t, i) => (i % 2 ? <Odometer key={i - work.what.split(/(\d{4})/).length} value={t} /> : t))}
            {work.more && <span className="aw-more">{work.more}</span>}
          </span>
          {work.href && <a href={work.href} className="t-action" onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); onOpen(work.href!, view()); }}>Apri il progetto</a>}
        </figcaption>
      </figure>
    </div>
  );
}

function Shot({ media, out }: { media: WorkMedia; out?: boolean }) {
  const cls = out ? 'aw-shot out' : 'aw-shot';
  if (media.video && !still) {
    return <video className={cls} src={filmOf(media.video)} poster={media.src} muted loop playsInline autoPlay aria-label={media.alt} />;
  }
  return <img className={cls} src={media.src} alt={out ? '' : media.alt} draggable={false} />;
}
