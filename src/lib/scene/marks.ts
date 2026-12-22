// Il logo di un lavoro, fatto con la polvere della nebulosa. Un gesto solo: la polvere si mette in ordine,
// diventa il segno, poi si scioglie e lascia il posto alla copertina. Niente rilievo, riflessi o contorni:
// un logo è già disegnato, e qualunque effetto sopra lo peggiora.
//
// Non ci sono punti in più: sono gli stessi della sfera, che trovano un altro posto dove stare.
// Formato di un punto, 4 float: x y ordine tinta. x e y in mezze altezze del logo; l'ordine (0–1) dice quando
// prende posto; la tinta è 0 o 1, il primo o il secondo colore, e -1 se il punto resta polvere.

import { MARKS } from '@/data/marks';
import { clamp, makeRandom, type Vec3 } from './math';

export const MARK_STRIDE = 4;

/** Lato lungo della griglia su cui si legge il disegno: basta per le lettere sottili di "RECORDS". */
const GRID = 900;
/** Quanti punti della sfera formano il logo; gli altri restano polvere intorno. */
const SHARE = 0.8;

/**
 * I colori di ogni identità, dai file originali. Dalla copertina non si ricavano sempre: in una foto ambientata
 * il muro pesa più del logo. `wave` è la coppia che accende il sito su quel lavoro, `ink` i due colori del logo
 * nella sua versione per fondo scuro.
 */
const BRAND: Record<string, { wave: [Vec3, Vec3]; ink: [Vec3, Vec3] }> = {
  'life-design-festival': { wave: [[0.89, 0.35, 0.22], [1, 0.46, 0.75]], ink: [[0.96, 0.93, 0.89], [0.96, 0.93, 0.89]] },
  'potenza-basilicata-pride': { wave: [[0.93, 0.15, 0.41], [0.56, 0.26, 0.96]], ink: [[0.93, 0.15, 0.41], [0.96, 0.93, 0.89]] },
  'nucleo-sonoro': { wave: [[0.96, 0.31, 0.2], [0.96, 0.72, 0.2]], ink: [[0.96, 0.31, 0.2], [0.96, 0.31, 0.2]] },
  'basic-records': { wave: [[0.16, 0.5, 1], [0.94, 0.56, 0.34]], ink: [[0.97, 0.97, 0.97], [0.51, 0.65, 0.16]] },
  'dido-adv': { wave: [[0.99, 0.35, 0.09], [1, 0.62, 0.42]], ink: [[0.99, 0.35, 0.09], [0.99, 0.35, 0.09]] },
  magnolia: { wave: [[0.98, 0.56, 0.58], [0.96, 0.93, 0.86]], ink: [[0.96, 0.93, 0.86], [0.96, 0.93, 0.86]] },
};

export const waveOf = (slug: string | null): Vec3[] | null => (slug && BRAND[slug]?.wave) || null;
export const inkOf = (slug: string | null): [Vec3, Vec3] | null => (slug && BRAND[slug]?.ink) || null;

/** Larghezza su altezza, senza costruire niente: serve alla composizione prima che la polvere sia pronta. */
export const markAspect = (slug: string | null): number | null => {
  const b = slug === null ? undefined : MARKS[slug]?.box;
  return b ? b[2] / b[3] : null;
};

/** Intreccia i bit di x e y: punti vicini sulla pagina hanno numeri vicini. */
const morton = (x: number, y: number): number => {
  const sp = (v: number) => {
    let a = clamp(Math.round((v + 4) * 128), 0, 1023);
    a = (a | (a << 8)) & 0x00ff00ff;
    a = (a | (a << 4)) & 0x0f0f0f0f;
    a = (a | (a << 2)) & 0x33333333;
    return (a | (a << 1)) & 0x55555555;
  };
  return sp(x) + sp(y) * 2;
};

/**
 * Il logo in `n` punti. I punti stanno su una trama regolare, a `pitch` mezze altezze l'uno dall'altro:
 * sparsi a caso farebbero macchie e buchi, e un logo così sembra sporco invece che fatto di polvere.
 * L'ordine è comune a tutti i loghi: il granello numero k sta più o meno nello stesso punto in ognuno,
 * così passando da un lavoro all'altro un segno diventa il successivo senza rimescolarsi.
 */
export const buildMark = (slug: string, n: number, pitch: number): Float32Array | null => {
  const m = MARKS[slug];
  if (!m) return null;
  const [bx, by, bw, bh] = m.box;
  const k = GRID / Math.max(bw, bh);
  const w = Math.ceil(bw * k), h = Math.ceil(bh * k);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true });
  if (!g) return null;
  g.setTransform(k, 0, 0, k, -bx * k, -by * k);
  // il canale rosso dice dov'è il primo colore, il verde dov'è il secondo
  for (const p of m.parts) {
    g.fillStyle = p.second ? 'rgb(0,255,0)' : 'rgb(255,0,0)';
    g.fill(new Path2D(p.d));
  }
  const px = g.getImageData(0, 0, w, h).data;
  const unit = 2 / h; // da pixel del disegno a mezze altezze
  const step = pitch / unit;
  const r = makeRandom(401);
  const site: number[] = [];
  // righe sfalsate di mezzo passo: è la trama più fitta e nasconde le file
  for (let j = 0, y = step / 2; y < h; j++, y += step * 0.866) {
    for (let x = step * (j & 1 ? 0.75 : 0.25); x < w; x += step) {
      const i = ((y | 0) * w + (x | 0)) * 4;
      if (px[i + 3] > 127) site.push((x - w / 2) * unit, (h / 2 - y) * unit, px[i + 1] > 127 ? 1 : 0);
    }
  }
  const count = site.length / 3;
  const used = Math.round(n * SHARE);
  const raw: { x: number; y: number; t: number; key: number }[] = [];
  for (let q = 0; q < used; q++) {
    // più punti che posti: qualcuno si sovrappone. Meno: si saltano a intervalli regolari
    const s = (used >= count ? q % count : Math.floor((q * count) / used)) * 3;
    raw.push({ x: site[s], y: site[s + 1], t: site[s + 2], key: morton((site[s] * 1.6 * h) / w, site[s + 1]) });
  }
  raw.sort((a, b) => a.key - b.key);
  const out = new Float32Array(n * MARK_STRIDE);
  for (let q = 0; q < n; q++) {
    const p = raw[q];
    // si compone da sinistra a destra, a folate e non in riga
    if (p) out.set([p.x, p.y, clamp(0.12 + 0.38 * ((p.x * h) / w + 1) + (r.rnd() - 0.5) * 0.24), p.t], q * MARK_STRIDE);
    else out.set([0, 0, r.rnd(), -1], q * MARK_STRIDE);
  }
  return out;
};
