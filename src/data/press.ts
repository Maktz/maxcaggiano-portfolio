// Interviste e docenze: due tappe del sito, "Davanti a un microfono" e "Davanti a una platea".
// Il CV prende da qui le righe dei talk, senza le foto.
import type { CvMedia } from './cv';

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

/** Dalle storie in evidenza di Instagram, più i podcast su YouTube. */
export const PRESS: PressItem[] = [
  {
    outlet: 'TGR Basilicata, Rai',
    when: 'Giugno 2026',
    title: 'In studio a Buongiorno Regione per LIFE Design Festival 2026',
    media: { src: '/cv-media/stampa-tgr-life.jpg', alt: 'LIFE Design Festival ospite nello studio di Buongiorno Regione', href: 'https://www.instagram.com/reel/DZCxo0ki-Xj/' },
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
    media: { src: '/cv-media/stampa-bdc-apertura.jpg', alt: 'La presentazione di LIFE Design Festival 2026, dietro il manifesto con le tracce', href: 'https://www.basilicatadigitalchannel.com/news/interviste/25615-al-via-il-life-festival-2026-tra-identita-lucana-e-connessioni-globali.html' },
  },
  {
    outlet: 'TGR, Rai',
    when: 'Agosto 2026',
    title: 'Servizio sul Potenza Basilicata Pride 2026',
    // il servizio non ha una pagina pubblica: si apre la storia in evidenza
    media: { src: '/cv-media/stampa-tgr-pride.jpg', alt: 'Bandiere arcobaleno davanti al municipio di Potenza, nel servizio del TGR', href: 'https://www.instagram.com/s/aGlnaGxpZ2h0OjE4MDkzNjM1NzUwNDA4NDYw?story_media_id=3972534830494835097' },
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
    media: { src: '/cv-media/stampa-cronache.jpg', alt: 'Lo striscione “Tutte le forme dei corpi” steso a terra prima della partenza del Pride', href: 'https://www.instagram.com/reel/DcWYpdLkZGo/' },
  },
  {
    outlet: 'Yell! Culture Digitali, il podcast',
    when: 'Ottobre 2025',
    title: 'In che modo il design crea valore nel Sud Italia? Con Michele Arleo',
    media: { src: '/cv-media/stampa-yell.jpg', alt: 'La puntata 38 di Yell!, registrata al PUG! Design Fest con Max Caggiano e Michele Arleo', href: 'https://www.youtube.com/watch?v=qssF-ciNqTo' },
  },
  {
    outlet: 'Argomenta, il podcast di UnIdea',
    when: 'Novembre 2026',
    title: 'Con Michele Arleo sull’hackathon Work/Life Balance all’Università della Basilicata',
    media: { src: '/cv-media/stampa-argomenta.jpg', alt: 'Max Caggiano e Michele Arleo con chi conduce Argomenta, sotto le luci al neon', href: 'https://www.youtube.com/watch?v=UtkzkQ-zsv0' },
  },
];

/** `what` è la riga del CV; `where` e `about` sono la didascalia sotto la foto, che è stretta. */
export interface Talk { when: string; what: string; where: string; about: string; media?: CvMedia & { href: string } }

export const TALKS: Talk[] = [
  { when: '2026', what: 'Esperto esterno, Accademia di Belle Arti di Bari', where: 'Accademia di Belle Arti di Bari', about: 'Come si progetta un festival di design', media: { src: '/cv-media/bari.jpg', alt: 'Intervento sul metodo fiiico per progettare un festival del design, Accademia di Belle Arti di Bari', href: 'https://www.instagram.com/p/DYotD00iGIE/' } },
  { when: '2026', what: 'Curatore con Studio FIIICO, hackathon Work/Life Balance, Università della Basilicata', where: 'Università della Basilicata', about: 'Hackathon Work/Life Balance', media: { src: '/cv-media/unibas.jpg', alt: 'Presentazione dell’hackathon Work/Life Balance all’Università della Basilicata, giugno 2026', href: 'https://www.instagram.com/p/DZvME3HNyak/' } },
  { when: '2026', what: 'Esperto esterno in branding per l’orientamento, Istituto Da Vinci Agherbino, Noci', where: 'Da Vinci Agherbino, Noci', about: 'Branding per l’orientamento e FSL', media: { src: '/cv-media/noci.jpg', alt: 'Uno studente al computer lavora ai manifesti “Leave your print wherever you can”, durante l’FSL con Studio FIIICO', href: 'https://www.instagram.com/fiii.co/reel/DZPV78uNfw3/' } },
  { when: '2025', what: 'Speaker, PUG! Design Fest', where: 'PUG! Design Fest', about: 'Il caso LIFE', media: { src: '/cv-media/pug.jpg', alt: 'Grafica di LIFE ospite del PUG! Design Fest', href: 'https://www.instagram.com/p/DOGPZUmiKuR/' } },
  { when: '2025', what: 'Performance “E-Migrazioni”, Festival Città delle 100 Scale', where: 'Città delle 100 Scale', about: 'La performance E-Migrazioni', media: { src: '/cv-media/cento-scale.jpg', alt: 'Locandina di Vibrazioni Urbane al Festival Città delle 100 Scale', href: 'https://www.instagram.com/p/DQHFmHwCLB7/' } },
  { when: '2024', what: 'Speaker, Festival delle Opportunità', where: 'Festival delle Opportunità', about: 'Speaker', media: { src: '/cv-media/opportunita.jpg', alt: 'Max Caggiano parla al Festival delle Opportunità', href: 'https://www.instagram.com/reel/DAJQhtDsFpf/' } },
];

/** Una scheda della striscia: una foto o una frase, chi l'ha pubblicata o quando, e dove porta. */
export interface Voice { /** vuoto se non c'è una pagina da aprire */ href: string; top: string; text: string; media?: CvMedia; /** larghezza su altezza della foto */ ratio?: number; /** quanto è alta rispetto alla striscia: 1, se manca */ scale?: number }

const press = (i: number): Voice => ({ href: PRESS[i].media.href, top: `${PRESS[i].outlet}, ${PRESS[i].when.toLowerCase()}`, text: PRESS[i].title, media: PRESS[i].media, ratio: 16 / 9 });
const talk = (i: number): Voice => ({ href: TALKS[i].media?.href ?? '', top: `${TALKS[i].where}, ${TALKS[i].when}`, text: TALKS[i].about, media: TALKS[i].media, ratio: TALKS[i].media ? 4 / 5 : undefined });
const quote = (i: number): Voice => ({ href: PRESS_QUOTES[i].href, top: `${PRESS_QUOTES[i].source}, ${PRESS_QUOTES[i].about}`, text: PRESS_QUOTES[i].text });

/** L'ordine della striscia: le interviste davanti alla stessa torre stanno lontane fra loro, le frasi nel mezzo. */
export const INTERVIEWS: Voice[] = [press(0), press(7), quote(0), press(2), press(6), press(1), quote(1), press(5), press(3), press(4)];
/**
 * "Nasco fotografo": sei foto sue, in ordine di data. Poche e grandi: le più forti prendono tutta l'altezza della striscia,
 * le altre due terzi, come in un libro di fotografia. Le opere e i progetti stanno nelle loro sezioni.
 */
const SMALL = 0.66;
const shot = (src: string, ratio: number, top: string, text: string, alt: string, scale?: number): Voice => ({ href: '', top, text, ratio, scale, media: { src: `/storia/${src}.jpg`, alt } });
export const ORIGINS: Voice[] = [
  shot('skate', 1, 'Ottobre 2013', 'Tre spettatori in prima fila', 'Uno skater a mezz’aria, tagliato dall’inquadratura, davanti a tre anziani seduti su una panchina'),
  shot('bmx', 1.11, 'Marzo 2014', 'Di notte, al coperto', 'Un ragazzo in BMX in volo sopra una rampa gialla, di notte, sotto un soffitto di cemento'),
  { href: '', top: 'Dal 2013', scale: SMALL, text: 'Avevo una macchina fotografica e aspettavo che succedesse qualcosa: un salto, una protesta, una sera a Genova. Poi ho voluto costruire i posti in cui le cose succedono.' },
  shot('rampa', 1.5, 'Settembre 2014', 'Un secondo prima della rampa', 'Una BMX sulla ruota posteriore davanti a una rampa di legno, in controluce', SMALL),
  shot('protesta', 0.667, 'Potenza, dicembre 2014', 'Il corteo contro lo Sblocca Italia', 'La folla di spalle riempie un viale di Potenza, sotto un cielo di nuvole'),
  shot('genova', 0.667, 'Genova, gennaio 2015', 'La trattoria, vista da dietro', 'Un vicolo di Genova pieno di gente, sotto un’insegna al neon letta al contrario', SMALL),
  shot('cemento', 1.5, 'Potenza, settembre 2016', 'Cemento a vista, in fondo alle linee di una copertura', 'Un palazzo in cemento a vista, in bianco e nero, in fondo alle linee di una copertura'),
];
export const LECTURES: Voice[] = TALKS.map((_, i) => talk(i));
