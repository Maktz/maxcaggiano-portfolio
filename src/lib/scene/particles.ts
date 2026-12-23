// Le particelle sono una sola materia: lo stesso tipo di punto forma la sfera, i titoli
// che si sciolgono e la polvere. Ogni punto ha due posizioni, A (dove vive) e B (dove si raduna),
// e la scena decide quanto stare fra le due.
//
// Formato di un punto, 13 float: A(3) B(3) colore(3) misura gruppo casuale titolo

import { ROUTE_R, RS, dirAt, orbitLat, type Frame } from './journey';
import { madd, makeRandom, norm3, scale3, type Vec3 } from './math';

export const ATTRIBUTES: [string, number][] = [
  ['aA', 3], ['aB', 3], ['aCol', 3], ['aSize', 1], ['aGroup', 1], ['aRand', 1], ['aTid', 1],
];
export const STRIDE = ATTRIBUTES.reduce((s, a) => s + a[1], 0);

type Rand = ReturnType<typeof makeRandom>;

/** Un punto sulla superficie della sfera, vicino alla normale `n`: lì la polvere aspetta di prendere forma. */
const surfacePoint = (r: Rand, f: Frame, spread: number): Vec3 => {
  const d = norm3(madd(madd(f.n, f.r, r.gauss() * spread), f.u, r.gauss() * spread));
  return scale3(d, RS * (0.96 + r.rnd() * 0.08));
};

/**
 * La sfera: un guscio sottile con zone più fitte e più rade, come filamenti, e poca nebbia dentro.
 * Le posizioni sono sulla sfera di raggio 1: la scala la dà lo shader, che la fa respirare.
 */
export const buildSphere = (small: boolean): Float32Array => {
  const r = makeRandom(21);
  // fitta: le creste delle onde si leggono solo con molti punti
  const n = small ? 20000 : 48000;
  const out = new Float32Array(n * STRIDE);
  let got = 0;
  while (got < n) {
    const u = r.rnd() * 2 - 1;
    const a = r.rnd() * Math.PI * 2;
    const s = Math.sqrt(1 - u * u);
    const x = Math.cos(a) * s, y = u, z = Math.sin(a) * s;
    // densità a filamenti: dove le onde si sommano la polvere si addensa, altrove resta qualche punto
    const fil = Math.sin(3.1 * x + 1.3) * Math.sin(2.7 * y + 0.4) * Math.sin(3.4 * z + 2.1) + 0.5 * Math.sin(7.3 * x - 5.1 * z + 1.7 * y);
    // i filamenti restano, ma più morbidi: su un guscio continuo le creste delle onde si leggono
    if (r.rnd() > 0.5 + 0.5 * Math.max(0, Math.min(1, (fil + 0.15) / 0.8))) continue;
    const inner = r.rnd() < 0.12;
    const rad = inner ? Math.pow(r.rnd(), 0.6) * 0.9 : 1 + r.gauss() * 0.03;
    const tone = 0.78 + r.rnd() * 0.22;
    out.set([
      x * rad, y * rad, z * rad,
      0, 0, 0,
      tone, tone, tone,
      (0.8 + r.rnd() * 0.5) * (small ? 1.2 : 1) * 0.8, inner ? 1 : 0, r.rnd(), -1,
    ], got * STRIDE);
    got++;
  }
  return out;
};

export interface PlacedTitle {
  canvas: HTMLCanvasElement;
  pos: Vec3;
  size: [number, number];
  frame: Frame;
  chars: number;
}

/**
 * La polvere di un titolo: punti presi dalle lettere. Non si vedono finché il titolo è davanti:
 * quando la camera se ne va il titolo si scioglie in questi punti, che ricadono sulla sfera.
 */
export const buildScribes = (titles: PlacedTitle[], small: boolean): Float32Array => {
  const r = makeRandom(33);
  const out: number[] = [];
  titles.forEach((t, ti) => {
    const c = t.canvas;
    const g = c.getContext('2d', { willReadFrequently: true });
    if (!g || !c.width || !c.height) return;
    const d = g.getImageData(0, 0, c.width, c.height).data;
    const n = Math.round((small ? 600 : 1100) * Math.min(1.4, t.chars / 16 + 0.4));
    const f = t.frame;
    let got = 0;
    let tries = 0;
    while (got < n && tries < n * 60) {
      tries++;
      const x = (r.rnd() * c.width) | 0;
      const y = (r.rnd() * c.height) | 0;
      if (d[(y * c.width + x) * 4 + 3] < 140) continue;
      const p = madd(madd(madd(t.pos, f.r, (x / c.width - 0.5) * t.size[0]), f.u, -(y / c.height - 0.5) * t.size[1]), f.n, (r.rnd() - 0.5) * 0.02);
      out.push(...p, ...surfacePoint(r, f, 0.22), 1, 1, 1, 0.85 + r.rnd() * 0.4, 0, r.rnd(), ti);
      got++;
    }
  });
  return new Float32Array(out);
};

/**
 * Polvere di passaggio: pochi granelli sparsi nello spazio che la camera attraversa fra una sezione
 * e l'altra. Si vedono solo mentre la camera si sposta, quasi tutti fuori fuoco: danno la velocità
 * senza scie. Qualche granello è più grande, la maggior parte è appena un punto.
 */
export const buildPassing = (small: boolean): Float32Array => {
  const r = makeRandom(13);
  const n = small ? 140 : 240;
  const out = new Float32Array(n * STRIDE);
  for (let k = 0; k < n; k++) {
    const d = norm3([r.gauss(), r.gauss() * 0.6, r.gauss()]);
    // attorno alla distanza a cui viaggia la camera: è lì che i granelli le passano accanto
    const rad = 20 + r.rnd() * 30;
    const tone = 0.85 + r.rnd() * 0.15;
    out.set([...scale3(d, rad), 0, 0, 0, tone, tone, tone, 0.35 + Math.pow(r.rnd(), 3) * 1.6, 0, r.rnd(), 0], k * STRIDE);
  }
  return out;
};

/**
 * La rotta: un tratto dell'orbita inclinata attorno alla sfera, che unisce le tappe del viaggio
 * in ordine di longitudine. Ogni punto sa a che punto della rotta sta, in tappe: lo shader la disegna
 * fin dove è arrivata la camera. Ogni tappa è un punto pieno che si accende all'arrivo.
 * Non gira con la sfera: è la traccia del viaggio, non un disegno sulla polvere.
 */
export const buildRoute = (lons: number[], small: boolean): Float32Array => {
  const r = makeRandom(91);
  const out: number[] = [];
  const perDeg = small ? 6 : 11;
  for (let k = 0; k < lons.length - 1; k++) {
    const n = Math.max(8, Math.round((lons[k + 1] - lons[k]) * perDeg));
    for (let i = 0; i < n; i++) {
      const f = (i + r.rnd()) / n;
      const lon = lons[k] + (lons[k + 1] - lons[k]) * f;
      // una linea sottile: appena un filo di dispersione, perché si legga come un tratto e non come nebbia
      const d = dirAt(lon, orbitLat(lon) + r.gauss() * 0.06);
      out.push(...scale3(d, ROUTE_R), 0, 0, 0, 1, 1, 1, 0.8 + r.rnd() * 0.3, 0, r.rnd(), k + f);
    }
  }
  lons.forEach((lon, k) => {
    const m = small ? 8 : 12;
    for (let i = 0; i < m; i++) {
      const d = norm3(madd(dirAt(lon, orbitLat(lon)), [r.gauss(), r.gauss(), r.gauss()], 0.004));
      out.push(...scale3(d, ROUTE_R), 0, 0, 0, 1, 1, 1, 1, 1, r.rnd(), k);
    }
  });
  return new Float32Array(out);
};

/** Polvere di fondo: rada, attorno alla sfera, fino a dove arriva la camera. */
export const buildDust = (small: boolean): Float32Array => {
  const r = makeRandom(5);
  const n = small ? 1800 : 3200;
  const out = new Float32Array(n * STRIDE);
  for (let k = 0, o = 0; k < n; k++) {
    const d = norm3([r.gauss(), r.gauss(), r.gauss()]);
    const rad = RS + 1.5 + Math.pow(r.rnd(), 0.7) * 30;
    const tone = 0.8 + r.rnd() * 0.15;
    out.set([
      ...scale3(d, rad),
      0, 0, 0,
      tone, tone, tone,
      0.25 + r.rnd() * 0.75, -1, r.rnd(), 0,
    ], o);
    o += STRIDE;
  }
  return out;
};
