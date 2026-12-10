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
  hero: 'Sono Max Caggiano, creative director tra Milano e Potenza.',
  // l'immagine resta aperta: la forma arriva dopo, nei lavori. E torna nei contatti
  man: 'Di solito arriva così: un nome, due appunti, una scadenza.',
};

/**
 * Colonna laterale: si apre solo dove c'è da leggere, cioè lavori, chi sono e contatti.
 * I fatti su di me vengono dal profilo LinkedIn. L'audio non sta qui: va raccontato
 * con BASIC Records, quando entrerà fra i lavori.
 */
export const SIDE = {
  about: {
    body: "LIFE Design Festival è nato a Potenza nel 2024 e io sono tra quelli che l'hanno fondato. È il primo festival della Basilicata sul design della comunicazione: nel 2026 più di 350 persone hanno pagato il biglietto per ascoltare 25 speaker. Nel resto dell'anno disegno marchi e sistemi visivi: per Dido ADV, per il Potenza Basilicata Pride, per uno studio legale di Potenza, per Magnolia Italian Hostings a Bologna.",
  },
  contact: { lead: 'Scrivimi anche se per ora hai solo un nome e una scadenza.' },
};

export const METHOD_COPY: string[] = [
  'Leggo il settore, i concorrenti, le recensioni dei tuoi clienti. Prima di disegnare voglio sapere dove sei e chi ti sta intorno.',
  "Decidiamo cosa deve succedere quando il progetto esce e dove le persone incontreranno il tuo marchio: un sito, un'etichetta, un palco, un feed.",
  'Disegno, animo, scrivo. Ti faccio vedere il lavoro presto, anche quando è ancora storto, e lo sistemiamo insieme.',
  'Il progetto esce. Qualche settimana dopo guardiamo i numeri e scegliamo cosa tenere e cosa cambiare.',
];

export const ABOUT_FACTS: [string, string][] = [
  ['Ruolo', 'Creative director, art director'],
  ['ADCI', 'Delegato per la Basilicata'],
  ['Stampa', 'Per Grafica Magazine LIFE è tra i 10 festival di design più influenti in Italia'],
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

/** "Il tuo progetto qui" chiude sempre il tamburo: è un posto libero fra i lavori, e l'invito a prenderlo. */
export const YOUR_PROJECT: WorkEntry = {
  title: 'Il tuo progetto qui',
  kind: 'Posto libero',
  brief: 'Vuoi che anche il tuo progetto finisca tra questi lavori? Scrivimi e ne parliamo.',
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
