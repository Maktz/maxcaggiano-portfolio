// Il nome di un brand diventa due colori: lo stesso nome dà sempre gli stessi.
// Serve a "Il tuo progetto qui": mentre si scrive, la nebulosa prende la tinta di quel nome.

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

/** Null finché non c'è niente di scritto: la nebulosa tiene i colori del sito. */
export const paletteOf = (name: string): [Vec3, Vec3] | null => {
  const key = name.trim().toLocaleLowerCase('it');
  if (!key) return null;
  const h = hash(key);
  const hue = h % 360;
  // la seconda tinta sta lontana dalla prima, da un lato o dall'altro: vicine si confonderebbero nella polvere
  const turn = 80 + ((h >>> 9) % 200);
  return [fromHue(hue, 0.9, 0.6), fromHue((hue + turn) % 360, 0.85, 0.62)];
};
