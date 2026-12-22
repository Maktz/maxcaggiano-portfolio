// Il marchio di un lavoro, fatto di polvere. Il disegno piatto diventa un rilievo: più un punto è lontano dal bordo
// più sta in alto, come un tubo o un cuscino. Ogni granello conosce la sua normale, quindi la luce ci scorre sopra
// e la forma si legge come un oggetto, non come una scritta.

import { MARKS } from '@/data/marks';
import { makeRandom, type Vec3 } from './math';

/** Lato lungo della griglia su cui si misura il disegno: basta per le lettere sottili di "RECORDS". */
const GRID = 460;
/** Spessore massimo del rilievo, in frazione del lato lungo: oltre, la superficie è piana. */
const RELIEF = 0.075;

export interface MarkGrain {
  /** posizione, in mezze altezze del marchio */
  p: Vec3;
  /** normale, senza la parte verso chi guarda: si ricava */
  nx: number;
  ny: number;
  /** 1 dove il marchio ha il secondo colore */
  second: number;
  light: number;
}

export interface Mark {
  /** larghezza su altezza */
  aspect: number;
  /** punti sul bordo, in mezze altezze del marchio: da lì può partire quello che gli cresce intorno */
  rim: Vec3[];
  grain: (r: ReturnType<typeof makeRandom>) => MarkGrain;
}

export const hasMark = (slug: string | null): boolean => slug !== null && slug in MARKS;
/** Larghezza su altezza, senza costruire niente: serve alla composizione prima che la polvere sia pronta. */
export const markAspect = (slug: string | null): number | null => {
  const b = slug === null ? undefined : MARKS[slug]?.box;
  return b ? b[2] / b[3] : null;
};

/** Distanza di ogni pixel dal bordo del disegno, in due passate. Fuori è zero. */
const depthOf = (inside: Uint8Array, w: number, h: number): Float32Array => {
  const d = new Float32Array(w * h);
  for (let i = 0; i < d.length; i++) d[i] = inside[i] ? 1e6 : 0;
  const S = Math.SQRT2;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x;
    if (d[i]) d[i] = Math.min(d[i], d[i - 1] + 1, d[i - w] + 1, d[i - w - 1] + S, d[i - w + 1] + S);
  }
  for (let y = h - 2; y > 0; y--) for (let x = w - 2; x > 0; x--) {
    const i = y * w + x;
    if (d[i]) d[i] = Math.min(d[i], d[i + 1] + 1, d[i + w] + 1, d[i + w + 1] + S, d[i + w - 1] + S);
  }
  return d;
};

export const buildMark = (slug: string): Mark | null => {
  const m = MARKS[slug];
  if (!m) return null;
  const [bx, by, bw, bh] = m.box;
  const k = GRID / Math.max(bw, bh);
  const pad = 4;
  const w = Math.ceil(bw * k) + pad * 2, h = Math.ceil(bh * k) + pad * 2;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true });
  if (!g) return null;
  g.setTransform(k, 0, 0, k, pad - bx * k, pad - by * k);
  // il canale rosso dice dov'è il primo colore, il verde dov'è il secondo
  for (const p of m.parts) {
    g.fillStyle = p.second ? 'rgb(0,255,0)' : 'rgb(255,0,0)';
    g.fill(new Path2D(p.d));
  }
  const px = g.getImageData(0, 0, w, h).data;
  const inside = new Uint8Array(w * h);
  for (let i = 0; i < inside.length; i++) inside[i] = px[i * 4 + 3] > 110 ? 1 : 0;
  const d = depthOf(inside, w, h);
  const fill: number[] = [], edge: number[] = [];
  let deep = 0;
  for (let i = 0; i < d.length; i++) {
    if (!inside[i]) continue;
    deep = Math.max(deep, d[i]);
    fill.push(i);
    if (d[i] < 1.8) edge.push(i);
  }
  const cap = Math.max(2, Math.min(deep, GRID * RELIEF));
  const unit = 2 / (bh * k);
  const at = (x: number, y: number): [number, number] => [(x - w / 2) * unit, (h / 2 - y) * unit];
  // la pendenza si legge su più pixel: su uno solo la normale tremerebbe a ogni gradino del disegno
  const slope = (i: number): [number, number] => {
    let gx = 0, gy = 0;
    for (const s of [1, 2, 3]) {
      gx += (d[i + s] ?? 0) - (d[i - s] ?? 0);
      gy += (d[i + s * w] ?? 0) - (d[i - s * w] ?? 0);
    }
    const l = Math.hypot(gx, gy);
    return l < 0.5 ? [0, 0] : [-gx / l, gy / l];
  };
  const step = Math.max(1, Math.floor(edge.length / 400));
  return {
    aspect: bw / bh,
    rim: edge.filter((_, i) => i % step === 0).map((i): Vec3 => [...at(i % w, Math.floor(i / w)), 0]),
    grain: (r) => {
      const u = r.rnd();
      const rimmed = u < 0.36;
      const list = rimmed ? edge : fill;
      const i = list[(r.rnd() * list.length) | 0];
      const loose = u > 0.965; // un velo di polvere che non ha ancora trovato posto
      const [x, y] = at((i % w) + r.rnd(), Math.floor(i / w) + r.rnd());
      const e = Math.min(1, d[i] / cap);
      const [sx, sy] = slope(i);
      const j = loose ? 0.09 : 0.0025;
      return {
        p: [x + r.gauss() * j, y + r.gauss() * j, cap * unit * Math.sqrt(1 - (1 - e) * (1 - e)) + (loose ? r.gauss() * 0.12 : 0)],
        nx: sx * (1 - e),
        ny: sy * (1 - e),
        second: px[i * 4 + 1] > 127 ? 1 : 0,
        // sul bordo i granelli si sovrappongono: con troppa luce l'arancio e il rosso si brucerebbero in giallo
        light: loose ? 0.3 : rimmed ? 0.72 : 1,
      };
    },
  };
};
