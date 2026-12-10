/* =====================================================================
   BUDGET DI SCROLL — I TRATTI DELLA PAGINA, IN UN SOLO FILE.
   ---------------------------------------------------------------------
   È l'elenco dei numeri che DECIDONO QUANTO SCROLL serve a ogni fase
   della pagina: frazioni di corsa, frazioni di viewport, durate della
   curva e finestre di dissoluzione. Stanno tutti qui perché sono un
   insieme, non singole scelte di componente: cambiare uno sposta il
   peso di tutti gli altri (più corsa vuol dire sezione più alta, più
   sblocco vuol dire meno sovrapposizione), e averli in file diversi
   rendeva impossibile vedere il budget da una parte sola.

   REGOLA DI QUESTO FILE: qui si LEGGE, non si decide. Ogni valore è la
   copia esatta di quella che c'era nel file d'origine (con la
   motivazione che lo accompagnava) — spostare una costante senza
   cambiarne uno solo è l'intero scopo della consolidazione: stesso
   scroll, stessa sensazione, un solo punto in cui guardare.

   I file d'origine importano da qui e riesportano, così nessun
   consumatore si è dovuto aggiornare e nessun import ha cambiato nome.
   ===================================================================== */

/* ==========================================================================
   WORKS — TRATTI DELLE QUATTRO FASI (nascita → corsa → salita → sblocco)
   ==========================================================================
   L'altezza della sezione Works NON è un multiplo fisso di viewport: è
   la somma di questi tratti in px, calcolata in JS dalla striscia reale
   (391 + 1954 + 883 + 813 = 4041px a 1440×813). */

/**
 * Durata della CORSA come rapporto con la corsa utile.
 *
 * La corsa è definita come RAPPORTO con la corsa utile e non in px
 * assoluti: la corsa utile è (card−1)·step, cioè 5·360 = 1800px a 1440,
 * e la corsa dura 1.0854·1800 = 1954px. Sul rapporto la velocità
 * laterale resta la stessa a qualunque viewport (0.921 px di strip per
 * px di scroll), che è l'unica cosa che l'occhio registra come
 * «velocità».
 */
export const RACE_SPAN_RATIO = 1.0854;

/**
 * Corsa MINIMA, in frazione di viewport.
 *
 * La corsa nasce dalla distanza che la striscia deve percorrere. Con poche
 * card (oggi due progetti + la «+») la striscia sta tutta nello schermo e
 * quella distanza e' zero: senza un minimo le card atterravano in 1px di
 * scroll, cioe' comparivano di colpo. 0.8 viewport e' lo spazio di un volo
 * leggibile per tre card; con sei o piu' card vince la distanza reale.
 */
export const RACE_MIN_SPAN_VH = 0.8;

/**
 * Durata della NASCITA come quota di un volo di corsa.
 *
 * Ogni volo di corsa copre uno step, e la card 1 deve durare
 * esattamente come gli altri: è la stessa planata, con lo strip fermo al
 * posto che in corsa avanza. 1 ⇒ birthSpan = raceSpan/(card−1) = 391px.
 */
export const BIRTH_SPAN_RATIO = 1;

/**
 * Nascita MINIMA, in frazione di viewport: la prima card deve planare in
 * almeno 0.8 schermi di scroll. Con molte card vince la regola sopra.
 */
export const BIRTH_MIN_SPAN_VH = 0.8;

/**
 * Span della SALITA = 1.5·vh.
 *
 * La scena sale di un viewport partendo da ferma (in nascita e corsa è
 * ferma a schermo: v = 0) e deve arrivare a velocità piena (1:1, come
 * nello sblocco) senza strappare al confine, quindi la finestra è più
 * lunga di un viewport: v(e) = e^K con area vh dà K = span/vh − 1, e
 * K = 0.5 ⇒ metà velocità a metà salita.
 *
 * Il valore di K è una scelta, non un dettaglio: con K = 0.086 (span =
 * 1.086·vh, il valore che c'era prima) la salita raggiunge il 73% della
 * velocità piena dopo 21px di scroll. Non è un raccordo, è uno strappo
 * travestito da raccordo. K = 0.5 mette metà velocità a ~270px e il 90%
 * a ~780: si sente che la Works si mette in moto. Costa 0.4 viewport in
 * più di sezione.
 */
export const RISE_SPAN_RATIO = 1.5;

/**
 * La CODA dopo la salita, in frazione di viewport.
 *
 * Non è animazione: è scroll morto, la sezione resta alta un tratto
 * dopo che la scena è già uscita. Il minimo non è zero perché la
 * sezione successiva sale dal basso mentre questa esce, e i due non
 * devono trovarsi a schermo insieme — altrimenti il bordo superiore
 * della Works taglierebbe il titolo della Method mentre questo sta
 * ancora entrando. 0.35 viewport basta a far uscire la scena e lascia
 * il posto alla sezione dopo senza sovrapporle.
 *
 * Prima: 1.5 + 1 = 2.5 viewport di scroll fra fine corsa e Method.
 * Ora:   1.5 + 0.35 = 1.85, e il tratto tolto era quello senza
 * contenuto.
 */
export const RISE_TAIL_RATIO = 0.35;

/* ==========================================================================
   CURVA DI SCROLL E STOP MAGNETICO (Lenis + Snap)
   ========================================================================== */

/**
 * Durata della curva dello scroll, in secondi (modalità duration,
 * Lenis 1.3.x).
 *
 * Ogni gesto di rotellina anima verso il proprio bersaglio in 1.05s con
 * easeOutQuart. Prima c'era la modalità lerp (coda esponenziale a lerp
 * 0.035): partiva pigra — il primo frame copriva il 3.5% della
 * distanza — e la posa arrivava a ~3.8s. Misurato, era la causa dello
 * scroll percepito come «ritardato»: non la durata totale ma la FORMA
 * della curva. easeOutQuart scatta subito (85% del percorso a ~300ms) e
 * poi si posa: risposta istantanea, arrivo morbido. La posa non supera
 * la destinazione: easeOutQuart è monotona e termina a 1, quindi
 * l'overshoot che produceva il «torna indietro come la molla» resta
 * escluso per costruzione.
 *
 * Tempi ANALITICI della curva (inversa di easeOutQuart × 1.05s, un gesto
 * singolo; con colpi multipli il bersaglio si accumula e l'arrivo reale
 * è ancora più rapido perché la curva riparte già avanti):
 *
 *   50% del percorso     0.17s      (prima: ~0.35s)
 *   85%                  0.40s
 *   90%                  0.46s      (prima: ~1.1s analitico, 1.5s misurato)
 *   95%                  0.55s      (prima: ~1.4s analitico, 1.9s misurato)
 *   99%                  0.72s
 *   poso                 1.05s      (prima: ~3.8s misurato)
 */
export const SCROLL_DURATION_S = 1.05;

/**
 * EFFETTO MAGNETICO: UNO SOLTANTO, sulla sezione Chi sono (richiesta
 * esplicita). Soglia in px entro cui Snap aggancia. 'proximity' (e non
 * 'mandatory') è la differenza chiave: il magnete agisce solo entro la
 * soglia, mentre 'mandatory' è lo snap rigido che spezza l'inerzia.
 * Fuori dalla soglia lo scroll resta libero — Works, Metodo e Contatti
 * non hanno stop (i marker data-snap della Works restano nel DOM,
 * misurati da ProjectsScene, ma non vengono registrati da nessuno).
 *
 * Il richiamo NON passa `duration`: Snap chiama `lenis.scrollTo` senza
 * duration, e il default è quella dell'istanza, quindi la posa sul
 * bersaglio ha lo stesso carattere dello scroll che la precede.
 */
export const SNAP_DISTANCE_PX = 240;

/**
 * Il debounce è il silenzio dopo l'ultimo colpo di rotellina prima che
 * Snap valuti: Snap proietta `lenis.scroll + ultimo delta` (delta già
 * moltiplicato per SCROLL_GAIN dal motore) e richiama solo se la
 * proiezione cade entro SNAP_DISTANCE_PX. La proiezione sbaglia di
 * `progresso × delta` — quanto la coda duration ha già percorso del
 * colpo — e l'errore è ASIMMETRICO nel senso giusto: chi si ferma CORTO
 * viene proiettato più vicino al bersaglio (il magnete prende), chi
 * parte oltre viene proiettato più lontano (il magnete non combatte).
 * 257ms ≈ 25% della posa di 1.05s: abbastanza dopo da distinguere un
 * colpo da un burst (ogni colpo riarma il timer), abbastanza prima che
 * la valutazione cada dentro la banda mentre la coda è ancora in corsa.
 */
export const SNAP_DEBOUNCE_MS = 257;

/* ==========================================================================
   SEQUENZA HERO → LAVORI (dissoluzione del ritratto)
   ========================================================================== */

/**
 * HERO_SCROLL_LENGTH — la DURATA della sequenza, come frazione della
 * distanza fra le due sezioni.
 *
 * Prima era 0.54 e la sequenza sembrava non concludersi: la dissoluzione
 * partiva tardi, perché i primi due terzi di scroll non muovevano niente.
 * Ora è 0.27, poco più della metà della precedente (0.54 → 0.27 del
 * viaggio totale): è il valore che chiede «concludersi in circa metà
 * dello scroll attuale». Alzarlo allunga la sequenza, abbassarlo la
 * accorcia.
 *
 * Resta 0.27 e NON viene sovrapposto alla scena About: il cappio di
 * nebulosa che esce dal bordo inferiore dell'hero è intenzionale (nessun
 * raccord).
 *
 * DISSOLVE_START e DISSOLVE_END — INIZIO e FINE della dissoluzione, in
 * frazione del progresso della sequenza (0 = appena comincia, 1 =
 * finisce). Il trucco per togliere il tratto morto è DISSOLVE_START a
 * 0: il ritratto e il testo reagiscono dal PRIMO pixel di scroll invece
 * di aspettare. Alzarlo reintroduce l'attesa; abbassare DISSOLVE_END
 * finisce la dissoluzione prima, lasciando un tratto finale in cui la
 * pagina è già vuota.
 */
// 0.27 → 0.4 (12/2026): a 0.27 tutta la dissoluzione stava in 243px a 1440,
// cioe' un solo colpo di rotella, e il viso «spariva» invece di sgranarsi.
// Con 0.4 sono ~360px: abbastanza per vedere le particelle prendere il posto
// del ritratto, non tanto da tornare al tratto morto del vecchio 0.54.
export const HERO_SCROLL_LENGTH = 0.4;
export const DISSOLVE_START = 0;
export const DISSOLVE_END = 1;


/* ==========================================================================
   INGRESSO DEI BLOCCHI (Reveal — corsie di entrata delle sezioni di testo)
   ========================================================================== */

/**
 * Il TRAGUARDO del blocco inquadrato allo stop: dove il blocco deve
 * essere salito perché il suo ingresso sia considerato finito, in
 * frazione di viewport. È il traguardo, non uno stop magnetico. Scelto
 * perché il blocco finisca a `REVEAL_SETTLE_SHARE × viewport` px dal
 * bordo superiore (per la scheda missione: i due titoli già in alto,
 * circa 96px = la posizione di stop magnetico) senza attraversare il
 * centro della schermata.
 */
export const REVEAL_SETTLE_SHARE = 0.11;

/**
 * Il traguardo degli blocchi che il fermo NON inquadra — quelli sotto il
 * bordo inferiore della viewport quando la sezione raggiunge il proprio
 * stop (una sezione più alta di una viewport, o una finestra più bassa:
 * la chiusura e il bottone della Method sotto gli ~830px di viewport; i
 * blocchi impilati sotto `lg`).
 *
 * Per questi blocchi il traguardo alto di `REVEAL_SETTLE_SHARE` NON
 * FUNZIONA: il loro fermo è un numero che non incontrano mai, l'intera
 * corsia cadrebbe negli ultimi ~130px prima del bordo superiore — la
 * fascia coperta dall'header — e i blocchi resterebbero a opacità 0 e
 * sfocati per tutta la risalita. Sul non si vedrebbe nulla: è il difetto
 * per cui la CTA «AVVIA UN PROGETTO» sotto Il mio metodo era scomparsa
 * su finestre corte. 0.5 riporta il traguardo al centro della
 * schermata: il blocco si accende salendo dalla metà in poi.
 */
export const REVEAL_UNFRAMED_SETTLE_SHARE = 0.5;

/**
 * Quanta parte della BANDA DELLA SEZIONE il blocco ci mette a entrare.
 *
 * È una frazione della banda, non una quota di viewport: la corsia si
 * accorcia da sola quando la sezione è bassa (poco scroll fra il suo
 * arrivo e il suo fermo) e si allunga quando è alta, quindi la velocità
 * apparente dell'ingresso è la stessa a 720px come a 1440px.
 */
export const REVEAL_SPAN_SHARE = 0.24;

/**
 * Quanto la corsia si accorcia passando dal primo blocco all'ultimo.
 *
 * Gli ultimi blocchi hanno poco spazio davanti, quindi la corsia si
 * stringe; ma solo a metà, perché azzerarla li renderebbe un lampo. Un
 * lampo non è un ingresso.
 */
export const REVEAL_SPAN_TIGHTENING = 0.3;

