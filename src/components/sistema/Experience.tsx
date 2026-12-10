import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent, type MouseEvent } from 'react';
import { Scene, type FrameInfo, type NavTarget } from '@/lib/scene/engine';
import { STOPS } from '@/lib/scene/journey';
import { ABOUT_FACTS, HERO_FACTS, METHOD_COPY, SIDE, STATIONS, toWorkEntries } from '@/data/sistema';
import { useProjects } from '@/hooks/useProjects';
import type { ScreenRect } from '@/lib/scene/math';
import ProjectDossier from './ProjectDossier';

const NAV: { label: string; target: NavTarget; chapter: number }[] = [
  { label: 'Lavori', target: 'works', chapter: 2 },
  { label: 'Metodo', target: 'method', chapter: 3 },
  { label: 'Chi sono', target: 'about', chapter: 4 },
  { label: 'Contatti', target: 'contact', chapter: 5 },
];

const romeTime = () => new Date().toLocaleTimeString('it-IT', { timeZone: 'Europe/Rome' });

/** Da questa larghezza il testo sta in una colonna a destra; sotto scende in basso. Stesso valore in sistema.css */
const SIDE_MQ = '(min-width: 1024px)';

/** Un testo che si accende parola per parola quando la sua stazione arriva a fuoco. */
function Words({ text, className }: { text: string; className: string }) {
  return (
    <p className={className}>
      {text.split(/\s+/).map((w, i) => (
        <span key={i} className="wd" style={{ '--i': i } as CSSProperties}>
          {w}{' '}
        </span>
      ))}
    </p>
  );
}

function Facts({ rows }: { rows: [string, string][] }) {
  return (
    <dl className="facts t-ui">
      {rows.map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

/** I punti della sfera, uno per stazione, sulla mappa dell'orbita in cima alla colonna. */
const ORBIT_STOPS = Object.entries(STOPS).map(([id, [lon]]) => ({ id, lon }));

/**
 * Il sito come un unico spazio: la scena WebGL disegna polvere, titoli e copertine,
 * questo componente tiene l'interfaccia HTML ai bordi e i testi brevi di ogni stazione.
 * Le opacità dei testi seguono la scena fotogramma per fotogramma, senza passare per lo stato.
 */
export default function Experience() {
  const { projects, status } = useProjects();
  const works = useMemo(() => toWorkEntries(projects), [projects]);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const trackRef = useRef<HTMLElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const curRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLElement>(null);
  const sceneRef = useRef<Scene | null>(null);
  const coverHitRef = useRef<HTMLButtonElement>(null);
  const sideRef = useRef<HTMLElement>(null);
  const orbitRef = useRef<SVGGElement>(null);
  const titleHitRef = useRef<HTMLButtonElement>(null);

  const [chapter, setChapter] = useState(0);
  const [work, setWork] = useState(0);
  const [clock, setClock] = useState(romeTime);
  const [noGL, setNoGL] = useState(false);
  const [open, setOpen] = useState<number | null>(null);
  const [note, setNote] = useState('Il modulo non è ancora attivo.');

  useEffect(() => {
    const canvas = canvasRef.current;
    const track = trackRef.current;
    const root = rootRef.current;
    if (!canvas || !track || !root) return undefined;
    const overlays = Array.from(root.querySelectorAll<HTMLElement>('[data-w]'));
    // un pulsante HTML vero sopra la copertina e il titolo disegnati nella scena
    const place = (el: HTMLElement | null, r: ScreenRect | null) => {
      if (!el) return;
      if (!r || r.w < 8 || r.h < 8) {
        if (el.style.display !== 'none') ringRef.current?.classList.remove('open');
        el.style.display = 'none';
        return;
      }
      el.style.display = 'block';
      el.style.transform = `translate(${r.x}px,${r.y}px)`;
      el.style.width = `${r.w}px`;
      el.style.height = `${r.h}px`;
    };
    const dots = Array.from(root.querySelectorAll<SVGCircleElement>('[data-lon]'));
    let lastChapter = -1;
    let lastWork = -1;
    const onFrame = (f: FrameInfo) => {
      for (const el of overlays) {
        const v = f.weights[el.dataset.w ?? ''] ?? 0;
        el.style.opacity = v.toFixed(3);
        el.style.visibility = v > 0.01 ? 'visible' : 'hidden';
        el.inert = v < 0.5;
        el.style.transform = `translateY(${(1 - v) * 14}px)`;
        // le parole si accendono quando la stazione è a fuoco, una volta per arrivo
        const on = v > 0.5;
        if (on !== el.classList.contains('on')) el.classList.toggle('on', on);
      }
      orbitRef.current?.setAttribute('transform', `rotate(${f.lon.toFixed(2)} 40 40)`);
      for (const d of dots) {
        const near = Math.abs(Number(d.dataset.lon) - f.lon) < 7;
        if (near !== d.classList.contains('on')) d.classList.toggle('on', near);
      }
      if (barRef.current) barRef.current.style.width = `${f.progress * 100}%`;
      place(coverHitRef.current, f.hit.cover);
      place(titleHitRef.current, f.hit.title);
      if (f.chapter !== lastChapter) setChapter((lastChapter = f.chapter));
      if (f.work !== lastWork) setWork((lastWork = f.work));
    };
    const inset = () => (matchMedia(SIDE_MQ).matches ? sideRef.current?.offsetWidth ?? 0 : 0);
    const scene = new Scene({ canvas, track, cursor: curRef.current, ring: ringRef.current, inset }, STATIONS, onFrame);
    if (!scene.ok) setNoGL(true);
    sceneRef.current = scene;
    return () => {
      scene.dispose();
      sceneRef.current = null;
    };
  }, []);

  // I lavori arrivano due volte: subito quelli di riserva, poi quelli di Sanity.
  // Finché Sanity è in volo la scena aspetta, così non si vedono progetti di esempio.
  useEffect(() => {
    if (status === 'loading') return;
    sceneRef.current?.setWorks(works.map((w) => ({ title: w.title, image: w.image })));
  }, [works, status]);

  useEffect(() => {
    const id = window.setInterval(() => setClock(romeTime()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('no-gl', noGL);
  }, [noGL]);

  const go = (target: NavTarget | 'top') => (e: MouseEvent) => {
    e.preventDefault();
    const top = target === 'top' ? 0 : sceneRef.current?.scrollTop(target) ?? 0;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top, behavior: reduced ? 'auto' : 'smooth' });
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    sceneRef.current?.surprise(500);
    setNote('Il modulo non è ancora collegato: il messaggio non è partito.');
  };

  const current = works[work] ?? works[0];
  const isProject = work < projects.length;
  // il lavoro davanti: un progetto apre la sua scheda, "Il tuo progetto" porta ai contatti
  const activate = (e: MouseEvent) => {
    if (isProject) { e.preventDefault(); setOpen(work); return; }
    go('contact')(e);
  };
  const step = useCallback((d: number) => setOpen((i) => (i === null ? i : (i + d + projects.length) % projects.length)), [projects.length]);
  const close = useCallback(() => setOpen(null), []);
  const hover = (on: boolean) => () => ringRef.current?.classList.toggle('open', on);

  return (
    <div ref={rootRef} className={open !== null ? 'has-dossier' : undefined}>
      <canvas ref={canvasRef} className="gl" aria-hidden="true" />
      <div className="vig" aria-hidden="true" />
      <div className="grain" aria-hidden="true" />

      <div className="hud hud-tl t-ui">
        <a href="#" onClick={go('top')}>Max Caggiano</a>
        <br />
        <span className="dim">Art direction, brand e suono</span>
      </div>
      <nav className="hud hud-nav t-ui" aria-label="Sezioni">
        {NAV.map((n) => (
          <a key={n.target} href="#" className={chapter === n.chapter ? 'on' : undefined} onClick={go(n.target)}>
            {n.label}
          </a>
        ))}
      </nav>
      <div className="hud hud-tr t-ui">
        <span>Potenza</span> <span>{clock}</span>
        <br />
        <span className="dim">40.64°N 15.80°E</span>
      </div>
      <div className="hud hud-side t-ui dim">© {new Date().getFullYear()} Max Caggiano, Milano / Potenza</div>
      <div className="bar" aria-hidden="true">
        <i ref={barRef} />
      </div>

      <button ref={coverHitRef} type="button" className="hit" aria-label={isProject ? `Apri ${current.title}` : 'Vai ai contatti'} onClick={activate} onMouseEnter={hover(true)} onMouseLeave={hover(false)} />
      <button ref={titleHitRef} type="button" className="hit" tabIndex={-1} aria-hidden="true" onClick={activate} onMouseEnter={hover(true)} onMouseLeave={hover(false)} />

      {/* La colonna laterale: il testo da leggere della stazione davanti, accanto alla scena */}
      <aside ref={sideRef} className="side" aria-label="Testo della sezione">
        <svg className="orbit" viewBox="0 0 80 80" aria-hidden="true">
          <circle cx="40" cy="40" r="30" />
          {ORBIT_STOPS.map((s) => (
            <circle key={s.id} className="stop" data-lon={s.lon} r="2" cx={40 + 30 * Math.sin((s.lon * Math.PI) / 180)} cy={40 - 30 * Math.cos((s.lon * Math.PI) / 180)} />
          ))}
          <g ref={orbitRef}>
            <line x1="40" y1="40" x2="40" y2="6" />
          </g>
        </svg>

        <div className="sb" data-w="hero">
          <Words className="t-lead" text={SIDE.hero.lead} />
          <Words className="t-body dim" text={SIDE.hero.body} />
          <Facts rows={HERO_FACTS} />
        </div>
        <div className="sb" data-w="man">
          <Words className="t-lead" text={SIDE.man.lead} />
        </div>
        <div className="sb sb-work" data-w="work">
          <div key={work} className="sb-in">
            <p className="t-ui dim">{current.kind}</p>
            {current.brief && <Words className="t-body" text={current.brief} />}
            {current.facts.length > 0 && <Facts rows={current.facts} />}
            <a href="#" className="o-open t-ui" onClick={activate}>
              {isProject ? 'Apri il progetto →' : 'Scrivimi →'}
            </a>
          </div>
        </div>
        {METHOD_COPY.map((text, j) => (
          <div key={j} className="sb" data-w={`s${j}`}>
            <Words className="t-body" text={text} />
          </div>
        ))}
        <div className="sb" data-w="about">
          <Words className="t-body" text={SIDE.about.body} />
          <Facts rows={ABOUT_FACTS} />
        </div>
        <div className="sb sb-contact" data-w="contact">
          <Words className="t-lead cl" text={SIDE.contact.lead} />
          <form onSubmit={submit}>
            <label className="t-ui" htmlFor="f-n">
              Nome
              <input id="f-n" autoComplete="name" />
            </label>
            <label className="t-ui" htmlFor="f-e">
              Email
              <input id="f-e" type="email" autoComplete="email" />
            </label>
            <label className="t-ui" htmlFor="f-p">
              Il progetto
              <textarea id="f-p" rows={2} />
            </label>
            <button className="send" type="submit">
              Invia →
            </button>
            <p className="t-ui dim" role="status">
              {note}
            </p>
          </form>
        </div>
      </aside>

      <main ref={trackRef} className="track">
        <h1 className="sr">Ogni brand merita il suo universo</h1>
        <h2 className="sr">Un'idea all'inizio è polvere</h2>
        <h2 className="sr">Lavori: {works.map((w) => w.title).join(', ')}</h2>
        <h2 className="sr">Metodo: mappo il territorio, fisso la rotta, costruisco e poi aggiustiamo, atterriamo e misuriamo</h2>
        <h2 className="sr">Chi sono: due metà, un solo flusso</h2>
        <h2 className="sr">Avvia un progetto</h2>
      </main>
      {open !== null && <ProjectDossier projects={projects} index={open} onClose={close} onStep={step} />}
      <div ref={curRef} className="cur" aria-hidden="true" />
      <div ref={ringRef} className="ring" aria-hidden="true" />
    </div>
  );
}
