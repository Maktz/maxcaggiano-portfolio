import { useEffect, useState } from 'react';

const here = new Set<string>();
/** Scarica una copertina e la decodifica. Pesano pochi kB, ma dietro ai video dei lavori aspetterebbero anche due secondi: passano davanti. */
const bring = async (src: string): Promise<void> => {
  if (here.has(src)) return;
  const im = new Image();
  im.fetchPriority = 'high';
  im.src = src;
  try { await im.decode(); here.add(src); } catch { /* senza rete resta quella di prima */ }
};

/**
 * La copertina da mostrare. Cambia quando quella nuova è arrivata intera: caricandola nel posto si vedrebbe comparire
 * a strisce, dall'alto. Intanto si prepara `after`, la prossima che servirà.
 */
export const useCover = (src: string | undefined, after?: string): string | undefined => {
  const [shown, setShown] = useState(src);
  useEffect(() => {
    if (!src) return undefined;
    let live = true;
    void bring(src).then(() => {
      if (!live) return;
      setShown(src);
      if (after) void bring(after);
    });
    return () => { live = false; };
  }, [src, after]);
  return shown;
};
