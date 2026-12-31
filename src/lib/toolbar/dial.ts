// Le misure della ghiera. È un cilindro visto di fronte: giù porta tacche e parole, alzata porta anche le copertine.

import { clamp } from '@/lib/scene/math';

export interface Dial {
  /** altezza della barra, la stessa di barHeight() in lib/scene/journey.ts */
  h: number;
  /** larghezza della copertina con il play */
  pic: number;
  /** dove comincia la ghiera, quanto è larga, dove sta il suo centro */
  x0: number;
  w: number;
  cx: number;
  /** il corpo della parola al centro e quello delle altre, in pixel */
  big: number;
  small: number;
  /** il giro delle parole: raggio, e angolo fra una e l'altra */
  r: number;
  turn: number;
  /** quanto può essere girata una parola prima di sparire */
  edge: number;
  /** i pixel fra due tappe, a barra giù e alzata */
  pitch: number;
  wide: number;
  /** il raggio del cilindro delle copertine, il loro lato, e di quanto sale la barra per mostrarle */
  far: number;
  side: number;
  rise: number;
  /** le tacche: da dove partono e quanto sono lunghe */
  top: number;
  long: number;
}

/** `sheet` è la larghezza del foglio della call: sul telefono la ghiera prende quello che resta. */
export const dialOf = (W: number, tall: boolean, short: boolean, sheet: number): Dial => {
  const h = tall ? 66 : short ? 50 : 78, pic = tall && W < 380 ? 52 : h;
  const x0 = tall ? pic : W / 2 - Math.min(W * 0.265, 420), w = tall ? W - sheet - pic : (W / 2 - x0) * 2;
  const big = tall ? clamp(w / 12.6, 16, 20.5) : short ? 20 : 28, side = tall ? 80 : short ? 54 : 98;
  return {
    h, pic, x0, w, cx: x0 + w / 2, big, small: big * (tall ? 0.82 : 0.66),
    r: tall ? w * 0.53 : w * 0.47, turn: tall ? 0.72 : 0.5, edge: tall ? 0.36 : 0.2,
    pitch: tall || short ? 34 : 46, wide: tall ? 86 : short ? 76 : 114,
    far: tall ? 200 : short ? 330 : Math.min(640, W * 0.42), side, rise: side + (short ? 38 : tall ? 46 : 54),
    top: short ? 6 : tall ? 10 : 12, long: short ? 9 : 14,
  };
};

/** Quante voci mancano per arrivare a `to`, girando dalla parte più corta: dall'ultima alla prima è uno scatto solo. */
export const shortWay = (from: number, to: number, n: number): number => {
  const d = (((to - from) % n) + n) % n;
  return d > n / 2 ? d - n : d;
};

/** Oltre i due capi la ghiera fa resistenza, come una vera a fine corsa. */
export const withStops = (x: number, end: number): number => (x < 0 ? x * 0.25 : x > end ? end + (x - end) * 0.25 : x);
