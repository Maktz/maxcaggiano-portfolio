// Gli effetti: una catena sola, sempre accesa, che scivola dalle misure di un luogo a quelle del prossimo (score.ts).
// Il fondo la attraversa tutta; quello che sta sotto le mani passa asciutto e manda soltanto una copia al coro e all'eco,
// altrimenti un clic arriverebbe in ritardo.

import { kitOf } from './nodes';
import type { Fx } from './score';

const TAU = Math.PI * 2;
/** Quanto deve ondeggiare un ritardo, in secondi, perché la nota si sposti di `cents` centesimi di semitono ogni `every` secondi. */
const swing = (cents: number, every: number): number => (cents * every) / (1731 * TAU);
/** Il nastro a riposo, e quanto si allunga quando quello che si muove sullo schermo rallenta. */
const TAPE = { still: 0.014, drag: 0.12 };
/** Le due voci del coro: quanto dopo arrivano, da che parte, e quanto è più lento il loro ondeggiare. */
const SINGERS = [[0.019, -0.85, 1], [0.027, 0.85, 1.27]];

export interface Rack {
  /** dove entra il fondo */
  pad: AudioNode;
  /** dove esce il fondo, pronto per la stanza */
  padOut: AudioNode;
  /** la copia che va al coro e all'eco */
  send: AudioNode;
  /** l'ultimo passaggio, per tutto */
  last: AudioNode;
  set: (fx: Fx, s: number) => void;
  /**
   * A che passo va quello che si muove da solo: 1 è il suo, 0 è fermo. Rallentando il nastro si allunga e il fondo scende
   * di tono, come un disco frenato con un dito; trovato il passo nuovo la nota torna al suo posto, e resta tutto più lento.
   * `s` è in quanto tempo ci arriva.
   */
  pace: (v: number, s?: number) => void;
}

export const makeRack = (ctx: BaseAudioContext, wet: AudioNode, out: AudioNode): Rack => {
  const { gain, filter, side } = kitOf(ctx);
  /** Un'onda lenta che muove una manopola: `depth` è quanto, la frequenza la si cambia dopo. */
  const wave = (to: AudioParam, type: OscillatorType = 'sine') => {
    const o = ctx.createOscillator();
    const depth = gain(0, to);
    o.type = type;
    o.frequency.value = 0.2;
    if (type === 'sine') o.connect(depth);
    // il dente di sega scende di colpo: smussato appena, o si sentirebbe scattare
    else o.connect(filter('lowpass', 14, 0.7, depth));
    o.start();
    return { o, depth, hz: 0.2 };
  };

  // --- il fondo: nastro, tremolo, da un orecchio all'altro
  const padOut = gain(1);
  const pan = side(0, padOut);
  const trem = gain(1, pan);
  const tape = ctx.createDelay(0.5);
  tape.delayTime.value = TAPE.still;
  tape.connect(trem);
  const wow = wave(tape.delayTime);
  const beat = wave(trem.gain);
  const pump = wave(trem.gain, 'sawtooth');
  const drift = wave(pan.pan);

  // --- il coro: due voci un po' in ritardo, una per orecchio, che non stanno mai ferme
  const send = gain(1);
  const crowd = gain(0);
  send.connect(crowd);
  const singers = SINGERS.map(([late, at, slow]) => {
    const d = ctx.createDelay(0.1);
    d.delayTime.value = late;
    crowd.connect(d);
    d.connect(side(at, out));
    return { ...wave(d.delayTime), slow };
  });

  // --- l'eco, che rimbalza da una parte all'altra e a ogni giro perde un po' di luce
  const into = gain(0);
  send.connect(into);
  const [left, right] = [ctx.createDelay(1), ctx.createDelay(1)];
  const back = gain(0, left);
  into.connect(filter('highpass', 260, 0.7, left));
  left.connect(filter('lowpass', 2600, 0.7, right));
  right.connect(filter('lowpass', 2600, 0.7, back));
  left.connect(side(-0.6, out));
  right.connect(side(0.6, out));
  let time = 0;

  // --- la lama che attraversa lo spettro
  const last = filter('peaking', 860, 1.1, out);
  last.gain.value = 0;
  const blade = wave(last.detune);

  const wetness = wet instanceof GainNode ? wet.gain : null;
  const full = wetness?.value ?? 1;
  const all = [wow, beat, pump, drift, blade, ...singers];
  let step = 1;
  /** il ritmo di ogni onda segue il passo di quello che si muove */
  const turn = (w: { o: OscillatorNode }, hz: number, t: number, s: number) => w.o.frequency.setTargetAtTime(hz * step, t, s);

  return {
    pad: tape,
    padOut,
    send,
    last,
    set: ({ chorus = [0, 6, 5], trem: tr = [0, 2], pan: pn = [0, 7], echo = [0, 0, 0], wow: ww = [0, 3], sweep = [0, 8], room = 1, level = 1 }, seconds) => {
      const t = ctx.currentTime;
      const s = seconds / 3;
      const to = (p: AudioParam, v: number, k = s) => p.setTargetAtTime(v, t, k);
      const speed = (w: { hz: number; o: OscillatorNode }, hz: number) => { w.hz = hz; turn(w, hz, t, s); };
      to(padOut.gain, level);
      to(crowd.gain, chorus[0]);
      singers.forEach((w) => { speed(w, 1 / (chorus[2] * w.slow)); to(w.depth.gain, swing(chorus[1], chorus[2] * w.slow)); });
      const [deep, hz, kick] = tr;
      to(trem.gain, 1 - deep / 2);
      speed(beat, hz);
      speed(pump, hz);
      to(beat.depth.gain, kick ? 0 : deep / 2);
      to(pump.depth.gain, kick ? deep / 2 : 0);
      speed(drift, 1 / pn[1]);
      to(drift.depth.gain, pn[0]);
      speed(wow, 1 / ww[1]);
      to(wow.depth.gain, swing(ww[0], ww[1]));
      speed(blade, 1 / sweep[1]);
      to(last.gain, sweep[0]);
      to(blade.depth.gain, sweep[0] ? 1500 : 0);
      // la stanza trattiene la tonalità di prima: si fa da parte un momento, così la nuova entra pulita
      if (wetness) {
        if (seconds > 1) wetness.setTargetAtTime(full * room * 0.25, t, 0.07);
        wetness.setTargetAtTime(full * room, t + (seconds > 1 ? 1.2 : 0), 0.5);
      }
      // cambiare il tempo di un'eco che suona la fa fischiare: prima si svuota, poi si sposta, poi si riempie
      if (echo[0] !== time) {
        time = echo[0];
        to(into.gain, 0, 0.03);
        to(back.gain, 0, 0.05);
        if (time) {
          [left, right].forEach((d) => d.delayTime.setValueAtTime(time, t + 0.4));
          into.gain.setTargetAtTime(echo[2], t + 0.45, 0.2);
          back.gain.setTargetAtTime(echo[1], t + 0.45, 0.2);
        }
      } else { to(into.gain, echo[2]); to(back.gain, echo[1]); }
    },
    pace: (v, s = 0.06) => {
      const now = Math.max(0.3, Math.min(1, v));
      if (Math.abs(now - step) < 0.004) return;
      step = now;
      const t = ctx.currentTime;
      tape.delayTime.setTargetAtTime(TAPE.still + (1 - now) * TAPE.drag, t, s);
      all.forEach((w) => turn(w, w.hz, t, s));
    },
  };
};
