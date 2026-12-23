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
  /** dov'è la grafica dentro la foto (sinistra, alto, destra, basso, 0–1): si inquadra intera fra il menu e il nome, e focus non conta */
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

export const SHOTS: Record<string, Shots> = {
  // la copertina dell'edizione 2026, nei due formati della campagna, con più fondo sotto per il nome e la barra
  'life-design-festival': {
    wide: { ...own('life-copertina-wide', 2522, 1870, [1600, 2522]), focus: [0.5, 0.5], whole: true, named: true },
    tall: { ...own('life-copertina-tall', 1080, 1920, [1080]), focus: [0.5, 0.2], whole: true, zoom: 0.95, named: true },
  },
  // i manifesti per strada, con il muro più largo dell'originale: così stanno interi sotto il menu anche su uno schermo basso.
  // Sul telefono il muro prosegue in basso, così il nome non copre il manifesto
  'potenza-basilicata-pride': {
    wide: { ...own('pride-manifesti-wide', 3640, 1780, [1900, 3640]), focus: [0.5, 0.5], art: [0.4865, 0.1294, 0.944, 0.6067], light: true, named: true },
    tall: { ...own('pride-manifesti-tall', 880, 1676, [880]), focus: [0.5, 0.3], light: true, named: true },
  },
  'nucleo-sonoro': {
    wide: { ...own('nucleo-manifesti-wide', 4320, 2490, [2300, 4320]), focus: [0.5, 0.5], art: [0.2361, 0.244, 0.7639, 0.6596], named: true },
    tall: { url: cdn('be03f0e442efb6db618fae15050e7089ff02d821-2174x3866.jpg'), focus: [0.5, 1], shade: 0.15, zoom: 1.06, named: true },
  },
  // il sito dell'etichetta, con le copertine dei dischi, e sul telefono il suo profilo Instagram
  'basic-records': {
    wide: { ...own('basic-sito-wide', 3600, 2600, [1800, 3600]), focus: [0.5, 0.5], art: [0.2153, 0.1538, 0.7847, 0.6342], whole: true, named: true },
    tall: { ...own('basic-feed-tall', 1240, 2300, [1240]), focus: [0.5, 0.5], art: [0.254, 0.089, 0.744, 0.715], named: true },
  },
  'dido-adv': {
    wide: { ...own('dido-adv-wide', 3456, 2592, [1600, 2400, 2880, 3456]), focus: [0.5, 0.5], shade: 0.1, named: true },
    tall: { ...own('dido-adv-tall', 1800, 2903, [1000, 1800]), focus: [0.5, 0.5], shade: 0.1, named: true },
  },
  // la costruzione del monogramma, con i suoi punti e le sue maniglie
  magnolia: { wide: MAGNOLIA, tall: MAGNOLIA },
};
