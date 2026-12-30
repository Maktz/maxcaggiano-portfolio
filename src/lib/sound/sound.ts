// L'interruttore del suono e quello che succede attorno: all'arrivo il sito tace, si accende solo da «Suono»,
// e alla visita dopo se lo ricorda. Chi non lo accende non scarica niente in più.

import type { Aria } from './aria';

const KEY = 'mc-suono';
/** Un cambio di lavoro suona solo se ci si ferma: scorrendo in fretta gli accordi si accavallerebbero. */
const SETTLE_MS = 140;
const CITY_MS = 260;
/** Il battito suona quando la sfera comincia a gonfiarsi, e si riarma quando si è sgonfiata. */
const BEAT = { on: 0.3, off: 0.15 };

let on = false;
let ctx: AudioContext | null = null;
let aria: Aria | null = null;
let project = -1;
let timer = 0;
let sleep = 0;
let cityAt = 0;
let ready = true;
let resting = false;
/** i video che stanno parlando: finché ce n'è uno il fondo si ritira */
const talking = new Set<HTMLMediaElement>();
const heard = new Set<() => void>();

const remember = (v: boolean) => {
  try { if (v) localStorage.setItem(KEY, '1'); else localStorage.removeItem(KEY); } catch { /* navigazione privata: si riparte in silenzio */ }
};
const remembered = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } };

const set = (v: boolean) => { on = v; heard.forEach((f) => f()); };
const loud = () => (talking.size ? 0.12 : 1);

/** Va chiamata dentro un gesto: i browser non lasciano suonare una pagina che nessuno ha toccato. */
const start = async (): Promise<void> => {
  if (on) return;
  set(true);
  clearTimeout(sleep);
  try {
    ctx ??= new AudioContext({ latencyHint: 'playback' });
    void ctx.resume();
    if (!aria) {
      const { makeAria } = await import('./aria');
      aria ??= makeAria(ctx, ctx.destination);
    }
    // nel frattempo si può averlo già spento
    if (!on) return;
    aria.start(project);
    if (talking.size) aria.level(loud());
  } catch {
    set(false);
  }
};
const stop = (s = 1.2) => {
  set(false);
  aria?.stop(s);
  clearTimeout(sleep);
  // a suono finito il motore si ferma davvero: in pausa non consuma batteria
  sleep = window.setTimeout(() => { if (!on) void ctx?.suspend(); }, s * 1700 + 200);
};

export const sound = {
  toggle: () => { remember(!on); if (on) stop(); else void start(); },
  isOn: () => on,
  subscribe: (f: () => void) => { heard.add(f); return () => { heard.delete(f); }; },

  /** il progetto davanti, −1 fuori dai lavori */
  place: (i: number) => {
    project = i;
    clearTimeout(timer);
    timer = window.setTimeout(() => { if (on) aria?.place(project); }, SETTLE_MS);
  },
  play: (what: 'open' | 'close' | 'photo' | 'call') => { if (on) aria?.[what](); },
  city: (i: number) => {
    const now = performance.now();
    if (!on || now - cityAt < CITY_MS) return;
    cityAt = now;
    aria?.city(i);
  },
  /** a ogni fotogramma: quanto è gonfia la sfera dei contatti, e se il sito riposa */
  frame: (beat: number, idle: boolean) => {
    if (beat > BEAT.on && ready) { ready = false; if (on) aria?.beat(1); }
    else if (beat < BEAT.off) ready = true;
    if (idle !== resting) { resting = idle; if (on) aria?.rest(idle); }
  },
};

/** Le regole di buona educazione, valide finché la pagina è aperta. */
export const mindSound = (): (() => void) => {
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
    if ((e.target as Element | null)?.closest?.('.bar-snd')) { unarm(); return; }
    unarm();
    void start();
  };
  const TOUCH = ['pointerup', 'keydown'] as const;
  const unarm = () => TOUCH.forEach((n) => removeEventListener(n, first, true));
  if (remembered()) TOUCH.forEach((n) => addEventListener(n, first, true));
  const MEDIA = ['play', 'pause', 'ended', 'volumechange', 'emptied'] as const;
  MEDIA.forEach((n) => document.addEventListener(n, listen, true));
  document.addEventListener('visibilitychange', hide);
  return () => {
    unarm();
    MEDIA.forEach((n) => document.removeEventListener(n, listen, true));
    document.removeEventListener('visibilitychange', hide);
    if (on) stop(0.4);
  };
};
