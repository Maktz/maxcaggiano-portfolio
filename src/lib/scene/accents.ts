// Le punte di colore del sito. Il sito resta grafite e bianco caldo: il colore compare come un segnale,
// in pochi punti e quasi sempre per poco. Due tinte, vermiglio e oltremare, e ogni capitolo ne prende una:
// la colora l'onda che parte all'arrivo, la tappa sulla rotta, la polvere sfiorata dal cursore
// e qualche dettaglio dell'interfaccia. Ai lavori le due tinte lasciano il posto a quelle del progetto,
// della sua identità, o della sua foto (coverColors.ts). Le tinte vivono nel CSS (--c1, --c2), la scena le legge da lì.

import type { Vec3 } from './math';

/** Vermiglio e oltremare: i valori di riserva se il CSS non risponde. */
const FALLBACK: Vec3[] = [
  [1, 0.357, 0.227],
  [0.345, 0.408, 1],
];

/**
 * La tinta di ogni capitolo, come indice: 0 apertura, 1 lavori, 2 polvere, 3 metodo, 4 chi sono, 5 contatti.
 * Ai lavori vale solo per la parete, per la pagina pubblicitaria e per le foto senza colori vivi.
 */
export const CHAPTER_ACCENT = [1, 0, 0, 1, 0, 0];

/** La tinta di ogni stazione: la stessa del suo capitolo. */
export const STATION_ACCENT: Record<string, number> = {
  hero: 1,
  man: 0,
  work: 0,
  s0: 1,
  s1: 1,
  s2: 1,
  s3: 1,
  born: 0,
  land: 1,
  about: 0,
  press: 1,
  talks: 0,
  contact: 0,
};

/**
 * I due colori di ogni identità, dai file originali: dalle foto non si ricavano sempre, in una ambientata
 * il muro pesa più del logo. Un progetto che non è qui prende quelli della sua foto (coverColors.ts).
 */
const BRAND: Record<string, [Vec3, Vec3]> = {
  'life-design-festival': [[0.89, 0.35, 0.22], [1, 0.46, 0.75]],
  'potenza-basilicata-pride': [[0.93, 0.15, 0.41], [0.56, 0.26, 0.96]],
  'nucleo-sonoro': [[0.96, 0.31, 0.2], [0.96, 0.72, 0.2]],
  'basic-records': [[0.16, 0.5, 1], [0.94, 0.56, 0.34]],
  'dido-adv': [[0.99, 0.35, 0.09], [1, 0.62, 0.42]],
  magnolia: [[0.98, 0.56, 0.58], [0.96, 0.93, 0.86]],
};
export const brandOf = (slug: string | null): Vec3[] | null => (slug && BRAND[slug]) || null;

export const readAccents = (): Vec3[] => {
  const css = getComputedStyle(document.documentElement);
  return FALLBACK.map((fb, i) => {
    const hex = css.getPropertyValue(`--c${i + 1}`).trim().replace('#', '');
    if (!/^[0-9a-f]{6}$/i.test(hex)) return fb;
    return [0, 2, 4].map((k) => parseInt(hex.slice(k, k + 2), 16) / 255) as Vec3;
  });
};
