// Le tappe del percorso, come si leggono nella barra in basso: una per ogni punto in cui la pagina si ferma (snapStops).

import { clamp } from './math';

export interface Step {
  /** il nome della tappa: compare al passaggio del mouse */
  name: string;
  /** dove si è: il capitolo e, se ha più tappe, a quale */
  tag: string;
  /** la prima di un capitolo: nella barra il suo granello è più grande */
  first: boolean;
}

/** Le tappe nell'ordine di snapStops: apertura, polvere, lavori, metodo, chi sono, contatti. */
export const stepsOf = (works: string[], method: string[]): Step[] => {
  const run = (label: string, names: string[]): Step[] => names.map((name, i) => ({ name, tag: `${label} ${i + 1}/${names.length}`, first: i === 0 }));
  return [
    { name: 'Ogni brand merita il suo universo', tag: 'Inizio', first: true },
    { name: "Un'idea all'inizio è polvere", tag: 'La polvere', first: false },
    ...run('Lavori', works),
    ...run('Metodo', method),
    { name: 'Progetto brand dal 2017', tag: 'Chi sono', first: true },
    { name: 'Avvia un progetto', tag: 'Contatti', first: true },
  ];
};

/**
 * Dove si trova la pagina sulla barra, da 0 a 1. Le tappe sono a distanza uguale anche se nello scroll non lo sono:
 * sulla barra conta quanti passi mancano, non quanti pixel.
 */
export const routeLine = (T: number, stops: number[]): number => {
  const n = stops.length - 1;
  if (n < 1) return 0;
  for (let i = 1; i <= n; i++) {
    if (T <= stops[i]) return clamp((i - 1 + clamp((T - stops[i - 1]) / Math.max(1e-6, stops[i] - stops[i - 1]))) / n);
  }
  return 1;
};
