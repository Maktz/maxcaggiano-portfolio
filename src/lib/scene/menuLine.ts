// La linea sopra il menu del telefono. Non misura lo scroll in generale: passa sotto ogni voce
// mentre si attraversa la sua sezione, così il menu dice anche a che punto del viaggio si è.
import { clamp } from './math';
import type { Timeline } from './journey';

/** Inizio e fine di ogni voce del menu, in schermate: lavori, metodo, chi sono, contatti. */
export const menuSpans = (tl: Timeline): [number, number][] => {
  const [, , workEnd, methodEnd, aboutEnd] = tl.transfers;
  return [[tl.workStart, workEnd], [tl.method(0), methodEnd], [tl.aboutStart, aboutEnd], [tl.contactStart, tl.total]];
};

/**
 * Fin dove arriva la linea, da 0 a 1. `words` sono i bordi di ogni voce sulla linea, da 0 a 1:
 * dentro una sezione la linea attraversa la parola, fra due sezioni copre lo spazio che le separa.
 */
export const menuLine = (T: number, spans: [number, number][], words: [number, number][]): number => {
  const pts: [number, number][] = [[0, 0]];
  spans.forEach(([a, b], i) => pts.push([a, clamp(words[i][0])], [b, clamp(words[i][1])]));
  for (let i = 1; i < pts.length; i++) {
    const [t0, x0] = pts[i - 1];
    const [t1, x1] = pts[i];
    if (T <= t1) return x0 + (x1 - x0) * clamp((T - t0) / Math.max(1e-6, t1 - t0));
  }
  return 1;
};
