// La voce del sito: il fiato dentro una canna lunghissima, più soffio che nota (scelta da Max il 30/12).
// Un accordo lontano resta acceso, pianissimo, e si ritira quando chi visita sta leggendo. In primo piano ci sono le mani:
// lo scroll apre l'accordo, i passaggi sono note brevi d'aria, e ogni clic è qualche nota di carillon.
// Tutto calcolato dal browser: nessun file da scaricare. Questo modulo si carica solo quando il suono si accende.

import { RISE } from '@/lib/scene/land';
import { RING } from '@/lib/scene/pulses';

const TAU = Math.PI * 2;
/** Il Mi più grave della chitarra, accordato come tutti gli strumenti: le altre note si contano in semitoni da qui. */
const ROOT = 82.41;
/**
 * Mi, Fa#, Sol#, Si, Do#: il sito suona solo queste cinque note. Fra loro non ce ne sono due a un semitono, quindi stanno bene
 * in qualunque ordine e tutte insieme. Serve: qui la melodia la fa chi visita, e la coda di un gesto si sente ancora sotto
 * quello dopo. Con sette note e gli accordi in rapporti interi, metà degli incontri stonava.
 */
const SCALE = [0, 2, 4, 7, 9];
const up12 = (n: number): number => 2 ** (n / 12);
const isThird = (ratio: number): boolean => (Math.round(12 * Math.log2(ratio)) + 120) % 12 === 4;
/** Una nota della scala, `steps` gradini più in su. */
const climb = (ratio: number, steps: number): number => {
  const n = Math.round(12 * Math.log2(ratio)), octave = Math.floor(n / 12), i = SCALE.indexOf(n - octave * 12) + steps;
  return up12(12 * (octave + Math.floor(i / SCALE.length)) + SCALE[i % SCALE.length]);
};

const HOME = [0, 7, 14, 16, 21].map(up12);
/** Un accordo per progetto, ognuno con la sua nota di base: ogni brand ha il suo universo, ma il cielo è lo stesso. */
const CHORDS = [
  [0, 7, 14, 19, 28],
  [7, 14, 21, 24, 28],
  [-3, 4, 16, 19, 24],
  [2, 9, 14, 21, 26],
  [4, 12, 19, 21, 26],
  [0, 16, 21, 26, 28],
].map((c) => c.map(up12));
const chordOf = (i: number): number[] => (i < 0 ? HOME : CHORDS[i % CHORDS.length]);
/** Le corde tese attraverso la forma, dalla più bassa alla più alta: le note dell'accordo su due ottave e mezzo, a distanze che non stridono. */
const STRINGS = 7;
const stringsOf = (chord: number[]): number[] => {
  const all = [1, 2, 4].flatMap((k) => chord.map((n) => n * k)).filter((n) => n >= 2 && n <= 10.1).sort((a, b) => a - b);
  const clear = all.reduce<number[]>((o, n) => (o.length && n / o[o.length - 1] < 1.09 ? o : [...o, n]), []);
  return Array.from({ length: STRINGS }, (_, i) => clear[Math.round((i * (clear.length - 1)) / (STRINGS - 1))]);
};

/**
 * Il luccichio di un clic: poche lamelle di un carillon, che si lasciano finire (scelto da Max il 30/12). `parts` sono le voci
 * di una lamella: altezza e forza rispetto alla prima, e in quanti secondi si spegne. `tick` è il dente che la pizzica,
 * `band` dove brilla, in hertz. `tap` quante ne suona un tasto e in quanto tempo, `ring` quante l'anello di luce sulla forma.
 */
const CHIME = {
  parts: [[1, 1, 0.3], [1.001, 0.4, 0.26], [2, 0.1, 0.14], [3, 0.06, 0.08], [6.27, 0.2, 0.03]],
  tick: 0.2, band: [1150, 3400], g: 0.1, tap: [3, 0.15], ring: 9,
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
/** Le note dell'accordo, salite d'ottava fin dove il carillon brilla: così un clic è sempre intonato con il cielo. */
const ladderOf = (chord: number[]): number[] =>
  chord.flatMap((n) => [4, 8, 16, 32].map((k) => ROOT * n * k)).filter((f) => f >= CHIME.band[0] && f <= CHIME.band[1]).sort((a, b) => a - b)
    .reduce<number[]>((o, f) => (o.length && f / o[o.length - 1] < 1.09 ? o : [...o, f]), []);

/**
 * Tre o quattro note dell'accordo ben distanziate, da `low` in su: due note vicine, così in basso, si urtano,
 * e quello che si sente è un ronzio ruvido.
 */
const wideOf = (chord: number[], low: number, n: number): number[] => {
  const all = [1, 2, 4].flatMap((k) => chord.map((c) => c * k)).filter((c) => c >= low).sort((a, b) => a - b);
  return all.reduce<number[]>((o, c) => (o.length < n && (!o.length || c / o[o.length - 1] >= 1.3) ? [...o, c] : o), []);
};

/** Quanto resta del fondo mentre si legge, e in quanti secondi si ritira dopo l'ultimo gesto. */
const SKY = { still: 0.7, back: 3.5 };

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
interface ToneAt { t: number; up: number; g: number; hold?: number; down?: number; pan?: number; near?: number; bed?: boolean }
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
  /** il carillon di un tasto premuto; `k` più basso per un clic a vuoto */
  spark: (x: number, k?: number) => void;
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
  // il fondo ha la sua strada: senza la parte più grave, che in cuffia era un ronzio, e con una mano che lo abbassa
  const sky = gain(SKY.still, filter('highpass', 150, 0.5, veil));
  // il carillon non passa dal velo, che lo spegnerebbe: asciutto, un'eco breve che rimbalza ai lati, e un filo di stanza
  const shine = gain(1, cut);
  shine.connect(gain(0.16, room));
  // sette posti da sinistra a destra, davanti e dietro la forma: le note ci si siedono invece di portarsi il loro
  const row = (to: AudioNode) => Array.from({ length: 7 }, (_, i) => { const p = ctx.createStereoPanner(); p.pan.value = i / 3 - 1; p.connect(to); return p; });
  const front = row(shine);
  const behind = row(filter('lowpass', 3600, 0.5, shine));
  const blades = bladesOf(ctx);
  for (const [s, i] of [[0.137, 1], [0.211, 5]] as const) {
    const echo = ctx.createDelay(0.5);
    echo.delayTime.value = s;
    const thin = filter('highpass', 1400, 0.5, echo);
    shine.connect(gain(0.2, thin));
    echo.connect(gain(0.34, thin));
    const p = ctx.createStereoPanner();
    p.pan.value = i / 3 - 1;
    echo.connect(p);
    p.connect(cut);
  }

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
  const tone = (ratio: number, { t, up, hold, down = 2.4, g, pan = 0, near: close = 0, bed: low = false }: ToneAt): Tone => {
    const side = ctx.createStereoPanner();
    side.pan.value = pan;
    side.connect(low ? sky : veil);
    if (close) side.connect(gain(close, near));
    const puffs = low ? 0.45 : 1;
    const e = gain(0, side);
    const f = ROOT * ratio;
    const end = hold === undefined ? 0 : t + hold + down * 1.7;
    e.gain.setValueAtTime(0, t);
    e.gain.setTargetAtTime(g * 0.3, t, up / 3);
    if (hold !== undefined) e.gain.setTargetAtTime(0, t + hold, down / 4);
    const body = gain(0.3, e);
    const src: AudioScheduledSourceNode[] = [
      osc(f, -2, body, t, end), osc(f, 2, body, t, end), osc(f * 2, 0, gain(0.05, e), t, end),
      blow(f, 38, 5.5 * puffs, e, t, end), blow(f * 2, 46, 3.4 * puffs, e, t, end),
      // la terza voce della canna è una quinta più su: quella del Sol# è un Re#, che nella scala non c'è
      ...(isThird(ratio) ? [] : [blow(f * 3, 40, 1.3 * puffs, e, t, end)]),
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
    osc(f * 2, 0, gain(0.12, e), t, end);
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
    if (!far) osc(f * 2, 0, gain(0.12, e), t, end);
    blow(f, 16, far ? 1.6 : 3.2, e, t, end);
    body.onended = () => { at.disconnect(); };
  };

  /**
   * L'accordo che si apre sotto la mano: tre canne, una dopo l'altra man mano che si corre. Il fiato c'è ma è strettissimo,
   * attorno alla nota: con il rumore largo di prima lo scroll era un fruscio, e il suono più forte del sito.
   */
  const air = () => {
    const at = ctx.createStereoPanner();
    at.connect(near);
    const g = gain(0, at);
    // il fiato non è fermo: un tremolio lento e irregolare
    const shake = gain(1, g);
    const flutter = ctx.createBufferSource();
    flutter.buffer = breath;
    flutter.loop = true;
    flutter.connect(filter('lowpass', 5, 0.5, gain(9, shake.gain)));
    flutter.start(0, Math.random() * 4);
    const src = ctx.createBufferSource();
    src.buffer = breath;
    src.loop = true;
    const pipes = [0, 1, 2].map((i) => {
      const e = gain(i ? 0 : 1, shake);
      const o = osc(300, 0, gain(0.5, e), 0, 0);
      const o2 = osc(600, 0, gain(0.07, e), 0, 0);
      const b = filter('bandpass', 300, 60, gain(5, e));
      src.connect(b);
      return { e, o, o2, b };
    });
    src.start(0, Math.random() * 4);
    let last = 0;
    return (level: number, open: number, notes: number[], pan: number) => {
      if (level < 0.0005 && last < 0.0005) return;
      const t = ctx.currentTime;
      // si apre subito e si chiude con calma: la mano si ferma, l'aria finisce di uscire
      g.gain.setTargetAtTime(level, t, level > last ? 0.05 : 0.2);
      pipes.forEach(({ e, o, o2, b }, i) => {
        const f = ROOT * notes[i];
        o.frequency.setTargetAtTime(f, t, 0.06);
        o2.frequency.setTargetAtTime(f * 2, t, 0.06);
        b.frequency.setTargetAtTime(f, t, 0.06);
        if (i) e.gain.setTargetAtTime(Math.max(0, Math.min(1, open * 1.7 - (i - 1) * 0.6)) * (i > 1 ? 0.6 : 0.85), t, 0.09);
      });
      at.pan.setTargetAtTime(pan, t, 0.08);
      last = level;
    };
  };
  const scrollAir = air();
  const handAir = air();
  const holdAir = air();

  /** Una nota del carillon; `far` la mette dietro la forma. */
  const glint = (t: number, hz: number, g: number, pan: number, far = false) => {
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
  /** Una manciata di note che salgono, fitte all'inizio e poi sempre più rade. `at` è da che altezza partono (0–1). */
  const sprinkle = (t: number, n: number, span: number, g: number, x: number, at = 0) => {
    const ladder = ladderOf(chord), top = ladder.length - 1;
    for (let i = 0; i < n; i++) {
      const u = n > 1 ? i / (n - 1) : 0;
      const step = Math.round((at + (1 - at) * u) * top + (i ? Math.random() * 1.6 - 0.8 : 0));
      const late = i ? span * u ** 1.25 + (Math.random() - 0.5) * (span / n) * 0.7 : 0;
      glint(t + late, ladder[Math.max(0, Math.min(top, step))], g * Math.exp(-1.1 * u) * (i ? 0.55 + 0.45 * Math.random() : 1), x + (Math.random() - 0.5) * 1.3 * Math.sqrt(u));
    }
  };

  let stirred = 0;
  /** Il fondo si avvicina con i gesti e si ritira quando si sta fermi: chi legge non lo ha addosso. */
  const stir = () => {
    const t = ctx.currentTime;
    if (t - stirred < 0.3 && stirred) return;
    stirred = t || 1e-3;
    sky.gain.cancelScheduledValues(t);
    sky.gain.setTargetAtTime(1, t, 0.7);
    sky.gain.setTargetAtTime(SKY.still, t + 2.2, SKY.back);
  };

  let bed: Tone[] = [];
  let chord = HOME;
  /** le canne che lo scroll apre, all'indietro e in avanti */
  let ways = [wideOf(HOME, 1.9, 3), wideOf(HOME, 2.9, 3)];
  let inside = false;
  let photos = 0;
  /** Il fondo cambia accordo in dissolvenza: il vecchio se ne va più piano di quanto arrivi il nuovo. */
  const lay = (c: number[], t: number, up: number) => {
    bed.forEach((n) => n.leave(t, 4));
    bed = wideOf(c, 0.7, 4).map((k, i) => tone(k, { t, up, g: 0.021, pan: side(i, 4), bed: true }));
    chord = c;
    ways = [wideOf(c, 1.9, 3), wideOf(c, 2.9, 3)];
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
      if (project >= 0) swell(c.slice(1), { t, up: 0.16, hold: 0.5, down: 2.8, g: 0.065, gap: 0.075, near: 0.5 });
    },
    step: (i) => {
      const n = [1, 2, 3, 4, 3, 2][i % 6];
      puff(chord[n], 0.085, side(n, 5), 1.4);
      tone(chord[n], { t: ctx.currentTime, up: 0.2, hold: 0.3, down: 2.6, g: 0.06, pan: side(n, 5) });
    },
    flow: (v, forward) => {
      if (v) stir();
      // più si corre più canne si aprono; tornando indietro l'accordo sta più in basso, così le due direzioni si riconoscono.
      // Prima si piegava anche un po' in su o in giù con la corsa: un terzo di semitono, cioè stonato proprio nel gesto più frequente
      scrollAir(0.085 * v ** 0.75, v, ways[forward ? 1 : 0], 0);
    },
    stroke: (v, x, y) => {
      if (v) stir();
      handAir(0.05 * v ** 0.8, v * 0.6, wideOf(chord, 3.6 + 3 * (1 - y), 3), (x - 0.5) * 1.5);
    },
    note: (at, x, g) => {
      const scale = [...chord.slice(1), ...chord.slice(1, 4).map((k) => k * 2)];
      puff(scale[at % scale.length] * (chord[0] < 1 ? 2 : 1), g, (x - 0.5) * 1.4);
    },
    press: (x, g = 1) => {
      stir();
      puff(chord[1], 0.075 * g, (x - 0.5) * 1.2, 1.1);
    },
    spark: (x, k = 1) => {
      const [n, span] = CHIME.tap;
      sprinkle(ctx.currentTime, Math.max(2, Math.round(n * k)), span * k, CHIME.g * (0.5 + 0.5 * k), (x - 0.5) * 1.2, 0.1 + 0.3 * Math.random());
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
      stir();
      puff(strings[from], 0.11 * v, side * 0.4 + x * 0.6, 1.1, skin);
      sprinkle(t, CHIME.tap[0], CHIME.tap[1], CHIME.g * v * 1.1, side * 0.4 + x * 0.6, ((y + 1) / 2) * 0.7);
      // poi qualche granello che la luce raggiunge suona la sua nota: più fitte dove l'anello è largo, e si spengono con lui.
      // Chi sta in alto sulla forma suona più acuto, chi sta dietro suona lontano
      const ladder = ladderOf(chord);
      const z = Math.sqrt(Math.max(0, 1 - x * x - y * y));
      const u1 = Math.hypot(x, z) > 0.05 ? [z / Math.hypot(x, z), 0, -x / Math.hypot(x, z)] : [1, 0, 0];
      const u2 = [y * u1[2] - z * u1[1], z * u1[0] - x * u1[2], x * u1[1] - y * u1[0]];
      const light = (s: number) => Math.sin(s * RING.speed) * Math.exp(-RING.fade * s);
      const END = Math.PI / RING.speed, FINE = 200;
      const sums = Array.from({ length: FINE }, (_, i) => light(((i + 0.5) / FINE) * END));
      const whole = sums.reduce((a, n) => a + n, 0);
      const count = Math.round(CHIME.ring * Math.min(1.3, v + 0.1));
      let seen = 0, next = 0;
      for (let i = 0; i < FINE; i++) {
        seen += sums[i] / whole;
        while (next < count && (next + 0.5) / count <= seen) {
          next++;
          const s = ((i + 0.5) / FINE) * END + (Math.random() - 0.5) * 0.05;
          const when = s - late;
          if (when < CHIME.tap[1] * 0.6) continue;
          const a = s * RING.speed, turn = Math.random() * TAU;
          const at = (k: number, o: number) => o * Math.cos(a) + (u1[k] * Math.cos(turn) + u2[k] * Math.sin(turn)) * Math.sin(a);
          const [px, py, pz] = [at(0, x), at(1, y), at(2, z)];
          const step = Math.round(((py + 1) / 2) * (ladder.length - 1) + Math.random() - 0.5);
          glint(t + when, ladder[Math.max(0, Math.min(ladder.length - 1, step))], CHIME.g * v * Math.exp(-RING.fade * s) * (0.45 + 0.55 * Math.random()) * (pz < 0 ? 0.4 : 1), side * 0.4 + 0.8 * px, pz < 0);
        }
      }

      const src = ctx.createBufferSource();
      src.buffer = breath;
      src.loop = true;
      const lap = Math.PI / RING.speed - late;
      const ears: AudioNode[] = [];
      for (const way of [1, -1]) {
        const pan = (a: number) => Math.max(-1, Math.min(1, side * 0.4 + 0.8 * Math.sin(across + way * a)));
        const facing = (a: number) => Math.cos(up + way * a) > 0;
        let was = place(up);
        for (let a = 0.02; a < Math.PI; a += 0.02) {
          const at = place(up + way * a);
          const string = Math.max(Math.floor(was), Math.floor(at));
          const when = a / RING.speed - late;
          if (Math.floor(was) !== Math.floor(at) && when > 0.05 && strings[string]) {
            grain(t + when, strings[string], 0.055 * v * Math.exp(-RING.fade * (when + late)) * (facing(a) ? 1 : 0.4), pan(a), !facing(a), facing(a) ? 1.1 : 1.5);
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
        g.gain.setValueCurveAtTime(curve((a, s) => 0.035 * v * Math.max(0, Math.sin(a)) ** 0.7 * Math.exp(-RING.fade * s) * (facing(a) ? 1 : 0.5)), t, lap);
        const b = filter('bandpass', 900, 5, g);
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
      stir();
      sprinkle(t, Math.round(CHIME.tap[0] * 1.6), RISE, CHIME.g * 0.8, side * 0.4 + x * 0.6);
      const at = ctx.createStereoPanner();
      at.pan.value = Math.max(-1, Math.min(1, side * 0.4 + x * 0.6));
      at.connect(near);
      const e = gain(0, at);
      e.gain.setValueAtTime(0, t);
      e.gain.linearRampToValueAtTime(0.1, t + RISE);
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
    // più si preme più l'accordo sale, un gradino della scala alla volta, fino all'ottava
    hold: (v) => holdAir(0.07 * v, v, ways[0].map((k) => climb(k, Math.round(v * SCALE.length))), 0),
    open: () => {
      inside = true;
      lift(VEIL.sheet, 0.5);
      swell(chord.slice(2).map((k) => k * 2), { t: ctx.currentTime, up: 0.16, hold: 0.6, down: 3, g: 0.12, gap: 0.085, near: 0.45 });
    },
    close: () => {
      inside = false;
      lift(VEIL.scene, 0.7);
      swell(chord.slice(0, 3).reverse(), { t: ctx.currentTime, up: 0.14, hold: 0.4, down: 2.4, g: 0.055, gap: 0.085, near: 0.45 });
    },
    photo: () => {
      const i = photos++ % 3;
      tone(chord[2 + i] * 2, { t: ctx.currentTime, up: 0.12, hold: 0.2, down: 2, g: 0.14, near: 0.6, pan: [-0.5, 0.4, 0][i] });
    },
    city: (i) => {
      const t = ctx.currentTime;
      const k = up12([28, 31, 33][i % 3]);
      const pan = [0.7, -0.7, 0.2][i % 3];
      tone(k, { t, up: 0.12, hold: 0.35, down: 3, g: 0.15, near: 0.5, pan });
      tone(k * 2, { t: t + 0.2, up: 0.4, hold: 0.3, down: 3, g: 0.05, pan: -pan });
    },
    // un accordo che resta sospeso e poi torna a casa
    call: () => {
      const t = ctx.currentTime;
      swell([2, 7, 12, 21].map(up12), { t, up: 0.16, hold: 0.8, down: 1.8, g: 0.055, gap: 0.05, near: 0.45 });
      swell([...HOME, up12(28)], { t: t + 1, up: 0.6, hold: 1.2, down: 4.2, g: 0.045, gap: 0.09, near: 0.25 });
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
      e.gain.setTargetAtTime(0.017 * v, t, 0.07);
      e.gain.setTargetAtTime(0, t + 0.16, 0.22);
      low.onended = () => e.disconnect();
    },
    rest: (on) => { if (!inside) lift(on ? VEIL.idle : VEIL.scene, on ? 1.6 : 0.5); },
  };
};
