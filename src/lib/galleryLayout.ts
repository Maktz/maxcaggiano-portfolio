// Galleria a colonne fisse, con colonne sfalsate verticalmente (masonry).
//
// - Colonne di larghezza fissa: 3 su desktop, 2 su tablet, 1 su telefono.
// - Ogni foto va nella colonna più corta: le altezze si adattano ai file.
// - Le colonne dispari partono più in basso, di una quota fissa: la griglia è sfalsata.
// - Nessun ritaglio: ogni elemento mantiene la sua proporzione.
// - La prima immagine, se orizzontale, occupa tutta la larghezza sopra la griglia.

export interface PlacedItem {
  /** Indice dell'elemento nell'array di partenza. */
  index: number;
  width: number;
  height: number;
}

export interface GalleryColumn {
  /** Quota fissa di partenza, in px: le colonne dispari scendono. */
  offset: number;
  items: PlacedItem[];
}

export interface GalleryLayout {
  /** Prima immagine a tutta larghezza, se orizzontale. */
  featured: PlacedItem | null;
  columns: GalleryColumn[];
  colWidth: number;
  columnCount: number;
}

export interface LayoutOptions {
  /** Larghezza disponibile, in px. */
  containerWidth: number;
  /** Altezza della finestra, in px. */
  viewportHeight: number;
  /** Spazio fra le celle, in px. */
  gap: number;
}

/** Altezza massima di un singolo elemento, come frazione della finestra. */
const MAX_ITEM_HEIGHT = 0.85;
/** Quota di sfalsamento delle colonne dispari, come frazione della finestra. */
const STAGGER = 0.06;

const clampRatio = (ratio: number): number => Math.min(4, Math.max(0.3, ratio || 1));

function columnCountFor(width: number): number {
  if (width >= 900) return 3;
  if (width >= 560) return 2;
  return 1;
}

export function composeGallery(ratios: number[], options: LayoutOptions): GalleryLayout {
  const { containerWidth: W, viewportHeight: vh, gap } = options;
  const empty: GalleryLayout = { featured: null, columns: [], colWidth: 0, columnCount: 1 };
  if (ratios.length === 0 || !(W > 0) || !(vh > 0)) return empty;

  const columnCount = columnCountFor(W);
  const colWidth = (W - gap * (columnCount - 1)) / columnCount;
  const maxH = MAX_ITEM_HEIGHT * vh;
  const stagger = Math.round(STAGGER * vh);

  const columns: GalleryColumn[] = Array.from({ length: columnCount }, (_, c) => ({
    offset: c % 2 === 1 ? stagger : 0,
    items: [],
  }));
  const heights = columns.map((col) => col.offset);

  // Dimensioni di un elemento in una colonna: larghezza piena se ci sta,
  // altrimenti limitata in altezza e centrata. Nessun ritaglio.
  const sized = (ratio: number, maxWidth: number): { width: number; height: number } => {
    let height = Math.min(maxWidth / ratio, maxH);
    let width = height * ratio;
    if (width > maxWidth) {
      width = maxWidth;
      height = width / ratio;
    }
    return { width, height };
  };

  // 1) Prima immagine orizzontale: tutta la larghezza.
  let featured: PlacedItem | null = null;
  let start = 0;
  const first = clampRatio(ratios[0]);
  if (first >= 1) {
    const { width, height } = sized(first, W);
    featured = { index: 0, width, height };
    start = 1;
  }

  // 2) Resto: ciascuno nella colonna più corta, in ordine di arrivo.
  for (let i = start; i < ratios.length; i++) {
    const ratio = clampRatio(ratios[i]);
    let target = 0;
    for (let c = 1; c < columnCount; c++) {
      if (heights[c] < heights[target]) target = c;
    }
    const { width, height } = sized(ratio, colWidth);
    columns[target].items.push({ index: i, width, height });
    heights[target] += height + gap;
  }

  return { featured, columns, colWidth, columnCount };
}
