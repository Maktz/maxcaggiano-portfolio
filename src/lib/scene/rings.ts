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

/**
 * Quanto corre un corpo a raggio 1, in radianti al secondo. Le orbite seguono Keplero: chi sta vicino al pianeta
 * gira più in fretta. Potenza fa un giro in meno di un minuto, Volketswil in due: piano, perché un nome
 * che si sposta deve restare leggibile e toccabile.
 */
export const SPEED = 0.06;
/** Il globo gira con la fascia più interna, nello stesso verso. */
export const GLOBE = 1 / INNER ** 1.5;
export const angleAt = (a0: number, r: number, orbit: number): number => a0 + orbit / r ** 1.5;

/** Quanto si vede un punto dell'anello: niente se è dietro al pianeta. La stessa regola dei granelli nello shader. */
export const seen = (p: Vec3): number => (p[2] >= 0 ? 1 : ss(PLANET * 0.97, PLANET * 1.05, Math.hypot(p[0], p[1])));

/** Dove si trova ogni città all'arrivo: 0 a destra, π/2 davanti, π a sinistra. Con il movimento ridotto restano qui. */
const WIDE = [0.4, 4, 3.2, 2.3, 5.4, 1.2];
const SMALL = [3.9, 2.2, 0.3, 1.5, 5.5, 4.75];
export const startOf = (i: number, small: boolean): number => (small ? SMALL : WIDE)[i % WIDE.length];

/** Una città sullo schermo: dove cade il suo punto, da che parte è il fuori dell'anello, quanto è vicina e quanto si vede. */
export interface Seat {
  x: number;
  y: number;
  /** verso l'esterno, in coordinate dello schermo (y in basso) */
  out: [number, number];
  /** 0 in fondo all'orbita, 1 davanti */
  near: number;
  open: number;
  seen: number;
}

const GAP = 14;
const RISE = 20;
/** Da centro a centro, in altezza: fra due nomi, e fra un nome e il punto di un'altra città. */
const ROW = 24;
const DOT = 16;

/**
 * Dove si scrive ogni nome rispetto al suo punto: sempre verso l'esterno, così gira attorno al punto senza mai saltare
 * da un lato all'altro. Se da quella parte lo spazio finisce, scivola sopra o sotto. Quando due città si incrociano
 * i nomi si fanno posto in altezza: le orbite hanno velocità diverse, quindi prima o poi si incrociano tutte.
 * `was` è dove stavano un attimo fa: chi era sopra resta sopra finché l'incrocio non è finito, senza andare avanti e indietro.
 */
export const placeNames = (seats: Seat[], widths: number[], room: { left: number; right: number; bottom: number }, was: number[][] = []): [number, number][] => {
  const free = seats.map((s, i): [number, number] => {
    const half = widths[i] / 2, hw = half + GAP;
    let [ux, uy] = s.out;
    const down = clamp(room.bottom - s.y, 0, RISE) / RISE;
    if (uy > down) { uy = down; ux = (ux < 0 ? -1 : 1) * Math.sqrt(1 - uy * uy); }
    const ox = clamp(ux * hw, Math.max(-hw, room.left + half - s.x), Math.min(hw, room.right - half - s.x));
    if (Math.abs(ox - ux * hw) > 0.5) uy = (uy < 0 || down < 1 ? -1 : 1) * Math.sqrt(Math.max(0, 1 - (ox / hw) ** 2));
    return [ox, uy * RISE];
  });
  const on = seats.map((s) => s.seen > 0.2);
  /** Allontana chi si copre, qualche giro alla volta. `calm`: alla fine nessuno si tocca più. */
  const solve = (keep: boolean): { at: [number, number][]; calm: boolean } => {
    const at = free.map(([x, y]): [number, number] => [x, y]);
    let calm = false;
    for (let pass = 0; pass < 8 && !calm; pass++) {
      calm = true;
      for (let i = 0; i < seats.length; i++) for (let j = 0; j < seats.length; j++) {
        if (i === j || !on[i] || !on[j]) continue;
        // chi era sopra resta sopra, se si sa dov'era
        const known = keep && was[i] && was[j];
        const cx = seats[i].x + at[i][0], gap = seats[i].y - seats[j].y;
        // il punto di un'altra città: si sposta il nome, il punto sta sulla sua orbita
        const py = gap + at[i][1];
        if (Math.abs(cx - seats[j].x) < widths[i] / 2 + 7 && Math.abs(py) < DOT - 0.5) {
          at[i][1] += ((known ? gap + was[i][1] : py) < 0 ? -DOT : DOT) - py;
          calm = false;
        }
        if (j < i) continue;
        const dy = gap + at[i][1] - at[j][1];
        if (Math.abs(cx - seats[j].x - at[j][0]) < (widths[i] + widths[j]) / 2 + 8 && Math.abs(dy) < ROW - 0.5) {
          const push = (((known ? gap + was[i][1] - was[j][1] : dy) < 0 ? -ROW : ROW) - dy) / 2;
          at[i][1] += push;
          at[j][1] -= push;
          calm = false;
        }
      }
    }
    return { at, calm };
  };
  // in un incrocio a tre l'ordine di prima può non bastare più: allora si riparte da quello naturale
  const kept = solve(true);
  return kept.calm ? kept.at : solve(false).at;
};

/** Quanto è aperta la fascia `i` dopo `t` secondi dall'arrivo: escono dal pianeta una alla volta, da Potenza in fuori. */
export const openAt = (t: number, i: number): number => ss(0, 1.5, clamp(t - 0.35 - i * 0.28, 0, 1.5));
