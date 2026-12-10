import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type MouseEvent } from 'react';
import { Scene, type FrameInfo, type NavTarget } from '@/lib/scene/engine';
import { ABOUT_FACTS, METHOD_COPY, STATIONS, toWorkEntries } from '@/data/sistema';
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
  const roRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLElement>(null);
  const sceneRef = useRef<Scene | null>(null);
  const coverHitRef = useRef<HTMLButtonElement>(null);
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
    let lastChapter = -1;
    let lastWork = -1;
    const onFrame = (f: FrameInfo) => {
      for (const el of overlays) {
        const v = f.weights[el.dataset.w ?? ''] ?? 0;
        el.style.opacity = v.toFixed(3);
        el.style.visibility = v > 0.01 ? 'visible' : 'hidden';
        el.inert = v < 0.5;
        if (!el.classList.contains('o-man')) el.style.transform = `translateY(${(1 - v) * 14}px)`;
      }
      if (barRef.current) barRef.current.style.width = `${f.progress * 100}%`;
      place(coverHitRef.current, f.hit.cover);
      place(titleHitRef.current, f.hit.title);
      if (f.chapter !== lastChapter) setChapter((lastChapter = f.chapter));
      if (f.work !== lastWork) setWork((lastWork = f.work));
    };
    const scene = new Scene({ canvas, track, cursor: curRef.current, ring: ringRef.current, readout: roRef.current }, STATIONS, onFrame);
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
      <div ref={roRef} className="ro t-ui" aria-hidden="true" />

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

      <div className="ov o-hero t-ui" data-w="hero">
        <span>Creative director e brand designer</span>
        <br />
        <span className="dim">Milano / Potenza</span>
      </div>
      <p className="ov o-man t-lead" data-w="man">Il mio lavoro è darle una forma.</p>
      <div className="ov o-work t-ui" data-w="work">
        <span>{current.meta[0]}</span>
        <span className="dim">{current.meta[1]}</span>
        <a href="#" className="o-open" onClick={activate}>
          {isProject ? 'Apri il progetto →' : 'Scrivimi →'}
        </a>
      </div>
      <button ref={coverHitRef} type="button" className="hit" aria-label={isProject ? `Apri ${current.title}` : 'Vai ai contatti'} onClick={activate} onMouseEnter={hover(true)} onMouseLeave={hover(false)} />
      <button ref={titleHitRef} type="button" className="hit" tabIndex={-1} aria-hidden="true" onClick={activate} onMouseEnter={hover(true)} onMouseLeave={hover(false)} />
      {METHOD_COPY.map((text, j) => (
        <div key={j} className="ov o-step t-body" data-w={`s${j}`}>
          {text}
        </div>
      ))}
      <div className="ov o-about" data-w="about">
        <div>
          <p className="t-lead">Sono Max, creative director e brand designer. Prendo un marchio e gli costruisco attorno un mondo: identità, motion, suono.</p>
          <p className="t-body">Vengo dall'audio. A Potenza faccio parte di ADA.lab: sala di registrazione, sala prove, studio di mix e mastering. Lì ho imparato che un'identità si sente prima ancora di vedersi.</p>
        </div>
        <dl className="facts t-ui">
          {ABOUT_FACTS.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      </div>
      <div className="ov o-contact" data-w="contact">
        <p className="cl t-lead">Raccontami cosa vuoi costruire: un marchio nuovo, un rilancio, una campagna.</p>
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

      <main ref={trackRef} className="track">
        <h1 className="sr">Ogni brand merita il suo universo.</h1>
        <h2 className="sr">Un'idea all'inizio è polvere.</h2>
        <h2 className="sr">Lavori: {works.map((w) => w.title).join(', ')}.</h2>
        <h2 className="sr">Metodo: mappo il territorio, fisso la rotta, costruisco e poi aggiustiamo, atterriamo e misuriamo.</h2>
        <h2 className="sr">Chi sono: due metà, un solo flusso.</h2>
        <h2 className="sr">Avvia un progetto.</h2>
      </main>
      {open !== null && <ProjectDossier projects={projects} index={open} onClose={close} onStep={step} />}
      <div ref={curRef} className="cur" aria-hidden="true" />
      <div ref={ringRef} className="ring" aria-hidden="true" />
    </div>
  );
}
