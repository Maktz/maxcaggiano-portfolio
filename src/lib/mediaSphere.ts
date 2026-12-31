// La sfera dei lavori nella scheda di un progetto: immagini e video disposti su una sfera,
// come la polvere della scena ma fatta di output. Qui solo la geometria, senza DOM:
// dove sta ogni elemento, come ruota la sfera e come si porta un elemento davanti.

import type { GalleryItem } from '@/data/projects';
import ALT from '@/data/mediaAlt.json';
import POSTERS from '@/data/posters.json';
import { filmOf } from './films';

export type Dir = [number, number, number];

/**
 * Punti distribuiti in modo uniforme sulla sfera (spirale di Fibonacci).
 * Con pochi elementi la spirale lascia buchi ai poli: si comprime l'altezza, così gli
 * elementi restano attorno all'equatore, dove la sfera si legge meglio e nessuno finisce di taglio.
 */
export const fibonacciDirs = (n: number): Dir[] => {
  const out: Dir[] = [];
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const y = n === 1 ? 0 : (1 - (2 * (i + 0.5)) / n) * 0.82;
    const r = Math.sqrt(1 - y * y);
    const a = i * golden;
    out.push([Math.sin(a) * r, y, Math.cos(a) * r]);
  }
  return out;
};

/**
 * I posti sulla sfera nell'ordine in cui si leggono: il primo davanti e al centro, poi quelli più vicini, in fondo quelli
 * che stanno dietro. Così la galleria di un progetto si compone dal suo ordine: chi è in cima si vede appena si apre.
 * `lead` è l'elemento da cui si entra: prende il posto davanti, e lo scambia con chi c'era.
 */
export const placeDirs = (n: number, lead = 0): Dir[] => {
  const all = fibonacciDirs(n);
  if (!n) return all;
  const front = all.reduce((a, d) => (Math.abs(d[1]) < Math.abs(a[1]) ? d : a));
  const near = (d: Dir) => d[0] * front[0] + d[1] * front[1] + d[2] * front[2];
  const seats = [...all].sort((a, b) => near(b) - near(a));
  if (lead > 0 && lead < n) [seats[0], seats[lead]] = [seats[lead], seats[0]];
  return seats;
};

/** Ruota una direzione: prima attorno all'asse verticale (yaw), poi a quello orizzontale (pitch). */
export const rotate = (d: Dir, yaw: number, pitch: number): Dir => {
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const x1 = d[0] * cy + d[2] * sy;
  const z1 = -d[0] * sy + d[2] * cy;
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  return [x1, d[1] * cp - z1 * sp, d[1] * sp + z1 * cp];
};

export const PITCH_MAX = 0.9;

/**
 * La rotazione che porta una direzione davanti a chi guarda. Lo yaw si sceglie fra i giri
 * equivalenti quello più vicino all'attuale: la sfera fa sempre la strada più corta.
 */
export const facing = (d: Dir, yawNow: number): { yaw: number; pitch: number } => {
  let yaw = Math.atan2(-d[0], d[2]);
  const twoPi = Math.PI * 2;
  yaw += Math.round((yawNow - yaw) / twoPi) * twoPi;
  const zx = Math.hypot(d[0], d[2]);
  const pitch = Math.max(-PITCH_MAX, Math.min(PITCH_MAX, Math.atan2(d[1], zx)));
  return { yaw, pitch };
};

/** Un bersaglio più piccolo di così un dito lo manca (il minimo di legge per l'accessibilità è 24). */
export const TOUCH = 28;

/** Dove sta una scheda sullo schermo. */
export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/**
 * Se di una scheda resta scoperto almeno un quadrato grande come un dito, viste quelle che le stanno davanti.
 * Un quadrato libero si può sempre far scivolare a sinistra e in alto finché tocca un bordo:
 * basta quindi provare gli angoli formati dai bordi, non ogni punto.
 */
export const hasRoom = (b: Box, front: Box[], side = TOUCH): boolean => {
  const near = front.filter((f) => f.x0 < b.x1 && f.x1 > b.x0 && f.y0 < b.y1 && f.y1 > b.y0);
  const xs = [b.x0, ...near.map((f) => f.x1)].filter((x) => x >= b.x0 && x + side <= b.x1);
  const ys = [b.y0, ...near.map((f) => f.y1)].filter((y) => y >= b.y0 && y + side <= b.y1);
  return xs.some((x) => ys.some((y) => near.every((f) => f.x0 >= x + side || f.x1 <= x || f.y0 >= y + side || f.y1 <= y)));
};

/**
 * Molla smorzata al punto critico: arriva al valore senza oscillare e senza scatti,
 * anche quando il bersaglio salta (un colpo di rotella, un clic su un elemento lontano).
 */
export interface Spring {
  x: number;
  v: number;
}

export const stepSpring = (s: Spring, target: number, w: number, dt: number): void => {
  // due mezzi passi: stabile anche con fotogrammi lenti
  for (let h = dt / 2, k = 0; k < 2; k++) {
    s.v += (w * w * (target - s.x) - 2 * w * s.v) * h;
    s.x += s.v * h;
  }
};

/** Le misure di una scheda della sfera. `big` per quella che arriva dalla foto: a metà strada è la più grande e non deve essere sfocata. */
export const cardSet = (url: string, big: boolean): { src: string; srcSet: string } => ({
  src: thumbOf(url, 560),
  srcSet: `${thumbOf(url, big ? 960 : 560)} 1x, ${thumbOf(url, big ? 1400 : 960)} 2x`,
});

/**
 * Mentre si guarda un lavoro le prime schede della sua sfera si caricano: quando la scheda si apre sono già lì,
 * e la grafica non arriva in uno spazio vuoto.
 */
export const warm = (items: GalleryItem[], count = 7): void => {
  items.slice(0, count).forEach((g, i) => {
    const im = new Image();
    if (g.tipo === 'video') { const p = posterOf(g.url); if (p) im.src = p.src; return; }
    Object.assign(im, { srcset: cardSet(g.url, i === 0).srcSet, src: cardSet(g.url, i === 0).src });
  });
};

/** Miniatura di un'immagine Sanity: la sfera non ha bisogno di file da 1400 px. */
export const thumbOf = (url: string, w: number): string => {
  if (!url.includes('cdn.sanity.io')) return url;
  try {
    const u = new URL(url);
    u.searchParams.set('w', String(w));
    u.searchParams.set('auto', 'format');
    return u.toString();
  } catch {
    return url;
  }
};

interface Light {
  ratio: number;
  seconds: number;
  /** larghezza dell'originale in pixel */
  width: number;
  /** da che secondo dell'originale parte l'anteprima: 0 se lo contiene tutto */
  start: number;
  /** l'originale è troppo pesante, o in un formato che non tutti i browser leggono: in grande si apre la versione per il web */
  web?: boolean;
}

/** Le versioni leggere di un video, se sono già state create (npm run video:posters): formato e durata senza aprire il file. */
export const posterOf = (url: string): (Light & { src: string; loop: string; full: string }) | null => {
  const id = url.split('/').pop()?.replace(/\.\w+$/, '') ?? '';
  const p = (POSTERS as Record<string, Light>)[id];
  return p ? { ...p, src: `/video/${id}.webp`, loop: `/video/${id}.mp4`, full: p.web ? filmOf(`/video/${id}-web.mp4`) : url } : null;
};

/**
 * Cosa si vede in una grafica, per chi la ascolta invece di guardarla e per i motori di ricerca.
 * La chiave è il file su Sanity: una grafica appena caricata non ce l'ha ancora e ripiega su `fallback`.
 */
export const altOf = (url: string, fallback: string): string => {
  const id = url.split(/[?#]/)[0].split('/').pop()?.replace(/[-.].*$/, '') ?? '';
  return (ALT as Record<string, string>)[id] ?? fallback;
};
