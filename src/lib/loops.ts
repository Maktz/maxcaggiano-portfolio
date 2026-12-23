// Le anteprime dei video che girano da sole nelle schede: mute, brevi e leggere (meno di 1 MB l'una).
// Gli originali pesano fino a 320 MB: farli partire tutti insieme bloccherebbe la scheda appena aperta.

import { reducedMotion } from './motionPreference';

const saving = typeof navigator !== 'undefined' && (navigator as { connection?: { saveData?: boolean } }).connection?.saveData === true;

/** Falso per chi ha chiesto meno movimento o meno dati: resta la copertina, il video parte aprendolo. */
export const canLoop = !reducedMotion && !saving;

const tried = new WeakMap<HTMLVideoElement, number>();
const RETRY = 1500;

/**
 * Tiene in moto o in pausa un'anteprima. Si può chiamare a ogni fotogramma.
 * Il browser può rifiutare la partenza (iPhone in risparmio energetico): si riprova ogni tanto, e intanto si vede la copertina.
 */
export const runLoop = (v: HTMLVideoElement, on: boolean): void => {
  if (!on) {
    if (!v.paused) v.pause();
    return;
  }
  if (!v.paused) return;
  const now = performance.now();
  if (now - (tried.get(v) ?? -RETRY) < RETRY) return;
  tried.set(v, now);
  v.play().catch(() => {});
};
