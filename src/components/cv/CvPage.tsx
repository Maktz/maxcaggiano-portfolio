import Kern from '@/components/sistema/Kern';
import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react';
import { CV_ENTRIES, CV_INTRO, CV_PDF, CV_SECTIONS, LINKEDIN_URL, SATELLITES, type CvEntry, type CvMedia } from '@/data/cv';
import { arrival, readingIndex, shares } from '@/lib/cv/mass';
import { MassScene, type Placement } from '@/lib/cv/massScene';
import { filmOf } from '@/lib/films';
import { lerp, ss } from '@/lib/scene/math';
import { edgeMargin } from '@/lib/scene/journey';
import { alongStops } from '@/lib/scene/steps';
import { reducedMotion } from '@/lib/motionPreference';
import { slugOf } from '@/lib/projectPath';
import { mindSound, sound } from '@/lib/sound/sound';
import type { Chapter } from '@/lib/toolbar/places';
import { viewportSize } from '@/lib/viewport';
import CallModal from '../sistema/CallModal';
import Odometer from '../sistema/Odometer';
import HeadLinks from '../sistema/HeadLinks';
import Toolbar, { type ToolbarHandle } from '../sistema/Toolbar';
import CvPaper from './CvPaper';

/** Le sezioni del CV che sono una tappa nella barra, con il nome che hanno lì. Le certificazioni stanno negli studi. */
const STOP_OF: Record<string, string> = { 'Talk e docenze': 'Talk', Formazione: 'Studi', 'In breve': 'In breve' };

/** La stessa barra del sito, con le sezioni di questa pagina: ognuna è una tappa sola. Al sito si torna dal nome e da «Portfolio». */
const CHAPTERS: Chapter[] = [
  ['Profilo', CV_INTRO.name],
  ['Esperienze', 'Esperienze'],
  ...CV_SECTIONS.filter((sec) => STOP_OF[sec.title]).map((sec) => [STOP_OF[sec.title], sec.title]),
  ['Satelliti', 'Ogni pianeta ha anche i suoi satelliti'],
].map(([short, name]) => ({ label: short, stops: [{ short, name, cover: `/tappe/cv-${slugOf(short)}.webp` }] }));

/** Il CV suona nella tonalità di «Chi sono», nello spartito del sito. */
const SPOT = { place: 'io', step: 0 };
/** Con il play il CV scorre come i titoli di coda, a passo di lettura: pixel al secondo. */
const ROLL = 58;
const stopEls = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('.cv [data-stop]')];
/** Dove si posa la pagina per ogni tappa. */
const stopTops = (): number[] => stopEls().map((el, i) => (i ? el.getBoundingClientRect().top + scrollY - (parseFloat(getComputedStyle(el).scrollMarginTop) || 0) : 0));

/** L'anteprima segue il cursore in altezza e resta a sinistra della colonna, sopra la sfera: i nomi non si coprono mai. */
function follow(e: PointerEvent<HTMLDivElement>) {
  const img = e.currentTarget.querySelector<HTMLElement>('.cv-peek');
  if (!img || e.pointerType !== 'mouse') return;
  const { offsetWidth: w, offsetHeight: h } = img;
  const x = Math.max(16, e.currentTarget.getBoundingClientRect().left - w - 28);
  const y = Math.min(window.innerHeight - h - 16, Math.max(16, e.clientY - h / 2));
  img.style.transform = `translate(${x}px, ${y}px)`;
}

/** Un video dei satelliti: gira da solo mentre è in vista. Con il moto ridotto resta la copertina. */
function Clip({ m }: { m: CvMedia }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current;
    if (!v || reducedMotion) return undefined;
    // se il browser rifiuta l'avvio, resta la copertina
    const io = new IntersectionObserver(([i]) => { if (i.isIntersecting) v.play().catch(() => {}); else v.pause(); }, { threshold: 0.3 });
    io.observe(v);
    return () => io.disconnect();
  }, []);
  return <video ref={ref} className="cv-media" src={m.video && filmOf(m.video)} poster={m.src} aria-label={m.alt} muted loop playsInline preload="none" />;
}

/** Una riga per esperienza: quando e dove a sinistra, il resto a destra. L'immagine si affaccia accanto al cursore. */
function Entry({ e }: { e: CvEntry }) {
  return (
    <article className="cv-entry cv-has" data-entry onPointerMove={follow}>
      <p className="cv-when t-ui"><span>{e.period}</span>{e.place && <span>{e.place}</span>}</p>
      <div className="cv-text">
        <h3 className="t-display cv-org"><Kern>{e.org}</Kern></h3>
        <p className="t-lead">{e.role}</p>
        <p className="t-body">{e.body}</p>
        {e.stats && <p className="cv-stats t-body">{e.stats.map(([n, what]) => <span key={what}><b><Odometer value={n} /></b> {what}</span>)}</p>}
        {e.points?.map((p) => <p key={p} className="t-body">{p}.</p>)}
        {e.clients && (
          <>
            <dl className="cv-rows t-body">{e.clients.map(([who, what]) => <div key={who}><dt>{who}</dt><dd>{what}</dd></div>)}</dl>
            <a className="o-open t-action" href="/#tutti-i-lavori">Guarda tutti i lavori</a>
          </>
        )}
      </div>
      {e.media && <img className="cv-peek" src={e.media.src} alt="" width={1240} height={827} loading="lazy" />}
    </article>
  );
}

/**
 * Il CV: la nebulosa si forma con la carriera. A sinistra la sfera, a destra le esperienze, dalla più importante;
 * ognuna porta la sua polvere quando la si legge. I testi ci sono da subito, l'animazione non li trattiene.
 */
export default function CvPage() {
  const [call, setCall] = useState(false);
  const hang = useCallback(() => setCall(false), []);
  const [stop, setStop] = useState(0);
  const [ended, setEnded] = useState(false);
  const barRef = useRef<ToolbarHandle>(null);
  const mainRef = useRef<HTMLElement>(null);

  // la ghiera in fondo gira con la lettura e dice la sezione in cui si è
  const aimed = useRef({ i: 0, y: 0 });
  useEffect(() => {
    const read = () => {
      const line = viewportSize()[1] * 0.45;
      const tops = stopEls().map((el) => el.getBoundingClientRect().top);
      // appena scelta una sezione è quella, anche se è corta e a metà schermo si legge già la successiva
      const { i, y } = aimed.current;
      const at = Math.abs(scrollY - y) < 3 ? i : Math.max(0, tops.filter((t) => t <= line).length - 1);
      setStop(at);
      setEnded(scrollY >= document.documentElement.scrollHeight - innerHeight - 4);
      barRef.current?.follow(alongStops(scrollY, stopTops()));
    };
    read();
    addEventListener('scroll', read, { passive: true });
    addEventListener('resize', read);
    return () => { removeEventListener('scroll', read); removeEventListener('resize', read); };
  }, []);
  const goTo = (i: number) => {
    window.scrollTo({ top: stopTops()[i], behavior: 'instant' as ScrollBehavior });
    aimed.current = { i, y: scrollY };
    // si arriva subito, senza vedere passare il resto; solo l'opacità, perché le anteprime sono fissate allo schermo
    if (!reducedMotion) mainRef.current?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 420, easing: 'ease-out' });
  };
  const scrub = (pos: number | null) => {
    if (pos === null) return;
    const tops = stopTops();
    const a = Math.floor(pos);
    window.scrollTo({ top: lerp(tops[a], tops[Math.min(tops.length - 1, a + 1)], pos - a), behavior: 'instant' as ScrollBehavior });
    aimed.current = { i: Math.round(pos), y: scrollY };
  };

  // la pagina si muove di frazioni di pixel, ma chi la legge ne dà indietro il numero intero: il conto si tiene qui
  const rolled = useRef(0);
  const roll = (dt: number): boolean => {
    if (Math.abs(rolled.current - scrollY) > 2) rolled.current = scrollY;
    rolled.current += ROLL * dt;
    window.scrollTo({ top: rolled.current, behavior: 'instant' as ScrollBehavior });
    return rolled.current < document.documentElement.scrollHeight - innerHeight;
  };

  useEffect(() => { sound.place(SPOT); return mindSound(true); }, []);
  const first = useRef(true);
  useEffect(() => {
    if (!first.current) sound.step(SPOT, stop);
    first.current = false;
  }, [stop]);
  useEffect(() => { if (call) sound.play('call'); }, [call]);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const veilRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const satRef = useRef<HTMLElement>(null);
  const endRef = useRef<HTMLElement>(null);
  const paperRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const list = listRef.current;
    if (!canvas || !list) return undefined;
    const scene = new MassScene(canvas, shares(CV_ENTRIES, new Date()), reducedMotion);
    if (!scene.ok) {
      document.documentElement.classList.add('no-gl');
      return () => { scene.dispose(); document.documentElement.classList.remove('no-gl'); };
    }
    const entries = Array.from(list.querySelectorAll<HTMLElement>('[data-entry]'));
    let mouse: [number, number] | null = null;
    let wide = true;
    let [w, h] = [0, 0];

    /**
     * Sul telefono la sfera apre la pagina in grande, poi mentre si legge si raccoglie in un piccolo pianeta
     * nella barra, fra il nome e "Scarica il CV"; torna grande quando le escono i satelliti.
     * Prima restava grande sempre, e un terzo dello schermo non si poteva leggere.
     */
    const spot = (): Placement => {
      const m = edgeMargin(w, h);
      if (wide) {
        const r = Math.min((w * 0.36 - m) * 0.45, h * 0.34);
        return { x: m + r * 1.04, y: h * 0.52, r };
      }
      const big = Math.min(w * 0.26, h * 0.115);
      const sat = satRef.current?.getBoundingClientRect().top ?? Infinity;
      const small = ss(0, h * 0.34, window.scrollY) * (1 - ss(h * 0.95, h * 0.5, sat));
      const mix = (a: number, b: number) => a + (b - a) * small;
      if (veilRef.current) veilRef.current.style.setProperty('--veil', `${Math.round(mix(h * 0.36, 108))}px`);
      return { x: mix(m + big * 1.1, w / 2), y: mix(h * 0.2, 46), r: mix(big, Math.min(34, w * 0.09)) };
    };

    const read = () => {
      const H = viewportSize()[1];
      if (!wide) scene.move(spot());
      const rects = entries.map((el) => el.getBoundingClientRect());
      scene.setArrivals(rects.map((r) => arrival(r.top, H)));
      // con il mouse si accende la voce sotto il cursore; sul telefono quella che si sta leggendo
      // la voce si cerca a ogni scroll: la pagina si muove sotto un cursore fermo
      const [mx, my] = mouse ?? [-1, -1];
      const under = rects.findIndex((r) => mx >= r.left && mx <= r.right && my >= r.top && my <= r.bottom);
      scene.setFocus(wide ? under : readingIndex(rects, H * 0.5));
      // il satellite della scheda sotto il cursore si accende; sul telefono restano uguali
      const sat = satRef.current;
      const cards = sat ? Array.from(sat.querySelectorAll('[data-sat]'), (el) => el.getBoundingClientRect()) : [];
      scene.setSatellites(
        !!sat && sat.getBoundingClientRect().top < H * 0.7,
        cards.findIndex((r) => mx >= r.left && mx <= r.right && my >= r.top && my <= r.bottom),
      );
      const end = endRef.current?.getBoundingClientRect();
      scene.setBeat(!!end && end.top < H * 0.75);
    };
    const place = () => {
      w = document.documentElement.clientWidth;
      h = viewportSize()[1];
      wide = w > h && w > 900;
      if (wide) veilRef.current?.style.removeProperty('--veil');
      scene.layout(w, h, spot());
      read();
    };
    const over = (e: globalThis.PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      mouse = [e.clientX, e.clientY];
      scene.setMouse(...mouse);
      read();
    };
    const leave = () => { mouse = null; scene.setMouse(-1e4, -1e4); read(); };
    // la stampa e il PDF ricevono la sfera finita, ferma, in inchiostro
    const print = () => { if (paperRef.current) paperRef.current.src = scene.paper(900); };

    place();
    addEventListener('scroll', read, { passive: true });
    addEventListener('resize', place);
    addEventListener('pointermove', over, { passive: true });
    document.addEventListener('pointerleave', leave);
    addEventListener('beforeprint', print);
    return () => {
      removeEventListener('scroll', read);
      removeEventListener('resize', place);
      removeEventListener('pointermove', over);
      document.removeEventListener('pointerleave', leave);
      removeEventListener('beforeprint', print);
      scene.dispose();
    };
  }, []);

  return (
    <>
      <div className="cv">
        <div ref={veilRef} className="cv-veil" aria-hidden="true" />
        <canvas ref={canvasRef} className="cv-gl" aria-hidden="true" />
        <div className="vig" aria-hidden="true" />
        <div className="grain" aria-hidden="true" />
        <header>
        <div className="hud hud-tl t-ui"><a href="/">Max Caggiano</a></div>
        <HeadLinks href="/" label="Portfolio" />
        </header>
        <Toolbar handle={barRef} chapters={CHAPTERS} active={stop} covered={call} onGo={goTo} onScrub={scrub} onCall={() => setCall(true)}
          intro={['Leggi il CV', 'scorre da solo']} playLabel="Play: il CV scorre da solo" player={{ kind: 'roll', roll, jump: goTo, ended }} />

        <main ref={mainRef} className="cv-main">
          <header className="cv-head" data-stop>
            <h1 className="t-display cv-h1"><Kern>{CV_INTRO.name}</Kern></h1>
            <p className="t-lead">{CV_INTRO.role}</p>
            <p className="t-body">{CV_INTRO.body}</p>
            <p className="cv-act">
              <a className="send t-action" href={CV_PDF} download>Scarica il CV</a>
              <a className="o-open t-action" href={LINKEDIN_URL} target="_blank" rel="noreferrer">LinkedIn</a>
            </p>
          </header>
          <section aria-label="Esperienze">
            <h2 className="sr">Esperienze</h2>
            <div ref={listRef} className="cv-list" data-stop>{CV_ENTRIES.map((e) => <Entry key={e.id} e={e} />)}</div>
          </section>
          <div className="cv-secs">
            {CV_SECTIONS.map((sec) => (
              <section key={sec.title} className="cv-sec" data-stop={STOP_OF[sec.title]}>
                <h2 className="t-display cv-org"><Kern>{sec.title}</Kern></h2>
                <dl className="cv-rows cv-rows-s t-body">
                  {sec.rows.map(([k, v]) => <div key={k + v}><dt>{k}</dt><dd>{v}</dd></div>)}
                </dl>
                {sec.title === 'Talk e docenze' && <a className="o-open t-action" href="/#docenze">Guarda docenze e interviste</a>}
              </section>
            ))}
          </div>
          <section ref={satRef} id="satelliti" className="cv-sec cv-moons" data-stop>
            <h2 className="t-display cv-h1"><Kern>{'Ogni pianeta ha anche i suoi satelliti'}</Kern></h2>
            <ul className="cv-sats">
              {SATELLITES.map((s) => (
                <li key={s.title} data-sat>
                  <div className="cv-shots">
                    {s.media.map((m) => (
                      <figure key={m.src}>
                        {m.video ? <Clip m={m} /> : <img className="cv-media" src={m.src} alt={m.alt} loading="lazy" />}
                        <figcaption className="t-ui">{m.year}</figcaption>
                      </figure>
                    ))}
                  </div>
                  <h3 className="t-display cv-org"><Kern>{s.title}</Kern></h3>
                  <p className="t-body">{s.body}</p>
                  {s.link && <a className="o-open t-action" href={s.link.href} target="_blank" rel="noreferrer">{s.link.label}</a>}
                </li>
              ))}
            </ul>
          </section>
          <section ref={endRef} className="cv-end">
            <h2 className="t-display cv-h1"><Kern>{'Avvia un progetto'}</Kern></h2>
            <a className="send t-action" href="/#contatti">Scrivimi</a>
          </section>
        </main>
      </div>
      <CvPaper imageRef={paperRef} />
      {call && <CallModal leaving={false} onClose={hang} />}
    </>
  );
}
