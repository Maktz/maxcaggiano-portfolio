// Il viaggio della camera attorno a una sfera di polvere. Il racconto è uno solo:
// la sfera è l'universo di un brand, la polvere sono le idee, i lavori sono polvere che ha preso forma,
// la rotta è un'orbita che la camera traccia attorno alla sfera passando da un punto all'altro.
// Ogni sezione è un punto della sfera. Il ritmo è sempre lo stesso: a ogni cambio di sezione
// la camera si stacca, mostra la sfera intera mentre la rotta allunga di un tratto, poi torna giù.
// Dentro il metodo invece scivola vicina da una fase all'altra. In tutto quasi un giro completo.
// T si misura in schermate di scroll; tutti i tempi dopo i lavori slittano con il numero di progetti.

import { clamp, cross3, lerp, madd, norm3, scale3, ss, type Vec3 } from './math';

/** Mezzo angolo verticale del campo visivo a riposo (34°). */
export const TAN = Math.tan((17 * Math.PI) / 180);
/** Raggio della sfera. */
export const RS = 7;
/** Quanto galleggiano i contenuti sopra la superficie: abbastanza perché la polvere dietro sia già sfocata. */
const LIFT = 1.1;
/**
 * Le stazioni con testo da leggere: qui si apre la colonna laterale. Dopo l'apertura e la polvere
 * il testo sta sempre lì, metodo compreso; prima c'è solo una frase sotto il titolo.
 */
export const SIDE_STATIONS = ['work', 's0', 's1', 's2', 's3', 'about', 'contact'];

/** Le tappe della rotta, una per sezione: parte dall'apertura e arriva ai contatti. */
export const ROUTE = ['hero', 'man', 'work', 's0', 'about', 'contact'];

/** Tutte le stazioni in ordine di viaggio, fasi del metodo comprese. */
export const STATION_IDS = ['hero', 'man', 'work', 's0', 's1', 's2', 's3', 'about', 'contact'];

/** Un cambio di sezione, in schermate: la camera sale, resta lontana mentre la rotta si allunga, torna giù. */
const TRANSFER = 0.6;
/** Dentro il trasferimento: quando la camera è lontana e la rotta si disegna. */
const FAR_IN = 0.15;
const FAR_OUT = 0.45;
/** Una fase del metodo e lo scivolamento fino alla successiva. */
const STEP = 0.45;
const GLIDE = 0.3;
/**
 * La rotta è un'orbita: un cerchio massimo inclinato che gira attorno a tutta la sfera, appena fuori
 * dalla polvere, come la traccia di un satellite. Si vede quando la camera si allontana fra una
 * stazione e l'altra; alle stazioni resta sotto l'inquadratura e lascia il titolo da solo.
 */
const ORBIT_TILT = 24;
/** La longitudine verso cui l'orbita pende: dai trasferimenti principali si vede aperta, mai di taglio. */
const ORBIT_NODE = 100;
export const ROUTE_R = RS * 1.08;
/** La latitudine dell'orbita a una longitudine, in gradi. */
export const orbitLat = (lon: number): number =>
  (Math.atan(-Math.tan((ORBIT_TILT * Math.PI) / 180) * Math.cos(((lon - ORBIT_NODE) * Math.PI) / 180)) * 180) / Math.PI;
/**
 * Alle stazioni la camera sta alta e vede la calotta della sfera: la superficie sotto il titolo
 * è a questa latitudine. Da lì parte l'onda di luce all'arrivo.
 */
const SURFACE_LAT = 63;

/** Distanza della camera dal centro a metà di un trasferimento: da lì la sfera si vede tutta. */
const ORBIT = 26;
/**
 * Alle stazioni il contenuto e la camera stanno più in alto della sfera, lungo il suo "alto" locale:
 * la sfera entra dal basso e il suo orizzonte curvo attraversa il terzo inferiore dell'inquadratura.
 * Il titolo sta sopra, su fondo scuro, e si capisce sempre di essere in orbita.
 */
const RISE = 8;

/**
 * Dove sta ogni sezione sulla sfera: longitudine e latitudine in gradi.
 * Tutte sull'equatore: la camera gira attorno alla sfera su un solo piano, e a ogni stazione
 * l'orizzonte cade nello stesso punto. Le quattro fasi del metodo sono vicine: la camera ci scivola sopra.
 */
export const STOPS: Record<string, [number, number]> = {
  hero: [0, 0],
  // la polvere e i lavori sono vicini: la polvere vista qui è la stessa che poi sale a formare le copertine
  man: [62, 0],
  work: [86, 0],
  s0: [132, 0],
  s1: [150, 0],
  s2: [168, 0],
  s3: [186, 0],
  about: [236, 0],
  contact: [292, 0],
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
  /** dove comincia ogni cambio di sezione: apertura→polvere, polvere→lavori, lavori→metodo, metodo→chi sono, chi sono→contatti */
  transfers: number[];
  total: number;
}

export const makeTimeline = (works: number): Timeline => {
  const steps = Math.max(1, works - 1);
  const heroEnd = 0.3;
  const manStart = heroEnd + TRANSFER;
  const manEnd = manStart + 0.55;
  const workStart = manEnd + TRANSFER;
  // ogni progetto ha tre quarti di schermata: abbastanza per vedere la polvere che prende forma
  const workEnd = workStart + Math.max(1.4, steps * 0.75);
  const methodStart = workEnd + TRANSFER;
  const method = (j: number) => methodStart + j * (STEP + GLIDE);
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
    total: contactStart + 0.5,
  };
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
  const [heroEnd, manEnd, workEnd, methodEnd, aboutEnd] = tl.transfers;
  const stay = (start: number, end: number): Win => ({ a0: start - 0.2, a1: start, b0: end, b1: end + 0.2 });
  const W: Record<string, Win> = {
    hero: { a0: -2, a1: -1, b0: heroEnd - 0.1, b1: heroEnd + 0.15 },
    man: stay(heroEnd + TRANSFER, manEnd),
    work: stay(tl.workStart, workEnd),
    about: stay(tl.aboutStart, aboutEnd),
    contact: { a0: tl.contactStart - 0.2, a1: tl.contactStart, b0: 1e6, b1: 1e6 + 1 },
  };
  for (let j = 0; j < 4; j++) {
    const Tj = tl.method(j);
    W[`s${j}`] = { a0: Tj - 0.2, a1: Tj, b0: Tj + STEP, b1: Tj + STEP + 0.15 };
  }
  // la colonna resta aperta per tutto il metodo: fra una fase e l'altra cambia solo il testo
  W.method = { a0: W.s0.a0, a1: W.s0.a1, b0: methodEnd, b1: methodEnd + 0.2 };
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
  // la colonna laterale: aperta quando una stazione con testo da leggere è davanti
  w.side = Math.max(w.method, ...SIDE_STATIONS.map((id) => w[id]));
  const steps = Math.max(1, tl.works - 1);
  const c = clamp((T - tl.workStart) / (tl.workEnd - tl.workStart)) * steps;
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

const frameAt = ([lon, lat]: [number, number], radius: number, rise = 0): Frame => {
  const n = dirAt(lon, lat);
  const { r, u } = axesAt(n);
  return { o: madd(scale3(n, radius), u, rise), r, u, n };
};

/**
 * Il punto della sfera da cui parte l'onda di una stazione, come direzione dal centro.
 * All'apertura e alla polvere la camera guarda la superficie di fronte, quindi è il centro
 * dell'inquadratura; altrove è la superficie sotto il titolo.
 */
export const nodeOf = (id: string): Vec3 => (id === 'hero' || id === 'man' ? dirAt(...STOPS[id]) : dirAt(STOPS[id][0], SURFACE_LAT));

/**
 * Fin dove è disegnata la rotta, in tappe: 0 sulla prima, 1 sulla seconda, e così via.
 * Avanza solo nei cambi di sezione, mentre la camera è lontana e la sfera si vede intera:
 * ogni volta un tratto, sempre nello stesso modo. Sotto zero non è ancora partita.
 */
export const routeAt = (T: number, tl: Timeline): number =>
  // il punto di partenza compare mentre la camera lascia l'apertura, poi ogni cambio aggiunge un tratto
  tl.transfers.reduce((p, t0) => p + ss(t0 + FAR_IN, t0 + FAR_OUT, T), ss(tl.transfers[0] - 0.1, tl.transfers[0] + FAR_IN, T) - 1);

/** Un punto in coordinate locali di una stazione: x verso destra, y verso l'alto, z verso l'esterno. */
export const local = (f: Frame, x: number, y: number, z = 0): Vec3 => madd(madd(madd(f.o, f.r, x), f.u, y), f.n, z);

export interface Station {
  frame: Frame;
  cx?: number;
  left?: number;
  y: number;
  maxW: number;
  lineH: number;
}

interface Key {
  T: number;
  /** dove guarda la camera, in gradi, e quanto è lontano dal centro il punto guardato */
  lon: number;
  lat: number;
  lr: number;
  /** distanza della camera dal centro, e piccolo scarto dell'occhio rispetto al punto guardato */
  r: number;
  dl: number;
  /** quanto camera e punto guardato stanno sopra la sfera, lungo il suo alto locale */
  up: number;
  f: number;
  ap: number;
}

/** Lo spazio della copertina dei lavori, in coordinate locali della stazione: centro, altezza e larghezza massime. */
export interface CoverBox { x: number; y: number; z: number; h: number; w: number }

/** L'altezza di una copertina con questo rapporto: piena in verticale, ridotta se in larghezza non entra. */
export const coverH = (box: CoverBox, aspect: number): number => Math.min(box.h, box.w / aspect);

export interface Layout {
  wide: boolean;
  /** i lavori stanno accanto alla colonna: se lo spazio che resta è verticale, la copertina va sopra il tamburo */
  workWide: boolean;
  st: Record<string, Station>;
  /** copertina dei lavori, in coordinate locali della stazione dei lavori */
  img: CoverBox;
  keys: Key[];
}

/**
 * Tutto si misura sul campo visivo: le stazioni hanno la stessa resa su ogni schermo.
 * `asp` è il rapporto dello schermo; `aspSide` quello dello spazio che resta accanto alla colonna,
 * e vale per le stazioni che la aprono.
 */
export const makeLayout = (asp: number, aspSide: number, tl: Timeline, displaySize: number, displaySizeNarrow: number): Layout => {
  const wide = asp > 1;
  const workWide = aspSide > 1;
  const halfAt = (dist: number, a = asp) => ({ h: dist * TAN, w: dist * TAN * a });
  const D = wide ? 4.6 : 7.6;
  // display: stessa misura sullo schermo in ogni stazione, qualunque sia la distanza della camera
  const DS = wide ? displaySize : displaySizeNarrow;
  const dsz = (dist: number) => DS * 2 * dist * TAN;
  const surf = RS + LIFT;

  // apertura: la camera lontana vede la sfera intera, il titolo galleggia davanti
  const heroLift = RS + 3;
  const heroR = wide ? 30 : 36;
  const heroDist = heroR - heroLift;
  const hh = halfAt(heroDist);
  const dh = halfAt(D);
  const sh = halfAt(D, aspSide);
  const ce = wide ? D + 0.8 : D + 1.4;
  const ch = halfAt(ce, aspSide);

  const st: Record<string, Station> = {};
  st.hero = { frame: frameAt(STOPS.hero, heroLift), cx: 0, y: 0, maxW: hh.w * (wide ? 1.5 : 1.76), lineH: dsz(heroDist) };
  // la polvere: la camera è bassa, il titolo galleggia sopra un campo di punti fuori fuoco
  st.man = { frame: frameAt(STOPS.man, surf, 0), cx: 0, y: 0.12, maxW: dh.w * 1.6, lineH: dsz(D) };
  st.work = { frame: frameAt(STOPS.work, surf, RISE), cx: workWide ? -sh.w * 0.3 : 0, y: workWide ? 0 : -sh.h * 0.12, maxW: workWide ? sh.w : sh.w * 1.8, lineH: dsz(D) };
  // le fasi del metodo si dispongono come chi sono: il testo sta nella colonna accanto
  for (let j = 0; j < 4; j++) {
    st[`s${j}`] = { frame: frameAt(STOPS[`s${j}`], surf, RISE), left: -sh.w * 0.86, y: wide ? sh.h * 0.1 : sh.h * 0.45, maxW: sh.w * (wide ? 1.3 : 1.72), lineH: dsz(D) };
  }
  st.about = { frame: frameAt(STOPS.about, surf, RISE), left: -sh.w * 0.86, y: wide ? sh.h * 0.1 : sh.h * 0.45, maxW: sh.w * (wide ? 1.3 : 1.72), lineH: dsz(D) };
  st.contact = { frame: frameAt(STOPS.contact, surf, RISE), left: -ch.w * 0.86, y: wide ? ch.h * 0.1 : ch.h * 0.55, maxW: ch.w * (wide ? 1.3 : 1.72), lineH: dsz(ce) };

  // chiavi della camera. Alla stazione: vicina alla superficie, a fuoco sul contenuto.
  // A metà del trasferimento: lontana, guarda il centro, a fuoco sulla sfera, che si vede intera
  const keys: Key[] = [];
  const at = (T: number, id: string, dist: number, dl = 0) => {
    const [lon, lat] = STOPS[id];
    const hero = id === 'hero';
    const low = hero || id === 'man';
    const lr = hero ? heroLift : surf;
    // il diaframma resta quasi chiuso: la sfera si legge come punti netti, mai come una nebbia luminosa.
    // Alla polvere si apre appena, quanto basta a staccare il titolo dalla superficie
    keys.push({ T, lon, lat, lr, r: lr + dist, dl, up: low ? 0 : RISE, f: dist, ap: id === 'man' ? 0.005 : hero ? 0.003 : 0.0035 });
  };
  const away = (T: number, a: string, b: string, frac: number, r = ORBIT) => {
    const lon = lerp(STOPS[a][0], STOPS[b][0], frac);
    const lat = lerp(STOPS[a][1], STOPS[b][1], frac);
    keys.push({ T, lon, lat, lr: 0, r, dl: 0, up: 0, f: r - RS + 0.6, ap: 0.004 });
  };
  // un cambio di sezione: la camera sale, resta lontana girando piano attorno alla sfera
  // mentre la rotta si allunga, poi scende sulla stazione successiva
  const transfer = (T0: number, a: string, b: string) => {
    away(T0 + FAR_IN, a, b, 0.3);
    away(T0 + FAR_OUT, a, b, 0.7);
  };
  // due punti vicini: la camera scivola sulla superficie senza allontanarsi
  const glide = (T: number, a: string, b: string, up = RISE) => {
    const lon = (STOPS[a][0] + STOPS[b][0]) / 2;
    const lat = (STOPS[a][1] + STOPS[b][1]) / 2;
    keys.push({ T, lon, lat, lr: surf, r: surf + D + 2.4, dl: 0, up, f: D + 1.4, ap: 0.004 });
  };

  const [heroEnd, manEnd, workEnd, methodEnd, aboutEnd] = tl.transfers;
  at(0, 'hero', heroDist);
  at(heroEnd, 'hero', heroDist - 1.5);
  transfer(heroEnd, 'hero', 'man');
  at(heroEnd + TRANSFER, 'man', D);
  at(manEnd, 'man', D - 0.25);
  transfer(manEnd, 'man', 'work');
  at(tl.workStart, 'work', D);
  at(workEnd, 'work', D - 0.2);
  transfer(workEnd, 'work', 's0');
  for (let j = 0; j < 4; j++) {
    const Tj = tl.method(j);
    const id = `s${j}`;
    const side = j % 2 ? -2.5 : 2.5;
    at(Tj, id, D, side);
    at(Tj + STEP, id, D - 0.25, side * 0.7);
    if (j < 3) glide(Tj + STEP + GLIDE / 2, id, `s${j + 1}`);
  }
  transfer(methodEnd, 's3', 'about');
  at(tl.aboutStart, 'about', D);
  at(aboutEnd, 'about', D - 0.25);
  transfer(aboutEnd, 'about', 'contact');
  at(tl.contactStart, 'contact', ce);
  at(tl.total + 1, 'contact', ce - 0.2);

  return {
    wide,
    workWide,
    st,
    // w è la larghezza massima: una copertina orizzontale si ferma prima della colonna laterale
    img: workWide ? { x: sh.w * 0.62, y: sh.h * 0.05, z: -0.2, h: sh.h * 0.78, w: sh.w * 0.64 } : { x: 0, y: sh.h * 0.56, z: -0.2, h: sh.h * 0.55, w: sh.w * 1.7 },
    keys,
  };
};

export interface CameraState {
  e: Vec3;
  l: Vec3;
  f: number;
  ap: number;
}

export const cameraAt = (lay: Layout, T: number): CameraState => {
  const K = lay.keys;
  let i = 0;
  while (i < K.length - 2 && T > K[i + 1].T) i++;
  const a = K[i];
  const b = K[i + 1];
  const u = ss(a.T, b.T, T);
  const m = (p: number, q: number) => lerp(p, q, u);
  // si interpolano gli angoli, non le posizioni: la camera gira attorno alla sfera, non la attraversa
  const lon = m(a.lon, b.lon);
  const lat = m(a.lat, b.lat);
  const n = dirAt(lon, lat);
  const rise = scale3(axesAt(n).u, m(a.up, b.up));
  return {
    e: madd(scale3(dirAt(lon + m(a.dl, b.dl), lat), m(a.r, b.r)), rise, 1),
    l: madd(scale3(n, m(a.lr, b.lr)), rise, 1),
    f: m(a.f, b.f),
    ap: m(a.ap, b.ap),
  };
};
