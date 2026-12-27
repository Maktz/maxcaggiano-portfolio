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
  /** Una frase in più, solo sulla parete: nel CV non c'è posto. */
  more?: string;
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
    more: 'Tre serate per freelance, organizzate con LIFE e Studio FIIICO. Niente scaletta: si arriva e si parla di lavoro.',
    media: [
      m('cosmico-badge', 'I badge e la tazza del WanderWork di Potenza'),
      old('freelance-cosmico', 'Video del primo WanderWork in Basilicata, con Cosmico e LIFE', true),
      m('cosmico-locandina', 'La locandina del secondo WanderWork, il 20 febbraio al BeQui Smart Café'),
      m('cosmico-primo', 'Una storia della prima serata, sul profilo di LIFE'),
      m('cosmico-serata', 'I tavoli del WanderWork in una storia di Studio FIIICO'),
    ],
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
    more: 'Le stesse caselle nere tengono tutto: i dj di Bosco Elettronico appesi a un albero, un panino, la storia di una birra. BASIC Records ci ha suonato per Live Sequences e per Halloween.',
    media: [
      m('pipistrello-logo', 'Il marchio del Pipistrello Pub'),
      m('pipistrello-bosco-nero', 'Bosco Elettronico, Urban jungle vol. 2: i nomi dei dj sui rami di un albero nero e arancione'),
      m('pipistrello-bosco-blu', 'Bosco Elettronico, Deep & tech: l’albero azzurro'),
      m('pipistrello-burger', 'Lo Special Angus nel format dei post del Pipistrello'),
      m('pipistrello-bosco-verde', 'Bosco Elettronico, Urban jungle vol. 3: l’albero fatto di foglie'),
      m('pipistrello-stout', 'La Poppels Stout con la sua storia'),
      m('pipistrello-bosco-rosso', 'Bosco Elettronico, House in the wood: l’albero rosso'),
      m('pipistrello-sound-system', 'La serata con Sfinge Sound System'),
    ],
  },
  {
    name: 'Accademia di Belle Arti di Napoli',
    what: 'Segnaletica: targhe, frecce, pianta dei piani',
    more: 'Progetto d’esame del corso di segnaletica, per il diploma di secondo livello in Design della comunicazione pubblica e d’impresa.',
    media: [
      m('aba-napoli-segreteria-vicino', 'La targa della segreteria studenti, sopra lo zoccolo di pietra'),
      m('aba-napoli-targa', 'La targa da vicino: il piano, l’ufficio principale e gli altri sotto'),
      m('aba-napoli-teatro', 'L’ingresso del teatro con la sua targa, e la statua di Ercole dietro il vetro'),
      m('aba-napoli-teatro-targa', 'La targa del teatro da vicino'),
      m('aba-napoli-uscita-vicino', 'La freccia dell’uscita su un pilastro'),
      m('aba-napoli-pianta', 'La pianta del piano accanto alla scala'),
      m('aba-napoli-pianta-dettaglio', 'La pianta da vicino, con la legenda'),
      m('aba-napoli-segreteria', 'Il corridoio della segreteria con la targa'),
      m('aba-napoli-ingresso', 'L’ingresso dell’Accademia prima del progetto: la scritta sulla lapide di marmo si legge appena'),
    ],
  },
  {
    name: 'Borghi del gusto',
    what: 'Guida enogastronomica della Basilicata, 2022',
    more: 'Tesi all’Accademia di Belle Arti di Napoli: 42 indirizzi in cinque itinerari, ognuno con un colore. Rosso per l’Aglianico, giallo per il pane di Matera.',
    media: [
      m('borghi-logo', 'Il marchio di Borghi del gusto: cerchi e mezzi cerchi verdi che formano una b'),
      m('borghi-dolomiti', 'L’apertura dell’itinerario Dolomiti, con il nome in dialetto e Pietrapertosa in bianco e nero'),
      m('borghi-matera', 'La mappa della Murgia materana e la pagina sul pane dei Sassi'),
      m('borghi-colori', 'I cinque itinerari con i loro colori e gli otto pittogrammi della guida'),
      m('borghi-castelmezzano', 'La mappa di Castelmezzano e la pagina sul Volo dell’angelo'),
      m('borghi-vino', 'Gli indirizzi per il vino, con i cerchi che fanno da voto'),
      m('borghi-costruzione', 'La costruzione del marchio: un cerchio per i borghi storici, uno per i sapori tipici'),
      m('borghi-crusco', 'La mappa del Pollino e la pagina sul peperone crusco'),
    ],
  },
  {
    name: 'Dynamic Stasis',
    what: 'Copertina di Polysequence',
    media: [m('dynamic-stasis-polysequence', 'La copertina di Polysequence, di Dynamic Stasis')],
  },
  {
    name: 'Luci e Forme',
    what: 'Strategia digitale, foto e video, Potenza, 2024–2025',
    more: 'Per il Black Friday 2025 le lampade sono finite su un altro pianeta. A novembre le vendite online sono salite del 114% sul mese prima.',
    media: [
      { ...m('luci-e-forme-space', 'Il video di Space Black Month: una lampada in volo su un deserto arancione'), video: '/tutti/luci-e-forme-space.mp4' },
      m('luci-e-forme-pipistrello', 'Space Black Month: la lampada Pipistrello accesa fra le rocce'),
      m('luci-e-forme-nesso', 'Space Black Month: la Nesso viola'),
      m('luci-e-forme-risultati', 'Il pannello del negozio online, novembre 2025: vendite +114%, ordini +65%, prodotti venduti +33%'),
      m('luci-e-forme-kd28', 'Space Black Month: le KD28 di Kartell'),
      m('luci-e-forme-arco', 'Space Black Month: la Arco sotto due soli'),
      m('luci-e-forme-eclisse', 'Space Black Month: la Eclisse arancione'),
      m('luci-e-forme-taccia', 'Space Black Month: la Taccia'),
      old('freelance-luci-e-forme', 'Lampade a sospensione dorate fotografate per Luci e Forme'),
    ],
  },
  {
    name: 'Taste of Italy',
    what: 'Packaging, Volketswil, 2021',
    media: [old('freelance-taste-of-italy', 'Confezioni di pasta Taste of Italy')],
  },
  {
    name: 'Number One',
    what: 'Logo e menu per un community bar',
    more: 'Nella piazza davanti BASIC Records ha organizzato Ravemas e Techlodic.',
    media: [m('number-one-logo', 'Il logo di Number One: la E di ONE è fatta di tre barre, l’ultima gialla'), m('number-one-menu', 'Il menu pieghevole di Number One')],
  },
  {
    name: 'Busami Beauty',
    what: 'Contenuti social, Potenza, con l’agenzia Next Be, 2025',
    more: 'Un carosello per due appuntamenti, un open day e un corso. Affiancati, i due post fanno un volto solo.',
    media: [m('busami-carosello', 'Carosello Instagram per Busami Beauty: Open Day Nails e Corso acrygel, due post che insieme formano un volto')],
  },
];
