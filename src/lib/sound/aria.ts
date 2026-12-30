// La voce del sito: il fiato dentro una canna lunghissima, più soffio che nota (scelta da Max il 30/12).
// Un accordo lontano resta acceso, pianissimo; i gesti non hanno attacco, lo aprono, lo spostano, lo richiudono.
// Tutto calcolato dal browser: nessun file da scaricare. Questo modulo si carica solo quando il suono si accende.

const TAU = Math.PI * 2;
/** Il Mi più grave della chitarra: tutte le altre note ne sono rapporti interi, così si fondono senza battere. */
const ROOT = 82.41;

const HOME = [1, 3 / 2, 9 / 4, 5 / 2, 15 / 4];
/** Un accordo per progetto, tutti parenti: ogni brand ha il suo universo, ma il cielo è lo stesso. */
const CHORDS = [
  [1, 3 / 2, 15 / 8, 9 / 4, 5],
  [4 / 3, 2, 5 / 2, 15 / 4, 5],
  [5 / 6, 5 / 4, 5 / 2, 3, 15 / 4],
  [9 / 8, 27 / 16, 9 / 4, 10 / 3, 9 / 2],
  [3 / 4, 3 / 2, 9 / 4, 45 / 16, 15 / 4],
  [1, 5 / 2, 10 / 3, 9 / 2, 5],
];
const chordOf = (i: number): number[] => (i < 0 ? HOME : CHORDS[i % CHORDS.length]);

/** Il velo davanti a tutto, in hertz: chiuso nella scena, aperto dentro un progetto, ancora più chiuso quando il sito riposa. */
const VEIL = { scene: 1900, sheet: 5200, idle: 1100 };

/** La stanza: sei secondi e mezzo di coda, che cresce prima di spegnersi e si scurisce strada facendo. */
const hall = (ctx: BaseAudioContext, s = 6.5): AudioBuffer => {
  const sr = ctx.sampleRate;
  const n = Math.floor(s * sr);
  const b = ctx.createBuffer(2, n, sr);
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c);
    let y = 0, z = 0, k = 0, g = 0;
    for (let i = 0; i < n; i++) {
      // i coefficienti cambiano piano: ricalcolarli a ogni campione fermerebbe la pagina per un decimo di secondo
      if (i % 64 === 0) {
        const t = i / sr;
        k = 1 - Math.exp((-TAU * (500 + 5200 * Math.exp(-t / 1.1))) / sr);
        g = Math.exp((-6.2 * t) / s) * (1 - Math.exp(-t / 0.09)) * Math.min(1, (s - t) / 0.6);
      }
      y += k * (Math.random() * 2 - 1 - y);
      z += k * (y - z);
      d[i] = z * g;
    }
  }
  return b;
};

const wind = (ctx: BaseAudioContext): AudioBuffer => {
  const b = ctx.createBuffer(1, ctx.sampleRate * 5, ctx.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return b;
};

interface ToneAt { t: number; up: number; g: number; hold?: number; down?: number; pan?: number }
interface SwellAt extends ToneAt { gap: number }
interface Tone { leave: (at: number, s: number) => void }

export interface Aria {
  /** si accende dov'è chi guarda: l'accordo è già quello del progetto davanti */
  start: (project: number) => void;
  stop: (s: number) => void;
  /** 1 pieno, più basso quando parla un video */
  level: (v: number, s?: number) => void;
  place: (project: number) => void;
  open: () => void;
  close: () => void;
  photo: () => void;
  city: (i: number) => void;
  call: () => void;
  beat: (v: number) => void;
  rest: (on: boolean) => void;
}

export const makeAria = (ctx: BaseAudioContext, out: AudioNode): Aria => {
  const gain = (v: number, to?: AudioNode | AudioParam) => {
    const g = ctx.createGain();
    g.gain.value = v;
    if (to instanceof AudioParam) g.connect(to);
    else if (to) g.connect(to);
    return g;
  };
  const filter = (type: BiquadFilterType, f: number, q: number, to?: AudioNode) => {
    const b = ctx.createBiquadFilter();
    b.type = type;
    b.frequency.value = f;
    b.Q.value = q;
    if (to) b.connect(to);
    return b;
  };
  // tanti gesti insieme si sommano: il limite li tiene bassi senza farlo sentire
  const guard = ctx.createDynamicsCompressor();
  guard.threshold.value = -10;
  guard.ratio.value = 4;
  guard.attack.value = 0.02;
  guard.release.value = 0.5;
  guard.connect(out);
  const master = gain(0, guard);
  // sotto i 70 Hz un portatile non suona, consuma soltanto
  const cut = filter('highpass', 70, 0.5, master);
  const room = ctx.createConvolver();
  room.buffer = hall(ctx);
  room.connect(gain(3.4, cut));
  const veil = filter('lowpass', VEIL.scene, 0.4, room);
  veil.connect(gain(0.28, cut));
  const breath = wind(ctx);

  const osc = (f: number, cents: number, to: AudioNode | AudioParam, t: number, end: number) => {
    const o = ctx.createOscillator();
    o.frequency.value = f;
    o.detune.value = cents;
    if (to instanceof AudioParam) o.connect(to);
    else o.connect(to);
    o.start(t);
    if (end) o.stop(end);
    return o;
  };
  const blow = (f: number, q: number, g: number, to: AudioNode, t: number, end: number) => {
    const s = ctx.createBufferSource();
    s.buffer = breath;
    s.loop = true;
    s.connect(filter('bandpass', f, q, gain(g, to)));
    s.start(t, Math.random() * 4);
    if (end) s.stop(end);
    return s;
  };

  /** Una nota che affiora: comincia subito, pianissimo, e arriva in `up` secondi. Senza `hold` resta finché non la si lascia. */
  const tone = (ratio: number, { t, up, hold, down = 2.4, g, pan = 0 }: ToneAt): Tone => {
    const side = ctx.createStereoPanner();
    side.pan.value = pan;
    side.connect(veil);
    const e = gain(0, side);
    const f = ROOT * ratio;
    const end = hold === undefined ? 0 : t + hold + down * 1.7;
    e.gain.setValueAtTime(0, t);
    e.gain.setTargetAtTime(g * 0.3, t, up / 3);
    if (hold !== undefined) e.gain.setTargetAtTime(0, t + hold, down / 4);
    const body = gain(0.3, e);
    const src: AudioScheduledSourceNode[] = [
      osc(f, -3, body, t, end), osc(f, 3.5, body, t, end), osc(f * 2, 2, gain(0.05, e), t, end),
      blow(f, 38, 5.5, e, t, end), blow(f * 2, 46, 3.4, e, t, end), blow(f * 3, 40, 1.3, e, t, end),
      // il fiato non è mai fermo: ogni nota respira con un tempo suo
      osc(0.09 + Math.random() * 0.1, 0, gain(0.1, body.gain), t, end),
    ];
    src[0].onended = () => side.disconnect();
    return {
      leave: (at, s) => {
        e.gain.cancelScheduledValues(at);
        e.gain.setTargetAtTime(0, at, s / 4);
        src.forEach((o) => o.stop(at + s * 1.7));
      },
    };
  };
  const side = (i: number, n: number) => (n < 2 ? 0 : (i / (n - 1) - 0.5) * 1.3 * (i % 2 ? 1 : -1));
  const swell = (notes: number[], o: SwellAt) =>
    notes.forEach((k, i) => tone(k, { ...o, t: o.t + i * o.gap, g: o.g * (k > 3 ? 0.55 : 1), pan: side(i, notes.length) }));

  let bed: Tone[] = [];
  let chord = HOME;
  let inside = false;
  let photos = 0;
  /** Il fondo cambia accordo in dissolvenza: il vecchio se ne va più piano di quanto arrivi il nuovo. */
  const lay = (c: number[], t: number, up: number) => {
    bed.forEach((n) => n.leave(t, 4));
    bed = c.slice(0, 4).map((k, i) => tone(k, { t, up, g: 0.045, pan: side(i, 4) }));
    chord = c;
  };
  const lift = (hz: number, s: number) => veil.frequency.setTargetAtTime(hz, ctx.currentTime, s);

  return {
    start: (project) => {
      const t = ctx.currentTime;
      master.gain.cancelScheduledValues(t);
      master.gain.setTargetAtTime(1, t, 0.3);
      lay(chordOf(project), t, 2.4);
      swell(chord, { t, up: 2, hold: 1.7, down: 3.4, g: 0.06, gap: 0.22 });
    },
    stop: (s) => {
      const t = ctx.currentTime;
      master.gain.cancelScheduledValues(t);
      master.gain.setTargetAtTime(0, t, s / 4);
      bed.forEach((n) => n.leave(t, s));
      bed = [];
    },
    level: (v, s = 0.5) => {
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setTargetAtTime(v, ctx.currentTime, s);
    },
    place: (project) => {
      const c = chordOf(project);
      if (c === chord) return;
      const t = ctx.currentTime;
      lay(c, t, 2.4);
      // fuori dai lavori l'armonia torna a casa senza farsi notare
      if (project >= 0) swell(c.slice(1), { t, up: 0.8, hold: 0.7, down: 3, g: 0.12, gap: 0.09 });
    },
    open: () => {
      inside = true;
      lift(VEIL.sheet, 0.5);
      swell(chord.slice(2).map((k) => k * 2), { t: ctx.currentTime, up: 1, hold: 0.8, down: 3.2, g: 0.1, gap: 0.12 });
    },
    close: () => {
      inside = false;
      lift(VEIL.scene, 0.7);
      swell(chord.slice(0, 3).reverse(), { t: ctx.currentTime, up: 0.8, hold: 0.5, down: 2.6, g: 0.1, gap: 0.12 });
    },
    photo: () => {
      const i = photos++ % 3;
      tone(chord[2 + i] * 2, { t: ctx.currentTime, up: 0.45, hold: 0.25, down: 2, g: 0.1, pan: [-0.5, 0.4, 0][i] });
    },
    city: (i) => {
      const t = ctx.currentTime;
      const k = [5, 6, 15 / 2][i % 3];
      const pan = [0.7, -0.7, 0.2][i % 3];
      tone(k, { t, up: 0.6, hold: 0.4, down: 3.2, g: 0.17, pan });
      tone(k * 2, { t: t + 0.25, up: 0.9, hold: 0.3, down: 3, g: 0.05, pan: -pan });
    },
    // un accordo che resta sospeso e poi torna a casa
    call: () => {
      const t = ctx.currentTime;
      swell([9 / 8, 3 / 2, 2, 10 / 3], { t, up: 0.6, hold: 0.7, down: 1.8, g: 0.09, gap: 0.05 });
      swell([...HOME, 5], { t: t + 1, up: 1.1, hold: 1.2, down: 4.2, g: 0.075, gap: 0.09 });
    },
    // il colpo della sfera ai contatti: le armoniche servono alle casse piccole, che la nota grave non la danno
    beat: (v) => {
      const t = ctx.currentTime;
      const e = gain(0, veil);
      const end = t + 2.6;
      const low = osc(ROOT, 0, e, t, end);
      osc(ROOT * 2, 0, gain(0.7, e), t, end);
      osc(ROOT * 3, 0, gain(0.2, e), t, end);
      e.gain.setValueAtTime(0, t);
      e.gain.setTargetAtTime(0.024 * v, t, 0.07);
      e.gain.setTargetAtTime(0, t + 0.16, 0.22);
      low.onended = () => e.disconnect();
    },
    rest: (on) => { if (!inside) lift(on ? VEIL.idle : VEIL.scene, on ? 1.6 : 0.5); },
  };
};
