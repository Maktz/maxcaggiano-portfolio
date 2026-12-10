import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent, type MouseEvent } from 'react';
import { Scene, type FrameInfo, type NavTarget } from '@/lib/scene/engine';
import { ABOUT_FACTS, CAPTIONS, METHOD_COPY, SIDE, STATIONS, toWorkEntries } from '@/data/sistema';
import { useProjects } from '@/hooks/useProjects';
import type { ScreenRect } from '@/lib/scene/math';
import ProjectDossier from './ProjectDossier';

const NAV: { label: string; target: NavTarget; chapter: number }[] = [
  { label: 'Lavori', target: 'works', chapter: 2 },
  { label: 'Metodo', target: 'method', chapter: 3 },
  { label: 'Chi sono', target: 'about', chapter: 4 },
  { label: 'Contatti', target: 'contact', chapter: 5 },
];

const romeTime = () => new Date().toLocaleTimeString('it-IT', { timeZone: 'Europe/Rome', hour: '2-digit', minute: '2-digit' });

/** Da questa larghezza il testo sta in una colonna a destra; sotto scende in basso. Stesso valore in sistema.css */
const SIDE_MQ = '(min-width: 1024px)';

/**
 * Le didascalie sotto i titoli: solo l'apertura e la polvere, al centro.
 * Da lì in poi il testo sta sempre nella colonna laterale, metodo compreso.
 */
const CAPS: { id: string; text: string; lead: boolean }[] = [
  { id: 'hero', text: CAPTIONS.hero, lead: true },
  { id: 'man', text: CAPTIONS.man, lead: true },
];
const CENTERED = new Set(STATIONS.filter((s) => s.align === 'center').map((s) => s.id));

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

/** Poche righe di fatti, senza etichette: un anno si legge da solo come anno, un nome come nome. */
function Lines({ rows }: { rows: string[] }) {
  return (
    <ul className="lines t-body">
      {rows.map((r) => (
        <li key={r}>{r}</li>
      ))}
    </ul>
  );
}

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
  const typedRef = useRef(0);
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
    const overlays = Array.from(root.querySelectorAll<HTMLElement>('.sb[data-w]'));
    const caps = Array.from(root.querySelectorAll<HTMLElement>('.cap[data-w]'));
    const show = (el: HTMLElement, v: number) => {
      el.style.opacity = v.toFixed(3);
      el.style.visibility = v > 0.01 ? 'visible' : 'hidden';
      // le parole si accendono quando la stazione è a fuoco, una volta per arrivo
      const on = v > 0.5;
      if (on !== el.classList.contains('on')) el.classList.toggle('on', on);
    };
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
    let lastAccent = '';
    const onFrame = (f: FrameInfo) => {
      // la colonna esce solo dove c'è da leggere, e scivola dentro insieme alla scena
      const side = sideRef.current;
      if (side) {
        const v = f.weights.side ?? 0;
        side.style.opacity = v.toFixed(3);
        side.style.visibility = v > 0.01 ? 'visible' : 'hidden';
        side.style.setProperty('--slide', `${((1 - v) * 28).toFixed(1)}px`);
      }
      for (const el of overlays) {
        const v = f.weights[el.dataset.w ?? ''] ?? 0;
        show(el, v);
        el.inert = v < 0.5;
        el.style.transform = `translateY(${(1 - v) * 14}px)`;
      }
      // le didascalie stanno sotto il loro titolo, ovunque la scena lo porti
      for (const el of caps) {
        const id = el.dataset.w ?? '';
        const r = f.anchors[id];
        const v = r ? f.weights[id] ?? 0 : 0;
        show(el, v);
        if (!r) continue;
        const x = CENTERED.has(id) ? r.x + r.w / 2 : r.x;
        el.style.transform = `translate(${x.toFixed(1)}px,${(r.y + r.h + 22 + (1 - v) * 10).toFixed(1)}px)${CENTERED.has(id) ? ' translateX(-50%)' : ''}`;
      }
      if (barRef.current) barRef.current.style.width = `${f.progress * 100}%`;
      place(coverHitRef.current, f.hit.cover);
      place(titleHitRef.current, f.hit.title);
      if (f.chapter !== lastChapter) setChapter((lastChapter = f.chapter));
      if (f.work !== lastWork) setWork((lastWork = f.work));
      // la tinta del momento sale sulla radice: serve al bordo del fuoco e alla selezione del testo
      if (f.accent !== lastAccent) document.documentElement.style.setProperty('--acc', (lastAccent = f.accent));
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

  useEffect(() => () => void document.documentElement.style.removeProperty('--acc'), []);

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
    if (target !== 'top') sceneRef.current?.pulseTo(target);
    const top = target === 'top' ? 0 : sceneRef.current?.scrollTop(target) ?? 0;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top, behavior: reduced ? 'auto' : 'smooth' });
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    sceneRef.current?.surprise(500);
    sceneRef.current?.pulseFrom('contact', 1.4);
    setNote('Il modulo non è ancora collegato: il messaggio non è partito.');
  };
  // ogni tasto nel modulo è un piccolo segnale che parte dal punto dei contatti
  const typed = () => {
    const now = performance.now();
    if (now - typedRef.current < 110) return;
    typedRef.current = now;
    sceneRef.current?.pulseFrom('contact', 0.28);
  };

  const current = works[work] ?? works[0];
  const isProject = work < projects.length;
  // il lavoro davanti: un progetto apre la sua scheda, "Il tuo progetto" porta ai contatti
  const activate = (e: MouseEvent) => {
    if (isProject) { e.preventDefault(); sceneRef.current?.pulseFrom('work', 0.9); setOpen(work); return; }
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
      </div>
      <nav className="hud hud-nav t-ui" aria-label="Sezioni">
        {NAV.map((n) => (
          <a key={n.target} href="#" className={chapter === n.chapter ? 'on' : undefined} onClick={go(n.target)}>
            {n.label}
          </a>
        ))}
      </nav>
      <div className="hud hud-tr t-ui">
        Potenza <time>{clock}</time>
      </div>
      <div className="bar" aria-hidden="true">
        <i ref={barRef} />
      </div>

      <button ref={coverHitRef} type="button" className="hit" aria-label={isProject ? `Apri ${current.title}` : 'Vai ai contatti'} onClick={activate} onMouseEnter={hover(true)} onMouseLeave={hover(false)} />
      <button ref={titleHitRef} type="button" className="hit" tabIndex={-1} aria-hidden="true" onClick={activate} onMouseEnter={hover(true)} onMouseLeave={hover(false)} />

      {/* Didascalie: una frase sotto il titolo, dove la colonna resta chiusa */}
      {CAPS.map((c) => (
        <div key={c.id} className={`cap${CENTERED.has(c.id) ? ' cap-c' : ''}`} data-w={c.id}>
          <Words className={c.lead ? 't-lead' : 't-body'} text={c.text} />
        </div>
      ))}

      {/* La colonna laterale: si apre solo su lavori, chi sono e contatti */}
      <aside ref={sideRef} className="side" aria-label="Testo della sezione">
        <div className="sb sb-work" data-w="work">
          <div key={work} className="sb-in">
            {current.brief && <Words className={isProject ? 't-body' : 't-lead invite'} text={current.brief} />}
            {current.facts.length > 0 && <Lines rows={current.facts} />}
            <a href="#" className="o-open t-action" onClick={activate}>
              {isProject ? 'Apri il progetto' : 'Scrivimi'}
            </a>
          </div>
        </div>
        {METHOD_COPY.map((text, j) => (
          <div key={j} className="sb" data-w={`s${j}`}>
            <Words className="t-lead" text={text} />
          </div>
        ))}
        <div className="sb" data-w="about">
          <Words className="t-body" text={SIDE.about.body} />
          <Lines rows={ABOUT_FACTS} />
        </div>
        <div className="sb sb-contact" data-w="contact">
          <Words className="t-lead cl" text={SIDE.contact.lead} />
          <form onSubmit={submit} onInput={typed}>
            <label className="t-body" htmlFor="f-n">
              Nome
              <input id="f-n" autoComplete="name" />
            </label>
            <label className="t-body" htmlFor="f-e">
              Email
              <input id="f-e" type="email" autoComplete="email" />
            </label>
            <label className="t-body" htmlFor="f-p">
              Il progetto
              <textarea id="f-p" rows={2} />
            </label>
            <button className="send t-action" type="submit">
              Invia
            </button>
            <p className="t-body note" role="status">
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
        <h2 className="sr">Chi sono: disegno identità dal 2017</h2>
        <h2 className="sr">Avvia un progetto</h2>
      </main>
      {open !== null && <ProjectDossier projects={projects} index={open} onClose={close} onStep={step} />}
      <div ref={curRef} className="cur" aria-hidden="true" />
      <div ref={ringRef} className="ring" data-label={isProject ? 'Apri' : 'Scrivimi'} aria-hidden="true" />
    </div>
  );
}
