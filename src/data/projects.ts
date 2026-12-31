import type { Shot } from './stage';

export interface GalleryItem {
  tipo: 'immagine' | 'video';
  url: string;
  /** Rapporto larghezza/altezza, se noto dal CMS. Altrimenti si misura al caricamento. */
  ratio?: number;
}

/** Una grafica di processo: spiega un punto preciso del racconto, dove l'autore ha scritto [[tag]]. */
export interface ProcessFigure {
  tag: string;
  url: string;
  caption: string;
  /** Il tipo (Schizzo, Bozza…): etichetta sopra l'immagine. */
  label: string;
  ratio?: number;
  /** Le pagine, se è un documento da sfogliare invece di una grafica sola. */
  pages?: string[];
  /** I video, se il punto si racconta in movimento. */
  clips?: string[];
  /** I dati, se il punto si racconta con i numeri: nella scheda prendono il posto dell'immagine. */
  rows?: DataRow[];
}

/** Un dato: "107.000", "Aprile", "Mese per mese". Senza `group` è una cifra grande, con è una barra. */
export interface DataRow {
  value: string;
  label: string;
  group?: string;
}

/** Un blocco del Racconto: paragrafo, titoletto, citazione o voce di elenco, con i pezzi in grassetto. */
export interface StoryBlock {
  kind: 'p' | 'h' | 'quote' | 'li';
  spans: { text: string; strong: boolean }[];
}

export interface Project {
  code: string;
  year: string;
  client: string;
  title: string;
  tags: string[];
  kpi: string;
  brief: string;
  role: string;
  timeline: string;
  deliverables: string[];
  strategy: string;
  statementLabel?: string;
  /** Il Racconto strutturato dallo Studio: se c'è, la scheda lo preferisce allo Statement. */
  story?: StoryBlock[];
  processFigures?: ProcessFigure[];
  galleryImages: GalleryItem[];
  /** Le foto a tutto schermo nei lavori, se scelte su Sanity: una per gli schermi larghi, una per il telefono. */
  stage?: { wide?: Shot; tall?: Shot };
  liveUrl: string;
  instagramUrl?: string;
  metrics: { label: string; value: string }[];
}
