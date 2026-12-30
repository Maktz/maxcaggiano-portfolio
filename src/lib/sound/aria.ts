// La voce del sito: il fiato dentro una canna lunghissima, più soffio che nota (scelta da Max il 30/12).
// Un accordo lontano resta acceso, pianissimo, e serve solo da cielo. In primo piano ci sono le mani di chi visita:
// lo scroll e il mouse soffiano nella canna, i tasti e i tocchi sono note brevi, d'aria, che rispondono subito.
// Tutto calcolato dal browser: nessun file da scaricare. Questo modulo si carica solo quando il suono si accende.

import { RISE } from '@/lib/scene/land';
import { RING } from '@/lib/scene/pulses';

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
/** Le corde tese attraverso la forma, dalla più bassa alla più alta: le note dell'accordo su due ottave e mezzo, a distanze che non stridono. */
const STRINGS = 7;
const stringsOf = (chord: number[]): number[] => {
  const all = [1, 2, 4].flatMap((k) => chord.map((n) => n * k)).filter((n) => n >= 2 && n <= 10.1).sort((a, b) => a - b);
  const clear = all.reduce<number[]>((o, n) => (o.length && n / o[o.length - 1] < 1.09 ? o : [...o, n]), []);
  return Array.from({ length: STRINGS }, (_, i) => clear[Math.round((i * (clear.length - 1)) / (STRINGS - 1))]);
};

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

/** `near` porta la nota davanti: la stanza da sola la arrotonda tanto che sembra arrivare in ritardo */
interface ToneAt { t: number; up: number; g: number; hold?: number; down?: number; pan?: number; near?: number }
interface SwellAt extends ToneAt { gap: number }
interface Tone { leave: (at: number, s: number) => void }

export interface Aria {
  /** si accende dov'è chi guarda: l'accordo è già quello del progetto davanti */
  start: (project: number) => void;
  stop: (s: number) => void;
  /** 1 pieno, più basso quando parla un video */
  level: (v: number, s?: number) => void;
  place: (project: number) => void;
  /** la partenza verso una tappa: suona insieme al gesto, non all'arrivo */
  step: (i: number) => void;
  /** lo scroll: quanto corre (0–1) e verso dove */
  flow: (speed: number, forward: boolean) => void;
  /** il mouse o il dito: quanto corre, e dove sta sullo schermo (0–1) */
  stroke: (speed: number, x: number, y: number) => void;
  /** una nota breve sotto la mano: `at` sceglie quale, `g` quanto forte */
  note: (at: number, x: number, g: number) => void;
  press: (x: number, g?: number) => void;
  /** l'onda che parte da un punto della forma (−1–1 in larghezza e in altezza) e la attraversa; `side` è dove sta la forma, `k` quanto è forte */
  wave: (x: number, y: number, side: number, k: number) => void;
  /** la terra che si alza sotto il dito */
  mound: (x: number, side: number) => void;
  /** la pressione lunga sulla nebulosa, 0–1 */
  hold: (v: number) => void;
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
  // quello che sta sotto la mano passa quasi tutto da qui, asciutto, e lascia solo la coda nella stanza
  const near = gain(1, cut);
  near.connect(gain(0.35, room));
  // l'onda sulla forma ha ancora meno stanza: con tutta la coda il colpo arriverebbe un quarto di secondo dopo la luce
  const skin = gain(1.35, cut);
  skin.connect(gain(0.13, room));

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
  const tone = (ratio: number, { t, up, hold, down = 2.4, g, pan = 0, near: close = 0 }: ToneAt): Tone => {
    const side = ctx.createStereoPanner();
    side.pan.value = pan;
    side.connect(veil);
    if (close) side.connect(gain(close, near));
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

  /** Una nota breve, come un colpo di fiato in un flauto: arriva in due centesimi di secondo e si spegne da sola. */
  const puff = (ratio: number, g: number, pan: number, down = 0.9, to: AudioNode = near) => {
    const t = ctx.currentTime;
    const end = t + down * 1.8;
    const at = ctx.createStereoPanner();
    at.pan.value = pan;
    at.connect(to);
    const e = gain(0, at);
    e.gain.setValueAtTime(0, t);
    e.gain.linearRampToValueAtTime(g, t + 0.022);
    e.gain.setTargetAtTime(0, t + 0.04, down / 4);
    const f = ROOT * ratio;
    const body = osc(f, 0, gain(0.5, e), t, end);
    osc(f * 2, 3, gain(0.12, e), t, end);
    blow(f, 16, 3.2, e, t, end);
    blow(f * 2, 22, 1.8, e, t, end);
    // il soffio sulle labbra: è lui che fa sentire il gesto
    const lip = gain(0, at);
    lip.gain.setValueAtTime(0, t);
    lip.gain.linearRampToValueAtTime(g * 0.5, t + 0.012);
    lip.gain.setTargetAtTime(0, t + 0.02, 0.035);
    blow(Math.min(5200, f * 5), 1.1, 1, lip, t, t + 0.4);
    body.onended = () => { at.disconnect(); };
  };

  /** Un granello della stessa voce, più leggero, per quando ne serve una dozzina: `far` lo mette dietro la forma. */
  const grain = (t: number, ratio: number, g: number, pan: number, far: boolean, down: number) => {
    const end = t + down * 1.8;
    const at = ctx.createStereoPanner();
    at.pan.value = Math.max(-1, Math.min(1, pan));
    at.connect(skin);
    const e = gain(0, at);
    e.gain.setValueAtTime(0, t);
    e.gain.linearRampToValueAtTime(g, t + 0.018);
    e.gain.setTargetAtTime(0, t + 0.035, down / 4);
    const f = ROOT * ratio;
    const body = osc(f, 0, gain(0.5, e), t, end);
    if (!far) osc(f * 2, 3, gain(0.12, e), t, end);
    blow(f, 16, far ? 1.6 : 3.2, e, t, end);
    body.onended = () => { at.disconnect(); };
  };

  /** Un soffio che resta aperto e segue la mano: rumore largo per l'aria, e due canne accordate che cantano dentro. */
  const air = () => {
    const at = ctx.createStereoPanner();
    at.connect(near);
    const g = gain(0, at);
    const wide = filter('bandpass', 500, 0.8, g);
    const pipe = [filter('bandpass', 300, 26), filter('bandpass', 450, 30)];
    pipe.forEach((p, i) => p.connect(gain(i ? 4.5 : 6, g)));
    const src = ctx.createBufferSource();
    src.buffer = breath;
    src.loop = true;
    [wide, ...pipe].forEach((n) => src.connect(n));
    src.start(0, Math.random() * 4);
    let last = 0;
    return (level: number, hz: number, notes: number[], pan: number) => {
      if (level < 0.0005 && last < 0.0005) return;
      const t = ctx.currentTime;
      // si apre subito e si chiude con calma: la mano si ferma, l'aria finisce di uscire
      g.gain.setTargetAtTime(level, t, level > last ? 0.035 : 0.16);
      wide.frequency.setTargetAtTime(hz, t, 0.06);
      pipe.forEach((p, i) => p.frequency.setTargetAtTime(ROOT * notes[i], t, 0.05));
      at.pan.setTargetAtTime(pan, t, 0.08);
      last = level;
    };
  };
  const scrollAir = air();
  const handAir = air();
  const holdAir = air();

  let bed: Tone[] = [];
  let chord = HOME;
  let inside = false;
  let photos = 0;
  /** Il fondo cambia accordo in dissolvenza: il vecchio se ne va più piano di quanto arrivi il nuovo. */
  const lay = (c: number[], t: number, up: number) => {
    bed.forEach((n) => n.leave(t, 4));
    bed = c.slice(0, 4).map((k, i) => tone(k, { t, up, g: 0.03, pan: side(i, 4) }));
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
      if (project >= 0) swell(c.slice(1), { t, up: 0.16, hold: 0.5, down: 2.8, g: 0.15, gap: 0.075, near: 0.5 });
    },
    step: (i) => {
      const n = [1, 2, 3, 4, 3, 2][i % 6];
      puff(chord[n], 0.2, side(n, 5), 1.6);
      tone(chord[n], { t: ctx.currentTime, up: 0.2, hold: 0.3, down: 2.6, g: 0.1, pan: side(n, 5) });
    },
    flow: (v, forward) => {
      // più si corre più l'aria sale; tornando indietro resta più bassa, così le due direzioni si riconoscono
      const k = forward ? 1 : 0.62;
      scrollAir(0.42 * v ** 0.6, (380 + 1900 * v) * k, forward ? [chord[2], chord[3]] : [chord[0] * 2, chord[1]], 0);
    },
    stroke: (v, x, y) => {
      const i = Math.min(3, Math.floor((1 - y) * 4));
      handAir(0.17 * v ** 0.75, 700 + 2600 * (1 - y), [chord[i] * 2, chord[Math.min(4, i + 1)] * 2], (x - 0.5) * 1.5);
    },
    note: (at, x, g) => {
      const scale = [...chord.slice(1), ...chord.slice(1, 4).map((k) => k * 2)];
      puff(scale[at % scale.length] * (chord[0] < 1 ? 2 : 1), g, (x - 0.5) * 1.4);
    },
    press: (x, g = 1) => {
      puff(chord[1], 0.2 * g, (x - 0.5) * 1.2, 1.3);
      puff(chord[3] * 2, 0.07 * g, (x - 0.5) * 1.2, 1.1);
    },
    // L'anello di luce si allarga sulla forma, e i suoi due bordi, quello che sale e quello che scende, pizzicano le corde
    // mentre le attraversano: le note cadono quando la luce ci passa sopra, e ogni punto toccato ha la sua frase.
    // Oltre il bordo l'anello gira dietro la forma, e il suono si allontana con lui
    wave: (x, y, side, k) => {
      const t = ctx.currentTime;
      // con le cuffie senza fili tutto suona in ritardo: la prima nota non si può anticipare, il resto della corsa sì
      const late = Math.min(0.25, (ctx as AudioContext).outputLatency || 0);
      const v = 0.6 + 0.5 * k;
      const up = Math.asin(Math.max(-1, Math.min(1, y)));
      const across = Math.asin(Math.max(-1, Math.min(1, x)));
      const strings = stringsOf(chord);
      const place = (a: number) => ((Math.sin(a) + 1) / 2) * STRINGS - 0.5;
      const from = Math.max(0, Math.min(STRINGS - 1, Math.round(place(up))));
      puff(strings[from], 0.36 * v, side * 0.4 + x * 0.6, 1.2, skin);

      const src = ctx.createBufferSource();
      src.buffer = breath;
      src.loop = true;
      const lap = Math.PI / RING.speed - late;
      const ears: AudioNode[] = [];
      for (const way of [1, -1]) {
        const pan = (a: number) => Math.max(-1, Math.min(1, side * 0.4 + 0.8 * Math.sin(across + way * a)));
        const front = (a: number) => Math.cos(up + way * a) > 0;
        let was = place(up);
        for (let a = 0.02; a < Math.PI; a += 0.02) {
          const at = place(up + way * a);
          const string = Math.max(Math.floor(was), Math.floor(at));
          const when = a / RING.speed - late;
          if (Math.floor(was) !== Math.floor(at) && when > 0.05 && strings[string]) {
            grain(t + when, strings[string], 0.17 * v * Math.exp(-RING.fade * (when + late)) * (front(a) ? 1 : 0.4), pan(a), !front(a), front(a) ? 1.1 : 1.5);
          }
          was = at;
        }
        // il fiato fra una nota e l'altra: cresce e cala con la luce dell'anello, che è tanta quanto l'anello è largo
        const N = 48;
        const curve = (f: (a: number, s: number) => number) =>
          Float32Array.from({ length: N }, (_, i) => { const s = late + (lap * i) / (N - 1); return f(s * RING.speed, s); });
        const p = ctx.createStereoPanner();
        p.connect(skin);
        ears.push(p);
        p.pan.setValueCurveAtTime(curve(pan), t, lap);
        const g = gain(0, p);
        g.gain.setValueCurveAtTime(curve((a, s) => 0.2 * v * Math.max(0, Math.sin(a)) ** 0.7 * Math.exp(-RING.fade * s) * (front(a) ? 1 : 0.5)), t, lap);
        const b = filter('bandpass', 900, 2.2, g);
        b.frequency.setValueCurveAtTime(curve((a) => 420 * 2 ** ((Math.sin(up + way * a) + 1) * 1.45)), t, lap);
        src.connect(b);
      }
      src.onended = () => ears.forEach((n) => n.disconnect());
      src.start(t, Math.random() * 4);
      src.stop(t + lap + 0.05);
    },
    // la terra sale in mezzo secondo e la nota sale con lei
    mound: (x, side) => {
      const t = ctx.currentTime;
      const at = ctx.createStereoPanner();
      at.pan.value = Math.max(-1, Math.min(1, side * 0.4 + x * 0.6));
      at.connect(near);
      const e = gain(0, at);
      e.gain.setValueAtTime(0, t);
      e.gain.linearRampToValueAtTime(0.16, t + RISE);
      e.gain.setTargetAtTime(0, t + RISE, 0.4);
      const end = t + RISE + 2.4;
      const o = osc(ROOT * chord[1], 0, gain(0.5, e), t, end);
      const s = ctx.createBufferSource();
      s.buffer = breath;
      s.loop = true;
      const b = filter('bandpass', ROOT * chord[1] * 2, 9, gain(2.4, e));
      s.connect(b);
      for (const [f, k] of [[o.frequency, 1], [b.frequency, 2]] as const) {
        f.setValueAtTime(ROOT * chord[1] * k, t);
        f.exponentialRampToValueAtTime(ROOT * chord[2] * 2 * k, t + RISE);
      }
      s.start(t, Math.random() * 4);
      s.stop(end);
      o.onended = () => { at.disconnect(); };
    },
    hold: (v) => holdAir(0.24 * v, 300 + 1500 * v, [chord[0] * 2 * (1 + v), chord[2] * (1 + v)], 0),
    open: () => {
      inside = true;
      lift(VEIL.sheet, 0.5);
      swell(chord.slice(2).map((k) => k * 2), { t: ctx.currentTime, up: 0.16, hold: 0.6, down: 3, g: 0.13, gap: 0.085, near: 0.45 });
    },
    close: () => {
      inside = false;
      lift(VEIL.scene, 0.7);
      swell(chord.slice(0, 3).reverse(), { t: ctx.currentTime, up: 0.14, hold: 0.4, down: 2.4, g: 0.15, gap: 0.085, near: 0.45 });
    },
    photo: () => {
      const i = photos++ % 3;
      tone(chord[2 + i] * 2, { t: ctx.currentTime, up: 0.12, hold: 0.2, down: 2, g: 0.17, near: 0.6, pan: [-0.5, 0.4, 0][i] });
    },
    city: (i) => {
      const t = ctx.currentTime;
      const k = [5, 6, 15 / 2][i % 3];
      const pan = [0.7, -0.7, 0.2][i % 3];
      tone(k, { t, up: 0.12, hold: 0.35, down: 3, g: 0.2, near: 0.5, pan });
      tone(k * 2, { t: t + 0.2, up: 0.4, hold: 0.3, down: 3, g: 0.05, pan: -pan });
    },
    // un accordo che resta sospeso e poi torna a casa
    call: () => {
      const t = ctx.currentTime;
      swell([9 / 8, 3 / 2, 2, 10 / 3], { t, up: 0.16, hold: 0.8, down: 1.8, g: 0.12, gap: 0.05, near: 0.45 });
      swell([...HOME, 5], { t: t + 1, up: 0.6, hold: 1.2, down: 4.2, g: 0.09, gap: 0.09, near: 0.25 });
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
