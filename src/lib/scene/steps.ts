// Le tappe del percorso, come si leggono nella barra in basso: una per ogni punto in cui la pagina si ferma (snapStops).

import { clamp } from './math';
import { slugOf } from '../projectPath';
import type { Chapter, Stop } from '../toolbar/places';

export interface Step extends Stop {
  /** il capitolo a cui appartiene, contando da zero */
  chapter: number;
}

/** I nomi come si dicono a voce: interi, nella barra, si tagliavano a metà. Un lavoro nuovo tiene il suo titolo. */
const SHORT: Record<string, string> = {
  'Life Design Festival': 'LIFE', 'Potenza Basilicata Pride': 'Pride', 'BASIC Records': 'BASIC', 'Dido adv': 'Dido',
  'Tutti i lavori': 'Tutti', 'Spazio libero, il tuo progetto': 'Il tuo',
  'Un’idea all’inizio è polvere, il metodo le dà forma': 'Polvere',
  'Capto i segnali': 'Segnali', 'Fisso la rotta': 'Rotta', 'Costruisco poi aggiustiamo': 'Costruzione', 'Atterriamo e misuriamo': 'Misura',
  'Nasco fotografo': 'Foto', 'Scolpisco il territorio': 'Territorio', 'Progetto brand dal 2017': 'Brand', 'Ne parlo in TV e nei podcast': 'Interviste', 'Entro in aula, salgo sul palco': 'Talk',
};

const CHAPTERS = ['Inizio', 'Lavori', 'Metodo', 'Chi sono', 'Contatti'];

/** Quanto resta ferma ogni schermata quando il sito va da solo, in secondi: un lavoro si guarda, una fase del metodo si legge. */
const STAY = [[3.6], [5.6], [6.4, 6.8], [7.2, 7.5, 8.5, 7.2, 6.5], [6]];

/** Le tappe che hanno la copertina ritagliata da scripts/covers.mjs. Un lavoro nuovo usa la sua, finché non la si rifà. */
const COVERED = new Set(['universo', 'polvere', 'life', 'pride', 'nucleo-sonoro', 'basic', 'dido', 'magnolia', 'tutti', 'il-tuo', 'segnali', 'rotta', 'costruzione', 'misura', 'foto', 'territorio', 'brand', 'interviste', 'talk', 'contatti']);
const coverOf = (short: string, own?: string | null): string => (COVERED.has(slugOf(short)) ? `/tappe/${slugOf(short)}.webp` : own ?? '');

/** Le tappe nell'ordine di snapStops: apertura, lavori, metodo a partire dalla polvere, le cinque di chi sono, contatti. */
export const stepsOf = (works: { title: string; cover?: string | null }[], method: string[]): Step[] => {
  const step = (chapter: number, name: string, short = SHORT[name] ?? name, own?: string | null): Step => ({ name, short, chapter, cover: coverOf(short, own) });
  return [
    step(0, 'Ogni brand merita il suo universo', 'Universo'),
    ...works.map((w) => step(1, w.title, undefined, w.cover)),
    ...['Un’idea all’inizio è polvere, il metodo le dà forma', ...method].map((name) => step(2, name)),
    ...['Nasco fotografo', 'Progetto brand dal 2017', 'Scolpisco il territorio', 'Ne parlo in TV e nei podcast', 'Entro in aula, salgo sul palco'].map((name) => step(3, name)),
    step(4, 'Avvia un progetto', 'Contatti'),
  ];
};

export const chaptersOf = (steps: Step[]): Chapter[] => CHAPTERS.map((label, c) => ({ label, stops: steps.filter((s) => s.chapter === c) }));

/** Dove suona ogni capitolo, nello spartito (lib/sound/score.ts). Nei lavori ogni progetto ha la sua tonalità. */
const PLACES = ['casa', '', 'metodo', 'io', 'contatti'];
/** Il luogo in cui suona la tappa `i`, e quale delle sue tappe è. */
export const spotAt = (steps: Step[], i: number, works: { title: string }[]): { place: string; step: number } => {
  const c = steps[i]?.chapter ?? 0, step = i - steps.findIndex((s) => s.chapter === c);
  if (c !== 1) return { place: PLACES[c], step };
  return { place: works[step] ? slugOf(works[step].title) : step === works.length ? 'tutti' : 'tuo', step: 0 };
};

/** Quanto resta ferma la tappa `i` quando il sito va da solo, in millisecondi. */
export const stayAt = (steps: Step[], i: number): number => {
  const c = steps[i]?.chapter ?? 0, row = STAY[c];
  return (row[i - steps.findIndex((s) => s.chapter === c)] ?? row[row.length - 1]) * 1000;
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
