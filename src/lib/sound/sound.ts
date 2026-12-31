// L'interruttore del suono e quello che succede attorno: all'arrivo il sito tace, si accende solo da «Suono»,
// e alla visita dopo se lo ricorda. Chi non lo accende non scarica niente in più.

import { paceNow } from '@/lib/drift';
import type { ShapeTouch } from '@/lib/scene/engine';
import type { Aria, Sing, Spot } from './aria';

const KEY = 'mc-suono';
/** Un cambio di lavoro suona solo se ci si ferma: scorrendo in fretta gli accordi si accavallerebbero. */
const SETTLE_MS = 90;
/** Il battito suona quando la sfera comincia a gonfiarsi, e si riarma quando si è sgonfiata. */
const BEAT = { on: 0.3, off: 0.15 };
/** A quanto corrono lo scroll delle scene (tappe al secondo), quello delle schede e il mouse (pixel al secondo) quando sono al massimo. */
const FULL = { trip: 1.3, sheet: 1300, hand: 1700 };
/** Due note sotto la mano non si toccano: sotto questo tempo diventano un ronzio. */
const NOTE_MS = 85;
/** Due onde sulla forma non si accavallano: il primo gesto dopo l'idle ne fa partire una da sé, e il clic ne porta un'altra. */
const WAVE_MS = 220;
/** Quanto brilla un clic sulla scena: lì la voce è dell'onda, che parte quando si lascia. */
const SOFT = 0.35;
/** Un dito che si sposta più di così, in pixel, stava scorrendo: non è un clic. */
const SLIP = 10;
/** Il mouse che passa sulla scena suona come un dito su un'arpa: quante corde, e quanto deve correre per pizzicarle. */
const STRINGS = 9;
const PLUCK = 0.16;
const TOUCHABLE = 'a,button,[role=button],.gd-zone,input,textarea,.ms-card,.city';
/**
 * Quello che si sceglie fra tanti uguali (i giorni di un mese, le città, le cime) suona come le note di un hang: `data-hang`
 * dice quale. Passandoci sopra si sfiora, premendo si suona.
 */
const TUNED = '[data-hang]';
/** I numeri che partono insieme, entro questo tempo, si accordano fra loro invece di fare tutti la stessa nota. */
const CHORD_MS = 400;
/** Una scritta finita: dopo questa pausa il nome si riascolta intero. */
const NAME_MS = 750;

let on = false;
let ctx: AudioContext | null = null;
let aria: Aria | null = null;
/** Quello che esce davvero dalle casse: la barra in fondo lo guarda per muoversi con lui. */
let tap: AnalyserNode | null = null;
const wave = new Float32Array(1024);
let spot: Spot = { place: 'casa', step: 0 };
let timer = 0;
let sleep = 0;
let waveAt = 0;
let ready = true;
/** il sito riposa: lo dice la scena, dopo un po' che nessuno tocca niente */
let asleep = false;
/** chi l'ha spento da sé in questa visita non lo ritrova acceso premendo play */
let refused = false;
let reels = { n: 0, at: 0 };
let typed = 0;
/** quello che si muove, raccolto dagli eventi e letto a ogni fotogramma */
const move = { T: 0, seenT: 0, sheet: 0, back: false, hand: 0, x: 0.5, y: 0.5, hold: 0, trip: 0, stroke: 0, string: -1, at: 0 };
let noteAt = 0;
let raf = 0;
/** chi vuole vedere le note della melodia mentre cadono: la nebulosa ci accende un anello */
let singer: ((x: number, y: number) => void) | null = null;
const sing: Sing = (x, y, at) => {
  if (singer && ctx) setTimeout(() => { if (on && asleep) singer?.(x, y); }, Math.max(0, (at - ctx.currentTime + (ctx.outputLatency || 0)) * 1000));
};
/** i video che stanno parlando: finché ce n'è uno il fondo si ritira */
const talking = new Set<HTMLMediaElement>();
const heard = new Set<() => void>();

const remember = (v: boolean) => {
  try { if (v) localStorage.setItem(KEY, '1'); else localStorage.removeItem(KEY); } catch { /* navigazione privata: si riparte in silenzio */ }
};
const remembered = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } };

const tell = () => heard.forEach((f) => f());
const set = (v: boolean) => { on = v; tell(); };
const loud = () => (talking.size ? 0.12 : 1);

/** Va chiamata dentro un gesto: i browser non lasciano suonare una pagina che nessuno ha toccato. */
const start = async (): Promise<void> => {
  if (on) return;
  set(true);
  clearTimeout(sleep);
  try {
    // la latenza più bassa: un suono che arriva un decimo di secondo dopo il gesto non sembra più suo
    ctx ??= new AudioContext({ latencyHint: 'interactive' });
    void ctx.resume();
    if (!aria) {
      const { makeAria } = await import('./aria');
      if (!tap) {
        tap = ctx.createAnalyser();
        tap.fftSize = wave.length;
        tap.connect(ctx.destination);
      }
      aria ??= makeAria(ctx, tap, sing);
    }
    // nel frattempo si può averlo già spento
    if (!on) return;
    aria.start(spot);
    tell();
    // anche il clic che lo accende deve farsi sentire: il fondo da solo ci mette due secondi ad arrivare
    aria.spark(move.x);
    follow();
    if (talking.size) aria.level(loud());
  } catch {
    set(false);
  }
};
/** Il posto per una nota sotto la mano, se quella prima ha avuto il tempo di finire. */
const free = () => {
  const now = performance.now();
  if (!on || now - noteAt < NOTE_MS) return false;
  noteAt = now;
  return true;
};
/** Una nota breve; la sceglie la posizione, così ogni punto dello schermo ha la sua. */
const note = (x: number, y: number, g: number) => { if (free()) aria?.note(Math.floor(x * 5) + Math.floor(y * 4), x, g); };
const tuned = (el: Element | null) => { const n = el?.closest<HTMLElement>(TUNED)?.dataset.hang; return n === undefined ? null : Number(n); };
/** Si passa sopra a qualcosa che si può toccare. */
const graze = (el: Element, x: number, y: number) => {
  const n = tuned(el);
  if (n === null) note(x, y, 0.13);
  else if (free()) aria?.hang(n, 0.055, x);
};

const smooth = (from: number, to: number, dt: number) => from + (to - from) * (1 - Math.exp(-dt * (to > from ? 30 : 9)));

/** A ogni fotogramma: la velocità di quello che si muove diventa aria. */
const follow = () => {
  cancelAnimationFrame(raf);
  move.at = performance.now();
  move.seenT = move.T;
  const tick = () => {
    raf = requestAnimationFrame(tick);
    const now = performance.now();
    const dt = Math.min(0.1, (now - move.at) / 1000);
    if (!aria || dt < 0.012) return;
    move.at = now;
    aria.tick(paceNow());
    const dT = move.T - move.seenT;
    move.seenT = move.T;
    // un salto dal menu non è un viaggio: niente raffica
    const trip = Math.abs(dT) > 0.6 ? 0 : Math.abs(dT) / dt / FULL.trip;
    const sheet = Math.abs(move.sheet) / dt / FULL.sheet;
    if (trip > 0.02) move.back = dT < 0;
    else if (sheet > 0.02) move.back = move.sheet < 0;
    move.sheet = 0;
    move.trip = smooth(move.trip, Math.min(1, Math.max(trip, sheet)), dt);
    move.stroke = smooth(move.stroke, Math.min(1, move.hand / dt / FULL.hand), dt);
    move.hand = 0;
    aria.flow(move.trip < 0.01 ? 0 : move.trip, !move.back);
    aria.stroke(move.stroke < 0.01 ? 0 : move.stroke, move.x, move.y);
    aria.hold(move.hold < 0.02 ? 0 : move.hold);
    const string = Math.floor(move.x * STRINGS);
    if (string !== move.string) {
      if (move.string >= 0 && move.stroke > PLUCK) note(move.x, move.y, 0.035 + 0.06 * move.stroke);
      move.string = string;
    }
  };
  raf = requestAnimationFrame(tick);
};

const stop = (s = 1.2) => {
  set(false);
  cancelAnimationFrame(raf);
  aria?.stop(s);
  clearTimeout(sleep);
  // a suono finito il motore si ferma davvero: in pausa non consuma batteria
  sleep = window.setTimeout(() => { if (!on) void ctx?.suspend(); }, s * 1700 + 200);
};

export const sound = {
  toggle: () => { remember(!on); refused = on; if (on) stop(); else void start(); },
  /** premendo play si guarda il sito come un video, e un video ha l'audio */
  invite: () => { if (!on && !refused) void start(); },
  isOn: () => on,
  /** la tonalità che si sente, da scrivere accanto all'interruttore */
  key: () => (on ? aria?.key() ?? '' : ''),
  subscribe: (f: () => void) => { heard.add(f); return () => { heard.delete(f); }; },

  /** il luogo dello spartito in cui si è: un progetto, o una parte del sito */
  place: (at: Spot) => {
    spot = at;
    clearTimeout(timer);
    timer = window.setTimeout(() => { if (on) { aria?.place(spot); tell(); } }, SETTLE_MS);
  },
  /** si parte verso la tappa `i` */
  step: (at: Spot, i: number) => { if (on) aria?.step(at, i); },
  play: (what: 'open' | 'close' | 'photo' | 'call') => { if (on) aria?.[what](); },
  /** la forma ha raccolto un gesto: un'onda che la attraversa, o la terra che si alza */
  touch: ({ kind, x, y, side, k }: ShapeTouch) => {
    const now = performance.now();
    if (!on) return;
    if (kind === 'mound') { aria?.mound(x, side); return; }
    // il primo gesto dopo il riposo arriva qui nell'istante in cui succede, prima che la scena si sia riaperta
    if (asleep) aria?.wake();
    if (now - waveAt < WAVE_MS) return;
    waveAt = now;
    aria?.wave(x, y, side, k);
  },
  /** `f` riceve ogni nota della melodia del riposo nell'istante in cui si sente */
  singTo: (f: (x: number, y: number) => void) => { singer = f; return () => { singer = null; }; },
  /** la ghiera che scatta su una tappa: girandola in fretta gli scatti si diradano */
  notch: (i: number) => { if (free()) aria?.hang(i, 0.11, 0.5); },
  /** un numero che gira: fra quanti secondi si ferma ogni cifra */
  reel: (lands: number[]) => {
    const now = performance.now();
    reels = { n: now - reels.at < CHORD_MS ? reels.n + 1 : 0, at: now };
    if (on) aria?.reel(reels.n, lands);
  },
  /** un nome che si scrive: ogni lettera ha la sua nota, e finito di scrivere si riascolta tutto */
  type: (text: string, was: string) => {
    clearTimeout(typed);
    if (!on) return;
    if (text.length === was.length + 1) aria?.letter(text[text.length - 1]);
    if (text.trim().length > 1) typed = window.setTimeout(() => { if (on) aria?.name(text); }, NAME_MS);
  },
  /** quanto si sente adesso, da 0 a 1, e quanto è acuto, in hertz. Null quando il sito tace */
  hear: (): { v: number; hz: number } | null => {
    if (!on || !tap || !ctx) return null;
    tap.getFloatTimeDomainData(wave);
    let sum = 0, turns = 0;
    for (let i = 0; i < wave.length; i++) {
      sum += wave[i] * wave[i];
      if (i && wave[i] * wave[i - 1] < 0) turns++;
    }
    // il fondo sta attorno a .01, un gesto a .1: la radice li tiene visibili tutti e due
    return { v: Math.min(1, Math.sqrt(Math.sqrt(sum / wave.length) / 0.16)), hz: (turns * ctx.sampleRate) / (2 * wave.length) };
  },
  /** a ogni fotogramma: dove si è nel viaggio, quanto si sta premendo la nebulosa, quanto è gonfia la sfera dei contatti, se il sito riposa */
  frame: (T: number, hold: number, beat: number, idle: boolean) => {
    move.T = T;
    move.hold = hold;
    if (beat > BEAT.on && ready) { ready = false; if (on) aria?.beat(1); }
    else if (beat < BEAT.off) ready = true;
    if (idle !== asleep) { asleep = idle; if (on) { if (idle) aria?.rest(); else aria?.wake(); } }
  },
};

/**
 * Le regole di buona educazione, valide finché la pagina è aperta. `page`: la pagina scorre da sola, come il CV,
 * e il suo scroll suona come quello di una scheda. Nel sito invece lo racconta la scena.
 */
export const mindSound = (page = false): (() => void) => {
  const listen = (e: Event) => {
    const v = e.target;
    if (!(v instanceof HTMLMediaElement)) return;
    const was = talking.size;
    if (!v.paused && !v.ended && !v.muted && v.volume > 0) talking.add(v); else talking.delete(v);
    if (on && was !== talking.size) aria?.level(loud());
  };
  const hide = () => {
    if (!on || !ctx) return;
    if (document.hidden) { aria?.level(0, 0.15); clearTimeout(sleep); sleep = window.setTimeout(() => { if (document.hidden) void ctx?.suspend(); }, 700); }
    else { clearTimeout(sleep); void ctx.resume(); aria?.level(loud(), 0.6); }
  };
  // chi l'aveva acceso l'altra volta lo ritrova al primo tocco; se il tocco è sull'interruttore decide quello
  const first = (e: Event) => {
    if ((e.target as Element | null)?.closest?.('.snd')) { unarm(); return; }
    unarm();
    void start();
  };
  const TOUCH = ['pointerup', 'keydown'] as const;
  const unarm = () => TOUCH.forEach((n) => removeEventListener(n, first, true));
  if (remembered()) TOUCH.forEach((n) => addEventListener(n, first, true));
  // la mano: dove passa, dove si posa, cosa tocca. Un ascolto solo per tutta la pagina, così vale anche per quello che verrà
  let over: Element | null = null;
  const place = (e: PointerEvent) => { const x = e.clientX / innerWidth, y = e.clientY / innerHeight; return [x, y] as const; };
  const glide = (e: PointerEvent) => {
    if (!on) return;
    const [x, y] = place(e);
    move.hand += Math.hypot((x - move.x) * innerWidth, (y - move.y) * innerHeight);
    move.x = x;
    move.y = y;
    const el = e.pointerType === 'mouse' ? (e.target as Element | null)?.closest?.(TOUCHABLE) ?? null : null;
    if (el !== over) { over = el; if (el) graze(el, x, y); }
  };
  /** Un clic brilla dove si è toccato: sui comandi per intero, sulla scena appena, perché lì il resto lo fa l'onda. */
  const strike = (x: number, el: Element | null) => {
    const k = el?.closest?.(`${TOUCHABLE},.hit`) ? 1 : SOFT;
    const n = tuned(el);
    if (n === null) aria?.press(x, k); else aria?.hang(n, 0.15, x);
    aria?.spark(x, k);
  };
  let finger: { id: number; x: number; y: number; el: Element | null } | null = null;
  const down = (e: PointerEvent) => {
    const el = e.target as Element | null;
    if (!on || el?.closest?.('.snd')) return;
    const [x, y] = place(e);
    move.x = x;
    move.y = y;
    move.string = Math.floor(x * STRINGS);
    if (e.pointerType === 'mouse') strike(x, el);
    // un dito che si posa può essere l'inizio di uno scroll: brilla quando si rialza, se è rimasto dov'era
    else finger = { id: e.pointerId, x: e.clientX, y: e.clientY, el };
  };
  const up = (e: PointerEvent) => {
    const f = finger;
    if (f?.id !== e.pointerId) return;
    finger = null;
    if (!on || e.type !== 'pointerup' || Math.hypot(e.clientX - f.x, e.clientY - f.y) >= SLIP) return;
    // sulla forma il dito che si rialza fa già partire l'onda, con le sue note: due colpi insieme sarebbero uno solo, troppo forte
    const [x] = place(e), t = performance.now();
    setTimeout(() => { if (waveAt < t - 60) strike(x, f.el); });
  };
  // una telefonata, Siri o le cuffie staccate mettono in pausa l'audio dell'iPhone, e non riparte da solo: lo riprende il primo tocco
  const rouse = () => { if (on && ctx && ctx.state !== 'running') void ctx.resume(); };
  // un tasto premuto dalla tastiera arriva come un clic senza mano
  const key = (e: MouseEvent) => {
    const el = e.target as Element | null;
    if (!on || e.detail || !e.isTrusted || !el || el.closest('.snd')) return;
    const r = el.getBoundingClientRect();
    strike((r.left + r.width / 2) / innerWidth, el);
  };
  const tab = (e: FocusEvent) => {
    const el = e.target as Element | null;
    if (!on || !el?.matches?.(':focus-visible')) return;
    const r = el.getBoundingClientRect();
    graze(el, (r.left + r.width / 2) / innerWidth, r.top / innerHeight);
  };
  // le schede e le file scorrono per conto loro, il motore non le vede
  const seen = new WeakMap<Element, number>();
  const roll = (e: Event) => {
    const el = page && e.target === document ? document.documentElement : e.target;
    if (!on || !(el instanceof Element)) return;
    const at = el.scrollTop + el.scrollLeft;
    const d = at - (seen.get(el) ?? at);
    seen.set(el, at);
    if (Math.abs(d) < 600) move.sheet += d;
  };
  addEventListener('pointermove', glide, { passive: true });
  addEventListener('pointerdown', down, { passive: true });
  addEventListener('pointerup', up, { passive: true });
  addEventListener('pointercancel', up, { passive: true });
  addEventListener('click', key, true);
  for (const ev of ['touchend', 'click', 'keydown'] as const) addEventListener(ev, rouse, true);
  document.addEventListener('focusin', tab);
  document.addEventListener('scroll', roll, { passive: true, capture: true });
  const MEDIA = ['play', 'pause', 'ended', 'volumechange', 'emptied'] as const;
  MEDIA.forEach((n) => document.addEventListener(n, listen, true));
  document.addEventListener('visibilitychange', hide);
  return () => {
    unarm();
    removeEventListener('pointermove', glide);
    removeEventListener('pointerdown', down);
    removeEventListener('pointerup', up);
    removeEventListener('pointercancel', up);
    removeEventListener('click', key, true);
    for (const ev of ['touchend', 'click', 'keydown'] as const) removeEventListener(ev, rouse, true);
    document.removeEventListener('focusin', tab);
    document.removeEventListener('scroll', roll, { capture: true });
    MEDIA.forEach((n) => document.removeEventListener(n, listen, true));
    document.removeEventListener('visibilitychange', hide);
    if (on) stop(0.4);
  };
};
