/**
 * URL di prenotazione della call. Placeholder temporaneo: finché non risolve a
 * un link reale (`[!...]` o stringa vuota) `CALL_READY` resta false e la CTA
 * corrispondente si mostra disabilitata, evitando redirect verso una pagina
 * marcata `[LINK_CALL]`.
 */
export const CALL_URL = '[LINK_CALL]';

/** True quando CALL_URL punta a un link reale, usato per mostrare/abilitare la CTA. */
export const CALL_READY = !CALL_URL.startsWith('[');
