// Le punte di colore del sito. Il sito resta grafite e bianco caldo: il colore compare come un segnale,
// in pochi punti e quasi sempre per poco. Due tinte, vermiglio e oltremare, e ogni capitolo ne prende una:
// la colora l'onda che parte all'arrivo, la tappa sulla rotta, la polvere sfiorata dal cursore
// e qualche dettaglio dell'interfaccia. Ai lavori le due tinte lasciano il posto a quelle del progetto,
// prese dalla sua copertina (coverColors.ts). Le tinte vivono nel CSS (--c1, --c2), la scena le legge da lì.

import type { Vec3 } from './math';

/** Vermiglio e oltremare: i valori di riserva se il CSS non risponde. */
const FALLBACK: Vec3[] = [
  [1, 0.357, 0.227],
  [0.345, 0.408, 1],
];

/**
 * La tinta di ogni capitolo, come indice: 0 apertura, 1 polvere, 2 lavori, 3 metodo, 4 chi sono, 5 contatti.
 * Ai lavori vale solo per "Il tuo progetto" e per le copertine senza colori vivi.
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
  about: 0,
  contact: 0,
};

export const readAccents = (): Vec3[] => {
  const css = getComputedStyle(document.documentElement);
  return FALLBACK.map((fb, i) => {
    const hex = css.getPropertyValue(`--c${i + 1}`).trim().replace('#', '');
    if (!/^[0-9a-f]{6}$/i.test(hex)) return fb;
    return [0, 2, 4].map((k) => parseInt(hex.slice(k, k + 2), 16) / 255) as Vec3;
  });
};
