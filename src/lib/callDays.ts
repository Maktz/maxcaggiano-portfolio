// Il mese del calendario delle call: i giorni in griglia, gli orari liberi, le date scritte come si dicono.
// Tutto nel fuso di chi guarda. Un mese è sempre la sua chiave, "2027-01"; un giorno la sua, "2027-01-04".

/** Orari liberi per giorno. Null se il calendario non risponde. */
export type Month = Record<string, string[]>;

export const zone = (): string => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Rome'; } catch { return 'Europe/Rome'; } };

const two = (n: number) => String(n).padStart(2, '0');
export const monthNow = (now = new Date()): string => `${now.getFullYear()}-${two(now.getMonth() + 1)}`;
export const monthAdd = (m: string, n: number): string => {
  const [y, k] = m.split('-').map(Number);
  const d = new Date(y, k - 1 + n, 1);
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}`;
};

/** Le caselle del mese, da lunedì: null prima del primo giorno e dopo l'ultimo. Sempre settimane intere. */
export const gridOf = (m: string): (number | null)[] => {
  const [y, k] = m.split('-').map(Number);
  const lead = (new Date(y, k - 1, 1).getDay() + 6) % 7, days = new Date(y, k, 0).getDate();
  return Array.from({ length: Math.ceil((lead + days) / 7) * 7 }, (_, i) => (i < lead || i >= lead + days ? null : i - lead + 1));
};

export const dayKey = (m: string, d: number): string => `${m}-${two(d)}`;

// la data di una casella si scrive a mezzogiorno: a mezzanotte, in certi fusi, sarebbe il giorno prima
const noon = (day: string) => { const [y, m, d] = day.split('-').map(Number); return new Date(y, m - 1, d, 12); };
const said = (d: Date, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('it-IT', o).format(d);
export const monthName = (m: string): string => said(noon(`${m}-01`), { month: 'long', year: 'numeric' });
export const dayName = (day: string): string => said(noon(day), { weekday: 'long', day: 'numeric', month: 'long' });
export const timeOf = (at: string, timeZone: string): string => said(new Date(at), { hour: '2-digit', minute: '2-digit', timeZone });

/** Il mese da cui comincia la finestra: quello del primo posto libero, che il pulsante sa già. */
export const monthOpen = (soon: { at: string } | null): string => monthNow(soon ? new Date(soon.at) : new Date());

const known = new Map<string, Promise<Month | null>>();
/** Un mese si chiede una volta sola per visita. Se non arriva, la volta dopo si riprova. */
export const askMonth = (m: string, tz: string): Promise<Month | null> => {
  const key = `${m} ${tz}`;
  const had = known.get(key);
  if (had) return had;
  const ask = fetch(`/api/slots?m=${m}&tz=${encodeURIComponent(tz)}`)
    .then((r) => (r.ok ? r.json() : null))
    .then((d: { days?: Month | null } | null) => d?.days ?? null)
    .catch(() => null);
  known.set(key, ask);
  void ask.then((d) => { if (!d) known.delete(key); });
  return ask;
};
