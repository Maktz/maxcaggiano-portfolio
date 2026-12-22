// Il motore della scena: un unico spazio WebGL2 in cui la sfera di polvere, i titoli e le copertine
// dei lavori condividono la stessa camera e la stessa profondità di campo. Lo scroll fa girare
// la camera attorno alla sfera; il cursore la sposta di poco, scosta e accende la polvere che sfiora.
// Ogni azione ha una risposta di luce: arrivare su una stazione, cliccare, aprire un progetto,
// scrivere nel modulo mandano un impulso che corre sulla sfera; la rotta si disegna con il viaggio.
//
// L'interfaccia HTML (menu, testi brevi, modulo) resta a React: il motore la informa
// a ogni fotogramma tramite `onFrame`, senza passare per lo stato di React.

import { clamp, cross3, dot3, lookAt, madd, mod, multiply, norm3, perspective, scale3, screenRect, ss, type Mat4, type ScreenRect, type Vec3 } from './math';
import { ROUTE, RS, STATION_IDS, STOPS, cameraAt, margins, snapStops, coverH, chapterAt, local, makeLayout, makeTimeline, methodPhase, moonAt, moveAt, navTargets, nodeOf, routeAt, weightsAt, workAt, type Frame, type Layout, type Timeline, type Weights } from './journey';
import { WheelReader, dragShare, keyStep, ownTouch, swiped, wheelPixels } from './gestures';
import { ATTRIBUTES, STRIDE, buildDust, buildMoons, buildPassing, buildRoute, buildScribes, buildSphere, type CoverSource, type PlacedTitle } from './particles';
import { Pulses } from './pulses';
import { HEART_WAIT, burstAt, heartbeat, rippleAt, stillStep } from './ripples';
import { CHAPTER_ACCENT, STATION_ACCENT, readAccents } from './accents';
import { coverColors, forScreen, toHex } from './coverColors';
import { viewportSize } from '@/lib/viewport';
import { slugOf } from '@/lib/projectPath';
import { hasMark, markAspect } from './marks';
import { standOf, type Area, type Stand } from './stands';
import { WORLDS, WORLD_STRIDE, buildWorld, markFor, markTints, tintsOf, worldsFor, type World, type WorldBox } from './worlds';
import { BG, MAX_MOONS, MAX_STATIONS, MAX_WEIGHTS, PLANE_FS, PLANE_VS, POINT_FS, POINT_VS } from './shaders';
import { CITIES } from '@/data/cities';
import { MAX_BANDS, bandsOf, onRing, openAt, seatOf, tiltOf } from './rings';
import { FPX, PAD, drawFlex, drawTitle, fitLines, flexWidths, loadFlex, makeTitle, readDisplayTokens, readInk, type DisplayTokens, type Title } from './titles';

export interface StationTitle {
  id: string;
  wide: string[];
  narrow: string[];
  align: 'left' | 'center';
}

export interface SceneWork {
  title: string;
  /** URL dell'immagine di copertina, o null per "Il tuo progetto" */
  image: string | null;
  /** il posto libero, "Il tuo progetto qui": la sua luna è ancora in formazione */
  open?: boolean;
}

export interface SceneElements {
  canvas: HTMLCanvasElement;
  track: HTMLElement;
  cursor?: HTMLElement | null;
  ring?: HTMLElement | null;
  /** larghezza in pixel della colonna laterale a destra: la scena si centra nello spazio che resta */
}

export interface FrameInfo {
  T: number;
  weights: Weights;
  chapter: number;
  /** indice del lavoro davanti alla camera */
  work: number;
  /** dove sono sullo schermo la copertina e il titolo del lavoro davanti: lì l'interfaccia mette i pulsanti */
  hit: { cover: ScreenRect | null; title: ScreenRect | null; ink?: ScreenRect | null };
  /** dove sta sullo schermo il testo di ogni titolo visibile: le didascalie si appoggiano sotto */
  anchors: Record<string, ScreenRect>;
  /** come è allineato ogni titolo: la didascalia lo segue */
  aligns: Record<string, 'left' | 'center'>;
  /** dove sta sullo schermo il blocco di testo di ogni sezione visibile, in pixel */
  blocks: Record<string, ScreenBlock>;
  /** la tinta del momento, in esadecimale: quella del capitolo o, ai lavori, quella del progetto davanti */
  accent: string;
  /** dove cade sullo schermo il posto di ogni città sull'anello, e quanto la sua fascia è aperta */
  seats: { x: number; y: number; open: number; left: boolean }[];
  /** le due tinte di ogni lavoro, prese dalla copertina; null per chi non ne ha */
  palettes: ([string, string] | null)[];
}

export type NavTarget = keyof ReturnType<typeof navTargets>;

/** Un blocco di testo sullo schermo: il punto a cui si aggancia, la sua larghezza e da che lato si allinea. */
export interface ScreenBlock { x: number; y: number; w: number; align: 'left' | 'right' | 'center' }

/** La stazione a cui porta ogni voce del menu: l'impulso parte da lì appena si clicca. */
const NAV_STATION: Record<NavTarget, string> = { works: 'work', method: 's0', about: 'about', contact: 'contact' };

/**
 * I titoli dei lavori sono più piccoli di quelli delle stazioni: sul tamburo ne stanno tre,
 * e un nome lungo deve andare al massimo su due righe senza cambiare misura.
 */
// display-s: 40 px sul desktop (display 64), 28 sul telefono (display 40)
// sul telefono i nomi del tamburo a 24px: a 28 i più lunghi riempivano la riga fino ai margini
const drumScale = (lay: Layout) => (lay.short ? 28 / 36 : lay.wide ? 40 / 64 : 24 / 40);

/** La vista della camera nell'ultimo fotogramma: serve a trovare il punto della sfera sotto un clic. */
interface CameraView { eye: Vec3; x: Vec3; y: Vec3; z: Vec3; tanH: number; shift: number; shiftY: number }

interface GPUSet { vao: WebGLVertexArrayObject; buf: WebGLBuffer; n: number }
interface LoadedImage { el: HTMLImageElement; tex: WebGLTexture; aspect: number; width: number }
interface TitleState { tex: WebGLTexture | null; pos: Vec3; size: [number, number]; frame: Frame; upp: number; focus: number; shown: boolean; dpos?: Vec3; k?: number; /** quanto il titolo si è allargato: 1 è la sua misura */ flex: number }

const MAX_WORKS = 13;

// idle dopo 18 secondi di quiete: con 7 arrivava mentre si stava ancora leggendo
const IDLE_MS = 18000;
const POINT_UNIFORMS = ['uView', 'uProj', 'uRead', 'uTime', 'uFocus', 'uAperture', 'uPx', 'uSurprise', 'uHold', 'uSet', 'uAspect', 'uMouseOn', 'uMaxPt', 'uRs', 'uMouse', 'uInk', 'uTW', 'uTL', 'uRoute', 'uPulse', 'uPulseK', 'uPulseC', 'uWaveC', 'uWave', 'uWaveK', 'uCoverW', 'uAcc', 'uMoon', 'uMoonC', 'uMoonR', 'uCoverBase', 'uForm', 'uPass', 'uGather', 'uShape', 'uBreath', 'uSpread', 'uRipple', 'uSplash', 'uCamR', 'uCamU', 'uCamN', 'uGatherP', 'uWA', 'uWB', 'uWM', 'uWK', 'uWIdle', 'uWBorn', 'uWO', 'uWX', 'uWY', 'uWZ', 'uWS', 'uWC', 'uQuiet', 'uBars', 'uWGain', 'uMark', 'uSway', 'uMGain', 'uBand', 'uBandO', 'uBandAny', 'uTilt', 'uRingGain'];
const PLANE_UNIFORMS = ['uView', 'uProj', 'uPos', 'uSize', 'uRight', 'uUp', 'uTex', 'uOp', 'uFocus', 'uAperture', 'uPx', 'uTexPerUnit', 'uBias', 'uImg', 'uInk'];
const UP: Vec3 = [0, 1, 0];
/** Secondi in cui il marchio resta solo, dopo che la pagina si è posata: il tempo di riconoscerlo, non di aspettare. */
const MARK_ALONE = 1.1;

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
  /** le due tinte di ogni lavoro, prese dalla copertina */
  private workPal: ([Vec3, Vec3] | null)[] = [];
  private workHex: ([string, string] | null)[] = [];
  /** le quattro tinte del mondo di ogni lavoro, in fila per lo shader */
  private worldTint: number[][] = [];
  /** il mondo di ogni lavoro: la sua geometria, e quanto è già nato da quando è pronta */
  private worlds: { kind: number; buf: WebGLBuffer | null; born: number }[] = [];
  /** il posto di marchio e copertina di ogni lavoro, e l'unità dei mondi: mezza altezza di schermo sul piano della copertina */
  private stands: Stand[] = [];
  private worldUnit = 1;
  /** quanto il marchio ha già lasciato posto alla copertina, e da quanto la pagina è ferma su quel lavoro */
  private stage: number[] = [];
  private dwell: number[] = [];
  /** il mondo segue lo scroll con calma: cresce anche dopo che la pagina si è posata */
  private worldCur = 0;
  private worldK = 0;
  private bound: [WebGLBuffer | null, WebGLBuffer | null] = [null, null];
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
  private images: (LoadedImage | null)[] = [];
  private tl: Timeline = makeTimeline(1);
  private lay: Layout | null = null;
  private ready = false;
  private fontsReady = false;
  private buildToken = 0;
  // il preloader: la build completa più recente, copertine caricate e attese, raccolta della polvere
  private doneToken = 0;
  private imgLoaded = 0;
  private imgTotal = 0;
  private gather = 0;
  private gatherT = 0;
  private released = false;
  // la forma della nebulosa: pesi di nube, anello, spirale, disco e nucleo, ammorbiditi
  private shape = [0, 0, 0, 0, 0, 0];
  // l'anello delle città: le fasce, quale è accesa, da quanto si sta aprendo
  private bands = bandsOf(CITIES);
  private bandLit = this.bands.map(() => 0);
  private bandAny = 0;
  private city = -1;
  private ringT = 0;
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
  // con la scheda di un progetto aperta la copertina torna polvere: dietro il vetro resta la sfera
  // con le tinte del progetto, uguale per ogni formato di immagine
  private doss = 0;
  private dossT = 0;
  /** righe del titolo più lungo fra i lavori: decide la distanza fra le righe del tamburo */
  private drumLines = 1;

  private pointProg: WebGLProgram | null = null;
  private planeProg: WebGLProgram | null = null;
  private PU: Uniforms = {};
  private QU: Uniforms = {};
  private quadVAO: WebGLVertexArrayObject | null = null;
  /** il titolo che si sta allargando: una texture sola, ridisegnata a ogni larghezza del font */
  private flexFonts: string[] = [];
  private flex: { i: number; step: number; tex: WebGLTexture | null; canvas: HTMLCanvasElement } = { i: -1, step: -1, tex: null, canvas: document.createElement('canvas') };
  private sets: Partial<Record<'sphere' | 'scribe' | 'dust' | 'route' | 'moons' | 'passing', GPUSet>> = {};
  // buffer delle lune riusati a ogni fotogramma: niente allocazioni, niente pause del garbage collector
  private moonBuf = new Float32Array(MAX_MOONS * 4);
  private moonCBuf = new Float32Array(MAX_MOONS * 6);
  /** quanto si è formata la luna del posto libero: cresce mentre si scrive nel modulo */
  private form = 0;
  // il nome sotto il cursore isola il suo lavoro: gli altri titoli del rotore si spengono
  private iso = 0;
  private isoT = 0;
  /** l'indice dei lavori aperto sopra la scena */
  private index = 0;
  private indexT = 0;
  private formT = 0;
  private garbage: { buffers: WebGLBuffer[]; textures: WebGLTexture[]; vaos: WebGLVertexArrayObject[] } = { buffers: [], textures: [], vaos: [] };

  private W = 1;
  private H = 1;
  /** colonna laterale, in pixel */
  private pulses = new Pulses();
  /** l'ultima stazione su cui la camera è arrivata, e il lavoro davanti: un impulso a ogni cambio */
  private arrived = '';
  private lastWork = -1;
  private beat = 0;
  private cam: CameraView | null = null;
  private anchors: Record<string, ScreenRect> = {};
  private blocks: Record<string, ScreenBlock> = {};
  private aligns: Record<string, 'left' | 'center'> = {};
  private DPR = 1;
  private raf = 0;
  private resizeTimer = 0;
  private hit: FrameInfo['hit'] = { cover: null, title: null };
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
    // Safari risolve load() appena fallisce la prima sorgente (i file RG non sono nel repository):
    // si aspetta anche fonts.ready, e se un font arriva dopo i titoli si ridisegnano
    const spec = `${this.tok.weight} 100px ${this.tok.family}`;
    document.fonts.load(spec)
      .then(() => document.fonts.ready)
      .catch(() => undefined)
      .finally(() => {
        this.fontsReady = true;
        this.tok = readDisplayTokens();
        this.ink = readInk();
        this.pal = readAccents();
        void this.build();
        // le larghezze di passaggio arrivano dopo: senza, i titoli entrano già alla loro misura
        if (!this.reduced) void loadFlex().then((f) => { this.flexFonts = f; });
      });
    document.fonts.addEventListener('loadingdone', this.onFontsLoaded);
    this.raf = requestAnimationFrame(this.frame);
  }

  /** I lavori del tamburo, "Il tuo progetto" compreso. Può arrivare più volte: prima i dati di riserva, poi Sanity. */
  setWorks(works: SceneWork[]): void {
    this.works = works.slice(0, MAX_WORKS);
    this.tl = makeTimeline(this.works.length);
    this.resize();
    void this.build();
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
    this.jumpTimer = window.setTimeout(land, 220);
  }

  /** Posizione di scroll, in pixel, di una voce del menu. */
  scrollTop(target: NavTarget): number {
    return navTargets(this.tl)[target] * this.H;
  }

  /** Posizione di scroll, in pixel, di un lavoro del tamburo: serve a chi arriva dal suo indirizzo. */
  workTop(i: number): number {
    return workAt(this.tl, i) * this.H;
  }

  /** Quanto è stato scritto nel modulo, da 0 a 1: la luna del posto libero si addensa di conseguenza. */
  setDossier(on: boolean): void {
    this.dossT = on ? 1 : 0;
  }

  /** L'ultimo tocco sulla scena: da lì parte un anello d'onda. */
  private splash: { p: Vec3; t: number } | null = null;

  setIsolate(on: boolean): void {
    this.isoT = on ? 1 : 0;
  }

  /** L'indice dei lavori aperto: i nomi del tamburo si spengono, perché l'elenco prende il loro posto. */
  setIndex(on: boolean): void {
    this.indexT = on ? 1 : 0;
  }

  /** Dall'indice: la scena corre fino al lavoro `i` senza spegnersi, e le copertine si passano la polvere. */
  glide(i: number): void {
    clearTimeout(this.snapTimer);
    this.trip = null;
    window.scrollTo({ top: this.workTop(i), behavior: 'instant' as ScrollBehavior });
  }

  /** La città scelta sull'anello: la sua fascia si accende, le altre si abbassano. -1 per nessuna. */
  setCity(i: number): void {
    this.city = i;
  }

  setForm(v: number): void {
    this.formT = clamp(v);
  }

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

  /** Clic su una voce del menu: l'onda parte dalla destinazione mentre la camera ci vola. */
  /** Quanto è pronto il sito: font, copertine dell'ultima build e se quella build è finita. */
  loadState(): { fonts: boolean; images: number; ready: boolean } {
    return {
      fonts: this.fontsReady,
      images: this.imgTotal ? this.imgLoaded / this.imgTotal : this.doneToken === this.buildToken ? 1 : 0,
      ready: this.fontsReady && this.buildToken > 0 && this.doneToken === this.buildToken,
    };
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

  pulseTo(target: NavTarget): void {
    this.pulseFrom(NAV_STATION[target], 0.9);
  }

  dispose(): void {
    cancelAnimationFrame(this.raf);
    clearTimeout(this.resizeTimer);
    removeEventListener('resize', this.onResize);
    removeEventListener('pointermove', this.onMove);
    removeEventListener('pointerdown', this.onDown);
    removeEventListener('pointerup', this.onUp);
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
    if (this.flex.tex) gl.deleteTexture(this.flex.tex);
    this.flex = { ...this.flex, i: -1, tex: null };
    for (const im of this.images) if (im) gl.deleteTexture(im.tex);
    for (const w of this.worlds) if (w.buf) gl.deleteBuffer(w.buf);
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

  private texture(src: TexImageSource, reuse?: WebGLTexture | null): WebGLTexture {
    const gl = this.gl!;
    const t = reuse ?? gl.createTexture()!;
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

  private loadImage(url: string): Promise<HTMLImageElement | null> {
    return new Promise((res) => {
      const im = new Image();
      // senza crossOrigin il canvas non potrebbe leggere i pixel per formare la copertina di polvere
      im.crossOrigin = 'anonymous';
      im.onload = () => res(im);
      im.onerror = () => res(null);
      im.src = url;
    });
  }

  private async build(): Promise<void> {
    if (!this.ok || !this.fontsReady || !this.works.length) return;
    const token = ++this.buildToken;
    const gl = this.gl!;
    this.imgLoaded = 0;
    this.imgTotal = this.works.filter((w) => w.image).length;
    const els = await Promise.all(
      this.works.map((w) =>
        w.image
          ? this.loadImage(w.image).then((im) => {
              if (token === this.buildToken) this.imgLoaded++;
              return im;
            })
          : Promise.resolve(null),
      ),
    );
    if (token !== this.buildToken) return; // nel frattempo sono arrivati altri dati o la scena è stata smontata
    for (const im of this.images) if (im) gl.deleteTexture(im.tex);
    this.images = els.map((el) => (el ? { el, tex: this.texture(el), aspect: el.naturalWidth / el.naturalHeight, width: el.naturalWidth } : null));
    // i colori di ogni progetto: quelli della sua identità, se il suo mondo li conosce, altrimenti quelli della copertina.
    // Se ce n'è uno solo, il secondo è la tinta del sito più lontana
    const slugs = this.works.map((w) => (w.open ? null : slugOf(w.title)));
    const kinds = worldsFor(slugs);
    const tints = els.map((el, i) => (slugs[i] && tintsOf(slugs[i])) || (el && coverColors(el)) || null);
    this.workPal = tints.map((c) => {
      if (!c) return null;
      const far = (p: Vec3) => Math.abs(p[0] - c[0][0]) + Math.abs(p[1] - c[0][1]) + Math.abs(p[2] - c[0][2]);
      const second = c.find((v) => far(v) > 0.3) ?? (far(this.pal[0]) > far(this.pal[1]) ? this.pal[0] : this.pal[1]);
      return [forScreen(c[0]), forScreen(second)];
    });
    this.worldTint = tints.map((t, i) => {
      const c = t ?? this.pal;
      const slug = slugs[i];
      return [...[0, 1, 2, 3].map((k) => c[k] ?? c[0]), ...((slug && markTints(slug)) || [c[0], c[0]])].flat();
    });
    this.workHex = this.workPal.map((p) => (p ? [toHex(p[0]), toHex(p[1])] : null));

    // le stazioni con la colonna laterale si dispongono nello spazio che resta accanto
    const lay = makeLayout(this.W / this.H, this.W, this.tl, this.tok.size / this.H, this.tok.sizeNarrow / this.H);
    this.aligns = Object.fromEntries(Object.entries(lay.st).map(([id, s]) => [id, s.left !== undefined ? 'left' : 'center']));
    this.lay = lay;
    const small = this.W < 700;

    // titoli: prima le stazioni, poi un titolo per lavoro. I lavori hanno tutti la stessa misura:
    // la riga più lunga che entra nello spazio del tamburo decide dove andare a capo, non quanto rimpicciolire
    for (const t of this.tstate) if (t.tex) gl.deleteTexture(t.tex);
    const drumH = lay.st.work.lineH * drumScale(lay);
    const wmax = (lay.st.work.maxW / drumH) * FPX * this.tok.leading;
    // il tamburo segue la composizione dei lavori: allineato a sinistra accanto alla sfera, al centro sotto
    const drumAlign = lay.st.work.left !== undefined ? 'left' : 'center';
    this.flex = { ...this.flex, i: -1 };
    this.titles = [
      ...this.stations.map((s) => makeTitle(s.id, s.wide, s.narrow, lay.st[s.id].left !== undefined ? 'left' : 'center')),
      ...this.works.map((w, i) => {
        const lines = fitLines(w.title, wmax, this.tok);
        return makeTitle(`w${i}`, lines, lines, drumAlign);
      }),
    ];
    this.drumLines = Math.max(1, ...this.titles.slice(this.stations.length).map((t) => (lay.wide ? t.wide : t.narrow).length));
    const placed: PlacedTitle[] = [];
    this.tstate = this.titles.map((t) => {
      t.lines = lay.wide ? t.wide : t.narrow;
      t.measured = false;
      const c = drawTitle(t, this.tok);
      const st = t.id.startsWith('w') ? lay.st.work : lay.st[t.id];
      // i lavori hanno tutti la misura del tamburo; il minimo resta solo per una parola più larga della colonna
      const lineH = Math.min(t.id.startsWith('w') ? drumH : st.lineH, st.maxW / ((c.width - PAD * 2) / (FPX * this.tok.leading)));
      const upp = lineH / (FPX * this.tok.leading);
      const size: [number, number] = [c.width * upp, c.height * upp];
      const cx = st.left !== undefined ? st.left + size[0] / 2 - PAD * upp : st.cx ?? 0;
      const pos = local(st.frame, cx, st.y);
      // solo i titoli delle stazioni si sciolgono in polvere: quelli dei lavori stanno sul tamburo
      if (!t.id.startsWith('w')) placed.push({ canvas: c, pos, size, frame: st.frame, chars: t.lines.join('').length });
      return { tex: this.texture(c), pos, size, frame: st.frame, upp, focus: 1, shown: false, flex: 1 };
    });

    // una luna per lavoro, nell'ordine di Sanity: a ogni elenco nuovo le lune si ricostruiscono
    this.placeStands(slugs);
    const covers: CoverSource[] = this.images.map((im, i) => ({ image: im?.el ?? null, aspect: im?.aspect ?? 0.8, open: !!this.works[i]?.open, box: this.stands[i].cover }));
    this.sets.sphere = this.sets.sphere ?? this.upload(buildSphere(small));
    this.sets.moons = this.upload(buildMoons(covers, lay.st.work.frame, this.titles.length, small), this.sets.moons);
    this.sets.passing = this.sets.passing ?? this.upload(buildPassing(small));
    this.sets.scribe = this.upload(buildScribes(placed, small), this.sets.scribe);
    this.sets.dust = this.sets.dust ?? this.upload(buildDust(small));
    this.sets.route = this.sets.route ?? this.upload(buildRoute(ROUTE.map((id) => STOPS[id][0]), small));
    this.ready = true;
    this.doneToken = token;
    void this.buildWorlds(kinds, slugs, token);
  }

  /**
   * Dove stanno marchio e copertina. La pagina si guarda com'è a camera ferma sui lavori: quanto vale un pixel
   * e dove cade il centro. Un lavoro senza marchio tiene la copertina grande al centro, com'era.
   */
  private placeStands(slugs: (string | null)[]): void {
    const lay = this.lay!;
    const c = cameraAt(lay, this.tl.workStart);
    const proj = perspective((34 * Math.PI) / 180, this.W / this.H, 0.05, 120);
    proj[8] = -c.sx;
    proj[9] = -c.sy;
    const f = lay.st.work.frame;
    const vp = multiply(proj, lookAt(c.e, c.l, UP));
    const at = (p: Vec3, size: [number, number]) => screenRect(vp, p, size, this.W, this.H, f.r, f.u);
    const z = lay.img.z;
    const o = at(local(f, 0, 0, z), [1, 1]);
    const line = this.tstate[this.stations.length];
    const name = line && at(line.pos, [line.size[0] - 2 * PAD * line.upp, this.drumLines * FPX * this.tok.leading * line.upp]);
    const upp = o ? 1 / o.h : 1;
    this.worldUnit = (this.H / 2) * upp;
    const m = margins(this.W, this.H);
    // da un margine al nome, e da sotto il menu a sopra i comandi in fondo
    const area: Area = lay.wide
      ? { x0: m.x, x1: (name?.x ?? this.W * 0.56) - Math.max(24, this.W * 0.035), y0: lay.short ? 48 : 88, y1: this.H - (lay.short ? 40 : 112), flag: true }
      : { x0: m.x, x1: this.W - m.x, y0: 58, y1: (name?.y ?? this.H * 0.56) - 18, flag: false };
    this.stands = slugs.map((slug, i) => {
      const mark = markAspect(slug);
      const im = this.images[i];
      if (mark === null || !im || !o) return { cover: lay.img, mark: null };
      return standOf(area, mark, im.aspect, (x, y) => [(x - o.x - o.w / 2) * upp, (o.y + o.h / 2 - y) * upp], upp, z);
    });
    this.stage = slugs.map((_, i) => (this.stands[i].mark && !this.reduced ? 0 : 1));
    this.dwell = slugs.map(() => 0);
  }

  /** Il centro del mondo di un lavoro: il posto del marchio, o la copertina se non ne ha uno. */
  private worldPos(i: number): Vec3 {
    const s = this.stands[i];
    const f = this.lay!.st.work.frame;
    return s?.mark ? local(f, s.mark.seat.x, s.mark.seat.y, s.cover.z) : local(f, this.lay!.img.x, this.lay!.img.y, this.lay!.img.z);
  }

  /**
   * I mondi si calcolano dopo, uno per volta e fra un fotogramma e l'altro: il primo progetto è lontano
   * qualche secondo, e il preloader non deve aspettarli. Finché un mondo manca, lì c'è la polvere.
   */
  private async buildWorlds(kinds: World[], slugs: (string | null)[], token: number): Promise<void> {
    const gl = this.gl!;
    for (const w of this.worlds) if (w.buf) gl.deleteBuffer(w.buf);
    this.bound = [null, null];
    this.worlds = kinds.map((k) => ({ kind: WORLDS[k], buf: null, born: 0 }));
    const lay = this.lay!;
    const c = cameraAt(lay, this.tl.workStart);
    const proj = perspective((34 * Math.PI) / 180, this.W / this.H, 0.05, 120);
    proj[8] = -c.sx;
    proj[9] = -c.sy;
    const f = lay.st.work.frame;
    const vp = multiply(proj, lookAt(c.e, c.l, UP));
    const half = this.H / 2;
    for (let i = 0; i < kinds.length; i++) {
      await new Promise((res) => setTimeout(res, 30));
      if (token !== this.buildToken || !this.sets.sphere) return;
      const at = screenRect(vp, this.worldPos(i), [0, 0], this.W, this.H, f.r, f.u);
      if (!at) continue;
      const asp = this.images[i]?.aspect ?? 0.8;
      const h = coverH(lay.img, asp);
      const seat = this.stands[i].mark?.seat;
      const mark = seat && hasMark(slugs[i]) ? markFor(slugs[i]) : null;
      const mh = seat ? seat.h / this.worldUnit : 0;
      const box: WorldBox = {
        l: -at.x / half, r: (this.W - at.x) / half, t: at.y / half, b: (at.y - this.H) / half,
        cw: mark ? mh * mark.aspect : (h * asp) / 2 / this.worldUnit,
        ch: mark ? mh : h / 2 / this.worldUnit,
        rim: mark?.rim.map((p): Vec3 => [p[0] * mh, p[1] * mh, 0]),
      };
      const data = buildWorld(kinds[i], this.sets.sphere.n, box, mark);
      if (!data) continue;
      const buf = gl.createBuffer()!;
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      this.worlds[i].buf = buf;
    }
  }

  /** Aggancia ai punti della sfera i due mondi fra cui si sta passando. */
  private bindWorlds(a: WebGLBuffer | null, b: WebGLBuffer | null): void {
    const gl = this.gl!;
    if (!this.sets.sphere || (this.bound[0] === a && this.bound[1] === b)) return;
    this.bound = [a, b];
    gl.bindVertexArray(this.sets.sphere.vao);
    ([[a, 'aWA'], [b, 'aWB']] as const).forEach(([buf, name]) => {
      for (const [n, off] of [[name, 0], [`${name}2`, 16]] as const) {
        const loc = gl.getAttribLocation(this.pointProg!, n);
        if (loc < 0) continue;
        if (!buf) { gl.disableVertexAttribArray(loc); continue; }
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, 4, gl.FLOAT, false, WORLD_STRIDE * 4, off);
      }
    });
    gl.bindVertexArray(null);
  }

  /* ---------------------------------------------------------------- input */

  private resize(): void {
    this.DPR = Math.min(1.75, devicePixelRatio || 1);
    [this.W, this.H] = viewportSize();
    const c = this.els.canvas;
    // il canvas è alto esattamente quanto la scena che disegna: niente stiramenti quando le barre del browser si muovono
    c.style.height = `${this.H}px`;
    c.width = Math.round(this.W * this.DPR);
    c.height = Math.round(this.H * this.DPR);
    this.els.track.style.height = `${(this.tl.total + 1) * this.H}px`;
    if (!this.gl || !this.ok) return;
    this.gl.viewport(0, 0, c.width, c.height);
  }

  private onResize = (): void => {
    // sul telefono la barra degli indirizzi che compare e sparisce manda resize a ogni scroll:
    // se la misura della scena non cambia, non c'è niente da ricostruire
    const [w, h] = viewportSize();
    if (w === this.W && h === this.H) return;
    this.resize();
    clearTimeout(this.resizeTimer);
    this.resizeTimer = window.setTimeout(() => void this.build(), 200);
  };

  private onFontsLoaded = (): void => {
    if (!this.fontsReady) return;
    clearTimeout(this.resizeTimer);
    this.resizeTimer = window.setTimeout(() => void this.build(), 120);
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
  }

  // le tappe: la forma della nebulosa è fluida e a metà di un passaggio non dice niente, quindi la pagina
  // si ferma solo sulle stazioni e ogni gesto porta a quella accanto, mai oltre (gestures.ts)
  private wheel = new WheelReader();
  private trip: { from: number; to: number; t0: number; dur: number } | null = null;
  private touch: { x: number; y: number; at: number; base: number; dir: number; live: boolean; v: number; ly: number; lt: number } | null = null;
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

  /** La pagina si può muovere: niente aperto sopra, caricamento finito. */
  private get free(): boolean { return this.dossT === 0 && this.indexT === 0 && this.released; }

  private travel(to: number): void {
    clearTimeout(this.snapTimer);
    const from = scrollY;
    if (Math.abs(to - from) < 1) { this.trip = null; return; }
    if (this.reduced) { this.trip = null; window.scrollTo({ top: to, behavior: 'instant' as ScrollBehavior }); return; }
    // più la tappa è lontana più il viaggio è lungo, ma poco: chi scorre non deve aspettare
    this.trip = { from, to, t0: performance.now(), dur: 420 + 230 * Math.min(2.4, Math.abs(to - from) / this.H) };
  }

  private advance(now: number): void {
    const p = this.trip;
    if (!p) return;
    const k = ss(0, 1, (now - p.t0) / p.dur);
    window.scrollTo({ top: p.from + (p.to - p.from) * k, behavior: 'instant' as ScrollBehavior });
    if (now - p.t0 >= p.dur) this.trip = null;
  }

  /** Avanti o indietro di una tappa. */
  private step(dir: number): void {
    const stops = this.stopsPx();
    const i = this.stopNow(stops) + dir;
    if (i >= 0 && i < stops.length) this.travel(stops[i]);
  }

  /** Dalla barra: la tappa accanto si raggiunge viaggiando, una lontana subito, come dal menu. */
  goTo(i: number): void {
    const stops = this.stopsPx();
    if (stops[i] === undefined) return;
    if (Math.abs(i - this.stopNow(stops)) <= 1) this.travel(stops[i]);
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
    this.touch = { x: f.clientX, y: f.clientY, at, base: scrollY, dir: 0, live: false, v: 0, ly: f.clientY, lt: e.timeStamp };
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
      // di lato è il gesto del browser; tirando giù dall'inizio si ricarica la pagina, e deve restare così
      if (Math.abs(f.clientX - g.x) > Math.abs(dy) || (g.at === 0 && dy < 0)) { this.touch = null; return; }
      g.live = true;
      this.trip = null;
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
    if (to !== undefined) window.scrollTo({ top: g.base + (to - g.base) * dragShare(dy, this.H), behavior: 'instant' as ScrollBehavior });
  };

  private onTouchEnd = (e: TouchEvent): void => {
    const g = this.touch;
    this.touch = null;
    this.dropTouch();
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
    if (this.trip || this.touch) return;
    clearTimeout(this.snapTimer);
    this.snapTimer = window.setTimeout(() => {
      if (!this.free || this.touch || this.trip) return;
      const stops = this.stopsPx();
      this.travel(stops[this.stopNow(stops)]);
    }, 220);
  };

  private onMove = (e: PointerEvent): void => {
    this.wake(e);
    this.lastInput = performance.now();
    this.s.tmx = (e.clientX / this.W) * 2 - 1;
    this.s.tmy = -((e.clientY / this.H) * 2 - 1);
    if (e.pointerType === 'mouse') {
      this.s.on = true;
      this.s.px = e.clientX;
      this.s.py = e.clientY;
      if (this.els.cursor) this.els.cursor.style.transform = `translate(${e.clientX}px,${e.clientY}px)`;
    }
  };

  private onLeave = (): void => { this.s.on = false; };

  private onDown = (e: PointerEvent): void => {
    const el = e.target as Element | null;
    // sui comandi e dentro la scheda di un progetto la presa non parte
    if (el?.closest?.('a,button,input,textarea,label,form,[data-nohold]')) return;
    this.s.holding = true;
    this.s.holdT = 1;
    document.body.classList.add('holding');
    this.els.ring?.classList.add('hold');
  };

  private onUp = (e: PointerEvent): void => {
    if (!this.s.holding) return;
    this.s.holding = false;
    this.s.holdT = 0;
    document.body.classList.remove('holding');
    this.els.ring?.classList.remove('hold');
    // lasciando la presa la sfera si espande e dal punto sotto il cursore parte un'onda:
    // più a lungo si è tenuto, più è forte
    this.surprise(380);
    const o = this.pointOnSphere(e.clientX, e.clientY);
    if (o && !this.reduced) {
      this.pulses.add(o, 0.5 + this.s.hold * 0.9, performance.now() / 1000, this.acc);
      this.splash = { p: o, t: performance.now() / 1000 };
    }
  };

  /** Il punto della sfera sotto un punto dello schermo, o il più vicino se il raggio la manca. */
  private pointOnSphere(x: number, y: number): Vec3 | null {
    const c = this.cam;
    if (!c) return null;
    const X = ((x / this.W) * 2 - 1 + c.shift) * (this.W / this.H) * c.tanH;
    const Y = (-((y / this.H) * 2 - 1) + c.shiftY) * c.tanH;
    const d = norm3(madd(madd(scale3(c.z, -1), c.x, X), c.y, Y));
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
    this.doss = RM ? this.dossT : this.doss + (this.dossT - this.doss) * (1 - Math.exp(-dt * 3));
    const w = weightsAt(T, this.tl, intro);
    // forma della nebulosa: ogni sezione ha la sua, fra una e l'altra torna sfera mentre la camera si stacca
    // polvere e lavori: nube diffusa, da cui di volta in volta si stacca la polvere di una copertina.
    // Il metodo è un climax senza ritorni alla sfera fra una fase e l'altra: cono, clessidra, cubo, nodo
    const m0 = this.tl.method(0), m3 = this.tl.method(3);
    const inM = ss(m0 - 0.25, m0, T) * (1 - ss(m3 + 0.45, m3 + 0.7, T));
    const ph = methodPhase(T, this.tl);
    const mw = (j: number) => inM * clamp(1 - Math.abs(ph - j));
    // dalla polvere ai lavori la nube resta nube: niente sfera di passaggio fra le due sezioni
    const manE = this.tl.transfers[1];
    const bridge = ss(manE - 0.2, manE, T) * (1 - ss(this.tl.workStart, this.tl.workStart + 0.2, T));
    const shT = [Math.max(w.man ?? 0, w.work ?? 0, bridge, burstAt(T, this.tl)), mw(0), mw(1), mw(2), mw(3), w.about ?? 0];
    for (let i = 0; i < 6; i++) this.shape[i] = RM || this.settle ? shT[i] : this.shape[i] + (shT[i] - this.shape[i]) * (1 - Math.exp(-dt * 2.2));
    // idle: dopo IDLE_MS di quiete. Mai con una scheda aperta, durante il caricamento o mentre si scrive
    const ae = document.activeElement;
    const typing = !!ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA');
    const idleT = this.released && this.dossT === 0 && this.indexT === 0 && !typing && now - this.lastInput > IDLE_MS ? 1 : 0;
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
    this.still = stillStep(this.still, now - this.lastMove < 250, dt);
    const k = 1 - Math.exp(-dt * 6);
    s.mx += (s.tmx - s.mx) * k;
    s.my += (s.tmy - s.my) * k;
    const sur = now < s.surUntil ? 1 : 0;
    s.sur += (sur - s.sur) * (1 - Math.exp(-dt * (sur ? 16 : 5)));
    s.hold += (s.holdT - s.hold) * (1 - Math.exp(-dt * (s.holdT ? 1.4 : 6)));

    const M = Math.max(1, this.works.length);
    const work = mod(Math.round(w.cur), M);
    const chapter = chapterAt(T, this.tl);
    this.curWork = work;
    // ai lavori comandano i colori del progetto davanti, altrove le due tinte del sito
    const own = chapter === 2 ? this.workPal[work] : null;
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
    this.signals(w, work, t);
    this.onFrame({
      T,
      weights: w,
      chapter,
      work,
      hit: this.hit,
      anchors: this.anchors,
      aligns: this.aligns,
      blocks: this.blocks,
      accent: toHex(target),
      seats: this.seats,
      palettes: this.workHex,
    });

    if (this.ready && this.lay) this.render(T, t, dt, w, M);
    this.cursorFrame();
    this.settle = false;
  };

  /**
   * Gli impulsi che nascono dal viaggio: uno all'arrivo su ogni stazione, uno a ogni progetto
   * che prende forma, e ai contatti una pulsazione lenta, che accoglie invece di chiamare.
   */
  private signals(w: Weights, work: number, now: number): void {
    let best = '';
    let bw = 0;
    for (const id of STATION_IDS) if ((w[id] ?? 0) > bw) { bw = w[id]; best = id; }
    if (bw < 0.3) this.arrived = '';
    else if (bw > 0.9 && best !== this.arrived) {
      this.arrived = best;
      this.pulseFrom(best, best === 'hero' ? 1.1 : best === 'contact' ? 0.35 : 0.8);
      this.beat = now;
    }
    if (w.work > 0.6) {
      if (this.lastWork >= 0 && work !== this.lastWork) this.pulseFrom('work', 0.5);
      this.lastWork = work;
    } else this.lastWork = -1;
    // ai contatti un impulso di luce ogni due battiti del cuore: la luce segue il polso, senza affollarlo
    if ((w.contact ?? 0) < 0.5) this.heartAt = -1;
    else if (this.heartAt < 0 && w.contact > 0.97 && this.still > 0.9) this.heartAt = now + HEART_WAIT;
    const hb = heartbeat(this.heartAt < 0 ? -1 : now - this.heartAt);
    this.echo = hb.echo;
    // niente lampi di luce sulla pulsazione: ogni impulso era un sussulto, la calma vuole solo il gonfiarsi della sfera
    this.beatNow = hb.beat;
  }

  private render(T: number, t: number, dt: number, w: Weights, M: number): void {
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
    proj[9] = -c.sy * (1 - this.soloMove);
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

    // pesi: le particelle si radunano sulla stazione attiva
    const nT = this.titles.length;
    const tw = new Array<number>(MAX_WEIGHTS).fill(0);
    this.titles.forEach((tt, i) => { tw[i] = w[tt.id] ?? 0; });
    const nearest = (i: number) => {
      let dmin = 9;
      for (let kk = Math.floor(w.cur) - 1; kk <= Math.ceil(w.cur) + 1; kk++) if (mod(kk, M) === i) dmin = Math.min(dmin, Math.abs(kk - w.cur));
      return dmin;
    };
    const firstWork = this.stations.length;
    for (let i = 0; i < M; i++) {
      const dmin = nearest(i);
      tw[firstWork + i] = w.work * clamp(1 - dmin * 2.2);
      // la condensazione delle copertine ha una finestra più ampia dei titoli: si vede la polvere che prende forma
      tw[nT + i] = w.work * clamp(1 - dmin * 1.35) * (1 - this.doss);
      // con un marchio la copertina aspetta: si sviluppa quando la pagina si è posata e il marchio si è letto.
      // In idle torna polvere, e il marchio resta solo sulla scena
      if (!this.stands[i]?.mark) continue;
      const rest = dmin < 0.08 && w.work > 0.9 && this.idle < 0.35;
      this.dwell[i] = rest ? this.dwell[i] + dt : 0;
      const to = RM || (rest && this.dwell[i] > MARK_ALONE) ? 1 : 0;
      this.stage[i] = RM ? 1 : this.stage[i] + (to - this.stage[i]) * (1 - Math.exp(-dt * (to ? 2.4 : 5)));
      tw[nT + i] *= ss(0.1, 0.9, this.stage[i]);
    }
    let read = w.work;
    for (let i = 0; i < firstWork; i++) read = Math.max(read, tw[i]);
    read = Math.min(1, read);
    // quanto ogni titolo di stazione si è già sciolto in polvere
    const out = new Array<number>(MAX_STATIONS).fill(0);
    for (let i = 0; i < Math.min(firstWork, MAX_STATIONS); i++) out[i] = w[`out_${this.titles[i].id}`] ?? 0;
    const wf = lay.st.work.frame;
    const coverPos = (i: number): Vec3 => { const b = this.stands[i]?.cover ?? lay.img; return local(wf, b.x, b.y, b.z); };
    const front = mod(Math.round(w.cur), M);
    const imgPos = coverPos(front);

    // zone cliccabili del lavoro davanti alla camera, solo quando la stazione dei lavori è a fuoco
    this.hit = { cover: null, title: null };
    if (w.work > 0.6) {
      const fi = front;
      const im = this.images[fi];
      const h = coverH(this.stands[fi]?.cover ?? lay.img, im ? im.aspect : 0.8);
      this.hit.cover = this.withMark(fi, screenRect(vp, imgPos, [h * (im ? im.aspect : 0.8), h], this.W, this.H, wf.r, wf.u), vp);
      const ts = this.tstate[firstWork + fi];
      if (ts) {
        this.hit.title = screenRect(vp, ts.pos, [ts.size[0], ts.size[1] * 0.6], this.W, this.H, wf.r, wf.u);
        // dove stanno davvero le lettere, senza il margine della texture: il testo del lavoro si allinea lì
        const tt = this.titles[firstWork + fi];
        const ink: [number, number] = [ts.size[0] - 2 * PAD * ts.upp, tt.lines.length * FPX * this.tok.leading * ts.upp];
        this.hit.ink = screenRect(vp, madd(ts.pos, wf.u, 0.06 * FPX * ts.upp), ink, this.W, this.H, wf.r, wf.u);
      }
    }

    // dove sta il testo di ogni titolo visibile: le didascalie HTML si appoggiano sotto.
    // Il titolo resta sempre intero fra i margini: se la scena lo porta fuori, o un font più largo
    // lo allunga, si riduce e si sposta. La composizione propone, i margini decidono, come per i testi HTML
    const anchors: Record<string, ScreenRect> = {};
    const nudge: Record<string, number> = {};
    const mg = margins(this.W, this.H);
    const em = mg.x, top = mg.top, bottom = this.H - mg.bottom;
    for (let i = 0; i < firstWork; i++) {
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
      const sx = x0 < em ? em - x0 : x0 + w0 > this.W - em ? this.W - em - (x0 + w0) : 0;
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

    // 1. particelle: luce che si somma, senza scie né aloni
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    // un solo fondo per tutto il sito: i lavori non si scuriscono più
    gl.clearColor(BG[0], BG[1], BG[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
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
    // in idle la nebulosa si espande; da sola ai contatti meno, perché il battito resti leggibile come forma
    gl.uniform1f(PU.uRs, RS * (1 + 0.22 * this.idle - 0.1 * this.soloMove));
    gl.uniform1fv(PU.uShape, this.shape);
    this.rings(w.about ?? 0, dt, vp, !lay.wide || lay.short);
    gl.uniform4fv(PU.uBand, this.bandBuf);
    gl.uniform1fv(PU.uBandO, this.openBuf);
    gl.uniform1f(PU.uBandAny, this.bandAny);
    const small = !lay.wide || lay.short;
    gl.uniform1f(PU.uTilt, tiltOf(small));
    // sul telefono i granelli sono più piccoli: la stessa luce lascerebbe l'anello appena visibile
    gl.uniform1f(PU.uRingGain, small ? 2.1 : 1);
    gl.uniform1f(PU.uSpread, ss(0, 1, w.work ?? 0));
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
    // nei lavori la polvere corre verso la copertina: il punto è nelle unità della sfera
    gl.uniform3f(PU.uGatherP, ...scale3(imgPos, 1 / RS));
    gl.uniform3f(PU.uInk, ...this.ink);
    // da sola ai contatti la nebulosa non disegna nemmeno il titolo di polvere
    gl.uniform1fv(PU.uTW, this.solo > 0.001 ? tw.map((v, i) => (i < firstWork ? v * (1 - this.soloFade) : v)) : tw);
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
    // i punti di una copertina hanno sempre la stessa misura a schermo, qualunque sia la distanza
    const zc = Math.max(0.5, Math.hypot(imgPos[0] - eye[0], imgPos[1] - eye[1], imgPos[2] - eye[2]));
    gl.uniform1f(PU.uCoverW, (1.6 * this.DPR * zc) / (px * clamp(zc / 8, 1, 3)));
    // le lune girano sull'orbita della rotta, distanziate in parti uguali. Quella del progetto davanti
    // lascia l'orbita e vola davanti alla sfera, dove si apre nella copertina; il posto libero, ai contatti,
    // si ferma accanto alla sfera e si addensa mentre scrivi
    this.form += (this.formT - this.form) * (1 - Math.exp(-dt * 2));
    this.index = RM ? this.indexT : this.index + (this.indexT - this.index) * (1 - Math.exp(-dt * 8));
    this.iso = RM ? this.isoT : this.iso + (this.isoT - this.iso) * (1 - Math.exp(-dt * 9));
    const moons = this.moonBuf;
    const moonC = this.moonCBuf;
    for (let i = 0; i < Math.min(M, MAX_MOONS); i++) {
      let p = moonAt(30 + (i * 360) / M + (RM ? 0 : t * 2.4));
      let k = 1;
      const fly = ss(0, 0.6, tw[nT + i]);
      p = madd(scale3(p, 1 - fly), coverPos(i), fly);
      if (this.works[i]?.open) {
        const at = ss(0.3, 1, w.contact ?? 0);
        p = madd(scale3(p, 1 - at), lay.berth, at);
        k = 1 + at * 1.6;
      }
      moons.set([...p, k], i * 4);
      const pal = this.works[i]?.open ? null : this.workPal[i];
      moonC.set([...(pal ? pal[0] : this.pal[0]), ...(pal ? pal[1] : this.pal[1])], i * 6);
    }
    gl.uniform4fv(PU.uMoon, moons);
    gl.uniform3fv(PU.uMoonC, moonC);
    gl.uniform1f(PU.uMoonR, 0.5);
    gl.uniform1f(PU.uCoverBase, nT);
    gl.uniform1f(PU.uForm, RM ? this.formT : this.form);
    gl.uniform1f(PU.uGather, this.gather);
    // il mondo del lavoro davanti. Fuori dai lavori si allinea subito, dentro segue con un po' di ritardo:
    // è il tempo che serve a vedere le ife crescere e i moduli montarsi
    const calm = RM || this.settle;
    if (calm || this.worldK < 0.01) this.worldCur = RM ? Math.round(w.cur) : w.cur;
    else this.worldCur += (w.cur - this.worldCur) * (1 - Math.exp(-dt * 2.6));
    const wkT = (w.work ?? 0) * (1 - 0.65 * this.doss);
    this.worldK = calm ? wkT : this.worldK + (wkT - this.worldK) * (1 - Math.exp(-dt * (wkT > this.worldK ? 1.9 : 4)));
    const wa = Math.floor(this.worldCur + 1e-3), wb = Math.min(wa + 1, M - 1);
    const A = this.worlds[mod(wa, M)], B = this.worlds[mod(wb, M)];
    // arrivando dal menu, senza viaggio, il mondo nasce davanti a chi guarda invece di farsi trovare già fatto
    for (const x of new Set([A, B])) if (x?.buf) x.born = RM ? 1 : this.settle ? 0 : Math.min(1, x.born + dt / 1.6);
    this.bindWorlds(A?.buf ?? null, B?.buf ?? null);
    gl.uniform1i(PU.uWA, A?.buf ? A.kind : 0);
    gl.uniform1i(PU.uWB, B?.buf ? B.kind : 0);
    gl.uniform1f(PU.uWM, clamp(this.worldCur - wa));
    gl.uniform1f(PU.uWK, this.worldK);
    gl.uniform1f(PU.uWIdle, RM ? 0 : this.idle);
    gl.uniform2f(PU.uWBorn, A?.born ?? 0, B?.born ?? 0);
    const ab = [mod(wa, M), mod(wb, M)];
    gl.uniform3fv(PU.uWO, ab.flatMap((i) => this.worldPos(i)));
    gl.uniform4fv(PU.uMark, ab.flatMap((i) => this.markAt(i)));
    gl.uniform2f(PU.uSway, RM ? 0 : 0.2 * Math.sin(t * 0.41) + s.mx * 0.26, RM ? 0 : 0.07 * Math.sin(t * 0.33) - s.my * 0.16);
    gl.uniform1f(PU.uMGain, this.W < 700 ? 2.3 : 1.45);
    gl.uniform3f(PU.uWX, ...wf.r);
    gl.uniform3f(PU.uWY, ...wf.u);
    gl.uniform3f(PU.uWZ, ...wf.n);
    gl.uniform1f(PU.uWS, this.worldUnit);
    const plain = [...this.pal, ...this.pal, ...this.pal].flat();
    gl.uniform3fv(PU.uWC, [...(this.worldTint[mod(wa, M)] ?? plain), ...(this.worldTint[mod(wb, M)] ?? plain)]);
    const q = this.quiet(lay);
    gl.uniform4f(PU.uQuiet, q[0], q[1], q[2] * (1 - this.idle), q[3] * (1 - this.idle));
    // il menu sta in alto su computer e in basso sul telefono, dove in alto resta il nome
    gl.uniform2f(PU.uBars, 1 - 84 / this.H, lay.wide ? 2 : 1 - 130 / this.H);
    // sul telefono i punti sono meno e più piccoli: più luce, o il mondo non si vede sotto il sole
    gl.uniform1f(PU.uWGain, this.W < 700 ? 2.3 : 1);
    gl.uniform1f(PU.uPass, RM ? 0 : moveAt(T, this.tl));
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const draw = (set: GPUSet | undefined, kind: number) => {
      if (!set || !set.n) return;
      gl.uniform1f(PU.uSet, kind);
      gl.bindVertexArray(set.vao);
      gl.drawArrays(gl.POINTS, 0, set.n);
    };
    draw(this.sets.dust, 2);
    draw(this.sets.passing, 5);
    draw(this.sets.scribe, 1);
    draw(this.sets.sphere, 0);
    draw(this.sets.moons, 4);
    // la rotta non si disegna più: a raccontare è solo la forma della nebulosa

    // 2. piani: foto e titoli, nello stesso spazio e con lo stesso fuoco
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
    const plane = (tex: WebGLTexture | null, pos: Vec3, size: [number, number], r: Vec3, u: Vec3, op: number, tpu: number, bias: number, img: boolean) => {
      // in idle i titoli si abbassano; ai contatti spariscono del tutto, resta solo la nebulosa
      if (!img) op *= Math.min(1 - 0.88 * this.idle, 1 - this.soloFade);
      if (!tex || op < 0.004) return;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.uniform3f(QU.uPos, pos[0], pos[1], pos[2]);
      gl.uniform2f(QU.uSize, size[0], size[1]);
      gl.uniform3f(QU.uRight, r[0], r[1], r[2]);
      gl.uniform3f(QU.uUp, u[0], u[1], u[2]);
      gl.uniform1f(QU.uOp, op);
      gl.uniform1f(QU.uTexPerUnit, tpu);
      gl.uniform1f(QU.uBias, bias);
      gl.uniform1f(QU.uImg, img ? 1 : 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };
    // la foto copre ciò che ha dietro: fusione normale, non additiva come la polvere e i titoli
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    if (w.work > 0.01) {
      this.images.forEach((im, i) => {
        if (!im) return;
        const h = coverH(this.stands[i]?.cover ?? lay.img, im.aspect);
        plane(im.tex, coverPos(i), [h * im.aspect, h], wf.r, wf.u, ss(0.9, 1, tw[nT + i]), im.width / (h * im.aspect), 0, true);
      });
    }
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    for (let i = 0; i < firstWork; i++) {
      const st = this.tstate[i];
      const v = tw[i];
      const op = ss(0.5, 0.95, v);
      // a ogni arrivo il titolo entra fuori fuoco e si mette a fuoco, come un obiettivo che lo trova
      if (op > 0.02 && !st.shown) { st.shown = true; st.focus = RM ? 1 : 0; st.flex = RM || !this.flexFonts.length ? 1 : 0; }
      if (v < 0.1) st.shown = false;
      if (st.focus < 1) st.focus = Math.min(1, st.focus + dt * 1.3);
      const blur = 3.4 * (1 - ss(0, 1, st.focus));
      if (st.flex < 1) { this.widen(i, st, dt, op, blur, plane); continue; }
      plane(st.tex, st.dpos ?? st.pos, [st.size[0] * (st.k ?? 1), st.size[1] * (st.k ?? 1)], st.frame.r, st.frame.u, op * (0.35 + 0.65 * ss(0, 0.6, st.focus)), 1 / (st.upp * (st.k ?? 1)), blur, false);
    }
    // il tamburo dei lavori: titoli su un cilindro, la messa a fuoco sceglie quello davanti
    if (w.work > 0.01) {
      const R = lay.drumR;
      const base = Math.floor(w.cur);
      const gap = (lay.st.work.lineH * drumScale(lay) * (this.drumLines + 0.5)) / R;
      for (let j = -3; j <= 3; j++) {
        const kk = base + j;
        const d = kk - w.cur;
        const ad = Math.abs(d);
        const idx = firstWork + mod(kk, M);
        const st = this.tstate[idx];
        if (!st) continue;
        const th = d * gap;
        // i titoli corrono sull'arco del tamburo ma restano paralleli allo schermo: inclinati e visti
        // di lato, come accade con la sfera spostata a destra, le lettere si piegherebbero come un corsivo
        const pos = madd(madd(st.pos, wf.u, -Math.sin(th) * R), wf.n, -R + Math.cos(th) * R);
        const tilt = wf.u;
        const focusOp = ad < 0.5 ? ss(0.15, 0.7, tw[idx] / Math.max(w.work, 0.001)) * 0.85 + 0.15 : 0.55;
        // ogni lavoro compare una volta sola: con pochi progetti il tamburo non ripete i titoli
        let op = w.work * Math.max(0, 1 - ad * 0.24) * (1 - ss(2.4, 3.2, ad)) * (1 - ss(M / 2 - 0.5, M / 2, ad)) * focusOp;
        // su schermi stretti resta solo il nome davanti: gli altri del tamburo finivano sotto il testo
        // del lavoro o sopra la copertina. Il passaggio fra due lavori è una dissolvenza mentre il cilindro gira.
        // Vale anche dove si tocca in orizzontale: lì il testo del lavoro è sempre visibile, non al passaggio del mouse
        if (!lay.wide || !this.fine) op *= 1 - ss(0.2, 0.55, ad);
        // su schermi larghi le info del lavoro compaiono sotto il suo nome: intanto gli altri nomi si spengono
        else op *= 1 - this.iso * ss(0.3, 0.7, ad);
        op *= 1 - this.index;
        plane(st.tex, pos, st.size, wf.r, tilt, op, 1 / st.upp, ad * 1.7, false);
      }
    }
  }

  /**
   * Il titolo entra stretto e si allarga fino alla sua misura mentre si mette a fuoco. Sono poche larghezze vere
   * del font; fra l'una e l'altra il piano si stira di pochi punti percentuali, che non si vedono: il movimento
   * è continuo e il canvas si ridisegna cinque volte in tutto. A metà misura, perché mentre si muove non serve di più.
   */
  private widen(i: number, st: TitleState, dt: number, op: number, blur: number, plane: (tex: WebGLTexture | null, pos: Vec3, size: [number, number], r: Vec3, u: Vec3, op: number, tpu: number, bias: number, img: boolean) => void): void {
    const n = this.flexFonts.length;
    const t = this.titles[i];
    st.flex = Math.min(1, st.flex + dt / 1.15);
    const e = 1 - (1 - st.flex) ** 3;
    const step = Math.min(n - 1, Math.floor(e * n));
    const f = this.flex;
    const widths = flexWidths(t, this.tok, this.flexFonts);
    if (f.i !== i || f.step !== step) {
      this.flex = { ...f, i, step, tex: this.texture(drawFlex(f.canvas, t, this.tok, this.flexFonts[step]), f.tex) };
    }
    // la larghezza che il titolo dovrebbe avere adesso, fra questo gradino e il prossimo
    const want = widths[step] + (widths[step + 1] - widths[step]) * (e * n - step);
    const sx = want / widths[step];
    const k = st.k ?? 1;
    const w = st.size[0] * k;
    // a bandiera cresce dal bordo sinistro delle lettere, al centro cresce dai due lati
    const shift = t.align === 'left' ? (w / 2 - PAD * st.upp * k) * (sx - 1) : 0;
    plane(this.flex.tex, madd(st.dpos ?? st.pos, st.frame.r, shift), [w * sx, st.size[1] * k], st.frame.r, st.frame.u, op * (0.35 + 0.65 * ss(0, 0.6, st.focus)), 0.5 / (st.upp * k), blur, false);
  }

  /** L'anello delle città: le fasce escono dal pianeta all'arrivo, poi restano; una sola si accende per volta. */
  private rings(about: number, dt: number, vp: Mat4, small: boolean): void {
    if (about < 0.01) this.ringT = 0;
    else if (about > 0.4) this.ringT += dt;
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
      const seat = seatOf(i, small);
      const p = scale3(onRing(b.r, seat.a, tilt), scale);
      const at = screenRect(vp, madd(madd(scale3(r, p[0]), u, p[1]), n, p[2]), [0, 0], this.W, this.H, r, u);
      this.seats.push({ x: at?.x ?? 0, y: at?.y ?? 0, open: at ? open : 0, left: seat.left });
    });
  }

  /** Dove sta il marchio adesso, rispetto al centro del suo mondo e in mezze altezze di schermo: fra il posto da solo e quello con la copertina. */
  private markAt(i: number): [number, number, number, number] {
    const m = this.stands[i]?.mark;
    if (!m) return [0, 0, 0, 1];
    const e = ss(0, 1, this.stage[i]), k = (1 - e) / this.worldUnit;
    return [(m.solo.x - m.seat.x) * k, (m.solo.y - m.seat.y) * k, (m.solo.h + (m.seat.h - m.solo.h) * e) / this.worldUnit, e];
  }

  /** L'area che apre il progetto: la copertina e il marchio sopra, o il marchio da solo finché la copertina non c'è. */
  private withMark(i: number, cover: ScreenRect | null, vp: Mat4): ScreenRect | null {
    const m = this.stands[i]?.mark;
    if (!m) return cover;
    const f = this.lay!.st.work.frame;
    const [x, y, h, e] = this.markAt(i);
    const u = this.worldUnit, asp = markAspect(slugOf(this.works[i].title)) ?? 1;
    const r = screenRect(vp, madd(madd(this.worldPos(i), f.r, x * u), f.u, y * u), [2 * h * u * asp, 2 * h * u], this.W, this.H, f.r, f.u);
    if (!r || !cover || e < 0.5) return r ?? cover;
    const x0 = Math.min(r.x, cover.x), y0 = Math.min(r.y, cover.y);
    return { x: x0, y: y0, w: Math.max(r.x + r.w, cover.x + cover.w) - x0, h: Math.max(r.y + r.h, cover.y + cover.h) - y0 };
  }

  /** Dove si leggono i nomi dei lavori, in coordinate dello schermo da -1 a 1: centro e mezze misure. */
  private quiet(lay: Layout): [number, number, number, number] {
    const ink = this.hit.ink;
    if (!ink) return [0, 0, 0, 0];
    // su computer il tamburo dei nomi, e più in basso quando sotto compaiono le informazioni; sul telefono il nome, il ruolo e la frase che gli stanno sotto
    const x0 = lay.wide ? ink.x - 24 : ink.x + ink.w / 2 - Math.max(ink.w / 2, Math.min(150, this.W / 2 - 24)), x1 = lay.wide ? Math.max(ink.x + ink.w, ink.x + this.W * 0.28) : this.W - x0;
    const y0 = lay.wide ? ink.y - ink.h * 2.4 : ink.y - 4, y1 = lay.wide ? ink.y + ink.h * 3.4 + 130 * (this.fine ? this.iso : 1) : ink.y + ink.h + (this.H < 720 ? 90 : 140);
    return [(x0 + x1) / this.W - 1, 1 - (y0 + y1) / this.H, (x1 - x0) / this.W, (y1 - y0) / this.H];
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
