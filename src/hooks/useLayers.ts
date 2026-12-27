import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { slugIn } from '@/lib/projectPath';

/**
 * Cosa sta aperto sopra la scena, letto dalla cronologia del browser: la scheda di un progetto (nell'indirizzo),
 * la lettera, il calendario delle call, il pannello per condividere, una grafica in grande. Ogni apertura è un passo della cronologia, quindi il tasto Indietro
 * e il gesto del telefono chiudono l'ultima cosa aperta invece di far uscire dal sito.
 */
interface Mark {
  /** segna i passi creati dal sito: solo quelli si possono annullare con history.back() */
  layer?: 'sheet' | 'letter' | 'call' | 'view' | 'share';
  /** l'elemento della sfera aperto in grande */
  item?: number;
  /** la grafica di processo aperta in grande */
  tag?: string;
  /** il lavoro da condividere */
  of?: string;
}

export interface Layers {
  slug: string | null;
  letter: boolean;
  call: boolean;
  item: number | null;
  tag: string | null;
  share: string | null;
}

const mark = (): Mark => (history.state as Mark | null) ?? {};
const read = (): Layers => {
  const m = mark();
  return { slug: slugIn(location.pathname), letter: m.layer === 'letter', call: m.layer === 'call', item: m.item ?? null, tag: m.tag ?? null, share: m.layer === 'share' ? m.of ?? null : null };
};

export const useLayers = () => {
  const [layers, setLayers] = useState<Layers>(read);
  // history.back() risponde dopo un attimo: due clic svelti su Chiudi non devono fare due passi indietro
  const leaving = useRef(false);

  useEffect(() => {
    const onPop = () => {
      leaving.current = false;
      setLayers(read());
    };
    addEventListener('popstate', onPop);
    return () => removeEventListener('popstate', onPop);
  }, []);

  const push = useCallback((m: Mark, path?: string) => {
    history.pushState(m, '', path);
    setLayers(read());
  }, []);

  /** Cambia quello che è aperto senza un passo in più: da un progetto al successivo, da una grafica all'altra. */
  const swap = useCallback((m: Mark | null, path?: string) => {
    history.replaceState(m ? { ...mark(), ...m } : history.state, '', path);
    setLayers(read());
  }, []);

  /** Chiude l'ultima cosa aperta. Chi è arrivato da un link diretto non ha un passo da annullare: va all'apertura. */
  const back = useCallback(() => {
    if (leaving.current) return;
    if (mark().layer) {
      leaving.current = true;
      history.back();
    } else {
      history.replaceState(null, '', '/');
      setLayers(read());
    }
  }, []);

  return useMemo(() => ({ layers, push, swap, back }), [layers, push, swap, back]);
};
