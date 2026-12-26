// Il passaggio fra il sito e la scheda di un progetto. Non è una finestra che copre la pagina: la grafica che si sta
// guardando si stacca dalla foto, si rimpicciolisce e diventa la prima scheda della sfera; le altre le sbocciano attorno.
// Chiudendo si percorre la stessa strada al contrario, e ci si ritrova dove si era.
//
// Lo leggono in tre, ognuno nel suo ciclo: la scena (la foto, photos.ts), la sfera (MediaSphere) e i reel del telefono.
// Per questo l'orologio è uno solo e sta qui.

import { clamp, ss } from './scene/math';

/** Un rettangolo sullo schermo, in pixel. */
export interface Rect { x: number; y: number; w: number; h: number }

/** Da dove si entra: la foto a tutto schermo, il reel, o un'immagine già nella pagina (la parete con tutti i lavori). */
export type Origin = { kind: 'photo' } | { kind: 'reel'; url?: string; skin?: string } | { kind: 'image'; rect: Rect; url: string } | null;

/** Quanto dura, in millisecondi. Si torna più svelti di come si entra: chi chiude ha già deciso dove andare. */
export const OPEN_MS = 860;
export const CLOSE_MS = 640;

/** Parte e si posa piano, svelto in mezzo. */
const glide = (x: number): number => { const t = clamp(x); return t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2; };
const settle = (x: number): number => 1 - (1 - clamp(x)) ** 3;

/** Quanto la grafica ha già percorso della sua strada verso la sfera. */
export const travelOf = (k: number): number => glide(k / 0.74);
/** Quando la scheda vera prende il posto della grafica in viaggio: stesso punto, stessa misura, quindi non si nota. */
export const handOf = (k: number): number => ss(0.62, 0.76, k);
/** Le schede sbocciano dal centro, prima quelle vicine alla grafica. `rank` va da 0 (davanti) a 1 (dietro). */
export const bloomOf = (k: number, rank: number): number => settle((k - 0.34 - rank * 0.2) / 0.46);
/** Quanto si è spento quello che c'era attorno. */
export const duskOf = (k: number): number => ss(0, 0.55, k);

export const lerpRect = (a: Rect, b: Rect, k: number): Rect => ({
  x: a.x + (b.x - a.x) * k,
  y: a.y + (b.y - a.y) * k,
  w: a.w + (b.w - a.w) * k,
  h: a.h + (b.h - a.h) * k,
});

class Passage {
  origin: Origin = null;
  /** l'immagine che si vede adesso nel reel, se viene dalla galleria: è quella che resta davanti nella sfera.
   *  `skin` è il file già caricato: la scheda lo usa finché non arriva il suo, così la grafica non sparisce a metà strada */
  face: { url?: string; skin?: string } = {};
  /** dove si posa la grafica: la prima scheda della sfera, davanti e al centro. Lo misura la sfera */
  to: Rect | null = null;
  private from = 0;
  private aim = 0;
  private t0 = 0;
  private dur = 1;

  /** 0 il sito, 1 la scheda aperta. */
  at(now: number): number {
    return this.from + (this.aim - this.from) * clamp((now - this.t0) / this.dur);
  }

  get moving(): boolean { return performance.now() - this.t0 < this.dur; }

  /** `still`: chi ha chiesto meno movimento arriva subito. */
  go(aim: 0 | 1, still = false): void {
    const now = performance.now();
    // chi richiude a metà strada torna da dov'è, senza salti
    this.from = this.at(now);
    this.aim = aim;
    this.t0 = now;
    this.dur = still ? 1 : Math.max(1, Math.abs(aim - this.from) * (aim ? OPEN_MS : CLOSE_MS));
  }
}

export const passage = new Passage();
