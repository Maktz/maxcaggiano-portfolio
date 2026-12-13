// Quando e quanto le onde scolpiscono la nebulosa. Logica pura, fuori dal motore: dipende solo
// da dove si è nel viaggio, da quanto si sta fermi e dal tempo.
//
// La regia, sezione per sezione:
// - apertura: la sfera è liscia. Dal primo scroll le onde crescono fino a strapparla:
//   l'esplosione parziale della nube nasce dalle onde, non arriva da sola;
// - polvere e lavori: un filo d'onda, le copertine vanno lette;
// - metodo: liscio, tranne il cubo (costruisco, poi aggiustiamo), che resta increspato sempre.
//   Le altre forme del metodo sono geometrie nette: le onde le confondevano, anche in idle;
// - chi sono: liscio, le onde tornano solo in idle;
// - contatti: un battito di cuore, e le onde sono il suo contraccolpo.

import { ss, clamp } from './math';
import type { Timeline, Weights } from './journey';

/** Battiti al minuto del cuore ai contatti: un cuore a riposo, non in ansia. */
const BPM = 62;

/** Una campana: sale e scende senza spigoli. Il colpo secco di prima sembrava un sussulto, non un cuore. */
const bell = (x: number, c: number, w: number): number => Math.exp(-(((x - c) / w) ** 2));

/**
 * Il battito: il primo colpo pieno, il secondo più debole subito dopo (il doppio tono del cuore).
 * `beat` è la contrazione (0–1), `echo` l'onda di ritorno che arriva un attimo dopo e dura di più,
 * `n` il numero del battito, per sincronizzare gli impulsi di luce.
 */
export const heartbeat = (t: number): { beat: number; echo: number; n: number } => {
  const period = 60 / BPM;
  const p = ((t % period) + period) % period;
  const beat = Math.min(1, bell(p, 0.2, 0.13) + 0.45 * bell(p, 0.46, 0.14));
  const echo = bell(p, 0.55, 0.24);
  return { beat, echo, n: Math.floor(t / period) };
};

export interface RippleIn {
  T: number;
  tl: Timeline;
  w: Weights;
  /** 0 mentre si scorre, 1 da fermi da qualche istante */
  still: number;
  /** 0–1: l'idle lungo, dopo sette secondi senza toccare niente */
  idle: number;
  /** quanto la camera è in viaggio fra due sezioni (moveAt) */
  move: number;
  /** l'onda di ritorno del battito, da heartbeat() */
  echo: number;
}

/**
 * Ampiezza delle onde. Oltre 1 la luce è già satura ma la forma continua a gonfiarsi:
 * è quello che serve nell'apertura, dove le onde devono rompere la sfera.
 */
export const rippleAt = ({ T, tl, w, still, idle, move, echo }: RippleIn): number => {
  const [heroEnd, manEnd] = tl.transfers;
  const manStart = heroEnd + (tl.workStart - manEnd);
  const g = (id: string) => w[id] ?? 0;

  // apertura → polvere: crescono dal primo scroll, al culmine la sfera si apre in nube (burstAt), poi si posano
  if (T < manEnd) {
    const grow = ss(0.004, manStart * 0.6, T);
    const open = burstAt(T, tl);
    return grow * grow * 2.1 * (1 - open) + 0.15 * open * g('man');
  }

  const lavori = 0.15 * (g('man') + g('work')) * (1 - 0.5 * move);
  const cubo = g('s2');
  // un filo di fondo più l'onda di ritorno del battito; in idle entrambi crescono, senza mai saturare,
  // altrimenti il contraccolpo non si distingue più dal fondo
  const contatti = g('contact') * (0.22 + 0.45 * echo + idle * (0.2 + 0.13 * echo)) * (0.55 + 0.45 * still);
  // in idle le onde tornano su chi sono, che da sveglio resta liscio
  const dopo = g('about');
  // tetto a 1: oltre, le onde strappano la forma, e quello resta un gesto solo dell'apertura
  return Math.min(1, Math.max(lavori + cubo + contatti, 0.8 * idle * dopo));
};

/**
 * Quanto la sfera dell'apertura si è già aperta in nube: parte quando le onde sono al culmine
 * e finisce mentre arriva "Un'idea all'inizio è polvere". Oltre, la nube è quella della polvere.
 */
export const burstAt = (T: number, tl: Timeline): number => {
  const [heroEnd, manEnd] = tl.transfers;
  const manStart = heroEnd + (tl.workStart - manEnd);
  return T < manEnd ? ss(manStart * 0.55, manStart, T) : 0;
};

/** Quiete: sale piano quando lo scroll si ferma, scende subito quando riparte. */
export const stillStep = (still: number, moving: boolean, dt: number): number =>
  clamp(still + ((moving ? 0 : 1) - still) * (1 - Math.exp(-dt * (moving ? 7 : 1.3))));
