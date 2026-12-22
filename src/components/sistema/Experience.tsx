import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent, type MouseEvent } from 'react';
import { Scene, type FrameInfo, type NavTarget } from '@/lib/scene/engine';
import { ABOUT_FACTS, CAPTIONS, METHOD_COPY, SIDE, STATIONS, toWorkEntries } from '@/data/sistema';
import { useLayers } from '@/hooks/useLayers';
import { useProjects } from '@/hooks/useProjects';
import { pathOf, projectOf, slugOf } from '@/lib/projectPath';
import type { ScreenRect } from '@/lib/scene/math';
import { edgeMargin, margins } from '@/lib/scene/journey';
import { menuLine } from '@/lib/scene/menuLine';
import { viewportSize } from '@/lib/viewport';
import { CITIES } from '@/data/cities';
import CityLabels from './CityLabels';
import ProjectDossier from './ProjectDossier';
import WorkIndex from './WorkIndex';
import LetterModal, { Letter } from './Letter';

const NAV: { label: string; target: NavTarget; chapter: number }[] = [
  { label: 'Lavori', target: 'works', chapter: 2 },
  { label: 'Metodo', target: 'method', chapter: 3 },
  { label: 'Chi sono', target: 'about', chapter: 4 },
  { label: 'Contatti', target: 'contact', chapter: 5 },
];

/** Gli indirizzi diretti alle sezioni, usati dalle altre pagine: /#contatti apre il sito già lì. */
const HASH: Record<string, NavTarget> = { '#lavori': 'works', '#metodo': 'method', '#chi-sono': 'about', '#contatti': 'contact' };

/** Dove il menu scende in basso, a portata di pollice: la stessa soglia del foglio di stile. */
const PHONE = '(max-width: 900px) and (max-aspect-ratio: 1/1)';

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

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const curRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const isProjectRef = useRef(true);
  const barRef = useRef<HTMLElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const sceneRef = useRef<Scene | null>(null);
  const coverHitRef = useRef<HTMLButtonElement>(null);
  const typedRef = useRef(0);
  const titleHitRef = useRef<HTMLButtonElement>(null);
  const citiesRef = useRef<HTMLUListElement>(null);
  const allRef = useRef<HTMLButtonElement>(null);
  const cityTimer = useRef(0);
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
  // l'anello delle città: quella scelta resta accesa, quella sotto il cursore si affaccia soltanto
  const [picked, setPicked] = useState<number | null>(null);
  const [peek, setPeek] = useState<number | null>(null);
  const city = peek ?? picked;
  // cosa è aperto sopra la scena lo dice la cronologia del browser: scheda, lettera, grafica in grande
  const { layers, push, swap, back } = useLayers();
  const found = useMemo(() => projects.findIndex((p) => slugOf(p.title) === layers.slug), [projects, layers.slug]);
  // finché il preloader raccoglie la polvere non si apre niente: chi arriva da un link vede prima il sito nascere
  const open = pre !== 'load' && found >= 0 ? found : null;
  const letter = pre !== 'load' && layers.letter;
  const index = pre !== 'load' && layers.index;
  const foundRef = useRef(found);
  foundRef.current = found;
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
    const inside = (x: number, y: number, w: number, h: number, minY = 0): [number, number] => {
      const [W, H] = viewportSize();
      const { x: m, top, bottom } = margins(W, H);
      // `minY` è la fine del titolo più lo stacco: il testo può scendere oltre il margine basso, mai salire sul titolo
      const cy = Math.min(Math.max(y, top), Math.max(top, H - bottom - h));
      return [Math.min(Math.max(x, m), Math.max(m, W - m - w)), Math.max(cy, minY)];
    };
    // sul telefono la linea di avanzamento passa sotto le voci del menu: servono i loro bordi, da 0 a 1
    let words: [number, number][] | null = null;
    const measureNav = () => {
      const line = barRef.current?.parentElement?.getBoundingClientRect();
      words = !line || !line.width || !matchMedia(PHONE).matches
        ? null
        : Array.from(navRef.current?.querySelectorAll('[data-nav]') ?? [], (a) => {
            // la parola, senza lo spazio in più che serve al dito
            const r = a.getBoundingClientRect();
            const pad = parseFloat(getComputedStyle(a).paddingLeft);
            return [(r.left + pad - line.left) / line.width, (r.right - pad - line.left) / line.width];
          });
    };
    measureNav();
    addEventListener('resize', measureNav);
    void document.fonts?.ready.then(measureNav);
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
          const to = HASH[location.hash];
          if (foundRef.current >= 0) sc.jump(sc.workTop(foundRef.current));
          else if (to) sc.jump(sc.scrollTop(to));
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
        // il posto libero non ha nulla da nascondere: il suo invito resta sempre visibile
        if (id === 'work' && fineRef.current && isProjectRef.current) v *= revealV;
        show(el, v);
        el.inert = v < 0.5;
        if (!b) continue;
        // mai più largo dello spazio fra i margini
        const [vw, vh] = viewportSize();
        const bw = Math.min(b.w, vw - 2 * edgeMargin(vw, vh));
        const wpx = `${Math.round(bw)}px`;
        if (el.style.width !== wpx) el.style.width = wpx;
        let x = b.align === 'right' ? b.x - b.w : b.align === 'center' ? b.x - b.w / 2 : b.x;
        let y = b.y;
        // una regola sola per tutti: se il testo sta sotto il suo titolo, ne resta staccato di `gap`.
        // Accanto al titolo, in un'altra colonna, può partire alla sua stessa altezza
        const { gap } = margins(vw, vh);
        let minY = 0;
        // il testo del lavoro segue il suo nome, anche sul telefono: a una quota fissa finiva sopra il tamburo
        const tr = id === 'work' ? f.hit.ink : null;
        if (tr && tr.h > 8) {
          // accanto alla sfera il testo parte dal bordo del nome; sul telefono il nome è centrato e il testo resta sul margine
          if (vw > vh) x = tr.x;
          // sul telefono il ruolo sta attaccato al nome: si leggono come una cosa sola
          y = minY = tr.y + tr.h + (vw > vh ? gap : 12);
        }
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
        const v = r ? f.weights[id] ?? 0 : 0;
        show(el, v);
        if (!r) continue;
        const centered = f.aligns[id] === 'center';
        if (centered !== el.classList.contains('cap-c')) el.classList.toggle('cap-c', centered);
        const cw = el.offsetWidth;
        const g = margins(...viewportSize()).gap;
        const [cx, cy] = inside(centered ? r.x + r.w / 2 - cw / 2 : r.x, r.y + r.h + g, cw, el.offsetHeight, r.y + r.h + g);
        el.style.transform = `translate(${cx.toFixed(1)}px,${(cy + (1 - v) * 10).toFixed(1)}px)`;
      }
      // i nomi delle città stanno accanto al loro punto sull'anello, dalla parte scelta in rings.ts, a meno che non escano dallo spazio
      const aw = f.weights.about ?? 0;
      const ul = citiesRef.current;
      if (ul) {
        ul.inert = aw < 0.5;
        ul.style.visibility = aw > 0.01 ? 'visible' : 'hidden';
        const [vw, vh] = viewportSize();
        const edge = vw > vh && f.blocks.about ? f.blocks.about.x - 24 : vw - 8;
        f.seats.forEach((s, i) => {
          const li = ul.children[i] as HTMLElement | undefined;
          if (!li) return;
          const left = s.left ? s.x - li.offsetWidth > 0 : s.x + li.offsetWidth > edge;
          if (left !== li.classList.contains('to-left')) li.classList.toggle('to-left', left);
          // il nome arriva quando la sua fascia è quasi al posto, non prima
          li.style.opacity = (aw * Math.max(0, (s.open - 0.7) / 0.3)).toFixed(3);
          li.style.transform = `translate(${(left ? s.x - li.offsetWidth : s.x).toFixed(1)}px,${s.y.toFixed(1)}px) translateY(-50%)`;
        });
      }
      if (allRef.current) show(allRef.current, f.weights.work ?? 0);
      if (barRef.current) barRef.current.style.width = `${(words && sc ? menuLine(f.T, sc.menuSpans(), words) : f.progress) * 100}%`;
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
      removeEventListener('resize', measureNav);
      scene.dispose();
      sceneRef.current = null;
    };
  }, []);

  useEffect(() => () => void document.documentElement.style.removeProperty('--acc'), []);

  // La scena nasce subito dalla copia salvata dei lavori; se Sanity ha novità arrivano durante il preloader
  useEffect(() => {
    // l'ultimo elemento è sempre il posto libero: la sua luna nasce ancora in formazione
    sceneRef.current?.setWorks(works.map((w, i) => ({ title: w.title, image: w.image, open: i === works.length - 1 })));
  }, [works]);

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
    // dal menu si arriva subito: attraversare tutte le sezioni in pochi istanti era caotico
    if (sceneRef.current) sceneRef.current.jump(top);
    else window.scrollTo({ top });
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
  isProjectRef.current = isProject;
  // il posto libero mostra sempre il suo invito: gli altri nomi del tamburo si spengono,
  // come al passaggio del mouse sui progetti, così non gli passano sotto
  useEffect(() => {
    sceneRef.current?.setIsolate(!isProject || revealRef.current === 1);
  }, [isProject]);
  // il lavoro davanti: un progetto apre la sua scheda, "Il tuo progetto" apre la lettera in un modal
  activateRef.current = () => {
    sceneRef.current?.pulseFrom('work', 0.9);
    if (isProject) push({ layer: 'sheet' }, pathOf(projects[work]));
    else push({ layer: 'letter' });
  };
  const activate = (e: MouseEvent) => {
    e.preventDefault();
    activateRef.current();
  };
  openRef.current = open !== null || letter || index;
  const openWork = (i: number) => {
    if (i < projects.length) swap({ layer: 'sheet' }, pathOf(projects[i]));
    else { sceneRef.current?.glide(i); swap({ layer: 'letter' }); }
  };
  useEffect(() => {
    sceneRef.current?.setIndex(index);
  }, [index]);
  useEffect(() => {
    sceneRef.current?.setCity(city ?? -1);
  }, [city]);
  // cambiando sezione l'anello torna intero
  useEffect(() => {
    if (chapter !== 4) { setPicked(null); setPeek(null); }
  }, [chapter]);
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
  const layered = open !== null || letter || index;
  const wasLayered = useRef(false);
  useEffect(() => {
    if (layered || !wasLayered.current) { wasLayered.current = layered; return undefined; }
    wasLayered.current = false;
    let raf = 0;
    let tries = 0;
    // la zona cliccabile del lavoro ricompare al primo fotogramma utile della scena
    const seek = () => {
      const el = coverHitRef.current;
      if (document.activeElement && document.activeElement !== document.body) return;
      if (el && el.style.display === 'block') el.focus({ preventScroll: true });
      else if (tries++ < 60) raf = requestAnimationFrame(seek);
    };
    raf = requestAnimationFrame(seek);
    return () => cancelAnimationFrame(raf);
  }, [layered]);
  useEffect(() => {
    sceneRef.current?.setDossier(open !== null || letter);
  }, [open, letter]);
  // un attimo di tolleranza: dal nome alle sue info il cursore passa nel vuoto fra i due
  const reveal = (on: boolean) => () => {
    clearTimeout(hideRef.current);
    const set = (v: boolean) => { revealRef.current = v ? 1 : 0; sceneRef.current?.setIsolate(v || !isProjectRef.current); };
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
      const el = e.target as Element | null;
      if (el?.closest('a,button,input,textarea,select,label,.hud')) return;
      // il clic che chiude una scheda o la lettera arriva qui dopo che React l'ha già tolta: non deve riaprirla
      if (!el?.isConnected || el.closest('.dossier')) return;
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
  // fra un progetto e l'altro l'indirizzo cambia ma la cronologia no: Indietro torna al sito, non a tutti quelli sfogliati
  const step = useCallback(
    (d: number) => { if (open !== null) swap(null, pathOf(projects[(open + d + projects.length) % projects.length])); },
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
    if (sc && preRef.current === 'done' && workRef.current !== open) sc.jump(sc.workTop(open));
    return () => { document.title = title; };
  }, [open, projects]);
  // un indirizzo che non corrisponde a nessun progetto torna quello del sito
  useEffect(() => {
    if (pre === 'done' && layers.slug && found < 0) swap(null, '/');
  }, [pre, layers.slug, found, swap]);

  return (
    <div ref={rootRef} className={[open !== null || letter ? 'has-dossier' : '', index ? 'has-index' : '', pre === 'load' ? 'pre-load' : ''].join(' ').trim() || undefined}>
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
        <a href="#" onClick={go('top')}>Max Caggiano</a>
      </div>
      <nav ref={navRef} className="hud hud-nav t-ui" aria-label="Sezioni">
        {NAV.map((n) => (
          <Fragment key={n.target}>
            {/* il CV è una pagina sua; nel menu sta prima dei contatti, che chiudono sempre */}
            {n.target === 'contact' && <a href="/cv">CV</a>}
            <a href="#" data-nav className={chapter === n.chapter ? 'on' : undefined} onClick={go(n.target)}>
              {n.label}
            </a>
          </Fragment>
        ))}
      </nav>
      <div className="hud hud-tr t-ui">
        Potenza <time>{clock}</time>
      </div>
      </header>
      <div className="bar" aria-hidden="true">
        <i ref={barRef} />
      </div>

      <main>
      <button ref={coverHitRef} type="button" className="hit" aria-label={isProject ? `Apri ${current.title}` : 'Vai ai contatti'} onClick={activate} onFocus={(e) => { if (e.currentTarget.matches(':focus-visible')) reveal(true)(); }} onBlur={reveal(false)} />
      <button ref={titleHitRef} type="button" className="hit" tabIndex={-1} aria-hidden="true" onClick={activate} onMouseEnter={reveal(true)} onMouseLeave={reveal(false)} />

      {/* Didascalie: una frase sotto il titolo, nell'apertura e nella polvere */}
      {CAPS.map((c) => (
        <div key={c.id} className="cap" data-w={c.id}>
          <Words className={c.lead ? 't-lead' : 't-body'} text={c.text} />
        </div>
      ))}

      {/* Il ponte fra la polvere e i lavori: c'è solo all'arrivo sul primo progetto */}

      {/* I testi delle sezioni: blocchi sciolti, ognuno agganciato alla scena */}
      <section className="blocks" aria-label="Testo della sezione">
        <div className="sb sb-work" data-w="work" onMouseEnter={reveal(true)} onMouseLeave={reveal(false)}>
          <div key={work} className="sb-in">
            {current.role && <p className="w-role t-body">{current.role}</p>}
            {current.brief && <Words className={isProject ? 't-body' : 't-lead invite'} text={current.brief} />}
            {current.facts.length > 0 && <Lines rows={current.facts} />}
            <div className="w-acts">
              <a href="#" className="o-open t-action" onClick={activate}>
                {isProject ? 'Apri il progetto' : 'Scrivimi'}
              </a>
              {/* sul telefono l'indice sta accanto; su computer è fisso in basso, perché questo testo compare solo al passaggio */}
              <button type="button" className="w-all-in o-open t-action" onClick={() => push({ layer: 'index' })}>Tutti i lavori</button>
            </div>
          </div>
        </div>
        {METHOD_COPY.map((text, j) => (
          <div key={j} className="sb" data-w={`s${j}`}>
            <Words className="t-lead" text={text} />
          </div>
        ))}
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
                      return <li key={b}>{p ? <a href={pathOf(p)} onClick={(e) => { e.preventDefault(); push({ layer: 'sheet' }, pathOf(p)); }}>{b}</a> : b}</li>;
                    })}
                  </ul>
                </div>
              )}
            </div>
          </div>
          <Lines rows={ABOUT_FACTS} />
          <a href="/cv" className="o-open t-action">Leggi il CV</a>
        </div>
        <div className="sb sb-contact" data-w="contact">
          <Letter id="f" note={note} onSubmit={submit} onInput={typed} />
        </div>
      </section>

      <CityLabels ref={citiesRef} active={city} onHover={peekAt} onPick={(i) => { setPicked(picked === i ? null : i); setPeek(null); }} />
      <button ref={allRef} type="button" className="w-all o-open t-action" onClick={() => push({ layer: 'index' })}>Tutti i lavori</button>

      <div ref={trackRef} className="track">
        <h1 className="sr">Ogni brand merita il suo universo</h1>
        <h2 className="sr">Un'idea all'inizio è polvere</h2>
        <h2 className="sr">Lavori: {works.map((w) => w.title).join(', ')}</h2>
        <h2 className="sr">Metodo: mappo il territorio, fisso la rotta, costruisco e poi aggiustiamo, atterriamo e misuriamo</h2>
        <h2 className="sr">Chi sono: progetto brand dal 2017</h2>
        <h2 className="sr">Avvia un progetto</h2>
      </div>
      </main>
      {open !== null && <ProjectDossier projects={projects} index={open} item={layers.item} tag={layers.tag} onItem={(item) => (layers.item === null ? push : swap)({ layer: 'view', item })} onTag={(tag) => push({ layer: 'view', tag })} onBack={back} onStep={step} />}
      {index && <WorkIndex works={works} paths={works.map((_, i) => (projects[i] ? pathOf(projects[i]) : null))} current={work} onPoint={(i) => sceneRef.current?.glide(i)} onOpen={openWork} onClose={back} />}
      {letter && <LetterModal note={note} onSubmit={submit} onInput={typed} onClose={back} />}
      <div ref={curRef} className="cur" aria-hidden="true" />
      <div ref={ringRef} className="ring" data-label={isProject ? 'Apri' : 'Scrivimi'} aria-hidden="true" />
    </div>
  );
}
