// I reel dei lavori sul telefono: come si monta ciascuno. Si parte sempre dalla copertina (stage.ts), poi i tagli
// qui sotto, e si ricomincia. Un progetto che non c'è si monta da solo con le immagini verticali della sua galleria.

export interface Cut {
  /** il file su Sanity, le prime cifre del suo nome: aprendo la scheda è l'immagine che resta davanti */
  id: string;
  /** il pezzo verticale di un video, in public/reel. Si taglia con scripts/video-light.swift, che accetta il secondo da cui partire */
  clip?: string;
  /** larghezza/altezza del pezzo, se non è 9:16 */
  ratio?: number;
  /** quanto dura, in millisecondi */
  ms?: number;
  /** il punto da tenere in vista quando lo schermo ritaglia, 0–1 da sinistra e dall'alto */
  focus?: [number, number];
  /** una grafica da vedere intera: il colore del suo fondo, che si allunga fino ai bordi, e quanto è larga rispetto allo schermo */
  flat?: { color: string; width?: number };
}

export const REELS: Record<string, Cut[]> = {
  'life-design-festival': [
    { id: 'c1b56832', clip: 'life-flow', ms: 4200 },
    { id: 'dbcc7d97', clip: 'life-echo', ms: 3400 },
    { id: '6ef900e5', ms: 1700, focus: [0.36, 0.5] },
    { id: '6a80f7c0', clip: 'life-link', ratio: 0.8, ms: 2800 },
    { id: '31fb74ae', clip: 'life-potenza', ms: 4000 },
  ],
  'potenza-basilicata-pride': [
    { id: 'f9401366', clip: 'pride-torre', ms: 4600 },
    { id: '1af08525', clip: 'pride-striscione', ms: 3300, focus: [0.4, 0.5] },
    { id: '1298c93e', clip: 'pride-manifesto', ms: 3200 },
    { id: '85a0245c', clip: 'pride-gama', ratio: 0.7484, ms: 2800 },
    { id: '5de3d193', clip: 'pride-piazza', ms: 4000 },
  ],
  'nucleo-sonoro': [
    { id: 'be03f0e4', ms: 1900 },
    { id: 'dd005c2b', ms: 1900 },
    { id: 'ea00425a', ms: 2400 },
    { id: 'bd8ef165', ms: 1700 },
  ],
  'basic-records': [
    { id: 'c1f8fa77', clip: 'basic-lucus', ms: 4000 },
    { id: 'e4fcda38', clip: 'basic-falling-stars', ms: 4000 },
    { id: 'dcf7370a', clip: 'basic-luciano', ratio: 0.8353, ms: 3200 },
    { id: '35e58912', clip: 'basic-techlodic', ms: 3400 },
    { id: '082c3385', ms: 1800 },
  ],
  'dido-adv': [
    { id: '204e36fe', ms: 2200 },
    { id: '9564b2d4', ms: 1900 },
    { id: '597ca7e7', ms: 1900 },
    { id: '04121c77', ms: 1900 },
  ],
  magnolia: [
    { id: '276d4e2f', ms: 1900, focus: [0.45, 0.5] },
    { id: 'a0338c52', ms: 2200, focus: [0.2, 0.5] },
    { id: '09620dfd', ms: 1900 },
  ],
};
