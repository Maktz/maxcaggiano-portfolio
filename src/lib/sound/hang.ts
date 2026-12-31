// L'hang: un tamburo d'acciaio intonato, che si suona con le dita. È la voce del ritmo, e sta solo dove qualcosa scatta,
// gira o si conta: la ghiera, le cifre, le lettere di un nome, le cime della carta. I clic restano del carillon.

import { kitOf } from './nodes';

const TAU = Math.PI * 2;
/** Le voci di una nota: altezza e forza rispetto alla prima, e in quanti secondi si spegne. Dentro ogni nota ci sono la sua ottava e la sua quinta, accordate a martello. */
const PARTS = [[1, 1, 0.44], [1.0012, 0.2, 0.62], [2, 0.4, 0.3], [2.003, 0.14, 0.36], [3, 0.2, 0.15], [4.16, 0.04, 0.03]];
const FIFTH = 4;
/** Quanto dura una nota nella memoria, e a che velocità è scritta: sopra i dieci chilohertz un hang non ha niente da dire. */
const LONG = 2.6;
const RATE = 22050;
/** Se ne prepara una ogni tre semitoni, la prima volta che serve: da lì alle altre altezze ci si arriva girandola un po' più svelta. */
const GRID = 3;

export interface Hit {
  t: number;
  hz: number;
  g: number;
  pan?: number;
  /** la quinta sopra la nota è nella scala; se non c'è si toglie dal metallo, o stonerebbe da sola */
  fifth: boolean;
  /** senza il colpo del dito, solo il metallo che risuona: per quando la nota arriva da lontano */
  soft?: boolean;
}

export interface Hang {
  hit: (h: Hit) => void;
  /** prepara la nota prima che serva: scriverla costa un paio di millesimi, e otto insieme farebbero inciampare un telefono */
  warm: (hz: number, fifth: boolean) => void;
}

const cellOf = (hz: number): number => Math.round((12 * Math.log2(hz / 100)) / GRID);

export const makeHang = (ctx: BaseAudioContext, near: AudioNode, far: AudioNode): Hang => {
  const { gain, side } = kitOf(ctx);
  const made = new Map<number, AudioBuffer>();
  const noteOf = (cell: number, fifth: boolean): AudioBuffer => {
    const key = cell * 2 + Number(fifth);
    const old = made.get(key);
    if (old) return old;
    const hz = 100 * 2 ** ((cell * GRID) / 12);
    // le note acute sono pezzi di metallo più piccoli, e si spengono prima
    const quick = Math.min(1.15, (220 / hz) ** 0.35);
    const b = ctx.createBuffer(1, Math.ceil(LONG * RATE), RATE);
    const d = b.getChannelData(0);
    PARTS.forEach(([k, v, s], p) => {
      if (p === FIFTH && !fifth) return;
      const w = (TAU * hz * k) / RATE;
      const fade = Math.exp(-1 / (s * quick * RATE)), c = Math.cos(w) * fade, q = Math.sin(w) * fade;
      for (let n = 0, x = v / 1.9, y = 0; n < d.length; n++) { d[n] += y; [x, y] = [x * c - y * q, x * q + y * c]; }
    });
    // il polpastrello: un soffio di pochi millesimi, scuro
    const touch = 0.007 * RATE;
    for (let n = 0, y = 0; n < touch; n++) { y += 0.3 * (Math.random() * 2 - 1 - y); d[n] += 0.5 * y * (1 - n / touch); }
    for (let n = 0; n < 24; n++) d[n] *= n / 24;
    // gli ultimi istanti scendono a zero: tagliata, la nota farebbe uno scatto
    const end = Math.floor(0.12 * RATE);
    for (let n = 0; n < end; n++) d[d.length - 1 - n] *= n / end;
    made.set(key, b);
    return b;
  };
  const hit = ({ t, hz, g, pan = 0, fifth, soft }: Hit) => {
    const cell = cellOf(hz);
    const s = ctx.createBufferSource();
    s.buffer = noteOf(cell, fifth);
    s.playbackRate.value = hz / (100 * 2 ** ((cell * GRID) / 12));
    const p = side(pan, soft ? far : near);
    const e = gain(0, p);
    s.connect(e);
    e.gain.setValueAtTime(soft ? 0 : g, t);
    if (soft) e.gain.linearRampToValueAtTime(g, t + 0.03);
    s.onended = () => p.disconnect();
    s.start(t);
  };
  return { hit, warm: (hz, fifth) => { noteOf(cellOf(hz), fifth); } };
};
