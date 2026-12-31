// Il segnale: la voce a bit che si alterna al carillon (chiesta da Max il 31/12). Ogni luogo trasmette una lettera in codice
// Morse, la sua iniziale quando è un progetto: dallo stesso gesto arriva una volta una nota, una volta un messaggio.

import { kitOf } from './nodes';
import { ROOT, spreadOf } from './score';

/**
 * `dot` è quanto dura un punto, in secondi: la linea e le pause si contano da lì, come in ogni trasmissione. `band` è dove sta
 * la voce, in hertz: quella di una radio, che non ha né gravi né acuti. `g` quanto è forte.
 */
export const SIGNAL = { dot: 0.042, band: [480, 1500], g: 0.12 };

export interface Signal {
  /** una lettera: `code` è fatto di punti e linee, e le linee stanno su una nota più bassa */
  send: (code: string, chord: number[], o: { t: number; g: number; pan: number; pick: number }) => void;
  /** un bit solo, all'altezza che gli si dà, in hertz */
  bit: (t: number, hz: number, g: number, pan: number) => void;
}

export const makeSignal = (ctx: BaseAudioContext, out: AudioNode, hiss: AudioBuffer): Signal => {
  const { gain, filter, side } = kitOf(ctx);
  // solo ottave, una sull'altra: ha il ronzio di un'onda quadra, che però porta con sé anche quinte e terze, e in certe scale stonerebbero
  const wave = ctx.createPeriodicWave(new Float32Array(9), new Float32Array([0, 1, 0.55, 0, 0.36, 0, 0, 0, 0.22]));
  const radio = filter('bandpass', 1500, 0.55, out);
  /** Una nota accesa e spenta come un interruttore: due millesimi per salire, il minimo perché non schiocchi. */
  const key = (t: number, hz: number, s: number, to: AudioNode) => {
    const e = gain(0, to);
    e.gain.setValueAtTime(0, t);
    e.gain.linearRampToValueAtTime(1, t + 0.002);
    e.gain.setValueAtTime(1, t + s - 0.004);
    e.gain.linearRampToValueAtTime(0, t + s);
    const o = ctx.createOscillator();
    o.setPeriodicWave(wave);
    o.frequency.value = hz;
    o.connect(e);
    o.start(t);
    o.stop(t + s + 0.01);
    return o;
  };
  return {
    bit: (t, hz, g, pan) => {
      const seat = side(pan, radio);
      const e = gain(g, seat);
      key(t, hz, SIGNAL.dot, e).onended = () => seat.disconnect();
    },
    send: (code, chord, { t, g, pan, pick }) => {
      const notes = spreadOf(chord, SIGNAL.band[0] / ROOT, SIGNAL.band[1] / ROOT).map((n) => n * ROOT);
      if (!notes.length || !code) return;
      const high = notes[Math.max(0, notes.length - 1 - (pick % Math.max(1, notes.length - 1)))];
      const low = notes[Math.max(0, notes.indexOf(high) - 1)];
      const seat = side(pan, radio);
      const e = gain(g, seat);
      let at = t;
      for (const c of code) {
        const s = SIGNAL.dot * (c === '-' ? 3 : 1);
        key(at, c === '-' ? low : high, s, e);
        at += s + SIGNAL.dot;
      }
      // il canale aperto: un filo di fruscio, stretto attorno alla nota perché non diventi rumore
      const air = ctx.createBufferSource();
      air.buffer = hiss;
      air.loop = true;
      const open = gain(0, e);
      open.gain.setValueAtTime(0, t);
      open.gain.linearRampToValueAtTime(0.5, t + 0.01);
      open.gain.setValueAtTime(0.5, at);
      open.gain.linearRampToValueAtTime(0, at + 0.05);
      air.connect(filter('bandpass', high, 14, open));
      air.start(t, Math.random() * 4);
      air.stop(at + 0.06);
      air.onended = () => seat.disconnect();
    },
  };
};
