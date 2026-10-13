export const BRAND_TITLE_TEXT = 'Max Caggiano';

export const BRAND_TITLE_COMMON_CLASS =
  'font-display font-black !leading-none tracking-tighter text-accent antialiased';

/**
 * Classe del titolo nel preloader. Uguale a quella comune ma SENZA
 * `tracking-tighter`: la spaziatura qui e pilotata da una MotionValue inline,
 * quindi prioritaria, e la classe ne annullerebbe l effetto.
 *
 * Il preloader mostra "Max Caggiano" in title-case (iniziali maiuscole, resto
 * minuscolo), esattamente come l header: nessuna resa uppercase, quindi
 * markup e resa coincidono.
 */
export const BRAND_TITLE_PRELOADER_CLASS =
  'font-display font-black !leading-none text-accent antialiased';

export const BRAND_TITLE_HEADER_CLASS =
  `${BRAND_TITLE_COMMON_CLASS} text-2xl md:text-4xl`;

/**
 * Spaziatura fra le lettere nel preloader, espressa in em come il tracking
 * dell'header. Vale -0.05em, lo stesso di `tracking-tighter`, quindi IDENTICO
 * al valore dell'header: il titolo del preloader nasce già con la spaziatura
 * finale e l'handoff FLIP non ha più uno scarto di tracking da annullare.
 *
 * Resta una costante separata (e non il riferimento diretto alla costante
 * dell'header) perché il preloader la applica inline via MotionValue: se un
 * giorno le due volute divergono, questo è il punto in cui si staccano.
 */
export const BRAND_TITLE_PRELOADER_TRACKING_EM = -0.05;

export const BRAND_TITLE_HEADER_TRACKING_EM = -0.05;

/**
 * Dimensione del titolo nel preloader a scroll 0.
 *
 * +1/4 applicato due volte rispetto al valore di partenza: 96/72/48 -> 120/90/60 -> 150/90/60.
 *
 * I breakpoint NON sono piu' una semplice scalata dello stesso fattore: il
 * titolo (in title-case) e largo ~7.39px per ogni px di font-size
 * (misurato a 120px: 887.16px di larghezza), quindi la dimensione massima
 * dipende dalla viewport disponibile.
 * Con 150px servono >= 1319px: su viewport piu strette il titolo verrebbe
 * tagliato dal bordo. Le soglie sono quindi ricalcolate perch ogni fascia
 * tenga il titolo entro il ~92% della larghezza utile.
 *
 * La dimensione di arrivo resta invariata: e' il valore che deve combaciare
 * con il titolo dell'header, quindi aumentarla romperebbe il raccordo.
 */
export const getBrandTitleStartSize = (width: number) =>
  width >= 1319 ? 150 : width >= 1055 ? 120 : width >= 792 ? 90 : width >= 560 ? 60 : 45;

export const getBrandTitleTargetSize = (width: number) =>
  width >= 768 ? 36 : 24;

export const BRAND_HEADER_CENTER_Y = 47.5;
