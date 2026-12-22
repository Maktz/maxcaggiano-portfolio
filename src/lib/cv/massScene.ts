// La nebulosa del CV: pochi granelli all'inizio, la sfera intera quando si arriva a oggi.
// È una scena a sé, leggera: la pagina non carica il motore del sito.

import { heartbeat } from '@/lib/scene/ripples';
import { makeRandom } from '@/lib/scene/math';
import { TINTS } from './mass';

const MAX = 8;

const VS = `#version 300 es
precision highp float;
in vec3 aDir; in vec4 aRnd; in float aGroup;
uniform float uDens, uMass, uTime, uDpr, uRadius, uGrow, uBeat, uFocusOn, uPaper, uSat;
uniform vec2 uSatLit;
uniform vec2 uRes, uCenter, uMouse;
uniform float uIn[${MAX}], uLit[${MAX}];
uniform vec3 uTint[${MAX}];
out vec4 vCol;
void main(){
  int g = int(aGroup + .5);
  // un velo di granelli c'è da subito: all'inizio è polvere
  bool seed = aRnd.w < .06;
  float k = seed ? 1. : clamp(uIn[g] * 1.8 - aRnd.x * .8, 0., 1.);
  k = k * k * (3. - 2. * k);
  // piccola nella barra la sfera tiene meno granelli: tutti insieme diventavano una macchia piena
  k *= 1. - smoothstep(uDens - .08, uDens, fract(aRnd.y * 7.3) * .92);
  float t = uTime * .07;
  vec3 d = aDir;
  // la superficie non è liscia: lo stesso respiro irregolare della sfera del sito
  float r = (1. - .07 * aRnd.y * aRnd.y) + .02 * sin(d.x * 5. + uTime * .4) * sin(d.y * 4. - uTime * .3);
  // quando escono i satelliti la sfera si ritira un po': l'orbita resta fuori dalla colonna del testo
  vec3 p = d * r * uGrow * (1. - .2 * smoothstep(0., 1., uSat)) * (1. + .05 * uBeat);
  // la materia arriva da fuori con una spirale, un granello dopo l'altro
  float a = (1. - k) * 1.6;
  vec3 far = d * (1.7 + 1.9 * aRnd.z);
  far.xz = mat2(cos(a), -sin(a), sin(a), cos(a)) * far.xz;
  p = mix(far, p, k);
  // finché non c'è massa la polvere è una nube sparsa, poi si raccoglie sulla sfera
  if (seed) p = mix(d * (.25 + 1.15 * aRnd.z) + .06 * sin(vec3(aRnd.x, aRnd.y, aRnd.z) * 40. + uTime * .5), p, smoothstep(.0, .3, uMass));
  p.xz = mat2(cos(t), -sin(t), sin(t), cos(t)) * p.xz;
  p.yz = mat2(.95, -.31, .31, .95) * p.yz;
  // due satelliti: un po' di polvere lascia la sfera e le gira intorno, su un'orbita inclinata
  float sat = aRnd.w > .945 ? 1. : aRnd.w > .89 ? 2. : 0.;
  float s = sat > 0. ? clamp(uSat * 1.7 - aRnd.x * .7, 0., 1.) : 0.;
  s = s * s * (3. - 2. * s);
  if (sat > 0.) {
    float o = uTime * .22 + (sat > 1.5 ? 3.5 : .55);
    vec3 c = vec3(cos(o) * 1.02, (sat > 1.5 ? -.3 : .42) * cos(o) + .16 * sin(o), sin(o) * 1.1);
    p = mix(p, c + d * r * (sat > 1.5 ? .15 : .11), s);
  }
  float persp = 4.2 / (4.2 - p.z);
  vec2 px = uCenter + vec2(p.x, -p.y) * uRadius * persp;
  // il cursore scosta appena i granelli, come nel resto del sito
  vec2 m = px - uMouse; float L = length(m), R = uRadius * .34;
  px += m / max(L, 1.) * smoothstep(R, 0., L) * R * .16;
  gl_Position = vec4(px / uRes * vec2(2., -2.) + vec2(-1., 1.), 0., 1.);
  float lit = uLit[g];
  gl_PointSize = (1. + 1.15 * aRnd.y + .7 * lit) * persp * uDpr;
  float depth = smoothstep(-1.1, 1., p.z);
  float al = mix(.16, .8, depth) * k * mix(1., .16, uFocusOn * (1. - lit)) * (1. + .5 * lit) * (1. + .2 * uBeat);
  // vicino il satellite è fitto: i granelli si accendono, di più quando si guarda la sua scheda
  float sl = sat > 1.5 ? uSatLit.y : uSatLit.x;
  al = mix(al, mix(.3, .8, depth) + .2 * sl, s);
  // sulla carta la polvere diventa inchiostro: tinte più scure, niente trasparenze lontane
  vec3 c = mix(uTint[g], uTint[g] * .62, uPaper);
  c = mix(c, uTint[sat > 1.5 ? 2 : 0], s * .75);
  vCol = vec4(c, min(al, 1.));
}`;

const FS = `#version 300 es
precision mediump float;
in vec4 vCol; out vec4 o;
void main(){
  vec2 q = abs(gl_PointCoord - .5);
  float a = 1. - smoothstep(.38, .5, max(q.x, q.y));
  if (a < .01) discard;
  o = vec4(vCol.rgb, vCol.a * a);
}`;

export interface Placement { x: number; y: number; r: number }

export class MassScene {
  ok = false;
  private gl: WebGL2RenderingContext | null;
  private prog: WebGLProgram | null = null;
  private u: Record<string, WebGLUniformLocation | null> = {};
  private count = 0;
  private raf = 0;
  private dpr = 1;
  private last = performance.now();
  private time = 0;
  private inT: number[];
  private inV: number[];
  private lit = new Array<number>(MAX).fill(0);
  private focus = -1;
  private focusV = 0;
  private beatAt = -1;
  private satOn = false;
  private satV = 0;
  private satFocus = -1;
  private satLit = [0, 0];
  private mouse: [number, number] = [-1e4, -1e4];
  private place: Placement = { x: 0, y: 0, r: 1 };

  constructor(private canvas: HTMLCanvasElement, private share: number[], private still: boolean) {
    this.inT = share.map(() => (still ? 1 : 0));
    this.inV = [...this.inT];
    this.gl = canvas.getContext('webgl2', { alpha: true, antialias: false });
    if (!this.gl || !this.setup(this.gl)) return;
    this.ok = true;
    canvas.addEventListener('webglcontextlost', this.lost);
    document.addEventListener('visibilitychange', this.wake);
    this.wake();
  }

  /** Dove sta la sfera, in pixel CSS. */
  layout(w: number, h: number, place: Placement): void {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = Math.round(w * this.dpr);
    const H = Math.round(h * this.dpr);
    if (this.canvas.width !== W || this.canvas.height !== H) {
      this.canvas.width = W;
      this.canvas.height = H;
    }
    this.place = place;
    // subito, senza aspettare il ciclo: ridimensionare il canvas lo svuota e il primo fotogramma può tardare
    this.draw(false);
  }

  /** Sposta la sfera senza toccare il canvas: la disegna il prossimo fotogramma. */
  move(place: Placement): void { this.place = place; }

  /** Quanto è arrivata ogni esperienza. Con il movimento ridotto la sfera è intera da subito. */
  setArrivals(v: number[]): void {
    if (!this.still) this.inT = v;
  }

  setFocus(i: number): void { this.focus = i; }

  setMouse(x: number, y: number): void { this.mouse = [x, y]; }

  /** A sfera completa partono i due battiti dei contatti. */
  setBeat(on: boolean): void {
    if (!on || this.still) this.beatAt = -1;
    else if (this.beatAt < 0) this.beatAt = this.time + 0.8;
  }

  /** I due satelliti: escono dalla sfera quando si arriva alla loro sezione. `focus` è la scheda guardata, o -1. */
  setSatellites(on: boolean, focus: number): void {
    this.satOn = on;
    this.satFocus = focus;
    if (this.still) this.satV = on ? 1 : 0;
  }

  /** La sfera finita, in inchiostro su fondo trasparente, per il PDF e la stampa. */
  paper(size: number): string {
    const { canvas, place, dpr } = this;
    const keep = [canvas.width, canvas.height];
    canvas.width = canvas.height = size;
    this.dpr = 1;
    this.place = { x: size / 2, y: size / 2, r: size * 0.36 };
    this.draw(true);
    const url = canvas.toDataURL('image/png');
    [canvas.width, canvas.height] = keep;
    this.dpr = dpr;
    this.place = place;
    this.draw(false);
    return url;
  }

  dispose(): void {
    cancelAnimationFrame(this.raf);
    this.canvas.removeEventListener('webglcontextlost', this.lost);
    document.removeEventListener('visibilitychange', this.wake);
    if (this.gl && this.prog) this.gl.deleteProgram(this.prog);
  }

  private lost = (): void => { cancelAnimationFrame(this.raf); this.ok = false; };

  private wake = (): void => {
    cancelAnimationFrame(this.raf);
    this.last = performance.now();
    if (this.ok && !document.hidden) this.raf = requestAnimationFrame(this.frame);
  };

  private setup(gl: WebGL2RenderingContext): boolean {
    const prog = gl.createProgram();
    if (!prog) return false;
    for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]] as const) {
      const s = gl.createShader(type);
      if (!s) return false;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        if (import.meta.env.DEV) console.log(gl.getShaderInfoLog(s));
        return false;
      }
      gl.attachShader(prog, s);
    }
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return false;
    this.prog = prog;
    for (const n of ['uDens', 'uMass', 'uTime', 'uDpr', 'uRadius', 'uGrow', 'uBeat', 'uFocusOn', 'uPaper', 'uRes', 'uCenter', 'uMouse', 'uIn', 'uLit', 'uTint', 'uSat', 'uSatLit']) this.u[n] = gl.getUniformLocation(prog, n);

    const n = (this.count = window.innerWidth < 900 ? 16000 : 34000);
    const { rnd } = makeRandom(17);
    const dirs = Array.from({ length: n }, (_, i) => {
      const y = 1 - (2 * (i + 0.5)) / n;
      const r = Math.sqrt(1 - y * y);
      const a = i * 2.399963 + rnd() * 0.5;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      // le esperienze non sono spicchi né strati: si mescolano in correnti, come vene in un marmo
      const v = Math.sin(x * 2.6 + Math.sin(y * 3.1) * 1.7) + Math.sin(y * 3.7 + z * 2.2 + Math.sin(x * 4) * 0.9) + rnd() * 1.1;
      return { x, y, z, v };
    }).sort((a, b) => a.v - b.v);
    const data = new Float32Array(n * 8);
    let g = 0;
    let cum = this.share[0] ?? 1;
    dirs.forEach((d, i) => {
      while (i / n > cum && g < this.share.length - 1) cum += this.share[++g];
      data.set([d.x, d.y, d.z, rnd(), rnd(), rnd(), rnd(), g], i * 8);
    });
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    ([['aDir', 3, 0], ['aRnd', 4, 12], ['aGroup', 1, 28]] as const).forEach(([name, size, off]) => {
      const loc = gl.getAttribLocation(prog, name);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 32, off);
    });
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    return true;
  }

  private frame = (now: number): void => {
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    if (!this.still) this.time += dt;
    const k = 1 - Math.exp(-dt * 3.2);
    const kf = 1 - Math.exp(-dt * 7);
    this.inV = this.inV.map((v, i) => v + ((this.inT[i] ?? 0) - v) * k);
    this.lit = this.lit.map((v, i) => v + ((i === this.focus ? 1 : 0) - v) * kf);
    this.focusV += ((this.focus >= 0 ? 1 : 0) - this.focusV) * kf;
    if (!this.still) this.satV += ((this.satOn ? 1 : 0) - this.satV) * (1 - Math.exp(-dt * 1.4));
    this.satLit = this.satLit.map((v, i) => v + ((i === this.satFocus ? 1 : 0) - v) * kf);
    this.draw(false);
    this.raf = requestAnimationFrame(this.frame);
  };

  private draw(paper: boolean): void {
    const { gl, u, dpr, place } = this;
    if (!gl || !this.prog) return;
    const arr = Array.from({ length: MAX }, (_, i) => (paper ? 1 : this.inV[i] ?? 0));
    // la sfera cresce in volume: il raggio segue la radice cubica della massa arrivata
    const mass = this.share.reduce((s, v, i) => s + v * arr[i], 0);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(this.prog);
    gl.uniform1f(u.uMass, mass);
    gl.uniform1f(u.uDens, paper ? 1.1 : Math.min(1.1, 0.34 + place.r / 110));
    gl.uniform1f(u.uTime, this.time);
    // su una sfera piccola i granelli si assottigliano, altrimenti sembrano mattoncini
    gl.uniform1f(u.uDpr, paper ? 1.5 : dpr * Math.max(0.62, Math.min(1, place.r / 240)));
    gl.uniform1f(u.uRadius, place.r * dpr);
    gl.uniform1f(u.uGrow, 0.42 + 0.58 * Math.cbrt(mass));
    gl.uniform1f(u.uBeat, this.beatAt < 0 || paper ? 0 : heartbeat(this.time - this.beatAt).beat);
    gl.uniform1f(u.uFocusOn, paper ? 0 : this.focusV);
    gl.uniform1f(u.uPaper, paper ? 1 : 0);
    gl.uniform1f(u.uSat, paper ? 0 : this.satV);
    gl.uniform2f(u.uSatLit, this.satLit[0], this.satLit[1]);
    gl.uniform2f(u.uRes, this.canvas.width, this.canvas.height);
    gl.uniform2f(u.uCenter, place.x * dpr, place.y * dpr);
    gl.uniform2f(u.uMouse, paper ? -1e4 : this.mouse[0] * dpr, paper ? -1e4 : this.mouse[1] * dpr);
    gl.uniform1fv(u.uIn, arr);
    gl.uniform1fv(u.uLit, paper ? new Array<number>(MAX).fill(0) : this.lit);
    gl.uniform3fv(u.uTint, Array.from({ length: MAX }, (_, i) => TINTS[i % TINTS.length]).flat());
    gl.drawArrays(gl.POINTS, 0, this.count);
  }
}
