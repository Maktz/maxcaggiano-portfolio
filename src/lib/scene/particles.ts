// Le particelle sono una sola materia: lo stesso tipo di punto forma la sfera, i titoli
// che si sciolgono e le copertine. Ogni punto ha due posizioni, A (dove vive) e B (dove si raduna),
// e la scena decide quanto stare fra le due. Le copertine non hanno punti propri: li prendono
// in prestito dalla sfera, che si dirada mentre l'immagine prende forma.
//
// Formato di un punto, 13 float: A(3) B(3) colore(3) misura gruppo casuale titolo

import { ROUTE_R, RS, coverH, dirAt, local, orbitLat, type CoverBox, type Frame } from './journey';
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

/** I punti che formano le copertine: dove vanno, di che colore, a quale peso rispondono. */
export interface CoverTargets {
  pos: number[];
  col: number[];
  tid: number[];
}

/**
 * La sfera: un guscio sottile con zone più fitte e più rade, come filamenti, e poca nebbia dentro.
 * Le posizioni sono sulla sfera di raggio 1: la scala la dà lo shader, che la fa respirare.
 * Una parte dei punti del guscio forma anche le copertine: in B c'è il punto dell'immagine,
 * nel colore il suo pixel, nel titolo il peso della copertina. A riposo sono polvere come le altre.
 */
export const buildSphere = (small: boolean, targets: CoverTargets): Float32Array => {
  const r = makeRandom(21);
  const n = small ? 8000 : 14000;
  const out = new Float32Array(n * STRIDE);
  const shell: number[] = [];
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
    if (!inner) shell.push(got);
    out.set([
      x * rad, y * rad, z * rad,
      0, 0, 0,
      tone, tone, tone,
      (0.8 + r.rnd() * 0.5) * (small ? 1.2 : 1), inner ? 1 : 0, r.rnd(), -1,
    ], got * STRIDE);
    got++;
  }
  // i punti delle copertine si prendono a caso dal guscio: ogni immagine dirada la sfera in modo uniforme
  for (let i = shell.length - 1; i > 0; i--) {
    const j = (r.rnd() * (i + 1)) | 0;
    [shell[i], shell[j]] = [shell[j], shell[i]];
  }
  const m = Math.min(shell.length, targets.tid.length);
  for (let k = 0; k < m; k++) {
    const o = shell[k] * STRIDE;
    out.set(targets.pos.slice(k * 3, k * 3 + 3), o + 3);
    out.set(targets.col.slice(k * 3, k * 3 + 3), o + 6);
    out[o + 12] = targets.tid[k];
  }
  return out;
};

/** Quanti punti del guscio possono prestarsi alle copertine, al massimo. */
export const coverBudget = (small: boolean): number => (small ? 4600 : 8000);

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
 * Copertine: dove devono andare i punti presi in prestito dalla sfera. All'arrivo su un progetto
 * si sollevano, si condensano nell'immagine e ne prendono i colori; poi tornano polvere.
 * Un lavoro senza immagine diventa una cornice vuota con un segno + al centro.
 * Una copertina sola usa al massimo metà dei punti disponibili: la sfera non si svuota mai.
 */
export const buildCovers = (covers: CoverSource[], frame: Frame, img: CoverBox, firstWeight: number, small: boolean): CoverTargets => {
  const r = makeRandom(77);
  const out: CoverTargets = { pos: [], col: [], tid: [] };
  // un punto della copertina, in coordinate locali della stazione dei lavori
  const at = (x: number, y: number, dz = 0): Vec3 => local(frame, img.x + x, img.y + y, img.z + 0.05 + dz);
  const push = (p: Vec3, c: Vec3, tid: number) => { out.pos.push(...p); out.col.push(...c); out.tid.push(tid); };
  const withImage = covers.filter((c) => c.image).length || 1;
  const frameN = small ? 700 : 1200;
  const perCover = Math.round(Math.min(coverBudget(small) / 2, (coverBudget(small) - frameN) / withImage));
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
      const Hc = coverH(img, cov.aspect);
      const Wd = Hc * cov.aspect;
      for (let k = 0; k < perCover; k++) {
        const u = r.rnd();
        const v = r.rnd();
        const px = Math.min(cw - 1, (u * cw) | 0);
        const py = Math.min(ch - 1, (v * ch) | 0);
        const o = (py * cw + px) * 4;
        push(at((u - 0.5) * Wd, -(v - 0.5) * Hc, (r.rnd() - 0.5) * 0.03), [d[o] / 255, d[o + 1] / 255, d[o + 2] / 255], tid);
      }
      return;
    }
    // il tuo progetto: una cornice che aspetta
    const H0 = coverH(img, 0.8);
    const Wd = H0 * 0.8;
    for (let k = 0; k < frameN; k++) {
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
      push(at(x, y), [tone, tone, tone], tid);
    }
  });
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
