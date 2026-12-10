// Il viaggio della camera. Lo scroll non sposta una pagina: muove la camera lungo una scia di
// polvere, con sei stazioni (apertura, polvere, lavori, metodo, chi sono, contatti).
// T si misura in schermate di scroll; tutti i tempi dopo i lavori slittano con il numero di progetti.

import { clamp, lerp, ss, type Vec3 } from './math';

/** Mezzo angolo verticale del campo visivo a riposo (34°). */
export const TAN = Math.tan((17 * Math.PI) / 180);

export interface Timeline {
  /** numero di elementi nel tamburo dei lavori, "Il tuo progetto" compreso */
  works: number;
  workStart: number;
  workEnd: number;
  /** quanto slitta tutto ciò che viene dopo i lavori, rispetto al viaggio con tre elementi */
  shift: number;
  total: number;
  method: (j: number) => number;
}

export const makeTimeline = (works: number): Timeline => {
  const steps = Math.max(1, works - 1);
  const workStart = 3.55;
  // ogni progetto ha tre quarti di schermata: abbastanza per vedere la polvere che prende forma
  const workEnd = workStart + Math.max(1.4, steps * 0.75);
  const shift = workEnd - 5.75;
  return { works, workStart, workEnd, shift, total: 11.6 + shift, method: (j) => 6.3 + shift + 0.75 * j };
};

/** Dove porta ogni voce del menu, in schermate. */
export const navTargets = (tl: Timeline) => ({
  works: tl.workStart - 0.05,
  method: tl.method(0),
  about: 9.4 + tl.shift,
  contact: tl.total,
});

/** Capitolo attivo, per accendere la voce del menu. 0 apertura, 1 polvere, 2 lavori, 3 metodo, 4 chi sono, 5 contatti. */
export const chapterAt = (T: number, tl: Timeline): number => {
  const d = tl.shift;
  if (T < 1.6) return 0;
  if (T < 3.2) return 1;
  if (T < tl.workEnd + 0.25) return 2;
  if (T < 9.1 + d) return 3;
  if (T < 10.6 + d) return 4;
  return 5;
};

export type Weights = Record<string, number>;

/** Quanto è presente ogni stazione: 0 assente, 1 a fuoco. Guida titoli, testi e particelle. */
export const weightsAt = (T: number, tl: Timeline, intro: number): Weights => {
  const d = tl.shift;
  const w: Weights = {};
  w.intro = intro;
  w.hero = intro * (1 - ss(0.3, 0.85, T));
  w.man = ss(1.95, 2.3, T) * (1 - ss(2.95, 3.2, T));
  w.work = ss(3.3, tl.workStart, T) * (1 - ss(tl.workEnd, tl.workEnd + 0.25, T));
  {
    const steps = Math.max(1, tl.works - 1);
    const c = clamp((T - tl.workStart) / (tl.workEnd - tl.workStart)) * steps;
    const f = Math.floor(c);
    w.cur = f + ss(0.2, 0.8, c - f);
  }
  for (let j = 0; j < 4; j++) {
    const Tj = tl.method(j);
    w[`s${j}`] = ss(Tj - 0.3, Tj - 0.1, T) * (1 - ss(Tj + 0.18, Tj + 0.36, T));
  }
  w.about = ss(9.15 + d, 9.4 + d, T) * (1 - ss(10.25 + d, 10.5 + d, T));
  w.contact = ss(10.75 + d, 11.05 + d, T);
  // il nucleo: si sgretola nella scia dopo l'apertura e si ricompone ai contatti
  w.coreMix = ss(0.5, 1.55, T) * (1 - ss(10.45 + d, 11.05 + d, T));
  w.coreZone = T > 6.9 + d ? 1 : 0;
  w.coreSwitch = 1 - ss(6.6 + d, 6.85 + d, T) * (1 - ss(6.95 + d, 7.2 + d, T));
  return w;
};

export interface Station {
  cx?: number;
  left?: number;
  y: number;
  z: number;
  maxW: number;
  lineH: number;
}

interface Key {
  T: number;
  e: Vec3;
  l: Vec3;
  f: number;
  ap: number;
}

export interface Layout {
  wide: boolean;
  st: Record<string, Station>;
  img: { x: number; y: number; z: number; h: number };
  coreHero: { x: number; y: number; z: number; s: number };
  coreContact: { x: number; y: number; z: number; s: number };
  keys: Key[];
}

/** Tutto si misura sul campo visivo: le stazioni hanno la stessa resa su ogni schermo. */
export const makeLayout = (asp: number, tl: Timeline, displaySize: number, displaySizeNarrow: number): Layout => {
  const wide = asp > 1;
  const halfAt = (dist: number) => ({ h: dist * TAN, w: dist * TAN * asp });
  const D = wide ? 4.6 : 7.6;
  // display: stessa misura sullo schermo in ogni stazione, qualunque sia la distanza della camera
  const DS = wide ? displaySize : displaySizeNarrow;
  const dsz = (dist: number) => DS * 2 * dist * TAN;
  const d = tl.shift;

  const heroEye = wide ? 5.8 : 8.2;
  const hh = halfAt(heroEye - 0.3);
  const dh = halfAt(D);
  const st: Record<string, Station> = {};
  st.hero = { cx: 0, y: wide ? -0.05 : 0, z: 0.5, maxW: wide ? hh.w * 1.5 : hh.w * 1.76, lineH: dsz(heroEye - 0.5) };
  st.man = { cx: 0, y: 0.12, z: -9, maxW: dh.w * 1.6, lineH: dsz(D) };
  st.work = { cx: wide ? -dh.w * 0.3 : 0, y: wide ? 0 : -dh.h * 0.12, z: -18, maxW: wide ? dh.w * 1.0 : dh.w * 1.8, lineH: dsz(D) };
  for (let j = 0; j < 4; j++) {
    st[`s${j}`] = { left: -dh.w * 0.86, y: wide ? dh.h * 0.22 : dh.h * 0.25, z: -26 - 5 * j, maxW: dh.w * (wide ? 1.3 : 1.72), lineH: dsz(D) };
  }
  st.about = { left: -dh.w * 0.86, y: wide ? dh.h * 0.38 : dh.h * 0.45, z: -47, maxW: dh.w * (wide ? 1.3 : 1.72), lineH: dsz(D) };
  const ce = wide ? D + 0.8 : D + 1.4;
  const ch = halfAt(ce);
  st.contact = { left: -ch.w * 0.86, y: wide ? ch.h * 0.5 : ch.h * 0.16, z: -54, maxW: ch.w * (wide ? 1.0 : 1.72), lineH: dsz(ce) };

  // chiavi della camera: T, occhio, punto guardato, distanza di fuoco, apertura del diaframma.
  // Fra una stazione e l'altra il diaframma si apre e la polvere vicina diventa bokeh.
  const keys: Key[] = [];
  const key = (T: number, e: Vec3, l: Vec3, f: number, ap: number) => keys.push({ T, e, l, f, ap });
  key(0, [0, 0, heroEye], [0, 0, 0], heroEye - 0.25, 0.011);
  key(0.9, [0, -0.05, heroEye - 0.7], [0, 0, -0.5], heroEye - 0.9, 0.012);
  key(1.6, [0.35, 0.15, -1.2], [0, 0, -7], 3.2, 0.034);
  key(2.25, [0, 0, -9 + D], [0, 0, -9], D, 0.013);
  key(2.95, [0, 0, -9 + D - 0.25], [0, 0, -9], D - 0.25, 0.013);
  key(3.25, [-0.3, 0.1, -13], [0, 0, -18], 3.5, 0.03);
  key(tl.workStart, [0, 0, -18 + D], [0, 0, -18], D, 0.012);
  key(tl.workEnd, [0, 0, -18 + D - 0.2], [0, 0, -18], D - 0.2, 0.012);
  for (let j = 0; j < 4; j++) {
    const z = -26 - 5 * j;
    const Tj = tl.method(j);
    const sx = j % 2 ? -0.35 : 0.35;
    key(Tj - 0.42, [sx * 1.6, 0.2, z + D + 2.2], [0, 0, z - 1], 3, 0.03);
    key(Tj - 0.12, [sx, 0.08, z + D], [0, 0, z], D, 0.012);
    key(Tj + 0.14, [sx * 0.7, 0.05, z + D - 0.25], [0, 0, z], D - 0.25, 0.012);
  }
  key(9.0 + d, [0.4, 0.2, -41], [0, 0, -48], 3, 0.03);
  key(9.35 + d, [0, 0, -47 + D], [0, 0, -47], D, 0.012);
  key(10.25 + d, [0, 0, -47 + D - 0.25], [0, 0, -47], D - 0.25, 0.012);
  key(10.6 + d, [-0.3, 0.1, -50], [0, 0, -55], 3.2, 0.03);
  key(11.0 + d, [0, 0, -54 + ce], [0, 0, -54], ce - 0.1, 0.011);
  key(tl.total + 1, [0, 0, -54 + ce - 0.2], [0, 0, -54], ce - 0.3, 0.011);

  return {
    wide,
    st,
    img: wide ? { x: dh.w * 0.7, y: dh.h * 0.05, z: -18.2, h: dh.h * 0.78 } : { x: 0, y: dh.h * 0.56, z: -18.2, h: dh.h * 0.55 },
    coreHero: wide ? { x: 0, y: 0.05, z: -0.6, s: hh.h * 0.62 } : { x: 0, y: 0.1, z: -0.6, s: hh.w * 0.78 },
    coreContact: wide ? { x: ch.w * 0.48, y: ch.h * 0.02, z: -54.5, s: ch.h * 0.52 } : { x: ch.w * 0.35, y: ch.h * 0.62, z: -54.5, s: ch.w * 0.42 },
    keys,
  };
};

export const cameraAt = (lay: Layout, T: number) => {
  const K = lay.keys;
  let i = 0;
  while (i < K.length - 2 && T > K[i + 1].T) i++;
  const a = K[i];
  const b = K[i + 1];
  const u = ss(a.T, b.T, T);
  const mix3 = (p: Vec3, q: Vec3): Vec3 => [lerp(p[0], q[0], u), lerp(p[1], q[1], u), lerp(p[2], q[2], u)];
  return { e: mix3(a.e, b.e), l: mix3(a.l, b.l), f: lerp(a.f, b.f, u), ap: lerp(a.ap, b.ap, u) };
};
