// Il viaggio della camera attorno a una sfera di polvere. Il racconto è uno solo:
// la sfera è l'universo di un brand, la polvere sono le idee, i lavori sono polvere che ha preso forma,
// la rotta è un'orbita che la camera traccia attorno alla sfera passando da un punto all'altro.
// La sfera si vede sempre intera e si sposta nell'inquadratura: al centro, a destra, a sinistra.
// Titolo e testi la seguono e occupano lo spazio che lascia, ogni sezione con un taglio diverso.
// A ogni cambio di sezione la camera si allontana appena, ruota sulla sfera mentre la rotta
// allunga di un tratto e la sfera scivola nella sua nuova posizione.
// T si misura in schermate di scroll; tutti i tempi dopo i lavori slittano con il numero di progetti.

import { landFit } from './land';
import { clamp, cross3, lerp, norm3, scale3, ss, madd, type Vec3 } from './math';

/** Mezzo angolo verticale del campo visivo a riposo (34°). */
export const TAN = Math.tan((17 * Math.PI) / 180);
/** Raggio della sfera. */
export const RS = 7;
/** Tutte le stazioni in ordine di viaggio, fasi del metodo comprese. */
export const STATION_IDS = ['hero', 'work', 'man', 's0', 's1', 's2', 's3', 'born', 'about', 'land', 'press', 'talks', 'contact'];

/** Le tappe della rotta: una per ogni stazione, perché ogni cambio è lo stesso movimento e allunga la rotta. */
export const ROUTE = STATION_IDS;

/** Un cambio di sezione, in schermate: la camera si allontana, ruota mentre la rotta si allunga, si ferma. */
const TRANSFER = 0.6;
/** Dentro il trasferimento: quando la camera è più lontana e la rotta si disegna. */
const FAR_IN = 0.15;
const FAR_OUT = 0.45;
/** Quanto resta ferma la camera su una fase del metodo, prima di spostarsi sulla successiva. */
const STEP = 0.45;
const WORK_HOLD = 0.3;
/**
 * La rotta è un'orbita: un cerchio massimo inclinato che gira attorno a tutta la sfera, appena fuori
 * dalla polvere, come la traccia di un satellite. Si vede sempre, e a ogni cambio di sezione si allunga.
 */
const ORBIT_TILT = 24;
/** La longitudine verso cui l'orbita pende: dalle stazioni si vede aperta, mai di taglio. */
const ORBIT_NODE = 100;
export const ROUTE_R = RS * 1.08;
/** La latitudine dell'orbita a una longitudine, in gradi. */
export const orbitLat = (lon: number): number =>
  (Math.atan(-Math.tan((ORBIT_TILT * Math.PI) / 180) * Math.cos(((lon - ORBIT_NODE) * Math.PI) / 180)) * 180) / Math.PI;

/**
 * Da dove la camera guarda la sfera a ogni sezione: longitudine e latitudine in gradi.
 * Ogni cambio è lo stesso gesto: un ottavo di giro attorno alla sfera, salendo o scendendo
 * di latitudine, così l'orbita si inclina in modo diverso a ogni arrivo. Dall'apertura ai contatti
 * la camera fa un giro intero e la rotta si chiude su sé stessa.
 */
export const STOPS: Record<string, [number, number]> = {
  hero: [0, 10],
  work: [55, 10],
  // la polvere apre il metodo
  man: [135, -8],
  // il metodo è una stazione sola: la camera resta ferma sulle quattro fasi e cambia solo la forma
  s0: [202, 8],
  s1: [202, 8],
  s2: [202, 8],
  s3: [202, 8],
  born: [245, -6],
  about: [285, -14],
  land: [315, 6],
  press: [330, -6],
  talks: [345, 3],
  contact: [360, 8],
};

export interface Timeline {
  /** quanti lavori, "Il tuo progetto" compreso */
  works: number;
  workStart: number;
  workEnd: number;
  /** la polvere: "Un'idea all'inizio è polvere, il metodo le dà forma" apre il metodo */
  manStart: number;
  manEnd: number;
  /** quando arriva la fase j del metodo */
  method: (j: number) => number;
  /** la fotografia: da dove vengo, prima tappa di chi sono */
  bornStart: number;
  /** i brand e le loro città: la seconda */
  aboutStart: number;
  /** il territorio da scolpire: la terza */
  landStart: number;
  /** interviste e poi docenze, le ultime due di chi sono */
  pressStart: number;
  talksStart: number;
  contactStart: number;
  /** dove comincia ogni cambio di capitolo: apertura→lavori, lavori→polvere, polvere→metodo, metodo→fotografia, fotografia→progetto brand, progetto brand→territorio, territorio→interviste, interviste→docenze, docenze→contatti */
  transfers: number[];
  /** dove comincia ogni spostamento della camera, fasi del metodo comprese: uno per tratto di rotta */
  moves: number[];
  total: number;
}

export const makeTimeline = (works: number): Timeline => {
  const steps = Math.max(1, works - 1);
  // dall'apertura si entra subito nei lavori: è la promessa, e loro sono la prova
  const heroEnd = 0.3;
  const workStart = heroEnd + TRANSFER;
  // ogni progetto ha tre quarti di schermata
  // in fondo un tratto fermo: l'ultimo elemento (il tuo progetto) resta intero prima che la camera riparta
  const workEnd = workStart + Math.max(1.4, steps * 0.75) + WORK_HOLD;
  const manStart = workEnd + TRANSFER;
  const manEnd = manStart + 0.55;
  const methodStart = manEnd + TRANSFER;
  // ogni fase del metodo è una stazione piena: fra l'una e l'altra la camera fa lo stesso movimento dei capitoli
  const method = (j: number) => methodStart + j * (STEP + TRANSFER);
  const methodEnd = method(3) + STEP;
  const bornStart = methodEnd + TRANSFER;
  const bornEnd = bornStart + 0.6;
  const aboutStart = bornEnd + TRANSFER;
  const aboutEnd = aboutStart + 0.85;
  const landStart = aboutEnd + TRANSFER;
  const landEnd = landStart + 0.6;
  const pressStart = landEnd + TRANSFER;
  const pressEnd = pressStart + 0.6;
  const talksStart = pressEnd + TRANSFER;
  const talksEnd = talksStart + 0.6;
  const contactStart = talksEnd + TRANSFER;
  return {
    works,
    workStart,
    workEnd,
    manStart,
    manEnd,
    method,
    bornStart,
    aboutStart,
    landStart,
    pressStart,
    talksStart,
    contactStart,
    transfers: [heroEnd, workEnd, manEnd, methodEnd, bornEnd, aboutEnd, landEnd, pressEnd, talksEnd],
    // la camera si muove solo fra una sezione e l'altra, mai dentro la stessa
    moves: [heroEnd, workEnd, manEnd, methodEnd, bornEnd, aboutEnd, landEnd, pressEnd, talksEnd],
    total: contactStart + 0.5,
  };
};

/**
 * A che punto del metodo si è, in fasi: 0 sulla parabola, 1 sulla spirale, 2 sul cubo, 3 sulla città.
 * Intero per tutto il tratto fermo di ogni fase, cresce solo nei passaggi fra l'una e l'altra.
 * Prima cresceva in modo continuo: fermandosi a metà di una fase la forma era già mescolata alla prossima.
 */
export const methodPhase = (T: number, tl: Timeline): number => {
  for (let j = 0; j < 3; j++) {
    const end = tl.method(j) + STEP;
    if (T < tl.method(j + 1)) return j + ss(end, tl.method(j + 1), T);
  }
  return 3;
};

/** Dove porta ogni voce del menu, in schermate. */
export const navTargets = (tl: Timeline) => ({
  works: tl.workStart,
  // il metodo comincia dalla polvere
  method: tl.manStart,
  // "Chi sono" comincia dalla fotografia
  about: tl.bornStart,
  land: tl.landStart,
  press: tl.pressStart,
  talks: tl.talksStart,
  // la parete con tutti i lavori: la penultima della fila
  all: workAt(tl, tl.works - 2),
  contact: tl.total,
});

/** Il capitolo in cui si è. 0 apertura, 1 lavori, 2 polvere, 3 metodo, 4 chi sono, 5 contatti. */
export const chapterAt = (T: number, tl: Timeline): number => {
  // il capitolo cambia a metà del trasferimento, quando la camera è più lontana
  const k = tl.transfers.findIndex((t0) => T < t0 + TRANSFER / 2);
  // dalla fotografia alle docenze è tutto "chi sono"
  return k < 0 ? 5 : Math.min(k, 4);
};

export type Weights = Record<string, number>;

interface Win { a0: number; a1: number; b0: number; b1: number }

/** Finestre delle stazioni, in schermate: la stazione arriva fra a0 e a1 e se ne va fra b0 e b1. */
const windows = (tl: Timeline): Record<string, Win> => {
  const [heroEnd, workEnd, manEnd, , bornEnd, aboutEnd, landEnd, pressEnd, talksEnd] = tl.transfers;
  const stay = (start: number, end: number): Win => ({ a0: start - 0.2, a1: start, b0: end, b1: end + 0.2 });
  const W: Record<string, Win> = {
    hero: { a0: -2, a1: -1, b0: heroEnd - 0.1, b1: heroEnd + 0.15 },
    man: stay(tl.manStart, manEnd),
    work: stay(tl.workStart, workEnd),
    born: stay(tl.bornStart, bornEnd),
    land: stay(tl.landStart, landEnd),
    about: stay(tl.aboutStart, aboutEnd),
    press: stay(tl.pressStart, pressEnd),
    talks: stay(tl.talksStart, talksEnd),
    contact: { a0: tl.contactStart - 0.2, a1: tl.contactStart, b0: 1e6, b1: 1e6 + 1 },
  };
  for (let j = 0; j < 4; j++) W[`s${j}`] = stay(tl.method(j), tl.method(j) + STEP);
  return W;
};

/**
 * Quanto è presente ogni stazione: 0 assente, 1 a fuoco. Guida titoli, testi e particelle.
 * `out_<id>` dice quanto la camera è già oltre: guida la polvere in cui il titolo si scioglie.
 */
export const weightsAt = (T: number, tl: Timeline, intro: number): Weights => {
  const w: Weights = { intro };
  for (const [id, x] of Object.entries(windows(tl))) {
    w[id] = ss(x.a0, x.a1, T) * (1 - ss(x.b0, x.b1, T));
    w[`out_${id}`] = ss(x.b0, x.b1, T);
  }
  w.hero *= intro;
  const steps = Math.max(1, tl.works - 1);
  const ws = tl.workStart;
  const c = clamp((T - ws) / (tl.workEnd - WORK_HOLD - ws)) * steps;
  const f = Math.floor(c);
  w.cur = f + ss(0.2, 0.8, c - f);
  return w;
};

/** Un punto della sfera con il suo orientamento: origine, destra, alto, normale verso l'esterno. */
export interface Frame { o: Vec3; r: Vec3; u: Vec3; n: Vec3 }

export const dirAt = (lon: number, lat: number): Vec3 => {
  const a = (lon * Math.PI) / 180;
  const b = (lat * Math.PI) / 180;
  return [Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)];
};

/** Destra e alto come li vede una camera che guarda il centro della sfera tenendo l'orizzonte dritto. */
const axesAt = (n: Vec3) => {
  const r = norm3([n[2], 0, -n[0]]);
  return { r, u: cross3(n, r) };
};

/** Il punto della sfera da cui parte l'onda di una stazione: quello davanti alla camera, al centro della sfera vista. */
export const nodeOf = (id: string): Vec3 => dirAt(...STOPS[id]);

/**
 * Fin dove è disegnata la rotta, in tappe: 0 sulla prima, 1 sulla seconda, e così via.
 * Avanza solo negli spostamenti della camera, mentre si allontana e ruota:
 * ogni volta un tratto, sempre nello stesso modo. Sotto zero non è ancora partita.
 */
export const routeAt = (T: number, tl: Timeline): number =>
  // il punto di partenza compare mentre la camera lascia l'apertura, poi ogni spostamento aggiunge un tratto
  tl.moves.reduce((p, t0) => p + ss(t0 + FAR_IN, t0 + FAR_OUT, T), ss(tl.moves[0] - 0.1, tl.moves[0] + FAR_IN, T) - 1);

/**
 * Quanto la camera è in viaggio: 0 ferma su una stazione, 1 a metà di uno spostamento.
 * Guida la polvere di passaggio, che si vede solo mentre ci si muove.
 */
export const moveAt = (T: number, tl: Timeline): number =>
  tl.moves.reduce((m, t0) => Math.max(m, ss(t0, t0 + FAR_IN, T) * (1 - ss(t0 + FAR_OUT, t0 + TRANSFER, T))), 0);

/** Un punto in coordinate locali di una stazione: x verso destra, y verso l'alto, z verso l'esterno. */
export const local = (f: Frame, x: number, y: number, z = 0): Vec3 => madd(madd(madd(f.o, f.r, x), f.u, y), f.n, z);

/** Dove sta il blocco di testo di una sezione: un punto sul piano dei titoli e una larghezza in frazione dello schermo. */
export interface Block {
  x: number;
  y: number;
  /** larghezza in frazione della larghezza dello schermo */
  w: number;
  /** a che lato del punto si allinea il blocco: a sinistra il punto è il bordo sinistro, a destra quello destro */
  align: 'left' | 'right' | 'center';
}

export interface Station {
  frame: Frame;
  cx?: number;
  left?: number;
  y: number;
  maxW: number;
  lineH: number;
  /** il titolo poggia qui invece di stare centrato su `y`: con corpi che seguono la larghezza l'altezza non si sa prima */
  bottom?: number;
  /** altezza massima del titolo, quando poggia sul fondo */
  maxH?: number;
  block?: Block;
  /** una frase in due tempi: due titoli impilati, con lo stesso corpo. `below` è la seconda metà */
  stack?: { with: string; below: boolean };
}

interface Key {
  T: number;
  /** da dove guarda la camera, in gradi */
  lon: number;
  lat: number;
  /** distanza dal centro della sfera e distanza del piano a fuoco */
  R: number;
  F: number;
  /** dove sta il centro della sfera sullo schermo, in coordinate normalizzate: è uno spostamento ottico */
  sx: number;
  sy: number;
  ap: number;
}

export interface Layout {
  wide: boolean;
  /** telefono in orizzontale */
  short: boolean;
  st: Record<string, Station>;
  keys: Key[];
}

/**
 * La composizione di una sezione, in coordinate normalizzate dello schermo (−1…1, y verso l'alto).
 * La sfera cambia posto da una sezione all'altra; titolo e testo si dispongono nello spazio che lascia,
 * sfalsati fra loro, mai incolonnati: il testo non comincia dove comincia il titolo.
 */
interface Comp {
  /** centro della sfera e suo raggio apparente, in frazioni di mezza altezza */
  cx: number;
  cy: number;
  rho: number;
  /** il titolo: x del suo bordo (a sinistra) o del suo centro, y del suo centro, larghezza massima in frazione dello schermo */
  tx: number;
  ty: number;
  tw: number;
  align: 'left' | 'center';
  /** corpo del titolo in pixel, se non è quello di tutti */
  size?: number;
  /** il titolo poggia a questa quota, in pixel dal basso, e cresce verso l'alto fino a `up` pixel */
  foot?: number;
  up?: number;
  /** la sfera può uscire dallo schermo: un pianeta visto da vicino, non un'icona */
  crop?: boolean;
  /** il blocco di testo: x del bordo indicato da `ba`, y del suo bordo alto, larghezza in frazione dello schermo */
  bx?: number;
  by?: number;
  bw?: number;
  ba?: Block['align'];
}

/** A che distanza deve stare la camera perché la sfera abbia raggio apparente `rho`. */
const distFor = (rho: number) => RS / Math.sin(Math.atan(rho * TAN));

/**
 * Tutto si misura sullo schermo: le sezioni hanno la stessa composizione su ogni monitor.
 * La sfera resta sempre intera nello spazio che ha: se non entra, si rimpicciolisce.
 * Il percorso della sfera nell'inquadratura: centro, destra, sinistra, poi le quattro fasi del metodo
 * (centro, destra, sinistra, centro), infine sinistra e destra.
 * Sul telefono si alterna in verticale: sopra, sotto, e di lato quando si fa piccola.
 */
/**
 * Margine dal bordo dello schermo, in pixel. Su desktop cresce con la larghezza: a 1440 px sono circa 120,
 * perché testi attaccati al bordo leggono come un errore, non come una scelta. Lo usa anche il DOM.
 */
export const edgeMargin = (W: number, H: number): number => (isShort(W, H) ? 48 : W > H ? 96 : 24);

/** Un telefono girato in orizzontale: largo, ma alto meno di metà di un portatile. Ha margini e corpi suoi. */
export const isShort = (W: number, H: number): boolean => W > H && H < 520;

/** L'altezza della barra in fondo, quando è giù. È lo stesso numero di --bar-h in sistema.css. */
export const barHeight = (W: number, H: number): number => (isShort(W, H) ? 50 : W <= 900 && H >= W ? 66 : 78);

/**
 * La regola dei margini, uguale per titoli 3D e testi, tutta in multipli di 8.
 * Schermi larghi: 96 px su tutti e quattro i lati, a metà fra 72 e 128: abbastanza aria a 1280, non troppa a 1920.
 * Telefono: 24 ai lati, 72 in alto per il nome, 100 in basso: 66 sono della barra, che sta dove arriva il pollice.
 * Sotto i 720 px di altezza (un telefono con le barre del browser aperte) il fondo si stringe a 84 e lo stacco a 24.
 * Telefono in orizzontale: 48 ai lati e in alto, 60 in basso perché la barra lì è alta 50.
 * `gap` è la distanza minima fra un titolo e il testo che lo accompagna: mai attaccati.
 */
export const margins = (W: number, H: number) => {
  const x = edgeMargin(W, H);
  if (isShort(W, H)) return { x, top: 48, bottom: 60, gap: 16 };
  if (W > H) return { x, top: 96, bottom: 96, gap: 48 };
  return H < 720 ? { x, top: 72, bottom: 84, gap: 24 } : { x, top: 72, bottom: 100, gap: 32 };
};

/** Quanto sono alte le foto nella striscia delle interviste: sul telefono un servizio in 16:9 sta tutto nella colonna. */
export const stripHeight = (W: number, H: number): number =>
  Math.round(isShort(W, H) ? H * 0.4 : W > H ? Math.min(H * 0.44, 420) : Math.min(H * 0.32, (W - 48) * 0.5625));
/**
 * "Nasco fotografo": lì le foto sono il contenuto, non l'anteprima di un articolo. La nuvola prende tutta l'altezza che resta
 * fra il titolo e la barra; sotto ci stanno il testo e la didascalia, alti `note`.
 */
export const photoHeight = (W: number, H: number, note = stripNote(W, H)): number => {
  if (isShort(W, H)) return stripHeight(W, H);
  const { top, bottom, gap } = margins(W, H);
  const title = W > H ? 80 : 2 * Math.min(56, (W - 48) / 7.3);
  const room = H - top - title - gap - note - bottom;
  return Math.round(Math.max(W > H ? 240 : 104, Math.min(room, 620)));
};
/** Lo spazio per le due o tre righe sotto ogni foto. */
export const stripNote = (W: number, H: number): number => (isShort(W, H) ? 44 : W > H ? 72 : 92);

/** Dove si ferma il lavoro k, in schermate. */
export const workAt = (tl: Timeline, k: number): number => {
  const steps = Math.max(1, tl.works - 1);
  const span = tl.workEnd - WORK_HOLD - tl.workStart;
  return tl.workStart + (k * span) / steps + (k === steps ? WORK_HOLD / 2 : 0);
};

/**
 * Quando il primo lavoro comincia a salire, in schermate. Prima le onde crescono sulla sfera e la strappano: è da lì
 * che nasce il primo lavoro. Nel feed del telefono invece sta attaccato al dito dall'inizio.
 */
const FIRST_WAVE = 0.34;
const FIRST_PUSH = 0.03;

/**
 * Dove si è nella fila dei lavori: 0 il primo, 1 il secondo, e così via; -1 è la nebulosa da cui si arriva,
 * uno oltre l'ultimo è la polvere in cui si esce. È la posizione della pagina, senza molle: l'onda segue il gesto (photos.ts).
 */
export const photoAt = (T: number, tl: Timeline, feed = false): number => {
  const from = feed ? FIRST_PUSH : FIRST_WAVE;
  if (T < tl.workStart) return clamp((T - from) / (tl.workStart - from)) - 1;
  const steps = Math.max(1, tl.works - 1);
  return clamp((T - tl.workStart) / (tl.workEnd - WORK_HOLD - tl.workStart)) * steps + clamp((T - tl.workEnd) / (tl.manStart - 0.04 - tl.workEnd));
};

/** Le tappe: i punti su cui la pagina si ferma. Ogni stazione, ogni progetto, ogni fase del metodo, in schermate. */
export const snapStops = (tl: Timeline): number[] => {
  const out = [0];
  for (let k = 0; k <= Math.max(1, tl.works - 1); k++) out.push(workAt(tl, k));
  out.push(tl.manStart);
  for (let j = 0; j < 4; j++) out.push(tl.method(j));
  out.push(tl.bornStart, tl.aboutStart, tl.landStart, tl.pressStart, tl.talksStart, tl.total);
  return out;
};

/** `texts` è quanto sono alti davvero i testi delle sezioni larghe quanto la colonna: li misura la pagina. */
export const makeLayout = (asp: number, W: number, tl: Timeline, displaySize: number, displaySizeNarrow: number, texts: Record<string, number> = {}): Layout => {
  const wide = asp > 1;
  const short = isShort(W, W / asp);
  const H = W / asp;
  // in orizzontale su telefono il titolo usa il corpo del telefono, un filo più piccolo: l'altezza è la metà.
  // In verticale il corpo segue la colonna: "poi aggiustiamo", la riga più lunga, la riempie, e gli altri titoli hanno lo stesso
  const DS = short ? displaySizeNarrow * 0.9 : wide ? displaySize : Math.min(62, (W - 48) / 6.6) / H;
  // margine dal bordo, in coordinate normalizzate: −1 + m è il bordo sinistro del testo
  const m = (2 * edgeMargin(W, W / asp)) / W;
  const L = -1 + m;
  // la colonna del telefono: da margine a margine, in frazione della larghezza. Prima era il 92%,
  // più larga dei margini, e titoli e testi arrivavano al bordo dello schermo
  const TW = 1 - m;
  // telefono: titolo e testo del metodo poggiano sul fondo, sempre alla stessa quota, vicino al pollice;
  // la forma prende tutto quello che resta sopra, larga quanto la colonna. Prima era un'icona nell'angolo
  const px = (y: number) => 1 - (2 * y) / H;
  const mg = margins(W, H);
  const textTop = H - mg.bottom - 24 - 4 * 24;
  const titleMid = textTop - mg.gap - DS * H * 0.94;
  const zone = titleMid - DS * H * 0.94 - 16 - mg.top;
  // interviste e docenze: la striscia poggia sul fondo, il titolo le sta sopra; il pianeta sorge dietro, tagliato dal bordo,
  // prima a destra e poi a sinistra
  const lines = wide ? 1 : 2;
  const stripTop = H - mg.bottom - stripNote(W, H) - stripHeight(W, H);
  const pressMid = stripTop - mg.gap - (DS * H * 0.94 * lines) / 2;
  const bornTop = H - mg.bottom - (short ? stripNote(W, H) + photoHeight(W, H) : texts.born ?? H / 2);
  // la nebulosa sta al centro della nuvola: le foto le girano intorno
  const bornSky = px(bornTop + photoHeight(W, H) * (wide ? 0.48 : 0.36));
  const bornMid = bornTop - mg.gap - (DS * H * 0.94 * lines) / 2;
  const rise = barHeight(W, H) / H;
  const shape = { cx: 0, cy: px(mg.top + zone / 2), rho: Math.min(W - 48, zone) / 1.18 / H };

  /**
   * Telefono: quanto scende un testo lo decide la sua altezza vera, non una quota fissa. Se c'è spazio comincia appena
   * sotto la metà; se no sale quanto basta per fermarsi sopra la barra, e titolo e forma si stringono con lui.
   * `y` e `rho` sono la forma quando lo spazio c'è tutto, `y` in pixel dall'alto; `from` dove comincerebbe il testo.
   */
  const stand = (id: string, y: number, rho: number, from = 0.54) => {
    const half = DS * H * 0.94;
    const want = H * from;
    const top = Math.min(want, H - mg.bottom - (texts[id] ?? 0));
    const sky = (t: number) => t - mg.gap - 2 * half - mg.top;
    const k = Math.max(0.45, Math.min(1, sky(top) / sky(want)));
    return { cy: px(mg.top + (y - mg.top) * k), rho: rho * k, tx: L, ty: px(top - mg.gap - half), tw: TW, align: 'left' as const, bx: L, by: px(top), bw: TW, ba: 'left' as const };
  };

  const C = (c: Comp): Comp => c;
  const comps: Record<string, Comp> = wide
    ? {
        // al centro di quello che resta sopra la barra: a metà schermo la sfera toccava appena il bordo del pianeta in fondo
        hero: C({ cx: 0, cy: rise, rho: 0.78, tx: 0, ty: rise + 0.03, tw: 0.78, align: 'center' }),
        man: C({ cx: 0.4, cy: 0.04, rho: 0.84, tx: L, ty: 0.12, tw: 0.5, align: 'left' }),
        // ai lavori la nebulosa si vede solo dietro la parete con tutti gli altri
        work: C({ cx: 0, cy: 0.04, rho: 0.78, tx: 0, ty: 0.03, tw: 0.78, align: 'center' }),
        // metodo: la forma a sinistra, titolo e testo a destra su un solo bordo a bandiera, come in Chi sono.
        // La sfera è più piccola che altrove perché anello e nodo escono dal suo raggio: così restano nei margini
        // Prima titolo in alto a sinistra e testo in basso a destra: tre punti d'attacco, la pagina si scomponeva
        // cy .12: a metà fra la cima del titolo e la fine del testo, non a metà schermo. Più giù la forma sembrava cadere
        s0: C({ cx: -0.42, cy: 0.12, rho: 0.54, tx: 0.08, ty: 0.36, tw: 0.42, align: 'left', bx: 0.08, by: 0, bw: 0.3, ba: 'left' }),
        s1: C({ cx: -0.42, cy: 0.12, rho: 0.54, tx: 0.08, ty: 0.36, tw: 0.42, align: 'left', bx: 0.08, by: 0, bw: 0.3, ba: 'left' }),
        s2: C({ cx: -0.42, cy: 0.12, rho: 0.54, tx: 0.08, ty: 0.36, tw: 0.42, align: 'left', bx: 0.08, by: 0, bw: 0.3, ba: 'left' }),
        s3: C({ cx: -0.42, cy: 0.12, rho: 0.54, tx: 0.08, ty: 0.36, tw: 0.42, align: 'left', bx: 0.08, by: 0, bw: 0.3, ba: 'left' }),
        // il territorio è largo più che alto: esce dal bordo destro, il testo resta su un solo filo a sinistra
        land: C({ cx: 0.44, cy: -0.2, rho: 0.96, crop: true, tx: L, ty: 0.36, tw: 0.5, align: 'left', bx: L, by: 0, bw: 0.34, ba: 'left' }),
        // l'anello è più largo della sfera: la misura segue la larghezza, così va da un margine all'altro senza toccare il testo
        about: C({ cx: -0.44, cy: 0, rho: Math.min(0.66, 0.385 * asp), tx: 0.08, ty: 0.36, tw: 0.4, align: 'left', bx: 0.08, by: 0, bw: 0.37, ba: 'left' }),
        // contatti: il testo tutto a sinistra, su un solo bordo, la sfera che respira a destra, lontana dal cursore
        // mentre si scrive. Titolo in alto, la lettera sotto con lo stacco della regola
        born: C({ cx: 0, cy: bornSky, rho: 0.5, tx: L, ty: px(bornMid), tw: 0.7, align: 'left', bx: L, by: px(bornTop), bw: TW, ba: 'left' }),
        press: C({ cx: 0.52, cy: 0.5, rho: 0.86, crop: true, tx: L, ty: px(pressMid), tw: 0.7, align: 'left', bx: L, by: px(stripTop), bw: TW, ba: 'left' }),
        talks: C({ cx: -0.3, cy: 0.5, rho: 0.86, crop: true, tx: L, ty: px(pressMid), tw: 0.7, align: 'left', bx: L, by: px(stripTop), bw: TW, ba: 'left' }),
        contact: C({ cx: 0.5, cy: -0.04, rho: 0.62, tx: L, ty: 0.36, tw: 0.5, align: 'left', bx: L, by: 0, bw: 0.4, ba: 'left' }),
      }
    : {
        // telefono. L'apertura è un manifesto: il titolo grande quanto la colonna poggia sul fondo e il pianeta
        // sorge dietro, tagliato dal bordo. La polvere, che apre il metodo, ha la stessa impaginazione: sono le due frasi
        // che contano. Metodo: la forma sopra, larga quanto la colonna, titolo e testo sotto
        hero: C({ cx: 0.42, cy: 0.42, rho: 0.62, crop: true, tx: L, ty: 0, tw: TW, align: 'left', size: 200, foot: 120, up: H - mg.top - 140 }),
        man: C({ cx: 0.4, cy: 0.42, rho: 0.62, crop: true, tx: L, ty: 0, tw: TW, align: 'left', size: 200, foot: 216, up: H - mg.top - 230 }),
        work: C({ cx: 0, cy: 0.04, rho: 0.44, tx: 0, ty: 0.04, tw: TW, align: 'center' }),
        s0: C({ ...shape, tx: L, ty: px(titleMid), tw: TW, align: 'left', bx: L, by: px(textTop), bw: TW, ba: 'left' }),
        s1: C({ ...shape, tx: L, ty: px(titleMid), tw: TW, align: 'left', bx: L, by: px(textTop), bw: TW, ba: 'left' }),
        s2: C({ ...shape, rho: shape.rho * 0.88, tx: L, ty: px(titleMid), tw: TW, align: 'left', bx: L, by: px(textTop), bw: TW, ba: 'left' }),
        s3: C({ ...shape, tx: L, ty: px(titleMid), tw: TW, align: 'left', bx: L, by: px(textTop), bw: TW, ba: 'left' }),
        born: C({ cx: 0, cy: bornSky, rho: 0.3, tx: L, ty: px(bornMid), tw: TW, align: 'left', bx: L, by: px(bornTop), bw: TW, ba: 'left' }),
        // la carta è il contenuto: prende tutto quello che il testo non usa
        land: C({ cx: 0, crop: true, ...stand('land', H * 0.32, 0.46, 0.68) }),
        // l'anello occupa tutta la colonna: i nomi delle città devono starci e toccarsi
        about: C({ cx: 0, ...stand('about', H * 0.22, 0.36) }),
        press: C({ cx: 0.42, cy: 0.5, rho: 0.5, crop: true, tx: L, ty: px(pressMid), tw: TW, align: 'left', bx: L, by: px(stripTop), bw: TW, ba: 'left' }),
        talks: C({ cx: -0.36, cy: 0.5, rho: 0.5, crop: true, tx: L, ty: px(pressMid), tw: TW, align: 'left', bx: L, by: px(stripTop), bw: TW, ba: 'left' }),
        contact: C({ cx: 0, ...stand('contact', H * 0.2, 0.26) }),
      };
  // telefono in orizzontale: la stessa pagina a due colonne, ma titolo e testo partono dal margine alto
  // e la colonna è più larga. Prima titoli e modulo uscivano dallo schermo e non si potevano raggiungere
  if (short) {
    const col = (x: number): Partial<Comp> => ({ tx: x, ty: 0.9, tw: (1 - m - x) / 2, bx: x, by: 0.9, bw: (1 - m - x) / 2 });
    for (const id of ['s0', 's1', 's2', 's3']) Object.assign(comps[id], col(-0.04), { cx: -0.5 });
    // colonna più larga delle altre: una riga in meno, e i due link restano sopra la barra
    Object.assign(comps.land, col(L), { cx: 0.42, rho: 0.82, tw: 0.46, bw: 0.44 });
    Object.assign(comps.about, col(-0.14), { cx: -0.56, rho: Math.min(0.8, 0.33 * asp) });
    Object.assign(comps.contact, col(L), { cx: 0.6, tw: 0.5, bw: 0.54 });
  }
  // la carta sta fra il testo (sul telefono: il margine) e il margine destro, su qualunque larghezza
  const land = comps.land;
  const edge = edgeMargin(W, H);
  const map = landFit(W, edge, wide ? edge + (land.bw ?? 0) * W + 20 : -edge * 2, (land.rho * H) / 2);
  Object.assign(land, { cx: Math.min(land.cx, (2 * map.x) / W - 1), rho: (2 * map.R) / H });
  const compOf = (id: string) => comps[id];

  const st: Record<string, Station> = {};
  const view: Record<string, { R: number; F: number; sx: number; sy: number }> = {};
  for (const id of STATION_IDS) {
    const c = compOf(id);
    const sx = c.cx;
    // la sfera intera: dentro lo schermo in larghezza e sotto il menu in altezza
    const rho = c.crop ? c.rho : Math.min(c.rho, asp * (0.97 - Math.abs(sx)), 0.94 - Math.abs(c.cy));
    const Rd = distFor(rho);
    // il piano dei titoli sta davanti alla sfera: a fuoco il testo, la sfera appena morbida dietro
    const F = Rd - RS - 1.6;
    view[id] = { R: Rd, F, sx, sy: c.cy };
    const n = dirAt(...STOPS[id]);
    const { r, u } = axesAt(n);
    const frame: Frame = { o: scale3(n, Rd - F), r, u, n };
    // da coordinate dello schermo a unità della scena sul piano dei titoli
    const wx = (v: number) => v * F * TAN * asp;
    const wy = (v: number) => v * F * TAN;
    st[id] = {
      frame,
      ...(c.align === 'left' ? { left: wx(c.tx - sx) } : { cx: wx(c.tx - sx) }),
      y: wy(c.ty - c.cy),
      maxW: wx(c.tw * 2),
      lineH: (c.size ? c.size / H : DS) * 2 * F * TAN,
      ...(c.foot !== undefined ? { bottom: wy(px(H - c.foot) - c.cy), maxH: ((c.up ?? H) / H) * 2 * F * TAN } : {}),
      ...(c.bx !== undefined && c.by !== undefined
        ? { block: { x: wx(c.bx - sx), y: wy(c.by - c.cy), w: c.bw ?? 0.3, align: c.ba ?? 'left' } }
        : {}),
    };
  }

  // "Un'idea all'inizio è polvere" continua nella stessa inquadratura con "il metodo le dà forma"
  st.form = { ...st.man, stack: { with: 'man', below: true } };
  st.man.stack = { with: 'form', below: false };

  // chiavi della camera. Alla stazione: ferma sulla sua composizione.
  // Nel trasferimento: un po' più lontana, ruota verso la stazione successiva e mette a fuoco la sfera,
  // che intanto scivola verso il suo nuovo posto nell'inquadratura
  const keys: Key[] = [];
  const at = (T: number, id: string, pull = 1) => {
    const v = view[id];
    keys.push({ T, lon: STOPS[id][0], lat: STOPS[id][1], R: v.R * pull, F: v.F * pull, sx: v.sx, sy: v.sy, ap: 0.0032 });
  };
  const away = (T: number, a: string, b: string, frac: number) => {
    const va = view[a];
    const vb = view[b];
    const Rd = Math.max(va.R, vb.R) * 1.14;
    keys.push({
      T,
      lon: lerp(STOPS[a][0], STOPS[b][0], frac),
      lat: lerp(STOPS[a][1], STOPS[b][1], frac),
      R: Rd,
      F: Rd - RS * 0.6,
      sx: lerp(va.sx, vb.sx, frac),
      sy: lerp(va.sy, vb.sy, frac),
      ap: 0.0036,
    });
  };
  // le due chiavi lontane dividono l'arco in parti proporzionali ai loro tempi (.15, .30, .15 di .6):
  // così la camera gira a velocità costante nel mezzo, senza rallentare fra un tratto e l'altro
  const transfer = (T0: number, a: string, b: string) => {
    away(T0 + FAR_IN, a, b, FAR_IN / TRANSFER);
    away(T0 + FAR_OUT, a, b, FAR_OUT / TRANSFER);
  };

  const [heroEnd, workEnd, manEnd, methodEnd, bornEnd, aboutEnd, landEnd, pressEnd, talksEnd] = tl.transfers;
  at(0, 'hero');
  at(heroEnd, 'hero', 0.97);
  transfer(heroEnd, 'hero', 'work');
  at(tl.workStart, 'work');
  at(workEnd, 'work', 0.985);
  transfer(workEnd, 'work', 'man');
  at(tl.manStart, 'man');
  at(manEnd, 'man', 0.97);
  transfer(manEnd, 'man', 's0');
  for (let j = 0; j < 4; j++) {
    const Tj = tl.method(j);
    at(Tj, `s${j}`);
    at(Tj + STEP, `s${j}`);
  }
  transfer(methodEnd, 's3', 'born');
  at(tl.bornStart, 'born');
  at(bornEnd, 'born', 0.985);
  transfer(bornEnd, 'born', 'about');
  at(tl.aboutStart, 'about');
  at(aboutEnd, 'about', 0.98);
  transfer(aboutEnd, 'about', 'land');
  at(tl.landStart, 'land');
  at(landEnd, 'land', 0.985);
  transfer(landEnd, 'land', 'press');
  at(tl.pressStart, 'press');
  at(pressEnd, 'press', 0.985);
  transfer(pressEnd, 'press', 'talks');
  at(tl.talksStart, 'talks');
  at(talksEnd, 'talks', 0.985);
  transfer(talksEnd, 'talks', 'contact');
  at(tl.contactStart, 'contact');
  at(tl.total + 1, 'contact', 0.97);

  return { wide, short, st, keys };
};

export interface CameraState {
  e: Vec3;
  l: Vec3;
  f: number;
  ap: number;
  /** spostamento ottico: dove cade il centro della sfera sullo schermo */
  sx: number;
  sy: number;
}

const CHANNELS = ['lon', 'lat', 'R', 'F', 'ap', 'sx', 'sy'] as const;
type Channel = (typeof CHANNELS)[number];
const slopeCache = new WeakMap<Key[], Record<Channel, number[]>>();

/**
 * Pendenze di una curva cubica monotona (Fritsch–Carlson) che passa per tutte le chiavi.
 * Prima ogni tratto aveva la sua curva a S, che parte e arriva da ferma: fra una sezione e l'altra
 * la camera si fermava a ogni chiave intermedia e procedeva a scatti. Con una curva unica la velocità
 * è continua: la camera parte, gira e atterra in un solo gesto. Dove la curva piega o resta piatta
 * (le stazioni) la pendenza è zero, quindi la camera si ferma sempre dolcemente e non va mai oltre.
 */
const slopesOf = (K: Key[]): Record<Channel, number[]> => {
  const hit = slopeCache.get(K);
  if (hit) return hit;
  const out = {} as Record<Channel, number[]>;
  for (const ch of CHANNELS) {
    const n = K.length;
    const d: number[] = [];
    for (let k = 0; k < n - 1; k++) d.push((K[k + 1][ch] - K[k][ch]) / Math.max(1e-6, K[k + 1].T - K[k].T));
    const m = new Array<number>(n).fill(0);
    for (let k = 1; k < n - 1; k++) {
      const d0 = d[k - 1];
      const d1 = d[k];
      if (d0 * d1 <= 0) continue;
      const h0 = K[k].T - K[k - 1].T;
      const h1 = K[k + 1].T - K[k].T;
      m[k] = (3 * (h0 + h1)) / ((2 * h1 + h0) / d0 + (h1 + 2 * h0) / d1);
    }
    out[ch] = m;
  }
  slopeCache.set(K, out);
  return out;
};

export const cameraAt = (lay: Layout, T: number): CameraState => {
  const K = lay.keys;
  const M = slopesOf(K);
  let i = 0;
  while (i < K.length - 2 && T > K[i + 1].T) i++;
  const a = K[i];
  const b = K[i + 1];
  const h = Math.max(1e-6, b.T - a.T);
  const u = clamp((T - a.T) / h);
  const u2 = u * u;
  const u3 = u2 * u;
  // base di Hermite: valori e pendenze ai due estremi del tratto
  const m = (ch: Channel) =>
    (2 * u3 - 3 * u2 + 1) * a[ch] + (u3 - 2 * u2 + u) * h * M[ch][i] + (-2 * u3 + 3 * u2) * b[ch] + (u3 - u2) * h * M[ch][i + 1];
  // si interpolano gli angoli, non le posizioni: la camera gira attorno alla sfera, non la attraversa
  return {
    e: scale3(dirAt(m('lon'), m('lat')), m('R')),
    l: [0, 0, 0],
    f: m('F'),
    ap: m('ap'),
    sx: m('sx'),
    sy: m('sy'),
  };
};
