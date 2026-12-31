// I reel dei lavori sul telefono: come si monta ciascuno. Si parte sempre dalla copertina (stage.ts), poi i tagli
// qui sotto, e si ricomincia. Un progetto che non c'è si monta da solo con le immagini verticali della sua galleria.

export interface Cut {
  /** il file su Sanity, le prime cifre del suo nome: aprendo la scheda è l'immagine che resta davanti */
  id: string;
  /** il pezzo verticale di un video, in public/reel. Si taglia con scripts/video-light.swift, che accetta il secondo da cui partire */
  clip?: string;
  /** larghezza/altezza del pezzo, se non è 9:16 */
  ratio?: number;
  /** quanto dura, in millisecondi. Corti: in un feed chi non vede muoversi niente entro un secondo passa al prossimo */
  ms?: number;
  /** il punto da tenere in vista quando lo schermo ritaglia, 0–1 da sinistra e dall'alto */
  focus?: [number, number];
  /** una grafica da vedere intera: il colore del suo fondo, che si allunga fino ai bordi, e quanto è larga rispetto allo schermo */
  flat?: { color: string; width?: number };
  /** quanto si alza, in altezze dello schermo. 0 per una grafica che comincia in cima: alzata perderebbe la prima riga */
  lift?: number;
}

export const REELS: Record<string, Cut[]> = {
  'life-design-festival': [
    { id: 'c1b56832', clip: 'life-flow', ms: 2300 },
    { id: 'dbcc7d97', clip: 'life-echo', ms: 1900 },
    // niente manifesti pieni di testo qui: il nome del festival va su due righe e ci finirebbe sopra
    { id: 'ce09505d', ms: 1000, lift: 0 },
    { id: '6a80f7c0', clip: 'life-link', ratio: 0.8, ms: 1500 },
    { id: '31fb74ae', clip: 'life-potenza', ms: 2200 },
  ],
  // il logo, il corteo, poi due artiste: prima il post che le annuncia, subito dopo il loro live
  'potenza-basilicata-pride': [
    { id: 'f9401366', clip: 'pride-torre', ms: 3000 },
    { id: '1ad1b5a4', clip: 'pride-striscione', ms: 2000 },
    { id: '9b4008c4', clip: 'pride-soul', ratio: 0.7484, ms: 1300, flat: { color: '#138D42' } },
    { id: 'b6ab9b15', clip: 'pride-soul-live', ms: 2000 },
    { id: '85a0245c', clip: 'pride-gama', ratio: 0.7484, ms: 1300, flat: { color: '#FBC502' } },
    { id: 'ba6a5937', clip: 'pride-gama-live', ms: 2000 },
    { id: '7edf3188', clip: 'pride-piazza', ms: 2200 },
  ],
  'nucleo-sonoro': [
    { id: 'be03f0e4', ms: 1000 },
    { id: 'dd005c2b', ms: 1000 },
    { id: 'a7abf219', ms: 1000, flat: { color: '#EFE8DE' } },
    { id: 'bd8ef165', ms: 1000 },
  ],
  'basic-records': [
    { id: 'c1f8fa77', clip: 'basic-lucus', ms: 2200 },
    { id: 'e4fcda38', clip: 'basic-falling-stars', ms: 2200 },
    { id: 'dcf7370a', clip: 'basic-luciano', ratio: 0.8353, ms: 1800, flat: { color: '#0A0416' }, lift: 0.055 },
    { id: '35e58912', clip: 'basic-techlodic', ms: 1900 },
    { id: '082c3385', ms: 1000 },
  ],
  // il telefono e il viso partono sotto la riga del nome e di «Prenota una call», che lì sopra non si leggerebbero
  'dido-adv': [
    { id: '204e36fe', ms: 1000, lift: 0.03 },
    { id: '9564b2d4', ms: 1000, focus: [0.76, 0.5], lift: 0 },
    { id: '597ca7e7', ms: 1000 },
    { id: '04121c77', ms: 1000 },
  ],
  magnolia: [
    { id: '276d4e2f', ms: 1000, focus: [0.45, 0.5] },
    { id: 'a0338c52', ms: 1000, focus: [0.2, 0.5], lift: 0 },
    { id: '09620dfd', ms: 1000 },
  ],
};
