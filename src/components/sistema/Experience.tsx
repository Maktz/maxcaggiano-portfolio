import Kern from './Kern';
import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent, type MouseEvent } from 'react';
import { Scene, type FrameInfo, type NavTarget } from '@/lib/scene/engine';
import { ABOUT_FACTS, CAPTIONS, METHOD_COPY, OPENING, SIDE, STATIONS, toWorkEntries } from '@/data/sistema';
import { useExit } from '@/hooks/useExit';
import { useSoundscape } from '@/hooks/useSoundscape';
import { sound } from '@/lib/sound/sound';
import { useLayers } from '@/hooks/useLayers';
import { useProjects } from '@/hooks/useProjects';
import { paletteOf, paperOf } from '@/lib/brandPalette';
import { pathOf, projectOf, slugOf } from '@/lib/projectPath';
import { edgeMargin, margins } from '@/lib/scene/journey';
import { placeNames } from '@/lib/scene/rings';
import { chaptersOf, spotAt, stayAt, stepsOf } from '@/lib/scene/steps';
import { warm } from '@/lib/mediaSphere';
import { CLOSE_MS, passage, type Origin } from '@/lib/passage';
import { reducedMotion } from '@/lib/motionPreference';
import { viewportSize } from '@/lib/viewport';
import { CITIES } from '@/data/cities';
import { OTHER_WORKS } from '@/data/allWorks';
import CityLabels from './CityLabels';
import Peaks from './Peaks';
import PhotoCloud from './PhotoCloud';
import ProjectDossier from './ProjectDossier';
import Reels, { type ReelsHandle } from './Reels';
import HeadLinks from './HeadLinks';
import Toolbar, { type ToolbarHandle } from './Toolbar';
import AllWorks, { type WallWork } from './AllWorks';
import Voices from './Voices';
import { INTERVIEWS, LECTURES } from '@/data/press';
import WorkMark from './WorkMark';
import YourBrand from './YourBrand';
import LetterModal, { Letter } from './Letter';
import ShareSheet from './ShareSheet';
import CallModal from './CallModal';

/** Gli indirizzi diretti alle sezioni, usati dalle altre pagine: /#contatti apre il sito già lì. */
const HASH: Record<string, NavTarget> = { '#lavori': 'works', '#metodo': 'method', '#chi-sono': 'about', '#territorio': 'land', '#interviste': 'press', '#docenze': 'talks', '#tutti-i-lavori': 'all', '#contatti': 'contact' };

/** Senza WebGL non c'è un percorso: la pagina scorre, e la barra porta al titolo con cui comincia ogni capitolo. */
const PLAIN = [0, 1, 2, 3, 4].map((ch) => `[data-ch="${ch}"]`);
/** Il titolo di una sezione come testo, quando non lo disegna la scena. */
const titleOf = (id: string) => STATIONS.find((s) => s.id === id)?.wide.join(' ') ?? '';

/** La tappa del primo lavoro: prima c'è solo l'apertura. */
const FIRST_WORK = 1;

/** Le fasi del metodo, con i nomi che hanno nei titoli della scena. */
const PHASES = STATIONS.filter((s) => /^s\d$/.test(s.id)).map((s) => s.wide.join(' '));

/**
 * Le didascalie sotto i titoli: solo la polvere. Da lì in poi ogni sezione ha un blocco
 * di testo suo, agganciato alla scena nello spazio che la sfera lascia libero.
 */
const CAPS = Object.entries(CAPTIONS);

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
 * Il sito come un unico spazio: la scena WebGL disegna polvere, titoli e foto dei lavori,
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
  // la parete: prima i lavori con la scheda, con tre immagini della loro galleria, poi tutti gli altri
  const wall = useMemo<WallWork[]>(() => [
    ...projects.map((p, i) => ({
      name: p.title,
      what: [works[i].role, p.year].filter(Boolean).join(', '),
      href: pathOf(p),
      // prima quelle larghe: accanto ai nomi una locandina verticale resterebbe piccola
      media: p.galleryImages.filter((g) => g.tipo === 'immagine').sort((a, b) => Number((b.ratio ?? 1) >= 1) - Number((a.ratio ?? 1) >= 1)).slice(0, 3).map((g) => ({ src: `${g.url.split('?')[0]}?w=1400&q=75&auto=format`, alt: p.title })),
    })).filter((w) => w.media.length),
    ...OTHER_WORKS,
  ], [projects, works]);
  const wallAt = projects.length;
  const wallAtRef = useRef(wallAt);
  wallAtRef.current = wallAt;
  const lastRef = useRef(works.length - 1);
  lastRef.current = works.length - 1;
  const steps = useMemo(() => stepsOf(works.map((w) => ({ title: w.title, cover: w.shots && `${w.shots.wide.url.split('?')[0]}?w=264&h=264&fit=crop&auto=format` })), PHASES), [works]);
  const chapters = useMemo(() => chaptersOf(steps), [steps]);
  const barRef = useRef<ToolbarHandle>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const curRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<Scene | null>(null);
  /** "Apri il progetto": chiusa una scheda, il fuoco della tastiera torna qui */
  const actRef = useRef<HTMLAnchorElement>(null);
  const workRowRef = useRef<HTMLDivElement>(null);
  const openingRef = useRef<HTMLDivElement>(null);
  const brandRef = useRef<HTMLInputElement>(null);
  const hitRef = useRef<HTMLButtonElement>(null);
  const typedRef = useRef(0);
  const citiesRef = useRef<HTMLUListElement>(null);
  const peaksRef = useRef<HTMLUListElement>(null);
  /** sul telefono la pagina pubblicitaria è un reel come gli altri: un foglio spinto dal dito */
  const adRef = useRef<HTMLDivElement>(null);
  const cityTimer = useRef(0);
  const reelsRef = useRef<ReelsHandle>(null);
  const openRef = useRef(false);
  const fineRef = useRef(typeof matchMedia !== 'undefined' && matchMedia('(hover: hover) and (pointer: fine)').matches);

  const [work, setWork] = useState(0);
  const [stop, setStop] = useState(0);
  // la tappa più lontana raggiunta: le foto di una sezione si scaricano qualche passo prima di arrivarci, e poi restano
  const [reached, setReached] = useState(0);
  useEffect(() => setReached((n) => Math.max(n, stop)), [stop]);
  const [tall, setTall] = useState(() => { const [w, h] = viewportSize(); return h > w; });
  const [brand, setBrand] = useState('');
  const [noGL, setNoGL] = useState(false);
  // l'anello delle città: quella scelta resta accesa, quella sotto il cursore si affaccia soltanto
  const [picked, setPicked] = useState<number | null>(null);
  const [peek, setPeek] = useState<number | null>(null);
  const city = peek ?? picked;
  // cosa è aperto sopra la scena lo dice la cronologia del browser: scheda, lettera, grafica in grande
  const { layers, push, swap, back } = useLayers();
  // il foglio della call si presenta a chi arriva dall'inizio; a chi arriva dentro una scheda o una sezione coprirebbe il testo
  const [arrived] = useState(layers.slug === null && !HASH[location.hash]);
  const found = useMemo(() => projects.findIndex((p) => slugOf(p.title) === layers.slug), [projects, layers.slug]);
  // finché il preloader raccoglie la polvere non si apre niente: chi arriva da un link vede prima il sito nascere
  const open = pre !== 'load' && found >= 0 ? found : null;
  const letter = pre !== 'load' && layers.letter;
  const call = pre !== 'load' && layers.call;
  const toShare = pre !== 'load' && layers.share ? projects.findIndex((p) => slugOf(p.title) === layers.share) : -1;
  const foundRef = useRef(found);
  foundRef.current = found;
  // le finestre restano in pagina il tempo di uscire
  const sheet = useExit(open, reducedMotion ? 0 : CLOSE_MS);
  const mail = useExit(letter || null, reducedMotion ? 0 : 320);
  const plan = useExit(call || null, reducedMotion ? 0 : 320);
  const send = useExit(toShare >= 0 ? toShare : null, reducedMotion ? 0 : 320);
  // da dove si entra nella scheda: lo dice chi è stato toccato; con Avanti del browser, quello che c'è davanti
  const entry = useRef<{ path: string; from: Origin }>({ path: '', from: null });
  const wasOpen = useRef(false);
  const facing = (i: number): Origin => (pre === 'done' && work === i && works[i]?.shots && steps[stop]?.chapter === 1 ? (tall ? { kind: 'reel', ...passage.face } : { kind: 'photo' }) : null);
  if (open !== null && !wasOpen.current) passage.origin = entry.current.path === location.pathname ? entry.current.from : facing(open);
  // si passa a un altro progetto senza chiudere, dalla barra o con le frecce: l'immagine da cui si era entrati è di quello di prima
  // e nella sfera nuova resterebbe al centro. Si ricorda solo che si veniva dal reel, che sotto sta ancora al buio
  const inside = useRef(open);
  if (open !== inside.current) {
    if (open !== null && inside.current !== null) passage.origin = passage.origin?.kind === 'reel' ? { kind: 'reel' } : passage.origin?.kind === 'photo' ? passage.origin : null;
    inside.current = open;
  }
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
    // dentro i margini: in alto sotto il menu, in basso sopra la linea di avanzamento
    const inside = (x: number, y: number, w: number, h: number, minY = 0): [number, number] => {
      const [W, H] = viewportSize();
      const { x: m, top, bottom } = margins(W, H);
      // `minY` è la fine del titolo più lo stacco: il testo può scendere oltre il margine basso, mai salire sul titolo
      const cy = Math.min(Math.max(y, top), Math.max(top, H - bottom - h));
      return [Math.min(Math.max(x, m), Math.max(m, W - m - w)), Math.max(cy, minY)];
    };
    let loadV = 0;
    const born = performance.now();
    const RM_ = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let lastT = born;
    let lastRing = false;
    let lastTall: boolean | null = null;
    let lastWork = -1;
    // dove sta ogni nome di città rispetto al suo punto, e quando si è scritto l'ultima volta
    let nameT = 0;
    const nameAt: [number, number, number][] = [];
    let lastStop = -1;
    let lastAccent = '';
    const flag = (name: string, on: boolean) => { if (document.documentElement.classList.contains(name) !== on) document.documentElement.classList.toggle(name, on); };
    const onFrame = (f: FrameInfo) => {
      const now = performance.now();
      // il preloader segue il caricamento vero: font, progetti da Sanity, prima foto. Il numero non torna mai
      // indietro e non corre più veloce di così, perché la polvere abbia il tempo di raccogliersi
      const sc = sceneRef.current;
      if (preRef.current === 'load' && sc) {
        const ls = sc.loadState();
        const live = statusRef.current !== 'loading';
        const done = (ls.ready && live) || now - born > 8000;
        const target = done ? 1 : Math.min(0.96, 0.08 + (ls.fonts ? 0.22 : 0) + (live ? 0.2 + 0.5 * ls.images : 0));
        loadV = Math.max(loadV, Math.min(target, loadV + Math.min(0.1, (now - lastT) / 1000) * (RM_ ? 4 : 0.75)));
        sc.setLoad(loadV);
        if (countRef.current) countRef.current.textContent = String(Math.round(loadV * 100));
        if (loadV >= 1) {
          preRef.current = 'out';
          sc.release();
          setPre('out');
          const to = HASH[location.hash];
          if (foundRef.current >= 0) sc.jump(sc.workTop(foundRef.current));
          else if (to) sc.jump(sc.scrollTop(to));
          window.setTimeout(() => { preRef.current = 'done'; setPre('done'); }, RM_ ? 200 : 1300);
        }
      }
      lastT = now;
      // nei lavori un clic ovunque apre la scheda: il cursore lo dice in ogni punto, non solo sopra il nome
      const ring = fineRef.current && f.inWorks && f.work !== wallAtRef.current && !openRef.current;
      if (ring !== lastRing) ringRef.current?.classList.toggle('open', (lastRing = ring));
      // ai lavori l'interfaccia lascia spazio alla foto, e dove la foto è chiara diventa scura
      flag('in-works', f.inWorks);
      // sul telefono il foglio sale e scende con il dito: 0 quando riempie lo schermo
      const { a, b, p } = f.slide, last = lastRef.current;
      const adY = a === last ? -p : b === last ? 1 - p : 2;
      const ad = adRef.current;
      if (ad) {
        const on = Math.abs(adY) < 0.999;
        ad.style.visibility = on ? 'visible' : 'hidden';
        ad.inert = Math.abs(adY) > 0.5;
        if (on) ad.style.transform = `translate3d(0,${(adY * 100).toFixed(3)}%,0)`;
      }
      flag('pale-low', f.pale.low || (!!ad && adY < 0.93 && adY > -0.03));
      if (workRowRef.current) { show(workRowRef.current, f.workText); workRowRef.current.inert = f.workText < 0.5; }
      if (openingRef.current) show(openingRef.current, (f.weights.hero ?? 0) * Math.max(0, 1 - f.veil * 4));
      const [W, H] = viewportSize();
      const reelPale = reelsRef.current?.tick(f.slide) ?? false;
      flag('pale-top', f.pale.top || (f.inWorks && reelPale) || (!!ad && adY < 0.04 && adY > -0.94));
      if (hitRef.current) hitRef.current.style.display = f.inWorks && f.work !== wallAtRef.current && W >= H ? 'block' : 'none';
      if (H > W !== lastTall) setTall((lastTall = H > W));
      // ogni blocco di testo sta dove la sua sezione lo aggancia, e si sposta con la camera:
      // la sfera cambia posto da una sezione all'altra e il testo la segue nello spazio libero
      for (const el of overlays) {
        const id = el.dataset.w ?? '';
        const b = f.blocks[id];
        const v = b ? f.weights[id] ?? 0 : 0;
        show(el, v);
        el.inert = v < 0.5;
        if (!b) continue;
        // mai più largo dello spazio fra i margini
        const [vw, vh] = viewportSize();
        const bw = Math.min(b.w, vw - 2 * edgeMargin(vw, vh));
        const wpx = `${Math.round(bw)}px`;
        if (el.style.width !== wpx) el.style.width = wpx;
        const x = b.align === 'right' ? b.x - b.w : b.align === 'center' ? b.x - b.w / 2 : b.x;
        let y = b.y;
        // una regola sola per tutti: se il testo sta sotto il suo titolo, ne resta staccato di `gap`.
        // Accanto al titolo, in un'altra colonna, può partire alla sua stessa altezza
        const { gap } = margins(vw, vh);
        let minY = 0;
        const ar = f.anchors[id];
        if (ar && ar.h > 8 && x < ar.x + ar.w + gap && x + bw > ar.x - gap) {
          minY = ar.y + ar.h + gap;
          y = Math.max(y, minY);
        }
        // il testo resta dentro i margini: la scena propone il punto, i margini decidono, il titolo non si copre mai
        const [cx, cy] = inside(x, y, bw, el.offsetHeight, minY);
        el.style.transform = `translate(${cx.toFixed(1)}px,${(cy + (1 - v) * 18).toFixed(1)}px)`;
      }
      // le didascalie stanno sotto il loro titolo, ovunque la scena lo porti
      for (const el of caps) {
        const id = el.dataset.w ?? '';
        const r = f.anchors[id];
        // dai lavori si esce nella polvere: la sua frase aspetta che l'ultima onda l'abbia scoperta
        const v = r ? (f.weights[id] ?? 0) * Math.max(0, 1 - f.veil * 4) : 0;
        show(el, v);
        if (!r) continue;
        const centered = f.aligns[id] === 'center';
        if (centered !== el.classList.contains('cap-c')) el.classList.toggle('cap-c', centered);
        const cw = el.offsetWidth;
        const g = margins(...viewportSize()).gap;
        const [cx, cy] = inside(centered ? r.x + r.w / 2 - cw / 2 : r.x, r.y + r.h + g, cw, el.offsetHeight, r.y + r.h + g);
        el.style.transform = `translate(${cx.toFixed(1)}px,${(cy + (1 - v) * 10).toFixed(1)}px)`;
      }
      // le città girano con la loro fascia; il nome resta accanto al punto, dalla parte di fuori (rings.ts)
      const aw = f.weights.about ?? 0;
      const ul = citiesRef.current;
      if (ul) {
        ul.inert = aw < 0.5;
        ul.style.visibility = aw > 0.01 ? 'visible' : 'hidden';
        const now = performance.now();
        const ease = 1 - Math.exp(-(now - nameT) / 220);
        nameT = now;
        const [vw, vh] = viewportSize();
        const wide = vw > vh;
        const names = [...ul.children].map((li) => li.firstElementChild as HTMLElement);
        const spots = aw > 0.01 ? placeNames(f.seats, names.map((b) => b.offsetWidth - 36), {
          left: 8,
          right: wide && f.blocks.about ? f.blocks.about.x - 24 : vw - 8,
          bottom: wide ? vh : (f.anchors.about?.y ?? vh) - 12,
        }, nameAt) : [];
        spots.forEach(([ox, oy], i) => {
          const s = f.seats[i], b = names[i], li = b.parentElement!;
          // chi era nascosto riappare già al suo posto; gli altri ci scivolano
          const o = nameAt[i], k = !o || o[2] < 0.05 ? 1 : ease;
          const x = k === 1 ? ox : o[0] + (ox - o[0]) * k, y = k === 1 ? oy : o[1] + (oy - o[1]) * k;
          nameAt[i] = [x, y, s.seen];
          // il nome arriva quando la sua fascia è quasi al posto, non prima
          li.style.opacity = (aw * s.seen * Math.max(0, (s.open - 0.7) / 0.3)).toFixed(3);
          li.style.transform = `translate(${s.x.toFixed(1)}px,${s.y.toFixed(1)}px)`;
          li.style.setProperty('--near', (0.7 + 0.5 * s.near).toFixed(3));
          li.style.zIndex = String(Math.round(s.near * 10));
          b.style.pointerEvents = s.seen < 0.35 ? 'none' : '';
          b.style.transform = `translate(-50%,-50%) translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
        });
      }
      // le cime della carta: il nome sta sopra la sua montagna, che si muove sotto le dita
      const lw = f.weights.land ?? 0;
      const tops = peaksRef.current;
      if (tops) {
        tops.inert = lw < 0.5;
        tops.style.visibility = lw > 0.01 ? 'visible' : 'hidden';
        // --roof: il nome più alto non sale mai sulla testata, sui telefoni bassi la carta comincia proprio lì
        if (lw > 0.01) f.peaks.forEach((q, i) => {
          const li = tops.children[i] as HTMLElement;
          li.style.opacity = (lw * Math.max(0, (q.up - 0.35) / 0.65)).toFixed(3);
          li.style.transform = `translate(${q.x.toFixed(1)}px,max(var(--roof),${q.y.toFixed(1)}px))`;
        });
      }
      // il pianeta in fondo gira con la scena; il menu dice già dove si sta andando
      if (scene.ok) {
        barRef.current?.follow(f.along);
        if (f.stop !== lastStop) setStop((lastStop = f.stop));
      }
      if (f.work !== lastWork) setWork((lastWork = f.work));
      sound.frame(f.T, f.hold, f.beat, f.idle);
      // la tinta del momento sale sulla radice: serve al bordo del fuoco e alla selezione del testo
      if (f.accent !== lastAccent) document.documentElement.style.setProperty('--acc', (lastAccent = f.accent));
    };
    const scene = new Scene({ canvas, track, cursor: curRef.current, ring: ringRef.current, texts: overlays, onTouch: sound.touch }, STATIONS, onFrame);
    if (!scene.ok) {
      setNoGL(true);
      preRef.current = 'done';
      setPre('done');
    }
    sceneRef.current = scene;
    const hush = sound.singTo((x, y) => scene.sing(x, y));
    // le prove automatiche vanno dritte a una tappa
    if (import.meta.env.DEV) Object.assign(window, { __goTo: (i: number) => scene.goTo(i, true) });
    return () => {
      hush();
      scene.dispose();
      sceneRef.current = null;
    };
  }, []);

  useEffect(() => () => {
    document.documentElement.style.removeProperty('--acc');
    document.documentElement.classList.remove('in-works', 'pale-top', 'pale-low');
  }, []);

  // La scena nasce subito dalla copia salvata dei lavori; se Sanity ha novità arrivano durante il preloader
  useEffect(() => {
    sceneRef.current?.setWorks(works.map((w) => ({ title: w.title, shots: w.shots })), Math.max(0, foundRef.current));
  }, [works]);

  useEffect(() => {
    document.documentElement.classList.toggle('no-gl', noGL);
  }, [noGL]);
  // senza WebGL la pagina è un documento che scorre da solo: il menu dice il capitolo che si sta leggendo
  useEffect(() => {
    if (!noGL) return undefined;
    const read = () => {
      const now = PLAIN.reduce((o, sel, n) => ((document.querySelector(sel)?.getBoundingClientRect().top ?? innerHeight) < innerHeight * 0.45 ? n : o), 0);
      setStop((i) => (steps[i]?.chapter === now ? i : steps.findIndex((s) => s.chapter === now)));
    };
    addEventListener('scroll', read, { passive: true });
    return () => removeEventListener('scroll', read);
  }, [noGL, steps]);
  useEffect(() => { if (noGL) barRef.current?.follow(stop); }, [noGL, stop]);

  const toStart = (e: MouseEvent) => {
    e.preventDefault();
    if (open !== null) toStop(0);
    else if (sceneRef.current) sceneRef.current.jump(0);
    else window.scrollTo({ top: 0 });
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
  const isWall = work === wallAt;
  const enter = (path: string, from: Origin) => {
    // un doppio tocco non apre due volte: per uscire servirebbe chiudere altrettante volte
    if (location.pathname === path) return;
    entry.current = { path, from };
    push({ layer: 'sheet' }, path);
  };
  // dalla parete si entra dall'immagine che si stava guardando
  const enterFrom = (href: string, el: HTMLElement | null) => {
    const r = el?.getBoundingClientRect();
    const url = el instanceof HTMLImageElement ? el.src : '';
    enter(href, r && url ? { kind: 'image', rect: { x: r.left, y: r.top, w: r.width, h: r.height }, url } : null);
  };
  // il lavoro davanti: un progetto apre la sua scheda, "Spazio libero" porta il cursore nel suo campo
  const activate = (e: MouseEvent) => {
    e.preventDefault();
    if (isProject) enter(pathOf(projects[work]), facing(work));
    // sul telefono aprirebbe la tastiera a ogni tocco: lì si tocca il campo
    else if (fineRef.current) brandRef.current?.focus({ preventScroll: true });
  };
  // il nome del brand di chi guarda: il foglio prende la sua tinta, e da lì in poi anche la polvere e il metodo
  const paper = useMemo(() => paperOf(brand), [brand]);
  useEffect(() => { sceneRef.current?.setYours(paper, paletteOf(brand)); }, [paper, brand]);
  const yours = (
    <YourBrand ref={brandRef} name={brand} tall={tall} onName={setBrand} onStart={() => push({ layer: 'letter' })} onLay={tall ? undefined : (art) => sceneRef.current?.setSheet(art)} />
  );
  /**
   * Dalla barra si va ovunque, anche con una scheda aperta: fra due progetti cambia la scheda, altrove la scena
   * salta alla sezione e la scheda si chiude su di lei.
   */
  const [aim, setAim] = useState<number | null>(null);
  const elsewhere = useRef(false);
  useEffect(() => setAim(null), [open]);
  const toStop = (i: number) => {
    const sc = sceneRef.current;
    if (noGL) { document.querySelector(PLAIN[steps[i].chapter])?.scrollIntoView(); setStop(i); return; }
    if (open === null) { sc?.goTo(i); return; }
    const k = steps[i].chapter === 1 ? i - FIRST_WORK : -1;
    if (k >= 0 && k < projects.length) { setAim(k); return; }
    elsewhere.current = true;
    sc?.goTo(i, true);
    window.setTimeout(back, reducedMotion ? 0 : 200);
  };
  // il sito va avanti da solo: dalla scheda di un progetto prima si torna al percorso
  const tour = (d: number) => {
    sceneRef.current?.stir();
    if (open !== null) back();
    if (d) toStop(stop + d);
  };
  openRef.current = open !== null || letter || call || toShare >= 0;
  useSoundscape({
    ...(open === null ? spotAt(steps, stop, projects) : { place: slugOf(projects[open].title), step: 0 }),
    stop,
    layer: open !== null || letter,
    view: layers.tag ?? (layers.item === null ? null : String(layers.item)),
    call,
  });
  useEffect(() => {
    sceneRef.current?.setCity(city ?? -1);
  }, [city]);
  // cambiando tappa l'anello torna intero
  useEffect(() => { setPicked(null); setPeek(null); }, [stop]);
  // un clic altrove o Esc spengono la città scelta
  useEffect(() => {
    if (picked === null) return undefined;
    const off = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !(e.target as Element | null)?.closest?.('.city,.city-info')) setPicked(null);
    };
    addEventListener('click', off);
    addEventListener('keydown', off);
    return () => { removeEventListener('click', off); removeEventListener('keydown', off); };
  }, [picked]);
  // un attimo di tolleranza: dal nome della città ai suoi brand il cursore attraversa il vuoto
  const peekAt = (i: number | null) => {
    clearTimeout(cityTimer.current);
    if (i !== null) setPeek(i);
    else cityTimer.current = window.setTimeout(() => setPeek(null), 320);
  };
  // chiusa l'ultima finestra il fuoco torna sul lavoro da cui era partita, anche se si era arrivati da un link diretto
  const layered = open !== null || letter || call;
  // una grafica in grande prende tutto lo schermo, barra compresa
  const zoomed = open !== null && (layers.item !== null || layers.tag !== null);
  const wasLayered = useRef(false);
  useEffect(() => {
    if (layered || !wasLayered.current) { wasLayered.current = layered; return undefined; }
    wasLayered.current = false;
    let raf = 0;
    let tries = 0;
    // il testo del lavoro ricompare al primo fotogramma utile della scena
    const seek = () => {
      const el = actRef.current ?? rootRef.current?.querySelector<HTMLElement>('.reel [data-front]') ?? workRowRef.current?.querySelector<HTMLElement>('.aw-name[aria-current]') ?? (fineRef.current ? brandRef.current : null);
      // la finestra che si chiude resta in pagina per il tempo di uscire, con il fuoco ancora dentro: quello non conta
      const now = document.activeElement;
      if (now && now !== document.body && !now.closest('[role="dialog"]')) return;
      if (el && !workRowRef.current?.inert) el.focus({ preventScroll: true });
      else if (tries++ < 150) raf = requestAnimationFrame(seek);
    };
    raf = requestAnimationFrame(seek);
    return () => cancelAnimationFrame(raf);
  }, [layered]);
  useEffect(() => {
    sceneRef.current?.setDossier(sheet.shown !== null || letter);
  }, [sheet.shown, letter]);
  // da un link la scheda è già in arrivo mentre la polvere si raccoglie: sotto non si scarica quello che non si vede
  const ahead = open !== null || found >= 0;
  useEffect(() => { sceneRef.current?.setQuiet(ahead); }, [ahead]);
  useEffect(() => {
    const on = open !== null;
    if (on === wasOpen.current) return;
    wasOpen.current = on;
    // chi era arrivato da un link diretto chiudendo trova la foto del progetto che stava guardando
    if (!on && elsewhere.current) passage.origin = null;
    else if (!on && passage.origin?.kind !== 'image') passage.origin = sheet.shown !== null ? facing(sheet.shown) : null;
    elsewhere.current = false;
    passage.go(on ? 1 : 0, reducedMotion);
  });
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
  // chi si ferma su un lavoro probabilmente lo apre: le sue prime immagini si preparano intanto
  useEffect(() => {
    if (pre !== 'done' || !isProject || steps[stop]?.chapter !== 1) return undefined;
    const id = window.setTimeout(() => warm(projects[work].galleryImages), 700);
    return () => clearTimeout(id);
  }, [pre, isProject, stop, steps, work, projects]);
  // fra un progetto e l'altro l'indirizzo cambia ma la cronologia no: Indietro torna al sito, non a tutti quelli sfogliati
  const step = useCallback(
    (d: number) => {
      if (open === null) return;
      swap(null, pathOf(projects[(open + d + projects.length) % projects.length]));
    },
    [open, projects, swap],
  );
  // dietro il vetro la scena segue il progetto aperto: chiudendo ci si ritrova lì, con i suoi colori
  const workRef = useRef(work);
  workRef.current = work;
  useEffect(() => {
    // chi arriva da un link diretto ha già il titolo del progetto: quello della home lo lascia head.ts
    const title = document.documentElement.dataset.title ?? document.title;
    if (open === null) return undefined;
    document.title = `${projects[open].title}, Max Caggiano`;
    const sc = sceneRef.current;
    // dalla parete si torna alla parete
    if (sc && preRef.current === 'done' && workRef.current !== open && workRef.current !== wallAtRef.current) {
      // a scheda aperta la foto dietro cambia con la stessa onda dei lavori, senza spegnere la scena
      if (passage.at(performance.now()) >= 1) sc.glide(open);
      else sc.jump(sc.workTop(open));
    }
    return () => { document.title = title; };
  }, [open, projects]);
  // un indirizzo che non corrisponde a nessun progetto torna quello del sito
  useEffect(() => {
    if (pre === 'done' && layers.slug && found < 0) swap(null, '/');
  }, [pre, layers.slug, found, swap]);

  // senza WebGL i titoli tornano testo, ognuno sopra la sua sezione. `ch` è il capitolo che comincia lì
  const plain = (text: string, ch?: number) => {
    const Tag = ch === 0 ? 'h1' : 'h2';
    return noGL && <Tag className="plain-t" data-ch={ch}><Kern>{text}</Kern></Tag>;
  };
  const captions = CAPS.map(([id, text]) => (
    <div key={id} className="cap" data-w={id}>
      <Words className="t-lead" text={text} />
    </div>
  ));

  return (
    <div ref={rootRef} className={[layered ? 'has-dossier' : '', zoomed ? 'has-view' : '', pre === 'load' ? 'pre-load' : ''].join(' ').trim() || undefined}>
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

      <header>
      <div className="hud hud-tl t-ui">
        <a href="#" onClick={toStart}>Max Caggiano</a>
      </div>
      <HeadLinks href="/cv" label="CV" />
      </header>
      <Toolbar
        handle={barRef}
        hello={arrived}
        chapters={chapters}
        active={stop}
        covered={zoomed || letter || call || toShare >= 0}
        intro={['Guarda il sito', 'in due minuti']}
        playLabel={open === null ? 'Play: il sito va avanti da solo' : 'Play: chiude la scheda e il sito va avanti da solo'}
        player={{ kind: 'steps', step: tour, jump: (i) => (noGL ? toStop(i) : sceneRef.current?.goTo(i, true)) }}
        stay={stayAt(steps, stop)}
        onGo={toStop}
        onScrub={open === null && !noGL ? (pos) => sceneRef.current?.scrub(pos) : undefined}
        onCall={() => push({ layer: 'call' })}
      />

      <main>
      {/* nei lavori tutta la foto si clicca, o si tocca: per la tastiera c'è il link accanto al nome */}
      <button ref={hitRef} type="button" className="hit" tabIndex={-1} aria-hidden="true" onClick={(e) => { sceneRef.current?.ripple(e.clientX, e.clientY); activate(e); }} />

      {/* sul telefono i lavori sono un feed: un reel per progetto, spinto dal dito */}
      {tall && !noGL && (
        <Reels
          handle={reelsRef}
          projects={projects}
          works={works}
          covered={layered || ahead}
          onOpen={(i) => enter(pathOf(projects[i]), { kind: 'reel', ...passage.face })}
          onShare={(i) => push({ layer: 'share', of: slugOf(projects[i].title) })}
          onAll={() => sceneRef.current?.glide(wallAt)}
        />
      )}

      {/* e l'ultimo reel è uno spazio pubblicitario */}
      {tall && !noGL && <div ref={adRef} className="ad" style={paper ? { backgroundColor: `rgb(${paper.map((v) => Math.round(v * 255)).join(' ')})` } : undefined}>{yours}</div>}

      {/* Didascalie: una frase sotto il titolo, nella polvere */}
      {!noGL && captions}

      {/* I testi delle sezioni: blocchi sciolti, ognuno agganciato alla scena */}
      <section className="blocks" aria-label="Testo della sezione">
        {plain(titleOf('hero'), 0)}
        <div ref={openingRef} className="sb-open">
          <div>
            <p className="so-role"><Kern>{OPENING.role}</Kern></p>
            <p className="t-lead">{OPENING.claim.map((r) => <span key={r}>{r} </span>)}</p>
            <p className="t-ui">{OPENING.tools}</p>
          </div>
          <p className="t-ui so-where"><span>{OPENING.member}</span><span>{OPENING.where.join(', ')}</span></p>
          <p className="t-ui so-line">{OPENING.short.map((r) => <span key={r}>{r}</span>)}</p>
        </div>
        {!noGL && <div ref={workRowRef} className={isProject ? 'sb-work' : isWall ? 'sb-work all' : 'sb-work free'}>
          {isProject && tall ? null : isProject ? (
            <>
              <WorkMark work={current} tall={tall} />
              {current.role && <p className="t-body">{current.role}</p>}
              <a ref={actRef} href={pathOf(projects[work])} className="send t-action" onClick={activate}>Apri il progetto</a>
            </>
          ) : isWall ? (
            <AllWorks works={wall} tall={tall} paused={layered} onOpen={enterFrom} />
          ) : tall ? null : yours}
        </div>}
        {/* senza WebGL non c'è un percorso da scorrere: la parete sta sempre in vista */}
        {plain('Lavori', 1)}
        {noGL && <div className="sb-work all"><AllWorks works={wall} tall={tall} paused={layered} onOpen={enterFrom} /></div>}
        {plain(`${titleOf('man')}, ${titleOf('form')}`, 2)}
        {noGL && captions}
        {METHOD_COPY.map((text, j) => (
          <Fragment key={j}>
            {plain(titleOf(`s${j}`))}
            <div className="sb" data-w={`s${j}`}>
              <Words className="t-lead" text={text} />
            </div>
          </Fragment>
        ))}
        {plain(titleOf('born'), 3)}
        <div className="sb sb-press" data-w="born">
          <PhotoCloud story={SIDE.born.body} near={noGL || reached > wallAt} />
        </div>
        {plain(titleOf('about'))}
        <div className="sb sb-about" data-w="about">
          <div className={city === null ? 'swap' : 'swap has-city'}>
            <div className="swap-base">
              <Words className="t-body" text={SIDE.about.body} />
            </div>
            <div id="city-info" className="city-info" role="status" onPointerEnter={(e) => { if (e.pointerType === 'mouse' && peek !== null) peekAt(peek); }} onPointerLeave={(e) => { if (e.pointerType === 'mouse') peekAt(null); }}>
              {city !== null && (
                <div key={city} className="city-in">
                  <p className="t-lead">{CITIES[city].full ?? CITIES[city].name}</p>
                  <ul className="t-body">
                    {CITIES[city].brands.map((b) => {
                      const p = projectOf(b, projects);
                      return <li key={b}>{p ? <a href={pathOf(p)} onClick={(e) => { e.preventDefault(); enter(pathOf(p), null); }}>{b}</a> : b}</li>;
                    })}
                  </ul>
                </div>
              )}
            </div>
          </div>
          <Lines rows={ABOUT_FACTS} />
          <a href="/cv" className="o-open t-action">Leggi il CV</a>
        </div>
        {plain(titleOf('land'))}
        <div className="sb sb-land" data-w="land">
          <Words className="t-body" text={SIDE.land.body} />
        </div>
        {plain(titleOf('press'))}
        <div className="sb sb-press" data-w="press">
          <Voices items={INTERVIEWS} label="Interviste" near={noGL || reached > wallAt + 4} />
        </div>
        {plain(titleOf('talks'))}
        <div className="sb sb-press" data-w="talks">
          <Voices items={LECTURES} label="Docenze e talk" near={noGL || reached > wallAt + 5} copies={3} />
        </div>
        {plain(titleOf('contact'), 4)}
        <div className="sb sb-contact" data-w="contact">
          <Letter id="f" note={note} onSubmit={submit} onInput={typed} onCall={() => push({ layer: 'call' })} />
        </div>
      </section>

      <CityLabels ref={citiesRef} active={city} onHover={peekAt} onPick={(i) => { setPicked(picked === i ? null : i); setPeek(null); }} />
      <Peaks ref={peaksRef} on={steps[stop]?.short === 'Territorio'} onLift={(i) => sceneRef.current?.lift(i)} onOpen={(path) => enter(path, null)} />

      <div ref={trackRef} className="track">
        {!noGL && <>
        <h1 className="sr">Ogni brand merita il suo universo</h1>
        <h2 className="sr">Lavori: {works.map((w) => w.title).join(', ')}</h2>
        <h2 className="sr">Un’idea all’inizio è polvere, il metodo le dà forma</h2>
        <h2 className="sr">Metodo: capto i segnali, fisso la rotta, costruisco e poi aggiustiamo, atterriamo e misuriamo</h2>
        <h2 className="sr">Chi sono: nasco fotografo</h2>
        <h2 className="sr">Progetto brand dal 2017</h2>
        <h2 className="sr">Installazioni relazionali e new media: scolpisco il territorio</h2>
        <h2 className="sr">Interviste: ne parlo in TV e nei podcast</h2>
        <h2 className="sr">Docenze e talk: entro in aula, salgo sul palco</h2>
        <h2 className="sr">Avvia un progetto</h2>
        </>}
      </div>
      </main>
      {sheet.shown !== null && <ProjectDossier from={passage.origin?.kind ?? 'none'} leaving={sheet.leaving} projects={projects} index={sheet.shown} item={layers.item} tag={layers.tag} onItem={(item) => (layers.item === null ? push : swap)({ layer: 'view', item })} onTag={(tag) => push({ layer: 'view', tag })} onBack={back} aim={aim} onStep={step} onShare={() => push({ layer: 'share', of: slugOf(projects[sheet.shown ?? 0].title) })} onCall={() => push({ layer: 'call' })} />}
      {mail.shown && <LetterModal leaving={mail.leaving} project={!isProject && brand ? brand : undefined} note={note} onSubmit={submit} onInput={typed} onCall={() => swap({ layer: 'call' })} onClose={back} />}
      {send.shown !== null && <ShareSheet project={projects[send.shown]} role={works[send.shown]?.role ?? ''} cover={works[send.shown]?.shots?.tall} leaving={send.leaving} onClose={back} />}
      {plan.shown && <CallModal leaving={plan.leaving} onClose={back} />}
      <div ref={curRef} className="cur" aria-hidden="true" />
      <div ref={ringRef} className="ring" data-label={isProject ? 'Apri' : 'Scrivi'} aria-hidden="true" />
    </div>
  );
}
