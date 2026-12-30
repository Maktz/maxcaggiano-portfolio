import { useEffect, useImperativeHandle, useMemo, useRef, type FocusEvent, type KeyboardEvent, type MouseEvent, type Ref } from 'react';
import type { Vec3 } from '@/lib/scene/math';
import { sound } from '@/lib/sound/sound';
import { Horizon } from '@/lib/toolbar/horizon';
import { firstOf, placesOf, type Chapter } from '@/lib/toolbar/places';
import CallButton from './CallButton';
import SoundSwitch from './SoundSwitch';

export interface ToolbarHandle {
  /** dove si è nel viaggio, anche a metà fra due tappe, le due tinte del momento se non sono quelle del sito, e di quanto gira in più la polvere */
  follow: (pos: number, tints?: readonly Vec3[], spin?: number) => void;
}

interface Props {
  chapters: Chapter[];
  /** la tappa in cui si è, contandole tutte in fila */
  active: number;
  handle?: Ref<ToolbarHandle>;
  /** il foglio della call si presenta una volta, all'arrivo */
  hello?: boolean;
  /** sopra c'è una finestra: il pianeta sta fermo e giù */
  covered?: boolean;
  onGo: (i: number) => void;
  /** il cursore sta sul nome di una tappa: ci si affaccia. Null quando se ne va */
  onPeek?: (i: number | null) => void;
  /** il pianeta trascinato: a che tappa si è, anche a metà fra due. Null quando si ferma. Senza, gira ma la pagina resta dov'è */
  onScrub?: (pos: number | null) => void;
  onCall: () => void;
}

/**
 * La barra in fondo allo schermo, la stessa in ogni pagina e sopra le schede dei progetti: l'orizzonte di un pianeta di polvere
 * (lib/toolbar/horizon.ts). A sinistra il suono, a destra «Prenota una call», in mezzo il nome della tappa in cui si è.
 * Il pianeta è una tela, quindi gli stessi nomi stanno anche in un elenco vero, che non si vede ma c'è: Tab passa da un capitolo
 * all'altro, le frecce da una tappa all'altra, e il pianeta sale e porta allo zenit quella su cui si è.
 */
export default function Toolbar({ chapters, active, handle, hello, covered, onGo, onPeek, onScrub, onCall }: Props) {
  const nav = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const hit = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const planet = useRef<Horizon | null>(null);
  const places = useMemo(() => placesOf(chapters), [chapters]);
  const first = useMemo(() => firstOf(chapters, places), [chapters, places]);
  const open = places.find((p) => p.stop === active)?.chapter ?? 0;
  // il pianeta vive fra un disegno di React e l'altro: legge sempre le azioni del momento
  const act = useRef({ onGo, onPeek, onScrub });
  act.current = { onGo, onPeek, onScrub };
  const still = useRef(covered);
  still.current = covered;

  useImperativeHandle(handle, () => ({ follow: (...at) => planet.current?.follow(...at) }), []);

  useEffect(() => {
    const bar = nav.current, cv = canvas.current, zone = hit.current;
    if (!bar || !cv || !zone) return undefined;
    const p = new Horizon(cv, zone, places, chapters.map((c) => c.label), {
      // una pagina a sé si apre dal suo link vero, con i tasti premuti: così può andare in un'altra scheda
      pick: (place, e) => {
        if (place.stop >= 0) act.current.onGo(place.stop);
        else list.current?.querySelector(`a[data-k="${places.indexOf(place)}"]`)?.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true, metaKey: e.metaKey, ctrlKey: e.ctrlKey, shiftKey: e.shiftKey }));
      },
      scrub: (pos) => act.current.onScrub?.(pos),
      land: (stop) => { act.current.onScrub?.(null); act.current.onGo(stop); },
      point: (place, x) => {
        act.current.onPeek?.(place && place.stop >= 0 ? place.stop : null);
        if (place) sound.pluck(x, 0.25);
      },
      hear: () => sound.hear()?.v ?? 0,
    });
    planet.current = p;
    const fit = () => {
      const [snd, call] = ['.bar-snd span', '.bar-call'].map((s) => bar.querySelector(s)!.getBoundingClientRect());
      // la barra può essere scesa sotto lo schermo: le altezze si contano dal suo fondo, non da quello della pagina
      const foot = bar.getBoundingClientRect().bottom;
      p.size(bar.clientWidth, innerHeight, { x: snd.right, h: foot - snd.top }, { x: call.left, h: foot - call.top });
    };
    // il foglio della call si allarga quando arriva la data
    const see = new ResizeObserver(fit);
    for (const el of bar.querySelectorAll('.bar-snd,.bar-call')) see.observe(el);
    see.observe(bar);
    addEventListener('resize', fit);
    let alive = true;
    void document.fonts.load('700 20px MC').finally(() => { if (alive) { p.fonts(); fit(); } });
    let raf = 0, last = performance.now();
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      if (!still.current || !p.low) p.frame(dt, now / 1000);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      see.disconnect();
      removeEventListener('resize', fit);
      p.dispose();
      planet.current = null;
    };
  }, [chapters, places]);

  useEffect(() => { if (planet.current) planet.current.scrubs = !!onScrub; });
  useEffect(() => { if (covered) planet.current?.close(); }, [covered]);

  /** Le frecce passano da un nome all'altro nell'ordine in cui stanno sul pianeta. */
  const keys = (e: KeyboardEvent<HTMLUListElement>) => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!d) return;
    const all = [...e.currentTarget.querySelectorAll<HTMLElement>('a,button')];
    e.preventDefault();
    // dentro la scheda di un progetto le frecce cambiano progetto: qui no
    e.stopPropagation();
    all[all.indexOf(e.target as HTMLElement) + d]?.focus();
  };
  const focus = (e: FocusEvent<HTMLElement>) => {
    const { k, tag } = e.currentTarget.dataset;
    if (e.currentTarget.matches(':focus-visible')) planet.current?.focus(Number(k), !!tag);
  };
  const blur = () => planet.current?.focus(null);
  const go = (stop: number) => (e: MouseEvent) => {
    // scelto con la tastiera il pianeta si abbassa: sotto c'è la sezione appena raggiunta
    if (!e.detail) planet.current?.chosen();
    onGo(stop);
  };

  return (
    <nav ref={nav} className="bar t-ui" aria-label="Menu e percorso" data-nohold>
      <canvas ref={canvas} className="hz" aria-hidden="true" />
      <div ref={hit} className="hz-hit" aria-hidden="true" />
      <SoundSwitch />
      <ul ref={list} className="hz-list" onKeyDown={keys}>
        {chapters.map((ch, c) => {
          const lone = ch.stops.length < 2;
          const props = { 'data-k': first[c], 'data-tag': 1, 'aria-current': c === open ? (lone ? 'step' as const : 'true' as const) : undefined, onFocus: focus, onBlur: blur };
          return (
            <li key={ch.label}>
              {ch.href ? <a href={ch.href} {...props}>{ch.label}</a> : <button type="button" {...props} onClick={go(places[first[c]].stop)}>{ch.label}</button>}
              {!lone && (
                <ul>
                  {ch.stops.map((s, i) => {
                    const { stop } = places[first[c] + i];
                    return (
                      <li key={s.name}>
                        <button type="button" tabIndex={-1} data-k={first[c] + i} aria-current={stop === active ? 'step' : undefined} onFocus={focus} onBlur={blur} onClick={go(stop)}>{s.short === s.name ? s.name : `${s.short}: ${s.name}`}</button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
      <CallButton hello={hello} onClick={onCall} />
    </nav>
  );
}
