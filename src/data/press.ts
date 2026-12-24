// Interviste, servizi e docenze: la tappa "Ne parlo in giro" del sito. Il CV prende da qui le righe dei talk, senza le foto.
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

export interface Talk { when: string; what: string; media?: CvMedia & { href: string } }

export const TALKS: Talk[] = [
  { when: '2026', what: 'Esperto esterno, Accademia di Belle Arti di Bari', media: { src: '/cv-media/bari.jpg', alt: 'Intervento sul metodo fiiico per progettare un festival del design, Accademia di Belle Arti di Bari', href: 'https://www.instagram.com/p/DYotD00iGIE/' } },
  { when: '2026', what: 'Curatore con Studio FIIICO, hackathon Work/Life Balance, Università della Basilicata', media: { src: '/cv-media/unibas.jpg', alt: 'Presentazione dell’hackathon Work/Life Balance all’Università della Basilicata, giugno 2026', href: 'https://www.instagram.com/p/DZvME3HNyak/' } },
  { when: '2026', what: 'Esperto di brand identity, Istituto Da Vinci Agherbino, Noci' },
  { when: '2025', what: 'Speaker, PUG! Design Fest', media: { src: '/cv-media/pug.jpg', alt: 'Grafica di LIFE ospite del PUG! Design Fest', href: 'https://www.instagram.com/p/DOGPZUmiKuR/' } },
  { when: '2025', what: 'Speaker, Festival Città delle 100 Scale', media: { src: '/cv-media/cento-scale.jpg', alt: 'Locandina di Vibrazioni Urbane al Festival Città delle 100 Scale', href: 'https://www.instagram.com/p/DQHFmHwCLB7/' } },
  { when: '2024', what: 'Speaker, Festival delle Opportunità', media: { src: '/cv-media/opportunita.jpg', alt: 'Max Caggiano parla al Festival delle Opportunità', href: 'https://www.instagram.com/reel/DAJQhtDsFpf/' } },
];

/** Una scheda della striscia: una foto o una frase, chi l'ha pubblicata o quando, e dove porta. */
export interface Voice { href: string; top: string; text: string; media?: CvMedia; /** larghezza su altezza della foto */ ratio?: number }

const press = (i: number): Voice => ({ href: PRESS[i].media.href, top: `${PRESS[i].outlet}, ${PRESS[i].when.toLowerCase()}`, text: PRESS[i].title, media: PRESS[i].media, ratio: 16 / 9 });
const SHOWN = TALKS.filter((t) => t.media);
const talk = (i: number): Voice => ({ href: SHOWN[i].media!.href, top: SHOWN[i].when, text: SHOWN[i].what, media: SHOWN[i].media, ratio: 4 / 5 });
const quote = (i: number): Voice => ({ href: PRESS_QUOTES[i].href, top: `${PRESS_QUOTES[i].source}, ${PRESS_QUOTES[i].about}`, text: PRESS_QUOTES[i].text });

/** L'ordine della striscia: orizzontali, verticali e frasi si alternano. */
export const VOICES: Voice[] = [press(0), talk(0), quote(0), press(1), talk(1), press(3), talk(2), quote(1), press(5), talk(3), press(2), talk(4), press(4)];
