import { createContext, useContext } from 'react';
import type Lenis from 'lenis';
import type { MotionValue } from 'framer-motion';

export interface SmoothScrollContextValue {
  lenis: Lenis;
  scrollY: MotionValue<number>;
  // Sottoscrizione al frame condiviso: il canvas fisso renderizza una sola
  // volta per frame, dopo che Lenis ha già aggiornato le MotionValue.
  subscribeFrame: (callback: (time: number) => void) => () => void;
}

export const SmoothScrollContext = createContext<SmoothScrollContextValue | null>(null);

export function useSmoothScroll() {
  const context = useContext(SmoothScrollContext);
  if (!context) {
    throw new Error('useSmoothScroll deve essere usato dentro <SmoothScrollProvider>');
  }
  return context;
}
