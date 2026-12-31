// I risultati di un progetto arrivano da Sanity come frasi intere: "350 partecipanti nel 2026".
// Qui il numero si separa dalle parole, così in cima alla scheda si legge prima quanto e poi cosa.

const NUMBER = /^((?:(?:oltre|quasi|circa|più di)\s+(?:(?:il|i|la|le)\s+)?)?\d[\d.,]*\s?(?:%|€|K|M|mila|milioni)?)(?:\s+(.*))?$/iu;

/** Quanto vale una cifra scritta all'italiana: "107.000" è centosettemila, "6,5%" sei e mezzo. Serve a misurare le barre. */
export const amountOf = (value: string): number => Number.parseFloat(value.replace(/[^\d.,]/g, '').replace(/\./g, '').replace(',', '.')) || 0;

/** "Oltre 560.000" è una parola e un numero: la parola sta sopra, piccola, e il numero si legge grande. */
export const splitFigure = (figure: string): { lead: string; number: string } => {
  const m = figure.match(/^([^\d+\-−]*?)\s*([+\-−]?\d.*)$/u);
  return m ? { lead: m[1].trim(), number: m[2] } : { lead: '', number: figure };
};

/** La cifra e le parole che la spiegano. Senza un numero in testa resta solo la frase. */
export const splitResult = (value: string, label = ''): { figure: string; words: string } => {
  const v = value.trim();
  if (label.trim()) return { figure: v, words: label.trim() };
  const m = v.match(NUMBER);
  return m ? { figure: m[1].trim(), words: (m[2] ?? '').trim() } : { figure: '', words: v };
};
