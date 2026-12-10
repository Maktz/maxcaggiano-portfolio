// Le particelle sono una sola materia: lo stesso tipo di punto forma la sfera, i titoli
// che si sciolgono e le copertine. Ogni punto ha due posizioni, A (dove si raduna) e B
// (dove vive sulla sfera), e la scena decide quanto stare fra le due.
//
// Formato di un punto, 13 float: A(3) B(3) colore(3) misura gruppo casuale titolo

import { RS, local, type Frame } from './journey';
import { clamp, cross3, dot3, madd, makeRandom, norm3, scale3, type Vec3 } from './math';

export const ATTRIBUTES: [string, number][] = [
  ['aA', 3], ['aB', 3], ['aCol', 3], ['aSize', 1], ['aGroup', 1], ['aRand', 1], ['aTid', 1],
];
export const STRIDE = ATTRIBUTES.reduce((s, a) => s + a[1], 0);

/** gruppo 2: punti di una copertina, che prendono il colore dell'immagine */
const COVER_GROUP = 2;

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
  const n = small ? 6500 : 12000;
  const out = new Float32Array(n * STRIDE);
  let got = 0;
  while (got < n) {
    const u = r.rnd() * 2 - 1;
    const a = r.rnd() * Math.PI * 2;
    const s = Math.sqrt(1 - u * u);
    const x = Math.cos(a) * s, y = u, z = Math.sin(a) * s;
    // densità a filamenti: dove le onde si sommano la polvere si addensa, altrove resta qualche punto
    const fil = Math.sin(3.1 * x + 1.3) * Math.sin(2.7 * y + 0.4) * Math.sin(3.4 * z + 2.1) + 0.5 * Math.sin(7.3 * x - 5.1 * z + 1.7 * y);
    if (r.rnd() > 0.18 + 0.82 * Math.max(0, Math.min(1, (fil + 0.15) / 0.8))) continue;
    const inner = r.rnd() < 0.12;
    const rad = inner ? Math.pow(r.rnd(), 0.6) * 0.9 : 1 + r.gauss() * 0.03;
    const tone = 0.78 + r.rnd() * 0.22;
    out.set([
      x * rad, y * rad, z * rad,
      0, 0, 0,
      tone, tone, tone,
      (0.8 + r.rnd() * 0.5) * (small ? 1.2 : 1), inner ? 1 : 0, r.rnd(), -1,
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

export interface CoverSource {
  /** immagine già caricata, o null per "Il tuo progetto" */
  image: HTMLImageElement | null;
  aspect: number;
}

/**
 * Copertine: ogni lavoro ha i suoi punti. A riposo sono polvere invisibile sulla sfera,
 * all'arrivo sul progetto si sollevano, si condensano nell'immagine e ne prendono i colori.
 * Un lavoro senza immagine diventa una cornice vuota con un segno + al centro.
 */
export const buildCovers = (
  covers: CoverSource[],
  frame: Frame,
  img: { x: number; y: number; z: number; h: number },
  firstWeight: number,
  small: boolean,
): Float32Array => {
  const r = makeRandom(77);
  const out: number[] = [];
  const H0 = img.h;
  // un punto della copertina, in coordinate locali della stazione dei lavori
  const at = (x: number, y: number, dz = 0): Vec3 => local(frame, img.x + x, img.y + y, img.z + 0.05 + dz);
  const withImage = covers.filter((c) => c.image).length || 1;
  // il totale dei punti resta costante: più progetti, meno punti per copertina
  const perCover = Math.round(Math.min(small ? 5000 : 10000, (small ? 16000 : 30000) / withImage));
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
          ...at((u - 0.5) * Wd, -(v - 0.5) * H0, (r.rnd() - 0.5) * 0.03),
          ...surfacePoint(r, frame, 0.3),
          d[o] / 255, d[o + 1] / 255, d[o + 2] / 255,
          0.8 + r.rnd() * 0.5, COVER_GROUP, r.rnd(), tid,
        );
      }
      return;
    }
    // il tuo progetto: una cornice che aspetta
    const Wd = H0 * 0.8;
    const n = small ? 1200 : 2200;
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
      out.push(...at(x, y), ...surfacePoint(r, frame, 0.3), tone, tone, tone, 0.8 + r.rnd() * 0.4, COVER_GROUP, r.rnd(), tid);
    }
  });
  return new Float32Array(out);
};

/**
 * La rotta: una linea di polvere sulla superficie che unisce le tappe del viaggio.
 * Ogni punto sa a che punto della rotta sta, in tappe: lo shader la disegna fin dove
 * è arrivata la camera. Ogni tappa ha un piccolo anello che si accende all'arrivo.
 * Non gira con la sfera: è la traccia del viaggio, non un disegno sulla polvere.
 */
export const buildRoute = (nodes: Vec3[], small: boolean): Float32Array => {
  const r = makeRandom(91);
  const out: number[] = [];
  const R = RS * 1.012;
  const perRad = small ? 380 : 700;
  for (let k = 0; k < nodes.length - 1; k++) {
    const a = nodes[k];
    const b = nodes[k + 1];
    const th = Math.acos(clamp(dot3(a, b), -1, 1));
    const n = Math.max(8, Math.round(th * perRad));
    for (let i = 0; i < n; i++) {
      const f = (i + r.rnd()) / n;
      // arco di cerchio massimo fra le due tappe, con un filo di dispersione: una scia, non una riga
      const s = Math.sin(th) || 1;
      const d = madd(scale3(a, Math.sin((1 - f) * th) / s), b, Math.sin(f * th) / s);
      const j = norm3([d[0] + r.gauss() * 0.008, d[1] + r.gauss() * 0.008, d[2] + r.gauss() * 0.008]);
      out.push(...scale3(j, R * (1 + r.gauss() * 0.003)), 0, 0, 0, 1, 1, 1, 0.7 + r.rnd() * 0.5, 0, r.rnd(), k + f);
    }
  }
  nodes.forEach((c, k) => {
    const t1 = norm3(cross3(c, Math.abs(c[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
    const t2 = cross3(c, t1);
    const m = small ? 30 : 48;
    for (let i = 0; i < m; i++) {
      const a = (i / m) * Math.PI * 2;
      const rho = 0.02 * (1 + r.gauss() * 0.05);
      const d = norm3(madd(madd(c, t1, Math.cos(a) * rho), t2, Math.sin(a) * rho));
      out.push(...scale3(d, R), 0, 0, 0, 1, 1, 1, 0.8 + r.rnd() * 0.4, 1, r.rnd(), k);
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
