// Le particelle sono una sola materia: lo stesso tipo di punto forma la sfera, i titoli
// che si sciolgono, le lune dei progetti e la polvere. Ogni punto ha due posizioni, A (dove vive)
// e B (dove si raduna), e la scena decide quanto stare fra le due. Ogni progetto è una luna
// che gira attorno alla sfera: quando lo raggiungi, la luna si apre nella sua copertina.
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

export interface CoverSource {
  /** immagine già caricata, o null se il progetto non ne ha */
  image: HTMLImageElement | null;
  aspect: number;
  /** il posto libero, "Il tuo progetto qui": una luna ancora in formazione */
  open: boolean;
  /** dove si forma: ogni lavoro ha il suo posto, perché sopra può esserci il marchio (stands.ts) */
  box: CoverBox;
}

/**
 * Le lune: una per progetto, nell'ordine in cui arrivano da Sanity. Un progetto nuovo è una luna in più,
 * e spostarlo nell'ordine sposta la sua luna sull'orbita. A riposo ogni luna è una piccola palla
 * di polvere (A, in coordinate della luna: la posizione nello spazio la dà la scena a ogni fotogramma).
 * Quando il progetto è davanti, la luna vola davanti alla sfera e i suoi punti si dispongono
 * nella copertina (B) prendendone i colori. Un progetto senza immagine diventa una cornice vuota.
 * Il posto libero a riposo è un disco rado, che si addensa ai contatti mentre scrivi.
 */
export const buildMoons = (covers: CoverSource[], frame: Frame, firstWeight: number, small: boolean): Float32Array => {
  const r = makeRandom(77);
  const out: number[] = [];
  // un punto della luna: una palla dal bordo morbido, o un disco schiacciato per il posto libero
  const body = (open: boolean): Vec3 => {
    const d = norm3([r.gauss(), r.gauss(), r.gauss()]);
    const rad = open ? 0.55 + 0.45 * Math.sqrt(r.rnd()) : Math.cbrt(r.rnd()) * (0.85 + r.gauss() * 0.08);
    return [d[0] * rad, d[1] * rad * (open ? 0.18 : 1), d[2] * rad];
  };
  const push = (a: Vec3, b: Vec3, c: Vec3, open: boolean, tid: number) =>
    out.push(...a, ...b, ...c, (0.7 + r.rnd() * 0.6) * (small ? 1.2 : 1), open ? 1 : 0, r.rnd(), tid);
  const withImage = covers.filter((c) => c.image).length || 1;
  const perCover = Math.round(Math.min(small ? 2600 : 4200, (small ? 6000 : 11000) / withImage));
  const frameN = small ? 900 : 1500;
  const sampler = document.createElement('canvas');
  const sg = sampler.getContext('2d', { willReadFrequently: true });

  covers.forEach((cov, i) => {
    const tid = firstWeight + i;
    const img = cov.box;
    // un punto della copertina, in coordinate locali della stazione dei lavori
    const at = (x: number, y: number, dz = 0): Vec3 => local(frame, img.x + x, img.y + y, img.z + 0.05 + dz);
    if (cov.image && sg) {
      const cw = 220;
      const ch = Math.max(1, Math.round(cw / cov.aspect));
      sampler.width = cw;
      sampler.height = ch;
      let d: Uint8ClampedArray | null = null;
      try {
        sg.drawImage(cov.image, 0, 0, cw, ch);
        d = sg.getImageData(0, 0, cw, ch).data;
      } catch {
        // immagine senza permesso CORS: il canvas è "sporco" e non si può leggere. La luna resta, senza copertina di polvere
      }
      const Hc = coverH(img, cov.aspect);
      const Wd = Hc * cov.aspect;
      for (let k = 0; k < perCover; k++) {
        const u = r.rnd();
        const v = r.rnd();
        const px = Math.min(cw - 1, (u * cw) | 0);
        const py = Math.min(ch - 1, (v * ch) | 0);
        const o = (py * cw + px) * 4;
        const c: Vec3 = d ? [d[o] / 255, d[o + 1] / 255, d[o + 2] / 255] : [0.9, 0.9, 0.9];
        push(body(false), at((u - 0.5) * Wd, -(v - 0.5) * Hc, (r.rnd() - 0.5) * 0.03), c, cov.open, tid);
      }
      return;
    }
    // senza immagine: una cornice che aspetta, con un segno + al centro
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
      push(body(cov.open), at(x, y), [tone, tone, tone], cov.open, tid);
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
