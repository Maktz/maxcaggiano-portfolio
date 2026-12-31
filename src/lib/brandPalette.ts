// Il nome di un brand diventa due colori: lo stesso nome dà sempre gli stessi.
// Serve a "Spazio libero": mentre si scrive il foglio prende la tinta di quel nome, e poi la prendono la polvere e il metodo.

import type { Vec3 } from './scene/math';

const hash = (s: string): number => {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ (c.codePointAt(0) ?? 0), 16777619);
  return h >>> 0;
};

const fromHue = (h: number, s: number, l: number): Vec3 => {
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  return [f(0), f(8), f(4)];
};

const keyOf = (name: string): string => name.trim().toLocaleLowerCase('it');

/** Quanto è chiaro un colore per l'occhio: la misura con cui si calcola il contrasto. */
const light = (c: Vec3): number => {
  const [r, g, b] = c.map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** Il crema del sito, lo stesso di --ink. */
const PAPER: Vec3 = [0.925, 0.894, 0.812];

/** La carta: la prima delle due tinte, schiarita finché ci si legge sopra in scuro. Un blu pieno sarebbe troppo buio. */
export const paperOf = (name: string): Vec3 | null => {
  const key = keyOf(name);
  if (!key) return null;
  const hue = hash(key) % 360;
  let l = 0.6, c = fromHue(hue, 0.86, l);
  while (light(c) < 0.36 && l < 0.9) c = fromHue(hue, 0.86, (l += 0.02));
  // un po' del crema del foglio: sembra inchiostro su quella carta, non lo schermo acceso
  return c.map((v, i) => v + (PAPER[i] - v) * 0.16) as Vec3;
};

/** Null finché non c'è niente di scritto: la nebulosa tiene i colori del sito. */
export const paletteOf = (name: string): [Vec3, Vec3] | null => {
  const key = keyOf(name);
  if (!key) return null;
  const h = hash(key);
  const hue = h % 360;
  // la seconda tinta sta lontana dalla prima, da un lato o dall'altro: vicine si confonderebbero nella polvere
  const turn = 80 + ((h >>> 9) % 200);
  return [fromHue(hue, 0.9, 0.6), fromHue((hue + turn) % 360, 0.85, 0.62)];
};
