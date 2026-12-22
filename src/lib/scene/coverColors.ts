// I colori di un progetto, presi dalla sua copertina. Quando un lavoro è davanti alla camera
// le punte di colore del sito lasciano il posto alle sue: le scintille nella polvere, l'onda,
// la voce del menu, i dettagli della colonna e della scheda. Per un progetto nuovo nessuno li sceglie a mano:
// basta caricare la copertina su Sanity. Chi ha già un mondo suo usa i colori della sua identità (worlds.ts).

import type { Vec3 } from './math';

/** Spicchi di tinta in cui si contano i pixel: venti gradi l'uno. */
const BINS = 18;

const toHsl = ([r, g, b]: Vec3): Vec3 => {
  const mx = Math.max(r, g, b);
  const mn = Math.min(r, g, b);
  const l = (mx + mn) / 2;
  const d = mx - mn;
  if (d < 1e-6) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h *= 60;
  return [h < 0 ? h + 360 : h, s, l];
};

const fromHsl = ([h, s, l]: Vec3): Vec3 => {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return [r + m, g + m, b + m];
};

/**
 * Porta una tinta a una luce che regge sul grafite: satura quanto basta e chiara abbastanza
 * da superare 4:1 sul fondo, così vale anche come bordo di focus.
 */
export const forScreen = (c: Vec3): Vec3 => {
  const [h, s, l] = toHsl(c);
  return fromHsl([h, Math.min(0.9, Math.max(0.55, s)), Math.min(0.72, Math.max(0.6, l))]);
};

const hueGap = (a: number, b: number) => {
  const d = Math.abs(a - b) % BINS;
  return Math.min(d, BINS - d);
};

/**
 * Le tinte principali dell'immagine, fino a tre: la più presente fra i colori vivi, poi quelle
 * lontane almeno quaranta gradi dalle precedenti. I grigi, i neri e i bianchi non contano.
 * Se la copertina non ha colori vivi restituisce null e il progetto tiene quelli del sito.
 */
export const coverColors = (im: HTMLImageElement): Vec3[] | null => {
  const S = 48;
  const cv = document.createElement('canvas');
  cv.width = S;
  cv.height = S;
  const g = cv.getContext('2d', { willReadFrequently: true });
  if (!g) return null;
  let data: Uint8ClampedArray;
  try {
    g.drawImage(im, 0, 0, S, S);
    data = g.getImageData(0, 0, S, S).data;
  } catch {
    return null; // un'immagine senza CORS: i suoi pixel non si possono leggere
  }
  const weight = new Float32Array(BINS);
  const sum = Array.from({ length: BINS }, () => [0, 0, 0]);
  for (let i = 0; i < data.length; i += 4) {
    const c: Vec3 = [data[i] / 255, data[i + 1] / 255, data[i + 2] / 255];
    const mx = Math.max(...c);
    const mn = Math.min(...c);
    const sat = mx > 0 ? (mx - mn) / mx : 0;
    if (sat < 0.3 || mx < 0.25) continue;
    const [h] = toHsl(c);
    const b = Math.floor(h / (360 / BINS)) % BINS;
    const k = sat * mx; // i colori più vivi pesano di più
    weight[b] += k;
    sum[b][0] += c[0] * k;
    sum[b][1] += c[1] * k;
    sum[b][2] += c[2] * k;
  }
  const order = Array.from({ length: BINS }, (_, b) => b).sort((a, b) => weight[b] - weight[a]);
  const first = order[0];
  // meno di un pixel su cinquanta di colore vivo: la copertina è in bianco e nero
  if (weight[first] < (S * S) / 50 * 0.3) return null;
  const mean = (b: number): Vec3 => sum[b].map((v) => v / weight[b]) as Vec3;
  const picked = [first];
  for (const b of order) {
    // la seconda deve avere un certo peso; la terza può essere un accento più piccolo
    if (picked.length < 3 && weight[b] > weight[first] * (picked.length === 1 ? 0.12 : 0.05) && picked.every((p) => hueGap(b, p) >= 2)) picked.push(b);
  }
  return picked.map((b) => forScreen(mean(b)));
};

export const toHex = (c: Vec3): string =>
  `#${c.map((v) => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, '0')).join('')}`;
