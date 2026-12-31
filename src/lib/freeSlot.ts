import { useEffect, useState } from 'react';

const ZONE = 'Europe/Rome';

export interface FreeSlot {
  /** «oggi», «domani» o il nome del giorno */
  day: string;
  date: string;
  month: string;
  time: string;
  /** il momento esatto, come lo dà il calendario */
  at: string;
}

const part = (d: Date, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('it-IT', { timeZone: ZONE, ...o }).format(d);
const dayKey = (d: Date) => part(d, { year: 'numeric', month: '2-digit', day: '2-digit' });

/** L'orario come si legge sul foglio, sempre in ora italiana. Null se non c'è o se nel frattempo è passato. */
export const readSlot = (start: unknown, now = Date.now()): FreeSlot | null => {
  const at = typeof start === 'string' ? new Date(start) : null;
  if (!at || !(at.getTime() > now)) return null;
  const away = [0, 1].find((n) => dayKey(new Date(now + n * 864e5)) === dayKey(at));
  return {
    day: away === 0 ? 'oggi' : away === 1 ? 'domani' : part(at, { weekday: 'long' }),
    date: part(at, { day: 'numeric' }),
    month: part(at, { month: 'long' }),
    time: part(at, { hour: '2-digit', minute: '2-digit' }),
    at: at.toISOString(),
  };
};

let asked: Promise<FreeSlot | null> | undefined;
let known: FreeSlot | null = null;
/** Una domanda sola per visita, anche se il pulsante c'è in più posti */
const ask = () => (asked ??= fetch('/api/slot').then((r) => (r.ok ? r.json() : null)).then((d: { start?: unknown } | null) => (known = readSlot(d?.start))).catch(() => null));

/** Quello che si sa già, senza aspettare: la finestra della call si apre sul mese giusto. */
export const freeSlotNow = (): FreeSlot | null => known;

export const useFreeSlot = (): FreeSlot | null => {
  const [slot, setSlot] = useState<FreeSlot | null>(known);
  useEffect(() => {
    let on = true;
    void ask().then((s) => { if (on) setSlot(s); });
    return () => { on = false; };
  }, []);
  return slot;
};
