// La voce del sito: il fiato dentro una canna lunghissima, più soffio che nota (scelta da Max il 30/12).
// Un accordo lontano resta acceso, pianissimo, e si ritira quando chi visita sta leggendo. In primo piano ci sono le mani:
// lo scroll apre l'accordo, i passaggi sono note brevi d'aria, ogni clic è qualche nota di carillon, e quello che scatta
// o si conta suona come un hang. In che tonalità, con quali effetti e a che passo lo dice lo spartito (score.ts).
// Tutto calcolato dal browser: nessun file da scaricare. Questo modulo si carica solo quando il suono si accende.

import { RISE } from '@/lib/scene/land';
import { RING } from '@/lib/scene/pulses';
import { CHIME, ladderOf, makeChime } from './chime';
import { SIGNAL, makeSignal } from './signal';
import { makeHang } from './hang';
import { kitOf } from './nodes';
import { makeRack } from './rack';
import { golden, letterNote, moodOf, phraseOf, ROOT, semis, spreadOf, thin, tuneOf, turned, wander, wideOf, type Mood } from './score';

const TAU = Math.PI * 2;
/** Le corde tese attraverso la forma, dalla più bassa alla più alta: le note dell'accordo su due ottave e mezzo, a distanze che non stridono. */
const STRINGS = 7;
const stringsOf = (chord: number[]): number[] => {
  const clear = spreadOf(chord, 2, 10.1);
  return Array.from({ length: STRINGS }, (_, i) => clear[Math.round((i * (clear.length - 1)) / (STRINGS - 1))]);
};
/** Quante note di carillon l'anello di luce raccoglie sulla forma. */
const RINGS = 9;

/** Quanto resta del fondo mentre si legge, in quanti secondi si ritira dopo l'ultimo gesto, e quanto cresce quando il sito riposa. */
const SKY = { still: 0.7, back: 3.5, idle: 1.9 };
/** Il velo davanti a tutto, in hertz: chiuso nella scena, aperto dentro un progetto e quando il sito riposa, che è il suo momento. */
const VEIL = { scene: 1900, sheet: 5200, idle: 3400 };

/** Ogni quanti secondi, in media, cade un colpo: gli accenti sul fondo, il giro di quello che si muove da solo, la melodia del riposo. */
const EVERY = { accent: 8, motion: 1.3, song: 1.25 };
/** Ogni quanti secondi canta la voce di mezzo: una è la sezione aurea dell'altra. */
const INNER = [2.6, 4.2];
/** La seconda voce del riposo ripete la prima dopo tanti passi, un'ottava più su: un canone che non si chiude mai. */
const CANON = 13;
/** Con quanto anticipo si scrivono le note, in secondi: abbastanza da non perderne se un fotogramma arriva tardi. */
const AHEAD = 0.15;
/** A che passo va il nastro mentre il sito riposa: più lento, e al risveglio riprende giri come un disco. */
const DOZE = 0.62;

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

/** Dove si è: un luogo dello spartito, e quale delle sue tappe. */
export interface Spot { place: string; step: number }

export interface Aria {
  /** si accende dov'è chi guarda: l'accordo è già quello del posto davanti */
  start: (at: Spot) => void;
  stop: (s: number) => void;
  /** 1 pieno, più basso quando parla un video */
  level: (v: number, s?: number) => void;
  /** si è arrivati in un posto: cambia la tonalità, e il posto si presenta con la sua firma */
  place: (at: Spot) => void;
  /** la partenza verso una tappa: suona insieme al gesto, non all'arrivo, e già nella tonalità di dove si va */
  step: (at: Spot, i: number) => void;
  /** a ogni fotogramma: il tempo che passa. `pace` è il passo di quello che si muove da solo, null se è tutto fermo */
  tick: (pace: number | null) => void;
  /** lo scroll: quanto corre (0–1) e verso dove */
  flow: (speed: number, forward: boolean) => void;
  /** il mouse o il dito: quanto corre, e dove sta sullo schermo (0–1) */
  stroke: (speed: number, x: number, y: number) => void;
  /** una nota breve sotto la mano: `at` sceglie quale, `g` quanto forte */
  note: (at: number, x: number, g: number) => void;
  /** un colpo di hang: la nota `i`, su e giù per due ottave. `late` fra quanti secondi */
  hang: (i: number, k: number, x: number, late?: number) => void;
  /** un numero che gira: ogni cifra, fermandosi, dà il suo colpo, e l'ultima brilla. `lands` è fra quanti secondi si ferma ognuna */
  reel: (order: number, lands: number[]) => void;
  /** una lettera scritta, e un nome intero suonato da capo */
  letter: (c: string) => void;
  name: (text: string) => void;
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
  call: () => void;
  beat: (v: number) => void;
  /** il sito si addormenta: il fondo viene avanti e comincia la melodia. `wake` è il gesto che lo sveglia */
  rest: () => void;
  wake: () => void;
}

/** Una nota della melodia del riposo sta per cadere, all'istante `at`: da che parte, e quanto è acuta (−1–1). */
export type Sing = (x: number, y: number, at: number) => void;

export const makeAria = (ctx: BaseAudioContext, out: AudioNode, sing?: Sing): Aria => {
  const { gain, filter, side: seat } = kitOf(ctx);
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
  const wet = gain(3.4);
  room.connect(wet);
  const rack = makeRack(ctx, wet, cut);
  const end = rack.last;
  wet.connect(end);
  const veil = filter('lowpass', VEIL.scene, 0.4, room);
  veil.connect(gain(0.28, end));
  veil.connect(gain(0.22, rack.send));
  const breath = wind(ctx);
  // quello che sta sotto la mano passa quasi tutto da qui, asciutto, e lascia solo la coda nella stanza
  const near = gain(1, end);
  near.connect(gain(0.35, room));
  near.connect(gain(0.3, rack.send));
  // l'onda sulla forma ha ancora meno stanza: con tutta la coda il colpo arriverebbe un quarto di secondo dopo la luce
  const skin = gain(1.35, end);
  skin.connect(gain(0.13, room));
  skin.connect(gain(0.2, rack.send));
  // il fondo ha la sua strada: senza la parte più grave, che in cuffia era un ronzio, con gli effetti del luogo e una mano che lo abbassa
  rack.padOut.connect(veil);
  const sky = gain(SKY.still, filter('highpass', 150, 0.5, rack.pad));
  const { glint, sprinkle } = makeChime(ctx, end, [[room, 0.16], [rack.send, 0.3]]);
  // il segnale è asciutto come una radio vicina: poca stanza, e l'eco del luogo
  const wire = gain(1, end);
  wire.connect(gain(0.1, room));
  wire.connect(gain(0.3, rack.send));
  const wired = makeSignal(ctx, wire, breath);
  // l'hang sotto le dita sta davanti; quello che batte da solo arriva dal fondo della stanza
  const drum = gain(1, end);
  drum.connect(gain(0.22, room));
  drum.connect(gain(0.45, rack.send));
  const far = gain(1);
  far.connect(gain(0.3, room));
  far.connect(gain(0.2, end));
  far.connect(gain(0.2, rack.send));
  const { hit, warm } = makeHang(ctx, drum, far);
  // e quello lontano arriva dalla stanza, come una stazione presa per caso
  const away = makeSignal(ctx, far, breath);
  /** i gesti si alternano: uno lo prende il carillon, quello dopo il segnale */
  let said = 0;
  const radio = () => said++ % 2 === 1;
  /** le note del tamburo che il luogo nuovo userà, ancora da preparare: una a fotogramma */
  let cold: number[] = [];

  let mood: Mood = moodOf('casa');
  let tune = tuneOf(mood);
  let base = 0;
  let phrase = { n: 0, until: 0 };
  let chord = tune.chord(0);
  /** le canne che lo scroll apre, all'indietro e in avanti */
  let ways = [wideOf(chord, 1.9, 3), wideOf(chord, 2.9, 3)];
  let bed: { n: number; tone: Tone }[] = [];
  let inside = false;
  let resting = false;
  let photos = 0;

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
    const at = seat(pan, low ? sky : veil);
    if (close) at.connect(gain(close, near));
    const puffs = low ? 0.45 : 1;
    const e = gain(0, at);
    const f = ROOT * ratio;
    const end = hold === undefined ? 0 : t + hold + down * 1.7;
    e.gain.setValueAtTime(0, t);
    e.gain.setTargetAtTime(g * 0.3, t, up / 3);
    if (hold !== undefined) e.gain.setTargetAtTime(0, t + hold, down / 4);
    const body = gain(0.3, e);
    const src: AudioScheduledSourceNode[] = [
      osc(f, -2, body, t, end), osc(f, 2, body, t, end), osc(f * 2, 0, gain(0.05, e), t, end),
      blow(f, 38, 5.5 * puffs, e, t, end), blow(f * 2, 46, 3.4 * puffs, e, t, end),
      // la terza voce della canna è una quinta più su: dove nella scala non c'è, si toglie
      ...(tune.fifth(ratio) ? [blow(f * 3, 40, 1.3 * puffs, e, t, end)] : []),
      // il fiato non è mai fermo: ogni nota respira con un tempo suo
      osc(0.09 + Math.random() * 0.1, 0, gain(0.1, body.gain), t, end),
    ];
    src[0].onended = () => at.disconnect();
    return {
      leave: (when, s) => {
        e.gain.cancelScheduledValues(when);
        e.gain.setTargetAtTime(0, when, s / 4);
        src.forEach((o) => o.stop(when + s * 1.7));
      },
    };
  };
  const side = (i: number, n: number) => (n < 2 ? 0 : (i / (n - 1) - 0.5) * 1.3 * (i % 2 ? 1 : -1));
  const swell = (notes: number[], o: SwellAt) =>
    notes.forEach((k, i) => tone(k, { ...o, t: o.t + i * o.gap, g: o.g * (k > 3 ? 0.55 : 1), pan: side(i, notes.length) }));

  /** Una nota breve, come un colpo di fiato in un flauto: arriva in due centesimi di secondo e si spegne da sola. */
  const puff = (ratio: number, g: number, pan: number, down = 0.9, to: AudioNode = near, t = ctx.currentTime) => {
    const end = t + down * 1.8;
    const at = seat(pan, to);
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
    const at = seat(pan, skin);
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

  /** Un colpo di hang, con la quinta solo dove nella scala c'è. */
  const strike = (ratio: number, t: number, g: number, pan: number, soft = false) =>
    hit({ t, hz: ROOT * ratio, g, pan, soft, fifth: tune.fifth(ratio) });
  /** Le note dell'hang: due ottave di scala. Oltre l'ultima si torna indietro, come le dita. */
  const field = (i: number): number => {
    const notes = tune.between(1.6, 6.8), lap = 2 * (notes.length - 1), k = ((Math.round(i) % lap) + lap) % lap;
    return notes[k < notes.length ? k : lap - k];
  };

  /**
   * L'accordo che si apre sotto la mano: tre canne, una dopo l'altra man mano che si corre. Il fiato c'è ma è strettissimo,
   * attorno alla nota: con il rumore largo di prima lo scroll era un fruscio, e il suono più forte del sito.
   */
  const air = () => {
    const at = seat(0, near);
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
  const light = (s: number) => {
    const hz = (resting ? VEIL.idle : inside ? VEIL.sheet : VEIL.scene) * (mood.fx.veil ?? 1);
    veil.frequency.cancelScheduledValues(ctx.currentTime);
    veil.frequency.setTargetAtTime(hz, ctx.currentTime, s);
  };

  /**
   * Il fondo passa all'accordo della frase. Le voci rientrano tutte, una dopo l'altra, anche quelle che ricantano la stessa nota:
   * prima le note in comune restavano accese, e sotto a tutto se ne sentiva una sola, sempre quella. Il basso segue la nota di base;
   * le altre vanno alla nota più vicina a dove stanno di solito, come un coro che si sposta poco. `up` è in quanto si arriva.
   */
  const lay = (t: number, up: number) => {
    const { turn, seconds } = phraseOf(mood, phrase.n);
    phrase.until = t + seconds;
    tune = turned(mood, turn);
    cold = tune.between(1.5, 15);
    chord = tune.chord(0);
    ways = [wideOf(chord, 1.9, 3), wideOf(chord, 2.9, 3)];
    // le note che nell'accordo nuovo non ci sono escono in fretta, o la loro coda lo sporcherebbe
    bed.forEach((b) => b.tone.leave(t, tune.has(b.n) ? 2.6 : 0.9));
    const seats = tuneOf(mood).bed(0);
    const want = tune.bed(0).map((k, i) => (i ? k * 2 ** Math.round(Math.log2(seats[i] / k)) : k));
    const notes = want.filter((k, i) => want.findIndex((o) => semis(o) === semis(k)) === i);
    // cinque voci fanno lo stesso volume di quattro
    const g = 0.05 / Math.sqrt(notes.length);
    bed = notes.map((k, i) => ({ n: semis(k), tone: tone(k, { t: t + 0.15 + i * 0.32, up, g, pan: side(i, notes.length), bed: true }) }));
  };

  /** La firma di un luogo. */
  const sign = (t: number) => {
    const [by, notes] = mood.sign;
    const ladder = ladderOf(chord);
    notes.forEach(([d, after], i) => {
      const at = t + after * mood.beat, k = tune.at(d), pan = side(i, notes.length);
      if (by === 'hang') { strike(k * (k < 1.9 ? 2 : 1), at, 0.09, pan); return; }
      if (by === 'carillon') {
        // il carillon le suona nella sua ottava, e sotto resta un filo di fiato che le lega
        const hz = ROOT * k * 2 ** Math.ceil(Math.log2(ladder[0] / (ROOT * k)));
        glint(at, hz, CHIME.g * 0.95, pan);
        tone(k, { t: at, up: 0.25, hold: 0.3, down: 2.6, g: 0.035, pan: -pan, near: 0.2 });
        return;
      }
      puff(k, 0.06, pan, 1.3, near, at);
      tone(k, { t: at, up: 0.16, hold: 0.45, down: 2.8, g: 0.05, near: 0.35, pan });
    });
  };

  /** Ci si sposta: un altro luogo porta tonalità, effetti e firma, un'altra tappa dello stesso luogo solo il suo accordo. */
  const go = ({ place, step }: Spot, first: boolean) => {
    const next = moodOf(place), t = ctx.currentTime;
    const other = next !== mood || first;
    const to = next.path?.[Math.max(0, Math.min(next.path.length - 1, step))] ?? 0;
    if (!other && to === base) return;
    mood = next;
    base = to;
    if (other) {
      rack.set(mood.fx, first ? 0.3 : 2.6);
      light(0.8);
      // un accento caduto un attimo prima risuona ancora nella tonalità di prima: si smorza con la mano, come si fa su un tamburo
      if (!first) { far.gain.setTargetAtTime(0, t, 0.08); far.gain.setTargetAtTime(1, t + 1, 0.05); }
    }
    // il metodo parte dall'accordo della sua fase, gli altri da casa
    phrase = { n: mood.path ? step : 0, until: 0 };
    lay(t, 1.6);
    if (other && !first) sign(t);
  };

  // --- il tempo: gli accenti, il giro di quello che si muove, la melodia del riposo. Tutti sullo stesso passo, che è quello del luogo
  const clock = { n: 0, at: 0 };
  const round = { n: 0, at: 0 };
  let sung = 0;
  /** la voce di mezzo: quando canta la prossima nota */
  const inner = { n: 0, at: 0 };
  /** Un accento sul fondo, una volta medio-basso e una medio-alto: da lontano, come una nota sfuggita. */
  const accent = (n: number, t: number) => {
    const high = golden(n, 0.4) < 0.45;
    // un accento alto su due è il segnale del luogo, da lontano
    if (high && golden(n, 0.9) < 0.5) { away.send(mood.morse, chord, { t, g: SIGNAL.g * 0.4, pan: 0.8 * (2 * golden(n, 0.7) - 1), pick: n }); return; }
    const notes = high ? spreadOf(chord, 5.9, 12.2) : spreadOf(chord, 1.5, 3.1);
    const k = notes[Math.floor(golden(n * 2, 0.2) * notes.length)];
    if (k) strike(k, t, high ? 0.03 : 0.05, 0.8 * (2 * golden(n, 0.7) - 1), true);
  };
  /** Una voce dentro il fondo che si muove per gradi vicini mentre l'accordo sta fermo: è lei che lo fa cantare. */
  const murmur = (n: number, t: number) => {
    const notes = tune.between(1.9, 4.6);
    tone(notes[Math.round(wander(n * 2) * (notes.length - 1))], { t, up: 0.9, hold: 1.3, down: 3, g: 0.034, pan: 0.5 * Math.sin(n * 1.1), bed: true });
  };
  /** La melodia del riposo sale e scende per gradi vicini; dopo un po' una seconda voce la ripete più in alto. */
  const song = (n: number, t: number) => {
    const notes = tune.between(1.9, 7.7);
    const on = (m: number) => golden(m) < thin(mood.beat, EVERY.song);
    const pick = (m: number) => notes[Math.round(wander(m) * (notes.length - 1))];
    const from = n - sung;
    if (on(n)) {
      const k = pick(n), pan = 0.55 * Math.sin(n * 0.7);
      tone(k, { t, up: 0.2, hold: 0.5, down: 3.4, g: 0.047 * Math.min(1, 0.4 + from / 14), near: 0.28, pan });
      sing?.(1.1 * pan, 1.2 * wander(n) - 0.6, t);
    }
    if (from > CANON && on(n - CANON)) {
      const k = pick(n - CANON);
      strike(k * (k > 4.2 ? 1 : 2), t + 0.03, 0.04, -0.6 * Math.sin((n - CANON) * 0.7), true);
      sing?.(-0.6 * Math.sin((n - CANON) * 0.7), 1.1 * wander(n - CANON) - 0.35, t + 0.03);
    }
  };
  /** Quello che si muove da solo ha un giro suo, piano. Se rallenta, rallenta anche il giro, e scende di un'ottava. */
  const turn = (n: number, t: number, pace: number) => {
    if (golden(n) >= thin(mood.beat, EVERY.motion)) return;
    const notes = spreadOf(chord, 2.9, 6.1);
    const k = notes[Math.floor(golden(n * 3) * notes.length)] * (pace < 0.75 ? 0.5 : 1);
    // dopo un po' che non si tocca niente resta appena accennato
    const fresh = 0.4 + 0.6 * Math.exp(-Math.max(0, t - stirred - 5) / 7);
    strike(k, t, 0.028 * fresh, 0.75 * (2 * golden(n, 0.3) - 1), true);
  };

  return {
    start: (at) => {
      const t = ctx.currentTime;
      master.gain.cancelScheduledValues(t);
      master.gain.setTargetAtTime(1, t, 0.3);
      go(at, true);
      swell(chord, { t, up: 2, hold: 1.7, down: 3.4, g: 0.06, gap: 0.22 });
    },
    stop: (s) => {
      const t = ctx.currentTime;
      master.gain.cancelScheduledValues(t);
      master.gain.setTargetAtTime(0, t, s / 4);
      bed.forEach((b) => b.tone.leave(t, s));
      bed = [];
      phrase.until = 0;
    },
    level: (v, s = 0.5) => {
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setTargetAtTime(v, ctx.currentTime, s);
    },
    place: (at) => go(at, false),
    step: ({ place, step }, i) => {
      const there = moodOf(place), stage = there.path ? Math.min(there.path.length - 1, step) : 0;
      // la nota è già dell'accordo che si troverà arrivando; dentro lo stesso luogo, di quello che sta passando
      const way = there === mood && !there.path ? tune : turned(there, phraseOf(there, stage).turn);
      const notes = way.chord(0), n = [1, 2, 3, 4, 3, 2][i % 6];
      // nel metodo ogni fase sale, e l'ultima è sulla nota di casa. Altrove le tappe girano sull'accordo
      const high = there.path && tuneOf(there).at(5 + there.path[stage]);
      const k = high ? way.between(high * 0.88, high * 1.13).sort((a, b) => Math.abs(a - high) - Math.abs(b - high))[0] ?? notes[n] : notes[n];
      puff(k, 0.085, side(n, 5), 1.4);
      tone(k, { t: ctx.currentTime, up: 0.2, hold: 0.3, down: 2.6, g: 0.06, pan: side(n, 5) });
    },
    tick: (pace) => {
      const t = ctx.currentTime;
      if (!phrase.until) return;
      const next = cold.shift();
      if (next) warm(ROOT * next, tune.fifth(next));
      if (t >= phrase.until) {
        phrase.n++;
        lay(t, 2.2);
      }
      const drift = pace ?? 1;
      rack.pace(resting ? Math.min(drift, DOZE) : drift, resting ? 0.7 : 0.06);
      // dopo una pausa si riparte da adesso: le note perse non si recuperano tutte insieme
      if (clock.at < t - 1) clock.at = t;
      for (; clock.at < t + AHEAD; clock.at += mood.beat) {
        const n = clock.n++;
        if (resting) song(n, clock.at);
        else if (golden(n, 0.5) < thin(mood.beat, EVERY.accent)) accent(n, clock.at);
      }
      // nel riposo la melodia c'è già
      if (inner.at < t - 1) inner.at = t + INNER[1];
      for (; inner.at < t + AHEAD; inner.at += INNER[golden(inner.n) < 0.62 ? 0 : 1]) if (!resting) murmur(inner.n++, inner.at); else inner.n++;
      if (round.at < t - 1) round.at = t;
      if (pace === null || pace < 0.08 || resting) return;
      for (; round.at < t + AHEAD; round.at += mood.beat / Math.max(0.3, pace)) turn(round.n++, round.at, pace);
    },
    flow: (v, forward) => {
      if (v) stir();
      // più si corre più canne si aprono; tornando indietro l'accordo sta più in basso, così le due direzioni si riconoscono.
      // Prima si piegava anche un po' in su o in giù con la corsa: un terzo di semitono, cioè stonato proprio nel gesto più frequente
      scrollAir(0.066 * v ** 0.75, v, ways[forward ? 1 : 0], 0);
    },
    stroke: (v, x, y) => {
      if (v) stir();
      handAir(0.042 * v ** 0.8, v * 0.6, wideOf(chord, 3.6 + 3 * (1 - y), 3), (x - 0.5) * 1.5);
    },
    note: (at, x, g) => {
      const notes = spreadOf(chord, 1.9, 6.4);
      puff(notes[at % notes.length], g, (x - 0.5) * 1.4);
    },
    hang: (i, k, x, late = 0) => {
      stir();
      strike(field(i), ctx.currentTime + late, k, (x - 0.5) * 1.3);
    },
    reel: (order, lands) => {
      const t = ctx.currentTime, notes = spreadOf(chord, 1.5, 7);
      lands.forEach((s, i) => {
        const last = i === lands.length - 1;
        strike(notes[(order + i * 2) % notes.length], t + s, last ? 0.056 : 0.038, (order % 4) * 0.35 - 0.5);
        if (last) sprinkle(ladderOf(chord), { t: t + s, n: 3, span: 0.14, g: CHIME.g * 0.4, x: (order % 4) * 0.35 - 0.5, at: 0.3 });
      });
    },
    letter: (c) => {
      stir();
      if (/\S/.test(c)) strike(tune.at(3 + letterNote(c)), ctx.currentTime, 0.13, (letterNote(c) / 9 - 0.5) * 1.2);
    },
    // il nome suonato da capo: le vocali più forti, gli spazi sono pause, e l'ultima nota torna a casa
    name: (text) => {
      const all = [...text.trim()].slice(0, 16), t = ctx.currentTime + 0.02;
      all.forEach((c, i) => {
        if (!/\S/.test(c)) return;
        const last = i === all.length - 1, open = /[aeiouyàèéìòù]/i.test(c);
        const k = last ? tune.at(10) : tune.at(3 + letterNote(c)), pan = side(i % 5, 5);
        strike(k, t + i * mood.beat * 0.5, open || last ? 0.085 : 0.06, pan);
        if (last) sprinkle(ladderOf(chord), { t: t + i * mood.beat * 0.5, n: 5, span: 0.3, g: CHIME.g * 0.6, x: pan });
      });
    },
    press: (x, g = 1) => {
      stir();
      puff(chord[1], 0.075 * g, (x - 0.5) * 1.2, 1.1);
    },
    spark: (x, k = 1) => {
      if (radio()) { wired.send(mood.morse, chord, { t: ctx.currentTime, g: SIGNAL.g * (0.5 + 0.5 * k), pan: (x - 0.5) * 1.2, pick: said >> 1 }); return; }
      const [n, span] = mood.chime;
      sprinkle(ladderOf(chord), { t: ctx.currentTime, n: Math.max(2, Math.round(n * k)), span: span * k, g: CHIME.g * (0.5 + 0.5 * k), x: (x - 0.5) * 1.2, at: 0.1 + 0.3 * Math.random() });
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
      const ladder = ladderOf(chord);
      const [n, span] = mood.chime;
      stir();
      puff(strings[from], 0.11 * v, side * 0.4 + x * 0.6, 1.1, skin);
      // un'onda la raccoglie il carillon, quella dopo il segnale: parte la lettera, e ogni granello toccato risponde con un bit
      const bits = radio();
      if (bits) wired.send(mood.morse, chord, { t, g: SIGNAL.g * v, pan: side * 0.4 + x * 0.6, pick: said >> 1 });
      else sprinkle(ladder, { t, n, span, g: CHIME.g * v * 1.1, x: side * 0.4 + x * 0.6, at: ((y + 1) / 2) * 0.7 });
      // poi qualche granello che la luce raggiunge suona la sua nota: più fitte dove l'anello è largo, e si spengono con lui.
      // Chi sta in alto sulla forma suona più acuto, chi sta dietro suona lontano
      const z = Math.sqrt(Math.max(0, 1 - x * x - y * y));
      const u1 = Math.hypot(x, z) > 0.05 ? [z / Math.hypot(x, z), 0, -x / Math.hypot(x, z)] : [1, 0, 0];
      const u2 = [y * u1[2] - z * u1[1], z * u1[0] - x * u1[2], x * u1[1] - y * u1[0]];
      const glow = (s: number) => Math.sin(s * RING.speed) * Math.exp(-RING.fade * s);
      const END = Math.PI / RING.speed, FINE = 200;
      const sums = Array.from({ length: FINE }, (_, i) => glow(((i + 0.5) / FINE) * END));
      const whole = sums.reduce((a, n) => a + n, 0);
      const count = Math.round(RINGS * Math.min(1.3, v + 0.1));
      let seen = 0, next = 0;
      for (let i = 0; i < FINE; i++) {
        seen += sums[i] / whole;
        while (next < count && (next + 0.5) / count <= seen) {
          next++;
          const s = ((i + 0.5) / FINE) * END + (Math.random() - 0.5) * 0.05;
          const when = s - late;
          if (when < span * 0.6) continue;
          const a = s * RING.speed, spin = Math.random() * TAU;
          const at = (k: number, o: number) => o * Math.cos(a) + (u1[k] * Math.cos(spin) + u2[k] * Math.sin(spin)) * Math.sin(a);
          const [px, py, pz] = [at(0, x), at(1, y), at(2, z)];
          const step = Math.round(((py + 1) / 2) * (ladder.length - 1) + Math.random() - 0.5);
          const hz = ladder[Math.max(0, Math.min(ladder.length - 1, step))], g = v * Math.exp(-RING.fade * s) * (0.45 + 0.55 * Math.random()) * (pz < 0 ? 0.4 : 1), pan = side * 0.4 + 0.8 * px;
          if (bits) wired.bit(t + when, hz / 2, SIGNAL.g * 0.8 * g, pan);
          else glint(t + when, hz, CHIME.g * g, pan, pz < 0);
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
        const p = seat(0, skin);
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
      const pan = side * 0.4 + x * 0.6;
      stir();
      sprinkle(ladderOf(chord), { t, n: 5, span: RISE, g: CHIME.g * 0.8, x: pan });
      strike(chord[0] * 2, t + RISE, 0.11, pan);
      const at = seat(pan, near);
      const e = gain(0, at);
      e.gain.setValueAtTime(0, t);
      e.gain.linearRampToValueAtTime(0.1, t + RISE);
      e.gain.setTargetAtTime(0, t + RISE, 0.4);
      const end = t + RISE + 2.4;
      const [low, high] = [chord[1], chord[2] * 2];
      const o = osc(ROOT * low, 0, gain(0.5, e), t, end);
      const s = ctx.createBufferSource();
      s.buffer = breath;
      s.loop = true;
      const b = filter('bandpass', ROOT * low * 2, 9, gain(2.4, e));
      s.connect(b);
      for (const [f, k] of [[o.frequency, 1], [b.frequency, 2]] as const) {
        f.setValueAtTime(ROOT * low * k, t);
        f.exponentialRampToValueAtTime(ROOT * high * k, t + RISE);
      }
      s.start(t, Math.random() * 4);
      s.stop(end);
      o.onended = () => { at.disconnect(); };
    },
    // più si preme più l'accordo sale, un gradino della scala alla volta, fino all'ottava
    hold: (v) => holdAir(0.062 * v, v, ways[0].map((k) => tune.climb(k, Math.round(v * 5))), 0),
    open: () => {
      inside = true;
      light(0.5);
      swell(chord.slice(2).map((k) => k * 2), { t: ctx.currentTime, up: 0.16, hold: 0.6, down: 3, g: 0.12, gap: 0.085, near: 0.45 });
    },
    close: () => {
      inside = false;
      light(0.7);
      swell(chord.slice(0, 3).reverse(), { t: ctx.currentTime, up: 0.14, hold: 0.4, down: 2.4, g: 0.055, gap: 0.085, near: 0.45 });
    },
    photo: () => {
      const i = photos++ % 3;
      tone(chord[2 + i] * 2, { t: ctx.currentTime, up: 0.12, hold: 0.2, down: 2, g: 0.14, near: 0.6, pan: [-0.5, 0.4, 0][i] });
    },
    // un accordo che resta sospeso e poi si risolve
    call: () => {
      const t = ctx.currentTime;
      swell([1, 3, 6, 9].map(tune.at), { t, up: 0.16, hold: 0.8, down: 1.8, g: 0.055, gap: 0.05, near: 0.45 });
      swell([...tune.chord(0), tune.at(12)], { t: t + 1, up: 0.6, hold: 1.2, down: 4.2, g: 0.045, gap: 0.09, near: 0.25 });
    },
    // il colpo della sfera ai contatti: le armoniche servono alle casse piccole, che la nota grave non la danno
    beat: (v) => {
      const t = ctx.currentTime;
      const f = ROOT * tune.chord(0)[0];
      const e = gain(0, veil);
      const end = t + 2.6;
      const low = osc(f, 0, e, t, end);
      osc(f * 2, 0, gain(0.7, e), t, end);
      osc(f * 3, 0, gain(0.2, e), t, end);
      e.gain.setValueAtTime(0, t);
      e.gain.setTargetAtTime(0.017 * v, t, 0.07);
      e.gain.setTargetAtTime(0, t + 0.16, 0.22);
      low.onended = () => e.disconnect();
    },
    rest: () => {
      if (resting) return;
      resting = true;
      sung = clock.n;
      const t = ctx.currentTime;
      sky.gain.cancelScheduledValues(t);
      sky.gain.setTargetAtTime(SKY.idle, t, 2.4);
      light(2);
    },
    // il risveglio: il disco riprende giri, un colpo sulla nota di casa, e una corsa di note che si alza come le luci in sala
    wake: () => {
      if (!resting) return;
      resting = false;
      const t = ctx.currentTime;
      rack.pace(1, 0.16);
      stirred = 0;
      stir();
      veil.frequency.cancelScheduledValues(t);
      veil.frequency.setTargetAtTime(VEIL.sheet * 1.2, t, 0.08);
      veil.frequency.setTargetAtTime((inside ? VEIL.sheet : VEIL.scene) * (mood.fx.veil ?? 1), t + 0.7, 0.8);
      strike(tune.chord(0)[0], t, 0.15, 0);
      strike(tune.chord(0)[0] * 2, t + 0.012, 0.07, 0);
      const run = tune.between(3.7, 15);
      run.forEach((k, i) => {
        const u = i / (run.length - 1);
        strike(k, t + 0.05 + 0.52 * u ** 0.85, 0.034 * (0.5 + 0.5 * u), u * 1.4 - 0.7);
      });
      sprinkle(ladderOf(chord), { t: t + 0.5, n: 5, span: 0.4, g: CHIME.g * 0.8, x: 0.3, at: 0.4 });
    },
  };
};
