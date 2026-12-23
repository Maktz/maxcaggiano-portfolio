// Le foto a tutto schermo dei lavori. Su Sanity ogni progetto ha i suoi campi ("Immagine a tutto schermo"):
// se sono compilati vincono loro. Queste sono le scelte di partenza, prese dalle gallerie dei progetti o,
// dove la galleria non aveva abbastanza pixel, dagli originali di Max. Restano finché il campo è vuoto. Un progetto che non è qui usa la prima immagine della sua galleria.

export interface Shot {
  url: string;
  /** le larghezze già pronte, per una foto del repository: nell'indirizzo c'è la misura della più grande */
  widths?: number[];
  /** il punto da tenere in vista quando la foto si ritaglia: 0–1 da sinistra e dall'alto */
  focus: [number, number];
  /** quanto scurire una foto molto chiara dove passa il testo, 0–1 */
  shade?: number;
  /** meno di 1: la foto non riempie lo schermo e il suo bordo, a tinta unita, si allunga fino ai lati. Più di 1: un po' più da vicino */
  zoom?: number;
  /** una grafica, non una foto: si vede tutta e il suo fondo, a tinta unita, si allunga fino ai bordi. zoom conta da qui */
  whole?: boolean;
  /** dov'è la grafica dentro la foto (sinistra, alto, destra, basso, 0–1): si inquadra intera al centro dello schermo, con aria attorno, e focus non conta */
  art?: [number, number, number, number];
  /** i testi sopra: chiari se è vero. Serve dove la foto ha chiari e scuri insieme, e la misura automatica sbaglia */
  light?: boolean;
  /** il lavoro si presenta da solo: sotto c'è il nome, piccolo come una didascalia, non un marchio grande che lo copre */
  named?: boolean;
}

/** Una foto per gli schermi larghi e una per il telefono, che possono essere la stessa. */
export interface Shots { wide: Shot; tall: Shot }

const cdn = (file: string) => `https://cdn.sanity.io/images/iu3awpfi/production/${file}`;

/** Una foto dagli originali di Max, già ritagliata: `public/foto/nome-larghezza.webp`, in più larghezze. */
const own = (name: string, w: number, h: number, widths: number[]) => ({ url: `/foto/${name}-${w}x${h}.webp`, widths });

const MAGNOLIA: Shot = {
  url: cdn('1c0d056407fc86fcabfb7ec40cebdbc0d7e06d24-4000x4000.jpg'), focus: [0.5, 0.5], art: [0.2145, 0.3225, 0.802, 0.6905], whole: true, named: true,
};

// l'insegna, dentro un muro che si perde nel buio: il bordo è a tinta unita e si allunga su ogni schermo
const DIDO: Shot = {
  ...own('dido-insegna-wide', 3300, 2490, [1700, 3300]), focus: [0.5, 0.5], art: [0.405, 0.2218, 0.7202, 0.7515], whole: true, named: true,
};

export const SHOTS: Record<string, Shots> = {
  // la copertina dell'edizione 2026, nei due formati della campagna, con più fondo sotto per il nome e la barra
  'life-design-festival': {
    wide: { ...own('life-copertina-wide', 2522, 1870, [1600, 2522]), focus: [0.5, 0.5], art: [0.084, 0.115, 0.911, 0.745], whole: true, named: true },
    tall: { ...own('life-copertina-tall', 1080, 1920, [1080]), focus: [0.5, 0.5], art: [0.082, 0.158, 0.916, 0.77], whole: true, named: true },
  },
  // i manifesti per strada, con il muro più grande dell'originale: così stanno interi al centro, con aria sopra e sotto.
  // Sul telefono un manifesto al centro e i vicini ai lati
  'potenza-basilicata-pride': {
    wide: { ...own('pride-manifesti-wide', 3640, 1580, [1900, 3640]), focus: [0.5, 0.5], art: [0.4865, 0.2342, 0.944, 0.7722], light: true, named: true },
    tall: { ...own('pride-manifesti-tall', 1020, 2230, [1020]), focus: [0.5, 0.5], art: [0.2, 0.234, 0.8, 0.611], light: true, named: true },
  },
  // sul telefono il manifesto centrale dello stesso muro
  'nucleo-sonoro': {
    wide: { ...own('nucleo-manifesti-wide', 4320, 2250, [2300, 4320]), focus: [0.5, 0.5], art: [0.2361, 0.27, 0.7639, 0.73], named: true },
    tall: { ...own('nucleo-manifesti-tall', 1500, 2775, [1500]), focus: [0.5, 0.5], art: [0.2467, 0.2189, 0.7536, 0.5919], named: true },
  },
  // Synapse fra gli eventi popolari di Resident Advisor. Attorno il metallo si perde nel buio, a tinta unita
  'basic-records': {
    wide: { ...own('basic-ra-wide', 4100, 2480, [2000, 4100]), focus: [0.5, 0.5], art: [0.3167, 0.2587, 0.6486, 0.7465], whole: true, named: true },
    tall: { ...own('basic-ra-tall', 1500, 2860, [1500]), focus: [0.5, 0.5], art: [0.185, 0.19, 0.83, 0.655], named: true },
  },
  'dido-adv': { wide: DIDO, tall: DIDO },
  // la costruzione del monogramma, con i suoi punti e le sue maniglie
  magnolia: { wide: MAGNOLIA, tall: MAGNOLIA },
};
