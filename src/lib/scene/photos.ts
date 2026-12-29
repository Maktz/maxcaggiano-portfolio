// I lavori a tutto schermo. La foto c'è subito, intera: chi scorre vuole vedere il lavoro, non aspettare un effetto.
// Da un lavoro all'altro un'onda attraversa lo schermo e trascina con sé la foto che lascia e quella che arriva.
// Segue il dito e la rotella, non un suo orologio: chi va svelto passa oltre, chi torna indietro la vede tornare.
//
// I posti sono in fila: prima del primo e dopo l'ultimo ("Il tuo progetto qui") non c'è una foto ma la nebulosa,
// disegnata sotto. Per questo si entra nei lavori e se ne esce con la stessa onda.
//
// In verticale le foto non si disegnano: lì i lavori sono un feed di reel (Reels.tsx), che legge da qui solo a che punto è.

import type { Shot, Shots } from '@/data/stage';
import { BG } from './shaders';
import { duskOf, handOf, lerpRect, travelOf, type Rect } from '@/lib/passage';
import { clamp, ss } from './math';

/** Quanto dura il passaggio, in millisecondi. */
export const PASS_MS = 600;
/** Parte svelta e si posa piano: il gesto ha una risposta immediata. */
export const passEase = (x: number): number => 1 - (1 - clamp(x)) ** 1.7;

/** Quanti pixel può avere una foto: abbastanza per uno schermo 4K, oltre pesa soltanto. */
const MAX_AREA = 8.6e6;
/** L'onda piega la foto e ne scopre un po' oltre il bordo dello schermo: questo margine, in altezze, si scarica lo stesso. */
const BEND: [number, number] = [0.03, 0.085];
/** Sopra questa luce media il testo passa da chiaro a scuro. */
const PALE = 0.6;

const VS = `#version 300 es
void main(){ vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2. - 1., 0., 1.); }`;

/** Quante increspature vivono insieme: la più vecchia lascia il posto. */
const DROPS = 8;
/** Ogni quanto spazio il cursore ne lascia una, in altezze dello schermo. */
const BRUSH = 0.07;
/** Quanto si affaccia la foto di un lavoro indicato nella barra: quasi a metà schermo. Più in basso sarebbe tutta nella parte scurita. */
const PEEK = 0.46;
/** Il cursore deve fermarsi un momento su un nome: chi attraversa la barra per andare altrove non muove niente. */
const LINGER = 0.11;
/** Il contrario di passEase: da dove riprende l'onda di una foto già affacciata. */
const passBack = (e: number): number => 1 - (1 - clamp(e)) ** (1 / 1.7);

const FS = `#version 300 es
precision highp float;
uniform sampler2D uA, uB;
uniform vec2 uR;
// di ogni foto: misura in pixel e punto da tenere in vista; ingrandimento, scurita, chiara, e quanto è già arrivata;
// la parte che è stata scaricata, da 0 a 1 sulla foto intera
uniform vec4 uFa, uFb, uCa, uCb, uPa, uPb;
// 0: lì c'è la nebulosa, 1: c'è una foto
uniform vec2 uOn;
uniform float uP, uOp;
// le increspature: dove sono nate, da quanto, e quanto sono forti
uniform vec4 uDrop[${DROPS}];
uniform float uWet;
// la pressione: dove, e quanto
uniform vec3 uPress;
// il passaggio verso la scheda (passage.ts): quanto si è spenta la foto, quanto è partita la grafica e quanto si vede;
// dov'è adesso, quale parte della foto è, e se sta nella prima o nella seconda
uniform vec3 uGo;
uniform vec4 uBox, uCrop;
uniform float uSecond;
// le due foto ridotte a una macchia di colore: è quello che resta dietro la scheda
uniform sampler2D uGa, uGb;
out vec4 o;
const vec3 BG = vec3(${BG.map((v) => v.toFixed(4)).join(', ')});
const vec3 DEEP = vec3(.059, .059, .067);
// dove passano testo e menu una foto scura si abbassa ancora un po'; una chiara resta com'è, e si scurisce il testo
vec3 lit(vec3 col, vec4 c, float y){
  vec3 low = mix(mix(col, BG * .55, smoothstep(.42, 1., y) * .86), BG * .55, smoothstep(.2, 0., y) * .78);
  return mix(BG, mix(low, col, c.z), c.w);
}
vec3 glow(sampler2D t, float on){
  vec2 u = gl_FragCoord.xy / uR; u.y = 1. - u.y;
  vec3 s = vec3(0.);
  for (int i = -1; i < 2; i++) for (int j = -1; j < 2; j++) s += texture(t, u + vec2(i, j) * .07).rgb;
  return s / 9. * on;
}
vec4 photo(sampler2D t, vec4 f, vec4 c, vec4 part, float on, vec2 px){
  if (on < .5) return vec4(0.);
  vec2 v = f.xy * max(uR.x / f.x, uR.y / f.y) * c.x;
  vec3 col = texture(t, ((px + (v - uR) * f.zw) / v - part.xy) / part.zw).rgb * (1. - c.y);
  return vec4(lit(col, c, px.y / uR.y), 1.);
}
void main(){
  vec2 px = vec2(gl_FragCoord.x, uR.y - gl_FragCoord.y);
  // un anello per ogni goccia: si allarga, si spegne, e sposta la foto di pochi pixel. La cresta prende un filo di luce
  float crest = 0.;
  if (uWet > .5) {
    vec2 s = vec2(0.);
    for (int i = 0; i < ${DROPS}; i++) {
      vec4 d = uDrop[i];
      if (d.w <= 0.) continue;
      vec2 v = (px - d.xy) / uR.y;
      float r = length(v) + 1e-4, q = r - d.z * .34;
      float a = d.w * exp(-q * q * 420. - d.z * 2.1) * smoothstep(0., .03, r) * sin(q * 74.);
      s += v / r * a;
      crest += a;
    }
    px += s * uR.y * .011;
  }
  // tenendo premuto la foto si raccoglie verso il punto sotto il dito
  if (uPress.z > .001) {
    vec2 v = (px - uPress.xy) / uR.y;
    px += v * uR.y * uPress.z * .3 * exp(-dot(v, v) * 9.);
  }
  vec4 c;
  if (uP <= 0.) c = photo(uA, uFa, uCa, uPa, uOn.x, px);
  else if (uP >= 1.) c = photo(uB, uFb, uCb, uPb, uOn.y, px);
  else {
    // il fronte sale dal basso, come una pagina che scorre, ma è un'onda: curva, e piega la foto dove passa
    float x = px.x / uR.x * 5. + uP * 3.;
    float d = mix(-.32, 1.32, uP) - (1. - px.y / uR.y) - sin(x) * .035 - sin(px.x / uR.x * 11. - uP * 5.) * .012;
    float b = smoothstep(-.1, .1, d);
    vec2 k = vec2(cos(x) * .35, 1.) * exp(-d * d * 42.) * uR.y * .085;
    c = mix(photo(uA, uFa, uCa, uPa, uOn.x, px - k * (1. - b)), photo(uB, uFb, uCb, uPb, uOn.y, px + k * b), b);
  }
  c.rgb += crest * .045 * c.a;
  if (uGo.x > 0.) {
    // attorno la foto si spegne in un colore; la grafica se ne stacca intera e va dove la sfera la aspetta
    vec3 deep = DEEP + mix(glow(uGa, uOn.x), glow(uGb, uOn.y), smoothstep(0., 1., uP)) * .13;
    c = mix(c, vec4(deep, 1.), uGo.x);
    vec2 q = (px - uBox.xy) / uBox.zw;
    vec2 e = min(px - uBox.xy, uBox.xy + uBox.zw - px);
    float in1 = clamp(min(e.x, e.y) + .5, 0., 1.) * uGo.z;
    if (in1 > 0.) {
      vec2 u = uCrop.xy + clamp(q, 0., 1.) * uCrop.zw;
      vec4 k = uSecond > .5 ? uCb : uCa;
      vec3 a = (uSecond > .5 ? texture(uB, (u - uPb.xy) / uPb.zw) : texture(uA, (u - uPa.xy) / uPa.zw)).rgb * (1. - k.y);
      c = mix(c, vec4(mix(lit(a, k, px.y / uR.y), a, uGo.y), 1.), in1);
    }
  }
  o = c * uOp;
}`;

const UNIFORMS = ['uA', 'uB', 'uR', 'uFa', 'uFb', 'uCa', 'uCb', 'uPa', 'uPb', 'uOn', 'uP', 'uOp', 'uDrop', 'uWet', 'uPress', 'uGo', 'uBox', 'uCrop', 'uSecond', 'uGa', 'uGb'] as const;

type Box = [number, number, number, number];
interface Loaded {
  tex: WebGLTexture;
  /** la stessa foto ridotta a pochi pixel: la luce che resta dietro la scheda aperta */
  glow: WebGLTexture;
  /** la foto intera, in pixel, e la parte che si è scaricata, da 0 a 1 */
  size: [number, number];
  part: Box;
  /** pixel scaricati per ogni pixel della foto intera */
  scale: number;
  pale: boolean;
  seen: number;
}
interface Slot { shots: Shots | null; wide?: Loaded | null; tall?: Loaded | null }

/** Le misure stanno nel nome del file su Sanity, o nel ritaglio scelto nello Studio. */
const RECT = /([?&])rect=(\d+),(\d+),(\d+),(\d+)/;
export const sizeOf = (url: string): [number, number] => {
  const rect = url.match(RECT);
  const m = rect ? [0, rect[4], rect[5]] : url.match(/-(\d+)x(\d+)\.\w+(?:\?|$)/);
  return m ? [Number(m[1]), Number(m[2])] : [1600, 1000];
};

/** Lo spazio libero fra il menu e il nome del lavoro, in pixel dall'alto e dal basso. */
const roomOf = (W: number, H: number): [number, number] => (H < 520 ? [58, 104] : W < H ? [72, 330] : [84, W > 1100 ? 176 : 160]);
/** Quanto schermo occupa al massimo una grafica: più grande incombe, e i lavori fra loro sembrano a scale diverse. */
const shareOf = (W: number, H: number): number => (W < H ? 0.48 : 0.54);

interface Frame { zoom: number; focus: [number, number] }

/**
 * Come si inquadra una foto: quanto si ingrandisce rispetto a una che riempie lo schermo, e quale punto resta fermo.
 * Se si sa dov'è la grafica (`art`), sta intera al centro dello spazio fra il menu e il nome, alla stessa altezza per tutti i lavori. Una foto deve comunque
 * riempire lo schermo; di una grafica su fondo piatto (`whole`) invece si allunga il fondo.
 */
export const frameOf = (shot: Shot, W: number, H: number): Frame => {
  const [w, h] = sizeOf(shot.url);
  const cover = Math.max(W / w, H / h);
  if (!shot.art) return { zoom: (shot.whole ? Math.min(W / w, H / h) / cover : 1) * (shot.zoom ?? 1), focus: shot.focus };
  const [x0, y0, x1, y1] = shot.art;
  const [top, low] = roomOf(W, H);
  const fit = Math.min((W * 0.88) / ((x1 - x0) * w), Math.min(H - top - low, H * shareOf(W, H)) / ((y1 - y0) * h)) * (shot.zoom ?? 1);
  let k = shot.whole ? fit : Math.max(cover, fit);
  // se sotto la grafica la foto finisce troppo presto per alzarla al suo posto, si guarda un po' più da vicino, finché ci sta
  if (!shot.whole) k = Math.max(k, Math.min((H - (top + H - low) / 2) / (h * (1 - (y0 + y1) / 2)), ((H - top - low) * 0.94) / ((y1 - y0) * h)));
  // larga esattamente quanto lo schermo non si potrebbe spostare: un'ombra più grande, e il conto torna
  if (shot.whole && Math.min(Math.abs(W - w * k), Math.abs(H - h * k)) < 1) k *= 1.004;
  // il centro della grafica va al centro dello spazio libero, fra il menu e il nome: centrata sullo schermo sembrerebbe caduta,
  // perché sotto ci sono nome e barra e sopra solo il menu. In orizzontale lo spazio libero è tutto lo schermo; se non ci sta, si tiene il suo inizio
  const place = (S: number, v: number, a: number, b: number, from: number, to: number): number => {
    const size = v * (b - a);
    const mid = (from + to) / 2;
    let o = size > to - from ? from - v * a : mid - (v * (a + b)) / 2;
    if (!shot.whole) o = Math.min(0, Math.max(S - v, o));
    return Math.abs(S - v) < 0.5 ? 0.5 : o / (S - v);
  };
  return { zoom: k / cover, focus: [place(W, w * k, x0, x1, 0, W), place(H, h * k, y0, y1, top, H - low)] };
};

const load = async (url: string): Promise<ImageBitmap | HTMLImageElement | null> => {
  try {
    // l'immagine si decodifica fuori dal filo principale: mentre si scorre non deve fermare niente
    const res = await fetch(url);
    if (!res.ok) return null;
    return await createImageBitmap(await res.blob());
  } catch {
    const im = new Image();
    im.crossOrigin = 'anonymous';
    im.src = url;
    return im.decode().then(() => im, () => null);
  }
};

export class Photos {
  private prog: WebGLProgram;
  private vao: WebGLVertexArrayObject;
  private U: Record<string, WebGLUniformLocation | null>;
  private slots: Slot[] = [];
  private W = 1;
  private H = 1;
  private dpr = 1;
  private queue = 0;
  /** la fila in corso, o -1: mentre gira si accorge da sola di ciò che cambia */
  private running = -1;
  private want = 0;
  private late = 0;
  /** all'inizio bastano il primo lavoro e quello accanto: gli altri si caricano quando ci si avvicina */
  private reach = 1;
  /** dove si è, in posti: -1 la nebulosa prima dei lavori, 0 il primo, e così via */
  private at = -1;
  private a = -1;
  private b = -1;
  private p = 0;
  /** un salto fra due lavori lontani: l'onda va dritta dall'uno all'altro, senza far sfilare quelli in mezzo */
  private leap: { from: number; to: number; x: number; up: boolean } | null = null;
  /** la foto che si affaccia: quale, e quanto è salita. `aim` è quella indicata adesso */
  private look = { to: -1, k: 0, aim: -1, since: 0 };
  private hold = { x: 0, y: 0, k: 0, on: false };
  private drops: { x: number; y: number; t: number; k: number }[] = [];
  private brushAt = { x: 0, y: 0, t: 0 };
  private clock = 0;
  /** i colori di una foto servono solo ai progetti di cui non si conosce l'identità */
  onLoad: (i: number, el: ImageBitmap | HTMLImageElement) => void = () => undefined;

  constructor(private gl: WebGL2RenderingContext, program: (vs: string, fs: string) => WebGLProgram) {
    this.prog = program(VS, FS);
    this.vao = gl.createVertexArray()!;
    this.U = Object.fromEntries(UNIFORMS.map((n) => [n, gl.getUniformLocation(this.prog, n)]));
  }

  private get side(): 'wide' | 'tall' { return this.H > this.W ? 'tall' : 'wide'; }
  /** In verticale i lavori li mostra il feed: qui si tiene solo il conto della posizione. */
  get reels(): boolean { return this.H > this.W; }
  /** Le due voci in vista e a che punto è il passaggio fra l'una e l'altra. */
  get slide(): { a: number; b: number; p: number } { return { a: this.a, b: this.b, p: this.p }; }

  /** Il lavoro che si vede di più, o -1 se è la nebulosa. */
  get front(): number { return this.p < 0.5 ? this.a : this.b; }
  /** 1 quando una foto è ferma e intera, 0 a metà passaggio: il testo si ritira mentre passa l'onda. */
  get calm(): number { return this.look.k > 0 ? 1 - clamp(this.look.k / (PEEK * 0.7)) : Math.abs(this.p - 0.5) * 2; }
  /** Quanto le foto coprono la nebulosa da cui si arriva. */
  get veil(): number { return this.a >= 0 ? 1 : this.p; }
  /** L'onda sale dal basso: il testo in fondo cambia foto prima del menu in cima. */
  get low(): number { return this.p < 0.3 ? this.a : this.b; }
  /** Sul fondo, dov'è la barra, arriva per prima. */
  get floor(): number { return this.p < 0.18 ? this.a : this.b; }
  get top(): number { return this.p < 0.8 ? this.a : this.b; }
  /** La prima foto che si vedrà è arrivata, o non arriverà. */
  get first(): boolean { if (this.reels) return true; const s = this.slots[this.want]; return !s?.shots || s[this.side] !== undefined; }

  set(shots: (Shots | null)[], first: number): void {
    const same = shots.length === this.slots.length && shots.every((s, i) => JSON.stringify(s) === JSON.stringify(this.slots[i].shots));
    if (same) return;
    this.drop();
    this.slots = shots.map((s) => ({ shots: s }));
    this.want = first;
    void this.fetchAll();
  }

  resize(w: number, h: number, dpr: number): void {
    const side = this.side;
    this.W = w;
    this.H = h;
    this.dpr = dpr;
    // girando il telefono cambia la foto, non solo il ritaglio
    if (side !== this.side) void this.fetchAll();
    // una finestra che si allarga scopre parti mai scaricate: si riprendono quando si è fermata, e intanto resta la foto di prima
    clearTimeout(this.late);
    this.late = window.setTimeout(() => void this.fetchAll(), 250);
  }

  /** La parte di foto che serve a questo schermo, da 0 a 1, e quanti pixel servono per ogni pixel della foto intera. */
  private need(shot: Shot): { part: Box; scale: number } {
    const [w, h] = sizeOf(shot.url);
    const { zoom, focus } = frameOf(shot, this.W, this.H);
    const k = Math.max(this.W / w, this.H / h) * zoom;
    const span = (S: number, full: number, f: number, m: number): [number, number] => {
      const v = full * k;
      const a = clamp(((v - S) * f - m * this.H) / v);
      return [a, clamp(((v - S) * f + S + m * this.H) / v) - a];
    };
    const [x, pw] = span(this.W, w, focus[0], BEND[0]);
    const [y, ph] = span(this.H, h, focus[1], BEND[1]);
    // mai più pixel di quanti ne abbia l'originale, né più di quanti se ne possano tenere
    const scale = Math.min(1, k * this.dpr, Math.sqrt(MAX_AREA / (pw * w * ph * h)));
    return { part: [x, y, pw, ph], scale };
  }

  /** La foto caricata basta ancora a questo schermo? */
  private enough(l: Loaded, shot: Shot): boolean {
    const n = this.need(shot);
    const [x, y, w, h] = l.part;
    const e = 0.02;
    return l.scale > n.scale * 0.85 && n.part[0] > x - e && n.part[1] > y - e
      && n.part[0] + n.part[2] < x + w + e && n.part[1] + n.part[3] < y + h + e;
  }

  /**
   * L'indirizzo della foto alla misura giusta. Sanity ritaglia da sé: si scarica solo ciò che si vede, a piena risoluzione.
   * Le foto del repository sono già ritagliate, in più larghezze: si prende la più piccola che basta.
   */
  private source(shot: Shot): { url: string; part: Box } {
    const { part, scale } = this.need(shot);
    const [w, h] = sizeOf(shot.url);
    if (shot.widths) {
      const px = shot.widths.find((v) => v >= w * scale * 0.94) ?? shot.widths[shot.widths.length - 1];
      return { url: shot.url.replace(/-\d+x\d+(\.\w+)$/, `-${px}$1`), part: [0, 0, 1, 1] };
    }
    const from = shot.url.match(RECT);
    const x = Math.floor(part[0] * w), y = Math.floor(part[1] * h);
    const cw = Math.min(w - x, Math.ceil(part[2] * w)), ch = Math.min(h - y, Math.ceil(part[3] * h));
    const rect = [Number(from?.[2] ?? 0) + x, Number(from?.[3] ?? 0) + y, cw, ch].join(',');
    const px = Math.max(1, Math.round(cw * scale));
    // su uno schermo molto fitto la compressione non si vede: lì conta che la foto arrivi prima
    const q = this.dpr > 2.4 ? 72 : 82;
    return {
      url: `${shot.url.split('?')[0]}?rect=${rect}&w=${px}&fit=max&fm=webp&q=${q}`,
      part: [x / w, y / h, cw / w, ch / h],
    };
  }

  /** Prima il lavoro davanti, poi quelli accanto, poi gli altri: uno per volta, senza rubare banda alla pagina. */
  private async fetchAll(): Promise<void> {
    const token = this.queue;
    if (this.running === token || this.reels) return;
    this.running = token;
    for (;;) {
      const side = this.side;
      const next = this.slots
        .map((s, i) => ({ s, i }))
        .filter(({ s, i }) => {
          const l = s[side];
          return s.shots && l !== null && (!l || !this.enough(l, s.shots[side])) && Math.abs(i - this.want) <= this.reach;
        })
        .sort((x, y) => Math.abs(x.i - this.want) - Math.abs(y.i - this.want))[0];
      if (!next) { this.running = -1; return; }
      const shot = next.s.shots![side];
      const { url, part } = this.source(shot);
      const el = await load(url);
      // una foto grande impiega un attimo a passare alla scheda grafica: si aspetta che l'onda sia finita,
      // a meno che non sia proprio quella che si sta per vedere
      while (el && token === this.queue && this.moving && next.i !== this.want) await new Promise((r) => setTimeout(r, 60));
      if (token !== this.queue) return;
      const old = next.s[side];
      // se la versione migliore non arriva resta quella di prima
      if (!el && old) { this.running = -1; return; }
      next.s[side] = el ? this.upload(el, shot, part) : null;
      if (!el) continue;
      if (old) { next.s[side]!.seen = old.seen; this.free(old); }
      this.onLoad(next.i, el);
      if ('close' in el) el.close();
    }
  }

  private get moving(): boolean { return !!this.leap || (this.look.k <= 0 && this.p > 0.01 && this.p < 0.99); }

  private upload(el: ImageBitmap | HTMLImageElement, shot: Shot, part: Box): Loaded {
    const tex = this.texture(el);
    const tiny = document.createElement('canvas');
    tiny.width = 24;
    tiny.height = 16;
    tiny.getContext('2d')?.drawImage(el, 0, 0, 24, 16);
    const size = sizeOf(shot.url);
    // la più grande delle larghezze pronte è il meglio che c'è: non va richiesta di nuovo
    const best = shot.widths && el.width >= shot.widths[shot.widths.length - 1];
    return { tex, glow: this.texture(tiny), size, part, scale: best ? 1 : el.width / (part[2] * size[0]), pale: this.paleAt(el, shot, part), seen: 0 };
  }

  private texture(el: TexImageSource): WebGLTexture {
    const gl = this.gl;
    const tex = gl.createTexture()!;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, el);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return tex;
  }

  private free(l: Loaded): void {
    this.gl.deleteTexture(l.tex);
    this.gl.deleteTexture(l.glow);
  }

  /**
   * La grafica della foto davanti: dove sta sullo schermo, e che parte della foto è (0–1). Chi non sa dove sia
   * la grafica usa tutto ciò che si vede.
   */
  private art(i: number): { box: Rect; crop: Rect; size: [number, number] } | null {
    const s = this.slots[i]?.shots?.[this.side];
    if (!s) return null;
    const [w, h] = sizeOf(s.url);
    const { zoom, focus } = frameOf(s, this.W, this.H);
    const k = Math.max(this.W / w, this.H / h) * zoom;
    const x = (this.W - w * k) * focus[0], y = (this.H - h * k) * focus[1];
    const [x0, y0, x1, y1] = s.art ?? [clamp(-x / (w * k)), clamp(-y / (h * k)), clamp((this.W - x) / (w * k)), clamp((this.H - y) / (h * k))];
    return { box: { x: x + x0 * w * k, y: y + y0 * h * k, w: (x1 - x0) * w * k, h: (y1 - y0) * h * k }, crop: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, size: [w, h] };
  }

  /** Se la foto è chiara proprio dove stanno il testo, in basso a sinistra, e il menu, in alto. */
  private paleAt(el: ImageBitmap | HTMLImageElement, shot: Shot, part: Box): boolean {
    if (shot.light) return false;
    const N = 24;
    const c = document.createElement('canvas');
    c.width = N;
    c.height = N;
    const g = c.getContext('2d', { willReadFrequently: true });
    if (!g) return false;
    const [fw, fh] = sizeOf(shot.url);
    const { zoom, focus } = frameOf(shot, this.W, this.H);
    const k = Math.max(this.W / fw, this.H / fh) * zoom;
    const w = (fw * k * N) / this.W, h = (fh * k * N) / this.H;
    try {
      g.drawImage(el, (N - w) * focus[0] + part[0] * w, (N - h) * focus[1] + part[1] * h, part[2] * w, part[3] * h);
      const mean = (x: number, y: number, cw: number, ch: number) => {
        const d = g.getImageData(x, y, cw, ch).data;
        let sum = 0, n = 0;
        // dove la foto non arriva il bordo si allunga: quei pixel non contano
        for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { sum += (0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]) / 255; n++; }
        return n ? sum / n : null;
      };
      const low = mean(0, 13, this.W > this.H ? 9 : N, 11);
      const top = mean(0, 0, N, 3);
      return (low ?? 0) > PALE && (top ?? low ?? 0) > PALE - 0.1;
    } catch {
      return false;
    }
  }

  /** `P` è la posizione della pagina, in posti. `cut`: si è già lì, senza passaggio. */
  update(P: number, dt: number, cut: boolean): void {
    const n = this.slots.length;
    const far = Math.abs(P - this.at) > 0.75;
    const peeked = this.look.k > 0 ? this.look : null;
    if (cut) this.leap = null;
    else if (far) {
      const to = Math.round(P);
      // se quella foto era già affacciata l'onda riprende da lì, e sale dal basso anche tornando indietro
      const up = peeked?.to === to;
      this.leap = { from: this.leap ? this.leap.to : Math.round(this.at), to, x: up ? passBack(peeked!.k) : 0, up };
    }
    this.at = P;
    this.clock += dt;
    this.drops = this.drops.filter((d) => this.clock - d.t < 2);
    if (cut || this.leap || Math.abs(P - Math.round(P)) > 0.002) this.look = { to: -1, k: 0, aim: -1, since: 0 };
    // si carica piano finché si tiene, e si scarica di colpo
    this.hold.k += ((this.hold.on ? 1 : 0) - this.hold.k) * (1 - Math.exp(-dt * (this.hold.on ? 3.2 : 12)));
    if (cut) { this.a = this.b = Math.round(P); this.p = 0; }
    else if (this.leap) {
      const l = this.leap;
      // se intanto si riprende a scorrere, il salto si sbriga
      l.x += (dt * 1000 * (Math.abs(P - l.to) > 0.02 ? 3 : 1)) / PASS_MS;
      const e = passEase(l.x);
      const up = l.up || l.to > l.from;
      this.a = up ? l.from : l.to;
      this.b = up ? l.to : l.from;
      this.p = up ? e : 1 - e;
      if (l.x >= 1) this.leap = null;
    } else if (this.peeping(Math.round(P), dt)) {
      this.a = Math.round(P);
      this.b = this.look.to;
      this.p = this.look.k;
    } else {
      this.a = Math.floor(P + 1e-4);
      this.b = this.a + 1;
      this.p = clamp(P - this.a);
    }
    this.want = clamp(Math.round(P), 0, Math.max(0, n - 1));
    if (P > -1 && this.reach === 1) { this.reach = n; void this.fetchAll(); }
    for (const i of [this.a, this.b]) { const l = this.of(i); if (l) l.seen = Math.min(1, l.seen + dt * 3.5); }
  }

  /** Il lavoro indicato nella barra, o null. */
  peek(i: number | null): void {
    this.look.aim = i !== null && this.slots[i]?.[this.side] ? i : -1;
    this.look.since = this.clock;
  }

  /** Premuta in un punto, e lasciata: restituisce quanto si era caricata. */
  press(x: number, y: number): void { if (!this.reels && this.on(this.front)) Object.assign(this.hold, { x, y, on: true }); }
  release(): number { this.hold.on = false; return this.hold.k; }

  /** Fa salire o scendere la foto affacciata. Falso se non ce n'è nessuna. */
  private peeping(at: number, dt: number): boolean {
    const l = this.look;
    const aim = l.aim === at || (l.k <= 0.004 && this.clock - l.since < LINGER) ? -1 : l.aim;
    // da un nome all'altro la prima si ritira, poi sale la seconda
    if (l.k <= 0.004) { l.to = aim; l.k = 0; }
    if (l.to < 0) return false;
    const on = l.to === aim;
    l.k += ((on ? PEEK : 0) - l.k) * (1 - Math.exp(-dt * (on ? 7 : 15)));
    return true;
  }

  /** Il cursore che passa lascia increspature: una ogni tanto spazio, più forti se va svelto. */
  brush(x: number, y: number, t: number): void {
    if (this.reels) return;
    const b = this.brushAt;
    const d = Math.hypot(x - b.x, y - b.y) / this.H;
    if (d < BRUSH && t - b.t < 400) return;
    const v = d / Math.max(16, t - b.t);
    this.brushAt = { x, y, t };
    // un cursore che riparte da fermo non ha ancora mosso niente
    if (d >= BRUSH) this.ripple(x, y, Math.min(0.75, 0.2 + v * 140));
  }

  /** Un'increspatura che parte da un punto dello schermo. */
  ripple(x: number, y: number, k: number): void {
    if (this.on(this.front)) this.drops = [...this.drops.slice(1 - DROPS), { x, y, t: this.clock, k }];
  }

  private of(i: number): Loaded | null { return this.slots[i]?.[this.side] ?? null; }
  /** C'è una foto in quel posto, anche se non è ancora arrivata. Una che non arriva mai lascia vedere la nebulosa. */
  private on(i: number): boolean { return !!this.slots[i]?.shots && this.slots[i][this.side] !== null; }

  /** Quanto è chiara la foto di un lavoro: se lo è, il testo sopra diventa scuro. */
  pale(i: number): boolean { return !this.reels && !!this.of(i)?.pale; }

  /** Fermi davanti a una foto, o fermi davanti alla nebulosa; null mentre passa l'onda. */
  get resting(): 'photo' | 'nebula' | null { return this.moving ? null : this.on(this.front) ? 'photo' : 'nebula'; }

  /** Le foto coprono tutto: quello che sta sotto non serve disegnarlo. */
  get solid(): boolean {
    return (this.p >= 1 || this.on(this.a)) && (this.p <= 0 || this.on(this.b));
  }

  /** `k`: a che punto è il passaggio verso la scheda, e dove deve posarsi la grafica. */
  draw(op: number, k = 0, to: Rect | null = null): void {
    if (this.reels) return;
    const { gl, U } = this;
    const show = (this.p < 1 && this.on(this.a)) || (this.p > 0 && this.on(this.b));
    if (op < 0.004 || !show) return;
    gl.useProgram(this.prog);
    gl.bindVertexArray(this.vao);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniform2f(U.uR, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.uniform1f(U.uP, this.p);
    gl.uniform1f(U.uOp, op);
    const px = gl.drawingBufferHeight / this.H;
    gl.uniform3f(U.uPress, this.hold.x * px, this.hold.y * px, this.hold.k);
    gl.uniform1f(U.uWet, this.drops.length ? 1 : 0);
    if (this.drops.length) {
      const buf = new Float32Array(DROPS * 4);
      this.drops.forEach((d, i) => buf.set([d.x * px, d.y * px, this.clock - d.t, d.k], i * 4));
      gl.uniform4fv(U.uDrop, buf);
    }
    gl.uniform2f(U.uOn, this.on(this.a) ? 1 : 0, this.on(this.b) ? 1 : 0);
    const art = k > 0 ? this.art(this.front) : null;
    // la grafica in viaggio passa la mano alla scheda della sfera e solo dopo svanisce: fra le due non c'è mai un vuoto
    const live = art && to && k < 1 ? 1 - ss(0.4, 1, handOf(k)) * ss(0.7, 0.84, k) : 0;
    gl.uniform3f(U.uGo, duskOf(k), travelOf(k), live);
    if (art && live > 0) {
      const at = lerpRect(art.box, to!, travelOf(k));
      gl.uniform4f(U.uBox, at.x * px, at.y * px, at.w * px, at.h * px);
      // il riquadro cambia proporzioni lungo la strada: la grafica lo riempie sempre, senza deformarsi
      const own = (art.crop.w * art.size[0]) / (art.crop.h * art.size[1]);
      const r = at.w / at.h;
      const cw = Math.min(1, r / own), ch = Math.min(1, own / r);
      gl.uniform4f(U.uCrop, art.crop.x + (art.crop.w * (1 - cw)) / 2, art.crop.y + (art.crop.h * (1 - ch)) / 2, art.crop.w * cw, art.crop.h * ch);
      gl.uniform1f(U.uSecond, this.front === this.b && this.p > 0.5 ? 1 : 0);
    }
    ([[this.a, 0, U.uA, U.uFa, U.uCa, U.uPa, U.uGa], [this.b, 1, U.uB, U.uFb, U.uCb, U.uPb, U.uGb]] as const).forEach(([i, unit, tex, f, c, part, glow]) => {
      const l = this.of(i);
      const s = this.slots[i]?.shots?.[this.side];
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, l?.tex ?? null);
      gl.uniform1i(tex, unit);
      gl.activeTexture(gl.TEXTURE2 + unit);
      gl.bindTexture(gl.TEXTURE_2D, l?.glow ?? null);
      gl.uniform1i(glow, unit + 2);
      const { zoom, focus } = s ? frameOf(s, this.W, this.H) : { zoom: 1, focus: [0.5, 0.5] };
      gl.uniform4f(f, l?.size[0] ?? 1, l?.size[1] ?? 1, focus[0], focus[1]);
      gl.uniform4fv(part, l?.part ?? [0, 0, 1, 1]);
      gl.uniform4f(c, zoom, s?.shade ?? 0, l?.pale ? 1 : 0, l ? ss(0, 1, l.seen) : 0);
    });
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.activeTexture(gl.TEXTURE0);
  }

  private drop(): void {
    this.queue++;
    clearTimeout(this.late);
    for (const s of this.slots) for (const l of [s.wide, s.tall]) if (l) this.free(l);
    this.slots = [];
  }

  dispose(): void {
    this.drop();
    this.gl.deleteVertexArray(this.vao);
    this.gl.deleteProgram(this.prog);
  }
}
