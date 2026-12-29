// Un gesto, una tappa. Il percorso è fatto di stazioni e in mezzo non c'è niente da leggere: con lo scroll del browser
// un colpo di trackpad ne attraversava due o tre. Qui rotella, dita e tasti dicono solo "avanti" o "indietro";
// dove andare e con che passo lo decide il motore.

/** Dopo questa pausa la rotella è un gesto nuovo. */
const PAUSE = 160;
/** Quanto bisogna muoverla perché sia un gesto e non un dito appoggiato. */
const NUDGE = 24;

/**
 * Legge la rotella. Il trackpad continua a mandare eventi per più di un secondo dopo che le dita si sono alzate,
 * sempre più deboli: quella coda non è un altro gesto. Lo è una spinta nuova sopra la coda, un cambio di verso,
 * o una rotella che gira ancora forte quando la tappa è già arrivata.
 *
 * Si guarda la velocità, non il singolo scatto: se il browser è occupato unisce due eventi in uno più grande,
 * e sembrerebbe una spinta. Due medie, una pronta e una lenta: in una coda la pronta sta sempre sotto la lenta.
 */
export class WheelReader {
  private last = -1e9;
  private stepAt = -1e9;
  private dir = 0;
  private sum = 0;
  private quick = 0;
  private slow = 0;
  private spent = false;

  /** -1, 0 o 1: di quante tappe muoversi per questo evento. */
  read(dy: number, t: number): number {
    const abs = Math.abs(dy);
    const dir = Math.sign(dy);
    if (!dir) return 0;
    const gap = t - this.last;
    this.last = t;
    const dt = Math.min(PAUSE, Math.max(8, gap));
    const fresh = gap > PAUSE || dir !== this.dir;
    if (fresh) this.quick = this.slow = 0;
    this.quick += (abs / dt - this.quick) * (1 - Math.exp(-dt / 40));
    this.slow += (abs / dt - this.slow) * (1 - Math.exp(-dt / 250));
    const since = t - this.stepAt;
    const pushed = since > 520 && this.quick > this.slow * 1.35 && this.quick > 0.9;
    const turning = since > 1200 && this.quick > this.slow * 0.92 && this.quick > 1;
    if (fresh || (this.spent && (pushed || turning))) {
      this.sum = 0;
      this.spent = false;
      this.dir = dir;
    }
    this.sum += abs;
    if (this.spent || this.sum < NUDGE) return 0;
    this.spent = true;
    this.stepAt = t;
    return dir;
  }
}

const unit = (e: WheelEvent): number => (e.deltaMode === 1 ? 34 : e.deltaMode === 2 ? 600 : 1);

/** I pixel di un evento della rotella: Firefox conta in righe, qualcuno in pagine. */
export const wheelPixels = (e: WheelEvent): number => e.deltaY * unit(e);

/**
 * Il trackpad sopra una fila di pagine. Due dita non vanno mai dritte: chi sfoglia di lato scende anche un po', e chi
 * legge sbanda di lato. Quindi il verso si decide all'inizio del gesto e vale fino alla fine, coda compresa; cambia
 * solo se arriva una spinta netta nell'altra direzione.
 */
export class SideReader {
  private last = -1e9;
  private side = false;
  private wheel = new WheelReader();

  /** Di quante pagine muoversi, oppure null se il gesto è di chi sta scorrendo il testo. */
  read(e: WheelEvent): number | null {
    const dx = e.deltaX * unit(e);
    const x = Math.abs(dx);
    const y = Math.abs(wheelPixels(e));
    if (e.timeStamp - this.last > PAUSE) this.side = x > y;
    else if (this.side) this.side = !(y > 8 && y > x * 2);
    else this.side = x > 8 && x > y * 2;
    this.last = e.timeStamp;
    return this.side ? this.wheel.read(dx, e.timeStamp) : null;
  }
}

/** Quanto la pagina segue il dito prima che si alzi: abbastanza da sentirla in mano, mai fino alla tappa dopo. */
export const dragShare = (dy: number, h: number): number => {
  const p = Math.min(1, Math.abs(dy) / (h * 0.6));
  return p * (1 - 0.35 * p);
};

/** Alzato il dito: si va avanti se il gesto è stato lungo o svelto, altrimenti si torna dov'era. `v` è in pixel al millisecondo. */
export const swiped = (dy: number, v: number, h: number): boolean => Math.abs(dy) > h * 0.09 || (Math.abs(v) > 0.3 && Math.abs(dy) > 12);

const FIELD = 'input,textarea,select,[contenteditable="true"]';

/** Il tasto come passo: -1, 1, oppure 'start' e 'end'. Null se in quel punto il tasto serve ad altro. */
export const keyStep = (e: KeyboardEvent): -1 | 1 | 'start' | 'end' | null => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return null;
  const el = e.target instanceof Element ? e.target : null;
  if (el?.closest(FIELD)) return null;
  switch (e.key) {
    case 'ArrowDown': case 'PageDown': return 1;
    case 'ArrowUp': case 'PageUp': return -1;
    case 'Home': return 'start';
    case 'End': return 'end';
    // su un pulsante o un link lo spazio è il suo clic
    case ' ': return el?.closest('button,a,summary,video,[role="button"]') ? null : e.shiftKey ? -1 : 1;
    default: return null;
  }
};

/** Mentre si scrive, in un testo che scorre di suo o sulla barra del percorso, il gesto non è dello scroll. */
export const ownTouch = (el: Element | null): boolean => {
  const a = document.activeElement;
  if (a && a.matches(FIELD)) return true;
  // la barra del percorso si trascina di suo
  if (el?.closest('[data-grab]')) return true;
  const t = el?.closest('textarea');
  return !!t && t.scrollHeight > t.clientHeight + 2;
};
