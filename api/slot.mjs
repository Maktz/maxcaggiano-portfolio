// Il primo posto libero sul calendario delle call: lo mostra il pulsante «Prenota una call».
// Passa dal server perché il browser di chi visita non parli con Cal.com finché non apre il calendario, e perché
// una risposta sola, tenuta dieci minuti, valga per tutti. Non serve nessuna chiave: sono orari già pubblici.

/** Lo stesso evento di VITE_CAL_LINK in .env.production, che qui non arriva: quel file esiste solo durante la build. */
const LINK = process.env.VITE_CAL_LINK || 'massimiliano-caggiano-gnlsqz/30min';
const DAYS = 45;

export const firstSlot = async (now = Date.now()) => {
  const [username, eventTypeSlug] = LINK.split('/');
  const q = new URLSearchParams({
    username,
    eventTypeSlug,
    start: new Date(now).toISOString(),
    end: new Date(now + DAYS * 864e5).toISOString(),
    timeZone: 'Europe/Rome',
  });
  const r = await fetch(`https://api.cal.com/v2/slots?${q}`, { headers: { 'cal-api-version': '2024-09-04' }, signal: AbortSignal.timeout(6000) });
  if (!r.ok) throw new Error(`Cal.com ${r.status}`);
  const { data } = await r.json();
  return Object.values(data ?? {}).flat().map((s) => s?.start).filter(Boolean).sort((a, b) => Date.parse(a) - Date.parse(b))[0] ?? null;
};

export default async function handler(_req, res) {
  let start = null, keep = 600;
  // se Cal.com non risponde il pulsante resta senza data: non è un errore da mostrare a chi visita
  try { start = await firstSlot(); } catch { keep = 60; }
  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', `public, max-age=0, s-maxage=${keep}, stale-while-revalidate=${keep}`);
  res.end(JSON.stringify({ start }));
}
