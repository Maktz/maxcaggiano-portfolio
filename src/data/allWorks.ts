// Tutti i lavori, non solo i sei con una scheda. È la fonte anche per i committenti del CV: un nome o un anno si corregge qui.
// Cosa, quando e dove vengono dal CV; dove il CV non dice niente si scrive solo quello che si vede nei file del lavoro.

export interface WorkMedia {
  src: string;
  alt: string;
  /** Video muto: `src` ne resta la copertina. */
  video?: string;
}

export interface OtherWork {
  name: string;
  what: string;
  media: WorkMedia[];
}

const m = (file: string, alt: string): WorkMedia => ({ src: `/tutti/${file}.jpg`, alt });
const old = (file: string, alt: string, video = false): WorkMedia => ({
  src: `/cv-media/${file}.jpg`,
  alt,
  ...(video ? { video: `/cv-media/${file}.mp4` } : {}),
});

/** Dopo i sei con la scheda. L'ordine alterna colori e formati: si guardano uno dopo l'altro. */
export const OTHER_WORKS: OtherWork[] = [
  {
    name: 'Cosmico',
    what: 'WanderWork, eventi e video, Potenza, 2025–2026',
    media: [old('freelance-cosmico', 'Video del primo WanderWork in Basilicata, con Cosmico e LIFE', true)],
  },
  {
    name: 'Glove',
    what: 'Identità digitale e packaging, Potenza, 2020–2022',
    media: [
      m('glove-sicura', 'I flaconi di Sicura, la linea per capelli di Glove'),
      m('glove-insegna', 'L’insegna di Glove'),
      m('glove-essere', 'Un lookbook di Glove aperto'),
    ],
  },
  {
    name: 'DolceLupo',
    what: 'Video e packaging, Tito, 2023',
    media: [
      m('dolcelupo-scatola', 'Le confezioni di cioccolato DolceLupo dentro una scatola di legno'),
      old('freelance-dolcelupo', 'Video DolceLupo: il tagliere prende forma in falegnameria e accoglie le confezioni', true),
    ],
  },
  {
    name: 'Studio Legale De Bonis',
    what: 'Brand, Potenza, 2024',
    media: [m('de-bonis-vetro', 'Il marchio dello Studio Legale De Bonis sulla porta a vetri'), m('de-bonis-carta', 'Il marchio in rilievo su un cartoncino blu')],
  },
  {
    name: 'Poche Parole',
    what: 'Marchio, menu e insegna per un caffè',
    media: [
      m('poche-parole-bicchiere', 'Il bicchiere da asporto di Poche Parole'),
      m('poche-parole-insegna', 'L’insegna di Poche Parole'),
      m('poche-parole-menu', 'Il menu pieghevole di Poche Parole'),
    ],
  },
  {
    name: 'Q-Factor',
    what: 'Vinile e manifesti',
    media: [m('q-factor-vinile', 'Il vinile di Q-Factor fra i dischi di un negozio'), m('q-factor-manifesti', 'I manifesti di Q-Factor attaccati in un ascensore')],
  },
  {
    name: 'BeQui Smart Café',
    what: 'Grafiche e menu, art direction di Michele Arleo, 2026',
    media: [old('freelance-bequi', 'Grafiche per BeQui Smart Café: menu del giorno, buoni pasto e Sit-in Coffee')],
  },
  {
    name: 'Lucus Fest',
    what: 'Il festival di BASIC Records, a Vaglio: volantini e social, 2022',
    media: [
      m('lucus-volantino', 'Il pieghevole del Lucus Fest 2022'),
      m('lucus-marchio', 'L’albero e il colibrì del Lucus Fest'),
      m('lucus-social', 'Il profilo Instagram del Lucus Fest su due telefoni'),
    ],
  },
  {
    name: 'Consulte studentesche',
    what: 'Logo per il 30° anniversario, Potenza, 2026',
    media: [old('freelance-consulte', 'Marchio e locandina per il 30° anniversario delle consulte studentesche')],
  },
  {
    name: 'Pipistrello Pub',
    what: 'Identità digitale, Potenza, 2022–2025',
    media: [
      m('pipistrello-beer-forest', 'Locandina di Beer Forest per il Pipistrello Pub'),
      m('pipistrello-aperipark', 'Locandina di Aperipark per il Pipistrello Pub'),
      old('freelance-pipistrello', 'Locandine di Bosco Elettronico e del concerto di Leanna'),
    ],
  },
  {
    name: 'Accademia di Belle Arti di Napoli',
    what: 'Progetto di segnaletica',
    media: [m('aba-napoli-teatro', 'La targa del teatro, Accademia di Belle Arti di Napoli'), m('aba-napoli-pianta', 'La pianta dell’Accademia accanto alla scala')],
  },
  {
    name: 'Dynamic Stasis',
    what: 'Marchio e copertina di Polysequence',
    media: [
      m('dynamic-stasis-polysequence', 'La copertina di Polysequence, di Dynamic Stasis'),
      m('dynamic-stasis-adesivi', 'Adesivi con il marchio Dynamic Stasis'),
      m('dynamic-stasis-vinile', 'Il marchio Dynamic Stasis su un vinile bianco'),
    ],
  },
  {
    name: 'Luci e Forme',
    what: 'Identità digitale, foto e video, Potenza, 2024–2025',
    media: [old('freelance-luci-e-forme', 'Lampade a sospensione dorate fotografate per Luci e Forme')],
  },
  {
    name: 'Taste of Italy',
    what: 'Packaging, Volketswil, 2021',
    media: [old('freelance-taste-of-italy', 'Confezioni di pasta Taste of Italy')],
  },
  {
    name: 'Number One',
    what: 'Menu e biglietti per un community bar',
    media: [m('number-one-menu', 'Il menu pieghevole di Number One')],
  },
  {
    name: 'Busami Beauty',
    what: 'Campagne e locandine, con l’agenzia Next Be',
    media: [old('nextbe', 'Open Day Nails e Corso acrygel per Busami Beauty: due locandine che affiancate formano un solo volto')],
  },
];
