// Condividere un lavoro. Tre strade, dalla più social alla più semplice: un'immagine già pronta per la storia,
// il pannello di condivisione del telefono, il link copiato. Un link nudo nella storia non si vede: per questo
// l'immagine esiste, e mentre parte il link è già negli appunti, pronto per lo sticker.

import { kernText } from './kern';
import type { Project } from '@/data/projects';
import type { Shot } from '@/data/stage';
import { pathOf, slugOf } from './projectPath';
import { cutSrc, edgeOf, placeCut, reelOf, type ReelCut } from './reels';
import { sizeOf } from './scene/photos';
import { readDisplayTokens } from './scene/titles';

/** Da dove comincia il buio dietro i testi. */
const DUSK = 1080;
/** La misura di una storia. In cima e in fondo Instagram appoggia la sua interfaccia: i testi stanno nel mezzo. */
const W = 1080, H = 1920;
const EDGE = 72;
/** La riga più bassa del testo: sotto resta il posto per lo sticker del link. */
const FOOT = 1560;
/** Lo spazio della grafica, dall'alto. */
const ROOM = [210, 1150];

export const shareUrl = (p: Project): string => location.origin + pathOf(p);
const shareText = (p: Project): string => `${p.title}, un lavoro di Max Caggiano`;

export const canSend = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

/** Annullare non è un errore: chi chiude il pannello del telefono torna dov'era, senza messaggi. */
const quiet = (e: unknown): boolean => { if (e instanceof DOMException && e.name === 'AbortError') return false; throw e; };

export const sendLink = (p: Project): Promise<boolean> =>
  navigator.share({ title: shareText(p), text: shareText(p), url: shareUrl(p) }).then(() => true, quiet);

export const copyLink = async (p: Project): Promise<boolean> => {
  try { await navigator.clipboard.writeText(shareUrl(p)); return true; } catch { return false; }
};

/** Il telefono sa passare un file a Instagram. Un computer no, anche quando sa condividere: lì l'immagine si scarica. */
export const canStory = (f: File): boolean => { try { return canSend && matchMedia('(pointer:coarse)').matches && !!navigator.canShare?.({ files: [f] }); } catch { return false; } };

/** Il link va negli appunti nello stesso tocco, prima che si apra il pannello: dopo, Safari non lo permetterebbe più. */
export const sendStory = (p: Project, f: File): Promise<boolean> => {
  void copyLink(p);
  return navigator.share({ files: [f] }).then(() => true, quiet);
};

const load = (src: string): Promise<HTMLImageElement> =>
  new Promise((ok, no) => {
    const im = new Image();
    im.crossOrigin = 'anonymous';
    im.onload = () => ok(im);
    im.onerror = () => no(new Error('immagine non caricata'));
    im.src = src;
  });

/** Il nome su una riga, o su due di lunghezza simile quando è lungo. */
const split = (g: CanvasRenderingContext2D, name: string, max: number): string[] => {
  const words = name.split(' ');
  if (words.length < 2 || g.measureText(name).width <= max) return [name];
  const cuts = words.slice(1).map((_, i) => [words.slice(0, i + 1).join(' '), words.slice(i + 1).join(' ')]);
  const wide = (l: string[]) => Math.max(...l.map((s) => g.measureText(s).width));
  return cuts.reduce((a, b) => (wide(b) < wide(a) ? b : a));
};

/** Dove sta la copertina nella storia: la grafica intera fra l'interfaccia di Instagram e il nome, mai sotto i testi. */
const placeStory = (c: ReelCut): { x: number; y: number; w: number; h: number } => {
  const art = c.shot?.art;
  if (!c.shot || !art) return placeCut(c, W, H).box;
  const [w, h] = sizeOf(c.shot.url);
  const [x0, y0, x1, y1] = art;
  const fit = Math.min((W - EDGE * 2) / ((x1 - x0) * w), (ROOM[1] - ROOM[0]) / ((y1 - y0) * h));
  const k = c.shot.whole ? fit : Math.max(W / w, H / h, fit);
  // una foto copre sempre tutto; una grafica su fondo piatto può stare dove serve, attorno continua il suo colore
  const keep = (o: number, size: number, S: number) => (c.shot?.whole ? o : Math.min(0, Math.max(S - size, o)));
  return {
    x: keep(W / 2 - (w * k * (x0 + x1)) / 2, w * k, W),
    y: keep((ROOM[0] + ROOM[1]) / 2 - (h * k * (y0 + y1)) / 2, h * k, H),
    w: w * k,
    h: h * k,
  };
};

/** L'immagine per la storia: la copertina del lavoro a tutto schermo, il nome e il ruolo, come nel reel. */
export const storyOf = async (p: Project, role: string, cover: Shot | undefined): Promise<File> => {
  const c = reelOf(p, cover).find((k) => !k.video);
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const g = cv.getContext('2d');
  if (!g || !c) throw new Error('niente da disegnare');
  const tok = readDisplayTokens();
  const [im] = await Promise.all([load(cutSrc(c, W, H, 1.2)), document.fonts.load(`${tok.weight} 120px ${tok.family}`), document.fonts.load(`400 40px ${tok.family}`)]);
  const box = placeStory(c);
  const css = getComputedStyle(document.documentElement);
  g.fillStyle = c.flat?.color ?? edgeOf(im) ?? css.getPropertyValue('--bg');
  g.fillRect(0, 0, W, H);
  // come object-fit: cover dentro il riquadro del taglio
  const k = Math.max(box.w / im.naturalWidth, box.h / im.naturalHeight);
  const sw = box.w / k, sh = box.h / k;
  g.drawImage(im, (im.naturalWidth - sw) / 2, (im.naturalHeight - sh) / 2, sw, sh, box.x, box.y, box.w, box.h);
  const dusk = g.createLinearGradient(0, DUSK, 0, H);
  for (const [at, a] of [[0, 0], [0.24, 0.72], [0.42, 0.95], [1, 0.98]]) dusk.addColorStop(at, `rgba(15,15,17,${a})`);
  g.fillStyle = dusk;
  g.fillRect(0, DUSK, W, H - DUSK);

  const ink = css.getPropertyValue('--ink').trim();
  const spaced = g as CanvasRenderingContext2D & { letterSpacing?: string; wordSpacing?: string };
  const font = (px: number) => {
    g.font = `${tok.weight} ${px}px ${tok.family}`;
    spaced.letterSpacing = `${tok.tracking * px}px`;
    spaced.wordSpacing = `${tok.word * px}px`;
  };
  const max = W - EDGE * 2;
  font(124);
  const lines = split(g, p.title, max);
  const px = Math.min(132, (124 * max) / Math.max(...lines.map((l) => g.measureText(l).width)));
  font(px);
  g.fillStyle = ink;
  g.textBaseline = 'alphabetic';
  const rows = [role, 'Max Caggiano'].filter(Boolean);
  const top = FOOT - rows.length * 54 - 28;
  lines.forEach((l, i) => kernText(g, l, EDGE - px * 0.05, top - (lines.length - 1 - i) * px * tok.leading, px));
  g.font = `400 40px ${tok.family}`;
  spaced.letterSpacing = '0px';
  spaced.wordSpacing = '0px';
  rows.forEach((r, i) => g.fillText(r, EDGE, top + 76 + i * 54));

  const blob = await new Promise<Blob | null>((ok) => { cv.toBlob(ok, 'image/jpeg', 0.92); });
  if (!blob) throw new Error('immagine non creata');
  return new File([blob], `${slugOf(p.title)}-storia.jpg`, { type: 'image/jpeg' });
};
