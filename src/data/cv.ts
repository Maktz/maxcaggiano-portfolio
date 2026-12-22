// I contenuti del CV, una fonte sola per la pagina e per il PDF.
// Vengono dal CV del 26/11/2026 e dal profilo LinkedIn. Dove i due non coincidono vale LinkedIn,
// che ha mese di inizio e di fine.

/** Un'immagine del CV, in public/cv-media: 3:2 per le esperienze, 4:5 per i talk. `href` porta al post da cui viene. */
export interface CvMedia {
  src: string;
  alt: string;
  href?: string;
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
  /** Committenti: nome, cosa, quando e dove, e il lavoro che si vede passandoci sopra. */
  clients?: [string, string, CvMedia?][];
}

/** In ordine di inizio: la nebulosa si forma dal 2017 a oggi. Il PDF li legge al contrario. */
export const CV_ENTRIES: CvEntry[] = [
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
      ['Studio Legale De Bonis', 'Brand, Potenza, 2024', { src: '/cv-media/freelance-de-bonis.jpg', alt: 'Marchio dello Studio Legale De Bonis' }],
      ['Luci e Forme', 'Identità digitale, Potenza, 2024'],
      ['Magnolia Italian Hostings', 'Brand, Bologna, 2023', { src: '/cv-media/freelance-magnolia.jpg', alt: 'Insegna di Magnolia Italian Hostings' }],
      ['DolceLupo', 'Packaging, Tito, 2023', { src: '/cv-media/freelance-dolcelupo.jpg', alt: 'Confezioni DolceLupo in una scatola di legno' }],
      ['Pipistrello Pub', 'Identità digitale, Potenza, 2022–2025', { src: '/cv-media/freelance-pipistrello.jpg', alt: 'Locandine Beer Forest e Aperipark per il Pipistrello Pub' }],
      ['Halos', 'Identità digitale, Milano, 2022'],
      ['Taste of Italy', 'Packaging, Volketswil, 2021', { src: '/cv-media/freelance-taste-of-italy.jpg', alt: 'Confezioni di pasta Taste of Italy' }],
      ['Biohima', 'Identità digitale, Milano, 2020–2022'],
      ['Glove', 'Identità digitale e packaging, Potenza, 2020–2022', { src: '/cv-media/freelance-glove.jpg', alt: 'Packaging della linea per capelli Sicura di Glove' }],
    ],
  },
  {
    id: 'basic',
    start: '2017-03',
    period: '2017, in corso',
    org: 'BASIC Records',
    role: 'Creative strategist',
    body: 'Strategia creativa per l’associazione di promozione sociale.',
    media: { src: '/cv-media/basic.jpg', alt: 'Serata BASIC Records a Oppido Lucano, vista dalla console' },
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
    points: ['Oltre 500 partecipanti e 7 live', 'Circa 250.000 visualizzazioni sui social', 'Colori e testi accessibili, WCAG AA'],
  },
  {
    id: 'life',
    start: '2024-09',
    period: 'Settembre 2024, in corso',
    org: 'LIFE Design Festival',
    role: 'Co-fondatore e creative director',
    place: 'Potenza',
    body: 'Il primo festival di design della comunicazione in Basilicata. Dirigo identità, comunicazione e contenuti dal vivo, coordino 12 designer e curo i rapporti con istituzioni e stampa.',
    media: { src: '/cv-media/life.jpg', alt: 'Il gruppo di LIFE Design Festival sul palco, alla chiusura del 2026' },
    points: [
      '2025: oltre 140 partecipanti, 20 speaker, 17 partner',
      '2026: oltre 350 partecipanti, 25 speaker, 22 partner',
      'Tra i 5 festival di design più influenti in Italia per Grafica Magazine, 2026',
      'Tra i nove festival e iniziative della Rete dei Festival, promossa da AIAP, BIG, Desina e Graphic Days',
    ],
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
    media: { src: '/cv-media/nextbe.jpg', alt: 'Post per Busami Beauty: Special Cosmoprof e Dolcetto o skincare?' },
    points: [
      'Busami Beauty: campagne Meta e Google su un funnel a tre step, con un budget di 4.000–6.000 euro al mese e un ROAS del 230%',
      'Contenuti e promozioni per l’e-commerce busami.it, tra cui “Dolcetto o skincare?”',
      'Materiali per lo Special Cosmoprof di Bologna e per l’Open Day Nails con Estrosa',
    ],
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
];

export const CV_INTRO = {
  name: 'Max Caggiano',
  role: 'Creative director e brand designer, tra Milano e Potenza.',
  body: 'Costruisco identità, sistemi visivi e strategie creative per aziende, festival e istituzioni. Seguo un progetto da solo, dall’idea ai file di stampa, o guido il team che lo realizza.',
};

/** Le righe brevi dopo le esperienze: a sinistra il quando o il cosa, a destra il resto. */
export const CV_SECTIONS: { title: string; rows: [string, string, CvMedia?][] }[] = [
  {
    title: 'Talk e docenze',
    rows: [
      ['2026', 'Esperto esterno, Accademia di Belle Arti di Bari', {
        src: '/cv-media/bari.jpg',
        alt: 'Intervento sul metodo fiiico per progettare un festival del design, Accademia di Belle Arti di Bari',
        href: 'https://www.instagram.com/p/DYotD00iGIE/',
      }],
      ['2026', 'Esperto di brand identity, Istituto Da Vinci Agherbino, Noci'],
      ['2026', 'Curatore con Studio FIIICO, hackathon Work/Life Balance, Università della Basilicata', {
        src: '/cv-media/unibas.jpg',
        alt: 'Presentazione dell’hackathon Work/Life Balance all’Università della Basilicata, giugno 2026',
        href: 'https://www.instagram.com/p/DZvME3HNyak/',
      }],
      ['2025', 'Speaker, PUG! Design Fest', {
        src: '/cv-media/pug.jpg',
        alt: 'Grafica di LIFE ospite del PUG! Design Fest',
        href: 'https://www.instagram.com/p/DOGPZUmiKuR/',
      }],
      ['2025', 'Speaker, Festival Città delle 100 Scale', {
        src: '/cv-media/cento-scale.jpg',
        alt: 'Locandina di Vibrazioni Urbane al Festival Città delle 100 Scale',
        href: 'https://www.instagram.com/p/DQHFmHwCLB7/',
      }],
      ['2024', 'Speaker, Festival delle Opportunità', {
        src: '/cv-media/opportunita.jpg',
        alt: 'Max Caggiano parla al Festival delle Opportunità',
        href: 'https://www.instagram.com/reel/DAJQhtDsFpf/',
      }],
    ],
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
      ['Associazioni', 'Delegato ADCI per la Basilicata'],
      ['Faccio', 'Direzione creativa, brand identity, brand book, editoria, packaging, motion 2D, UX/UI, strategia social'],
      ['Uso', 'Photoshop, Illustrator, InDesign, Premiere Pro, Figma, Cavalry, Resolume Arena, WordPress, Google Ads, Meta Business Suite, Claude, ChatGPT, Firefly'],
      ['Parlo', 'Italiano, madrelingua. Inglese, B2'],
    ],
  },
];

export const LINKEDIN_URL = 'https://www.linkedin.com/in/max-caggiano-8572911a0/';
export const CV_PDF = '/max-caggiano-cv.pdf';
