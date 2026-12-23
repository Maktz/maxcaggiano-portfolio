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
  /** meno di 1: la foto non riempie lo schermo e il suo bordo, a tinta unita, si allunga fino ai lati */
  zoom?: number;
  /** il marchio si vede già nella foto: sotto c'è il nome, non un secondo marchio */
  named?: boolean;
}

/** Una foto per gli schermi larghi e una per il telefono, che possono essere la stessa. */
export interface Shots { wide: Shot; tall: Shot }

const cdn = (file: string) => `https://cdn.sanity.io/images/iu3awpfi/production/${file}`;

/** Una foto dagli originali di Max, già ritagliata: `public/foto/nome-larghezza.webp`, in più larghezze. */
const own = (name: string, w: number, h: number, widths: number[]) => ({ url: `/foto/${name}-${w}x${h}.webp`, widths });

export const SHOTS: Record<string, Shots> = {
  // la forma del tema Echo, l'identità del festival prima delle sue foto: da vicino sugli schermi larghi, intera sul telefono
  'life-design-festival': {
    wide: { url: cdn('9269c06f5c8c2c05f66196e78af21a493be6a821-8704x15472.jpg'), focus: [0.5, 0.37], shade: 0.1 },
    tall: { url: cdn('9269c06f5c8c2c05f66196e78af21a493be6a821-8704x15472.jpg'), focus: [0.5, 0.42], shade: 0.12 },
  },
  'potenza-basilicata-pride': {
    wide: { url: cdn('8bb4522bc83fac4fccbf6bb737e7cbc84c702a7d-5184x3456.jpg'), focus: [0.5, 0.4] },
    tall: { url: cdn('8bb4522bc83fac4fccbf6bb737e7cbc84c702a7d-5184x3456.jpg'), focus: [0.38, 0.45] },
  },
  'nucleo-sonoro': {
    wide: { url: cdn('7b85e30e1e4f445d8b85717e1557b21145c71390-8064x6048.jpg'), focus: [0.5, 0.5] },
    tall: { url: cdn('7b85e30e1e4f445d8b85717e1557b21145c71390-8064x6048.jpg'), focus: [0.52, 0.5] },
  },
  // la copertina di Voyageur, di Anku's Journey, senza titolo e marchio: qui c'è già quello dell'etichetta
  'basic-records': {
    wide: { ...own('basic-voyageur-wide', 3456, 2304, [1600, 2400, 2880, 3456]), focus: [0.5, 0.06], shade: 0.12 },
    tall: { ...own('basic-voyageur-tall', 1400, 2683, [1000, 1400]), focus: [0.5, 0.2], shade: 0.14 },
  },
  'dido-adv': {
    wide: { ...own('dido-adv-wide', 3456, 2592, [1600, 2400, 2880, 3456]), focus: [0.5, 0.5], shade: 0.1, named: true },
    tall: { ...own('dido-adv-tall', 1800, 2903, [1000, 1800]), focus: [0.5, 0.5], shade: 0.1, named: true },
  },
  magnolia: {
    wide: { url: cdn('9f90b4675bf952e13aa450ce8df2673b58e31f4c-3000x2000.png'), focus: [0.5, 0.35] },
    tall: { url: cdn('1c0d056407fc86fcabfb7ec40cebdbc0d7e06d24-4000x4000.jpg'), focus: [0.5, 0.3], zoom: 0.53, named: true },
  },
};
