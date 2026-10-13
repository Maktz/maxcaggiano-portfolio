/**
 * IL COPY DI «CHI SONO».
 *
 * Vive in un file suo, come `projects.ts`, per un motivo pratico: la scheda
 * missione è una lista di righe chiave/valore, e tenere l'array dentro il
 * componente significherebbe che la griglia, le chiavi e i valori possono
 * crescere senza che nessuno li legga come un blocco. Il testo è l'unica cosa
 * che qui non è token.
 */

/** Le righe della «scheda missione», nell'ordine in cui sono mostrate. */
export interface MissionRow {
  key: string;
  value: string;
}

export const MISSION_LABEL = '[IDENTIFICATIVO PILOTA]';
export const MISSION_HEADLINE = 'Progetto universi tra pixel e inchiostro';

export const MISSION_PARAGRAPHS = [
  "Sono Max, creative director e brand designer. Prendo un marchio e gli costruisco attorno un mondo: identità, motion, suono. Tutto coerente, tutto riconoscibile.",
  "Vengo dall'audio. A Potenza faccio parte di ADA.lab: sala di registrazione, sala prove, studio di mix & mastering. Lì ho imparato che un'identità si sente prima ancora di vedersi: ritmo, calore, dettagli analogici che restano addosso. Oggi unisco le due metà in un unico flusso, con un solo interlocutore.",
] as const;

/** L'etichetta in alto alla scheda: una sola scheda, quindi un solo numero. */
export const MISSION_CARD_LABEL = '[SCHEDA 01 / 01]';

export const MISSION_ROWS: MissionRow[] = [
  { key: 'RUOLO', value: 'Creative direction & Brand design' },
  { key: 'BASE', value: 'Milano / Potenza' },
  {
    key: 'DISCIPLINE',
    value: 'Brand identity · Motion design · Audio production · Mix & mastering',
  },
];

// LA NUBE DI OORT NON HA COORDINE PROPRI: e' uno sferoide attorno al Sole
// (2.000-200.000 AU, Wikipedia). Il numero che la rappresenta e' l'apice
// solare (RA 18h03m50.9s, Dec +30d39'36, Wikipedia Solar apex): la direzione
// in cui il Sistema Solare vola verso Ercole, la prora della nube nel suo
// viaggio galattico. E' la meta della discesa nella nebulosa e l'indirizzo
// della base, che in pagina si chiama Iperuranio.
export const OORT_RA = 270.9621;
export const OORT_DEC = 30.66;

/** L'etichetta HUD della sezione, in basso a sinistra. */
export const COORD_IPERURANIO = `[IPERURANIO - ${OORT_RA.toFixed(4)}, ${OORT_DEC.toFixed(4)}]`;
