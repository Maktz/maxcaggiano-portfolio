// IL VIAGGIO: le tappe della barra a destra e la loro memoria.
//
// Il sito e' gia' un viaggio (Milano/Potenza → Via Lattea → Iperuranio →
// Pianeta Terra → Trasmissione): la telemetria lo racconta in numeri, ma il
// visitatore non sapeva mai DOVE fosse rispetto alla fine. La barra rende
// visibile il percorso, e le tappe visitate restano accese: e' il ciclo di
// gioco piu' piccolo possibile, "vedo cosa ho fatto e cosa manca".
//
// La logica e' qui e non nel componente perche' e' pura: dalla scena attiva
// (lo stesso indice di `stageIndexAt` in App e di `TITLES` nell'Header) alla
// tappa, e dall'insieme delle tappe visitate al "viaggio completato". Il
// componente si limita a disegnarla.

export interface JourneyStop {
  /** Chiave stabile, salvata in sessionStorage. */
  id: 'origine' | 'via-lattea' | 'iperuranio' | 'terra' | 'trasmissione';
  /** Etichetta di telemetria: stesso vocabolario delle coordinate. */
  label: string;
  /** La scena su cui il clic porta. */
  scene: 'hero' | 'nebula' | 'about' | 'works' | 'contact';
}

export const JOURNEY_STOPS: readonly JourneyStop[] = [
  { id: 'origine', label: 'MILANO · POTENZA', scene: 'hero' },
  { id: 'via-lattea', label: 'VIA LATTEA', scene: 'nebula' },
  { id: 'iperuranio', label: 'IPERURANIO', scene: 'about' },
  { id: 'terra', label: 'PIANETA TERRA', scene: 'works' },
  { id: 'trasmissione', label: 'TRASMISSIONE', scene: 'contact' },
];

/**
 * Dalla scena attiva (0 preloader … 6 contact) alla tappa.
 *
 * Lavori e Metodo sono la stessa tappa, PIANETA TERRA: e' il vocabolario che
 * la telemetria usa gia' per entrambe, e due tappe per due sezioni consecutive
 * della stessa "superficie" allungherebbero il viaggio senza dire nulla.
 * Il preloader non e' una tappa: e' la partenza, prima del viaggio.
 */
export const stopIndexForStage = (stage: number): number => {
  if (stage <= 1) return 0;
  if (stage === 2) return 1;
  if (stage === 3) return 2;
  if (stage <= 5) return 3;
  return 4;
};

/** Vero quando ogni tappa e' stata visitata almeno una volta. */
export const isJourneyComplete = (visited: ReadonlySet<string>): boolean =>
  JOURNEY_STOPS.every((stop) => visited.has(stop.id));

// MEMORIA DELLA SESSIONE.
//
// sessionStorage e non localStorage: il viaggio e' quello di questa visita.
// Chi torna domani riparte da capo, e il premio finale non diventa un codice
// permanente che si sblocca una volta per sempre. Ogni accesso e' protetto:
// in navigazione privata o con lo storage disabilitato la barra funziona lo
// stesso, solo senza memoria.
const STORAGE_KEY = 'mc-journey-visited';

let visited: Set<string> = new Set();
const listeners = new Set<(next: ReadonlySet<string>) => void>();

const load = () => {
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (raw) visited = new Set(JSON.parse(raw) as string[]);
  } catch {
    visited = new Set();
  }
};
if (typeof window !== 'undefined') load();

export const readVisited = (): ReadonlySet<string> => visited;

// IL SALTO NON REGALA TAPPE.
//
// Un salto (clic su una tappa o «salta il viaggio») attraversa le sezioni in
// mezzo, e senza questa guardia le accenderebbe tutte: il premio finale si
// otterrebbe con un clic. Mentre il salto e' in volo la marcatura e' sospesa;
// a fine corsa si segna solo la tappa d'arrivo.
let jumping = false;
export const setJumping = (value: boolean): void => {
  jumping = value;
};
export const isJumping = (): boolean => jumping;

export const markVisited = (id: JourneyStop['id']): void => {
  if (visited.has(id)) return;
  visited = new Set(visited).add(id);
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify([...visited]));
  } catch {
    // Nessuna memoria disponibile: la tappa vale solo per questa pagina.
  }
  listeners.forEach((listener) => listener(visited));
};

export const onVisitedChange = (listener: (next: ReadonlySet<string>) => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
