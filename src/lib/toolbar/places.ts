// Le voci della barra in fondo: i capitoli, ognuno con le sue tappe. Un capitolo senza tappe è una pagina a sé.

export interface Stop {
  /** il nome intero, quello che sta grande nella pagina */
  name: string;
  /** come si legge nella barra: una parola */
  short: string;
}

export interface Chapter {
  label: string;
  /** vuoto per le voci che sono una pagina a sé */
  stops: Stop[];
  href?: string;
}

/** Un posto lungo il bordo del pianeta. */
export interface Place {
  /** il nome piccolo sotto al capitolo; vuoto dove il capitolo è una voce sola e il suo nome basta */
  name: string;
  /** quello che si legge a riposo, quando si vede un nome solo */
  calm: string;
  chapter: number;
  /** la tappa, contandole tutte in fila; −1 per le pagine a sé */
  stop: number;
}

export const placesOf = (chapters: Chapter[]): Place[] => {
  let stop = 0;
  return chapters.flatMap(({ label, stops }, chapter): Place[] =>
    stops.length
      // appena arrivati non serve sapere dove si è, serve sapere che lì c'è il menu
      ? stops.map((s) => ({ name: stops.length > 1 ? s.short : '', calm: stop ? s.short : 'Menu', chapter, stop: stop++ }))
      : [{ name: '', calm: label, chapter, stop: -1 }]);
};

/** Il primo posto di ogni capitolo. */
export const firstOf = (chapters: Chapter[], places: Place[]): number[] => chapters.map((_, n) => places.findIndex((p) => p.chapter === n));
