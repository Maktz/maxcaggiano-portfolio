// Gli orari liberi sul calendario delle call, chiesti a Cal.com dal server: li usano slot.mjs (il primo) e slots.mjs (un mese).
// Il browser di chi visita non parla con Cal.com finché non sceglie un orario, e una risposta sola, tenuta dieci minuti,
// vale per tutti. Non serve nessuna chiave: sono orari già pubblici. Il trattino basso dice a Vercel che non è una funzione.

/** Lo stesso evento di VITE_CAL_LINK in .env.production, che qui non arriva: quel file esiste solo durante la build. */
const LINK = process.env.VITE_CAL_LINK || 'massimiliano-caggiano-gnlsqz/30min';

/** I giorni con almeno un orario: { '2027-01-04': ['2027-01-04T11:00:00.000+01:00', …] }, nel fuso richiesto. */
export const freeSlots = async (start, end, timeZone = 'Europe/Rome') => {
  const [username, eventTypeSlug] = LINK.split('/');
  const q = new URLSearchParams({ username, eventTypeSlug, start, end, timeZone });
  const r = await fetch(`https://api.cal.com/v2/slots?${q}`, { headers: { 'cal-api-version': '2024-09-04' }, signal: AbortSignal.timeout(6000) });
  if (!r.ok) throw new Error(`Cal.com ${r.status}`);
  const { data } = await r.json();
  return Object.fromEntries(Object.entries(data ?? {}).map(([d, l]) => [d, (l ?? []).map((s) => s?.start).filter(Boolean)]).filter(([, l]) => l.length));
};

export const reply = (res, body, keep, status = 200) => {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', keep ? `public, max-age=0, s-maxage=${keep}, stale-while-revalidate=${keep}` : 'no-store');
  res.end(JSON.stringify(body));
};
