// I contenuti del CV, una fonte sola per la pagina e per il PDF.
// Vengono dal CV del 26/11/2026 e dal profilo LinkedIn. Dove i due non coincidono vale LinkedIn,
// che ha mese di inizio e di fine.

/** Un'immagine del CV, in public/cv-media: 3:2 per le esperienze, 4:5 per i talk. `href` porta al post da cui viene. */
export interface CvMedia {
  src: string;
  alt: string;
  href?: string;
  /** Video muto da mostrare al posto dell'immagine: `src` ne resta la copertina. */
  video?: string;
  /** Il video è verticale, 9:16. */
  tall?: boolean;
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
  /** Voce raccolta: su schermo largo ne stanno due per riga. */
  half?: boolean;
  /** Committenti: nome, cosa, quando e dove, e il lavoro che si vede passandoci sopra. */
  clients?: [string, string, CvMedia?][];
}

/** In ordine di peso, non di data: LIFE apre. La pagina e il PDF li leggono così. */
export const CV_ENTRIES: CvEntry[] = [
  {
    id: 'life',
    start: '2024-09',
    period: 'Settembre 2024, in corso',
    org: 'LIFE Design Festival',
    role: 'Founder e creative director',
    place: 'Potenza',
    body: 'Il primo festival di design della comunicazione in Basilicata: l’idea è mia, lo costruisco con Michele Arleo e gli altri cofounder. Dirigo identità, comunicazione e contenuti dal vivo, coordino 12 designer e curo i rapporti con istituzioni e stampa.',
    media: { src: '/cv-media/life.jpg', alt: 'Il gruppo di LIFE Design Festival sul palco, alla chiusura del 2026' },
    stats: [['350+', 'partecipanti nel 2026'], ['25', 'speaker'], ['22', 'partner'], ['12', 'designer nel team']],
    points: [
      'Nel 2025, alla prima edizione: oltre 140 partecipanti, 20 speaker, 17 partner',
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
    half: true,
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
    half: true,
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
    half: true,
    start: '2017-03',
    period: '2017, in corso',
    org: 'BASIC Records',
    role: 'Creative strategist',
    body: 'Strategia creativa per l’associazione di promozione sociale.',
    media: { src: '/cv-media/basic.jpg', alt: 'Grafica di Synapse, serata BASIC Records, su uno schermo LED' },
  },
  {
    id: 'nextbe',
    half: true,
    start: '2024-10',
    end: '2025-12',
    period: 'Ottobre 2024 – dicembre 2025',
    org: 'Next Be',
    role: 'Visual e UX/UI designer',
    place: 'Potenza',
    body: 'Contenuti social, siti, campagne Google e Meta e file di stampa per cinque clienti dell’agenzia, tra cui Busami Beauty, Fiera del Cicloturismo e Orienta Sport.',
    media: { src: '/cv-media/nextbe.jpg', alt: 'Open Day Nails e Corso acrygel per Busami Beauty: due locandine che affiancate formano un solo volto' },
    points: [
      'Busami Beauty: campagne Meta e Google su un funnel a tre step, con un ROAS del 230%',
      'Contenuti e promozioni per l’e-commerce busami.it, tra cui “Dolcetto o skincare?”',
      'Materiali per lo Special Cosmoprof di Bologna e per l’Open Day Nails con Estrosa',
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
      ['Cosmico', 'WanderWork, eventi e video, Potenza, 2025–2026', { src: '/cv-media/freelance-cosmico.jpg', video: '/cv-media/freelance-cosmico.mp4', tall: true, alt: 'Video del primo WanderWork in Basilicata, con Cosmico e LIFE' }],
      ['Consulte studentesche', 'Logo per il 30° anniversario, Potenza, 2026', { src: '/cv-media/freelance-consulte.jpg', alt: 'Marchio e locandina per il 30° anniversario delle consulte studentesche' }],
      ['BeQui Smart Café', 'Grafiche e menu, art direction di Michele Arleo, 2026', { src: '/cv-media/freelance-bequi.jpg', alt: 'Grafiche per BeQui Smart Café: menu del giorno, buoni pasto e Sit-in Coffee' }],
      ['Studio Legale De Bonis', 'Brand, Potenza, 2024', { src: '/cv-media/freelance-de-bonis.jpg', alt: 'Marchio dello Studio Legale De Bonis' }],
      ['Luci e Forme', 'Identità digitale, foto e video, Potenza, 2024–2025', { src: '/cv-media/freelance-luci-e-forme.jpg', alt: 'Lampade a sospensione dorate fotografate per Luci e Forme' }],
      ['Magnolia Italian Hostings', 'Brand, Bologna, 2023', { src: '/cv-media/freelance-magnolia.jpg', alt: 'Insegna di Magnolia Italian Hostings' }],
      ['DolceLupo', 'Video e packaging, Tito, 2023', { src: '/cv-media/freelance-dolcelupo.jpg', video: '/cv-media/freelance-dolcelupo.mp4', alt: 'Video DolceLupo: il tagliere prende forma in falegnameria e accoglie le confezioni' }],
      ['Pipistrello Pub', 'Identità digitale, Potenza, 2022–2025', { src: '/cv-media/freelance-pipistrello.jpg', alt: 'Locandine di Bosco Elettronico e del concerto di Leanna per il Pipistrello Pub' }],
      ['Taste of Italy', 'Packaging, Volketswil, 2021', { src: '/cv-media/freelance-taste-of-italy.jpg', alt: 'Confezioni di pasta Taste of Italy' }],
      ['Halos e Biohima', 'Google Ads e Meta Ads, Milano, 2020–2022'],
      ['Glove', 'Identità digitale e packaging, Potenza, 2020–2022', { src: '/cv-media/freelance-glove.jpg', alt: 'Packaging della linea per capelli Sicura di Glove' }],
    ],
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
      // senza foto: in fondo, così non lascia un vuoto in mezzo alla griglia
      ['2026', 'Esperto di brand identity, Istituto Da Vinci Agherbino, Noci'],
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

/** Un'intervista o un servizio: la testata, quando, il titolo, e il fotogramma che porta al video o all'articolo. */
export interface PressItem {
  outlet: string;
  when: string;
  title: string;
  media: CvMedia & { href: string };
}

/** Frasi testuali, copiate dagli articoli: non si riscrivono. */
export const PRESS_QUOTES: { text: string; source: string; about: string; href: string }[] = [
  {
    text: 'Un punto di riferimento culturale non solo per la Basilicata, ma per l’intero Mezzogiorno',
    source: 'Basilicata Digital Channel',
    about: 'su LIFE Design Festival, giugno 2026',
    href: 'https://www.basilicatadigitalchannel.com/news/interviste/25876-potenza-il-life-design-festival-raddoppia-i-numeri-e-traccia-il-futuro.html',
  },
  {
    text: 'Il Palazzo di Città sarà illuminato con i colori viola, verde, azzurro e magenta, richiamando la grafica del Potenza Basilicata Pride 2026',
    source: 'Comune di Potenza',
    about: 'sull’identità del Pride, agosto 2026',
    href: 'https://www.sassilive.it/cronaca/istituzioni-cronaca/potenza-basilicata-pride-2026-comune-di-potenza-illumina-il-municipio/',
  },
];

/** Dalle storie in evidenza di Instagram. */
export const PRESS: PressItem[] = [
  {
    outlet: 'TGR Basilicata, Rai',
    when: 'Giugno 2026',
    title: 'In studio a Buongiorno Regione per LIFE Design Festival 2026',
    media: { src: '/cv-media/stampa-tgr-life.jpg', alt: 'Max Caggiano nello studio di Buongiorno Regione', href: 'https://www.instagram.com/reel/DZCxo0ki-Xj/' },
  },
  {
    outlet: 'Basilicata Digital Channel',
    when: 'Giugno 2026',
    title: 'Potenza, il LIFE Design Festival raddoppia i numeri e traccia il futuro',
    media: { src: '/cv-media/stampa-bdc-bilancio.jpg', alt: 'Max Caggiano intervistato al Terminal Gallitello, alla fine del festival', href: 'https://www.basilicatadigitalchannel.com/news/interviste/25876-potenza-il-life-design-festival-raddoppia-i-numeri-e-traccia-il-futuro.html' },
  },
  {
    outlet: 'Basilicata Digital Channel',
    when: 'Giugno 2026',
    title: 'Al via il LIFE Festival 2026 tra identità lucana e connessioni globali',
    media: { src: '/cv-media/stampa-bdc-apertura.jpg', alt: 'Max Caggiano presenta l’edizione 2026 del festival', href: 'https://www.basilicatadigitalchannel.com/news/interviste/25615-al-via-il-life-festival-2026-tra-identita-lucana-e-connessioni-globali.html' },
  },
  {
    outlet: 'TGR, Rai',
    when: 'Agosto 2026',
    title: 'Servizio sul Potenza Basilicata Pride 2026',
    // il servizio non ha una pagina pubblica: si apre la storia in evidenza
    media: { src: '/cv-media/stampa-tgr-pride.jpg', alt: 'Max Caggiano parla al TGR davanti alla Torre Guevara', href: 'https://www.instagram.com/s/aGlnaGxpZ2h0OjE4MDkzNjM1NzUwNDA4NDYw?story_media_id=3972534830494835097' },
  },
  {
    outlet: 'Basilicata Digital Channel',
    when: 'Agosto 2026',
    title: '“Tutte le forme dei corpi”: a Potenza il Pride che abbatte le barriere',
    media: { src: '/cv-media/stampa-bdc-pride.jpg', alt: 'Max Caggiano intervistato al Potenza Basilicata Pride 2026', href: 'https://www.basilicatadigitalchannel.com/news/interviste/29053-tutte-le-forme-dei-corpi-a-potenza-il-pride-che-abbatte-le-barriere.html' },
  },
  {
    outlet: 'Le Cronache',
    when: 'Agosto 2026',
    title: 'Alla Torre Guevara il Gay Pride',
    media: { src: '/cv-media/stampa-cronache.jpg', alt: 'Max Caggiano intervistato alla partenza del Pride', href: 'https://www.instagram.com/reel/DcWYpdLkZGo/' },
  },
];

/** La musica, intorno al lavoro. In ordine: la prima scheda è il primo satellite della sfera. */
export const SATELLITES: { title: string; body: string; credit: string; media: CvMedia; link?: { label: string; href: string } }[] = [
  {
    title: 'Chitarra',
    body: 'Suono da quando avevo dieci anni: prima la chitarra, poi batteria, sintetizzatori e pianoforte.',
    credit: 'Festa dell’Arte, 2014. Foto di Giuseppe Benevento',
    media: { src: '/cv-media/satellite-chitarra.jpg', alt: 'Max Caggiano suona la chitarra elettrica su un palco all’aperto, nel 2014' },
  },
  {
    title: 'DJ, come Maktz',
    body: 'Techno melodica e psytrance, con il rock sotto. Ho suonato al Lucus Fest, al Rave delle Comete e al Link di Bologna. Nel 2024 è uscito “Reality Is Nothing”, con Keng.',
    credit: 'Mondragone, 2022. Elaborazione mia su uno scatto di @borderlineishere',
    media: { src: '/cv-media/satellite-dj.jpg', alt: 'Max Caggiano alla console, ritratto in retino' },
    link: { label: 'Vedi su Instagram', href: 'https://www.instagram.com/p/DEh3UsRMV8T/' },
  },
];

export const LINKEDIN_URL = 'https://www.linkedin.com/in/max-caggiano-8572911a0/';
export const CV_PDF = '/max-caggiano-cv.pdf';
