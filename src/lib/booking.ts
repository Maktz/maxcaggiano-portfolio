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

/**
 * Mette Cal.com dentro `host`, con i colori del sito. Con `slot` si apre dritto sul modulo di quell'orario: giorno e ora
 * si scelgono nella nostra finestra, e a loro resta la conferma. Senza, è il loro calendario intero: serve quando il nostro non risponde.
 */
export const showCalendar = (host: HTMLElement, onReady: () => void, onFail: () => void, slot?: string): void => {
  const css = getComputedStyle(document.documentElement);
  const v = (n: string) => css.getPropertyValue(n).trim();
  const ink = v('--ink'), bg = v('--bg'), band = v('--band');
  const cal = queue(onFail);
  const at = slot ? { slot, date: slot.slice(0, 10), month: slot.slice(0, 7) } : {};
  // sul telefono prima i giorni e poi gli orari: tutti insieme farebbero una colonna di oltre tremila pixel
  cal('inline', { elementOrSelector: host, calLink: CAL_LINK, config: { theme: 'dark', layout: 'month_view', useSlotsViewOnSmallScreen: 'true', ...at } });
  cal('ui', {
    theme: 'dark',
    layout: 'month_view',
    // chi sono, quanto dura e quando: lo dice già la finestra
    hideEventTypeDetails: !!slot,
    styles: { body: { background: 'transparent' } },
    cssVarsPerTheme: {
      dark: {
        'cal-brand': ink, 'cal-brand-emphasis': ink, 'cal-brand-text': bg, 'cal-text': ink, 'cal-text-emphasis': ink, 'cal-text-subtle': ink, 'cal-text-muted': ink,
        'cal-bg': band, 'cal-bg-muted': band, 'cal-bg-subtle': bg, 'cal-bg-emphasis': bg,
        'cal-border': v('--ln'), 'cal-border-subtle': v('--ln'), 'cal-border-emphasis': ink, 'cal-border-booker': 'transparent', 'cal-border-booker-width': '0px',
        // sul sito gli angoli sono vivi
        ...Object.fromEntries(['', '-sm', '-md', '-lg', '-xl', '-2xl'].map((k) => [`cal-radius${k}`, '0px'])),
      },
    },
  });
  cal('on', { action: 'bookerReady', callback: onReady });
  cal('on', { action: 'linkFailed', callback: onFail });
};
