// Le tappe del percorso, come si leggono nella barra in basso: una per ogni punto in cui la pagina si ferma (snapStops).

import { clamp } from './math';
import type { Chapter, Stop } from '../toolbar/places';

export interface Step extends Stop {
  /** il capitolo a cui appartiene, contando da zero */
  chapter: number;
}

/** I nomi come si dicono a voce: interi, nella barra, si tagliavano a metà. Un lavoro nuovo tiene il suo titolo. */
const SHORT: Record<string, string> = {
  'Life Design Festival': 'LIFE', 'Potenza Basilicata Pride': 'Pride', 'BASIC Records': 'BASIC', 'Dido adv': 'Dido',
  'Tutti i lavori': 'Tutti', 'Il tuo progetto qui': 'Il tuo',
  'Mappo il territorio': 'Mappa', 'Fisso la rotta': 'Rotta', 'Costruisco poi aggiustiamo': 'Costruzione', 'Atterriamo e misuriamo': 'Misura',
  'Nasco fotografo': 'Foto', 'Scolpisco il territorio': 'Territorio', 'Progetto brand dal 2017': 'Brand', 'Davanti a un microfono': 'Interviste', 'Davanti a una platea': 'Talk',
};

const CHAPTERS = ['Inizio', 'Lavori', 'Metodo', 'Chi sono', 'Contatti'];

/** Le tappe nell'ordine di snapStops: apertura, polvere, lavori, metodo, le cinque di chi sono, contatti. */
export const stepsOf = (works: string[], method: string[]): Step[] => {
  const run = (chapter: number, names: string[]): Step[] => names.map((name) => ({ name, short: SHORT[name] ?? name, chapter }));
  return [
    { name: 'Ogni brand merita il suo universo', short: 'Universo', chapter: 0 },
    { name: "Un'idea all'inizio è polvere, il metodo le dà forma", short: 'Polvere', chapter: 0 },
    ...run(1, works),
    ...run(2, method),
    ...run(3, ['Nasco fotografo', 'Scolpisco il territorio', 'Progetto brand dal 2017', 'Davanti a un microfono', 'Davanti a una platea']),
    { name: 'Avvia un progetto', short: 'Contatti', chapter: 4 },
  ];
};

/** I capitoli della barra. Il CV è una pagina sua: sta prima dei contatti, che chiudono sempre. */
export const chaptersOf = (steps: Step[]): Chapter[] => {
  const list: Chapter[] = CHAPTERS.map((label, c) => ({ label, stops: steps.filter((s) => s.chapter === c) }));
  list.splice(CHAPTERS.length - 1, 0, { label: 'CV', href: '/cv', stops: [] });
  return list;
};

/** A che punto del percorso si è: 2,5 è a metà fra la terza e la quarta tappa. `T` e le tappe sono in schermate. */
export const alongStops = (T: number, stops: number[]): number => {
  let a = 0;
  while (a < stops.length - 2 && T > stops[a + 1]) a++;
  return clamp(a + (T - stops[a]) / (stops[a + 1] - stops[a]), 0, stops.length - 1);
};

/** La tappa più vicina, con le stesse misure. */
export const nearestStop = (T: number, stops: number[]): number =>
  stops.reduce((a, s, i) => (Math.abs(s - T) < Math.abs(stops[a] - T) ? i : a), 0);
