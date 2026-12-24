import type { StationTitle } from '@/lib/scene/engine';
import type { Project } from '@/data/projects';
// percorsi relativi: questo file lo legge anche vite.config.ts (scripts/static.ts), che non conosce l'alias @/
import { SHOTS, type Shot, type Shots } from './stage';
import { slugOf } from '../lib/projectPath';

// Testi della scena. I titoli delle stazioni sono spezzati a mano, per senso:
// `wide` per gli schermi orizzontali, `narrow` per il telefono.
// Tutti nel ruolo display: un solo stile per titolo, nessuna parola evidenziata, nessuna punteggiatura.
// Gli apostrofi restano: fanno parte delle parole.
export const STATIONS: StationTitle[] = [
  { id: 'hero', wide: ['Ogni brand merita', 'il suo universo'], narrow: ['Ogni', 'brand', 'merita', 'il suo', 'universo'], align: 'center' },
  { id: 'man', wide: ["Un'idea all'inizio", 'è polvere'], narrow: ["Un'idea", "all'inizio", 'è polvere'], align: 'center' },
  { id: 's0', wide: ['Mappo il', 'territorio'], narrow: ['Mappo il', 'territorio'], align: 'left' },
  { id: 's1', wide: ['Fisso la rotta'], narrow: ['Fisso', 'la rotta'], align: 'left' },
  { id: 's2', wide: ['Costruisco', 'poi aggiustiamo'], narrow: ['Costruisco', 'poi aggiustiamo'], align: 'left' },
  { id: 's3', wide: ['Atterriamo', 'e misuriamo'], narrow: ['Atterriamo', 'e misuriamo'], align: 'left' },
  { id: 'about', wide: ['Progetto brand', 'dal 2017'], narrow: ['Progetto brand', 'dal 2017'], align: 'left' },
  { id: 'press', wide: ['Ne parlo in giro'], narrow: ['Ne parlo', 'in giro'], align: 'left' },
  { id: 'contact', wide: ['Avvia un', 'progetto'], narrow: ['Avvia un', 'progetto'], align: 'left' },
];

/**
 * L'apertura: cosa faccio e dove, in quattro righe agli angoli bassi. Il titolo resta solo al centro della nebulosa.
 */
export const OPENING = { what: ['Direzione creativa', 'e world building'], where: ['Milano', 'Potenza'] };

/**
 * Didascalie: una frase sotto il titolo, dove la stazione non apre la colonna laterale.
 * Seguono il titolo sullo schermo, come una nota a margine.
 */
export const CAPTIONS: Record<string, string> = {
  // la polvere sono le idee del cliente: gli si parla direttamente, senza spiegare la metafora. Torna nei contatti
  man: 'La tua, probabilmente, è un nome, due appunti e una scadenza. Per cominciare basta.',
};

/**
 * Colonna laterale: si apre solo dove c'è da leggere, cioè lavori, chi sono e contatti.
 * I fatti su di me vengono dal profilo LinkedIn. L'audio non sta qui: va raccontato
 * con BASIC Records, quando entrerà fra i lavori.
 */
export const SIDE = {
  about: {
    // le città non si ripetono qui: le dice l'anello accanto
    body: "Ho cominciato con un'etichetta di musica elettronica, BASIC Records. Poi uno studio legale, un B&B, un Pride, una sala prove. Ogni volta cerco le regole di quell'universo: come parla, che colori ha, cosa non farebbe mai. Dal 2024 c'è anche LIFE Design Festival, di cui sono founder.",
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
  'Per Grafica Magazine LIFE è tra i 5 festival di design più influenti in Italia',
  'LIFE è nella Rete dei Festival di AIAP, BIG, Desina e Graphic Days',
  'Diplomato all’Accademia di Belle Arti di Napoli',
];

/** Un lavoro come si vede a tutto schermo: le sue foto, il nome o il marchio, cosa ho fatto io. */
export interface WorkEntry {
  title: string;
  /** in breve: l'elenco intero dei ruoli è nella scheda */
  role: string;
  shots: Shots | null;
}

/** Dopo i sei con la scheda, tutti gli altri insieme: la parete dei nomi, in AllWorks.tsx. */
export const ALL_WORKS: WorkEntry = {
  title: 'Tutti i lavori',
  role: '',
  shots: null,
};

/** "Il tuo progetto qui" chiude sempre la fila: un posto libero fra i lavori. Il suo testo è in YourBrand.tsx. */
export const YOUR_PROJECT: WorkEntry = {
  title: 'Il tuo progetto qui',
  role: '',
  shots: null,
};

const clean = (s?: string) => (s ?? '').trim();

/** Le foto di un lavoro: quelle scelte su Sanity, poi le scelte di partenza (stage.ts), poi la sua prima immagine. */
const shotsOf = (p: Project): Shots | null => {
  const base = SHOTS[slugOf(p.title)];
  const first = p.galleryImages.find((g) => g.tipo === 'immagine')?.url;
  const plain: Shot | undefined = first ? { url: first.split('?')[0], focus: [0.5, 0.5] } : undefined;
  const wide = p.stage?.wide ?? base?.wide ?? p.stage?.tall ?? plain;
  const tall = p.stage?.tall ?? base?.tall ?? p.stage?.wide ?? plain;
  return wide && tall ? { wide, tall } : null;
};

export const toWorkEntries = (projects: Project[]): WorkEntry[] => [
  ...projects.map((p) => ({
    title: p.title,
    // chi ha fatto cinque cose ne dice due
    role: clean(p.role).split(/\s*,\s*/).slice(0, 2).join(', '),
    shots: shotsOf(p),
  })),
  ALL_WORKS,
  YOUR_PROJECT,
];
