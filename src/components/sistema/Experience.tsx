import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent, type MouseEvent } from 'react';
import { Scene, type FrameInfo, type NavTarget } from '@/lib/scene/engine';
import { ABOUT_FACTS, CAPTIONS, METHOD_COPY, SIDE, STATIONS, toWorkEntries } from '@/data/sistema';
import { useProjects } from '@/hooks/useProjects';
import type { ScreenRect } from '@/lib/scene/math';
import { edgeMargin } from '@/lib/scene/journey';
import { viewportSize } from '@/lib/viewport';
import ProjectDossier from './ProjectDossier';

const NAV: { label: string; target: NavTarget; chapter: number }[] = [
  { label: 'Lavori', target: 'works', chapter: 2 },
  { label: 'Metodo', target: 'method', chapter: 3 },
  { label: 'Chi sono', target: 'about', chapter: 4 },
  { label: 'Contatti', target: 'contact', chapter: 5 },
];

const romeTime = () => new Date().toLocaleTimeString('it-IT', { timeZone: 'Europe/Rome', hour: '2-digit', minute: '2-digit' });

/**
 * Le didascalie sotto i titoli: solo l'apertura e la polvere. Da lì in poi ogni sezione ha un blocco
 * di testo suo, agganciato alla scena nello spazio che la sfera lascia libero.
 */
const CAPS: { id: string; text: string; lead: boolean }[] = [
  { id: 'hero', text: CAPTIONS.hero, lead: true },
  { id: 'man', text: CAPTIONS.man, lead: true },
];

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
  // il preloader: carica (la polvere si raccoglie), esce (la sfera si chiude e il titolo entra), finito
  const [pre, setPre] = useState<'load' | 'out' | 'done'>('load');
  const preRef = useRef<'load' | 'out' | 'done'>('load');
  const statusRef = useRef(status);
  statusRef.current = status;
  const countRef = useRef<HTMLSpanElement>(null);
  const works = useMemo(() => toWorkEntries(projects), [projects]);
  // il conto dei lavori in lettere: riprende la didascalia della polvere, un nome e due appunti
  const workIntro = useMemo(() => {
    const n = projects.length;
    const words = ['Nessun', 'Un', 'Due', 'Tre', 'Quattro', 'Cinque', 'Sei', 'Sette', 'Otto', 'Nove', 'Dieci'];
    return n === 1 ? 'Un progetto, partito da un nome e due appunti.' : `${words[n] ?? n} progetti, ognuno partito da un nome e due appunti.`;
  }, [projects.length]);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const trackRef = useRef<HTMLElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const curRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const introRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLElement>(null);
  const sceneRef = useRef<Scene | null>(null);
  const coverHitRef = useRef<HTMLButtonElement>(null);
  const typedRef = useRef(0);
  const titleHitRef = useRef<HTMLButtonElement>(null);
  const revealRef = useRef(0);
  const hideRef = useRef(0);
  const workWRef = useRef(0);
  const openRef = useRef(false);
  const activateRef = useRef<() => void>(() => {});
  // le info all'hover hanno senso solo con un puntatore vero; sul telefono restano sempre visibili
  const fineRef = useRef(typeof matchMedia !== 'undefined' && matchMedia('(hover: hover) and (pointer: fine)').matches);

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
    // dentro i margini: in alto sotto il menu, in basso sopra la linea di avanzamento
    const inside = (x: number, y: number, w: number, h: number): [number, number] => {
      const [W, H] = viewportSize();
      const m = edgeMargin(W, W > H);
      const top = 72;
      const bottom = W > H ? 40 : 28;
      return [Math.min(Math.max(x, m), Math.max(m, W - m - w)), Math.min(Math.max(y, top), Math.max(top, H - bottom - h))];
    };
    let revealV = 0;
    let loadV = 0;
    const born = performance.now();
    const RM_ = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let lastT = performance.now();
    let lastT2 = lastT;
    let lastRing = false;
    let lastChapter = -1;
    let lastWork = -1;
    let lastAccent = '';
    const onFrame = (f: FrameInfo) => {
      const now = performance.now();
      const k = 1 - Math.exp(-Math.min(0.1, (now - lastT) / 1000) * 9);
      lastT = now;
      revealV = RM_ ? revealRef.current : revealV + (revealRef.current - revealV) * k;
      workWRef.current = f.weights.work ?? 0;
      // il preloader segue il caricamento vero: font, progetti da Sanity, copertine. Il numero non torna mai
      // indietro e non corre più veloce di così, perché la polvere abbia il tempo di raccogliersi
      const sc = sceneRef.current;
      if (preRef.current === 'load' && sc) {
        const ls = sc.loadState();
        const live = statusRef.current !== 'loading';
        const done = (ls.ready && live) || now - born > 8000;
        const target = done ? 1 : Math.min(0.96, 0.08 + (ls.fonts ? 0.22 : 0) + (live ? 0.2 + 0.5 * ls.images : 0));
        loadV = Math.max(loadV, Math.min(target, loadV + Math.min(0.1, (now - lastT2) / 1000) * (RM_ ? 4 : 0.75)));
        sc.setLoad(loadV);
        if (countRef.current) countRef.current.textContent = String(Math.round(loadV * 100));
        if (loadV >= 1) {
          preRef.current = 'out';
          sc.release();
          setPre('out');
          window.setTimeout(() => { preRef.current = 'done'; setPre('done'); }, RM_ ? 200 : 1300);
        }
      }
      lastT2 = now;
      // nei lavori un clic ovunque apre la scheda: il cursore lo dice in ogni punto, non solo sopra il nome
      const ring = fineRef.current && workWRef.current > 0.9 && !openRef.current;
      if (ring !== lastRing) ringRef.current?.classList.toggle('open', (lastRing = ring));
      // ogni blocco di testo sta dove la sua sezione lo aggancia, e si sposta con la camera:
      // la sfera cambia posto da una sezione all'altra e il testo la segue nello spazio libero
      for (const el of overlays) {
        const id = el.dataset.w ?? '';
        const b = f.blocks[id];
        let v = b ? f.weights[id] ?? 0 : 0;
        // su schermi larghi le info del lavoro compaiono solo quando il cursore è sul suo nome
        if (id === 'work' && fineRef.current) v *= revealV;
        if (id === 'work') v *= 1 - (f.weights.wintro ?? 0);
        show(el, v);
        el.inert = v < 0.5;
        if (!b) continue;
        // mai più largo dello spazio fra i margini
        const [vw, vh] = viewportSize();
        const bw = Math.min(b.w, vw - 2 * edgeMargin(vw, vw > vh));
        const wpx = `${Math.round(bw)}px`;
        if (el.style.width !== wpx) el.style.width = wpx;
        let x = b.align === 'right' ? b.x - b.w : b.align === 'center' ? b.x - b.w / 2 : b.x;
        let y = b.y;
        // il testo del lavoro sta sotto il suo titolo, allineato al suo bordo: titolo e testo sono un blocco solo
        const tr = id === 'work' && vw > vh ? f.hit.ink : null;
        if (tr && tr.h > 8) {
          x = tr.x;
          y = tr.y + tr.h + 28;
        }
        // su schermi verticali il testo parte sempre sotto il suo titolo: titolo e testo non si sovrappongono mai
        const ar = vw <= vh ? f.anchors[id] : null;
        if (ar && ar.h > 8) y = Math.max(y, ar.y + ar.h + 24);
        // ai contatti il modulo sta in colonna con il titolo: stesso bordo sinistro, aria sotto le discendenti
        const cr = id === 'contact' ? f.anchors.contact : null;
        if (cr && cr.h > 8) {
          x = cr.x;
          y = Math.max(y, cr.y + cr.h + 40);
        }
        // il testo resta sempre intero dentro lo schermo: la scena propone il punto, i margini decidono
        const [cx, cy] = inside(x, y, bw, el.offsetHeight);
        el.style.transform = `translate(${cx.toFixed(1)}px,${(cy + (1 - v) * 18).toFixed(1)}px)`;
      }
      // le didascalie stanno sotto il loro titolo, ovunque la scena lo porti
      for (const el of caps) {
        const id = el.dataset.w ?? '';
        const r = f.anchors[id];
        const v = r ? f.weights[id] ?? 0 : 0;
        show(el, v);
        if (!r) continue;
        const centered = f.aligns[id] === 'center';
        if (centered !== el.classList.contains('cap-c')) el.classList.toggle('cap-c', centered);
        const cw = el.offsetWidth;
        const [cx, cy] = inside(centered ? r.x + r.w / 2 - cw / 2 : r.x, r.y + r.h + 22, cw, el.offsetHeight);
        el.style.transform = `translate(${cx.toFixed(1)}px,${(cy + (1 - v) * 10).toFixed(1)}px)`;
      }
      // l'ingresso nei lavori: un titolo che dice dove sei, poi lascia il posto al primo progetto
      if (introRef.current) {
        const v = f.weights.wintro ?? 0;
        introRef.current.style.opacity = v.toFixed(3);
        introRef.current.style.transform = `translateY(${((1 - v) * -24).toFixed(1)}px)`;
        introRef.current.style.visibility = v > 0.01 ? 'visible' : 'hidden';
      }
      if (barRef.current) barRef.current.style.width = `${f.progress * 100}%`;
      place(coverHitRef.current, f.hit.cover);
      place(titleHitRef.current, f.hit.title);
      if (f.chapter !== lastChapter) setChapter((lastChapter = f.chapter));
      if (f.work !== lastWork) setWork((lastWork = f.work));
      // la tinta del momento sale sulla radice: serve al bordo del fuoco e alla selezione del testo
      if (f.accent !== lastAccent) document.documentElement.style.setProperty('--acc', (lastAccent = f.accent));
    };
    const scene = new Scene({ canvas, track, cursor: curRef.current, ring: ringRef.current }, STATIONS, onFrame);
    if (!scene.ok) {
      setNoGL(true);
      preRef.current = 'done';
      setPre('done');
    }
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
    // l'ultimo elemento è sempre il posto libero: la sua luna nasce ancora in formazione
    sceneRef.current?.setWorks(works.map((w, i) => ({ title: w.title, image: w.image, open: i === works.length - 1 })));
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
    sceneRef.current?.setForm(1);
    sceneRef.current?.surprise(500);
    sceneRef.current?.pulseFrom('contact', 1.4);
    setNote('Il modulo non è ancora collegato: il messaggio non è partito.');
  };
  // ogni tasto nel modulo è un piccolo segnale che parte dal punto dei contatti, e la luna
  // del posto libero si addensa con quello che hai scritto: a 160 caratteri è formata
  const typed = (e: FormEvent<HTMLFormElement>) => {
    const f = e.currentTarget;
    const n = Array.from(f.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input, textarea')).reduce((s, el) => s + el.value.length, 0);
    sceneRef.current?.setForm(n / 160);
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
  activateRef.current = () => {
    if (isProject) { sceneRef.current?.pulseFrom('work', 0.9); setOpen(work); }
    else {
      sceneRef.current?.pulseTo('contact');
      const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({ top: sceneRef.current?.scrollTop('contact') ?? 0, behavior: reduced ? 'auto' : 'smooth' });
    }
  };
  openRef.current = open !== null;
  useEffect(() => {
    sceneRef.current?.setDossier(open !== null);
  }, [open]);
  // un attimo di tolleranza: dal nome alle sue info il cursore passa nel vuoto fra i due
  const reveal = (on: boolean) => () => {
    clearTimeout(hideRef.current);
    const set = (v: boolean) => { revealRef.current = v ? 1 : 0; sceneRef.current?.setIsolate(v); };
    if (on) set(true);
    else hideRef.current = window.setTimeout(() => set(false), 240);
  };
  // nei lavori un clic in qualunque punto apre il lavoro davanti; link, pulsanti e campi restano loro
  useEffect(() => {
    if (!fineRef.current) return;
    // una pressione lunga è il gesto del respiro sulla sfera, non un clic: non apre niente
    let down = 0;
    const onDown = () => (down = performance.now());
    const onClick = (e: globalThis.MouseEvent) => {
      if (openRef.current || workWRef.current < 0.9 || performance.now() - down > 350) return;
      if ((e.target as Element | null)?.closest('a,button,input,textarea,select,label,.hud')) return;
      activateRef.current();
    };
    addEventListener('pointerdown', onDown);
    addEventListener('click', onClick);
    return () => {
      removeEventListener('pointerdown', onDown);
      removeEventListener('click', onClick);
    };
  }, []);
  // durante il caricamento la pagina sta ferma in cima: si parte sempre dall'apertura
  useEffect(() => {
    const el = document.documentElement;
    if (pre === 'load') {
      if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
      window.scrollTo(0, 0);
    }
    el.classList.toggle('is-loading', pre === 'load');
    return () => el.classList.remove('is-loading');
  }, [pre]);
  const step = useCallback((d: number) => setOpen((i) => (i === null ? i : (i + d + projects.length) % projects.length)), [projects.length]);
  const close = useCallback(() => setOpen(null), []);

  return (
    <div ref={rootRef} className={[open !== null ? 'has-dossier' : '', pre === 'load' ? 'pre-load' : ''].join(' ').trim() || undefined}>
      {pre !== 'done' && (
        <div className={pre === 'out' ? 'pre out' : 'pre'} aria-hidden="true">
          <span ref={countRef} className="pre-n">0</span>
          <span className="pre-l t-ui">Raccolgo la polvere</span>
        </div>
      )}
      <p className="sr" role="status">{pre === 'load' ? 'Caricamento del sito' : ''}</p>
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

      <button ref={coverHitRef} type="button" className="hit" aria-label={isProject ? `Apri ${current.title}` : 'Vai ai contatti'} onClick={activate} onFocus={reveal(true)} onBlur={reveal(false)} />
      <button ref={titleHitRef} type="button" className="hit" tabIndex={-1} aria-hidden="true" onClick={activate} onMouseEnter={reveal(true)} onMouseLeave={reveal(false)} />

      {/* Didascalie: una frase sotto il titolo, nell'apertura e nella polvere */}
      {CAPS.map((c) => (
        <div key={c.id} className="cap" data-w={c.id}>
          <Words className={c.lead ? 't-lead' : 't-body'} text={c.text} />
        </div>
      ))}

      {/* Ingresso nei lavori: dice dove sei prima che il primo progetto prenda forma */}
      <div ref={introRef} className="w-intro" aria-hidden="true">
        <p className="w-intro-t">Lavori</p>
        <p className="t-lead">{workIntro}</p>
      </div>

      {/* I testi delle sezioni: blocchi sciolti, ognuno agganciato alla scena */}
      <section className="blocks" aria-label="Testo della sezione">
        <div className="sb sb-work" data-w="work" onMouseEnter={reveal(true)} onMouseLeave={reveal(false)}>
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
      </section>

      <main ref={trackRef} className="track">
        <h1 className="sr">Ogni brand merita il suo universo</h1>
        <h2 className="sr">Un'idea all'inizio è polvere</h2>
        <h2 className="sr">Lavori: {works.map((w) => w.title).join(', ')}</h2>
        <h2 className="sr">Metodo: mappo il territorio, fisso la rotta, costruisco e poi aggiustiamo, atterriamo e misuriamo</h2>
        <h2 className="sr">Chi sono: progetto brand dal 2017</h2>
        <h2 className="sr">Avvia un progetto</h2>
      </main>
      {open !== null && <ProjectDossier projects={projects} index={open} onClose={close} onStep={step} />}
      <div ref={curRef} className="cur" aria-hidden="true" />
      <div ref={ringRef} className="ring" data-label={isProject ? 'Apri' : 'Scrivimi'} aria-hidden="true" />
    </div>
  );
}
