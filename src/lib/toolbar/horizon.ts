// Orizzonte: in fondo allo schermo spunta la cima di un pianeta di polvere, enorme. La tappa in cui si è sta al suo zenit,
// e scorrendo il pianeta gira con la pagina. Sotto il cursore, o toccandolo, sale con tutti i nomi lungo la curva:
// se ne sceglie uno, oppure lo si trascina e il sito scorre con lui. Un clic lo increspa, come le forme.
// È una tela 2D con tredicimila granelli; i nomi sono scritti lettera per lettera, perché seguano la curva.
// Chi usa la tastiera o un lettore di schermo ha gli stessi nomi in un elenco vero (Toolbar.tsx).

import { reducedMotion } from '@/lib/motionPreference';
import { readAccents } from '@/lib/scene/accents';
import { barHeight, isShort } from '@/lib/scene/journey';
import { clamp, lerp, makeRandom, mod, ss, type Vec3 } from '@/lib/scene/math';
import type { Place } from './places';
import { Spring } from './spring';

export interface HorizonDo {
  /** una voce scelta; con l'evento, perché una pagina si possa aprire in un'altra scheda */
  pick: (place: Place, e: PointerEvent) => void;
  /** il pianeta trascinato: a che tappa si è, anche a metà fra due. Null quando si è fermato */
  scrub: (pos: number | null) => void;
  /** lanciato lontano: si va dritti alla tappa su cui si fermerà */
  land: (stop: number) => void;
  /** il cursore è su una voce, o non è più su nessuna */
  point: (place: Place | null, x: number) => void;
  /** quanto si sente adesso, 0–1 */
  hear: () => number;
}

interface Shape {
  /** quanto spunta dal fondo e quanto è curvo, a riposo e alzato */
  h: [number, number];
  R: [number, number];
  /** fin dove si leggono i nomi, dallo zenit in là: oltre, la curva li mette troppo di traverso */
  side: number;
  /** il corpo dei capitoli, delle tappe e del nome a riposo, e quanto stanno sotto il bordo */
  big: number; small: number; now: number;
  dBig: number; dSmall: number; dNow: number;
  /** il vuoto fra due nomi, e quello in più fra due capitoli */
  air: number; gap: number;
  /** quanti granelli, e quanto in fondo arrivano */
  n: number; dep: number;
  narrow: boolean;
}

/** Un angolo occupato, «Suono» o la call: dove finisce e quanto è alto dal fondo. */
interface Corner { x: number; h: number }

const shapeOf = (W: number, H: number): Shape => {
  const low = barHeight(W, H);
  // ai lati il bordo scende sempre degli stessi pixel, qualunque sia la larghezza: agli angoli «Suono» resta sul pianeta
  const bow = (drop: number) => (W * W) / (8 * drop);
  if (isShort(W, H)) return { h: [low, 150], R: [bow(34), bow(110)], side: W * 0.37, big: 34, small: 15, now: 17, dBig: 46, dSmall: 80, dNow: 32, air: 36, gap: 48, n: 7000, dep: 12, narrow: false };
  // sui telefoni stretti i capitoli rimpiccioliscono un po': accanto a quello in cui si è ci deve stare anche il prossimo
  const k = clamp(W / 420, 0.84, 1);
  if (W <= 900 && H >= W) return { h: [low, 190], R: [bow(27), W * 1.15], side: W / 2, big: Math.round(34 * k), small: 16, now: 19, dBig: 46, dSmall: 78, dNow: 37, air: 30 * k, gap: 40 * k, n: Math.round(clamp(W / 440, 0.8, 1.6) * 5200), dep: 13, narrow: true };
  return { h: [low, 206], R: [bow(46), bow(168)], side: W * 0.37, big: 50, small: 18, now: 21, dBig: 66, dSmall: 112, dNow: 43, air: 46, gap: 64, n: Math.round(clamp(W / 1360, 0.7, 1.5) * 13000), dep: 17, narrow: false };
};

/** La polvere ha tre tinte, inchiostro e le due del momento, e sei gradi di luce. */
const TONES = 3, GLOW = 6;
/** L'onda di un clic lungo il bordo: quanto corre, in pixel al secondo, quanto è larga, quanto alza la polvere e in quanto si spegne. */
const KICK = { speed: 760, width: 44, height: 15, fade: 0.6, life: 2.2 };
/** Il cursore di passaggio non lo alza: deve fermarcisi per qualche centesimo di secondo. */
const DWELL = 0.07;
/** Quanto resta su dopo un clic e dopo un tocco, in secondi: col dito i nomi si leggono solo dopo averlo tolto. */
const STAY = { mouse: 1.4, touch: 5, picked: 0.6 };
/** Scelto un nome si abbassa per far vedere dove si è arrivati, e per un po' il cursore che è rimasto lì sopra non lo rialza. */
const QUIET = 1.3;
/** Quanto va avanti da solo quando lo si lancia, in millisecondi alla velocità della mano, e comunque mai più di uno schermo. */
const THROW = { mouse: 260, touch: 420 };
/** Quanto ci si deve spostare perché sia un trascinamento e non un clic mosso. Col dito è la stessa soglia dello scroll (engine.ts). */
const GRAB = 7;
/** Quanto sotto un nome lo si può ancora prendere, in pixel: abbastanza per un dito, non fino in fondo allo schermo. */
const ROW = 30;
/** Il trackpad si è fermato: il pianeta si posa sul nome più vicino. */
const SETTLE = 0.14;
/** Da fermo la polvere luccica piano, e le bastano pochi disegni al secondo. */
const CALM_FPS = 15;

interface Grain { s: number; d: number; q: number; p: number }
/** Una voce indicata: il nome della tappa, o quello grande del suo capitolo. */
interface Mark { k: number; tag: boolean }

export class Horizon {
  private g: CanvasRenderingContext2D;
  private ink: string;
  private ground: string;
  private W = 0;
  private G: Shape = shapeOf(1280, 800);
  /** il fondo dello schermo e quanto è alta la tela */
  private base = 0;
  private top = 0;
  private d = 1;
  private L = 1;
  /** a riposo lo zenit sta nel vuoto fra «Suono» e la call; il nome ci deve stare */
  private rest = 0;
  private calm: { text: string; size: number }[] = [];
  /** dove sta ogni voce lungo il bordo, la stessa cosa per le sole tappe, e da dove a dove va ogni capitolo */
  private S: number[] = [];
  private stopsAt: number[] = [];
  private spans: [number, number][] = [];
  private firsts: number[];
  private tags: { s: number; w: number; on: boolean }[] = [];
  /** quanto si leggono i nomi, tappe e capitoli: compaiono e spariscono nel tempo, così da fermi non ce n'è mai uno a metà */
  private lit: number[] = [];
  private litTags: number[] = [];
  /** fin dove può arrivare la fine di un nome prima di finire sotto «Suono» o la call, a sinistra e a destra */
  private ends = { big: [0, 0], small: [0, 0] };
  private heaps: Grain[][] = [];
  private sizes = new Map<string, { w: number; at: number[] }>();

  private up = new Spring(0, 120, 17);
  private pos = new Spring(0, 300, 32);
  /** dove si è nel sito, sul bordo del pianeta */
  private here = 0;
  private tints: readonly Vec3[] = readAccents();
  private grab: { id: number; x: number; y: number; lx: number; t: number; p: number; v: number; moved: boolean; was: number } | null = null;
  /** lasciato, gira da solo fino a una voce. `flown`: il sito c'è già arrivato. `loose`: gira senza portarsi dietro il sito */
  private coast = false;
  private flown = false;
  private loose = false;
  private hold = 0;
  private over = false;
  private overAt = 0;
  private quiet = 0;
  private hot: Mark | null = null;
  /** la voce su cui sta la tastiera: finché c'è, il pianeta resta su */
  private look: Mark | null = null;
  private down = false;
  /** il trackpad che scorre di lato sopra il pianeta: quando si è mosso l'ultima volta, e dov'è il cursore */
  private turned = 0;
  private mouse: [number, number] = [0, 0];
  private R = 1;
  private cx = 0;
  private cy = 0;
  private warm = 0;
  private kicks: { s: number; t: number; k: number }[] = [];
  private clip = '';
  private clock = 0;
  private drawn = -1;
  private last = '';
  private cost = 0;
  private thin = 1;

  /** Falso con una scheda aperta: il pianeta gira lo stesso, per scegliere, ma la pagina sotto non si muove. */
  scrubs = true;

  constructor(private cv: HTMLCanvasElement, private hit: HTMLElement, private places: Place[], private labels: string[], private act: HorizonDo) {
    this.g = cv.getContext('2d')!;
    const css = getComputedStyle(cv);
    this.ink = css.getPropertyValue('--ink').trim();
    this.ground = css.getPropertyValue('--bg').trim();
    this.firsts = labels.map((_, n) => places.findIndex((p) => p.chapter === n));
    addEventListener('pointermove', this.onMove, { passive: true });
    addEventListener('pointerup', this.onUp);
    addEventListener('pointercancel', this.onUp);
    addEventListener('pointerdown', this.onAway, { passive: true });
    addEventListener('keydown', this.onEsc, true);
    document.addEventListener('pointerleave', this.onLeave);
    hit.addEventListener('pointerdown', this.onDown);
    hit.addEventListener('wheel', this.onWheel, { passive: false });
  }

  dispose(): void {
    removeEventListener('pointermove', this.onMove);
    removeEventListener('pointerup', this.onUp);
    removeEventListener('pointercancel', this.onUp);
    removeEventListener('pointerdown', this.onAway);
    removeEventListener('keydown', this.onEsc, true);
    document.removeEventListener('pointerleave', this.onLeave);
    this.hit.removeEventListener('pointerdown', this.onDown);
    this.hit.removeEventListener('wheel', this.onWheel);
  }

  /** La misura dello schermo, e i due angoli già occupati: «Suono» a sinistra, la call a destra. */
  size(W: number, H: number, left: Corner, right: Corner): void {
    const G = (this.G = shapeOf(W, H));
    this.W = W;
    this.base = H;
    this.top = Math.ceil(G.h[1] + 40);
    this.d = Math.min(3, (devicePixelRatio || 1) * 1.1);
    const [w, h] = [Math.round(W * this.d), Math.round(this.top * this.d)];
    if (this.cv.width !== w || this.cv.height !== h) { this.cv.width = w; this.cv.height = h; }
    for (const el of [this.cv, this.hit]) { el.style.width = `${W}px`; el.style.height = `${this.top}px`; }
    this.rest = G.narrow ? (left.x + right.x) / 2 : W / 2;
    const room = 2 * Math.min(right.x - this.rest, this.rest - left.x) - 24;
    const ends = (dd: number, size: number) => [this.reach(-1, dd, size, left), this.reach(1, dd, size, right)];
    this.ends = { big: ends(G.dBig, G.big), small: ends(G.dSmall, G.small) };
    // sui telefoni stretti un nome di due parole non ci sta: basta la prima
    this.calm = this.places.map(({ calm: text }) => {
      const fits = (s: string) => Math.min(G.now, (G.now * room) / this.advances(s, G.now).w);
      const short = text.split(' ')[0];
      return fits(text) >= 15 || short === text ? { text, size: fits(text) } : { text: short, size: fits(short) };
    });

    const wide = this.places.map((p) => (p.name ? this.advances(p.name, G.small).w : this.advances(this.labels[p.chapter], G.big).w));
    this.S = this.places.reduce<number[]>((o, p, k) => [...o, k ? o[k - 1] + (wide[k - 1] + wide[k]) / 2 + G.air + (p.chapter === this.places[k - 1].chapter ? 0 : G.gap) : 0], []);
    this.stopsAt = this.S.filter((_, k) => this.places[k].stop >= 0);
    this.spans = this.labels.map((_, n) => {
      const ks = this.places.flatMap((p, k) => (p.chapter === n ? [k] : []));
      const a = ks[0], b = ks[ks.length - 1];
      return [this.S[a] - wide[a] / 2, this.S[b] + wide[b] / 2];
    });
    this.L = W * 1.25;
    this.seed();
    this.here = this.at(this.place);
    this.pos.set(this.here);
    this.last = '';
  }
  private place = 0;

  /** Fin dove può arrivare la fine di un nome, col pianeta alzato: di là c'è un angolo occupato, o il bordo dello schermo. */
  private reach(way: -1 | 1, dd: number, size: number, corner: Corner): number {
    const { h: [, h], R: [, R], side } = this.G, r = R - dd, mid = this.W / 2;
    let s = 0;
    for (; s < side; s += 2) {
      const a = (s + 2) / r, x = way * r * Math.sin(a), foot = r * Math.cos(a) - (R - h) - size * 0.25;
      // le lettere pendono in fuori: la testa dell'ultima sporge più del piede
      if (r * Math.sin(a) + size * 0.72 * Math.sin(a) > mid - 10 || (way * (mid + x - corner.x) > -14 && foot < corner.h + 8)) break;
    }
    return s;
  }

  /** I nomi vanno rimisurati quando arriva il carattere. */
  fonts(): void { this.sizes.clear(); }

  /** La polvere, in gruppi per tinta e luce: a ogni fotogramma si cambia colore diciotto volte, non tredicimila. */
  private seed(): void {
    const { rnd } = makeRandom(41);
    this.heaps = Array.from({ length: TONES * GLOW }, () => []);
    for (let i = 0; i < this.G.n; i++) {
      // quasi metà sta proprio sul bordo, che così si legge come una linea; il resto si perde verso l'interno, e qualcuno scappa fuori
      const u = rnd(), t = rnd();
      const d = u < 0.06 ? -(rnd() ** 2) * 12 : u < 0.46 ? rnd() ** 2 * 3 : -Math.log(1 - rnd() * 0.985) * this.G.dep;
      const a = clamp(u < 0.06 ? 0.35 + rnd() * 0.4 : (0.28 + rnd() ** 1.6 * 0.72) * (d < 3 ? 1 : Math.exp(-d / 46)));
      const tone = t < 0.6 ? 0 : t < 0.8 ? 1 : 2;
      this.heaps[tone * GLOW + Math.min(GLOW - 1, Math.floor(a * GLOW))].push({ s: rnd() * this.L, d, q: 0.75 + rnd() * 0.8, p: rnd() * 6.28 });
    }
  }

  /** Un punto del viaggio, anche a metà fra due tappe, sul bordo del pianeta. */
  private at(pos: number): number {
    const s = this.stopsAt;
    if (s.length < 2) return s[0] ?? 0;
    const a = clamp(Math.floor(pos), 0, s.length - 2);
    return lerp(s[a], s[a + 1], clamp(pos - a));
  }

  /** Il contrario: a che tappa corrisponde un punto del bordo. */
  private stopOf(x: number): number {
    const s = this.stopsAt;
    if (s.length < 2) return 0;
    let a = 0;
    while (a < s.length - 2 && x > s[a + 1]) a++;
    return clamp(a + (x - s[a]) / (s[a + 1] - s[a]), 0, s.length - 1);
  }

  /** Dove si è nel viaggio e le due tinte del momento: senza, restano quelle del sito. `spin` fa girare solo la polvere, in pixel. */
  follow(pos: number, tints = this.tints, spin = 0): void {
    this.place = pos;
    this.here = this.at(pos);
    this.tints = tints;
    this.spin = spin;
  }
  private spin = 0;

  /** La tastiera è su una voce: il pianeta sale e gliela porta allo zenit. Null quando se ne va. */
  focus(k: number | null, tag = false): void {
    this.look = k === null ? null : { k, tag };
    this.down = false;
  }
  /** Scelta dalla tastiera: si abbassa per lasciar vedere dove si è arrivati, ma il nome resta sottolineato. */
  chosen(): void { this.down = true; }

  close(): void { this.hold = 0; this.over = false; this.point(null, 0); }
  get raised(): boolean { return this.up.to > 0.5; }
  /** Sceso del tutto: solo allora ci si può fermare, altrimenti resterebbe a mezz'aria dietro la finestra appena aperta. */
  get low(): boolean { return !this.up.to && this.up.x < 0.01; }

  /** Un'onda lungo il bordo, da un punto dello schermo. */
  private kick(x: number): void {
    if (reducedMotion) return;
    this.kicks = [...this.kicks.slice(-2), { s: this.pos.x + Math.atan2(x - this.cx, this.cy + 30) * this.R, t: this.clock, k: 1 }];
  }

  private near = (s: number): number => this.S.reduce((a, v, k) => (Math.abs(v - s) < Math.abs(this.S[a] - s) ? k : a), 0);
  /** Quanto si è dentro il pianeta. Le altezze si contano dal fondo dello schermo in su, quindi sono negative. */
  private depth = (x: number, y: number): number => this.R - Math.hypot(x - this.cx, this.cy - y);
  /** Che cosa c'è sotto il cursore: il nome di una tappa, quello di un capitolo, o niente. */
  private pick(x: number, y: number): Mark | null {
    const { G, R } = this, a = Math.atan2(x - this.cx, this.cy - y), d = this.depth(x, y), low = d > (G.dBig + G.dSmall) / 2 - G.small * 0.35;
    // più giù della riga dei nomi c'è solo polvere: si può toccare e trascinare, ma non sceglie niente
    if (d > G.dSmall + ROW) return null;
    if (low) {
      // un filo di tolleranza: il dito non è preciso come il cursore
      const s = this.pos.x + a * (R - G.dSmall), k = this.near(s), { name } = this.places[k];
      if (name && this.lit[k] > 0.5 && Math.abs(this.S[k] - s) < this.advances(name, G.small).w / 2 + G.air * 0.6) return { k, tag: false };
    }
    const n = this.tags.findIndex((t) => t.on && Math.abs(t.s - a * (R - G.dBig)) < t.w / 2 + 14);
    return n < 0 || (low && this.places[this.firsts[n]].name) ? null : { k: this.firsts[n], tag: true };
  }
  private point(m: Mark | null, x: number): void {
    if (m?.k === this.hot?.k && m?.tag === this.hot?.tag) return;
    this.hot = m;
    this.hit.style.cursor = m ? 'pointer' : '';
    this.act.point(m && this.places[m.k], x / this.W);
  }

  private onMove = (e: PointerEvent): void => {
    const x = e.clientX, y = e.clientY - this.base, g = this.grab;
    if (g) {
      if (g.id !== e.pointerId) return;
      const dx = x - g.x, dy = e.clientY - g.y;
      if (!g.moved && Math.hypot(dx, dy) < GRAB) return;
      // il dito va in su o in giù: è uno scroll partito dal pianeta, e il pianeta lo lascia passare
      if (!g.moved && e.pointerType !== 'mouse' && Math.abs(dy) >= Math.abs(dx)) { this.grab = null; return; }
      if (!g.moved) { g.moved = true; this.point(null, x); this.loose = !this.scrubs; }
      const now = performance.now();
      g.v = lerp(g.v, -(x - g.lx) / Math.max(4, now - g.t), 0.4);
      g.lx = x;
      g.t = now;
      this.pos.set(clamp(g.p - dx, this.S[0], this.S[this.S.length - 1]));
      if (!this.loose) this.act.scrub(this.stopOf(this.pos.x));
      return;
    }
    if (e.pointerType !== 'mouse' || !this.W || this.clock < this.quiet) return;
    // sopra la call, «Suono» o una finestra il pianeta resta giù: lì si sta mirando ad altro
    const over = e.target === this.hit && !e.buttons && this.depth(x, y) > -14;
    if (over && !this.over) this.overAt = this.clock;
    this.over = over;
    this.mouse = [x, y];
    this.point(over && this.up.x > 0.5 ? this.pick(x, y) : null, x);
  };

  private onDown = (e: PointerEvent): void => {
    if (e.button) return;
    this.hit.setPointerCapture(e.pointerId);
    this.coast = this.flown = false;
    this.pos.k = 300; this.pos.c = 32;
    this.pos.set(this.pos.x);
    this.grab = { id: e.pointerId, x: e.clientX, y: e.clientY, lx: e.clientX, t: performance.now(), p: this.pos.x, v: 0, moved: false, was: this.up.x };
  };

  /** Due dita di lato sul trackpad: il pianeta gira per far leggere gli altri nomi, la pagina resta dov'è. */
  private onWheel = (e: WheelEvent): void => {
    if (this.grab || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    // altrimenti il browser torna alla pagina di prima
    e.preventDefault();
    this.loose = true;
    this.coast = false;
    this.turned = this.clock;
    this.point(null, 0);
    this.pos.set(clamp(this.pos.x + e.deltaX, this.S[0], this.S[this.S.length - 1]));
  };

  private onUp = (e: PointerEvent): void => {
    const g = this.grab;
    if (!g || g.id !== e.pointerId) return;
    this.grab = null;
    // il browser si è preso il gesto per scorrere la pagina
    if (e.type === 'pointercancel' && !g.moved) return;
    const mouse = e.pointerType === 'mouse';
    this.hold = mouse ? STAY.mouse : STAY.touch;
    if (g.moved) { this.release(performance.now() - g.t > 90 ? 0 : g.v, mouse ? THROW.mouse : THROW.touch); return; }
    this.kick(e.clientX);
    // il tocco che lo alza non sceglie niente
    if (g.was < 0.6) return;
    const m = this.pick(e.clientX, e.clientY - this.base);
    if (!m) return;
    this.loose = this.over = false;
    this.quiet = this.clock + QUIET;
    this.hold = STAY.picked;
    this.point(null, 0);
    this.act.pick(this.places[m.k], e);
  };

  /**
   * Lasciato, il pianeta continua per inerzia e si ferma su una voce. Se è vicina il sito gira con lui fino in fondo;
   * se è lontana ci va subito, senza far vedere tutto quello che c'è in mezzo, e il pianeta lo raggiunge girando.
   */
  private release(v: number, throwMs: number): void {
    const k = this.near(clamp(this.pos.x + clamp(v * throwMs, -this.W, this.W), this.S[0], this.S[this.S.length - 1])), { stop } = this.places[k];
    this.flown = !this.loose && stop >= 0 && Math.abs(stop - this.stopOf(this.pos.x)) > 1.2;
    // su una pagina a sé ci si ferma soltanto: per aprirla la si sceglie
    if (stop < 0 && !this.loose) { this.loose = true; this.act.scrub(null); }
    this.coast = true;
    this.pos.to = this.S[k];
    this.pos.v = v * 1000;
    [this.pos.k, this.pos.c] = this.flown || this.loose ? [36, 12] : [120, 20];
    if (this.flown) this.act.land(stop);
  }

  private onLeave = (): void => { this.over = false; this.point(null, 0); };
  /** Alzato copre un po' di pagina: il primo Esc toglie lui, il secondo chiude la scheda che c'è sotto. */
  private onEsc = (e: KeyboardEvent): void => {
    if (e.key !== 'Escape' || !this.raised) return;
    e.stopImmediatePropagation();
    this.close();
    this.down = true;
    this.quiet = this.clock + QUIET;
  };
  /** Un tocco altrove lo fa scendere, e basta: non deve anche aprire il lavoro che c'è sotto al dito. */
  private onAway = (e: PointerEvent): void => {
    const el = e.target as Element;
    if (e.pointerType === 'mouse' || el === this.hit || !this.raised) return;
    this.close();
    if (el.closest?.('.bar')) return;
    const eat = (c: Event): void => { c.preventDefault(); c.stopImmediatePropagation(); };
    addEventListener('click', eat, { capture: true, once: true });
    setTimeout(() => removeEventListener('click', eat, true), 600);
  };

  /** Quanto è lungo un nome e dove cade il centro di ogni lettera, dal centro del nome. */
  private advances(text: string, size: number): { w: number; at: number[] } {
    const key = `${size}|${text}`, known = this.sizes.get(key);
    if (known) return known;
    const { g } = this;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.font = '700 100px MC, sans-serif';
    const ends = [...text].map((_, j) => g.measureText(text.slice(0, j + 1)).width + (j + 1) * -3.4);
    const k = size / 100, w = ((ends[ends.length - 1] ?? 0) + 3.4) * k;
    const made = { w, at: ends.map((e, j) => ((e + (j ? ends[j - 1] : 0)) / 2 + 1.7) * k - w / 2) };
    this.sizes.set(key, made);
    return made;
  }

  /** Un nome lungo la curva, a `dd` pixel dal bordo: ogni lettera ruota con il pianeta. */
  private arc(text: string, s: number, dd: number, size: number, alpha: number, under: boolean): void {
    if (alpha < 0.01) return;
    const { g, d, cx, cy, top } = this, r = this.R - dd, { at, w } = this.advances(text, size);
    if (Math.abs(s) > this.W + w) return;
    g.font = `700 ${size}px MC, sans-serif`;
    g.globalAlpha = Math.min(1, alpha);
    [...text].forEach((ch, j) => {
      const a = (s + at[j]) / r, co = Math.cos(a), si = Math.sin(a);
      g.setTransform(d * co, d * si, -d * si, d * co, d * (cx + r * si), d * (cy - r * co + top));
      g.fillText(ch, 0, 0);
    });
    if (!under) return;
    g.beginPath();
    g.setTransform(d, 0, 0, d, d * cx, d * (cy + top));
    g.arc(0, 0, r - size * 0.2, -Math.PI / 2 + (s - w / 2) / r, -Math.PI / 2 + (s + w / 2) / r);
    g.lineWidth = Math.max(1.5, size / 22);
    g.stroke();
  }

  frame(dt: number, t: number): void {
    const { G, W, pos } = this;
    if (!W) return;
    this.clock = t;
    this.hold = Math.max(0, this.hold - dt);
    this.up.to = this.grab?.moved || this.hold > 0 || (this.look && !this.down) || (this.over && t - this.overAt > DWELL) ? 1 : 0;
    const u = this.up.step(dt), v = clamp(u);
    // scendendo torna a dire dove si è davvero
    if (!this.up.to && this.loose) this.loose = this.coast = false;
    if (this.loose && this.turned && t - this.turned > SETTLE) {
      this.turned = 0;
      this.coast = true;
      this.pos.to = this.S[this.near(pos.x)];
      [pos.k, pos.c] = [120, 20];
    }
    if (!this.grab?.moved) {
      if (!this.coast && !this.loose) pos.to = this.look && !this.down ? this.S[this.look.k] : this.here;
      pos.step(dt);
      if (this.coast) {
        const done = Math.abs(pos.to - pos.x) < 0.8 && Math.abs(pos.v) < 12;
        if (!this.flown && !this.loose) this.act.scrub(done ? null : this.stopOf(pos.x));
        if (done) {
          this.coast = this.flown = false;
          pos.k = 300; pos.c = 32;
          // il cursore è rimasto fermo e i nomi gli sono passati sotto
          if (this.loose && this.over) this.point(this.pick(...this.mouse), this.mouse[0]);
        }
      }
    }
    this.warm = lerp(this.warm, this.act.hear(), 0.25);
    this.R = 1 / lerp(1 / G.R[0], 1 / G.R[1], v);
    this.cx = lerp(this.rest, W / 2, v);
    this.cy = this.R - lerp(G.h[0], G.h[1], u);
    // si può toccare solo il pianeta, non il rettangolo attorno
    const clip = `circle(${(this.R + 14).toFixed(0)}px at ${this.cx.toFixed(0)}px ${(this.cy + this.top).toFixed(0)}px)`;
    if (clip !== this.clip) this.hit.style.clipPath = this.clip = clip;

    this.tags = this.tag(this.places[this.near(pos.x)].chapter, pos.x);
    const turning = this.light(dt);
    this.kicks = this.kicks.filter((k) => t - k.t < KICK.life);
    // da fermo la polvere luccica e basta: disegnarla sessanta volte al secondo consumerebbe batteria per niente
    const now = [u.toFixed(3), pos.x.toFixed(1), this.spin.toFixed(0), this.hot?.k, this.hot?.tag, this.look?.k, this.look?.tag, this.down, ...this.tints.flat().map((c) => c.toFixed(2))].join();
    const still = now === this.last && !turning && !this.kicks.length && this.warm < 0.02;
    if (still && (reducedMotion || t - this.drawn < 1 / CALM_FPS)) return;
    this.last = now;
    this.drawn = t;
    const t0 = performance.now();
    this.paint(t, v);
    // dove il disegno pesa si dirada la polvere: meglio meno granelli che uno scroll a scatti
    this.cost += (performance.now() - t0 - this.cost) * 0.08;
    if (this.cost > 6 && this.thin < 4) { this.thin++; this.cost = 0; }
  }

  private paint(t: number, v: number): void {
    const { G, g, W, d, top, R, cx, cy, L } = this, px = this.pos.x;
    g.setTransform(d, 0, 0, d, 0, 0);
    g.globalAlpha = 1;
    g.clearRect(0, 0, W, top);
    g.fillStyle = this.ground;
    g.beginPath();
    g.arc(cx, cy + top, R, 0, Math.PI * 2);
    g.fill();

    const waves = this.kicks.map((k) => ({ s: k.s - px, front: (t - k.t) * KICK.speed, h: KICK.height * k.k * Math.exp(-(t - k.t) / KICK.fade) * Math.min(1, (t - k.t) / 0.05) }));
    // con il suono acceso il bordo vibra con quello che si sente
    const amp = reducedMotion ? 0 : this.warm * (G.narrow ? 7 : 11);
    const tones = [this.ink, ...this.tints.slice(0, TONES - 1).map((c) => `rgb(${c.map((n) => Math.round(n * 255)).join(' ')})`)];
    this.heaps.forEach((heap, n) => {
      g.fillStyle = tones[Math.floor(n / GLOW)];
      g.globalAlpha = (((n % GLOW) + 0.75) / GLOW) * (reducedMotion ? 1 : 0.9 + 0.1 * Math.sin(t * 1.7 + n * 2.1));
      for (let i = 0; i < heap.length; i += this.thin) {
        const p = heap[i], s = mod(p.s - px - this.spin, L) - L / 2;
        if (s > W || s < -W) continue;
        const soft = Math.exp(-Math.abs(p.d) / 14);
        let lift = amp ? amp * soft * (Math.sin(s * 0.036 + t * 3.1) * Math.sin(s * 0.0091 - t * 1.3) + 0.35 * Math.sin(p.p + t * 9)) : 0;
        for (const w of waves) {
          const q = (Math.abs(s - w.s) - w.front) / KICK.width;
          if (q > -3 && q < 3) lift += w.h * (0.35 + 0.65 * soft) * Math.exp(-q * q) * Math.cos(q * 1.8);
        }
        const a = s / R, r = R - p.d * (1 + v * 0.9) + lift;
        const x = cx + r * Math.sin(a), y = cy - r * Math.cos(a) + top, { q } = p, c = q * 0.24;
        if (y > top || x < -2 || x > W + 2) continue;
        // due rettangoli in croce: a questa misura è un puntino tondo, come nella nebulosa, e costa molto meno di un cerchio
        g.fillRect(x, y + c, q, q - 2 * c);
        g.fillRect(x + c, y, q - 2 * c, q);
      }
    });

    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    g.fillStyle = g.strokeStyle = this.ink;
    const at = this.near(px), cur = this.loose ? this.near(this.here) : at, mark = this.hot ?? this.look ?? { k: cur, tag: !this.places[cur].name };
    this.places.forEach(({ name }, k) => {
      const s = this.S[k] - px, e = Math.exp(-((s / 90) ** 2)), { text, size } = this.calm[k];
      const under = mark.k === k && !mark.tag;
      // a riposo si legge solo la tappa in cui si è; alzato, tutte quelle che ci stanno
      const calm = k === at ? ss(0.45, 0.95, e) : 0, wide = v * this.lit[k];
      const fit = (a: number, b: number) => Math.round(lerp(a, b, v) * 4) / 4;
      const dd = lerp(G.dNow, G.dSmall, v), small = G.small + 2 * e;
      if (text === name) { this.arc(name, s, dd, fit(size, small), Math.max(calm * (1 - v), wide), under && (v > 0.5 || !!this.look)); return; }
      this.arc(text, s, dd, fit(size, small), calm * (1 - ss(0, 0.5, v)), !!this.look && this.look.k === k);
      if (name) this.arc(name, s, dd, small, wide * ss(0.3, 1, v), under);
    });
    this.tags.forEach(({ s }, n) => this.arc(this.labels[n], s, G.dBig, G.big, ss(0.25, 0.95, v) * this.litTags[n], mark.tag && this.places[mark.k].chapter === n));
  }

  /** Accende i nomi che stanno interi fra i due angoli e spegne gli altri. Vero finché qualcuno sta cambiando. */
  private light(dt: number): boolean {
    const { small } = this.ends, ease = reducedMotion ? 1 : 1 - Math.exp(-dt * 13);
    let turning = false;
    const turn = (lit: number[], k: number, on: boolean) => {
      const to = on ? 1 : 0, now = lit[k] ?? to;
      if (now !== to) turning = true;
      lit[k] = Math.abs(to - now) < 0.02 ? to : lerp(now, to, ease);
    };
    this.places.forEach(({ name }, k) => {
      const s = this.S[k] - this.pos.x, half = name ? this.advances(name, this.G.small).w / 2 : 0;
      turn(this.lit, k, s - half > -small[0] && s + half < small[1]);
    });
    this.tags.forEach(({ on }, n) => turn(this.litTags, n, on));
    return turning;
  }

  /**
   * I nomi grandi dei capitoli. Quello in cui si è resta allo zenit finché sotto passano le sue tappe; quello prima e quello
   * dopo aspettano ai lati, così si sa sempre che cosa c'è di là e ci si va con un clic.
   */
  private tag(open: number, px: number): { s: number; w: number; on: boolean }[] {
    const { G, ends: { big } } = this, half = G.air / 2;
    const w = this.labels.map((l) => this.advances(l, G.big).w);
    const at = this.spans.map(([a, b], n) => (b - a <= w[n] ? (a + b) / 2 - px : clamp(0, a - px + w[n] / 2, b - px - w[n] / 2)));
    for (const way of [-1, 1]) {
      let edge = at[open] + (way * w[open]) / 2;
      for (let n = open + way; n >= 0 && n < at.length; n += way) {
        const wait = way * (big[way < 0 ? 0 : 1] - w[n] / 2), clear = edge + way * (half + w[n] / 2);
        at[n] = way < 0 ? Math.min(clear, Math.max(at[n], wait)) : Math.max(clear, Math.min(at[n], wait));
        edge = at[n] + (way * w[n]) / 2;
      }
    }
    return at.map((s, n) => ({ s, w: w[n], on: s - w[n] / 2 > -big[0] - 2 && s + w[n] / 2 < big[1] + 2 }));
  }
}
