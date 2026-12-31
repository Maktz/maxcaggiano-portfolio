// Le voci della barra in fondo: le sezioni, ognuna con le sue tappe.

export interface Stop {
  /** il nome intero, quello che sta grande nella pagina */
  name: string;
  /** come si legge nella barra: una parola */
  short: string;
  /** la copertina quadrata: la ritaglia scripts/covers.mjs */
  cover: string;
}

export interface Chapter {
  label: string;
  stops: Stop[];
}

/** Una tappa con il suo posto nel percorso, contandole tutte in fila. */
export interface Place extends Stop {
  stop: number;
  chapter: number;
}

export const placesOf = (chapters: Chapter[]): Place[] =>
  chapters.flatMap((c, chapter) => c.stops.map((s) => ({ ...s, chapter }))).map((s, stop) => ({ ...s, stop }));
