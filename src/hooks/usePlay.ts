import { useEffect, useRef, useState, type RefObject } from 'react';

/** Come va avanti da sola una pagina. */
export type Player =
  /** una schermata alla volta: `step(1)` va alla prossima, `step(0)` parte da qui */
  | { kind: 'steps'; step: (d: number) => void; jump: (i: number) => void }
  /** la pagina scorre piano, come i titoli di coda; `roll` riceve i secondi passati e dice se ce n'è ancora */
  | { kind: 'roll'; roll: (dt: number) => boolean; jump: (i: number) => void; ended: boolean };

interface Options {
  player: Player;
  active: number;
  /** quante tappe ci sono */
  count: number;
  /** quanto resta ferma la schermata in cui si è, in millisecondi */
  stay: number;
  /** c'è sopra qualcosa, o si sta scegliendo a mano: non si va avanti */
  off: boolean;
  nav: RefObject<HTMLElement>;
}

/** Il sito che si guarda senza toccare niente. Qualunque gesto sulla pagina lo mette in pausa: il comando torna a chi guarda. */
export const usePlay = ({ player, active, count, stay, off, nav }: Options) => {
  const [play, setPlay] = useState(false);
  const latest = useRef(player), again = useRef(false);
  latest.current = player;
  const steps = player.kind === 'steps', last = active === count - 1;
  const ended = player.kind === 'roll' ? player.ended : last;

  // la prossima schermata arriva quando si è avuto il tempo di guardare questa
  useEffect(() => {
    if (!play || !steps) return undefined;
    // ricominciando dalla fine la pagina ci mette un attimo ad arrivare in cima: intanto non è la fine
    if (last) { if (!again.current) setPlay(false); return undefined; }
    again.current = false;
    const id = window.setTimeout(() => { if (latest.current.kind === 'steps') latest.current.step(1); }, stay);
    return () => clearTimeout(id);
  }, [play, steps, active, last, stay]);

  useEffect(() => {
    if (!play || steps) return undefined;
    let raf = 0, was = performance.now();
    const tick = (t: number) => {
      const dt = Math.min(0.05, Math.max(0, (t - was) / 1000));
      was = t;
      if (latest.current.kind === 'roll' && latest.current.roll(dt)) raf = requestAnimationFrame(tick);
      else setPlay(false);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [play, steps]);

  useEffect(() => {
    if (!play) return undefined;
    const inside = (e: Event) => !!nav.current?.contains(e.target as Node);
    const roll = () => setPlay(false);
    const halt = (e: Event) => { if (!inside(e)) setPlay(false); };
    const key = (e: KeyboardEvent) => { if (/^(Arrow|Page|Home|End| )/.test(e.key) && !inside(e)) setPlay(false); };
    // la rotella scorre la pagina anche da sopra la barra
    addEventListener('wheel', roll, { capture: true, passive: true });
    addEventListener('pointerdown', halt, true);
    addEventListener('keydown', key, true);
    return () => {
      removeEventListener('wheel', roll, true);
      removeEventListener('pointerdown', halt, true);
      removeEventListener('keydown', key, true);
    };
  }, [play, nav]);
  useEffect(() => { if (off) setPlay(false); }, [off]);

  const toggle = () => {
    if (ended && !play) { again.current = true; player.jump(0); setPlay(true); return; }
    // premendo play all'inizio si parte: la prima schermata chi guarda l'ha già letta
    if (!play && player.kind === 'steps') player.step(active === 0 ? 1 : 0);
    setPlay(!play);
  };
  return { play, ended, toggle, stop: () => setPlay(false) };
};
