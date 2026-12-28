// Quando e quanto le onde scolpiscono la nebulosa. Logica pura, fuori dal motore: dipende solo
// da dove si è nel viaggio, da quanto si sta fermi e dal tempo.
//
// La regia, sezione per sezione:
// - apertura: la sfera è liscia. Dal primo scroll le onde crescono fino a strapparla:
//   l'esplosione parziale della nube nasce dalle onde, non arriva da sola;
// - polvere e "Il tuo progetto qui": un filo d'onda;
// - metodo: liscio, tranne il cubo (costruisco, poi aggiustiamo), che resta increspato sempre.
//   Le altre forme del metodo sono geometrie nette: le onde le confondevano, anche in idle;
// - chi sono: liscio, le onde tornano solo in idle;
// - contatti: due battiti ravvicinati e morbidi, poi silenzio; le onde rispondono appena, come acqua che si posa.

import { ss, clamp } from './math';
import type { Timeline, Weights } from './journey';

/**
 * La pulsazione: due battiti ravvicinati e morbidi, poi un lungo silenzio prima della coppia dopo.
 * È il cuore dei film, sentito da lontano: il silenzio fra le coppie è ciò che lo rende calmo,
 * e la forma a campana toglie lo scatto che prima lo rendeva ansiogeno.
 */
const PERIOD = 3.4;
/** Dove cadono i due battiti, in frazione del periodo: circa mezzo secondo fra l'uno e l'altro. */
const LUB = 0.1;
const DUB = 0.24;
/** Larghezza di ogni battito: abbastanza ampia da non avere spigoli. */
const SOFT = 0.055;
/** Dopo l'arrivo sui contatti la scena resta ferma un attimo prima del primo colpo. */
export const HEART_WAIT = 1.6;

/** Una campana: sale e scende senza spigoli. */
const bell = (x: number, c: number, w: number): number => Math.exp(-(((x - c) / w) ** 2));
/** La coppia di battiti in un istante (0–1): il primo pieno, il secondo poco più lieve; poi silenzio. */
const pulse = (u: number): number => Math.min(1, bell(u, LUB, SOFT) + 0.8 * bell(u, DUB, SOFT * 1.15));

/**
 * La pulsazione della sfera. `t` è il tempo da quando si è svegliata: sotto zero tace, poi i primi
 * colpi crescono piano. `beat` è l'ampiezza (0–1); `echo` è lo stesso colpo un po' in ritardo,
 * per le onde, che così rispondono alla sfera invece di scattare insieme a lei.
 */
export const heartbeat = (t: number): { beat: number; echo: number } => {
  if (t < 0) return { beat: 0, echo: 0 };
  const k = ss(0, 2.5 * PERIOD, t);
  const u = (t % PERIOD) / PERIOD;
  return { beat: k * pulse(u), echo: k * pulse((u + 0.9) % 1) };
};

export interface RippleIn {
  T: number;
  tl: Timeline;
  w: Weights;
  /** 0 mentre si scorre, 1 da fermi da qualche istante */
  still: number;
  /** 0–1: l'idle lungo, dopo IDLE_MS senza toccare niente */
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
  // il cubo resta increspato, ma leggero: a piena ampiezza le creste si mangiavano gli spigoli
  const cubo = 0.4 * g('s2');
  // un filo di fondo più l'onda di ritorno del battito; in idle entrambi crescono, senza mai saturare,
  // altrimenti il contraccolpo non si distingue più dal fondo
  const contatti = g('contact') * (0.18 + 0.16 * echo + idle * (0.16 + 0.08 * echo)) * (0.55 + 0.45 * still);
  // in idle le onde tornano su chi sono, che da sveglio resta liscio. Piano: a piena ampiezza spezzavano gli anelli,
  // e le città restavano in orbita sul vuoto
  const dopo = 0.3 * g('about');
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
