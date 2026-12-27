// La prenotazione delle call con Cal.com. Il loro codice arriva da un altro sito e può lasciare cookie:
// si carica solo quando qualcuno apre il calendario, mai prima.

/** L'evento da prenotare, per esempio "nome/call-30". Finché manca, "Prenota una call" manda a LinkedIn (CallModal.tsx): si accende da VITE_CAL_LINK, su Vercel. */
export const CAL_LINK: string = (import.meta.env.VITE_CAL_LINK ?? '').trim().replace(/^https?:\/\/(www\.)?cal\.com\//, '').replace(/^\/|\/$/g, '');

const SRC = 'https://app.cal.com/embed/embed.js';

type Call = unknown[];
interface CalQueue {
  (...args: Call): void;
  loaded?: boolean;
  ns?: Record<string, unknown>;
  q?: Call[];
}

/** La coda che embed.js si aspetta di trovare: i comandi dati prima che arrivi restano in fila. */
const queue = (onFail: () => void): CalQueue => {
  const w = window as unknown as { Cal?: CalQueue };
  if (w.Cal) return w.Cal;
  const cal: CalQueue = (...args) => { (cal.q = cal.q ?? []).push(args); };
  cal.loaded = true;
  cal.ns = {};
  cal.q = [];
  w.Cal = cal;
  const s = document.createElement('script');
  s.src = SRC;
  s.async = true;
  // rete assente o blocco dei contenuti: si toglie tutto, così riaprendo si riprova
  s.onerror = () => { delete w.Cal; s.remove(); onFail(); };
  document.head.append(s);
  cal('init', { origin: 'https://cal.com' });
  return cal;
};

/** Mette il calendario dentro `host`, con i colori del sito. */
export const showCalendar = (host: HTMLElement, onReady: () => void, onFail: () => void): void => {
  const css = getComputedStyle(document.documentElement);
  const ink = css.getPropertyValue('--ink').trim();
  const bg = css.getPropertyValue('--bg').trim();
  const cal = queue(onFail);
  // sul telefono prima i giorni e poi gli orari: tutti insieme farebbero una colonna di oltre tremila pixel
  cal('inline', { elementOrSelector: host, calLink: CAL_LINK, config: { theme: 'dark', layout: 'month_view', useSlotsViewOnSmallScreen: 'true' } });
  cal('ui', {
    theme: 'dark',
    layout: 'month_view',
    styles: { body: { background: 'transparent' } },
    cssVarsPerTheme: { dark: { 'cal-brand': ink, 'cal-brand-text': bg, 'cal-text-emphasis': ink } },
  });
  cal('on', { action: 'linkReady', callback: onReady });
  cal('on', { action: 'linkFailed', callback: onFail });
};
