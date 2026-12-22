// I risultati di un progetto arrivano da Sanity come frasi intere: "350 partecipanti nel 2026".
// Qui il numero si separa dalle parole, così in cima alla scheda si legge prima quanto e poi cosa.

const NUMBER = /^((?:(?:oltre|quasi|circa|più di)\s+(?:(?:il|i|la|le)\s+)?)?\d[\d.,]*\s?(?:%|€|K|M|mila|milioni)?)(?:\s+(.*))?$/iu;

/** La cifra e le parole che la spiegano. Senza un numero in testa resta solo la frase. */
export const splitResult = (value: string, label = ''): { figure: string; words: string } => {
  const v = value.trim();
  if (label.trim()) return { figure: v, words: label.trim() };
  const m = v.match(NUMBER);
  return m ? { figure: m[1].trim(), words: (m[2] ?? '').trim() } : { figure: '', words: v };
};
