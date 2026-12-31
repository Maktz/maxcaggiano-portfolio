// Il feed del telefono, la parte senza interfaccia: di quali tagli è fatto il reel di un progetto e dove sta
// ciascuno sullo schermo. Le misure servono anche al passaggio verso la scheda, che parte da ciò che si vede.

import type { Project } from '@/data/projects';
import { REELS, type Cut } from '@/data/reels';
import type { Shot } from '@/data/stage';
import { posterOf, thumbOf } from './mediaSphere';
import { slugOf } from './projectPath';
import type { Rect } from './passage';
import { frameOf, sizeOf } from './scene/photos';

/** Un taglio pronto da mostrare. `url` è l'immagine della galleria da cui viene; la copertina non ne ha una. */
export interface ReelCut {
  key: string;
  ms: number;
  ratio: number;
  url?: string;
  image?: string;
  video?: string;
  /** il primo fotogramma del video: sta sotto finché il video non ha qualcosa da mostrare, così non si vede mai il nero */
  still?: string;
  shot?: Shot;
  focus: [number, number];
  flat?: { color: string; width?: number };
  lift?: number;
}

/** La copertina è solo il primo colpo d'occhio: conta già mentre il dito porta su il reel, poi parte il montaggio. */
const COVER_MS = 700;
const PHOTO_MS = 1000;
/** Quanti tagli per un progetto montato da solo. */
const AUTO = 4;

const cutOf = (url: string, video: boolean, ratio: number, c?: Cut): ReelCut => ({
  key: c?.clip ?? url,
  ms: c?.ms ?? (video ? 2200 : PHOTO_MS),
  ratio: c?.ratio ?? (c?.clip ? 9 / 16 : ratio),
  url,
  focus: c?.focus ?? [0.5, 0.5],
  flat: c?.flat,
  lift: c?.lift,
  ...(video ? { video: c?.clip ? `/reel/${c.clip}.mp4` : posterOf(url)?.loop ?? url, still: c?.clip ? `/reel/${c.clip}.jpg` : posterOf(url)?.src } : { image: url }),
});

/** Il montaggio di un progetto: la copertina, poi i suoi tagli. */
export const reelOf = (p: Project, cover: Shot | undefined): ReelCut[] => {
  const pick = REELS[slugOf(p.title)];
  const items = p.galleryImages.map((g) => ({ ...g, ratio: posterOf(g.url)?.ratio ?? g.ratio ?? 1 }));
  const cuts = pick
    ? pick.flatMap((c) => { const g = items.find((it) => it.url.includes(`/${c.id}`)); return g ? [cutOf(g.url, g.tipo === 'video', g.ratio, c)] : []; })
    // da solo: prima quello che è già verticale, che sul telefono riempie lo schermo senza perdere niente
    : [...items].sort((a, b) => Number(a.ratio > 0.85) - Number(b.ratio > 0.85)).slice(0, AUTO).map((g) => cutOf(g.url, g.tipo === 'video', g.ratio));
  if (!cover) return cuts;
  const [w, h] = sizeOf(cover.url);
  return [{ key: 'cover', ms: COVER_MS, ratio: w / h, shot: cover, image: cover.url, focus: cover.focus }, ...cuts];
};

/** Quanto si alza un taglio a tutto schermo: il suo centro va dove si guarda, sopra il nome. In fondo ne manca un pezzo, ma lì è già buio. */
const LIFT = 0.11;

/** Dove sta un taglio sullo schermo, e quale sua parte è la grafica: di solito tutto, nella copertina il riquadro indicato. */
export const placeCut = (c: ReelCut, W: number, H: number): { box: Rect; art: [number, number, number, number] } => {
  if (c.shot) {
    const [w, h] = sizeOf(c.shot.url);
    const { zoom, focus } = frameOf(c.shot, W, H);
    const k = Math.max(W / w, H / h) * zoom;
    return { box: { x: (W - w * k) * focus[0], y: (H - h * k) * focus[1], w: w * k, h: h * k }, art: c.shot.art ?? [0, 0, 1, 1] };
  }
  if (c.flat) {
    const w = W * (c.flat.width ?? 1), h = w / c.ratio;
    // intera e un po' in alto: sotto ci sono il nome e il pulsante
    return { box: { x: (W - w) / 2, y: Math.max(64, (H - 300 + 72 - h) / 2) - H * (c.lift ?? 0), w, h }, art: [0, 0, 1, 1] };
  }
  const w = Math.max(W, H * c.ratio), h = w / c.ratio;
  return { box: { x: (W - w) * c.focus[0], y: (H - h) * c.focus[1] - H * (c.lift ?? LIFT), w, h }, art: [0, 0, 1, 1] };
};

const eye = typeof document === 'undefined' ? null : document.createElement('canvas').getContext('2d', { willReadFrequently: true });
const stills = new Map<string, HTMLImageElement>();
/** Quello che si vede davvero di un taglio: finché il video non è arrivato al suo posto c'è la sua anteprima. */
export const seenOf = (take: HTMLElement | undefined, c: ReelCut): HTMLImageElement | HTMLVideoElement | null => {
  const video = take?.querySelector('video');
  if (!video || video.readyState > 1 || !c.still) return video ?? take?.querySelector('img') ?? null;
  let im = stills.get(c.still);
  if (!im) {
    im = new Image();
    im.src = c.still;
    stills.set(c.still, im);
  }
  return im;
};

/**
 * Quanto è chiaro un taglio in cima allo schermo, da 0 a 1: lì passano il nome del sito e il suono, che su un fondo chiaro
 * diventano scuri. Null se il browser non lo lascia leggere. Finché l'immagine non è arrivata c'è il fondo del reel, che è scuro.
 */
export const topLight = (el: HTMLImageElement | HTMLVideoElement, c: ReelCut, W: number, H: number): number | null => {
  const [w, h] = el instanceof HTMLVideoElement ? [el.videoWidth, el.videoHeight] : [el.naturalWidth, el.naturalHeight];
  if (!eye) return null;
  const { box } = placeCut(c, W, H);
  // una grafica intera comincia più in basso: in cima si vede il suo fondo, non lei
  if (c.flat && box.y > 40) {
    eye.fillStyle = c.flat.color;
    eye.fillRect(0, 0, 1, 1);
    const [r, v, b] = eye.getImageData(0, 0, 1, 1).data;
    return (r * 0.299 + v * 0.587 + b * 0.114) / 255;
  }
  if (!w || !h) return 0;
  const k = w / box.w;
  const x = Math.max(0, -box.x * k), y = Math.max(0, -box.y * k);
  try {
    eye.drawImage(el, x, y, Math.min(w - x, W * k), Math.min(h - y, 60 * k), 0, 0, 12, 2);
    const d = eye.getImageData(0, 0, 12, 2).data;
    let sum = 0;
    for (let i = 0; i < d.length; i += 4) sum += d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114;
    return sum / (d.length / 4) / 255;
  } catch { return null; }
};

/** L'indirizzo di un'immagine alla misura che serve a questo schermo, a scatti di 200 pixel perché resti in cache. */
export const cutSrc = (c: ReelCut, W: number, H: number, density = Math.min(typeof devicePixelRatio === 'number' ? devicePixelRatio : 1, 2.5)): string => {
  const need = placeCut(c, W, H).box.w * density;
  if (c.shot?.widths) {
    const px = c.shot.widths.find((v) => v >= need * 0.9) ?? c.shot.widths[c.shot.widths.length - 1];
    return c.shot.url.replace(/-\d+x\d+(\.\w+)$/, `-${px}$1`);
  }
  return thumbOf(c.image ?? '', Math.min(2400, Math.ceil(need / 200) * 200));
};

/** Il colore del bordo di una grafica su fondo piatto: attorno si continua con quello. */
export const edgeOf = (im: HTMLImageElement): string | undefined => {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 8;
  const g = cv.getContext('2d');
  if (!g) return undefined;
  try {
    g.drawImage(im, 0, 0, 8, 8);
    const [r, v, b] = g.getImageData(0, 0, 1, 1).data;
    return `rgb(${r} ${v} ${b})`;
  } catch { return undefined; }
};
