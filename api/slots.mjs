// I giorni e gli orari liberi di un mese, nel fuso di chi guarda: /api/slots?m=2027-01&tz=Europe/Rome.
// Li mostra la finestra «Prenota una call» (CallModal.tsx).
import { freeSlots, reply } from './_cal.mjs';

export default async function handler(req, res) {
  const q = new URL(req.url, 'http://x').searchParams;
  const m = q.get('m') ?? '', tz = q.get('tz') || 'Europe/Rome';
  // l'indirizzo lo può scrivere chiunque: passano solo un mese e un fuso
  if (!/^20\d\d-(0[1-9]|1[0-2])$/.test(m) || !/^[A-Za-z_]+(\/[A-Za-z0-9_+-]+){0,2}$/.test(tz)) { reply(res, { days: null }, 0, 400); return; }
  const [y, n] = m.split('-').map(Number);
  // un giorno in più per parte: il primo e l'ultimo del mese cadono in momenti diversi a seconda del fuso
  const from = Date.UTC(y, n - 1, 1) - 864e5, to = Date.UTC(y, n, 1) + 864e5;
  if (to < Date.now()) { reply(res, { days: {} }, 600); return; }
  try {
    const all = await freeSlots(new Date(Math.max(from, Date.now())).toISOString(), new Date(to).toISOString(), tz);
    reply(res, { days: Object.fromEntries(Object.entries(all).filter(([d]) => d.startsWith(m))) }, 600);
  } catch { reply(res, { days: null }, 0, 502); }
}
