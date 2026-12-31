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
  // dopo i lavori: qui comincia il metodo
  { id: 'man', wide: ["Un'idea all'inizio", 'è polvere'], narrow: ["Un'idea", "all'inizio", 'è polvere'], align: 'center' },
  // la stessa frase che continua: arriva da sé, un attimo dopo, mentre la polvere si stringe in una forma
  { id: 'form', wide: ['il metodo', 'le dà forma'], narrow: ['il metodo', 'le dà forma'], align: 'center' },
  { id: 's0', wide: ['Capto', 'i segnali'], narrow: ['Capto', 'i segnali'], align: 'left' },
  { id: 's1', wide: ['Fisso la rotta'], narrow: ['Fisso', 'la rotta'], align: 'left' },
  { id: 's2', wide: ['Costruisco', 'poi aggiustiamo'], narrow: ['Costruisco', 'poi aggiustiamo'], align: 'left' },
  { id: 's3', wide: ['Atterriamo', 'e misuriamo'], narrow: ['Atterriamo', 'e misuriamo'], align: 'left' },
  // chi sono, una frase che va avanti di schermata in schermata: nasco, progetto, scolpisco, ne parlo, entro in aula
  { id: 'born', wide: ['Nasco fotografo'], narrow: ['Nasco', 'fotografo'], align: 'left' },
  { id: 'about', wide: ['Progetto brand', 'dal 2017'], narrow: ['Progetto brand', 'dal 2017'], align: 'left' },
  { id: 'land', wide: ['Scolpisco', 'il territorio'], narrow: ['Scolpisco', 'il territorio'], align: 'left' },
  { id: 'press', wide: ['Ne parlo in TV e nei podcast'], narrow: ['Ne parlo in TV', 'e nei podcast'], align: 'left' },
  { id: 'talks', wide: ['Entro in aula, salgo sul palco'], narrow: ['Entro in aula', 'salgo sul palco'], align: 'left' },
  { id: 'contact', wide: ['Avvia un', 'progetto'], narrow: ['Avvia un', 'progetto'], align: 'left' },
];

/**
 * L'apertura, agli angoli bassi: il titolo resta solo al centro della nebulosa. Si legge su tre livelli,
 * chi sono (`role`), cosa faccio (`claim`) e con che strumenti (`tools`): in un paragrafo unico pesavano tutti uguale.
 * `claim` è la frase da cui dipende tutto il resto: un universo serve a un brand perché le persone ci stiano dentro.
 * `short` è per la barra del telefono, che ha una riga sola.
 */
export const OPENING = {
  role: 'Creative director',
  claim: ['Costruisco universi', 'in cui i brand creano community'],
  tools: 'World building, new media, installazioni relazionali',
  short: ['Creative director', 'World building, new media'],
  where: ['Milano', 'Potenza'],
  // Art Directors Club Italiano: in "Progetto brand" stava in una riga che sui portatili non entrava, quindi non si leggeva mai
  member: 'Delegato ADCI per la Basilicata',
};

/**
 * Didascalie: una frase sotto il titolo, dove la stazione non apre la colonna laterale.
 * Seguono il titolo sullo schermo, come una nota a margine.
 */
export const CAPTIONS: Record<string, string> = {
  // la polvere sono le idee del cliente: gli si parla direttamente, senza spiegare la metafora. Torna nei contatti
  form: 'La tua sarà un nome e due appunti. Io ne faccio un posto in cui le persone vogliono stare.',
};

/**
 * Colonna laterale: si apre solo dove c'è da leggere, cioè lavori, chi sono e contatti.
 * I fatti su di me vengono dal profilo LinkedIn. L'audio non sta qui: va raccontato
 * con BASIC Records, quando entrerà fra i lavori.
 */
export const SIDE = {
  born: {
    body: 'Dal 2013 giravo con una macchina fotografica e aspettavo che succedesse qualcosa: un corteo, un treno, una sera a Genova. Poi ho voluto costruire i posti in cui le cose succedono.',
  },
  // si legge davanti a una carta in cui le montagne sono persone (src/data/summits.ts), e la terra si alza sotto il dito
  land: {
    body: 'Ogni montagna è alta quanto le persone che sono venute. Per due giorni una stazione è stata un festival di design, il 22 agosto il centro di Potenza è stato un Pride. Sono installazioni antropologiche relazionali: l’opera la fa chi ci passa. Tocca la terra, si alza.',
  },
  about: {
    // le città non si ripetono qui: le dice l'anello accanto
    body: 'Ho cominciato con BASIC Records, un’etichetta di musica elettronica che nel frattempo è diventata un’associazione e un festival. Poi una storia Instagram è diventata LIFE Design Festival, di cui sono founder. Ogni volta si decide come parla un brand, che colori ha, dove si incontra la sua gente: si chiama world building. Sono delegato per la Basilicata dell’ADCI, l’Art Directors Club Italiano.',
  },
  contact: { lead: 'Dimmi chi vorresti intorno al tuo brand. Se per ora hai solo un nome e una scadenza, va bene lo stesso.' },
};

// da telefono sotto il titolo ci stanno quattro righe: oltre le 145 battute il testo finisce sulla barra
export const METHOD_COPY: string[] = [
  'Prima di progettare ascolto: le recensioni dei tuoi clienti, chi fa il tuo stesso mestiere, chi ti vuole già bene e dove si ritrova.',
  'Poi scegliamo i touchpoint: un sito, un palco, un feed. Chi arriva deve capire dove si trova e avere un motivo per restare.',
  'Nascono il marchio, la voce, le prime pagine. Te le mostro prima che siano finite, così le cambiamo insieme finché non le senti tue.',
  'Un giorno si apre. Dopo qualche settimana contiamo chi è rimasto, chi è tornato, chi ha portato un amico. E sistemiamo quello che non va.',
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

/** La pagina pubblicitaria chiude sempre la fila: un posto libero fra i lavori in evidenza. Il suo testo è in YourBrand.tsx. */
export const YOUR_PROJECT: WorkEntry = {
  title: 'Spazio libero, il tuo progetto',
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
