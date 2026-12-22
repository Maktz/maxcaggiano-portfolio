// Il viaggio della camera attorno a una sfera di polvere. Il racconto è uno solo:
// la sfera è l'universo di un brand, la polvere sono le idee, i lavori sono polvere che ha preso forma,
// la rotta è un'orbita che la camera traccia attorno alla sfera passando da un punto all'altro.
// La sfera si vede sempre intera e si sposta nell'inquadratura: al centro, a destra, a sinistra.
// Titolo e testi la seguono e occupano lo spazio che lascia, ogni sezione con un taglio diverso.
// A ogni cambio di sezione la camera si allontana appena, ruota sulla sfera mentre la rotta
// allunga di un tratto e la sfera scivola nella sua nuova posizione.
// T si misura in schermate di scroll; tutti i tempi dopo i lavori slittano con il numero di progetti.

import { clamp, cross3, lerp, norm3, scale3, ss, madd, type Vec3 } from './math';

/** Mezzo angolo verticale del campo visivo a riposo (34°). */
export const TAN = Math.tan((17 * Math.PI) / 180);
/** Raggio della sfera. */
export const RS = 7;
/** Tutte le stazioni in ordine di viaggio, fasi del metodo comprese. */
export const STATION_IDS = ['hero', 'man', 'work', 's0', 's1', 's2', 's3', 'about', 'contact'];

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
  man: [45, -8],
  work: [90, 10],
  // il metodo è una stazione sola: la camera resta ferma sulle quattro fasi e cambia solo la forma
  s0: [202, 8],
  s1: [202, 8],
  s2: [202, 8],
  s3: [202, 8],
  about: [315, -14],
  contact: [360, 8],
};

export interface Timeline {
  /** numero di elementi nel tamburo dei lavori, "Il tuo progetto" compreso */
  works: number;
  workStart: number;
  workEnd: number;
  /** quando arriva la fase j del metodo */
  method: (j: number) => number;
  aboutStart: number;
  contactStart: number;
  /** dove comincia ogni cambio di capitolo: apertura→polvere, polvere→lavori, lavori→metodo, metodo→chi sono, chi sono→contatti */
  transfers: number[];
  /** dove comincia ogni spostamento della camera, fasi del metodo comprese: uno per tratto di rotta */
  moves: number[];
  total: number;
}

export const makeTimeline = (works: number): Timeline => {
  const steps = Math.max(1, works - 1);
  const heroEnd = 0.3;
  const manStart = heroEnd + TRANSFER;
  const manEnd = manStart + 0.55;
  const workStart = manEnd + TRANSFER;
  // ogni progetto ha tre quarti di schermata: abbastanza per vedere la polvere che prende forma
  // in fondo un tratto fermo: l'ultimo elemento (il tuo progetto) resta intero prima che la camera riparta
  const workEnd = workStart + Math.max(1.4, steps * 0.75) + WORK_HOLD;
  const methodStart = workEnd + TRANSFER;
  // ogni fase del metodo è una stazione piena: fra l'una e l'altra la camera fa lo stesso movimento dei capitoli
  const method = (j: number) => methodStart + j * (STEP + TRANSFER);
  const methodEnd = method(3) + STEP;
  const aboutStart = methodEnd + TRANSFER;
  const aboutEnd = aboutStart + 0.85;
  const contactStart = aboutEnd + TRANSFER;
  return {
    works,
    workStart,
    workEnd,
    method,
    aboutStart,
    contactStart,
    transfers: [heroEnd, manEnd, workEnd, methodEnd, aboutEnd],
    // la camera si muove solo fra una sezione e l'altra, mai dentro la stessa
    moves: [heroEnd, manEnd, workEnd, methodEnd, aboutEnd],
    total: contactStart + 0.5,
  };
};

/**
 * A che punto del metodo si è, in fasi: 0 sull'anello, 1 sulla spirale, 2 sul cubo, 3 sul nodo.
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
  method: tl.method(0),
  about: tl.aboutStart,
  contact: tl.total,
});

/** Capitolo attivo, per accendere la voce del menu. 0 apertura, 1 polvere, 2 lavori, 3 metodo, 4 chi sono, 5 contatti. */
export const chapterAt = (T: number, tl: Timeline): number => {
  // il capitolo cambia a metà del trasferimento, quando la camera è più lontana
  const k = tl.transfers.findIndex((t0) => T < t0 + TRANSFER / 2);
  return k < 0 ? 5 : k;
};

export type Weights = Record<string, number>;

interface Win { a0: number; a1: number; b0: number; b1: number }

/** Finestre delle stazioni, in schermate: la stazione arriva fra a0 e a1 e se ne va fra b0 e b1. */
const windows = (tl: Timeline): Record<string, Win> => {
  const [heroEnd, manEnd, workEnd, , aboutEnd] = tl.transfers;
  const stay = (start: number, end: number): Win => ({ a0: start - 0.2, a1: start, b0: end, b1: end + 0.2 });
  const W: Record<string, Win> = {
    hero: { a0: -2, a1: -1, b0: heroEnd - 0.1, b1: heroEnd + 0.15 },
    man: stay(heroEnd + TRANSFER, manEnd),
    work: stay(tl.workStart, workEnd),
    about: stay(tl.aboutStart, aboutEnd),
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

/**
 * Le lune dei progetti girano sulla stessa orbita inclinata della rotta, un po' più in alto:
 * sfiorano la sfera come satelliti bassi. `deg` è la loro longitudine.
 */
export const MOON_ORBIT = RS * 1.24;
export const moonAt = (deg: number): Vec3 => scale3(dirAt(deg, orbitLat(deg)), MOON_ORBIT);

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
  block?: Block;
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

/** Lo spazio della copertina dei lavori, in coordinate locali della stazione: centro, altezza e larghezza massime. */
export interface CoverBox { x: number; y: number; z: number; h: number; w: number }

/** L'altezza di una copertina con questo rapporto: piena in verticale, ridotta se in larghezza non entra. */
export const coverH = (box: CoverBox, aspect: number): number => Math.min(box.h, box.w / aspect);

export interface Layout {
  wide: boolean;
  /** telefono in orizzontale */
  short: boolean;
  st: Record<string, Station>;
  /** copertina dei lavori, in coordinate locali della stazione dei lavori */
  img: CoverBox;
  /** raggio del tamburo dei titoli dei lavori, in unità della scena */
  drumR: number;
  /** dove si ferma la luna del posto libero ai contatti: accanto alla sfera, verso il centro dello schermo */
  berth: Vec3;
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

/**
 * La regola dei margini, uguale per titoli 3D e testi, tutta in multipli di 8.
 * Schermi larghi: 96 px su tutti e quattro i lati, a metà fra 72 e 128: abbastanza aria a 1280, non troppa a 1920.
 * Telefono: 24 ai lati, 72 in alto per il nome, 80 in basso per il menu, che sta dove arriva il pollice.
 * Telefono in orizzontale: 48 ai lati, 60 in alto per il menu, 24 in basso.
 * `gap` è la distanza minima fra un titolo e il testo che lo accompagna: mai attaccati.
 */
export const margins = (W: number, H: number) => {
  const x = edgeMargin(W, H);
  if (isShort(W, H)) return { x, top: 60, bottom: 24, gap: 16 };
  const wide = W > H;
  return { x, top: wide ? 96 : 72, bottom: wide ? 96 : 80, gap: wide ? 48 : 32 };
};

/** I punti su cui lo scroll si ferma: ogni stazione, ogni progetto, ogni fase del metodo. In schermate. */
/**
 * I tratti in cui una stazione è ferma e intera: fermarsi lì dentro è già una posa,
 * lo scroll magnetico non deve riportare indietro all'inizio del tratto.
 */
export const snapHolds = (tl: Timeline): [number, number][] => {
  const [heroEnd, manEnd, , methodEnd, aboutEnd] = tl.transfers;
  // l'apertura no: da lì un gesto deciso deve sempre portare alla polvere, è il gesto che apre la sfera
  const out: [number, number][] = [[heroEnd + TRANSFER, manEnd], [tl.aboutStart, aboutEnd]];
  for (let j = 0; j < 4; j++) out.push([tl.method(j), Math.min(tl.method(j) + STEP, methodEnd)]);
  return out;
};

/** Dove si ferma il lavoro k del tamburo, in schermate. */
export const workAt = (tl: Timeline, k: number): number => {
  const steps = Math.max(1, tl.works - 1);
  const span = tl.workEnd - WORK_HOLD - tl.workStart;
  return tl.workStart + (k * span) / steps + (k === steps ? WORK_HOLD / 2 : 0);
};

export const snapStops = (tl: Timeline): number[] => {
  const [heroEnd] = tl.transfers;
  const out = [0, heroEnd + TRANSFER];
  for (let k = 0; k <= Math.max(1, tl.works - 1); k++) out.push(workAt(tl, k));
  for (let j = 0; j < 4; j++) out.push(tl.method(j));
  out.push(tl.aboutStart, tl.total);
  return out;
};

export const makeLayout = (asp: number, W: number, tl: Timeline, displaySize: number, displaySizeNarrow: number): Layout => {
  const wide = asp > 1;
  const short = isShort(W, W / asp);
  // in orizzontale su telefono il titolo usa il corpo del telefono, un filo più piccolo: l'altezza è la metà
  const DS = short ? displaySizeNarrow * 0.9 : wide ? displaySize : displaySizeNarrow;
  // margine dal bordo, in coordinate normalizzate: −1 + m è il bordo sinistro del testo
  const m = (2 * edgeMargin(W, W / asp)) / W;
  const L = -1 + m;
  // la colonna del telefono: da margine a margine, in frazione della larghezza. Prima era il 92%,
  // più larga dei margini, e titoli e testi arrivavano al bordo dello schermo
  const TW = 1 - m;

  const C = (c: Comp): Comp => c;
  const comps: Record<string, Comp> = wide
    ? {
        hero: C({ cx: 0, cy: 0, rho: 0.78, tx: 0, ty: 0.03, tw: 0.78, align: 'center' }),
        man: C({ cx: 0.4, cy: -0.02, rho: 0.84, tx: L, ty: 0.12, tw: 0.5, align: 'left' }),
        work: C({ cx: -0.36, cy: 0, rho: 0.74, tx: 0.12, ty: 0.2, tw: 0.36, align: 'left', bx: 0.12, by: 0, bw: 0.26, ba: 'left' }),
        // metodo: la forma a sinistra, titolo e testo a destra su un solo bordo a bandiera, come in Chi sono.
        // La sfera è più piccola che altrove perché anello e nodo escono dal suo raggio: così restano nei margini
        // Prima titolo in alto a sinistra e testo in basso a destra: tre punti d'attacco, la pagina si scomponeva
        s0: C({ cx: -0.42, cy: -0.02, rho: 0.54, tx: 0.08, ty: 0.36, tw: 0.42, align: 'left', bx: 0.08, by: 0, bw: 0.3, ba: 'left' }),
        s1: C({ cx: -0.42, cy: -0.02, rho: 0.54, tx: 0.08, ty: 0.36, tw: 0.42, align: 'left', bx: 0.08, by: 0, bw: 0.3, ba: 'left' }),
        s2: C({ cx: -0.42, cy: -0.02, rho: 0.54, tx: 0.08, ty: 0.36, tw: 0.42, align: 'left', bx: 0.08, by: 0, bw: 0.3, ba: 'left' }),
        s3: C({ cx: -0.42, cy: -0.02, rho: 0.54, tx: 0.08, ty: 0.36, tw: 0.42, align: 'left', bx: 0.08, by: 0, bw: 0.3, ba: 'left' }),
        // l'anello è più largo della sfera: la misura segue la larghezza, così va da un margine all'altro senza toccare il testo
        about: C({ cx: -0.44, cy: 0, rho: Math.min(0.66, 0.385 * asp), tx: 0.08, ty: 0.36, tw: 0.4, align: 'left', bx: 0.08, by: 0, bw: 0.37, ba: 'left' }),
        // contatti: il testo tutto a sinistra, su un solo bordo, la sfera che respira a destra, lontana dal cursore
        // mentre si scrive. Titolo in alto, la lettera sotto con lo stacco della regola
        contact: C({ cx: 0.5, cy: -0.04, rho: 0.62, tx: L, ty: 0.36, tw: 0.5, align: 'left', bx: L, by: 0, bw: 0.4, ba: 'left' }),
      }
    : {
        // telefono, un sistema solo. Apertura e polvere: il titolo al centro della nebulosa, nello stesso punto,
        // così la seconda frase prende il posto della prima. Dal metodo ai contatti la regola di Chi sono:
        // la forma piccola in alto a sinistra, sotto il titolo a bandiera e il suo testo, sempre alla stessa quota
        hero: C({ cx: 0, cy: 0.04, rho: 0.44, tx: 0, ty: 0.04, tw: TW, align: 'center' }),
        man: C({ cx: 0, cy: 0.04, rho: 0.44, tx: 0, ty: 0.04, tw: TW, align: 'center' }),
        // lavori: copertina e nome raccolti al centro dello schermo, non ai due estremi
        work: C({ cx: 0, cy: 0.24, rho: 0.42, tx: 0, ty: -0.2, tw: TW * 0.82, align: 'center', bx: L, by: -0.4, bw: TW, ba: 'left' }),
        s0: C({ cx: -0.36, cy: 0.6, rho: 0.26, tx: L, ty: 0.14, tw: TW, align: 'left', bx: L, by: -0.08, bw: TW, ba: 'left' }),
        s1: C({ cx: -0.36, cy: 0.6, rho: 0.26, tx: L, ty: 0.14, tw: TW, align: 'left', bx: L, by: -0.08, bw: TW, ba: 'left' }),
        s2: C({ cx: -0.36, cy: 0.6, rho: 0.26, tx: L, ty: 0.14, tw: TW, align: 'left', bx: L, by: -0.08, bw: TW, ba: 'left' }),
        s3: C({ cx: -0.36, cy: 0.6, rho: 0.26, tx: L, ty: 0.14, tw: TW, align: 'left', bx: L, by: -0.08, bw: TW, ba: 'left' }),
        // l'anello occupa tutta la colonna: i nomi delle città devono starci e toccarsi
        about: C({ cx: 0, cy: 0.56, rho: 0.36, tx: L, ty: 0.14, tw: TW, align: 'left', bx: L, by: -0.08, bw: TW, ba: 'left' }),
        contact: C({ cx: -0.36, cy: 0.6, rho: 0.22, tx: L, ty: 0.14, tw: TW, align: 'left', bx: L, by: -0.08, bw: TW, ba: 'left' }),
      };
  // telefono in orizzontale: la stessa pagina a due colonne, ma titolo e testo partono dal margine alto
  // e la colonna è più larga. Prima titoli e modulo uscivano dallo schermo e non si potevano raggiungere
  if (short) {
    const col = (x: number): Partial<Comp> => ({ tx: x, ty: 0.9, tw: (1 - m - x) / 2, bx: x, by: 0.9, bw: (1 - m - x) / 2 });
    // il nome sul tamburo non passa dalla regola dei margini: la sua quota va data già giusta
    Object.assign(comps.work, col(0.1), { cx: -0.42, ty: 0.42 });
    for (const id of ['s0', 's1', 's2', 's3']) Object.assign(comps[id], col(-0.04), { cx: -0.5 });
    Object.assign(comps.about, col(-0.14), { cx: -0.56, rho: Math.min(0.8, 0.33 * asp) });
    Object.assign(comps.contact, col(L), { cx: 0.6, tw: 0.5, bw: 0.54 });
  }
  const compOf = (id: string) => comps[id];

  const st: Record<string, Station> = {};
  let berth: Vec3 = [0, 0, 0];
  const view: Record<string, { R: number; F: number; sx: number; sy: number }> = {};
  for (const id of STATION_IDS) {
    const c = compOf(id);
    const sx = c.cx;
    // la sfera intera: dentro lo schermo in larghezza e sotto il menu in altezza
    const rho = Math.min(c.rho, asp * (0.97 - Math.abs(sx)), 0.94 - Math.abs(c.cy));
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
    if (id === 'contact') {
      // fuori dal disco della sfera, dal lato del centro dello schermo, dove c'è spazio libero
      const rw = wy(rho);
      berth = local(frame, -Math.sign(sx || 1) * (rw + 2.2), rw * 0.35);
    }
    st[id] = {
      frame,
      ...(c.align === 'left' ? { left: wx(c.tx - sx) } : { cx: wx(c.tx - sx) }),
      y: wy(c.ty - c.cy),
      maxW: wx(c.tw * 2),
      lineH: DS * 2 * F * TAN,
      ...(c.bx !== undefined && c.by !== undefined
        ? { block: { x: wx(c.bx - sx), y: wy(c.by - c.cy), w: c.bw ?? 0.3, align: c.ba ?? 'left' } }
        : {}),
    };
  }

  // la copertina sta al centro della sfera, davanti: la polvere che la forma viene da lì intorno
  const wv = view.work;
  const img: CoverBox = wide
    ? { x: 0, y: 0, z: -0.2, h: 0.6 * 2 * wv.F * TAN, w: 0.4 * 2 * wv.F * TAN * asp }
    : { x: 0, y: 0, z: -0.2, h: 0.34 * 2 * wv.F * TAN, w: 0.86 * 2 * wv.F * TAN * asp };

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

  const [heroEnd, manEnd, workEnd, methodEnd, aboutEnd] = tl.transfers;
  at(0, 'hero');
  at(heroEnd, 'hero', 0.97);
  transfer(heroEnd, 'hero', 'man');
  at(heroEnd + TRANSFER, 'man');
  at(manEnd, 'man', 0.97);
  transfer(manEnd, 'man', 'work');
  at(tl.workStart, 'work');
  at(workEnd, 'work', 0.985);
  transfer(workEnd, 'work', 's0');
  for (let j = 0; j < 4; j++) {
    const Tj = tl.method(j);
    at(Tj, `s${j}`);
    at(Tj + STEP, `s${j}`);
  }
  transfer(methodEnd, 's3', 'about');
  at(tl.aboutStart, 'about');
  at(aboutEnd, 'about', 0.98);
  transfer(aboutEnd, 'about', 'contact');
  at(tl.contactStart, 'contact');
  at(tl.total + 1, 'contact', 0.97);

  return { wide, short, st, img, drumR: 2.6 * (wv.F / 4.6), berth, keys };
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
