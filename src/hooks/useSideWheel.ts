import { useEffect, useRef, type RefObject } from 'react';
import { SideReader } from '@/lib/scene/gestures';

/**
 * Sfogliare col trackpad: un gesto di lato, una pagina. Il gesto si ferma qui, altrimenti lo prende lo scroll morbido
 * della scheda, che ne legge solo la parte verticale: il testo scendeva e la pagina restava ferma.
 */
export function useSideWheel(ref: RefObject<HTMLElement>, turn: (d: number) => void) {
  const latest = useRef(turn);
  latest.current = turn;
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const reader = new SideReader();
    const onWheel = (e: WheelEvent) => {
      // con ctrl la rotella è lo zoom del browser
      if (e.ctrlKey) return;
      const d = reader.read(e);
      if (d === null) return;
      e.preventDefault();
      e.stopPropagation();
      if (d) latest.current(d);
    };
    // non passivo: senza preventDefault il gesto di lato torna alla pagina precedente del browser
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [ref]);
}
