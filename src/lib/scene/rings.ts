// L'anello delle città, in "Progetto brand dal 2017": un pianeta di polvere con una fascia per ogni città
// in cui ho un brand. Il raggio dice quanto è lontana da Potenza, la polvere quanti brand ci sono.
// Qui solo la geometria: la usano lo shader, che mette i granelli, e il motore, che dice al DOM dove scrivere i nomi.

import type { City } from '@/data/cities';
import { clamp, ss, type Vec3 } from './math';

/** Quante fasce al massimo: lo shader ha un posto per ognuna. */
export const MAX_BANDS = 8;
/** Raggio del pianeta, in raggi della sfera, e quota di granelli che lo formano. */
export const PLANET = 0.45;
export const PLANET_SHARE = 0.4;
/** Quanto l'anello è inclinato verso chi guarda: di più dove è piccolo, perché i nomi hanno bisogno di altezza. */
export const tiltOf = (small: boolean): number => (small ? 0.56 : 0.38);
/** Quanto pende di lato. */
export const ROLL = 0.2;

export interface Band {
  r: number;
  /** mezza larghezza della fascia */
  w: number;
  /** fin dove arriva la sua quota di granelli, da 0 a 1 */
  to: number;
}

const INNER = 0.63;
const OUTER = 1.13;

/**
 * Metà della distanza la decide l'ordine e metà i chilometri: con i soli chilometri Tito starebbe
 * dentro Potenza, con il solo ordine Bologna sembrerebbe a un passo.
 */
export const bandsOf = (cities: City[]): Band[] => {
  const list = cities.slice(0, MAX_BANDS);
  const far = Math.max(1, ...list.map((c) => c.km));
  const all = list.reduce((n, c) => n + c.brands.length, 0);
  let to = 0;
  return list.map((c, i) => {
    const k = list.length > 1 ? 0.6 * (i / (list.length - 1)) + 0.4 * (c.km / far) : 0;
    // una fascia con un solo brand deve comunque vedersi: metà dei granelli si divide in parti uguali
    to += 0.5 * (c.brands.length / all) + 0.5 / list.length;
    // l'ultima fascia prende anche il resto degli arrotondamenti: un granello senza fascia finirebbe nel vuoto
    const end = i === list.length - 1 ? 1.01 : to;
    return { r: INNER + (OUTER - INNER) * k, w: 0.014 + 0.017 * Math.sqrt(c.brands.length), to: end };
  });
};

/** Un punto dell'anello negli assi della camera: x a destra, y in alto, z verso chi guarda. */
export const onRing = (r: number, a: number, tilt: number): Vec3 => {
  const x = Math.cos(a) * r;
  const z = Math.sin(a) * r;
  const y = -z * Math.sin(tilt);
  return [x * Math.cos(ROLL) - y * Math.sin(ROLL), x * Math.sin(ROLL) + y * Math.cos(ROLL), z * Math.cos(tilt)];
};

/** Il posto di un nome: l'angolo lungo la fascia, in radianti (0–π è il lato davanti), e da che parte si scrive. */
export interface Seat {
  a: number;
  left: boolean;
}

/**
 * La polvere scorre, i nomi stanno fermi: un'etichetta che gira non si legge e non si tocca.
 * I posti sono calcolati perché nessun pulsante finisca sopra un altro né sul pianeta: aggiungendo
 * una città vanno ricontrollati, soprattutto sul telefono.
 */
const WIDE: Seat[] = [
  { a: 0.4, left: false }, { a: 4, left: true }, { a: 3.2, left: true },
  { a: 2.3, left: true }, { a: 5.3, left: true }, { a: 5.4, left: false },
];
const SMALL: Seat[] = [
  { a: 3.9, left: true }, { a: 2.2, left: true }, { a: 0.3, left: false },
  { a: 1.7, left: false }, { a: 5.5, left: false }, { a: 5.1, left: true },
];
export const seatOf = (i: number, small: boolean): Seat => (small ? SMALL : WIDE)[i % WIDE.length];

/** Quanto è aperta la fascia `i` dopo `t` secondi dall'arrivo: escono dal pianeta una alla volta, da Potenza in fuori. */
export const openAt = (t: number, i: number): number => ss(0, 1.5, clamp(t - 0.35 - i * 0.28, 0, 1.5));
