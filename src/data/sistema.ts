import type { StationTitle } from '@/lib/scene/engine';
import type { Project } from '@/data/projects';

// Testi della scena. I titoli delle stazioni sono spezzati a mano, per senso:
// `wide` per gli schermi orizzontali, `narrow` per il telefono.
// Tutti nel ruolo display: un solo stile per titolo, nessuna parola evidenziata, nessuna punteggiatura.
// Gli apostrofi restano: fanno parte delle parole.
export const STATIONS: StationTitle[] = [
  { id: 'hero', wide: ['Ogni brand merita', 'il suo universo'], narrow: ['Ogni brand', 'merita il suo', 'universo'], align: 'center' },
  { id: 'man', wide: ["Un'idea all'inizio", 'è polvere'], narrow: ["Un'idea", "all'inizio", 'è polvere'], align: 'center' },
  { id: 's0', wide: ['Mappo il', 'territorio'], narrow: ['Mappo il', 'territorio'], align: 'left' },
  { id: 's1', wide: ['Fisso la rotta'], narrow: ['Fisso', 'la rotta'], align: 'left' },
  { id: 's2', wide: ['Costruisco', 'poi aggiustiamo'], narrow: ['Costruisco', 'poi', 'aggiustiamo'], align: 'left' },
  { id: 's3', wide: ['Atterriamo', 'e misuriamo'], narrow: ['Atterriamo', 'e misuriamo'], align: 'left' },
  { id: 'about', wide: ['Due metà', 'un solo flusso'], narrow: ['Due metà', 'un solo', 'flusso'], align: 'left' },
  { id: 'contact', wide: ['Avvia un', 'progetto'], narrow: ['Avvia un', 'progetto'], align: 'left' },
];

/** Colonna laterale: il testo da leggere di ogni stazione. I titoli restano nella scena. */
export const SIDE = {
  hero: {
    lead: 'Sono Max Caggiano, creative director e brand designer.',
    body: 'Prendo un marchio e gli costruisco attorno un mondo: identità, motion, suono.',
  },
  man: { lead: 'Il mio lavoro è darle una forma.' },
  about: {
    body: "Vengo dall'audio. A Potenza faccio parte di ADA.lab: sala di registrazione, sala prove, studio di mix e mastering. Lì ho imparato che un'identità si sente prima ancora di vedersi.",
  },
  contact: { lead: 'Raccontami cosa vuoi costruire: un marchio nuovo, un rilancio, una campagna.' },
};

export const METHOD_COPY: string[] = [
  "Studio settore, concorrenti e pubblico prima di toccare un pixel. Capire dove si trova il tuo brand e dove c'è spazio libero.",
  'Definiamo cosa deve ottenere il progetto e in quali punti il brand incontra le persone: sito, social, packaging, suono.',
  'Disegno, animo, scrivo. Presento, ascolto, rifinisco. Le revisioni fanno parte del viaggio, non sono un imprevisto.',
  'Il progetto va online, poi leggiamo i numeri insieme: cosa funziona, cosa migliorare, dove andare dopo.',
];

export const HERO_FACTS: [string, string][] = [
  ['Ruolo', 'Creative direction, brand design'],
  ['Base', 'Milano / Potenza'],
];

export const ABOUT_FACTS: [string, string][] = [
  ['Discipline', 'Identity, motion, audio'],
  ['Studio', 'ADA.lab'],
];

/** Un elemento del tamburo dei lavori: titolo, copertina e il testo della colonna laterale. */
export interface WorkEntry {
  title: string;
  /** disciplina principale, in testa alla colonna */
  kind: string;
  brief: string;
  facts: [string, string][];
  image: string | null;
}

/** "Il tuo progetto" chiude sempre il tamburo: è l'invito, non un caso studio. */
export const YOUR_PROJECT: WorkEntry = {
  title: 'Il tuo progetto',
  kind: 'Il prossimo caso studio',
  brief: '',
  facts: [],
  image: null,
};

const firstUpper = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);

export const toWorkEntries = (projects: Project[]): WorkEntry[] => [
  ...projects.map((p) => ({
    title: p.title,
    kind: firstUpper(p.deliverables[0] ?? p.role ?? ''),
    brief: p.brief,
    facts: (
      [
        ['Cliente', p.client],
        ['Anno', p.year],
        ['Ruolo', p.role],
      ] as [string, string][]
    ).filter(([, v]) => v?.trim()),
    image: p.galleryImages.find((g) => g.tipo === 'immagine')?.url ?? null,
  })),
  YOUR_PROJECT,
];
