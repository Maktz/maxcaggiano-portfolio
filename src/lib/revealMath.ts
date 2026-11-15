import {
  REVEAL_SETTLE_SHARE,
  REVEAL_UNFRAMED_SETTLE_SHARE,
  REVEAL_SPAN_SHARE,
  REVEAL_SPAN_TIGHTENING,
} from './scrollBudget';

// Le quote delle corsie di ingresso sono in ./scrollBudget (sorgente unica
// dei tratti di scroll) e vengono solo riesportate: nessun consumatore è
// cambiato.
export {
  REVEAL_SETTLE_SHARE,
  REVEAL_UNFRAMED_SETTLE_SHARE,
  REVEAL_SPAN_SHARE,
  REVEAL_SPAN_TIGHTENING,
};

// MATEMATICA DI INGRESSO DEI BLOCCI.
//
// Sta in `lib` e non dentro `Reveal.tsx` perché è la fonte unica di due
// finestre che devono CONCORDARE: la corsia di ingresso dentro `Reveal`, e la
// banda del fronte di colore di `AboutScene`, che deve cominciare ESATTAMENTE
// dove finisce l'ingresso dell'ultimo paragrafo. Tenute in due posti, le
// due formule diverrebbero al primo ritocco e il colore tornerebbe a
// consumarsi dentro l'animazione di entrata.
//
// Il file è stato estratto da `Reveal.tsx` anche per `react-refresh`:
// un modulo di soli valori condivisi fra componenti, senza componenti dentro.

/**
 * Oltre questo indice il ritardo non cresce più.
 *
 * È il tetto della SEQUENZA, non un dettaglio: deve corrispondere all'indice
 * più alto che le sezioni passano davvero, altrimenti gli ultimi blocchi
 * collassano tutti sullo stesso ritardo e la sequenza si appiattisce. La Method
 * è quella più lunga — etichetta 0, titolo 1, quattro card da `index + 2` (2-5),
 * chiusura 6 e bottone 7 — quindi il tetto è 7. L'About si ferma a 4 (tre
 * paragrafi) e non lo raggiunge.
 *
 * Il tetto serve anche a dare un significato all'indice: se il ritardo
 * seguisse l'indice senza fine, aggiungere un blocco a una sezione cambierebbe
 * il ritmo di tutti quelli dopo. Così il ritardo è un effetto di sequenza entro
 * una finestra nota, e i blocchi oltre il tetto condividono l'ultimo gradino
 * invece di accendersi di scatto.
 */
export const MAX_STAGGERED_INDEX = 7;

/**
 * Quanto in basso nel viewport il blocco deve essere salito perché il suo
 * ingresso sia considerato finito, in frazione di viewport.
 *
 * È il TRAGUARDO del blocco: non uno stop magnetico (quello è `band.to`), ma
 * la posizione a cui il blocco è comodamente inquadrato. Un blocco finisce
 * il suo ingresso quando è salito fin qui, e da lì in poi non gli resta niente
 * da fare.
 *
 * Il valore è volutamente scelto in modo che il blocco finisca a
 * `REVEAL_SETTLE_SHARE * viewport` px dal bordo superiore. Per la scheda
 * missione si è scelto 0.11, in modo che i due titoli
 * 'Identificativo pilota' e 'Progetto universi tra pixel e inchiostro'
 * comparissero già in alto (circa 96px, la posizione di stop magnetico), e
 * non dovesse salire da fondo attraversando il centro della schermata.
 *
 * Vale SOLO per i blocchi che il fermo INQUADRA (`framed` dentro
 * `revealSettledScroll`): per quelli sotto il bordo inferiore della viewport
 * allo stop il traguardo è un altro, `REVEAL_UNFRAMED_SETTLE_SHARE`.
 */
// (Valore in ./scrollBudget — motivazione qui sopra, numero invariato.)

/**
 * Il traguardo degli blocchi che il fermo NON inquadra — quelli sotto il bordo
 * inferiore della viewport quando la sezione raggiunge il proprio stop (una
 * sezione più alta di una viewport, o una finestra più bassa: la chiusura e il
 * bottone della Method sotto gli ~830px di viewport; i blocchi di About e
 * Method con le colonne impilate sotto `lg`).
 *
 * Per questi blocchi il traguardo alto di `REVEAL_SETTLE_SHARE` NON FUNZIONA:
 * il loro fermo è un numero che non incontrano mai, quindi l'intera corsia di
 * ingresso cadrebbe negli ultimi ~130px prima del bordo superiore — la fascia
 * coperta dall'header — mentre per tutta la risalita dal bordo inferiore, la
 * parte in cui sono comodamente in schermo, resterebbero a opacità 0 e
 * sfocati. Sullo schermo non si vedrebbe nulla: è il difetto per cui la CTA
 * «AVVIA UN PROGETTO» sotto Il mio metodo era scomparsa su finestre corte.
 *
 * 0.5 riporta il traguardo al centro della schermata: il blocco si accende
 * salendo dalla metà inferiore e finisce appena passato il centro, visibile
 * per tutta la corsa. (Prima della scelta 0.11 per About questa era
 * semplicemente LA soglia.)
 */
// (Valore in ./scrollBudget — motivazione qui sopra, numero invariato.)

/**
 * Quanta parte della banda della sezione guadagna l'indice, come ritardo fra
 * due blocchi consecutivi (non in secondi).
 *
 * Serve a due cose insieme, ed è per questo che è qui e non è un `index *
 * costante` sparito dentro la formula: i quattro blocchi della griglia Method
 * stanno nella STESSA riga e hanno quindi lo stesso `top`, senza questo
 * ritardo finirebbero tutti nello stesso istante e la sequenza diventerebbe un
 * accendersi collettivo. Con il ritardo l'ultimo chiude la corsia.
 */
export const REVEAL_STAGGER_SHARE = 0.1;

/**
 * La banda di scorrimento che una sezione attraversa, in px di pagina.
 *
 * Sono i due estremi della finestra in cui la sezione è sullo schermo: entra
 * quando il suo bordo superiore è al livello del fondo della viewport (`from`)
 * e l'utente si ferma sul suo bordo superiore (`to`, lo stop magnetico).
 */
export interface SceneBand {
  /** Scroll in cui la sezione comincia a entrare dal basso. */
  from: number;
  /** Lo STOP magnetico della sezione: il tetto di ogni blocco. */
  to: number;
}

/**
 * Distanza del blocco dal bordo superiore della sezione, in px di layout.
 *
 * `offsetTop` è relativo all'`offsetParent`, quindi la somma sale di parent in
 * parent finché non incontra la sezione: `null` se la catena si spezza prima
 * (un `position: fixed`, o un futuro elemento fuori dal flusso della sezione) e
 * il chiamante deve allora prendere la via breve.
 *
 * La usa `Reveal` per la propria posizione e `AboutScene` per misurare i due
 * paragrafi del fronte di colore: la stessa catena, in due posti, perché le
 * due finestre devono essere calcolate sulla stessa unità di misura.
 */
export const offsetTopWithin = (element: HTMLElement, container: HTMLElement): number | null => {
  let total = 0;
  let node: HTMLElement | null = element;
  while (node) {
    if (node === container) return total;
    total += node.offsetTop;
    node = node.offsetParent as HTMLElement | null;
  }
  return null;
};

/**
 * Distanza del blocco dal bordo SINISTRO della sezione, in px di layout.
 *
 * Il gemello orizzontale di `offsetTopWithin`, stessa catena di `offsetParent`
 * sommando `offsetLeft`. Serve a `Reveal` per il ventaglio dal centro: il
 * blocco entra translando dall'asse mediano della sezione fino al suo posto, e
 * quella distanza si misura in larghezza, non in altezza.
 */
export const offsetLeftWithin = (element: HTMLElement, container: HTMLElement): number | null => {
  let total = 0;
  let node: HTMLElement | null = element;
  while (node) {
    if (node === container) return total;
    total += node.offsetLeft;
    node = node.offsetParent as HTMLElement | null;
  }
  return null;
};

/**
 * LO SCRIB IN CUI L'INGRESSO DI UN BLOCCO FINISCE, in px di pagina.
 *
 * La formula è UNA SOLA per due posti: la corsia di ingresso dentro
 * `Reveal.tsx`, e la banda del fronte di colore di `AboutScene`, che deve
 * cominciare ESATTAMENTE dove finisce l'ingresso dell'ultimo paragrafo. Se la
 * seconda la duplicasse, le finestre diverrebbero e il colore si
 * consumerebbe di nuovo dentro l'entrata.
 *
 * LA FINESTRA È DELLA SEZIONE, NON DEL BLOCCO. È la correzione che mancava: la
 * fine era ancorata a `blockTop - 0.3 * viewportHeight`, cioè al momento in cui
 * il blocco sarebbe salito vicino al bordo superiore dello schermo. Ma le
 * sezioni hanno uno STOP magnetico al proprio bordo superiore
 * (`SmoothScrollProvider`, `align: 'start'`): l'utente non scorre mai tanto da
 * portare i blocchi bassi a `0.3` viewport dalla cima. Le quattro card della
 * Method stanno 400-800px dentro la sezione, quindi la loro fine cadeva
 * 100-500px DOPO lo stop, e a scroll fermo erano ancora ruotate e accese a
 * metà — l'ultima tappa e il bottone di chiusura spariti del tutto.
 *
 * Qui la finestra sta dentro `band`: `from` è l'arrivo della sezione dal basso e
 * `to` è lo stop magnetico. `settled` non può superarlo, e il tetto è la
 * promessa resa verificabile: allo stop ogni blocco inquadrato è a posto,
 * l'ultimo compreso, senza eccezioni.
 *
 * L'indice ritarda la fine e stringe la corsia, perché gli ultimi blocchi hanno
 * poco spazio davanti. Ma il ritardo non può MAI spingere la fine oltre il
 * tetto: è il ritmo che si cede, non la promessa.
 */
export const revealSettledScroll = (top: number, band: SceneBand, index: number): number => {
  const viewport = window.innerHeight;
  const travel = Math.max(1, band.to - band.from);
  const capped = Math.min(Math.max(0, index), MAX_STAGGERED_INDEX);
  const ordered = capped / MAX_STAGGERED_INDEX;
  // Il ritardo dell'indice spinge il traguardo in avanti di una fetta di banda.
  // Serve ai quattro blocchi della griglia Method, che stanno nella STESSA riga
  // e quindi hanno lo stesso `top`: senza ritardo finirebbero tutti nello stesso
  // istante e la sequenza diventerebbe un accendersi collettivo.
  const stagger = travel * REVEAL_STAGGER_SHARE * ordered;
  // Il blocco entra nel viewport a questo scroll: sotto, è ancora dietro il
  // bordo inferiore e l'utente non lo vede.
  const seen = top - viewport;
  // IL SOFFITTO è la correzione del difetto. Lo stop magnetico non è
  // un'approssimazione: nessun blocco inquadrato può aspettare oltre
  // `band.to`, altrimenti a scroll fermo sarebbe ancora ruotato e acceso a metà.
  // Prima questo soffitto non esisteva e le card in fondo chiudevano il loro
  // ingresso 100-500px DOPO il fermo, con la chiusura e il bottone che non
  // arrivavano mai.
  //
  // Il soffitto vale solo per i blocchi INQUADRATI allo stop. Un blocco più in
  // basso della viewport non si vede nemmeno lì: forzarlo avrebbe spento metà
  // degli ingressi delle sezioni alte (About), che è un difetto peggiore di
  // quello che si sta correggendo.
  const framed = seen < band.to;
  // Il traguardo naturale: il blocco è a posto quando è salito fin qui. Il
  // traguardo ALTO (0.11) vale per i blocchi che il fermo inquadra; chi non è
  // inquadra al fermo usa il traguardo al centro, perché la sua corsia al
  // traguardo alto cadrebbe intera nell'ultima fascia prima del bordo
  // superiore — sotto l'header — e il blocco resterebbe invisibile per tutta
  // la risalita in cui è comodamente in schermo (è la CTA «AVVIA UN
  // PROGETTO» che mancava su finestre più corte di ~830px).
  const settleShare = framed
    ? REVEAL_SETTLE_SHARE
    : REVEAL_UNFRAMED_SETTLE_SHARE;
  const natural = top - viewport * settleShare + stagger;
  return framed ? Math.min(natural, band.to) : natural;
};

/**
 * Quanta parte della BANDA DELLA SEZIONE il blocco ci mette a entrare.
 *
 * È una frazione della banda, non una quota di viewport: la corsia si accorcia
 * da sola quando la sezione è bassa (poco scroll fra il suo arrivo e il suo
 * fermo) e si allunga quando è alta, quindi la velocità apparente dell'ingresso
 * è la stessa a 720px come a 1440px.
 */
// (Valore in ./scrollBudget — motivazione qui sopra, numero invariato.)

/**
 * Quanto la corsia si accorcia passando dal primo blocco all'ultimo.
 *
 * Gli ultimi blocchi hanno poco spazio davanti, quindi la corsia si stringe;
 * ma solo a metà, perché azzerarla li renderebbe un lampo. Un lampo non è un
 * ingresso.
 */
// (Valore in ./scrollBudget — motivazione qui sopra, numero invariato.)

/**
 * La finestra di ingresso di un blocco — DOVE COMINCIA (`start`) e DOVE FINISCE
 * (`settled`) — in px di pagina. Una sola formula, usata da `Reveal` sia per il
 * progresso del fan sia per il PIN verticale (il canale `y` che tiene il blocco
 * fermo al suo posto di stop mentre si apre a ventaglio dal centro, come le
 * card Works). Tenerla qui, con `revealSettledScroll`, è ciò che garantisce che
 * i due moti — apertura e pin — condividano esattamente la stessa corsia: se
 * divergessero, il blocco si fermerebbe fuori posto o scivolerebbe.
 *
 * `settled` viene da `revealSettledScroll` (il soffitto sullo stop magnetico).
 * `start` si misura da `settled` — la fine EFFETTIVA — non da quella naturale:
 * se la fine è stata abbassata dal soffitto, misurare la corsia dalla fine
 * naturale spingerebbe `start` oltre `settled` e il blocco risulterebbe già
 * pronto senza animazione.
 */
export const revealStartSettled = (
  top: number,
  band: SceneBand,
  index: number,
): { start: number; settled: number } => {
  const viewport = window.innerHeight;
  const travel = Math.max(1, band.to - band.from);
  const capped = Math.min(Math.max(0, index), MAX_STAGGERED_INDEX);
  const ordered = capped / MAX_STAGGERED_INDEX;
  const settled = revealSettledScroll(top, band, index);
  // Il blocco entra nel viewport a questo scroll: sotto, è ancora dietro il
  // bordo inferiore e l'utente non lo vede.
  const seen = top - viewport;
  const lane = travel * REVEAL_SPAN_SHARE * (1 - REVEAL_SPAN_TIGHTENING * ordered);
  const start = Math.max(band.from, settled - lane, seen);
  return { start, settled };
};
