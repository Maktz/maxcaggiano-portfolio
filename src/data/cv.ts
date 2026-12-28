// I contenuti del CV, una fonte sola per la pagina e per il PDF.
// Vengono dal CV del 26/11/2026 e dal profilo LinkedIn. Dove i due non coincidono vale LinkedIn,
// che ha mese di inizio e di fine.

import { OTHER_WORKS } from './allWorks';
import { TALKS } from './press';

/** Un'immagine in public/cv-media: 3:2 per le esperienze, 4:5 per i talk e i satelliti. `href` porta al post da cui viene. */
export interface CvMedia {
  src: string;
  alt: string;
  href?: string;
  /** Video muto da mostrare al posto dell'immagine: `src` ne resta la copertina. */
  video?: string;
}

export interface CvEntry {
  id: string;
  /** Mesi in forma "AAAA-MM": decidono quanta polvere porta l'esperienza. Senza `end` è ancora in corso. */
  start: string;
  end?: string;
  /** Il periodo come si legge: dove il mese non è noto resta il solo anno. */
  period: string;
  org: string;
  role: string;
  place?: string;
  body: string;
  media?: CvMedia;
  points?: string[];
  /** I numeri che si leggono in grande: la cifra e cosa conta. */
  stats?: [string, string][];
  /** Committenti: nome, cosa, quando e dove. Le immagini stanno sul sito, in "Tutti i lavori". */
  clients?: [string, string][];
}

/** Il testo di un committente si scrive una volta sola, in allWorks.ts. */
const client = (name: string): [string, string] => {
  const w = OTHER_WORKS.find((o) => o.name === name);
  if (!w) throw new Error(`Committente senza lavoro in allWorks.ts: ${name}`);
  return [w.name, w.what];
};

/** In ordine di peso, non di data: LIFE apre. La pagina e il PDF li leggono così. */
export const CV_ENTRIES: CvEntry[] = [
  {
    id: 'life',
    start: '2024-09',
    period: 'Settembre 2024, in corso',
    org: 'LIFE Design Festival',
    role: 'Founder e creative director',
    place: 'Potenza',
    body: 'Il primo festival di design della comunicazione in Basilicata. Dirigo identità, comunicazione, digital marketing e contenuti dal vivo, coordino 12 designer e curo i rapporti con istituzioni e stampa.',
    media: { src: '/cv-media/life.jpg', alt: 'Il gruppo di LIFE Design Festival sul palco, alla chiusura del 2026' },
    stats: [['350+', 'partecipanti nel 2026'], ['25', 'speaker'], ['22', 'partner']],
    points: [
      'Tra i 5 festival di design più influenti in Italia per Grafica Magazine, 2026',
      'Tra i nove festival e iniziative della Rete dei Festival, promossa da AIAP, BIG, Desina e Graphic Days',
    ],
  },
  {
    id: 'pride',
    start: '2024-08',
    period: 'Agosto 2024, in corso',
    org: 'Potenza Basilicata Pride',
    role: 'Art director',
    place: 'Potenza',
    body: 'Il sistema d’identità, digitale e stampato, e la cura artistica con musicisti e performer del territorio. Seguo anche una parte dei rapporti con la stampa.',
    media: { src: '/cv-media/pride.jpg', alt: 'Manifesti del Potenza Basilicata Pride 2026' },
    stats: [['500+', 'partecipanti'], ['7', 'live'], ['250.000', 'visualizzazioni circa, sui social']],
    points: ['Colori e testi accessibili, WCAG AA'],
  },
  {
    id: 'dido',
    start: '2026-01',
    period: 'Gennaio 2026, in corso',
    org: 'Dido ADV',
    role: 'Art director',
    place: 'Potenza',
    body: 'Il rebranding completo: identità, brand book, architettura UX/UI, sito e un sistema modulare per la comunicazione digitale.',
    media: { src: '/cv-media/dido.jpg', alt: 'Il brand book di Dido ADV aperto' },
  },
  {
    id: 'nucleo',
    start: '2026-01',
    end: '2026-12',
    period: '2026',
    org: 'Nucleo Sonoro',
    role: 'Art director',
    body: 'Marchio, manuale d’identità e strategia social. Immagini create con strumenti di AI e rifinite in retino.',
    media: { src: '/cv-media/nucleo.jpg', alt: 'Tre manifesti di Nucleo Sonoro' },
  },
  {
    id: 'basic',
    start: '2017-03',
    period: '2017, in corso',
    org: 'BASIC Records',
    role: 'Creative strategist',
    body: 'Strategia creativa per l’etichetta: format, luoghi, soci e il Lucus Fest.',
    media: { src: '/cv-media/basic.jpg', alt: 'Grafica di Synapse, serata BASIC Records, su uno schermo LED' },
  },
  {
    id: 'nextbe',
    start: '2024-10',
    end: '2025-12',
    period: 'Ottobre 2024 – dicembre 2025',
    org: 'Next Be',
    role: 'Visual e UX/UI designer',
    place: 'Potenza',
    body: 'Contenuti social, siti, campagne Google e Meta e file di stampa per cinque clienti dell’agenzia, tra cui Busami Beauty, Fiera del Cicloturismo e Orienta Sport.',
    media: { src: '/cv-media/nextbe.jpg', alt: 'Open Day Nails e Corso acrygel per Busami Beauty: due post di un carosello che affiancati formano un solo volto' },
    points: [
      'Busami Beauty: campagne Meta e Google su un funnel a tre step, con un ROAS del 230%',
    ],
  },
  {
    id: 'freelance',
    start: '2017-03',
    period: 'Marzo 2017, in corso',
    org: 'Freelance',
    role: 'Brand e visual designer',
    place: 'Italia e Svizzera',
    body: 'Identità, packaging e sistemi visivi digitali, seguiti dal primo incontro ai file di stampa.',
    media: { src: '/cv-media/freelance.jpg', alt: 'Immagine coordinata di Magnolia Italian Hostings: carta intestata, scatole e cartellini' },
    clients: [
      ...['Cosmico', 'Consulte studentesche', 'BeQui Smart Café', 'Studio Legale De Bonis', 'Luci e Forme'].map(client),
      ['Magnolia Italian Hostings', 'Brand, Bologna, 2023'],
      ...['DolceLupo', 'Pipistrello Pub', 'Taste of Italy', 'Glove'].map(client),
      ['Halos e Biohima', 'Google Ads e Meta Ads, Milano, 2020–2022'],
    ],
  },
];

export const CV_INTRO = {
  name: 'Max Caggiano',
  role: 'Creative director e brand designer, delegato ADCI per la Basilicata.',
  body: 'Tra Milano e Potenza faccio world building: universi in cui i brand creano community. Identità, sistemi visivi e strategie per aziende, festival e istituzioni, da solo o alla guida di un team.',
};

/** Le righe brevi dopo le esperienze: a sinistra il quando o il cosa, a destra il resto. */
export const CV_SECTIONS: { title: string; rows: [string, string][] }[] = [
  {
    title: 'Talk e docenze',
    rows: TALKS.map((t): [string, string] => [t.when, t.what]),
  },
  {
    title: 'Formazione',
    rows: [
      ['2022', 'Accademia di Belle Arti di Napoli, diploma di secondo livello in Design della comunicazione pubblica e d’impresa, 110/110'],
      ['2019', 'Accademia di Belle Arti di Napoli, diploma di primo livello in Nuove tecnologie dell’arte'],
    ],
  },
  {
    title: 'Certificazioni',
    rows: [
      ['2023', 'Social media manager e digital marketing specialist, Humangest'],
      ['2023', 'Patentino drone A1/A3, EASA'],
    ],
  },
  {
    title: 'In breve',
    rows: [
      ['Associazioni', 'ADCI, Art Directors Club Italiano'],
      ['Faccio', 'World building, direzione creativa, new media, installazioni relazionali, brand identity, editoria, packaging, motion 2D, UX/UI, strategia social'],
      ['Uso', 'Photoshop, Illustrator, InDesign, Premiere Pro, Figma, Cavalry, Resolume Arena, WordPress, Google Ads, Meta Business Suite, Claude, ChatGPT, Firefly'],
      ['Parlo', 'Italiano, madrelingua. Inglese, B2'],
    ],
  },
];

/** La musica, intorno al lavoro. In ordine: la prima scheda è il primo satellite della sfera. */
export const SATELLITES: { title: string; body: string; credit: string; media: CvMedia[]; link?: { label: string; href: string } }[] = [
  {
    title: 'Chitarra',
    body: 'Suono da quando avevo dieci anni: prima la chitarra, poi batteria, sintetizzatori e pianoforte.',
    credit: 'Festa dell’Arte, 2014. Foto di Giuseppe Benevento',
    media: [{ src: '/cv-media/satellite-chitarra-2014.jpg', alt: 'Max Caggiano suona la chitarra elettrica su un palco all’aperto, accanto a un chitarrista a mezz’aria' }],
  },
  {
    title: 'DJ, come Maktz',
    body: 'Techno melodica e psytrance, con il rock sotto. Ho suonato al Lucus Fest, il festival di BASIC Records, al Rave delle Comete e al Link di Bologna. Nel 2024 è uscito “Reality Is Nothing”, con Keng.',
    credit: 'Lucus Fest, 2021. Il video del 2026 è di @faggiolino98',
    media: [
      { src: '/cv-media/satellite-lucus.jpg', alt: 'Max Caggiano alla console del Lucus Fest, di notte, sotto una luce verde' },
      { src: '/cv-media/satellite-palco.jpg', video: '/cv-media/satellite-palco.mp4', alt: 'Max Caggiano suona su un palco blu, davanti a un’insegna al neon' },
    ],
    link: { label: 'Vedi su Instagram', href: 'https://www.instagram.com/p/DEh3UsRMV8T/' },
  },
];

export const LINKEDIN_URL = 'https://www.linkedin.com/in/max-caggiano-8572911a0/';
export const CV_PDF = '/max-caggiano-cv.pdf';
