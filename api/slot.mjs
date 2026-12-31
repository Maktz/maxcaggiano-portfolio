// Il primo posto libero sul calendario delle call: lo mostra il pulsante «Prenota una call».
import { freeSlots, reply } from './_cal.mjs';

const DAYS = 45;

export const firstSlot = async (now = Date.now()) => {
  const days = await freeSlots(new Date(now).toISOString(), new Date(now + DAYS * 864e5).toISOString());
  return Object.values(days).flat().sort((a, b) => Date.parse(a) - Date.parse(b))[0] ?? null;
};

export default async function handler(_req, res) {
  let start = null, keep = 600;
  // se Cal.com non risponde il pulsante resta senza data: non è un errore da mostrare a chi visita
  try { start = await firstSlot(); } catch { keep = 60; }
  reply(res, { start }, keep);
}
