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
    what: 'Marchio, digitale e packaging, Potenza, 2020–2022',
    more: 'Nel 2016 era un ingranaggio con una G dentro. Nel 2021 l’ho riprogettato con un solo spessore e qualche cerchio, e ho tenuto la elle che abbraccia la o.',
    // la costruzione è misurata sul marchio pubblicato il 31 marzo 2021: la o e la e hanno lo stesso cerchio, la G è il doppio
    media: [
      m('glove-insegna', 'L’insegna di Glove'),
      m('glove-storia', 'I quattro marchi di Glove: l’ingranaggio del 2016, le versioni con la G graziata del 2017 e del 2019, quello riprogettato nel 2021'),
      m('glove-costruzione', 'La costruzione del marchio Glove: ogni lettera nasce da un cerchio e ha lo stesso spessore'),
      m('glove-abbraccio', 'Il dettaglio della elle: la coda è lo spazio fra due cerchi e gira attorno alla o'),
      m('glove-salone', 'Il salone di Glove, con i marchi Glove e Sicura montati alle pareti'),
      m('glove-sicura', 'I flaconi di Sicura, la linea per capelli di Glove'),
      m('glove-wedding', 'Le wedding card di Glove, con il marchio in oro'),
      m('glove-profilo', 'Il profilo Instagram di Glove, con le icone progettate per le storie in evidenza'),
    ],
  },
  {
    name: 'DolceLupo',
    what: 'Video, Tito, 2023',
    more: 'Siamo in falegnameria. Una sagoma ripassata a matita, la sega a nastro, e l’asse diventa una testa di lupo su cui si taglia il cioccolato.',
    media: [old('freelance-dolcelupo', 'Video DolceLupo: in falegnameria un’asse di legno diventa il tagliere per il cioccolato', true)],
  },
  {
    name: 'Studio Legale De Bonis',
    what: 'Brand, Potenza, 2024',
    more: 'Le iniziali dello studio sono diventate una colonna: due aste e due barre sopra, tutte dello stesso spessore. Sta sulla porta, sui biglietti e in testa alle lettere.',
    media: [
      m('de-bonis-vetro', 'Il marchio dello Studio Legale De Bonis sulla porta a vetri'),
      m('de-bonis-colonna', 'La costruzione del monogramma: la D e la B sono le aste di una colonna, sopra ci sono due barre sullo stesso asse'),
      m('de-bonis-biglietti', 'I biglietti da visita dello studio, uno blu e uno avorio'),
      m('de-bonis-lettere', 'La carta intestata nelle due versioni, avorio e blu'),
      m('de-bonis-marchio', 'Il marchio completo dello Studio Legale De Bonis'),
      m('de-bonis-carta', 'Il marchio in rilievo su un cartoncino blu'),
    ],
  },
  {
    name: 'Q-Factor',
    what: 'Identità per serate e dischi',
    more: 'Container, capannoni e gru, bruciati in arancio e viola. La stessa trama passa dal primo post al manifesto, dalla copertina del disco alla camicia.',
    media: [
      m('q-factor-introducing', 'Il primo post di Q-Factor: “introducing Q-Factor, finest industrial pulse” su un container arancio e viola'),
      m('q-factor-volantino', 'Il volantino della prima serata, con Syne, Drude, Fichr e Luca Valdeno, lasciato sul cofano di un’auto sotto i tergicristalli'),
      m('q-factor-vinile', 'Il vinile di Q-Factor fra i dischi di un negozio'),
      m('q-factor-post', 'Il post della prima serata, con Syne, Drude, Fichr e Luca Valdeno'),
      m('q-factor-camicia', 'La camicia di Q-Factor, fronte e retro, con la sigla Q-F sotto il colletto'),
      m('q-factor-copertina', 'La copertina della prima uscita, RLS 0001'),
      m('q-factor-manifesti', 'I manifesti di Q-Factor attaccati in un ascensore'),
    ],
  },
  {
    name: 'BeQui Smart Café',
    what: 'Grafiche e menu, art direction di Michele Arleo, 2026',
    more: 'Il bar accetta i buoni pasto, e due mani ne reggono uno come un trofeo. Il menu cambia ogni giorno, il blu e il rosa restano.',
    media: [old('freelance-bequi', 'Grafiche per BeQui Smart Café: menu del giorno, buoni pasto e Sit-in Coffee')],
  },
  {
    name: 'Lucus Fest',
    what: 'Festival di BASIC Records, volantini e social, 2022',
    more: 'Tre giorni di luglio in un agriturismo di Vaglio, sotto un albero e un colibrì. Nel pieghevole ci sono gli artisti, i laboratori e dove piantare la tenda.',
    media: [
      m('lucus-volantino', 'Il pieghevole del Lucus Fest 2022'),
      m('lucus-marchio', 'L’albero e il colibrì del Lucus Fest'),
      m('lucus-social', 'Il profilo Instagram del Lucus Fest su due telefoni'),
    ],
  },
  {
    name: 'Consulte studentesche',
    what: 'Logo e social per il 30° anniversario, Potenza, 2026',
    more: 'Un convegno al liceo Flacco, con un deputato e i consiglieri fra i relatori e gli studenti ad ascoltare. Doveva essere istituzionale e leggersi bene anche con la dislessia: i titoli sono in Incostant, di Type01. Il marchio è il numero, con il tricolore sotto.',
    media: [
      m('consulte-marchio', 'Il marchio del 30° anniversario delle consulte studentesche, bianco su blu con il tricolore'),
      m('consulte-locandina', 'La locandina del convegno “Una voce che resta”, il 10 ottobre 2026 al Liceo Flacco di Potenza'),
      m('consulte-speranza', 'La grafica del relatore Roberto Speranza'),
      m('consulte-programma', 'Il programma del convegno con gli interventi'),
      m('consulte-chiorazzo', 'La grafica del relatore Angelo Chiorazzo'),
      m('consulte-smaldone', 'La grafica del relatore Pierluigi Smaldone'),
    ],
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
    name: 'Dynamic Stasis',
    what: 'Copertina di Polysequence',
    more: 'Punti rossi e blu che si disturbano a vicenda. Guardala un momento: la grafica si muove, e lei è ferma.',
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
    more: 'Pasta italiana venduta in Svizzera. La confezione è trasparente: prima del nome vedi il formato.',
    media: [old('freelance-taste-of-italy', 'Confezioni di pasta Taste of Italy')],
  },
  {
    name: 'Busami Beauty',
    what: 'Contenuti social, Potenza, con l’agenzia Next Be, 2025',
    more: 'Un open day e un corso, a una settimana l’uno dall’altro. Ogni appuntamento ha metà del volto: per vederlo intero devi scorrere.',
    media: [
      m('busami-telefoni', 'Due telefoni affiancati con le due pagine del carosello di Busami Beauty: metà volto per ciascuno'),
      m('busami-carosello', 'Il carosello per Busami Beauty: Open Day Nails e Corso acrygel, due pagine che insieme formano un volto'),
    ],
  },
];
