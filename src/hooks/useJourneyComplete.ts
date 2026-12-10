import { useEffect, useState } from 'react';
import { isJourneyComplete, onVisitedChange, readVisited } from '@/lib/journey';

/**
 * True quando il visitatore ha toccato tutte le tappe del viaggio.
 *
 * Si legge lo stato iniziale da sessionStorage (chi ricarica la pagina non
 * perde il premio) e poi si ascoltano le tappe nuove: la tappa finale si
 * accende proprio mentre si arriva ai contatti, quindi il premio deve
 * comparire in quel momento e non al prossimo render casuale.
 */
export function useJourneyComplete(): boolean {
  const [complete, setComplete] = useState(() => isJourneyComplete(readVisited()));
  useEffect(() => onVisitedChange((next) => setComplete(isJourneyComplete(next))), []);
  return complete;
}
