import type { StationTitle } from '@/lib/scene/engine';
import type { Project } from '@/data/projects';

// Testi della scena. I titoli delle stazioni sono spezzati a mano, per senso:
// `wide` per gli schermi orizzontali, `narrow` per il telefono.
// Tutti nel ruolo display: un solo stile per titolo, nessuna parola evidenziata.
export const STATIONS: StationTitle[] = [
  { id: 'hero', wide: ['Ogni brand merita', 'il suo universo.'], narrow: ['Ogni brand', 'merita il suo', 'universo.'], align: 'center' },
  { id: 'man', wide: ["Un'idea all'inizio", 'è polvere.'], narrow: ["Un'idea", "all'inizio", 'è polvere.'], align: 'center' },
  { id: 's0', wide: ['Mappo il', 'territorio.'], narrow: ['Mappo il', 'territorio.'], align: 'left' },
  { id: 's1', wide: ['Fisso la rotta.'], narrow: ['Fisso', 'la rotta.'], align: 'left' },
  { id: 's2', wide: ['Costruisco,', 'poi aggiustiamo.'], narrow: ['Costruisco,', 'poi', 'aggiustiamo.'], align: 'left' },
  { id: 's3', wide: ['Atterriamo', 'e misuriamo.'], narrow: ['Atterriamo', 'e misuriamo.'], align: 'left' },
  { id: 'about', wide: ['Due metà,', 'un solo flusso.'], narrow: ['Due metà,', 'un solo', 'flusso.'], align: 'left' },
  { id: 'contact', wide: ['Avvia un', 'progetto.'], narrow: ['Avvia un', 'progetto.'], align: 'left' },
];

export const METHOD_COPY: string[] = [
  "Studio settore, concorrenti e pubblico prima di toccare un pixel. Capire dove si trova il tuo brand e dove c'è spazio libero.",
  'Definiamo cosa deve ottenere il progetto e in quali punti il brand incontra le persone: sito, social, packaging, suono.',
  'Disegno, animo, scrivo. Presento, ascolto, rifinisco. Le revisioni fanno parte del viaggio, non sono un imprevisto.',
  'Il progetto va online, poi leggiamo i numeri insieme: cosa funziona, cosa migliorare, dove andare dopo.',
];

export const ABOUT_FACTS: [string, string][] = [
  ['Ruolo', 'Creative direction, brand design'],
  ['Base', 'Milano / Potenza'],
  ['Discipline', 'Identity, motion, audio'],
  ['Studio', 'ADA.lab'],
];

/** Un elemento del tamburo dei lavori: titolo, due righe di dati e la copertina. */
export interface WorkEntry {
  title: string;
  meta: [string, string];
  image: string | null;
}

/** "Il tuo progetto" chiude sempre il tamburo: è l'invito, non un caso studio. */
export const YOUR_PROJECT: WorkEntry = {
  title: 'Il tuo progetto',
  meta: ['Il prossimo caso studio', 'Scrivimi dai contatti'],
  image: null,
};

const firstUpper = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);

export const toWorkEntries = (projects: Project[]): WorkEntry[] => [
  ...projects.map((p) => ({
    title: p.title,
    meta: [
      firstUpper(p.deliverables[0] ?? p.role ?? ''),
      [p.client, p.year].filter(Boolean).join(', '),
    ] as [string, string],
    image: p.galleryImages.find((g) => g.tipo === 'immagine')?.url ?? null,
  })),
  YOUR_PROJECT,
];
