// Il carillon: le note che brillano a ogni clic, e che si lasciano finire (scelto da Max il 30/12).

import { kitOf } from './nodes';
import { ROOT, spreadOf } from './score';

const TAU = Math.PI * 2;
/**
 * `parts` sono le voci di una lamella: altezza e forza rispetto alla prima, e in quanti secondi si spegne. `tick` è il dente
 * che la pizzica, `band` dove brilla, in hertz, `g` quanto forte.
 */
export const CHIME = {
  parts: [[1, 1, 0.3], [1.001, 0.4, 0.26], [2, 0.1, 0.14], [3, 0.06, 0.08], [6.27, 0.2, 0.03]],
  tick: 0.2, band: [1150, 3400], g: 0.1,
};
/**
 * Le lamelle si preparano una volta sola, ogni mezza ottava e in due versioni un po' diverse: da lì si ricavano tutte le altezze.
 * Suonarne una costa così una voce invece di cinque.
 */
const bladesOf = (ctx: BaseAudioContext): { hz: number; buffer: AudioBuffer }[] => {
  const { parts, tick, band: [lo, hi] } = CHIME;
  const sr = ctx.sampleRate;
  return Array.from({ length: Math.ceil(Math.log2(hi / lo) * 2) * 2 }, (_, i) => {
    const hz = lo * 2 ** (((i >> 1) + 1) / 2);
    // più una lamella è corta, più è acuta e più in fretta si spegne
    const quick = Math.sqrt(lo / hz);
    const b = ctx.createBuffer(1, Math.ceil(Math.max(...parts.map((p) => p[2])) * quick * 6.5 * sr), sr);
    const d = b.getChannelData(0);
    for (const [k, v, s] of parts) {
      const w = (TAU * hz * k * (1 + (Math.random() - 0.5) * 0.001)) / sr;
      if (w > 2.9) continue;
      // un seno che si spegne, fatto girare un passo alla volta: Math.sin a ogni campione costerebbe dieci volte tanto
      const fade = Math.exp(-1 / (s * quick * sr)), c = Math.cos(w) * fade, q = Math.sin(w) * fade;
      for (let n = 0, x = v, y = 0; n < d.length; n++) { d[n] += y; [x, y] = [x * c - y * q, x * q + y * c]; }
    }
    const touch = 0.0018 * sr;
    for (let n = 0; n < touch; n++) d[n] += tick * (Math.random() * 2 - 1) * (1 - n / touch);
    for (let n = 0; n < 24; n++) d[n] *= n / 24;
    return { hz, buffer: b };
  });
};
/** Le note dell'accordo, salite d'ottava fin dove il carillon brilla: così un clic è sempre intonato con il cielo. In hertz. */
export const ladderOf = (chord: number[]): number[] => spreadOf(chord, CHIME.band[0] / ROOT, CHIME.band[1] / ROOT).map((n) => n * ROOT);

export interface Chime {
  /** una nota; `far` la mette dietro la forma */
  glint: (t: number, hz: number, g: number, pan: number, far?: boolean) => void;
  /** una manciata di note che salgono, fitte all'inizio e poi sempre più rade. `at` è da che altezza partono (0–1) */
  sprinkle: (ladder: number[], o: { t: number; n: number; span: number; g: number; x: number; at?: number }) => void;
}

/** `out` è dove si sente, `also` dove ne va una copia: la stanza e l'eco del luogo. */
export const makeChime = (ctx: BaseAudioContext, out: AudioNode, also: [AudioNode, number][]): Chime => {
  const { gain, filter, side } = kitOf(ctx);
  // non passa dal velo, che lo spegnerebbe: asciutto, un'eco breve che rimbalza ai lati, e un filo di stanza
  const shine = gain(1, out);
  for (const [to, k] of also) shine.connect(gain(k, to));
  // sette posti da sinistra a destra, davanti e dietro la forma: le note ci si siedono invece di portarsi il loro
  const row = (to: AudioNode) => Array.from({ length: 7 }, (_, i) => side(i / 3 - 1, to));
  const front = row(shine);
  const behind = row(filter('lowpass', 3600, 0.5, shine));
  for (const [s, i] of [[0.137, 1], [0.211, 5]] as const) {
    const echo = ctx.createDelay(0.5);
    echo.delayTime.value = s;
    const thin = filter('highpass', 1400, 0.5, echo);
    shine.connect(gain(0.2, thin));
    echo.connect(gain(0.34, thin));
    echo.connect(side(i / 3 - 1, out));
  }
  const blades = bladesOf(ctx);
  const glint: Chime['glint'] = (t, hz, g, pan, far = false) => {
    const nearest = blades.findIndex((n) => n.hz >= hz * 0.999);
    const { hz: base, buffer } = blades[(nearest < 0 ? blades.length - 2 : nearest) + (Math.random() < 0.5 ? 0 : 1)];
    const s = ctx.createBufferSource();
    s.buffer = buffer;
    s.playbackRate.value = hz / base;
    const e = gain(g, (far ? behind : front)[Math.round((Math.max(-1, Math.min(1, pan)) + 1) * 3)]);
    s.connect(e);
    s.onended = () => e.disconnect();
    s.start(t);
  };
  return {
    glint,
    sprinkle: (ladder, { t, n, span, g, x, at = 0 }) => {
      const top = ladder.length - 1;
      for (let i = 0; i < n; i++) {
        const u = n > 1 ? i / (n - 1) : 0;
        const step = Math.round((at + (1 - at) * u) * top + (i ? Math.random() * 1.6 - 0.8 : 0));
        const late = i ? span * u ** 1.25 + (Math.random() - 0.5) * (span / n) * 0.7 : 0;
        glint(t + late, ladder[Math.max(0, Math.min(top, step))], g * Math.exp(-1.1 * u) * (i ? 0.55 + 0.45 * Math.random() : 1), x + (Math.random() - 0.5) * 1.3 * Math.sqrt(u));
      }
    },
  };
};
