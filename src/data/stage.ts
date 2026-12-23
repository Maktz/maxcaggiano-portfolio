// Le foto a tutto schermo dei lavori. Su Sanity ogni progetto ha i suoi campi ("Immagine a tutto schermo"):
// se sono compilati vincono loro. Queste sono le scelte di partenza, prese dalle gallerie dei progetti,
// e restano finché il campo è vuoto. Un progetto che non è qui usa la prima immagine della sua galleria.

export interface Shot {
  url: string;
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

export const SHOTS: Record<string, Shots> = {
  'life-design-festival': {
    wide: { url: cdn('fbc31c0e441508a9ebc5700593be7a975b1658de-2000x1334.jpg'), focus: [0.5, 0.5], shade: 0.12 },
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
  'basic-records': {
    wide: { url: cdn('43873785ed37110a9c1a591bfad80cdc9ffdaf09-2400x1700.jpg'), focus: [0.5, 0.45], shade: 0.05 },
    tall: { url: cdn('43873785ed37110a9c1a591bfad80cdc9ffdaf09-2400x1700.jpg'), focus: [0.5, 0.5], shade: 0.05 },
  },
  'dido-adv': {
    wide: { url: cdn('903f6f8f65610fe8a288131b1c47572a317ca883-1023x582.png'), focus: [0, 0.5], shade: 0.1, named: true },
    tall: { url: cdn('caf9e4350831396223b4a627de60f4cf786671f9-1920x1080.jpg'), focus: [0.5, 0], zoom: 0.74, named: true },
  },
  magnolia: {
    wide: { url: cdn('9f90b4675bf952e13aa450ce8df2673b58e31f4c-3000x2000.png'), focus: [0.5, 0.35] },
    tall: { url: cdn('1c0d056407fc86fcabfb7ec40cebdbc0d7e06d24-4000x4000.jpg'), focus: [0.5, 0.3], zoom: 0.53, named: true },
  },
};
