// Lo spartito: con quali note, in che tonalità e con quale effetto suona ogni progetto e ogni sezione. È la parte sonora
// del design system e si legge come i colori in accents.ts: qui si decide, aria.ts suona.
//
// Due regole tengono insieme tutto. La prima: in ogni momento il sito usa cinque note sole, e fra loro non ce ne sono due
// a un semitono. Le cinque note sono quelle dell'accordo che sta passando: quando il fondo si sposta si spostano anche i
// gesti, e fra un accordo e il prossimo ne cambiano al massimo due. Così tutto resta intonato, ma niente resta fermo.
// La seconda: quello che non decide chi visita lo decide la sezione aurea. Dice quando cade un accento, dove va l'accordo
// e quanto dura una frase, così il fondo non si ripete mai e non suona mai a caso.

/** Il Mi più grave della chitarra, accordato come tutti gli strumenti: le altre note si contano in semitoni da qui. */
export const ROOT = 82.41;
export const up12 = (n: number): number => 2 ** (n / 12);
export const semis = (ratio: number): number => Math.round(12 * Math.log2(ratio));

/** La sezione aurea. */
export const PHI = (Math.sqrt(5) - 1) / 2;
/**
 * Dove cade il passo `n` se ogni volta si avanza di una sezione aurea di giro, da 0 a 1. È il modo in cui il girasole mette
 * i semi: riempie tutto lo spazio in modo regolare e non torna mai due volte nello stesso punto.
 */
export const golden = (n: number, from = 0): number => { const x = n * PHI + from; return x - Math.floor(x); };
/**
 * La potenza della sezione aurea più vicina a un colpo ogni `gap` secondi, contando a passi di `beat`. Tenendo solo i passi
 * sotto questa soglia i colpi cadono a distanze che stanno fra loro come due numeri di Fibonacci: un ritmo, mai un giro uguale.
 */
export const thin = (beat: number, gap: number): number => PHI ** Math.max(1, Math.round(Math.log(beat / gap) / Math.log(PHI)));

/** I modi: le stesse cinque distanze, cominciate da una nota diversa. */
const MODES = {
  maggiore: [0, 2, 4, 7, 9],
  minore: [0, 3, 5, 7, 10],
  sospesa: [0, 2, 5, 7, 9],
};

/** Gli effetti di un luogo. Quello che non è scritto è spento. */
export interface Fx {
  /** altre voci attorno, un po' più in là: quante se ne sentono (0–1), quanto ondeggiano in centesimi di semitono, e ogni quanti secondi */
  chorus?: [mix: number, cents: number, every: number];
  /** il fondo che pulsa: quanto (0–1) e quante volte al secondo. `pump` lo schiaccia sul colpo, come la cassa in un pezzo techno */
  trem?: [depth: number, hz: number, pump?: boolean];
  /** il fondo che passa da un orecchio all'altro: quanto largo (0–1) e in quanti secondi */
  pan?: [width: number, every: number];
  /** l'eco: ogni quanti secondi, quanta ne torna indietro (0–1), quanta se ne sente */
  echo?: [time: number, back: number, mix: number];
  /** il nastro che ondeggia: centesimi di semitono e secondi per oscillazione */
  wow?: [cents: number, every: number];
  /** una lama che attraversa lo spettro dal grave all'acuto: quanti decibel, in quanti secondi */
  sweep?: [db: number, every: number];
  /** quanto è chiaro il fondo, rispetto al solito */
  veil?: number;
  /** quanta stanza, rispetto al solito */
  room?: number;
  /** quanto è forte il fondo: gli effetti aggiungono voci, e senza questo ogni posto avrebbe un volume suo */
  level?: number;
}

/** Chi suona una firma: il fiato di Aria, il tamburo o il carillon. */
export type Player = 'fiato' | 'hang' | 'carillon';

export interface Mood {
  /** la nota di base, in semitoni dal Mi grave */
  key: number;
  mode: keyof typeof MODES;
  /** l'accordo che suonano le mani: gradini della scala, contati dalla sua nota di base */
  shape: number[];
  /** l'accordo che resta acceso sotto: meno note e più larghe, scelte perché si senta subito in che tonalità si è */
  bed: number[];
  /**
   * Il giro d'accordi. Di ognuno: a quanti semitoni sta la sua nota di base da quella del luogo, e in che modo. Il primo è casa,
   * tranne nel metodo, che ha un accordo per fase e ci arriva solo atterrando.
   * Nessuna nota sta in più di due accordi di fila: con tre si sentirebbe lei, ferma, e non il giro.
   */
  turns: [from: number, mode: keyof typeof MODES][];
  /** il passo del ritmo, in secondi */
  beat: number;
  /** le note di carillon di un clic: quante, e in quanti secondi */
  chime: [n: number, span: number];
  /** la firma: le poche note con cui un luogo si presenta. Chi la suona, e per ogni nota il suo gradino e dopo quanti passi arriva */
  sign: [by: Player, notes: [degree: number, after: number][]];
  /** cosa trasmette il segnale, in codice Morse: un progetto la sua iniziale */
  morse: string;
  /** su che gradino sta l'accordo a ogni tappa del luogo. Il metodo sale di uno alla volta, e atterrando torna sulla nota di casa */
  path?: number[];
  fx: Fx;
}

/**
 * Le tonalità. Fra un progetto e il successivo cambia al massimo una nota su cinque, due nei salti più lunghi:
 * scorrendo si sente di essere altrove, e la coda di un lavoro non stona mai sull'altro.
 */
export const SCORE: Record<string, Mood> = {
  casa: { /* Mi maggiore */ key: 0, mode: 'maggiore', shape: [0, 3, 6, 7, 9], bed: [0, 3, 7, 10], turns: [[0, 'maggiore'], [9, 'minore'], [2, 'minore'], [7, 'maggiore']], beat: 0.5, chime: [3, 0.15], morse: '--', sign: ['fiato', [[5, 0], [8, 0.8], [12, 1.6]]], fx: { level: 0.8, chorus: [0.25, 6, 5] } },
  // un festival: tante voci che entrano una sull'altra, nessuna davanti
  'life-design-festival': { /* La maggiore */ key: 5, mode: 'maggiore', shape: [0, 3, 5, 7, 9], bed: [0, 3, 5, 7, 10], turns: [[0, 'maggiore'], [7, 'maggiore'], [5, 'maggiore'], [2, 'minore']], beat: 0.42, chime: [4, 0.2], morse: '.-..', sign: ['fiato', [[5, 0], [7, 0.3], [8, 0.6], [10, 0.9], [12, 1.2]]], fx: { level: 0.7, chorus: [0.65, 11, 3.6], veil: 1.15 } },
  // un corteo: il fondo va a passo di marcia, i tamburi davanti, e una lama passa per tutto lo spettro come i colori di una bandiera
  'potenza-basilicata-pride': { /* Re maggiore */ key: -2, mode: 'maggiore', shape: [0, 3, 5, 7, 8], bed: [0, 3, 5, 7], turns: [[0, 'maggiore'], [2, 'minore'], [5, 'maggiore'], [7, 'maggiore']], beat: 0.3, chime: [5, 0.17], morse: '.--.', sign: ['hang', [[8, 0], [8, 0.75], [10, 1], [12, 2], [11, 2.75], [13, 3]]], fx: { trem: [0.34, 1.9], sweep: [7, 8], veil: 1.35 } },
  // uno studio di registrazione: le sei corde a vuoto della chitarra, e il rimbalzo corto di una stanza trattata
  'nucleo-sonoro': { /* Mi minore */ key: 0, mode: 'minore', shape: [0, 2, 4, 6, 8], bed: [0, 3, 6, 10], turns: [[0, 'minore'], [5, 'minore'], [10, 'maggiore'], [3, 'maggiore']], beat: 0.5, chime: [2, 0.21], morse: '-.', sign: ['fiato', [[0, 0], [2, 0.16], [4, 0.32], [6, 0.48], [8, 0.64], [10, 0.8]]], fx: { level: 1.25, echo: [0.089, 0.3, 0.42], room: 0.7 } },
  // un'etichetta techno: 118 battiti, il fondo schiacciato dalla cassa e l'eco che cade fuori dal tempo
  'basic-records': { /* Fa# minore */ key: 2, mode: 'minore', shape: [0, 3, 5, 6, 9], bed: [0, 3, 6, 10], turns: [[0, 'minore'], [10, 'maggiore'], [8, 'maggiore'], [7, 'minore']], beat: 60 / 118 / 2, chime: [2, 0.127], morse: '-...', sign: ['hang', [[5, 0], [9, 1.5], [8, 3]]], fx: { trem: [0.42, 118 / 60, true], echo: [(60 / 118) * 0.75, 0.55, 0.4], veil: 0.8 } },
  // i camion con la pubblicità: il suono arriva da una parte, passa e se ne va
  'dido-adv': { /* Si maggiore */ key: -5, mode: 'maggiore', shape: [0, 3, 6, 7, 8], bed: [0, 3, 7, 10], turns: [[0, 'maggiore'], [2, 'minore'], [4, 'minore'], [5, 'maggiore']], beat: 0.34, chime: [3, 0.11], morse: '-..', sign: ['fiato', [[13, 0], [12, 1], [10, 2.2]]], fx: { level: 0.8, pan: [0.8, 6.5], wow: [10, 3.2], veil: 1.2 } },
  // una casa di notte: un nastro un po' consumato, una stanza grande, il carillon che rallenta
  magnolia: { /* Do# minore */ key: -3, mode: 'minore', shape: [0, 3, 6, 8, 9], bed: [0, 3, 6, 8], turns: [[0, 'minore'], [5, 'minore'], [10, 'maggiore'], [3, 'maggiore']], beat: 0.62, chime: [3, 0.34], morse: '--', sign: ['carillon', [[8, 0], [10, 0.5], [11, 1.05], [13, 1.7]]], fx: { level: 0.65, wow: [7, 1.7], room: 1.35, veil: 0.75 } },
  // il segnale è la V, la lettera che i radioamatori mandano in prova
  tutti: { /* Mi maggiore */ key: 0, mode: 'maggiore', shape: [0, 3, 6, 7, 9], bed: [0, 3, 7, 10], turns: [[0, 'maggiore'], [2, 'minore'], [7, 'maggiore'], [9, 'minore']], beat: 0.38, chime: [3, 0.15], morse: '...-', sign: ['carillon', [[5, 0], [7, 0.4], [8, 0.8], [10, 1.2], [12, 1.6], [13, 2]]], fx: { chorus: [0.45, 8, 4] } },
  // lo spazio in affitto: né maggiore né minore, perché quello lo decide chi arriva. Asciutto come un jingle
  // il segnale è un punto interrogativo
  tuo: { /* Si sospeso */ key: -5, mode: 'sospesa', shape: [0, 3, 5, 8, 10], bed: [0, 2, 5, 8], turns: [[0, 'sospesa'], [7, 'minore'], [5, 'sospesa']], beat: 0.36, chime: [3, 0.12], morse: '..--..', sign: ['hang', [[5, 0], [7, 1], [8, 1.5], [10, 2.5]]], fx: { level: 1.15, room: 0.6, veil: 1.3 } },
  metodo: { /* Mi maggiore */ key: 0, mode: 'maggiore', shape: [0, 3, 6, 7, 9], bed: [0, 3, 7, 10], turns: [[9, 'minore'], [7, 'maggiore'], [2, 'minore'], [5, 'maggiore'], [0, 'maggiore']], beat: 0.4, chime: [3, 0.15], morse: '--', sign: ['fiato', [[6, 0]]], path: [1, 2, 3, 4, 5], fx: { level: 0.9, echo: [0.233, 0.3, 0.16], room: 0.85 } },
  // la quarta al posto della terza: resta in sospeso, e si scioglie arrivando ai contatti
  io: { /* Mi sospeso */ key: 0, mode: 'sospesa', shape: [0, 2, 5, 7, 8], bed: [0, 2, 5, 8], turns: [[0, 'sospesa'], [2, 'minore'], [7, 'maggiore'], [9, 'minore']], beat: 0.55, chime: [3, 0.18], morse: '..', sign: ['fiato', [[5, 0], [7, 0.8], [8, 1.8]]], fx: { chorus: [0.35, 8, 6], wow: [4, 5], veil: 0.9 } },
  // il segnale è la K: alla radio vuol dire «passo, tocca a te»
  contatti: { /* Mi maggiore */ key: 0, mode: 'maggiore', shape: [0, 3, 6, 7, 9], bed: [0, 3, 5, 7], turns: [[0, 'maggiore'], [7, 'maggiore'], [5, 'maggiore'], [2, 'minore']], beat: 0.6, chime: [3, 0.15], morse: '-.-', sign: ['fiato', [[5, 0], [8, 0.7], [10, 1.5], [12, 2.4]]], fx: { level: 0.8, chorus: [0.3, 6, 5] } },
};
/** Un progetto nuovo suona come casa finché non ha la sua riga qui sopra. */
export const moodOf = (place: string): Mood => SCORE[place] ?? SCORE.casa;

/** Le note di un luogo, viste dagli strumenti: rapporti con ROOT, non semitoni. */
export interface Tune {
  /** la nota `i` della scala: 0 è la base, 5 la stessa un'ottava sopra */
  at: (i: number) => number;
  /** l'accordo sul gradino `d`, e quello che gli resta acceso sotto. Sempre nello stesso registro: cambiando armonia non si salta in alto o in basso */
  chord: (d: number) => number[];
  bed: (d: number) => number[];
  /** la quinta sopra questa nota è nella scala: gli strumenti la risuonano da soli, e dove non c'è va tolta */
  fifth: (ratio: number) => boolean;
  /** la nota, in semitoni da ROOT, è fra le cinque del luogo */
  has: (n: number) => boolean;
  /** una nota della scala, `steps` gradini più in su */
  climb: (ratio: number, steps: number) => number;
  /** i gradini della scala fra due altezze, dal basso */
  between: (low: number, high: number) => number[];
}
export const tuneOf = ({ key, mode, shape, bed }: Mood): Tune => {
  const row = MODES[mode];
  const at = (i: number) => up12(key + row[((i % 5) + 5) % 5] + 12 * Math.floor(i / 5));
  const place = (n: number) => row.indexOf((((n - key) % 12) + 12) % 12);
  // la nota di base sta sempre fra il Do e il Do dell'ottava dopo: più sotto un portatile non la suona
  const build = (steps: number[], d: number) => { const fold = 2 ** Math.floor(Math.log2(1.6 / at(d))); return steps.map((s) => at(d + s) * fold); };
  return {
    at,
    chord: (d) => build(shape, d),
    bed: (d) => build(bed, d),
    fifth: (r) => place(semis(r) + 7) >= 0,
    has: (n) => place(n) >= 0,
    climb: (r, steps) => { const n = semis(r), i = Math.max(0, place(n)); return at(i + 5 * Math.floor((n - key) / 12) + steps); },
    between: (low, high) => Array.from({ length: 40 }, (_, i) => at(i - 10)).filter((r) => r >= low * 0.999 && r <= high * 1.001),
  };
};

/** Le due durate di un accordo, in secondi: due numeri di Fibonacci, quindi una è la sezione aurea dell'altra. Più lunghe, e il fondo sembra fermo. */
const PHRASE = [8, 5];
/** Un accordo su quanti, dopo il primo giro, lascia il posto al suo parente: stesse note, un'altra al basso. */
const KIN = 0.3;
/**
 * L'accordo `n` del giro di un luogo, e quanti secondi dura. L'ordine è quello dello spartito; durate e scambi li decide
 * la sezione aurea, così il giro si riconosce ma non torna mai uguale.
 */
export const phraseOf = ({ turns }: Mood, n: number): { turn: [number, keyof typeof MODES]; seconds: number } => {
  const [from, mode] = turns[n % turns.length];
  const swap = n >= turns.length && golden(n, 0.5) < KIN && mode !== 'sospesa';
  const turn: [number, keyof typeof MODES] = !swap ? [from, mode] : mode === 'maggiore' ? [(from + 9) % 12, 'minore'] : [(from + 3) % 12, 'maggiore'];
  return { turn, seconds: PHRASE[golden(n) < PHI ? 0 : 1] };
};
/** Come si dispone un accordo che non è nel modo del luogo: la terza sta su un gradino diverso, e con le voci di casa si perderebbe. */
const VOICES: Record<keyof typeof MODES, Pick<Mood, 'shape' | 'bed'>> = {
  maggiore: { shape: [0, 3, 6, 7, 9], bed: [0, 3, 7, 10] },
  minore: { shape: [0, 3, 5, 6, 9], bed: [0, 3, 6, 10] },
  sospesa: { shape: [0, 3, 5, 7, 8], bed: [0, 3, 7, 10] },
};
/** Le note di un luogo mentre passa uno dei suoi accordi: la nota di base si prende dalla parte più vicina, su o giù, o i gesti salterebbero d'ottava. */
export const turned = (mood: Mood, [from, mode]: [number, keyof typeof MODES]): Tune =>
  tuneOf({ ...mood, ...(mode === mood.mode ? {} : VOICES[mode]), key: mood.key + (from > 6 ? from - 12 : from), mode });

/**
 * La melodia del riposo, da 0 (la nota più bassa) a 1: due onde i cui periodi non hanno misura comune. Sale e scende
 * per gradi vicini, come una voce, e non ripassa mai dalla stessa frase.
 */
export const wander = (n: number): number => 0.5 + 0.31 * Math.sin(2 * Math.PI * n * PHI ** 5) + 0.17 * Math.sin(2 * Math.PI * n * PHI ** 4 + 1);

/** Le note di un accordo in tutte le ottave, fra due altezze, dal basso. */
export const spreadOf = (chord: number[], low: number, high: number): number[] =>
  [0.25, 0.5, 1, 2, 4, 8, 16, 32].flatMap((k) => chord.map((n) => n * k)).filter((n) => n >= low * 0.999 && n <= high * 1.001).sort((a, b) => a - b)
    .reduce<number[]>((o, n) => (o.length && n / o[o.length - 1] < 1.09 ? o : [...o, n]), []);
/** Le prime `n` da `low` in su, almeno una quarta scarsa l'una dall'altra: più vicine, in basso, si urtano in un ronzio. */
export const wideOf = (chord: number[], low: number, n: number): number[] =>
  spreadOf(chord, low, low * 16).reduce<number[]>((o, c) => (o.length < n && (!o.length || c / o[o.length - 1] >= 1.3) ? [...o, c] : o), []);

/** La nota di una lettera: sempre la stessa, così un nome ha la sua melodia. Dieci gradini, due ottave. */
export const letterNote = (c: string): number => Math.floor(10 * golden(c.toLowerCase().normalize('NFD').charCodeAt(0)));
