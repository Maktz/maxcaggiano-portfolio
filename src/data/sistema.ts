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
  { id: 'about', wide: ['Disegno identità', 'dal 2017'], narrow: ['Disegno', 'identità', 'dal 2017'], align: 'left' },
  { id: 'contact', wide: ['Avvia un', 'progetto'], narrow: ['Avvia un', 'progetto'], align: 'left' },
];

/**
 * Didascalie: una frase sotto il titolo, dove la stazione non apre la colonna laterale.
 * Seguono il titolo sullo schermo, come una nota a margine.
 */
export const CAPTIONS: Record<string, string> = {
  hero: 'Sono Max Caggiano, creative director e brand designer.',
  man: 'Il mio lavoro è darle una forma.',
};

/**
 * Colonna laterale: si apre solo dove c'è da leggere, cioè lavori, chi sono e contatti.
 * I fatti su di me vengono dal profilo LinkedIn. L'audio non sta qui: va raccontato
 * con BASIC Records, quando entrerà fra i lavori.
 */
export const SIDE = {
  about: {
    body: "Nel 2024 ho fondato, con altri, LIFE Design Festival: il primo festival della Basilicata dedicato al design della comunicazione. L'edizione 2026 ha portato a Potenza più di 350 partecipanti e 25 speaker. Il resto dell'anno lo passo su identità e sistemi visivi per aziende, istituzioni ed eventi, da Dido ADV al Potenza Basilicata Pride.",
  },
  contact: { lead: 'Raccontami cosa vuoi costruire: un marchio nuovo, un rilancio, un evento.' },
};

export const METHOD_COPY: string[] = [
  "Studio settore, concorrenti e pubblico prima di toccare un pixel. Capire dove si trova il tuo brand e dove c'è spazio libero.",
  'Definiamo cosa deve ottenere il progetto e in quali punti il brand incontra le persone: sito, social, packaging, allestimenti.',
  'Disegno, animo, scrivo. Presento, ascolto, rifinisco. Le revisioni fanno parte del viaggio, non sono un imprevisto.',
  'Il progetto va online, poi leggiamo i numeri insieme: cosa funziona, cosa migliorare, dove andare dopo.',
];

export const ABOUT_FACTS: [string, string][] = [
  ['Ruolo', 'Creative director, art director'],
  ['ADCI', 'Delegato per la Basilicata'],
  ['Stampa', 'LIFE tra i 10 festival di design più influenti in Italia, per Grafica Magazine'],
  ['Formazione', 'Accademia di Belle Arti di Napoli'],
  ['Base', 'Milano / Potenza'],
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
