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
  { id: 'about', wide: ['Progetto brand', 'dal 2017'], narrow: ['Progetto', 'brand', 'dal 2017'], align: 'left' },
  { id: 'contact', wide: ['Avvia un', 'progetto'], narrow: ['Avvia un', 'progetto'], align: 'left' },
];

/**
 * Didascalie: una frase sotto il titolo, dove la stazione non apre la colonna laterale.
 * Seguono il titolo sullo schermo, come una nota a margine.
 */
export const CAPTIONS: Record<string, string> = {
  // il filo del sito, detto una volta e poi ripreso: un brand è un universo con le sue regole,
  // il world building è progettarle. Stesse parole ovunque, per non far cambiare significato
  hero: 'Sono Max Caggiano, creative director tra Milano e Potenza. Progetto brand come universi, ognuno con le sue regole.',
  // la polvere sono le idee del cliente; il world building è ciò che le tiene insieme. Torna nei contatti
  man: 'Un nome, due appunti, una scadenza. Il world building è dare a quella polvere le sue regole.',
};

/**
 * Colonna laterale: si apre solo dove c'è da leggere, cioè lavori, chi sono e contatti.
 * I fatti su di me vengono dal profilo LinkedIn. L'audio non sta qui: va raccontato
 * con BASIC Records, quando entrerà fra i lavori.
 */
export const SIDE = {
  about: {
    body: "Per me un brand è un universo con le sue regole: che segni usa, come parla, dove lo incontri, cosa provi quando ci entri. Progettare quelle regole è world building, e lo faccio dal 2017. L'universo più grande finora è LIFE Design Festival, che ho fondato con altri a Potenza nel 2024: il primo festival della Basilicata sul design della comunicazione, che nel 2026 ha portato più di 350 persone a pagare il biglietto per 25 speaker. Gli altri li ho progettati per Dido ADV, il Potenza Basilicata Pride, uno studio legale di Potenza e Magnolia Italian Hostings a Bologna.",
  },
  contact: { lead: 'Scrivimi anche se per ora hai solo un nome e una scadenza.' },
};

export const METHOD_COPY: string[] = [
  'Leggo il settore, i concorrenti, le recensioni dei tuoi clienti. Prima di progettare voglio sapere dove sei e chi ti sta intorno.',
  "Decidiamo cosa deve succedere quando il progetto esce e dove le persone entreranno nel tuo universo: un sito, un'etichetta, un palco, un feed.",
  'Costruisco le regole: segni, voce, movimento. Ti faccio vedere il lavoro presto, anche quando è ancora storto, e lo sistemiamo insieme.',
  'Il progetto esce. Qualche settimana dopo guardiamo i numeri e scegliamo cosa tenere e cosa cambiare.',
];

/** Righe che si leggono da sole, senza etichetta davanti. Ruolo e città sono già nell'apertura. */
export const ABOUT_FACTS: string[] = [
  'Delegato ADCI per la Basilicata',
  'Per Grafica Magazine LIFE è tra i 10 festival di design più influenti in Italia',
  'Accademia di Belle Arti di Napoli',
];

/** Un elemento del tamburo dei lavori: titolo, copertina e il testo della colonna laterale. */
export interface WorkEntry {
  title: string;
  brief: string;
  /** cliente e anno, poi il ruolo: righe senza etichetta */
  facts: string[];
  image: string | null;
}

/** "Il tuo progetto qui" chiude sempre il tamburo: è un posto libero fra i lavori, e l'invito a prenderlo. */
export const YOUR_PROJECT: WorkEntry = {
  title: 'Il tuo progetto qui',
  brief: 'Vuoi che anche il tuo progetto finisca tra questi lavori? Scrivimi e ne parliamo.',
  facts: [],
  image: null,
};

const clean = (s?: string) => (s ?? '').trim();

export const toWorkEntries = (projects: Project[]): WorkEntry[] => [
  ...projects.map((p) => ({
    title: p.title,
    brief: p.brief,
    facts: [[clean(p.client), clean(p.year)].filter(Boolean).join(', '), clean(p.role)].filter(Boolean),
    image: p.galleryImages.find((g) => g.tipo === 'immagine')?.url ?? null,
  })),
  YOUR_PROJECT,
];
