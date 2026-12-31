import type { SanityImageSource } from '@sanity/image-url';

// FORMA DEL DOCUMENTO SANITY.
//
// Sono i campi così come arrivano da Sanity, cioè NON come la UI li vuole:
// `projectCode` qui si chiama `code`, lo `statement` qui si chiama `strategy`,
// `keyMetrics` qui si chiama `metrics`. Il rename non avviene in GROQ ma in
// mapProject, e la ragione è che i nomi delle due parti possono divergere
// senza che nessuno se ne accorga: tenere qui i nomi grezzi rende evidente
// quale dei due è il nome dello schema e quale è quello scelto dal design.
//
// Tutto è opzionale e ammette il vuoto, perché un campo in Sanity è sempre
// "non ancora compilato" finché l'editor non lo riempie. Un documento senza
// `title` o senza immagini è un caso reale, non un errore da far esplodere.
export interface SanityKeyMetric {
  value?: string | null;
  label?: string | null;
}

/** Elemento della galleria come viene proiettato da GROQ (immagine o file/video). */
export interface SanityGalleryItem {
  _type?: string | null;
  asset?: { _ref?: string } | null;
  hotspot?: unknown;
  crop?: unknown;
  url?: string | null;
  mimeType?: string | null;
  width?: number | null;
  height?: number | null;
}

/** Un blocco del Racconto, come lo restituisce la query: stile, eventuale elenco e pezzi di testo. */
export interface SanityStoryBlock {
  style?: string | null;
  listItem?: string | null;
  children?: { text?: string | null; marks?: string[] | null }[] | null;
}

/** Una foto a tutto schermo: il punto da tenere in vista e il ritaglio si scelgono nello Studio. */
export interface SanityStageImage {
  url?: string | null;
  width?: number | null;
  height?: number | null;
  hotspot?: { x?: number; y?: number } | null;
  crop?: { top?: number; bottom?: number; left?: number; right?: number } | null;
  named?: boolean | null;
}

/** Grafica di processo: richiamata nel testo con [[tag]]. */
export interface SanityProcessImage {
  tag?: string | null;
  caption?: string | null;
  kind?: string | null;
  url?: string | null;
  width?: number | null;
  height?: number | null;
  pages?: (string | null)[] | null;
  clips?: (string | null)[] | null;
  rows?: { value?: string | null; label?: string | null; group?: string | null }[] | null;
}

export interface SanityProject {
  _id: string;
  _type?: string;
  /** Ordine manuale opzionale. Se assente, si conta sull'ordinamento per anno. */
  order?: number | null;
  projectCode?: string | null;
  title?: string | null;
  year?: string | number | null;
  client?: string | null;
  role?: string | null;
  timeline?: string | null;
  deliverables?: string[] | null;
  /** Testo lungo, mostrato nel modal come dichiarazione d'art direction. */
  statement?: string | null;
  tags?: string[] | null;
  liveUrl?: string | null;
  instagramUrl?: string | null;
  /** Opzionale: se assente, derivato dal primo keyMetric. */
  kpi?: string | null;
  /** Etichetta personalizzata della dichiarazione (solo progetti specifici). */
  statementLabel?: string | null;
  /** Opzionale: se assente, derivato da `statement` troncato. */
  brief?: string | null;
  story?: SanityStoryBlock[] | null;
  mainImage?: SanityImageSource | null;
  stageWide?: SanityStageImage | null;
  stageTall?: SanityStageImage | null;
  gallery?: SanityGalleryItem[] | null;
  processImages?: SanityProcessImage[] | null;
  keyMetrics?: SanityKeyMetric[] | null;
}

/**
 * Query dei progetti: tutto quello che serve a card e modal, in una volta sola.
 *
 * Le proiezioni sono esplicite anche dove il campo ha lo stesso nome (`title`,
 * `client`, `role`...): senza, la query restituirebbe l'intero documento, cioè
 * ogni campo presente nello schema anche se non richiesto. Oggi sembra
 * inutile, ma è il modo in cui un campo nuovo entra nel payload — e nel
 * bundle — senza che nessuno lo decida.
 *
 * `gallery` è dereferenziato (`asset->`) per ogni elemento: serve sia per le
 * immagini sia per i video, perché il video non ha un URL costruibile dal solo
 * `_ref` come le immagini. Il costo è una dereferenziazione in più per elemento
 * della galleria, dentro la stessa query (nessuna richiesta aggiuntiva).
 */
export const PROJECTS_QUERY = /* groq */ `
  *[_type == "project" && !(_id in path("drafts.**"))] | order(coalesce(order, 999999) asc, year desc, projectCode asc) {
    _id,
    order,
    projectCode,
    title,
    year,
    client,
    role,
    timeline,
    deliverables,
    statement,
    statementLabel,
    "story": story[_type == "block"]{ style, listItem, "children": children[]{ text, marks } },
    tags,
    liveUrl,
    instagramUrl,
    kpi,
    brief,
    mainImage,
    "stageWide": stageWide{ "url": asset->url, "width": asset->metadata.dimensions.width, "height": asset->metadata.dimensions.height, hotspot, crop, named },
    "stageTall": stageTall{ "url": asset->url, "width": asset->metadata.dimensions.width, "height": asset->metadata.dimensions.height, hotspot, crop, named },
    "gallery": gallery[]{ ..., "url": asset->url, "mimeType": asset->mimeType, "width": asset->metadata.dimensions.width, "height": asset->metadata.dimensions.height },
    "processImages": processImages[]{ tag, caption, kind, "url": image.asset->url, "width": image.asset->metadata.dimensions.width, "height": image.asset->metadata.dimensions.height, "pages": pages[].asset->url, "clips": clips[].asset->url, rows[]{ value, label, group } },
    keyMetrics[] { value, label }
  }
`;

/**
 * Un solo progetto, per un eventuale caricamento puntuale.
 * Stessa proiezione della lista: due query diverse per lo stesso documento
 * finirebbero per restituire campi diversi, e il caso si romperebbe in modo
 * difficile da diagnosticare (funziona in lista, non in dettaglio).
 */
export const PROJECT_BY_ID_QUERY = /* groq */ `
  *[_type == "project" && _id == $id][0] {
    _id,
    order,
    projectCode,
    title,
    year,
    client,
    role,
    timeline,
    deliverables,
    statement,
    statementLabel,
    "story": story[_type == "block"]{ style, listItem, "children": children[]{ text, marks } },
    tags,
    liveUrl,
    instagramUrl,
    kpi,
    brief,
    mainImage,
    "stageWide": stageWide{ "url": asset->url, "width": asset->metadata.dimensions.width, "height": asset->metadata.dimensions.height, hotspot, crop, named },
    "stageTall": stageTall{ "url": asset->url, "width": asset->metadata.dimensions.width, "height": asset->metadata.dimensions.height, hotspot, crop, named },
    "gallery": gallery[]{ ..., "url": asset->url, "mimeType": asset->mimeType, "width": asset->metadata.dimensions.width, "height": asset->metadata.dimensions.height },
    "processImages": processImages[]{ tag, caption, kind, "url": image.asset->url, "width": image.asset->metadata.dimensions.width, "height": image.asset->metadata.dimensions.height, "pages": pages[].asset->url, "clips": clips[].asset->url, rows[]{ value, label, group } },
    keyMetrics[] { value, label }
  }
`;
