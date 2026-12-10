// Le particelle sono una sola materia: lo stesso tipo di punto forma il nucleo, la scia,
// i titoli e le copertine. Ogni punto ha due posizioni, A (dove si raduna) e B (dove vive
// nella scia), e la scena decide quanto stare fra le due.
//
// Formato di un punto, 13 float: A(3) B(3) colore(3) misura gruppo casuale titolo

import { makeRandom } from './math';

export const ATTRIBUTES: [string, number][] = [
  ['aA', 3], ['aB', 3], ['aCol', 3], ['aSize', 1], ['aGroup', 1], ['aRand', 1], ['aTid', 1],
];
export const STRIDE = ATTRIBUTES.reduce((s, a) => s + a[1], 0);

/** gruppo 2: punti di una copertina, che prendono il colore dell'immagine */
const COVER_GROUP = 2;

type Rand = ReturnType<typeof makeRandom>;

/** Un punto della scia: tre bracci che ruotano lungo l'asse del viaggio. */
const streamPoint = (r: Rand, zMid: number, spread: number): [number, number, number] => {
  const z = zMid + 6 - Math.pow(r.rnd(), 1.3) * 13;
  const rad = 0.3 + Math.abs(r.gauss()) * spread;
  const a = ((r.rnd() * 3) | 0) * 2.094 + z * 0.33 + (r.rnd() - 0.5) * 1.1;
  return [Math.cos(a) * rad, Math.sin(a) * rad * 0.75, z];
};

/** Il nucleo: a riposo una nube densa al centro, nella scia diventa polvere. */
export const buildCore = (small: boolean): Float32Array => {
  const r = makeRandom(21);
  const n = small ? 12000 : 24000;
  const out = new Float32Array(n * STRIDE);
  for (let i = 0, o = 0; i < n; i++) {
    const u = r.rnd() * 2 - 1;
    const a = r.rnd() * Math.PI * 2;
    const s = Math.sqrt(1 - u * u);
    const rad = Math.pow(Math.abs(r.gauss()), 1.25) * 1.25 + r.rnd() * 0.08;
    const tone = 0.82 + r.rnd() * 0.2;
    const z = 5 - Math.pow(r.rnd(), 1.4) * 17;
    const sr = 0.3 + Math.abs(r.gauss()) * 2.1;
    const sa = ((r.rnd() * 3) | 0) * 2.094 + z * 0.33 + (r.rnd() - 0.5) * 1.1;
    out.set([
      Math.cos(a) * s * rad, u * rad, Math.sin(a) * s * rad,
      Math.cos(sa) * sr, Math.sin(sa) * sr * 0.75, z,
      tone, tone * 0.985, tone * 0.96,
      (0.85 + r.rnd() * 0.45) * (small ? 1.2 : 1), 0, r.rnd(), -1,
    ], o);
    o += STRIDE;
  }
  return out;
};

export interface PlacedTitle {
  canvas: HTMLCanvasElement;
  pos: [number, number, number];
  size: [number, number];
  chars: number;
}

/** Particelle che scrivono: per ogni titolo, punti presi dalle lettere. A riposo vivono nella scia vicina. */
export const buildScribes = (titles: PlacedTitle[], small: boolean): Float32Array => {
  const r = makeRandom(33);
  const out: number[] = [];
  titles.forEach((t, ti) => {
    const c = t.canvas;
    const g = c.getContext('2d', { willReadFrequently: true });
    if (!g || !c.width || !c.height) return;
    const d = g.getImageData(0, 0, c.width, c.height).data;
    const n = Math.round((small ? 900 : 1700) * Math.min(1.4, t.chars / 16 + 0.4));
    let got = 0;
    let tries = 0;
    while (got < n && tries < n * 60) {
      tries++;
      const x = (r.rnd() * c.width) | 0;
      const y = (r.rnd() * c.height) | 0;
      if (d[(y * c.width + x) * 4 + 3] < 140) continue;
      const wx = t.pos[0] + (x / c.width - 0.5) * t.size[0];
      const wy = t.pos[1] - (y / c.height - 0.5) * t.size[1];
      const wz = t.pos[2] + (r.rnd() - 0.5) * 0.02;
      out.push(wx, wy, wz, ...streamPoint(r, t.pos[2], 2.2), 1, 1, 1, 0.85 + r.rnd() * 0.4, 0, r.rnd(), ti);
      got++;
    }
  });
  return new Float32Array(out);
};

export interface CoverSource {
  /** immagine già caricata, o null per "Il tuo progetto" */
  image: HTMLImageElement | null;
  aspect: number;
}

/**
 * Copertine: ogni lavoro ha i suoi punti. A riposo sono polvere nella scia dei lavori,
 * all'arrivo sul progetto si condensano nell'immagine e ne prendono i colori.
 * Un lavoro senza immagine diventa una cornice vuota con un segno + al centro.
 */
export const buildCovers = (
  covers: CoverSource[],
  img: { x: number; y: number; z: number; h: number },
  firstWeight: number,
  small: boolean,
): Float32Array => {
  const r = makeRandom(77);
  const out: number[] = [];
  const H0 = img.h;
  const z0 = img.z + 0.05;
  const withImage = covers.filter((c) => c.image).length || 1;
  // il totale dei punti resta costante: più progetti, meno punti per copertina
  const perCover = Math.round(Math.min(small ? 7000 : 15000, (small ? 24000 : 48000) / withImage));
  const sampler = document.createElement('canvas');
  const sg = sampler.getContext('2d', { willReadFrequently: true });

  covers.forEach((cov, i) => {
    const tid = firstWeight + i;
    if (cov.image && sg) {
      const cw = 220;
      const ch = Math.max(1, Math.round(cw / cov.aspect));
      sampler.width = cw;
      sampler.height = ch;
      let d: Uint8ClampedArray;
      try {
        sg.drawImage(cov.image, 0, 0, cw, ch);
        d = sg.getImageData(0, 0, cw, ch).data;
      } catch {
        // immagine senza permesso CORS: il canvas è "sporco" e non si può leggere. Resta la foto, senza polvere
        return;
      }
      const Wd = H0 * cov.aspect;
      for (let k = 0; k < perCover; k++) {
        const u = r.rnd();
        const v = r.rnd();
        const px = Math.min(cw - 1, (u * cw) | 0);
        const py = Math.min(ch - 1, (v * ch) | 0);
        const o = (py * cw + px) * 4;
        out.push(
          img.x + (u - 0.5) * Wd, img.y - (v - 0.5) * H0, z0 + (r.rnd() - 0.5) * 0.03,
          ...streamPoint(r, -18, 2.4),
          d[o] / 255, d[o + 1] / 255, d[o + 2] / 255,
          0.8 + r.rnd() * 0.5, COVER_GROUP, r.rnd(), tid,
        );
      }
      return;
    }
    // il tuo progetto: una cornice che aspetta
    const Wd = H0 * 0.8;
    const n = small ? 1600 : 3000;
    for (let k = 0; k < n; k++) {
      let x: number;
      let y: number;
      if (r.rnd() < 0.82) {
        const s = r.rnd() * 2 * (Wd + H0);
        if (s < Wd) { x = s - Wd / 2; y = H0 / 2; }
        else if (s < Wd + H0) { x = Wd / 2; y = H0 / 2 - (s - Wd); }
        else if (s < 2 * Wd + H0) { x = Wd / 2 - (s - Wd - H0); y = -H0 / 2; }
        else { x = -Wd / 2; y = -H0 / 2 + (s - 2 * Wd - H0); }
      } else {
        const a = (r.rnd() - 0.5) * H0 * 0.16;
        if (r.rnd() < 0.5) { x = a; y = 0; } else { x = 0; y = a; }
      }
      const tone = 0.86 + r.rnd() * 0.1;
      out.push(img.x + x, img.y + y, z0, ...streamPoint(r, -18, 2.4), tone, tone * 0.97, tone * 0.93, 0.8 + r.rnd() * 0.4, COVER_GROUP, r.rnd(), tid);
    }
  });
  return new Float32Array(out);
};

/** Polvere di fondo lungo tutto il viaggio. */
export const buildDust = (small: boolean): Float32Array => {
  const r = makeRandom(5);
  const n = small ? 3500 : 7500;
  const out = new Float32Array(n * STRIDE);
  for (let k = 0, o = 0; k < n; k++) {
    out.set([
      (r.rnd() - 0.5) * 22, (r.rnd() - 0.5) * 14, 9 - r.rnd() * 78,
      0, 0, 0,
      0.84 + r.rnd() * 0.1, 0.83 + r.rnd() * 0.08, 0.8 + r.rnd() * 0.1,
      0.25 + r.rnd() * 0.75, -1, r.rnd(), 0,
    ], o);
    o += STRIDE;
  }
  return out;
};
