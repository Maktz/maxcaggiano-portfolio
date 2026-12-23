// I lavori a tutto schermo. La foto c'è subito, intera: chi scorre vuole vedere il lavoro, non aspettare un effetto.
// Da un lavoro all'altro un'onda attraversa lo schermo e trascina con sé la foto che lascia e quella che arriva.
// Segue il dito e la rotella, non un suo orologio: chi va svelto passa oltre, chi torna indietro la vede tornare.
//
// I posti sono in fila: prima del primo e dopo l'ultimo ("Il tuo progetto qui") non c'è una foto ma la nebulosa,
// disegnata sotto. Per questo si entra nei lavori e se ne esce con la stessa onda.

import type { Shot, Shots } from '@/data/stage';
import { BG } from './shaders';
import { clamp, ss } from './math';

/** Quanto dura il passaggio, in millisecondi. */
export const PASS_MS = 600;
/** Parte svelta e si posa piano: il gesto ha una risposta immediata. */
export const passEase = (x: number): number => 1 - (1 - clamp(x)) ** 1.7;

/** Oltre questa larghezza una foto non si vede meglio, pesa soltanto. */
const MAX_PX = 2048;
/** Sopra questa luce media il testo passa da chiaro a scuro. */
const PALE = 0.6;

const VS = `#version 300 es
void main(){ vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2. - 1., 0., 1.); }`;

const FS = `#version 300 es
precision highp float;
uniform sampler2D uA, uB;
uniform vec2 uR;
// di ogni foto: misura in pixel e punto da tenere in vista; ingrandimento, scurita, chiara, e quanto è già arrivata
uniform vec4 uFa, uFb, uCa, uCb;
// 0: lì c'è la nebulosa, 1: c'è una foto
uniform vec2 uOn;
uniform float uP, uOp;
out vec4 o;
const vec3 BG = vec3(${BG.map((v) => v.toFixed(4)).join(', ')});
vec4 photo(sampler2D t, vec4 f, vec4 c, float on, vec2 px){
  if (on < .5) return vec4(0.);
  vec2 v = f.xy * max(uR.x / f.x, uR.y / f.y) * c.x;
  vec3 col = texture(t, (px + (v - uR) * f.zw) / v).rgb * (1. - c.y);
  // dove passano testo e menu una foto scura si abbassa ancora un po'; una chiara resta com'è, e si scurisce il testo
  float y = px.y / uR.y;
  vec3 low = mix(mix(col, BG * .55, smoothstep(.42, 1., y) * .86), BG * .55, smoothstep(.2, 0., y) * .78);
  col = mix(low, col, c.z);
  return vec4(mix(BG, col, c.w), 1.);
}
void main(){
  vec2 px = vec2(gl_FragCoord.x, uR.y - gl_FragCoord.y);
  vec4 c;
  if (uP <= 0.) c = photo(uA, uFa, uCa, uOn.x, px);
  else if (uP >= 1.) c = photo(uB, uFb, uCb, uOn.y, px);
  else {
    // il fronte sale dal basso, come una pagina che scorre, ma è un'onda: curva, e piega la foto dove passa
    float x = px.x / uR.x * 5. + uP * 3.;
    float d = mix(-.32, 1.32, uP) - (1. - px.y / uR.y) - sin(x) * .035 - sin(px.x / uR.x * 11. - uP * 5.) * .012;
    float b = smoothstep(-.1, .1, d);
    vec2 k = vec2(cos(x) * .35, 1.) * exp(-d * d * 42.) * uR.y * .085;
    c = mix(photo(uA, uFa, uCa, uOn.x, px - k * (1. - b)), photo(uB, uFb, uCb, uOn.y, px + k * b), b);
  }
  o = c * uOp;
}`;

const UNIFORMS = ['uA', 'uB', 'uR', 'uFa', 'uFb', 'uCa', 'uCb', 'uOn', 'uP', 'uOp'] as const;

interface Loaded { tex: WebGLTexture; w: number; h: number; pale: boolean; seen: number }
interface Slot { shots: Shots | null; wide?: Loaded | null; tall?: Loaded | null }

/** Le misure stanno nel nome del file su Sanity, o nel ritaglio scelto nello Studio. */
const sizeOf = (url: string): [number, number] => {
  const rect = url.match(/[?&]rect=\d+,\d+,(\d+),(\d+)/);
  const m = rect ?? url.match(/-(\d+)x(\d+)\.\w+(?:\?|$)/);
  return m ? [Number(m[1]), Number(m[2])] : [1600, 1000];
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
  /** all'inizio bastano il primo lavoro e quello accanto: gli altri si caricano quando ci si avvicina */
  private reach = 1;
  /** dove si è, in posti: -1 la nebulosa prima dei lavori, 0 il primo, e così via */
  private at = -1;
  private a = -1;
  private b = -1;
  private p = 0;
  /** un salto fra due lavori lontani: l'onda va dritta dall'uno all'altro, senza far sfilare quelli in mezzo */
  private leap: { from: number; to: number; x: number } | null = null;
  /** i colori di una foto servono solo ai progetti di cui non si conosce l'identità */
  onLoad: (i: number, el: ImageBitmap | HTMLImageElement) => void = () => undefined;

  constructor(private gl: WebGL2RenderingContext, program: (vs: string, fs: string) => WebGLProgram) {
    this.prog = program(VS, FS);
    this.vao = gl.createVertexArray()!;
    this.U = Object.fromEntries(UNIFORMS.map((n) => [n, gl.getUniformLocation(this.prog, n)]));
  }

  private get side(): 'wide' | 'tall' { return this.H > this.W ? 'tall' : 'wide'; }

  /** Il lavoro che si vede di più, o -1 se è la nebulosa. */
  get front(): number { return this.p < 0.5 ? this.a : this.b; }
  /** 1 quando una foto è ferma e intera, 0 a metà passaggio: il testo si ritira mentre passa l'onda. */
  get calm(): number { return Math.abs(this.p - 0.5) * 2; }
  /** Quanto le foto coprono la nebulosa da cui si arriva. */
  get veil(): number { return this.a >= 0 ? 1 : this.p; }
  /** L'onda sale dal basso: il testo in fondo cambia foto prima del menu in cima. */
  get low(): number { return this.p < 0.3 ? this.a : this.b; }
  get top(): number { return this.p < 0.8 ? this.a : this.b; }
  /** La prima foto che si vedrà è arrivata, o non arriverà. */
  get first(): boolean { const s = this.slots[this.want]; return !s?.shots || s[this.side] !== undefined; }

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
  }

  /** Prima il lavoro davanti, poi quelli accanto, poi gli altri: uno per volta, senza rubare banda alla pagina. */
  private async fetchAll(): Promise<void> {
    const token = this.queue;
    if (this.running === token) return;
    this.running = token;
    for (;;) {
      const side = this.side;
      const next = this.slots
        .map((s, i) => ({ s, i }))
        .filter(({ s, i }) => s.shots && s[side] === undefined && Math.abs(i - this.want) <= this.reach)
        .sort((x, y) => Math.abs(x.i - this.want) - Math.abs(y.i - this.want))[0];
      if (!next) { this.running = -1; return; }
      const shot = next.s.shots![side];
      const [w, h] = sizeOf(shot.url);
      const need = w * Math.max(this.W / w, this.H / h) * (shot.zoom ?? 1) * this.dpr;
      const px = Math.min(MAX_PX, w, Math.ceil(need / 160) * 160);
      const el = await load(`${shot.url}${shot.url.includes('?') ? '&' : '?'}w=${px}&fit=max&fm=webp&q=74`);
      if (token !== this.queue) return;
      next.s[side] = el ? this.upload(el, shot) : null;
      if (!el) continue;
      this.onLoad(next.i, el);
      if ('close' in el) el.close();
    }
  }

  private upload(el: ImageBitmap | HTMLImageElement, shot: Shot): Loaded {
    const gl = this.gl;
    const tex = gl.createTexture()!;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, el);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return { tex, w: el.width, h: el.height, pale: this.paleAt(el, shot), seen: 0 };
  }

  /** Se la foto è chiara proprio dove stanno il testo, in basso a sinistra, e il menu, in alto. */
  private paleAt(el: ImageBitmap | HTMLImageElement, shot: Shot): boolean {
    const N = 24;
    const c = document.createElement('canvas');
    c.width = N;
    c.height = N;
    const g = c.getContext('2d', { willReadFrequently: true });
    if (!g) return false;
    const k = Math.max(this.W / el.width, this.H / el.height) * (shot.zoom ?? 1);
    const w = (el.width * k * N) / this.W, h = (el.height * k * N) / this.H;
    try {
      g.drawImage(el, (N - w) * shot.focus[0], (N - h) * shot.focus[1], w, h);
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
    if (cut) this.leap = null;
    else if (far) this.leap = { from: this.leap ? this.leap.to : Math.round(this.at), to: Math.round(P), x: 0 };
    this.at = P;
    if (cut) { this.a = this.b = Math.round(P); this.p = 0; }
    else if (this.leap) {
      const l = this.leap;
      // se intanto si riprende a scorrere, il salto si sbriga
      l.x += (dt * 1000 * (Math.abs(P - l.to) > 0.02 ? 3 : 1)) / PASS_MS;
      const e = passEase(l.x);
      this.a = Math.min(l.from, l.to);
      this.b = Math.max(l.from, l.to);
      this.p = l.to > l.from ? e : 1 - e;
      if (l.x >= 1) this.leap = null;
    } else {
      this.a = Math.floor(P + 1e-4);
      this.b = this.a + 1;
      this.p = clamp(P - this.a);
    }
    this.want = clamp(Math.round(P), 0, Math.max(0, n - 1));
    if (P > -1 && this.reach === 1) { this.reach = n; void this.fetchAll(); }
    for (const i of [this.a, this.b]) { const l = this.of(i); if (l) l.seen = Math.min(1, l.seen + dt * 3.5); }
  }

  private of(i: number): Loaded | null { return this.slots[i]?.[this.side] ?? null; }
  /** C'è una foto in quel posto, anche se non è ancora arrivata. Una che non arriva mai lascia vedere la nebulosa. */
  private on(i: number): boolean { return !!this.slots[i]?.shots && this.slots[i][this.side] !== null; }

  /** Quanto è chiara la foto di un lavoro: se lo è, il testo sopra diventa scuro. */
  pale(i: number): boolean { return !!this.of(i)?.pale; }

  /** Le foto coprono tutto: quello che sta sotto non serve disegnarlo. */
  get solid(): boolean {
    return (this.p >= 1 || this.on(this.a)) && (this.p <= 0 || this.on(this.b));
  }

  draw(op: number): void {
    const { gl, U } = this;
    const show = (this.p < 1 && this.on(this.a)) || (this.p > 0 && this.on(this.b));
    if (op < 0.004 || !show) return;
    gl.useProgram(this.prog);
    gl.bindVertexArray(this.vao);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniform2f(U.uR, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.uniform1f(U.uP, this.p);
    gl.uniform1f(U.uOp, op);
    gl.uniform2f(U.uOn, this.on(this.a) ? 1 : 0, this.on(this.b) ? 1 : 0);
    ([[this.a, 0, U.uA, U.uFa, U.uCa], [this.b, 1, U.uB, U.uFb, U.uCb]] as const).forEach(([i, unit, tex, f, c]) => {
      const l = this.of(i);
      const s = this.slots[i]?.shots?.[this.side];
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, l?.tex ?? null);
      gl.uniform1i(tex, unit);
      gl.uniform4f(f, l?.w ?? 1, l?.h ?? 1, s?.focus[0] ?? 0.5, s?.focus[1] ?? 0.5);
      gl.uniform4f(c, s?.zoom ?? 1, s?.shade ?? 0, l?.pale ? 1 : 0, l ? ss(0, 1, l.seen) : 0);
    });
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.activeTexture(gl.TEXTURE0);
  }

  private drop(): void {
    this.queue++;
    for (const s of this.slots) for (const l of [s.wide, s.tall]) if (l) this.gl.deleteTexture(l.tex);
    this.slots = [];
  }

  dispose(): void {
    this.drop();
    this.gl.deleteVertexArray(this.vao);
    this.gl.deleteProgram(this.prog);
  }
}
