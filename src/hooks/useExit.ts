import { useEffect, useState } from 'react';

/**
 * Tiene in pagina una finestra per il tempo della sua uscita. React la toglierebbe nell'istante in cui si chiude:
 * era quello lo strappo. Restituisce l'ultimo valore aperto e se sta uscendo.
 */
export const useExit = <T,>(value: T | null, ms: number): { shown: T | null; leaving: boolean } => {
  const [last, setLast] = useState<T | null>(value);
  useEffect(() => {
    if (value !== null) { setLast(value); return undefined; }
    const id = window.setTimeout(() => setLast(null), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return { shown: value ?? last, leaving: value === null && last !== null };
};
