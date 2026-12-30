// Gli impulsi: onde di luce che corrono sulla superficie della sfera partendo da un punto,
// come un suono che si propaga. Le accendono le azioni: l'arrivo su una stazione, un clic,
// un progetto aperto, un tasto nel modulo. Non c'è luce che non risponda a qualcosa.
// Ogni onda ha la tinta del punto da cui parte: è il momento in cui il colore attraversa la polvere.

import type { Vec3 } from './math';

/** Quanti impulsi possono correre insieme: il più vecchio lascia il posto al nuovo. */
export const MAX_PULSES = 6;
/** Oltre quest'età, in secondi, l'onda ha fatto il giro della sfera e si è spenta. */
const LIFE = 3.2;
/**
 * Come corre l'anello di luce: `speed` in radianti al secondo, `fade` quanto svelto si spegne.
 * Lo shader lo disegna e il suono lo segue con gli stessi numeri: cambiandoli qui restano insieme.
 */
export const RING = { speed: 1.35, fade: 0.9 };

export class Pulses {
  private origin = new Float32Array(MAX_PULSES * 4);
  private k = new Float32Array(MAX_PULSES);
  private color = new Float32Array(MAX_PULSES * 3);
  private born = new Float64Array(MAX_PULSES).fill(-1e9);
  private next = 0;

  /** `now` in secondi; `k` è l'intensità, 1 per un arrivo; `c` la tinta dell'onda. */
  add(o: Vec3, k: number, now: number, c: Vec3): void {
    const i = this.next;
    this.next = (i + 1) % MAX_PULSES;
    this.origin.set(o, i * 4);
    this.color.set(c, i * 3);
    this.k[i] = k;
    this.born[i] = now;
  }

  /** Origine ed età di ogni impulso, nel formato degli uniform: un'età negativa è un posto vuoto. */
  at(now: number): { origin: Float32Array; k: Float32Array; color: Float32Array } {
    for (let i = 0; i < MAX_PULSES; i++) {
      const age = now - this.born[i];
      this.origin[i * 4 + 3] = age > LIFE ? -1 : age;
    }
    return { origin: this.origin, k: this.k, color: this.color };
  }
}
