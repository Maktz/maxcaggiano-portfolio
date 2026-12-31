// Il motore della scena: un unico spazio WebGL2 in cui la sfera di polvere e i titoli condividono
// la stessa camera e la stessa profondità di campo. I lavori le passano davanti a tutto schermo (photos.ts). Lo scroll fa girare
// la camera attorno alla sfera; il cursore la sposta di poco, scosta e accende la polvere che sfiora.
// Ogni azione ha una risposta di luce: arrivare su una stazione, cliccare, aprire un progetto,
// scrivere nel modulo mandano un impulso che corre sulla sfera; la rotta si disegna con il viaggio.
//
// L'interfaccia HTML (menu, testi brevi, modulo) resta a React: il motore la informa
// a ogni fotogramma tramite `onFrame`, senza passare per lo stato di React.

import { clamp, cross3, dot3, lerp, lookAt, madd, multiply, norm3, perspective, scale3, screenRect, ss, type Mat4, type ScreenRect, type Vec3 } from './math';
import { LAND, LAND_TILT, LandMarks, grownAt } from './land';
import { SUMMITS } from '@/data/summits';
import { barHeight, ROUTE, RS, STATION_IDS, STOPS, cameraAt, edgeMargin, margins, snapStops, chapterAt, local, makeLayout, makeTimeline, methodPhase, moveAt, navTargets, nodeOf, photoAt, routeAt, weightsAt, workAt, type Frame, type Layout, type Timeline, type Weights } from './journey';
import { WheelReader, dragShare, keyStep, ownTouch, swiped, wheelPixels } from './gestures';
import { ATTRIBUTES, STRIDE, buildDust, buildPassing, buildRoute, buildScribes, buildSphere, type PlacedTitle } from './particles';
import { Pulses } from './pulses';
import { HEART_WAIT, burstAt, heartbeat, rippleAt, stillStep } from './ripples';
import { CHAPTER_ACCENT, STATION_ACCENT, brandOf, readAccents } from './accents';
import { coverColors, forScreen, toHex } from './coverColors';
import { viewportSize } from '@/lib/viewport';
import { slugOf } from '@/lib/projectPath';
import type { Shots } from '@/data/stage';
import { passage } from '@/lib/passage';
import { alongStops, nearestStop } from './steps';
import { PASS_MS, Photos, passEase } from './photos';
import { BG, MAX_STATIONS, PLANE_FS, PLANE_VS, POINT_FS, POINT_VS } from './shaders';
import { CITIES } from '@/data/cities';
import { MAX_BANDS, PLANET, SPEED, angleAt, bandsOf, onRing, openAt, seen, startOf, tiltOf, type Seat } from './rings';
import { FPX, PAD, drawSheet, drawTitle, makeTitle, readDisplayTokens, readInk, type DisplayTokens, type SheetArt, type Title } from './titles';

export interface StationTitle {
  id: string;
  wide: string[];
  narrow: string[];
  align: 'left' | 'center';
}

export interface SceneWork {
  title: string;
  /** le foto a tutto schermo; null per la parete, dietro cui resta la nebulosa, e per la pagina pubblicitaria, che ha un foglio a tinta unita */
  shots: Shots | null;
}

export interface SceneElements {
  canvas: HTMLCanvasElement;
  track: HTMLElement;
  cursor?: HTMLElement | null;
  ring?: HTMLElement | null;
  /** i blocchi di testo delle sezioni, con il nome della stazione in `data-w`: la scena si dispone sulla loro altezza */
  texts?: HTMLElement[];
  /** un gesto che la forma ha raccolto: serve al suono, che lo segue insieme alla luce */
  onTouch?: (t: ShapeTouch) => void;
}

/** `x` e `y` sono il punto sulla forma visto da chi guarda (−1–1), `side` dove sta la forma sullo schermo (−1–1), `k` la forza. */
export interface ShapeTouch { kind: 'wave' | 'mound'; x: number; y: number; side: number; k: number }

export interface FrameInfo {
  T: number;
  weights: Weights;
  /** il lavoro davanti */
  work: number;
  /** si è fra i lavori, quanto si vede il loro testo (si ritira mentre passa l'onda) e quanto le foto coprono la scena */
  inWorks: boolean;
  workText: number;
  veil: number;
  /** la tappa in cui si è, o verso cui si sta andando: il menu lo dice insieme al gesto, non a viaggio finito */
  stop: number;
  /** a che punto del percorso si è, anche a metà fra due tappe: il pianeta in fondo gira con questo */
  along: number;
  /** le due voci dei lavori in vista e a che punto è il passaggio: lo segue il feed del telefono */
  slide: { a: number; b: number; p: number };
  /** la foto è chiara: in alto dove sta il nome, in basso dove sta il testo */
  pale: { top: boolean; low: boolean };
  /** dove sta sullo schermo il testo di ogni titolo visibile: le didascalie si appoggiano sotto */
  anchors: Record<string, ScreenRect>;
  /** come è allineato ogni titolo: la didascalia lo segue */
  aligns: Record<string, 'left' | 'center'>;
  /** dove sta sullo schermo il blocco di testo di ogni sezione visibile, in pixel */
  blocks: Record<string, ScreenBlock>;
  /** la tinta del momento, in esadecimale: quella del capitolo o, ai lavori, quella del progetto davanti */
  accent: string;
  /** dove si trova ogni città lungo la sua orbita, sullo schermo */
  seats: Seat[];
  /** le cime della carta, sullo schermo, e quanto sono cresciute (0–1) */
  peaks: Peak[];
  /** quanto è gonfia la sfera dei contatti (0–1) e se la scena riposa: li ascolta il suono */
  beat: number;
  idle: boolean;
  /** quanto si sta tenendo premuta la nebulosa, 0–1 */
  hold: number;
}

export type NavTarget = keyof ReturnType<typeof navTargets>;

export interface Peak { x: number; y: number; up: number }

/** Un blocco di testo sullo schermo: il punto a cui si aggancia, la sua larghezza e da che lato si allinea. */
export interface ScreenBlock { x: number; y: number; w: number; align: 'left' | 'right' | 'center' }

/** Quanti secondi resta sola la prima metà della frase sulla polvere. */
const FORM_AT = 0.9;

/** La vista della camera nell'ultimo fotogramma: serve a trovare il punto della sfera sotto un clic. */
interface CameraView { eye: Vec3; x: Vec3; y: Vec3; z: Vec3; tanH: number; shift: number; shiftY: number }

interface GPUSet { vao: WebGLVertexArrayObject; buf: WebGLBuffer; n: number }
interface TitleState { tex: WebGLTexture | null; pos: Vec3; size: [number, number]; frame: Frame; upp: number; hang: number; focus: number; shown: boolean; dpos?: Vec3; k?: number }

const MAX_WORKS = 13;

// idle dopo 18 secondi di quiete: con 7 arrivava mentre si stava ancora leggendo
const IDLE_MS = 18000;
const POINT_UNIFORMS = ['uView', 'uProj', 'uRead', 'uTime', 'uFocus', 'uAperture', 'uPx', 'uSurprise', 'uHold', 'uSet', 'uAspect', 'uMouseOn', 'uMaxPt', 'uRs', 'uMouse', 'uInk', 'uTL', 'uRoute', 'uPulse', 'uPulseK', 'uPulseC', 'uWaveC', 'uWave', 'uWaveK', 'uAcc', 'uPass', 'uGather', 'uShape', 'uBreath', 'uSpread', 'uRipple', 'uSplash', 'uCamR', 'uCamU', 'uCamN', 'uBand', 'uBandO', 'uBandAny', 'uTilt', 'uRingGain', 'uOrbit', 'uMark'];
const PLANE_UNIFORMS = ['uView', 'uProj', 'uPos', 'uSize', 'uRight', 'uUp', 'uTex', 'uOp', 'uFocus', 'uAperture', 'uPx', 'uTexPerUnit', 'uBias', 'uInk'];
const UP: Vec3 = [0, 1, 0];
type Uniforms = Record<string, WebGLUniformLocation | null>;

export class Scene {
  readonly ok: boolean;
  private gl: WebGL2RenderingContext | null;
  private els: SceneElements;
  private onFrame: (f: FrameInfo) => void;
  private reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private fine = matchMedia('(hover: hover) and (pointer: fine)').matches;

  private tok: DisplayTokens = readDisplayTokens();
  private ink = readInk();
  /** le due tinte del sito */
  private pal = readAccents();
  /** le due tinte di ogni lavoro: della sua identità, o della sua foto */
  private workPal: ([Vec3, Vec3] | null)[] = [];
  private photos: Photos | null = null;
  /** la tinta del momento e le due delle onde: sfumano verso le prossime mentre la camera vola */
  private acc: Vec3 = [...this.pal[CHAPTER_ACCENT[0]]] as Vec3;
  private waveC: [Vec3, Vec3] = [[...this.pal[0]] as Vec3, [...this.pal[1]] as Vec3];
  /** fase e forza delle onde di colore: scorrono sempre, e più in fretta mentre si scorre la pagina */
  private wave = 0;
  private waveK = 0.5;
  private lastT = 0;
  private curWork = 0;
  private stations: StationTitle[];
  private works: SceneWork[] = [];
  private titles: Title[] = [];
  private tstate: TitleState[] = [];
  private tl: Timeline = makeTimeline(1);
  private lay: Layout | null = null;
  private ready = false;
  private fontsReady = false;
  private buildToken = 0;
  // il preloader: la build completa più recente, da quando è finita, raccolta della polvere
  private doneToken = 0;
  private doneAt = 0;
  private gather = 0;
  private gatherT = 0;
  private released = false;
  // la forma della nebulosa: pesi di nube, parabola, spirale, cubo, nodo, pianeta, territorio e città, ammorbiditi
  private shape = [0, 0, 0, 0, 0, 0, 0, 0];
  /** le tracce di chi modella il territorio, le sue cime sullo schermo, e da quanto si guarda la carta */
  private land = new LandMarks();
  private peaks: Peak[] = [];
  private landT = 0;
  /** secondi passati davanti alla polvere: dopo un attimo la frase continua, e la polvere prende forma */
  private formT = 0;
  // l'anello delle città: le fasce, quale è accesa, da quanto si sta aprendo
  private bands = bandsOf(CITIES);
  private bandLit = this.bands.map(() => 0);
  private bandAny = 0;
  private city = -1;
  private ringT = 0;
  // quanta strada hanno fatto le orbite, a che passo vanno, e se devono portare fuori una città nascosta dal pianeta
  private orbit = 0;
  private pace = 1;
  private fetch = false;
  private seats: FrameInfo['seats'] = [];
  private bandBuf = new Float32Array(MAX_BANDS * 4);
  private openBuf = new Float32Array(MAX_BANDS);
  private camB: [Vec3, Vec3, Vec3] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  // idle: quando nessuno tocca niente per un po' la nebulosa si espande e i testi si abbassano
  private lastInput = 0;
  private idle = 0;
  // quiete: 1 quando lo scroll è fermo da un attimo. Dal metodo in poi le onde la premiano
  private still = 0;
  private lastMove = 0;
  // l'idle dei contatti: la nebulosa resta sola al centro, senza testi, e batte
  private solo = 0;
  /** la camera verso il centro (move) e i testi che se ne vanno (fade): due letture della stessa curva */
  private soloMove = 0;
  private soloFade = 0;
  private soloCss = -1;
  private echo = 0;
  /** quando il cuore dei contatti si è svegliato: dopo che la pagina si è posata, mai durante l'arrivo */
  private heartAt = -1;
  private beatNow = 0;
  /** una scheda aperta sopra la scena, o l'indice dei lavori */
  private doss = false;

  private pointProg: WebGLProgram | null = null;
  private planeProg: WebGLProgram | null = null;
  private PU: Uniforms = {};
  private QU: Uniforms = {};
  private quadVAO: WebGLVertexArrayObject | null = null;
  private sets: Partial<Record<'sphere' | 'scribe' | 'dust' | 'route' | 'passing', GPUSet>> = {};
  private garbage: { buffers: WebGLBuffer[]; textures: WebGLTexture[]; vaos: WebGLVertexArrayObject[] } = { buffers: [], textures: [], vaos: [] };

  private W = 1;
  private H = 1;
  private pulses = new Pulses();
  /** l'ultima stazione su cui la camera è arrivata: un impulso a ogni cambio */
  private arrived = '';
  private beat = 0;
  private cam: CameraView | null = null;
  private anchors: Record<string, ScreenRect> = {};
  private blocks: Record<string, ScreenBlock> = {};
  private aligns: Record<string, 'left' | 'center'> = {};
  private DPR = 1;
  /** si è fermi davanti a una foto: il canvas usa tutti i pixel dello schermo */
  private sharp = false;
  private raf = 0;
  private resizeTimer = 0;
  private nodes: Record<string, Vec3> = Object.fromEntries(STATION_IDS.map((id) => [id, nodeOf(id)]));
  private s = {
    mx: 0, my: 0, tmx: 0, tmy: 0, on: false, px: 0, py: 0, rx: 0, ry: 0, cx: 0, cy: 0,
    sv: 0, sur: 0, surUntil: 0, hold: 0, holdT: 0, fov: 34, last: performance.now(),
    sy: 0, t0: performance.now(), holding: false,
  };

  constructor(els: SceneElements, stations: StationTitle[], onFrame: (f: FrameInfo) => void) {
    this.els = els;
    this.stations = stations;
    this.onFrame = onFrame;
    this.gl = els.canvas.getContext('webgl2', { antialias: true, alpha: false });
    this.ok = !!this.gl && this.initGL();
    this.s.sy = scrollY;
    this.resize();
    addEventListener('resize', this.onResize);
    addEventListener('pointermove', this.onMove);
    addEventListener('pointerdown', this.onDown);
    addEventListener('pointerup', this.onUp);
    addEventListener('pointercancel', this.onUp);
    document.addEventListener('mouseleave', this.onLeave);
    for (const ev of ['wheel', 'keydown', 'touchstart', 'scroll', 'pointerdown'] as const) addEventListener(ev, this.onAny, { passive: true });
    // senza WebGL la pagina è un documento normale e scorre da sola
    if (this.ok) {
      addEventListener('scroll', this.onScroll, { passive: true });
      addEventListener('wheel', this.onWheel, { passive: false });
      addEventListener('keydown', this.onKey);
      addEventListener('touchstart', this.onTouchStart, { passive: true });
      addEventListener('touchmove', this.onTouchMove, { passive: false });
      for (const ev of ['touchend', 'touchcancel'] as const) addEventListener(ev, this.onTouchEnd, { passive: true });
    }
    this.lastInput = performance.now();
    // il titolo si misura con il font vero: aspettarlo evita un primo disegno con il font di riserva.
    // Se arriva dopo, i titoli si ridisegnano
    const spec = `${this.tok.weight} 100px ${this.tok.family}`;
    document.fonts.load(spec)
      .then(() => document.fonts.ready)
      .catch(() => undefined)
      .finally(() => {
        this.fontsReady = true;
        this.tok = readDisplayTokens();
        this.ink = readInk();
        this.pal = readAccents();
        this.build();
      });
    document.fonts.addEventListener('loadingdone', this.onFontsLoaded);
    this.raf = requestAnimationFrame(this.frame);
  }

  /**
   * I lavori, la parete e la pagina pubblicitaria comprese. Può arrivare più volte: prima la copia salvata, poi Sanity.
   * `first`: quello che si vedrà per primo, se si arriva da un indirizzo diretto; la sua foto si carica prima.
   */
  setWorks(works: SceneWork[], first = 0): void {
    this.works = works.slice(0, MAX_WORKS);
    this.tl = makeTimeline(this.works.length);
    this.workPal = this.works.map((w) => this.pair(brandOf(w.shots ? slugOf(w.title) : null)));
    this.photos?.set(this.works.map((w) => w.shots), first);
    this.drawPaper();
    this.resize();
    this.build();
  }

  /** Le due tinte di un lavoro. Se ne ha una sola, la seconda è quella del sito più lontana. */
  private pair(c: Vec3[] | null): [Vec3, Vec3] | null {
    if (!c) return null;
    const far = (p: Vec3) => Math.abs(p[0] - c[0][0]) + Math.abs(p[1] - c[0][1]) + Math.abs(p[2] - c[0][2]);
    const second = c.find((v) => far(v) > 0.3) ?? (far(this.pal[0]) > far(this.pal[1]) ? this.pal[0] : this.pal[1]);
    return [forScreen(c[0]), forScreen(second)];
  }

  /**
   * Salto diretto: dal menu o da un link si arriva alla sezione senza attraversare le altre.
   * La scena si spegne in un attimo, la pagina salta, la molla dello scroll e le forme si posano
   * subito sul punto d'arrivo, e la scena si riaccende già lì.
   */
  private settle = false;
  private jumpTimer = 0;
  jump(top: number): void {
    const root = document.documentElement;
    const land = () => {
      clearTimeout(this.snapTimer);
      this.trip = null;
      this.landing = null;
      window.scrollTo({ top, behavior: 'instant' as ScrollBehavior });
      this.s.sy = scrollY;
      this.s.sv = 0;
      this.settle = true;
      this.lastInput = performance.now();
      requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('is-jump')));
    };
    clearTimeout(this.jumpTimer);
    if (this.reduced) { land(); return; }
    root.classList.add('is-jump');
    this.landing = top;
    this.jumpTimer = window.setTimeout(land, 220);
  }

  /** Posizione di scroll, in pixel, di una voce del menu. */
  scrollTop(target: NavTarget): number {
    return navTargets(this.tl)[target] * this.H;
  }

  /** Posizione di scroll, in pixel, di un lavoro: serve a chi arriva dal suo indirizzo. */
  workTop(i: number): number {
    return workAt(this.tl, i) * this.H;
  }

  setDossier(on: boolean): void {
    this.doss = on;
  }

  /** Una scheda aperta, o in arrivo da un link: finché c'è, la scena non scarica le foto degli altri lavori. */
  private quiet = false;
  setQuiet(on: boolean): void {
    this.quiet = on;
    this.photos?.wait(on);
  }

  /** L'ultimo tocco sulla scena: da lì parte un anello d'onda. */
  private splash: { p: Vec3; t: number } | null = null;

  /** Dalla barra: un'onda sola porta dritto al lavoro `i`, senza far sfilare gli altri. */
  glide(i: number): void {
    clearTimeout(this.snapTimer);
    this.trip = null;
    window.scrollTo({ top: this.workTop(i), behavior: 'instant' as ScrollBehavior });
  }

  /** Un clic su una foto la increspa dal punto toccato: più a lungo la si è tenuta premuta, più è forte. */
  ripple(x: number, y: number): void {
    if (!this.reduced) this.photos?.ripple(x, y, 1.1 + this.charge * 1.6);
    this.charge = 0;
  }
  private charge = 0;
  private letGo(): void {
    this.charge = this.photos?.release() ?? 0;
    this.els.ring?.classList.remove('press');
  }

  /**
   * La barra trascinata: la pagina sta dov'è la mano, anche a metà fra due tappe. Null quando la si lascia,
   * e allora ci si posa sulla tappa più vicina.
   */
  scrub(pos: number | null): void {
    if (!this.free) return;
    clearTimeout(this.snapTimer);
    this.trip = null;
    this.scrubbing = pos !== null;
    const stops = this.stopsPx();
    if (pos === null) { this.travel(stops[this.stopNow(stops)]); return; }
    const a = Math.min(stops.length - 2, Math.floor(pos));
    window.scrollTo({ top: stops[a] + (stops[a + 1] - stops[a]) * (pos - a), behavior: 'instant' as ScrollBehavior });
  }
  private scrubbing = false;

  /** La città scelta sull'anello: la sua fascia si accende, le altre si abbassano. -1 per nessuna. */
  setCity(i: number): void {
    this.city = i;
    // scelta da tastiera mentre è dietro al pianeta: le orbite corrono finché non esce
    this.fetch = i >= 0 && (this.seats[i]?.seen ?? 1) < 0.35;
  }

  /**
   * La pagina pubblicitaria: il foglio è color carta e, mentre si scrive il nome di un brand, prende la sua tinta.
   * Da lì in poi quei due colori restano nella polvere e nel metodo: è la sua idea che prende forma.
   */
  private paper: Vec3 = readInk();
  private paperTo: Vec3 = this.paper;
  private yours: [Vec3, Vec3] | null = null;
  setYours(paper: Vec3 | null, c: [Vec3, Vec3] | null): void {
    this.paperTo = paper ?? this.ink;
    this.yours = this.pair(c);
  }

  private art: SheetArt = { px: 0, words: [] };
  private artC = document.createElement('canvas');
  /** La scritta del foglio: dove va ogni parola lo misura la pagina, che la tiene anche come testo. */
  setSheet(art: SheetArt): void { this.art = art; this.drawPaper(); }
  private drawPaper(): void {
    const { photos } = this;
    // in verticale il foglio è un reel come gli altri, e lo disegna la pagina
    if (!photos || photos.reels || !this.works.length) return;
    photos.paper = this.paper;
    photos.sheet(this.works.length - 1, drawSheet(this.artC, this.art, this.tok, this.W, this.H, Math.min(2, this.sharpDpr())));
  }

  /** Il sito va avanti da solo: qualcuno lo sta guardando anche se non tocca niente, e l'idle non deve partire. */
  stir(): void { this.lastInput = performance.now(); }

  surprise(ms = 500): void {
    this.s.surUntil = performance.now() + ms;
  }

  /** Un impulso dal punto della sfera di una stazione. `k` è l'intensità: 1 per un arrivo. */
  pulseFrom(id: string, k = 1): void {
    if (this.reduced || !(id in this.nodes)) return;
    this.pulses.add(this.nodes[id], k, performance.now() / 1000, this.colorOf(id));
  }

  /** La tinta di una stazione: ai lavori quella del progetto davanti, altrove quella del suo capitolo. */
  private colorOf(id: string): Vec3 {
    if (id === 'work' && this.workPal[this.curWork]) return this.workPal[this.curWork]![0];
    return this.pal[STATION_ACCENT[id] ?? 0];
  }

  /** Quanto è pronto il sito: il font, la scena e la prima foto. Una foto lenta non tiene fermo nessuno per più di due secondi e mezzo. */
  loadState(): { fonts: boolean; images: number; ready: boolean } {
    const built = this.fontsReady && this.buildToken > 0 && this.doneToken === this.buildToken;
    const photo = !this.photos || this.photos.first;
    return { fonts: this.fontsReady, images: photo ? 1 : 0, ready: built && (photo || performance.now() - this.doneAt > 2500) };
  }

  /** Il preloader avanza: la polvere si raccoglie, ma la sfera si chiude solo all'ingresso. */
  setLoad(p: number): void {
    if (!this.released) this.gatherT = clamp(p) * 0.82;
  }

  /** Fine del caricamento: la sfera si chiude e parte l'ingresso del titolo. */
  release(): void {
    if (this.released) return;
    this.released = true;
    this.gatherT = 1;
    this.s.t0 = performance.now();
  }

  private gone = false;
  dispose(): void {
    this.gone = true;
    cancelAnimationFrame(this.raf);
    clearTimeout(this.resizeTimer);
    removeEventListener('resize', this.onResize);
    removeEventListener('pointermove', this.onMove);
    removeEventListener('pointerdown', this.onDown);
    removeEventListener('pointerup', this.onUp);
    removeEventListener('pointercancel', this.onUp);
    document.removeEventListener('mouseleave', this.onLeave);
    for (const ev of ['wheel', 'keydown', 'touchstart', 'scroll', 'pointerdown'] as const) removeEventListener(ev, this.onAny);
    removeEventListener('scroll', this.onScroll);
    removeEventListener('wheel', this.onWheel);
    removeEventListener('keydown', this.onKey);
    removeEventListener('touchstart', this.onTouchStart);
    removeEventListener('touchmove', this.onTouchMove);
    this.dropTouch();
    for (const ev of ['touchend', 'touchcancel'] as const) removeEventListener(ev, this.onTouchEnd);
    document.fonts.removeEventListener('loadingdone', this.onFontsLoaded);
    clearTimeout(this.snapTimer);
    clearTimeout(this.jumpTimer);
    document.body.classList.remove('holding');
    document.documentElement.classList.remove('is-idle', 'is-jump');
    this.buildToken++;
    const gl = this.gl;
    if (!gl) return;
    // niente loseContext: in sviluppo StrictMode rimonta lo stesso canvas, e un contesto perso non torna
    for (const s of Object.values(this.sets)) if (s) { gl.deleteVertexArray(s.vao); gl.deleteBuffer(s.buf); }
    for (const t of this.tstate) if (t.tex) gl.deleteTexture(t.tex);
    this.photos?.dispose();
    for (const b of this.garbage.buffers) gl.deleteBuffer(b);
    for (const v of this.garbage.vaos) gl.deleteVertexArray(v);
    for (const p of [this.pointProg, this.planeProg]) if (p) gl.deleteProgram(p);
  }

  /* ---------------------------------------------------------------- GL */

  private compile(type: number, src: string): WebGLShader {
    const gl = this.gl!;
    const sh = gl.createShader(type)!;
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh) ?? 'shader');
    return sh;
  }

  private program(vs: string, fs: string): WebGLProgram {
    const gl = this.gl!;
    const p = gl.createProgram()!;
    const a = this.compile(gl.VERTEX_SHADER, vs);
    const b = this.compile(gl.FRAGMENT_SHADER, fs);
    gl.attachShader(p, a);
    gl.attachShader(p, b);
    gl.linkProgram(p);
    gl.deleteShader(a);
    gl.deleteShader(b);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? 'program');
    return p;
  }

  private uniforms(p: WebGLProgram, names: string[]): Uniforms {
    const gl = this.gl!;
    return Object.fromEntries(names.map((n) => [n, gl.getUniformLocation(p, n)]));
  }

  private quad(programs: WebGLProgram[]): WebGLVertexArrayObject {
    const gl = this.gl!;
    const v = gl.createVertexArray()!;
    gl.bindVertexArray(v);
    const b = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-0.5, -0.5, 0.5, -0.5, -0.5, 0.5, 0.5, 0.5]), gl.STATIC_DRAW);
    for (const p of programs) {
      const l = gl.getAttribLocation(p, 'aQ');
      if (l >= 0) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0); }
    }
    gl.bindVertexArray(null);
    this.garbage.buffers.push(b);
    this.garbage.vaos.push(v);
    return v;
  }

  private initGL(): boolean {
    try {
      this.pointProg = this.program(POINT_VS, POINT_FS);
      this.planeProg = this.program(PLANE_VS, PLANE_FS);
      this.PU = this.uniforms(this.pointProg, POINT_UNIFORMS);
      this.QU = this.uniforms(this.planeProg, PLANE_UNIFORMS);
      this.quadVAO = this.quad([this.planeProg]);
      this.photos = new Photos(this.gl!, (vs, fs) => this.program(vs, fs));
      this.photos.wait(this.quiet);
      this.photos.onLoad = (i, el) => { this.workPal[i] ??= this.pair(coverColors(el)); };
      return true;
    } catch (err) {
      if (import.meta.env.DEV) console.error('[scena]', err);
      return false;
    }
  }

  private upload(data: Float32Array, old?: GPUSet): GPUSet {
    const gl = this.gl!;
    if (old) { gl.deleteVertexArray(old.vao); gl.deleteBuffer(old.buf); }
    const vao = gl.createVertexArray()!;
    gl.bindVertexArray(vao);
    const buf = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    let off = 0;
    for (const [n, k] of ATTRIBUTES) {
      const loc = gl.getAttribLocation(this.pointProg!, n);
      if (loc >= 0) { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, k, gl.FLOAT, false, STRIDE * 4, off * 4); }
      off += k;
    }
    gl.bindVertexArray(null);
    return { vao, buf, n: data.length / STRIDE };
  }

  private texture(src: TexImageSource): WebGLTexture {
    const gl = this.gl!;
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }

  /* ---------------------------------------------------------------- contenuti */

  private build(): void {
    // il font può arrivare dopo che la scena è stata smontata
    if (!this.ok || this.gone || !this.fontsReady || !this.works.length) return;
    const token = ++this.buildToken;
    // la misura dei titoli cambia con la finestra: la decide il foglio di stile
    this.tok = readDisplayTokens();
    const gl = this.gl!;

    // le stazioni con la colonna laterale si dispongono nello spazio che resta accanto
    // la scena ragiona in altezza di riga: con l'interlinea più larga il corpo delle lettere deve restare lo stesso
    const row = (px: number) => (px * 1.064 * this.tok.leading) / this.H;
    const texts: Record<string, number> = {};
    for (const el of this.els.texts ?? []) {
      // in orizzontale solo le foto occupano tutta la larghezza; gli altri testi hanno la loro colonna accanto alla forma
      if (this.W > this.H && el.dataset.w !== 'born') continue;
      el.style.width = `${Math.round(this.W - 2 * edgeMargin(this.W, this.H))}px`;
      texts[el.dataset.w ?? ''] = el.offsetHeight;
    }
    const lay = makeLayout(this.W / this.H, this.W, this.tl, row(this.tok.size), row(this.tok.sizeNarrow), texts);
    this.aligns = Object.fromEntries(Object.entries(lay.st).map(([id, s]) => [id, s.left !== undefined ? 'left' : 'center']));
    this.lay = lay;
    const small = this.W < 700;

    // i nomi dei lavori non sono qui: stanno sulla foto, in HTML, dove si leggono subito
    for (const t of this.tstate) if (t.tex) gl.deleteTexture(t.tex);
    this.titles = this.stations.map((s) => makeTitle(s.id, s.wide, s.narrow, lay.st[s.id].left !== undefined ? 'left' : 'center'));
    const placed: PlacedTitle[] = [];
    const drawn = this.titles.map((t) => {
      t.lines = lay.wide ? t.wide : t.narrow;
      t.measured = false;
      const st = lay.st[t.id];
      // il manifesto del telefono è grande il doppio: con la stessa crenatura le lettere si fonderebbero
      const poster = st.bottom !== undefined;
      const c = drawTitle(t, poster ? { ...this.tok, tracking: this.tok.tracking * 0.82 } : this.tok);
      const mate = st.stack && this.titles.find((o) => o.id === st.stack!.with);
      const rows = t.lines.length + (mate ? (lay.wide ? mate.wide : mate.narrow).length : 0);
      return { t, st, poster, c, rows, lineH: Math.min(st.lineH, st.maxW / ((c.width - PAD * 2) / (FPX * this.tok.leading)), (st.maxH ?? 1e9) / rows) };
    });
    this.tstate = drawn.map(({ t, st, poster, c, rows, lineH: own }) => {
      // le due metà di una frase hanno lo stesso corpo: quello della più lunga
      const lineH = st.stack ? Math.min(own, drawn.find((o) => o.t.id === st.stack!.with)?.lineH ?? own) : own;
      const rest = (rows - t.lines.length) * lineH;
      const upp = lineH / (FPX * this.tok.leading);
      const size: [number, number] = [c.width * upp, c.height * upp];
      // a quel corpo il bianco a sinistra delle lettere è di 6 px: senza toglierlo il titolo sembra rientrato rispetto al resto
      const hang = poster ? 0.055 * FPX * upp : 0;
      const cx = st.left !== undefined ? st.left + size[0] / 2 - PAD * upp - hang : st.cx ?? 0;
      const y = st.bottom !== undefined
        ? st.bottom + (st.stack?.below ? 0 : rest) + (t.lines.length * lineH) / 2
        : st.y + (st.stack ? ((st.stack.below ? -1 : 1) * rest) / 2 : 0);
      const pos = local(st.frame, cx, y);
      placed.push({ canvas: c, pos, size, frame: st.frame, chars: t.lines.join('').length });
      return { tex: this.texture(c), pos, size, frame: st.frame, upp, hang, focus: 1, shown: false };
    });

    this.sets.sphere = this.sets.sphere ?? this.upload(buildSphere(small));
    this.sets.passing = this.sets.passing ?? this.upload(buildPassing(small));
    this.sets.scribe = this.upload(buildScribes(placed, small), this.sets.scribe);
    this.sets.dust = this.sets.dust ?? this.upload(buildDust(small));
    this.sets.route = this.sets.route ?? this.upload(buildRoute(ROUTE.map((id) => STOPS[id][0]), small));
    this.ready = true;
    this.doneToken = token;
    this.doneAt = performance.now();
  }

  /* ---------------------------------------------------------------- input */

  /** Una foto ferma si vede a tutta la risoluzione dello schermo; la nebulosa, che è luce sfocata, ne chiede meno. */
  private sharpDpr(): number {
    return Math.min(devicePixelRatio || 1, 3, Math.max(1, Math.sqrt(8.6e6 / (this.W * this.H))));
  }

  /** Cambia la risoluzione solo a scena ferma: a metà di un'onda si perderebbe un fotogramma. */
  private sharpen(): void {
    const rest = this.photos?.resting;
    if (!rest || rest === (this.sharp ? 'photo' : 'nebula')) return;
    this.sharp = rest === 'photo';
    this.sizeCanvas();
  }

  private sizeCanvas(): void {
    this.DPR = this.sharp ? this.sharpDpr() : Math.min(1.75, devicePixelRatio || 1);
    const c = this.els.canvas;
    const w = Math.round(this.W * this.DPR), h = Math.round(this.H * this.DPR);
    if (c.width === w && c.height === h) return;
    c.width = w;
    c.height = h;
    this.gl?.viewport(0, 0, w, h);
  }

  private resize(): void {
    [this.W, this.H] = viewportSize();
    const c = this.els.canvas;
    // il canvas è alto esattamente quanto la scena che disegna: niente stiramenti quando le barre del browser si muovono
    c.style.height = `${this.H}px`;
    this.sizeCanvas();
    this.els.track.style.height = `${(this.tl.total + 1) * this.H}px`;
    if (!this.gl || !this.ok) return;
    this.gl.viewport(0, 0, c.width, c.height);
    this.photos?.resize(this.W, this.H, this.sharpDpr());
  }

  private onResize = (): void => {
    // sul telefono la barra degli indirizzi che compare e sparisce manda resize a ogni scroll:
    // se la misura della scena non cambia, non c'è niente da ricostruire
    const [w, h] = viewportSize();
    if (w === this.W && h === this.H) return;
    // la pagina si misura in schermate: con un'altra finestra gli stessi pixel cadono a metà fra due tappe,
    // e lì la nebulosa è un miscuglio di due forme. Si resta sulla tappa in cui si era
    const at = this.stopNow(this.stopsPx());
    this.resize();
    if (this.ok) {
      clearTimeout(this.snapTimer);
      this.trip = null;
      window.scrollTo({ top: this.stopsPx()[at], behavior: 'instant' as ScrollBehavior });
      this.s.sy = scrollY;
      this.s.sv = 0;
      this.settle = true;
    }
    clearTimeout(this.resizeTimer);
    this.resizeTimer = window.setTimeout(() => this.build(), 200);
  };

  private onFontsLoaded = (): void => {
    if (!this.fontsReady) return;
    clearTimeout(this.resizeTimer);
    this.resizeTimer = window.setTimeout(() => this.build(), 120);
  };

  private onAny = (e: Event): void => {
    this.wake(e);
    this.lastInput = performance.now();
  };

  /**
   * Il risveglio: il primo gesto dopo l'idle fa partire un'onda dal punto toccato (o dal centro
   * della nebulosa, se il gesto non ha un punto: rotella, tastiera, scroll) mentre la nebulosa
   * si richiude e i testi tornano. Chi torna capisce che è stato il suo gesto a riaccendere la scena.
   */
  private wokeAt = 0;
  private wake(e: Event): void {
    const now = performance.now();
    if (this.idle < 0.5 || this.reduced || now - this.wokeAt < 2500) return;
    this.wokeAt = now;
    const c = this.cam;
    let x = c ? ((1 - c.shift) / 2) * this.W : this.W / 2;
    let y = c ? ((1 + c.shiftY) / 2) * this.H : this.H / 2;
    if (e instanceof MouseEvent && e.type !== 'wheel') { x = e.clientX; y = e.clientY; }
    else if (typeof TouchEvent !== 'undefined' && e instanceof TouchEvent && e.touches[0]) { x = e.touches[0].clientX; y = e.touches[0].clientY; }
    const o = this.pointOnSphere(x, y);
    if (!o) return;
    this.surprise(420);
    this.pulses.add(o, 1.2, now / 1000, this.acc);
    this.splash = { p: o, t: now / 1000 };
    this.tell('wave', o, 1.2);
  }

  // le tappe: la forma della nebulosa è fluida e a metà di un passaggio non dice niente, quindi la pagina
  // si ferma solo sulle stazioni e ogni gesto porta a quella accanto, mai oltre (gestures.ts)
  private wheel = new WheelReader();
  private trip: { from: number; to: number; t0: number; dur: number; photo: boolean } | null = null;
  private touch: { x: number; y: number; at: number; base: number; dir: number; live: boolean; shaky: boolean; v: number; ly: number; lt: number } | null = null;
  private snapTimer = 0;

  /** Le tappe, in pixel di scroll. */
  private stopsPx(): number[] {
    const max = document.documentElement.scrollHeight - this.H;
    return snapStops(this.tl).map((s) => Math.min(max, Math.round(s * this.H)));
  }

  /** Le tappe, in schermate: servono alla barra del percorso. */
  stops(): number[] {
    return snapStops(this.tl);
  }

  /** La tappa su cui si è, o verso cui si sta già andando: un secondo gesto deciso parte da lì. */
  private stopNow(stops: number[]): number {
    const y = this.trip?.to ?? scrollY;
    return stops.reduce((a, s, i) => (Math.abs(s - y) < Math.abs(stops[a] - y) ? i : a), 0);
  }

  /**
   * La tappa da dire nel menu. Con la posizione della scena, che insegue la pagina, arrivava dopo le foto
   * e un salto lungo la faceva passare per tutte le tappe in mezzo: conta dove si sta andando.
   */
  private heading(): number {
    return nearestStop((this.landing ?? this.trip?.to ?? scrollY) / this.H, this.stops());
  }
  /** dove porta un salto dal menu, mentre la scena si spegne */
  private landing: number | null = null;

  /** La pagina si può muovere: niente aperto sopra, caricamento finito. */
  private get free(): boolean { return !this.doss && this.released; }

  private travel(to: number): void {
    clearTimeout(this.snapTimer);
    const from = scrollY;
    if (Math.abs(to - from) < 1) { this.trip = null; return; }
    if (this.reduced) { this.trip = null; window.scrollTo({ top: to, behavior: 'instant' as ScrollBehavior }); return; }
    const far = Math.abs(to - from) / this.H;
    // fra i lavori il passaggio ha il tempo della foto: parte subito, dura sempre uguale (photos.ts)
    const photo = this.amongWorks(from) && this.amongWorks(to);
    // la sfera ha il tempo di incresparsi e strapparsi prima che salga il primo lavoro: è l'unico passaggio che si guarda
    const burst = !photo && Math.min(from, to) < 1 && Math.max(from, to) / this.H < this.tl.workStart + 0.02;
    // altrove più la tappa è lontana più il viaggio è lungo, ma poco: chi scorre non deve aspettare
    this.trip = { from, to, t0: performance.now(), photo, dur: photo ? PASS_MS * clamp(far / 0.7, 0.5, 1) : burst ? 1050 * clamp(far / 0.9, 0.4, 1) : 420 + 230 * Math.min(2.4, far) };
  }

  private advance(now: number): void {
    const p = this.trip;
    if (!p) return;
    const x = (now - p.t0) / p.dur;
    const k = p.photo ? passEase(x) : ss(0, 1, x);
    window.scrollTo({ top: p.from + (p.to - p.from) * k, behavior: 'instant' as ScrollBehavior });
    if (now - p.t0 >= p.dur) this.trip = null;
  }

  /** Un punto della pagina, in pixel, dal primo all'ultimo dei lavori. Nel feed del telefono anche l'apertura: il primo reel la spinge su. */
  private amongWorks(y: number): boolean {
    const T = y / this.H;
    return T > (this.photos?.reels ? -0.05 : this.tl.workStart - 0.05) && T < this.tl.workEnd + 0.02;
  }

  /** Avanti o indietro di una tappa. */
  private step(dir: number): void {
    const stops = this.stopsPx();
    const i = this.stopNow(stops) + dir;
    if (i >= 0 && i < stops.length) this.travel(stops[i]);
  }

  /** Dalla barra: la tappa accanto si raggiunge viaggiando, una lontana subito; fra due lavori c'è sempre un'onda sola. `now`: subito comunque. */
  goTo(i: number, now = false): void {
    const stops = this.stopsPx();
    if (stops[i] === undefined) return;
    if (now) { this.jump(stops[i]); return; }
    const at = stops[this.stopNow(stops)];
    const works = (y: number) => y / this.H >= this.tl.workStart - 0.02 && this.amongWorks(y);
    // fra due lavori un'onda sola, che riprende da dove la foto si era affacciata
    if (at !== stops[i] && works(at) && works(stops[i])) this.glide(i - stops.findIndex(works));
    else if (Math.abs(i - this.stopNow(stops)) <= 1) this.travel(stops[i]);
    else this.jump(stops[i]);
  }

  private onWheel = (e: WheelEvent): void => {
    // con ctrl è lo zoom della pagina, di lato non è scroll; su una finestra aperta scorre lei
    if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY) || !this.free) return;
    e.preventDefault();
    const d = this.wheel.read(wheelPixels(e), e.timeStamp);
    if (d) this.step(d);
  };

  private onKey = (e: KeyboardEvent): void => {
    if (!this.free) return;
    const k = keyStep(e);
    if (k === null) return;
    e.preventDefault();
    const stops = this.stopsPx();
    if (k === 'start') this.jump(0);
    else if (k === 'end') this.jump(stops[stops.length - 1]);
    else if (!e.repeat) this.step(k);
  };

  private onTouchStart = (e: TouchEvent): void => {
    const f = e.touches[0];
    const zoomed = (window.visualViewport?.scale ?? 1) > 1.01;
    if (!this.free || e.touches.length > 1 || zoomed || ownTouch(e.target as Element | null)) { this.touch = null; return; }
    const stops = this.stopsPx();
    const at = this.stopNow(stops);
    this.touch = { x: f.clientX, y: f.clientY, at, base: scrollY, dir: 0, live: false, shaky: false, v: 0, ly: f.clientY, lt: e.timeStamp };
    // il testo sotto il dito cambia con il lavoro, e un elemento tolto dalla pagina si tiene i suoi eventi:
    // si ascolta anche lui, altrimenti il gesto resterebbe a metà
    this.dropTouch();
    this.held = e.target;
    this.held?.addEventListener('touchmove', this.onTouchMove as EventListener, { passive: false });
    for (const ev of ['touchend', 'touchcancel'] as const) this.held?.addEventListener(ev, this.onTouchEnd as EventListener);
  };

  private held: EventTarget | null = null;
  private dropTouch(): void {
    this.held?.removeEventListener('touchmove', this.onTouchMove as EventListener);
    for (const ev of ['touchend', 'touchcancel'] as const) this.held?.removeEventListener(ev, this.onTouchEnd as EventListener);
    this.held = null;
  }

  private onTouchMove = (e: TouchEvent): void => {
    const g = this.touch;
    // lo stesso evento arriva prima dall'elemento e poi dalla finestra: vale una volta
    if (!g || (g.live && e.timeStamp === g.lt)) { if (g?.live && e.cancelable) e.preventDefault(); return; }
    if (e.touches.length > 1 || !e.cancelable) { this.touch = null; return; }
    const f = e.touches[0];
    const dy = g.y - f.clientY;
    if (!g.live) {
      // un dito che preme non sta mai del tutto fermo: sopra una foto un tremolio non è ancora uno scroll.
      // La ghiera della barra di lato la si fa girare, in su e in giù si scorre: anche lì si aspetta di capirlo
      if (this.held instanceof Element && this.held.closest('.hit,.reel,.gd-zone') && Math.hypot(f.clientX - g.x, dy) < 7) {
        g.shaky = true;
        e.preventDefault();
        return;
      }
      // di lato è il gesto del browser; tirando giù dall'inizio si ricarica la pagina, e deve restare così
      if (Math.abs(f.clientX - g.x) > Math.abs(dy) || (g.at === 0 && dy < 0)) { this.touch = null; return; }
      g.live = true;
      this.trip = null;
      // è uno scroll, non una pressione
      this.swept = true;
      this.letGo();
    }
    e.preventDefault();
    const dt = Math.max(1, e.timeStamp - g.lt);
    g.v = g.v * 0.5 + ((g.ly - f.clientY) / dt) * 0.5;
    g.ly = f.clientY;
    g.lt = e.timeStamp;
    g.dir = Math.sign(dy);
    const stops = this.stopsPx();
    const to = stops[g.at + g.dir];
    // la pagina segue il dito da dove si trovava; in fondo e in cima non c'è altro e resta ferma
    if (to === undefined) return;
    // nel feed un reel sta attaccato al dito; altrove la scena lo segue con un po' di resistenza
    const feed = !!this.photos?.reels && this.amongWorks(stops[g.at]) && this.amongWorks(to);
    window.scrollTo({ top: g.base + (to - g.base) * (feed ? clamp(Math.abs(dy) / this.H) : dragShare(dy, this.H)), behavior: 'instant' as ScrollBehavior });
  };

  private onTouchEnd = (e: TouchEvent): void => {
    const g = this.touch;
    const el = this.held;
    this.touch = null;
    this.dropTouch();
    // tenendo il dito a lungo, o con un tremolio, il telefono può non mandare il clic: la foto si apre lo stesso, e una volta sola
    const slow = !!g && e.timeStamp - g.lt > 450;
    const hit = el instanceof Element ? el.closest('.hit,.reel') : null;
    // su un reel tenere premuto lo mette in pausa, come nei social: lasciandolo riprende, non si apre
    if (g && !g.live && e.type === 'touchend' && hit && (hit.matches('.hit') ? g.shaky || slow : g.shaky && !slow)) {
      if (e.cancelable) e.preventDefault();
      el!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: g.x, clientY: g.y }));
      return;
    }
    if (!g?.live) return;
    // un dito che si ferma prima di alzarsi non sta lanciando niente
    const v = e.timeStamp - g.lt > 90 ? 0 : g.v;
    const dy = g.y - g.ly;
    const stops = this.stopsPx();
    const go = swiped(dy, v, this.H) && (v === 0 || Math.sign(v) === Math.sign(dy) || Math.abs(v) < 0.2);
    this.travel(stops[g.at + (go ? g.dir : 0)] ?? stops[g.at]);
  };

  /** Resta uno scroll che non passa da qui: la barra laterale trascinata, una ricerca nella pagina. Finito, ci si posa sulla tappa più vicina. */
  private onScroll = (): void => {
    if (this.trip || this.touch || this.scrubbing) return;
    clearTimeout(this.snapTimer);
    this.snapTimer = window.setTimeout(() => this.rest(), 220);
  };

  private restAt = 0;
  private rest(): void {
    if (!this.free || this.touch || this.trip || this.scrubbing) return;
    const stops = this.stopsPx();
    this.travel(stops[this.stopNow(stops)]);
  }

  private onMove = (e: PointerEvent): void => {
    this.wake(e);
    this.lastInput = performance.now();
    this.s.tmx = (e.clientX / this.W) * 2 - 1;
    this.s.tmy = -((e.clientY / this.H) * 2 - 1);
    if (e.pointerType === 'mouse') {
      this.s.on = true;
      this.s.px = e.clientX;
      this.s.py = e.clientY;
      this.sculpt(e.clientX, e.clientY, 0.8);
      // sopra una foto il cursore passa come su un pelo d'acqua
      if (!this.reduced && this.free) this.photos?.brush(e.clientX, e.clientY, e.timeStamp);
      if (this.els.cursor) this.els.cursor.style.transform = `translate(${e.clientX}px,${e.clientY}px)`;
    }
  };

  private onLeave = (): void => { this.s.on = false; };

  /** il dito appoggiato sta facendo scorrere la pagina */
  private swept = false;

  private onDown = (e: PointerEvent): void => {
    this.swept = false;
    const el = e.target as Element | null;
    // una foto si preme, e lasciandola si apre il progetto
    if (el?.closest?.('.hit') && e.button === 0 && !this.reduced) {
      this.photos?.press(e.clientX, e.clientY);
      this.els.ring?.classList.add('press');
    }
    // un tocco sul territorio alza una montagna: sul telefono è il modo di modellarlo
    this.sculpt(e.clientX, e.clientY, 1.5);
    // sui comandi e dentro la scheda di un progetto la presa non parte
    if (el?.closest?.('a,button,input,textarea,label,form,.reel,[data-nohold]')) return;
    if (this.shape[6] > 0.5) {
      const o = this.pointOnSphere(e.clientX, e.clientY);
      if (o) this.tell('mound', o, 1);
    }
    this.s.holding = true;
    this.s.holdT = 1;
    document.body.classList.add('holding');
    this.els.ring?.classList.add('hold');
  };

  private onUp = (e: PointerEvent): void => {
    this.letGo();
    if (!this.s.holding) return;
    this.s.holding = false;
    this.s.holdT = 0;
    document.body.classList.remove('holding');
    this.els.ring?.classList.remove('hold');
    // lasciando la presa la sfera si espande e dal punto sotto il cursore parte un'onda:
    // più a lungo si è tenuto, più è forte
    this.surprise(380);
    const o = this.pointOnSphere(e.clientX, e.clientY);
    if (!o) return;
    const k = 0.5 + this.s.hold * 0.9;
    if (!this.reduced) {
      this.pulses.add(o, k, performance.now() / 1000, this.acc);
      this.splash = { p: o, t: performance.now() / 1000 };
    }
    // un dito che ha fatto scorrere la pagina non ha toccato la forma: lì suona già lo scroll
    if (!this.swept && e.type !== 'pointercancel') this.tell('wave', o, k);
  };

  /** Racconta un gesto che la forma ha raccolto, visto da chi guarda: il punto sulla forma e dove lei sta sullo schermo. */
  private tell(kind: ShapeTouch['kind'], o: Vec3, k: number): void {
    const c = this.cam;
    if (c) this.els.onTouch?.({ kind, x: dot3(o, c.x), y: dot3(o, c.y), side: -c.shift, k });
  }

  /**
   * Una nota della melodia del riposo, che si accende sulla forma: `x` è da che parte si sente, `y` quanto è acuta (−1–1).
   * Nasce lo stesso anello di un clic, più piccolo: così si vede che è la nebulosa a suonare.
   */
  sing(x: number, y: number): void {
    const c = this.cam;
    if (!c || this.reduced || this.idle < 0.5) return;
    const o = madd(madd(scale3(c.x, x), c.y, y), c.z, Math.sqrt(Math.max(0, 1 - x * x - y * y)));
    this.pulses.add(norm3(o), 0.55, performance.now() / 1000, this.acc);
  }

  /** La direzione in cui guarda la camera attraverso un punto dello schermo. */
  private rayTo(x: number, y: number): Vec3 | null {
    const c = this.cam;
    if (!c) return null;
    const X = ((x / this.W) * 2 - 1 + c.shift) * (this.W / this.H) * c.tanH;
    const Y = (-((y / this.H) * 2 - 1) + c.shiftY) * c.tanH;
    return norm3(madd(madd(scale3(c.z, -1), c.x, X), c.y, Y));
  }

  /** Alza il territorio sotto un punto dello schermo: lo stesso piano inclinato di shapeLand. */
  private sculpt(x: number, y: number, k: number): void {
    const c = this.cam;
    if (this.shape[6] < 0.5 || !c) return;
    const d = this.rayTo(x, y);
    if (!d) return;
    const [r, u, n] = this.camB;
    const cs = Math.cos(LAND_TILT), sn = Math.sin(LAND_TILT);
    const up = madd(scale3(u, cs), n, sn);
    const deep = madd(scale3(n, cs), u, -sn);
    const slope = dot3(d, up);
    if (Math.abs(slope) < 1e-3) return;
    const p = madd(c.eye, d, (LAND.low * RS - dot3(c.eye, up)) / slope);
    this.land.touch(dot3(p, r) / RS, dot3(p, deep) / RS, performance.now() / 1000, k);
  }

  /** Il punto della sfera sotto un punto dello schermo, o il più vicino se il raggio la manca. */
  private pointOnSphere(x: number, y: number): Vec3 | null {
    const c = this.cam;
    const d = this.rayTo(x, y);
    if (!c || !d) return null;
    const b = dot3(c.eye, d);
    const disc = b * b - (dot3(c.eye, c.eye) - RS * RS);
    return norm3(madd(c.eye, d, disc > 0 ? -b - Math.sqrt(disc) : -b));
  }

  /* ---------------------------------------------------------------- fotogramma */

  private frame = (now: number): void => {
    this.raf = requestAnimationFrame(this.frame);
    const s = this.s;
    const RM = this.reduced;
    const dt = Math.min(0.05, (now - s.last) / 1000);
    s.last = now;
    const t = now / 1000;
    this.advance(now);
    // scroll morbido: una molla smorzata al punto critico, non un semplice inseguimento. L'inseguimento
    // parte a piena velocità a ogni scatto della rotella; la molla accelera e frena, e non oscilla mai
    if (RM) { s.sy = scrollY; s.sv = 0; }
    else {
      const W0 = 7.5;
      for (let h = dt / 2, k = 0; k < 2; k++) {
        s.sv += (W0 * W0 * (scrollY - s.sy) - 2 * W0 * s.sv) * h;
        s.sy += s.sv * h;
      }
    }
    const T = s.sy / this.H;
    // finché il preloader non ha finito il titolo d'apertura aspetta
    const intro = !this.released ? 0 : RM ? 1 : ss(0.3, 2.4, (now - s.t0) / 1000);
    this.gather = RM ? this.gatherT : this.gather + (this.gatherT - this.gather) * (1 - Math.exp(-dt * (this.released ? 1.6 : 2.4)));
    const w = weightsAt(T, this.tl, intro);
    // le foto seguono la pagina, non la molla: il gesto ha la sua risposta nello stesso istante
    const raw = scrollY / this.H;
    const photos = this.photos;
    if (this.released) photos?.update(photoAt(raw, this.tl, photos.reels), dt, RM || this.settle);
    // il foglio della pagina pubblicitaria scivola verso la tinta del nome che si sta scrivendo
    if (photos && this.paper.some((v, i) => Math.abs(v - this.paperTo[i]) > 0.002)) {
      const kp = RM ? 1 : 1 - Math.exp(-dt * 6);
      photos.paper = this.paper = this.paper.map((v, i) => v + (this.paperTo[i] - v) * kp) as Vec3;
    }
    this.sharpen();
    // forma della nebulosa: ogni sezione ha la sua, fra una e l'altra torna sfera mentre la camera si stacca
    // polvere: nube diffusa, che deve ancora prendere forma, poi il nodo.
    // Il metodo è un climax senza ritorni alla sfera fra una fase e l'altra: parabola, spirale, cubo, città
    const m0 = this.tl.method(0), m3 = this.tl.method(3);
    const inM = ss(m0 - 0.25, m0, T) * (1 - ss(m3 + 0.45, m3 + 0.7, T));
    const ph = methodPhase(T, this.tl);
    const mw = (j: number) => inM * clamp(1 - Math.abs(ph - j));
    // uscendo dai lavori si trova subito la polvere: niente sfera di passaggio fra le due sezioni
    const { workEnd: worksE, manStart: manS } = this.tl;
    const bridge = ss(worksE - 0.2, worksE, T) * (1 - ss(manS, manS + 0.2, T));
    // la seconda metà della frase arriva da sé, un attimo dopo la prima: mentre si legge, la polvere si stringe nel nodo del metodo
    this.formT = (w.man ?? 0) < 0.1 ? 0 : this.formT + ((w.man ?? 0) > 0.9 ? dt : 0);
    const form = RM ? 1 : ss(FORM_AT, FORM_AT + 0.8, this.formT);
    w.form = (w.man ?? 0) * form;
    w.out_form = (w.out_man ?? 0) * form;
    // il nodo compare una volta sola, quando il metodo dà forma alla polvere: l'ultima fase ha una forma sua
    const shT = [Math.max((w.man ?? 0) * (1 - form), 0.5 * (w.work ?? 0), bridge, burstAt(T, this.tl)), mw(0), mw(1), mw(2), w.form, w.about ?? 0, w.land ?? 0, mw(3)];
    for (let i = 0; i < shT.length; i++) this.shape[i] = RM || this.settle ? shT[i] : this.shape[i] + (shT[i] - this.shape[i]) * (1 - Math.exp(-dt * 2.2));
    // idle: dopo IDLE_MS di quiete. Mai con una scheda aperta, durante il caricamento o mentre si scrive
    const ae = document.activeElement;
    const typing = !!ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA');
    // né davanti a una foto: lì c'è da guardare e da leggere, e la nebulosa non si vede
    // davanti a tutti i lavori e alle interviste le immagini girano da sole: chi le guarda senza toccare niente non è distratto
    const at = photos?.front ?? -1;
    const wall = at >= 0 && at < this.works.length - 1 && !this.works[at]?.shots && T < this.tl.workEnd || Math.max(w.press ?? 0, w.talks ?? 0) > 0.5;
    const idleT = this.released && !this.doss && !wall && !typing && !photos?.solid && now - this.lastInput > IDLE_MS ? 1 : 0;
    // entra con calma; torna più svelta, perché si richiuda insieme all'onda del risveglio (wake)
    this.idle += (idleT - this.idle) * (1 - Math.exp(-dt * (idleT ? 0.7 : 2.6)));
    document.documentElement.classList.toggle('is-idle', this.idle > 0.5);
    // il solo dei contatti ha un suo tempo, più svelto dell'idle generale: i testi se ne vanno
    // nella prima parte dello spostamento al centro, così si legge come un gesto unico
    const soloT = idleT * ss(0.6, 1, w.contact ?? 0);
    this.solo = RM ? soloT : this.solo + (soloT - this.solo) * (1 - Math.exp(-dt * (soloT ? 0.9 : 3.5)));
    this.soloMove = ss(0, 1, this.solo);
    this.soloFade = ss(0, 0.45, this.solo);
    if (Math.abs(this.soloFade - this.soloCss) > 0.004) {
      this.soloCss = this.soloFade;
      document.documentElement.style.setProperty('--solo', this.soloFade.toFixed(3));
      document.documentElement.classList.toggle('is-solo', this.soloFade > 0.001);
    }
    if (Math.abs(T - this.lastT) > 1e-4) this.lastMove = now;
    // qualunque cosa l'abbia lasciata a metà strada, una pagina ferma torna su una tappa: mai in idle fra due forme
    if (now - this.lastMove > 500 && now - this.restAt > 700) { this.restAt = now; this.rest(); }
    this.still = stillStep(this.still, now - this.lastMove < 250, dt);
    const k = 1 - Math.exp(-dt * 6);
    s.mx += (s.tmx - s.mx) * k;
    s.my += (s.tmy - s.my) * k;
    const sur = now < s.surUntil ? 1 : 0;
    s.sur += (sur - s.sur) * (1 - Math.exp(-dt * (sur ? 16 : 5)));
    s.hold += (s.holdT - s.hold) * (1 - Math.exp(-dt * (s.holdT ? 1.4 : 6)));

    const M = Math.max(1, this.works.length);
    const front = photos?.front ?? -1;
    const work = clamp(front, 0, M - 1);
    const leaving = ss(this.tl.workEnd, this.tl.workEnd + 0.2, raw);
    const inWorks = front >= 0 && leaving < 0.5;
    const chapter = inWorks ? 1 : chapterAt(T, this.tl);
    this.curWork = work;
    // ai lavori comandano i colori del progetto davanti, altrove le due tinte del sito. Se chi guarda ha scritto il nome
    // del suo brand, la polvere e il metodo prendono i suoi
    const own = chapter === 1 ? this.workPal[work] : chapter === 2 || chapter === 3 ? this.yours : null;
    const target = own ? own[0] : this.pal[CHAPTER_ACCENT[chapter]];
    const waves = own ?? this.pal;
    const ka = RM || this.settle ? 1 : 1 - Math.exp(-dt * 2.5);
    for (let i = 0; i < 3; i++) {
      this.acc[i] += (target[i] - this.acc[i]) * ka;
      this.waveC[0][i] += (waves[0][i] - this.waveC[0][i]) * ka;
      this.waveC[1][i] += (waves[1][i] - this.waveC[1][i]) * ka;
    }
    // le onde scorrono piano da sole e accelerano con lo scroll: il colore segue il movimento di chi legge.
    // Ai lavori sono più presenti, perché portano i colori del progetto
    // dopo un salto la distanza percorsa non è velocità: le onde non devono impennarsi
    if (this.settle) this.lastT = T;
    const speed = Math.min(3, Math.abs(T - this.lastT) / Math.max(dt, 1e-3));
    this.lastT = T;
    if (!RM) this.wave += dt * (0.16 + speed * 0.9);
    const wk = (own ? 0.95 : 0.8) + Math.min(0.15, speed * 0.15);
    this.waveK += (wk - this.waveK) * (1 - Math.exp(-dt * 3));
    this.signals(w, t);
    this.onFrame({
      T,
      weights: w,
      work,
      inWorks,
      workText: inWorks ? ss(0.3, 0.95, photos!.calm) * (1 - leaving) : 0,
      veil: photos?.veil ?? 0,
      stop: this.heading(),
      along: alongStops(T, this.stops()),
      slide: photos?.slide ?? { a: -1, b: 0, p: 0 },
      pale: { top: !!photos?.pale(photos.top), low: !!photos?.pale(photos.low) },
      anchors: this.anchors,
      aligns: this.aligns,
      blocks: this.blocks,
      accent: toHex(target),
      seats: this.seats,
      peaks: this.peaks,
      beat: (w.contact ?? 0) * this.beatNow,
      idle: this.idle > 0.5,
      hold: this.s.hold,
    });

    if (this.ready && this.lay) this.render(T, t, dt, w);
    this.cursorFrame();
    this.settle = false;
  };

  /**
   * Gli impulsi che nascono dal viaggio: uno all'arrivo su ogni stazione, e ai contatti una pulsazione lenta, che accoglie invece di chiamare.
   */
  private signals(w: Weights, now: number): void {
    let best = '';
    let bw = 0;
    for (const id of STATION_IDS) if ((w[id] ?? 0) > bw) { bw = w[id]; best = id; }
    if (bw < 0.3) this.arrived = '';
    else if (bw > 0.9 && best !== this.arrived) {
      this.arrived = best;
      this.pulseFrom(best, best === 'hero' ? 1.1 : best === 'contact' ? 0.35 : 0.8);
      this.beat = now;
    }
    // ai contatti un impulso di luce ogni due battiti del cuore: la luce segue il polso, senza affollarlo
    if ((w.contact ?? 0) < 0.5) this.heartAt = -1;
    else if (this.heartAt < 0 && w.contact > 0.97 && this.still > 0.9) this.heartAt = now + HEART_WAIT;
    const hb = heartbeat(this.heartAt < 0 ? -1 : now - this.heartAt);
    this.echo = hb.echo;
    // niente lampi di luce sulla pulsazione: ogni impulso era un sussulto, la calma vuole solo il gonfiarsi della sfera
    this.beatNow = hb.beat;
  }

  private render(T: number, t: number, dt: number, w: Weights): void {
    const gl = this.gl!;
    const s = this.s;
    const RM = this.reduced;
    const lay = this.lay!;
    const asp = this.W / this.H;
    const cv = this.els.canvas;

    // camera: l'orbita dello scroll, più il cursore con inerzia.
    // Lo spostamento del cursore si misura nel piano della camera
    const c0 = cameraAt(lay, T);
    // in idle la camera resta dov'è: cambiano solo la nebulosa, che si espande, e i testi, che si abbassano
    {
      const f0 = norm3(madd(c0.l, c0.e, -1));
      const r0 = norm3(cross3(f0, UP));
      this.camB = [r0, cross3(r0, f0), scale3(f0, -1)];
    }
    const c = c0;
    const fwd = norm3(madd(c.l, c.e, -1));
    const right = norm3(cross3(fwd, UP));
    const up = cross3(right, fwd);
    // la camera è lontana: basta poco spostamento perché titoli e sfera si separino in profondità
    const par = RM ? 0 : 1;
    s.cx += (s.mx * 0.5 * par - s.cx) * (1 - Math.exp(-dt * 2.2));
    s.cy += (s.my * 0.28 * par - s.cy) * (1 - Math.exp(-dt * 2.2));
    const drift = RM ? 0 : Math.sin(t * 0.13) * 0.07;
    const eye = madd(madd(c.e, right, s.cx + drift), up, s.cy);
    s.fov += (34 - s.hold * 9 - s.fov) * (1 - Math.exp(-dt * 3));
    // l'orizzonte resta sempre dritto: il cursore sposta la camera ma non la inclina mai,
    // altrimenti titoli e testi oscillano come su una barca
    const view: Mat4 = lookAt(eye, c.l, UP);
    const proj: Mat4 = perspective((s.fov * Math.PI) / 180, asp, 0.05, 120);
    // spostamento ottico: la composizione della sezione mette la sfera dove deve stare sullo schermo
    // da solo ai contatti il cuore va al centro dello schermo
    const shift = -c.sx * (1 - this.soloMove);
    proj[8] = shift;
    // sola ai contatti sta a metà di quello che resta sopra la barra, non a metà schermo: sembrava cadere sulla barra
    proj[9] = -lerp(c.sy, barHeight(this.W, this.H) / this.H, this.soloMove);
    this.cam = {
      eye,
      x: [view[0], view[4], view[8]],
      y: [view[1], view[5], view[9]],
      z: [view[2], view[6], view[10]],
      tanH: Math.tan((s.fov * Math.PI) / 360),
      shift,
      shiftY: proj[9],
    };
    const vp = multiply(proj, view);
    const px = cv.height / (2 * Math.tan((s.fov * Math.PI) / 360));
    const focus = c.f - s.hold * 0.4;

    const tw = this.titles.map((tt) => w[tt.id] ?? 0);
    const read = Math.min(1, Math.max(w.work, ...tw));
    // quanto ogni titolo di stazione si è già sciolto in polvere
    const out = new Array<number>(MAX_STATIONS).fill(0);
    for (let i = 0; i < Math.min(tw.length, MAX_STATIONS); i++) out[i] = w[`out_${this.titles[i].id}`] ?? 0;
    // dove sta il testo di ogni titolo visibile: le didascalie HTML si appoggiano sotto.
    // Il titolo resta sempre intero fra i margini: se la scena lo porta fuori, o un font più largo
    // lo allunga, si riduce e si sposta. La composizione propone, i margini decidono, come per i testi HTML
    const anchors: Record<string, ScreenRect> = {};
    const nudge: Record<string, number> = {};
    const mg = margins(this.W, this.H);
    const em = mg.x, top = mg.top, bottom = this.H - mg.bottom;
    for (let i = 0; i < tw.length; i++) {
      const st = this.tstate[i];
      st.dpos = st.pos; st.k = 1;
      if (tw[i] < 0.01) continue;
      const tt = this.titles[i];
      // il testo occupa il piano meno il margine; il canvas ha un filo di spazio in più sotto, per le discendenti
      const size: [number, number] = [st.size[0] - 2 * PAD * st.upp, tt.lines.length * FPX * this.tok.leading * st.upp];
      const inkC = madd(st.pos, st.frame.u, 0.06 * FPX * st.upp);
      const r = screenRect(vp, inkC, size, this.W, this.H, st.frame.r, st.frame.u);
      if (!r || r.w < 1) continue;
      // a bandiera il bordo sinistro è quello del testo sotto: per starci il titolo prima si riduce, fino a un quinto, poi si sposta
      const flag = tt.align === 'left';
      const fit = flag && r.x < this.W - em ? Math.max(0.8, (this.W - em - r.x) / r.w) : 1;
      const k = Math.min(1, fit, (this.W - 2 * em) / r.w, (bottom - top) / r.h);
      const w0 = r.w * k, h0 = r.h * k;
      const xc = r.x + r.w / 2 - w0 / 2;
      const x0 = flag ? r.x : xc, y0 = r.y + r.h / 2 - h0 / 2;
      const lip = em - (st.hang * r.w) / size[0];
      const sx = x0 < lip ? lip - x0 : x0 + w0 > this.W - em ? this.W - em - (x0 + w0) : 0;
      const sy = y0 < top ? top - y0 : y0 + h0 > bottom ? bottom - (y0 + h0) : 0;
      const wpx = size[0] / r.w;
      st.k = k;
      st.dpos = madd(madd(madd(inkC, madd(st.pos, inkC, -1), k), st.frame.r, (x0 - xc + sx) * wpx), st.frame.u, -sy * wpx);
      nudge[tt.id] = flag ? sx : 0;
      anchors[tt.id] = { x: x0 + sx, y: y0 + sy, w: w0, h: h0 };
    }
    this.anchors = anchors;
    // i blocchi di testo sono agganciati a un punto della scena: seguono la camera come i titoli,
    // e se il titolo si è spostato per stare nei margini si spostano con lui
    const blocks: Record<string, ScreenBlock> = {};
    for (const [id, st] of Object.entries(lay.st)) {
      if (!st.block || (w[id] ?? 0) < 0.01) continue;
      const r = screenRect(vp, local(st.frame, st.block.x, st.block.y), [0, 0], this.W, this.H, st.frame.r, st.frame.u);
      if (r) blocks[id] = { x: r.x + (nudge[id] ?? 0), y: r.y, w: st.block.w * this.W, align: st.block.align };
    }
    this.blocks = blocks;

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.clearColor(BG[0], BG[1], BG[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    // dietro una foto intera la nebulosa non si vede: non disegnarla lascia il telefono fresco
    const solid = !!this.photos?.solid;

    // 1. particelle: luce che si somma, senza scie né aloni
    gl.useProgram(this.pointProg);
    const PU = this.PU;
    gl.uniformMatrix4fv(PU.uView, false, view);
    gl.uniformMatrix4fv(PU.uProj, false, proj);
    gl.uniform1f(PU.uTime, RM ? 0 : t);
    gl.uniform1f(PU.uFocus, focus);
    gl.uniform1f(PU.uAperture, c.ap);
    gl.uniform1f(PU.uPx, px);
    gl.uniform1f(PU.uSurprise, s.sur);
    gl.uniform1f(PU.uHold, RM ? 0 : s.hold);
    gl.uniform1f(PU.uAspect, asp);
    gl.uniform1f(PU.uMouseOn, this.fine && !RM && s.on ? 1 : 0);
    // un disco fuori fuoco non supera pochi pixel: la sfocatura resta grana, non diventa un alone
    gl.uniform1f(PU.uMaxPt, 12 * this.DPR);
    gl.uniform2f(PU.uMouse, s.mx, s.my);
    // il nodo che nasce dalla polvere esce dal raggio della sfera: si stringe, per restare fra menu e barra
    // in idle la nebulosa si espande; da sola ai contatti meno, perché il battito resti leggibile come forma.
    // La carta quasi per niente: è già larga quanto lo schermo, e le cime ai lati uscirebbero con i loro nomi
    gl.uniform1f(PU.uRs, RS * (1 + (0.22 - 0.18 * (w.land ?? 0)) * this.idle - 0.1 * this.soloMove - 0.2 * (w.form ?? 0)));
    gl.uniform1fv(PU.uShape, this.shape);
    this.summits(w.land ?? 0, dt, t, vp);
    this.rings(w.about ?? 0, dt, vp, !lay.wide || lay.short);
    gl.uniform4fv(PU.uBand, this.bandBuf);
    gl.uniform1fv(PU.uBandO, this.openBuf);
    gl.uniform1f(PU.uBandAny, this.bandAny);
    const small = !lay.wide || lay.short;
    gl.uniform1f(PU.uTilt, tiltOf(small));
    gl.uniform1f(PU.uOrbit, this.orbit);
    // sul telefono i granelli sono più piccoli: la stessa luce lascerebbe l'anello appena visibile
    gl.uniform1f(PU.uRingGain, small ? 2.1 : 1);
    gl.uniform1f(PU.uSpread, 0.12 * ss(0, 1, w.work ?? 0));
    // quanto le onde scolpiscono la forma: la regia per sezione sta in ripples.ts
    const rip = rippleAt({ T, tl: this.tl, w, still: this.still, idle: this.idle, move: moveAt(T, this.tl), echo: this.echo });
    gl.uniform1f(PU.uRipple, RM ? 0 : rip);
    const sa = this.splash ? performance.now() / 1000 - this.splash.t : -1;
    gl.uniform4f(PU.uSplash, this.splash?.p[0] ?? 0, this.splash?.p[1] ?? 0, this.splash?.p[2] ?? 1, this.splash && sa < 3 ? sa : -1);
    // il battito: si contrae e torna, più forte quando il cuore è solo sulla scena
    gl.uniform1f(PU.uBreath, RM ? 0 : (w.contact ?? 0) * this.beatNow * (1 + 0.4 * this.solo));
    gl.uniform3f(PU.uCamR, ...this.camB[0]);
    gl.uniform3f(PU.uCamU, ...this.camB[1]);
    gl.uniform3f(PU.uCamN, ...this.camB[2]);
    gl.uniform3f(PU.uInk, ...this.ink);
    gl.uniform1fv(PU.uTL, out);
    gl.uniform1f(PU.uRead, read);
    gl.uniform1f(PU.uRoute, routeAt(T, this.tl));
    const pl = this.pulses.at(t);
    gl.uniform4fv(PU.uPulse, pl.origin);
    gl.uniform1fv(PU.uPulseK, pl.k);
    gl.uniform3fv(PU.uPulseC, pl.color);
    gl.uniform3fv(PU.uWaveC, this.waveC.flat());
    gl.uniform1f(PU.uWave, this.wave);
    gl.uniform1f(PU.uWaveK, RM ? 0.7 : Math.min(1, this.waveK));
    gl.uniform3f(PU.uAcc, ...this.acc);
    gl.uniform1f(PU.uGather, this.gather);
    gl.uniform1f(PU.uPass, RM ? 0 : moveAt(T, this.tl));
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const draw = (set: GPUSet | undefined, kind: number) => {
      if (solid || !set || !set.n) return;
      gl.uniform1f(PU.uSet, kind);
      gl.bindVertexArray(set.vao);
      gl.drawArrays(gl.POINTS, 0, set.n);
    };
    draw(this.sets.dust, 2);
    draw(this.sets.passing, 5);
    draw(this.sets.scribe, 1);
    draw(this.sets.sphere, 0);
    // la rotta non si disegna più: a raccontare è solo la forma della nebulosa

    // 2. titoli: piani nello stesso spazio, con lo stesso fuoco
    const QU = this.QU;
    gl.useProgram(this.planeProg);
    gl.bindVertexArray(this.quadVAO);
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform1i(QU.uTex, 0);
    gl.uniformMatrix4fv(QU.uView, false, view);
    gl.uniformMatrix4fv(QU.uProj, false, proj);
    gl.uniform1f(QU.uFocus, focus);
    gl.uniform1f(QU.uAperture, c.ap);
    gl.uniform1f(QU.uPx, px);
    gl.uniform3f(QU.uInk, ...this.ink);
    const plane = (tex: WebGLTexture | null, pos: Vec3, size: [number, number], r: Vec3, u: Vec3, op: number, tpu: number, bias: number) => {
      // in idle i titoli si abbassano; ai contatti spariscono del tutto, resta solo la nebulosa
      op *= Math.min(1 - 0.88 * this.idle, 1 - this.soloFade);
      if (solid || !tex || op < 0.004) return;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.uniform3f(QU.uPos, pos[0], pos[1], pos[2]);
      gl.uniform2f(QU.uSize, size[0], size[1]);
      gl.uniform3f(QU.uRight, r[0], r[1], r[2]);
      gl.uniform3f(QU.uUp, u[0], u[1], u[2]);
      gl.uniform1f(QU.uOp, op);
      gl.uniform1f(QU.uTexPerUnit, tpu);
      gl.uniform1f(QU.uBias, bias);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    for (let i = 0; i < tw.length; i++) {
      const st = this.tstate[i];
      const v = tw[i];
      const op = ss(0.5, 0.95, v);
      // a ogni arrivo il titolo entra fuori fuoco e si mette a fuoco, come un obiettivo che lo trova
      if (op > 0.02 && !st.shown) { st.shown = true; st.focus = RM ? 1 : 0; }
      if (v < 0.1) st.shown = false;
      if (st.focus < 1) st.focus = Math.min(1, st.focus + dt * 1.3);
      const blur = 3.4 * (1 - ss(0, 1, st.focus));
      plane(st.tex, st.dpos ?? st.pos, [st.size[0] * (st.k ?? 1), st.size[1] * (st.k ?? 1)], st.frame.r, st.frame.u, op * (0.35 + 0.65 * ss(0, 0.6, st.focus)), 1 / (st.upp * (st.k ?? 1)), blur);
    }
    // 3. i lavori: una foto copre tutto, l'onda passa davanti alla nebulosa e ai titoli.
    // Aprendo una scheda la foto si spegne e la sua grafica va a posarsi sulla sfera (passage.ts)
    this.photos?.draw(1, passage.origin?.kind === 'photo' ? passage.at(performance.now()) : 0, passage.to);
  }

  /**
   * L'anello delle città: le fasce escono dal pianeta all'arrivo, poi girano, e ogni città gira con la sua.
   * Una città scelta ferma tutto, così si legge e si tocca; una sola fascia si accende per volta.
   */
  private rings(about: number, dt: number, vp: Mat4, small: boolean): void {
    if (about < 0.01) this.ringT = this.orbit = 0;
    else if (about > 0.4) this.ringT += dt;
    if (this.fetch && (this.seats[this.city]?.seen ?? 1) > 0.98) this.fetch = false;
    const want = this.city < 0 ? 1 : this.fetch ? 10 : 0;
    this.pace += (want - this.pace) * (1 - Math.exp(-dt * 4));
    // appena uscite dal pianeta le fasce corrono, poi si allargano e rallentano
    if (!this.reduced && about >= 0.01) this.orbit += dt * SPEED * this.pace * (1 + 5 * Math.exp(-this.ringT / 0.9));
    const k = this.reduced ? 1 : 1 - Math.exp(-dt * 7);
    this.bandAny += ((this.city >= 0 ? 1 : 0) - this.bandAny) * k;
    const scale = RS * (1 + 0.22 * this.idle);
    const tilt = tiltOf(small);
    const [r, u, n] = this.camB;
    this.seats = [];
    this.bands.forEach((b, i) => {
      this.bandLit[i] += ((i === this.city ? 1 : 0) - this.bandLit[i]) * k;
      const open = this.reduced ? 1 : openAt(this.ringT, i);
      this.bandBuf.set([b.r, b.w, b.to, this.bandLit[i]], i * 4);
      this.openBuf[i] = open;
      if (about < 0.01) return;
      const a = angleAt(startOf(i, small), b.r, this.orbit);
      const flat = onRing(lerp(PLANET, b.r, open), a, tilt);
      const p = scale3(flat, scale);
      // il fuori dell'anello visto dall'alto: lo stesso giro, senza lo schiacciamento della prospettiva
      const [ox, oy] = onRing(1, a, Math.PI / 2);
      const at = screenRect(vp, madd(madd(scale3(r, p[0]), u, p[1]), n, p[2]), [0, 0], this.W, this.H, r, u);
      this.seats.push({ x: at?.x ?? 0, y: at?.y ?? 0, out: [ox, -oy], near: (Math.sin(a) + 1) / 2, open: at ? open : 0, seen: seen(flat) });
    });
  }

  /** La carta: le cime crescono all'arrivo, e il motore dice dove cadono sullo schermo perché la pagina ci scriva il nome. */
  private summits(on: number, dt: number, t: number, vp: Mat4): void {
    this.landT = on < 0.01 ? 0 : this.landT + (on > 0.4 ? dt : 0);
    if (this.shape[6] > 1e-3) this.gl!.uniform4fv(this.PU.uMark, this.land.step(t, this.reduced, this.landT));
    if (on < 0.01) { this.peaks = []; return; }
    const [r, u, n] = this.camB;
    const scale = RS * (1 + (0.22 - 0.18 * on) * this.idle);
    this.peaks = SUMMITS.map((_, i) => {
      const p = scale3(this.land.summit(i), scale);
      const at = screenRect(vp, madd(madd(scale3(r, p[0]), u, p[1]), n, p[2]), [0, 0], this.W, this.H, r, u);
      return { x: at?.x ?? 0, y: at?.y ?? 0, up: at ? (this.reduced ? 1 : grownAt(this.landT, i)) : 0 };
    });
  }

  /** Una cima indicata si alza ancora un po': la terra risponde anche a chi passa sul suo nome. */
  lift(i: number): void {
    const [x, z] = SUMMITS[i].at;
    if (!this.reduced) this.land.touch(x, z, performance.now() / 1000, 0.55);
  }

  /** Cursore e anello che lo segue con un po' di ritardo. */
  private cursorFrame(): void {
    if (!this.fine) return;
    const s = this.s;
    s.rx += (s.px - s.rx) * 0.2;
    s.ry += (s.py - s.ry) * 0.2;
    if (this.els.ring) this.els.ring.style.transform = `translate(${s.rx}px,${s.ry}px)`;
  }
}
