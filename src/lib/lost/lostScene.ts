// La nebulosa della pagina 404: la polvere prova a formare il numero dell'errore e non ci riesce mai del tutto.
// Ogni tanto si raccoglie, poi una folata la disperde; il cursore o il dito la scostano.
// È una scena a sé e leggera: chi si è perso non deve aspettare il motore del sito.

import { makeRandom, ss } from '@/lib/scene/math';

const VS = `#version 300 es
precision highp float;
in vec2 aTo; in vec4 aRnd;
uniform vec2 uRes, uMouse; uniform float uTime, uForm, uDpr, uPush, uUnit;
uniform vec3 uInk, uC1, uC2;
out vec4 vCol;
void main(){
  // un granello su sei non sa dove andare: resta polvere, sempre
  bool lost = aRnd.w < .16;
  float k = lost ? 0. : clamp(uForm * 1.7 - aRnd.x * .7, 0., 1.);
  k = k * k * (3. - 2. * k);
  float t = uTime;
  vec2 far = vec2(aRnd.y, aRnd.z) * uRes + vec2(sin(t * .21 + aRnd.x * 40.), cos(t * .17 + aRnd.y * 40.)) * 26. * uDpr;
  // la strada dal caos alla forma è una corrente, non una linea retta
  vec2 to = aTo + vec2(sin(aTo.y * .011 / uDpr + t * .6), cos(aTo.x * .009 / uDpr - t * .5)) * 3.2 * uDpr;
  vec2 p = mix(far, to, k);
  float bend = sin(3.1416 * k);
  p += vec2(sin(p.y * .006 / uDpr + t * .4), cos(p.x * .005 / uDpr - t * .3)) * 90. * uDpr * bend;
  vec2 m = p - uMouse; float L = length(m), R = uUnit * .42;
  float near = smoothstep(R, 0., L) * uPush;
  // ognuno si scosta a modo suo: tutti uguali scavavano un cerchio perfetto, da compasso
  p += m / max(L, 1.) * near * R * (.08 + .62 * aRnd.z * aRnd.z) + vec2(sin(aRnd.x * 90. + t), cos(aRnd.y * 90. - t)) * near * R * .12;
  gl_Position = vec4(p / uRes * vec2(2., -2.) + vec2(-1., 1.), 0., 1.);
  gl_PointSize = (1. + 1.1 * aRnd.y + .6 * near) * uDpr;
  // il colore arriva come nel resto del sito: un'onda che attraversa la polvere
  float w = .5 + .5 * sin(p.x * .0042 / uDpr + p.y * .003 / uDpr - t * .55);
  vec3 c = mix(uInk, mix(uC1, uC2, w), .25 + .55 * smoothstep(.35, 1., abs(w * 2. - 1.)));
  c = mix(c, uC1, near * .6);
  vCol = vec4(c, mix(.2 + .16 * aRnd.x, .5 + .4 * aRnd.x, k));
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

const rgb = (hex: string): [number, number, number] => {
  const h = hex.trim().replace('#', '');
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as [number, number, number];
};

/** Quanto è formato il numero: sale in due secondi, tiene, si disperde, riprova. Il ciclo dura 13 secondi. */
export const formAt = (t: number): number => {
  const c = t % 13;
  return ss(0.2, 2.8, c) * (1 - ss(9.4, 11.8, c));
};

/** Dove sta il numero, in pixel CSS: centro e larghezza. */
export interface Spot { x: number; y: number; w: number }

export class LostScene {
  ok = false;
  private gl: WebGL2RenderingContext | null;
  private prog: WebGLProgram | null = null;
  private buf: WebGLBuffer | null = null;
  private u: Record<string, WebGLUniformLocation | null> = {};
  private n = 0;
  private raf = 0;
  private dpr = 1;
  private unit = 1;
  private t0 = performance.now();
  private mouse: [number, number] = [-1e4, -1e4];
  private push = 0;
  private pushT = 0;

  constructor(private canvas: HTMLCanvasElement, private still: boolean) {
    this.gl = canvas.getContext('webgl2', { alpha: true, antialias: false });
    if (!this.gl || !this.setup(this.gl)) return;
    this.ok = true;
    canvas.addEventListener('webglcontextlost', this.lost);
    document.addEventListener('visibilitychange', this.wake);
  }

  layout(w: number, h: number, spot: Spot): void {
    const gl = this.gl;
    if (!gl || !this.prog) return;
    const d = (this.dpr = Math.min(window.devicePixelRatio || 1, 2));
    this.canvas.width = Math.round(w * d);
    this.canvas.height = Math.round(h * d);
    this.unit = spot.w * d * 0.5;
    // il numero si disegna su un foglio nascosto con il font dei titoli: i suoi pixel pieni sono i posti dei granelli
    const cv = document.createElement('canvas');
    cv.width = 720;
    cv.height = 320;
    const g = cv.getContext('2d', { willReadFrequently: true });
    if (!g) return;
    g.font = '700 320px "MC Display", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const wide = g.measureText('404').width;
    g.setTransform(700 / wide, 0, 0, 700 / wide, 360, 172);
    g.fillText('404', 0, 0);
    const px = g.getImageData(0, 0, cv.width, cv.height).data;
    const full: number[] = [];
    for (let i = 0; i < cv.width * cv.height; i++) if (px[i * 4 + 3] > 140) full.push(i);
    const { rnd } = makeRandom(404);
    this.n = w < 700 ? 11000 : 24000;
    const data = new Float32Array(this.n * 6);
    const k = (spot.w * d) / cv.width;
    for (let i = 0; i < this.n; i++) {
      const at = full[Math.floor(rnd() * full.length)] ?? 0;
      const x = ((at % cv.width) + rnd() - cv.width / 2) * k + spot.x * d;
      const y = (Math.floor(at / cv.width) + rnd() - cv.height / 2) * k + spot.y * d;
      data.set([x, y, rnd(), rnd(), rnd(), rnd()], i * 6);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    this.draw();
    this.wake();
  }

  /** Il cursore o il dito: fuori dalla pagina la spinta si spegne. */
  setMouse(x: number, y: number, on: boolean): void {
    this.pushT = on ? 1 : 0;
    if (on) this.mouse = [x, y];
  }

  dispose(): void {
    cancelAnimationFrame(this.raf);
    this.canvas.removeEventListener('webglcontextlost', this.lost);
    document.removeEventListener('visibilitychange', this.wake);
    if (this.gl && this.prog) { this.gl.deleteProgram(this.prog); this.gl.deleteBuffer(this.buf); }
  }

  private lost = (): void => { cancelAnimationFrame(this.raf); this.ok = false; };

  private wake = (): void => {
    cancelAnimationFrame(this.raf);
    if (this.ok && !document.hidden && !this.still) this.raf = requestAnimationFrame(this.frame);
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
    for (const n of ['uRes', 'uMouse', 'uTime', 'uForm', 'uDpr', 'uPush', 'uUnit', 'uInk', 'uC1', 'uC2']) this.u[n] = gl.getUniformLocation(prog, n);
    this.buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    ([['aTo', 2, 0], ['aRnd', 4, 8]] as const).forEach(([name, size, off]) => {
      const loc = gl.getAttribLocation(prog, name);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 24, off);
    });
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(prog);
    const css = getComputedStyle(document.documentElement);
    gl.uniform3f(this.u.uInk, ...rgb(css.getPropertyValue('--ink')));
    gl.uniform3f(this.u.uC1, ...rgb(css.getPropertyValue('--c1')));
    gl.uniform3f(this.u.uC2, ...rgb(css.getPropertyValue('--c2')));
    return true;
  }

  private frame = (): void => {
    this.push += (this.pushT - this.push) * 0.08;
    this.draw();
    this.raf = requestAnimationFrame(this.frame);
  };

  private draw(): void {
    const { gl, u } = this;
    if (!gl || !this.prog) return;
    const t = this.still ? 0 : (performance.now() - this.t0) / 1000;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(u.uRes, this.canvas.width, this.canvas.height);
    gl.uniform2f(u.uMouse, this.mouse[0] * this.dpr, this.mouse[1] * this.dpr);
    gl.uniform1f(u.uTime, t);
    // con il movimento ridotto il numero è lì, fermo
    gl.uniform1f(u.uForm, this.still ? 1 : formAt(t));
    gl.uniform1f(u.uDpr, this.dpr);
    gl.uniform1f(u.uPush, this.push);
    gl.uniform1f(u.uUnit, this.unit);
    gl.drawArrays(gl.POINTS, 0, this.n);
  }
}
