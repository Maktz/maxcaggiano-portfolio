// RESA CROMATICA DEL VOLTO — unico file di configurazione.
//
// Il ritratto (/max.svg) è un disegno piatto. Qui vivono TUTTI i valori che
// governano la sua colorazione: tinte dell'incarnato, geometria del gradiente,
// periodo della deriva e i parametri del glow. Cambiare un colore o un tempo si
// fa qui, senza toccare la logica di HeroScene né l'SVG.
//
// PERCHÉ I GRADIENTI NON STANNO NEL FILE.
//
// /max.svg viene letto due volte: come <img> dal canvas, che ne campiona l'ALPHA
// per costruire la sagoma di particelle, e come testo da HeroScene, che lo
// inietta inline per animare i path. Un gradiente non altera l'alpha, quindi
// potrebbe stare nel file senza rompere la sagoma — ma il GLOW no: un
// feGaussianBlur diffonderebbe l'alpha sui contorni e la sagoma si allargherebbe.
// Per tenerli coerenti e lasciare il file intatto, gradiente e glow vengono
// costruiti qui e applicati alla COPIA INLINE: il file resta la sorgente pura
// della sagoma, la copia inline è il volto colorato.

import { reducedMotion } from '@/lib/motionPreference';

// --- INCARNATO ---------------------------------------------------------------
// Tono desaturato ma non pallido: leggermente più scuro e saturo del crema
// originale (L~76%, S~57%), così il volto ha corpo sul blu di fondo. Vive come
// STOP del flusso (#E2B59F) — il volto non ha più un gradiente volumetrico
// proprio, ma condivide la banda del flusso con tutto l'avatar. SKIN_BASE resta
// l'unica definizione del tono (usata da FLOW_STOPS) così non è ridefinito altrove.
export const SKIN_BASE = '#E2B59F'; // incarnato principale (caldo, non pallido)

// Riempimento piatto originale dei tre path della pelle, sostituito dal
// riferimento al gradiente del flusso. Coincide con il vecchio --color-pink.
export const SKIN_FLAT_FILL = '#FCB2BC';

// --- FLUSSO DI COLORE --------------------------------------------------------
// Un alone che DAL CENTRO verso l'ESTERNO attraversa il volto in quattro fasce
// ben leggibili (ispirato al riferimento "bloom": nucleo chiaro che vira verso
// il caldo e sbiadisce nel blu ai bordi). Un solo radialGradient, sul SOLO
// volto: le sopracciglia stanno FUORI (BROW_SWAP, marrone fisso — dentro il
// flusso assumevano il colore della pelle sottostante e scomparivano) e anche
// il Cappello è escluso (vedi HAT_SWAP) così resta beige riconoscibile.
// Non è una traslazione ma un raggio che pulsa in un
// INTERVALLO AMPIO. Gerarchia del colore, dal centro verso il bordo:
//   - nucleo CREMA calda piu' gialla #F0E6BE (offset 0–0.18);
//   - ponte albicocca #EACBAE (offset ~0.42);
//   - incarnato #E2B59F DOMINANTE (offset 0.55–0.80);
//   - blu morbido #9DB4EA nell'ULTIMO 12% (offset 0.88–1.0).
// Il centro del gradiente è il centro del volto (tra occhi e naso), condiviso
// tra i 3 path della pelle e la sagoma delle particelle così restano coerenti.
// Con il centro fisso lì, il mento è
// il punto più lontano del viso: il raggio minimo è tarato perché il blu parta
// appena OLTRE la sagoma (alone al bordo) senza toccare guance o mento.
//
// STESSO GRADIENTE SU SVG E PARTICELLE. L'SVG genera il radialGradient con un
// <animate> sul raggio; il canvas legge lo STESSO raggio con flowRadiusAt() e
// colora ogni particella in base alla sua distanza dal centro, così volto e
// sagoma respirano all'unisono.
export const FLOW_PERIOD_S = 4;
export const FLOW_CENTER = { cx: 129, cy: 172 };
// Raggio animato con escursione AMPIA (160px) così il respiro si VEDE sul volto:
// le transizioni tra le fasce attraversano letteralmente guance e mento.
// Geometria misurata su max.svg: il mento è il punto più lontano del viso
// (~177px dal centro), le guance a ~76px. Con raggio minimo 230 il mento sta a
// offset 0.77 e le guance a 0.33; col raggio massimo 390 scendono a 0.45 e 0.20.
// Così:
//   - al minimo il mento resta nella fascia incarnato (0.55–0.80): mai blu,
//     mentre il blu inizia a ~202px = appena OLTRE la sagoma (alone al bordo);
//   - al massimo mento e guance risalgono verso albicocca/crema: il nucleo
//     chiaro "fiorisce" verso l'esterno, come nel riferimento "bloom".
// gradientUnits "userSpaceOnUse" (viewBox 258x332) così il gradiente scala con
// l'icona e resta identico nell'header.
export const FLOW_RADIUS_MIN = 230;
export const FLOW_RADIUS_MAX = 390;
export const FLOW_STOPS = [
  { offset: 0.0, color: '#F0E6BE' }, // nucleo — crema calda piu' gialla (ex giallo)
  { offset: 0.18, color: '#F0E6BE' }, // fine nucleo crema
  { offset: 0.42, color: '#EACBAE' }, // ponte albicocca
  { offset: 0.55, color: SKIN_BASE }, // incarnato — prende il sopravvento
  { offset: 0.8, color: SKIN_BASE }, // incarnato DOMINANTE sulla fascia centrale
  { offset: 0.88, color: '#9DB4EA' }, // blu — inizio rim (ultimo ~12%)
  { offset: 1.0, color: '#9DB4EA' }, // bordo — blu morbido
] as const;

// --- BORDO OCCHIALI ----------------------------------------------------------
// Il bordo delle lenti NON prende il flusso: resta il NERO del disegno
// originale (#111827), che sul blu di fondo legge comunque come montatura scura
// e netta — un tentativo di tinta blu (#102A82) si fondeva con il fondo ed è
// stato tolto. Le lenti sono trasparenti (nessun riempimento) e le pupille
// (fill="#111827") restano intatte: lo swap tocca SOLO lo spessore dello
// stroke, mai il colore né il fill. Lo spessore è ridotto di circa un terzo
// rispetto all'originale (10→6.7, 9→6), così la montatura è più fine e non
// ruba spazio al volto.
export const GLASSES_STROKE_FROM = '#111827'; // nero del disegno, invariato
export const GLASSES_STROKE_WIDTHS: ReadonlyArray<{ from: string; to: string }> = [
  { from: '10', to: '6.7' },
  { from: '9', to: '6' },
];
export const FLOW_GRADIENT_ID = 'faceFlow';

// --- GLOW --------------------------------------------------------------------
// Alone tenue attorno al contorno, applicato via CSS drop-shadow sul contenitore
// del volto: segue il contorno dell'SVG e resta attaccato al nodo che vola. Il
// filtro è nello spazio locale dell'elemento, quindi scala con il ritratto
// durante la salita/discesa (glow proporzionale alla dimensione del volto).
// Colore: giallo del sito (--color-accent) ma leggermente più CALDO, verso
// l'ambra (255 224 16 invece di 255 229 0): il glow stacca il contorno con
// una luce più "dorata" senza diventare arancione. In tripletta RGB per rgba().
export const GLOW_COLOR = '255 224 16'; // #FFE010 — accent riscaldato
export const GLOW_BLUR_PX = 12;
export const GLOW_OPACITY_MIN = 0.25;
export const GLOW_OPACITY_MAX = 0.45;
export const GLOW_PERIOD_S = 4;

// --- CONTORNO SCURO ----------------------------------------------------------
// Bordo esterno scuro che rende leggibile il volto (e l'icona nell'header) sul
// blu di fondo. È il PRIMO drop-shadow del nodo [data-face-host], sovrapposto al
// glow giallo: un alone crispo scuro col glow tenue giallo dietro. Stesso nodo →
// identico tra volto grande e icona in alto a sinistra. Colore: --color-deep.
export const CONTOUR_COLOR = '16 42 130'; // #102A82 (--color-deep)
export const CONTOUR_BLUR_PX = 3;
export const CONTOUR_OPACITY = 0.55;

const rgba = (triplet: string, alpha: number): string =>
  `rgba(${triplet.trim().split(/\s+/).join(', ')}, ${alpha})`;

/**
 * Pubblica i parametri del glow come custom property su :root, così l'animazione
 * CSS in index.css li legge senza duplicare i valori. Da chiamare una volta al
 * mount. I fallback nel CSS coprono il primo frame, prima di questa iniezione.
 */
export const applyFaceGlowVars = (
  root: HTMLElement = document.documentElement,
): void => {
  root.style.setProperty('--face-glow-blur', `${GLOW_BLUR_PX}px`);
  root.style.setProperty('--face-glow-min', rgba(GLOW_COLOR, GLOW_OPACITY_MIN));
  root.style.setProperty('--face-glow-max', rgba(GLOW_COLOR, GLOW_OPACITY_MAX));
  root.style.setProperty('--face-glow-period', `${GLOW_PERIOD_S}s`);
  // Contorno scuro: pubblicato qui così i valori restano in un unico file di
  // configurazione (come richiesto) e il CSS non li duplica.
  root.style.setProperty('--face-contour-blur', `${CONTOUR_BLUR_PX}px`);
  root.style.setProperty(
    '--face-contour-color',
    rgba(CONTOUR_COLOR, CONTOUR_OPACITY),
  );
};

// --- FLUSSO: DEFS PER L'SVG --------------------------------------------------
// Il radialGradient del flusso, centrato sul volto (FLOW_CENTER) con asse
// orizzontale e raggio animato. L'<animate> pulsa il raggio r da FLOW_RADIUS_MIN
// a FLOW_RADIUS_MAX e torna (ping-pong: 0→0.5→1 nei keyTimes), così il ciclo è
// seamlessly (la fine coincide con l'inizio, raggio minimo a entrambe). Non è
// una traslazione ma il raggio che respira: lato rendering, nessun ricalcolo
// dei path, resta attivo mentre il nodo vola. Nessun <path> nel blocco: gli
// indici del rig sono salvi. Il centro (offset 0) è sempre crema, quindi il
// centro non torna mai al blu nei passaggi di ciclo.
const buildFlowDefs = (gradientId: string): string => {
  const { cx, cy } = FLOW_CENTER;
  const drift = reducedMotion
    ? ''
    : `<animate attributeName="r" ` +
      `values="${FLOW_RADIUS_MIN}; ${FLOW_RADIUS_MAX}; ${FLOW_RADIUS_MIN}" ` +
      `keyTimes="0; 0.5; 1" ` +
      `calcMode="spline" keySplines="0.42 0 0.58 1; 0.42 0 0.58 1" ` +
      `dur="${FLOW_PERIOD_S}s" repeatCount="indefinite"/>`;
  const stops = FLOW_STOPS.map(
    (stop) => `<stop offset="${stop.offset}" stop-color="${stop.color}"/>`,
  ).join('');
  return (
    `<radialGradient id="${gradientId}" gradientUnits="userSpaceOnUse" ` +
    `cx="${cx}" cy="${cy}" r="${FLOW_RADIUS_MIN}" ` +
    `fx="${cx}" fy="${cy}">${stops}${drift}</radialGradient>`
  );
};

// IL FLUSSO TOCCA SOLO LA PELLE. Un tempo qui c'era un FLOW_SWAP che mandava
// nel gradiente anche riempimenti e tratti "capelli/sopracciglia", ma in
// max.svg quelle etichette non corrispondono a path reali:
//   - #5C4033 NON è "capelli" (lo scalpo è coperto dal cappello): compare
//     SOLO sulle DUE IRIDI, che venivano tinte di crema/giallo chiaro;
//   - #8D5B3A (sopracciglia) con lo STESSO gradiente userSpaceOnUse del volto
//     assumeva il colore ESATTO della pelle sottostante → contrasto zero,
//     sopracciglia invisibili.
// Entrambe le voci sono quindi state rimosse: le iridi restano il loro
// marrone originale #5C4033 (disegno intatto) e le sopracciglia passano al
// marrone fisso BROW_STROKE_TO, desaturato e coerente con l'incarnato attuale.
export const BROW_STROKE_FROM = '#8D5B3A'; // stroke originale delle sopracciglia
export const BROW_STROKE_TO = '#6F5142'; // marrone caldo desaturato (fuori flusso)
// Il NOSO è un tratto piatto #D99B82 (rosato, più saturo del volto): lo si
// porta allo STESSO colore delle labbra (#CB7D6A, stroke della bocca) per
// unificare i tratti sommarî del viso. Un solo path nel file usa #D99B82,
// quindi il token è univoco e non tocca altro.
export const NOSE_STROKE_FROM = '#D99B82'; // stroke originale del naso
export const NOSE_STROKE_TO = '#CB7D6A'; // colore delle labbra (stroke bocca)
// Il cappellino resta BEIGE fisso, staccato dall'incarnato: le quattro tinte
// originali (#EDDEC1 corona, #DAC9A6 tesa, #B59E7F cuciture, #B09A7B dettaglio)
// vengono riscritte con una palette beige coerente e desaturata. Sono
// sostituzioni PIANE (non gradiente): il cappello non respira e così resta
// immediatamente riconoscibile anche quando l'incarnato muta tono attorno.
const HAT_SWAP: Array<{ from: string; to: string }> = [
  { from: '#EDDEC1', to: '#EAE0C4' }, // corona
  { from: '#DAC9A6', to: '#D6C49E' }, // tesa/visiera
  { from: '#B59E7F', to: '#AF986F' }, // cuciture
  { from: '#B09A7B', to: '#A68D66' }, // dettaglio scuro
];

/**
 * Trasforma il markup grezzo di max.svg nel volto colorato COMPLETO:
 * - inietta il <defs> subito dopo il tag <svg> con il gradiente del flusso
 *   (#faceFlow) e la sua animazione;
 * - ritinte la pelle (3 path #FCB2BC) sul gradiente del flusso (#faceFlow),
 *   mentre cappello (HAT_SWAP), sopracciglia (BROW), naso (NOSE, allineato
 *   alle labbra) e bordo occhiali restano tinte piane: la banda chiara
 *   attraversa il volto senza rendere invisibili i tratti sommarî;
 * - mantieni il nero delle montature (#111827, come nel disegno) riducendone
 *   solo lo spessore di ~1/3, per una montatura più fine senza toccare lenti
 *   trasparenti, pupille e sopracciglia.
 * Il resto del disegno è intatto e nessun <path> viene aggiunto o rimosso, così
 * gli indici di faceRig e dell'overlay reazioni restano allineati.
 */
export const applyAvatarColors = (
  markup: string,
  gradientId: string = FLOW_GRADIENT_ID,
): string => {
  if (!markup) return markup;
  const gradRef = `url(#${gradientId})`;
  // Volto: dal riempimento piatto direttamente sul flusso condiviso.
  let out = markup
    .split(`fill="${SKIN_FLAT_FILL}"`)
    .join(`fill="${gradRef}"`);
  // Sopracciglie: marrone PIATTO, mai il gradiente (col gradiente condiviso
  // col volto sparivano: stesso colore della pelle a parità di raggio).
  const browToken = `stroke="${BROW_STROKE_FROM}"`;
  if (out.includes(browToken)) {
    out = out.split(browToken).join(`stroke="${BROW_STROKE_TO}"`);
  }
  // Naso: stesso colore delle labbra (#CB7D6A) così i tratti sommarî del viso
  // parlano la stessa lingua cromatica. Stroke-only, token univoco nel file.
  const noseToken = `stroke="${NOSE_STROKE_FROM}"`;
  if (out.includes(noseToken)) {
    out = out.split(noseToken).join(`stroke="${NOSE_STROKE_TO}"`);
  }
  // Le iridi (#5C4033) e le pupille (#111827) restano il marrone originale
  // dello SVG: nessuna sostituzione le tocca.
  // Cappello: tinte piane beige, fuori dal flusso (nessun url(#...)): deve
  // restare riconoscibile come cappello in ogni fase del respiro.
  for (const { from, to } of HAT_SWAP) {
    const token = `fill="${from}"`;
    if (!out.includes(token)) continue;
    out = out.split(token).join(`fill="${to}"`);
  }
  // Bordo occhiali: SOLO lo spessore dello stroke — il nero #111827 è quello
  // del disegno e resta invariato. Si aggancia il token combinato
  // `stroke="#111827" stroke-width="X"`, che identifica SOLO le montature (le
  // sopracciglia usano un altro colore di stroke), così si riduce di ~1/3
  // senza toccare né le pupille (fill) né le sopracciglia.
  for (const { from, to } of GLASSES_STROKE_WIDTHS) {
    const token = `stroke="${GLASSES_STROKE_FROM}" stroke-width="${from}"`;
    if (!out.includes(token)) continue;
    out = out
      .split(token)
      .join(`stroke="${GLASSES_STROKE_FROM}" stroke-width="${to}"`);
  }
  const defs = `<defs>${buildFlowDefs(gradientId)}</defs>`;
  return out.replace(/(<svg\b[^>]*>)/i, `$1${defs}`);
};

// --- FLUSSO: SAMPLER PER IL CANVAS -------------------------------------------
// Il canvas non ha il radialGradient dell'SVG, quindi rilegge gli STESSI stop e
// lo STESSO raggio animato in JS. Una particella è colorata in base alla sua
// DISTANZA dal centro del volto (FLOW_CENTER), normalizzata sul raggio corrente:
// sampleFlowByDistance() = sampleFlowColor(dist / raggio). Così volto e sagoma
// respirano all'unisono, con il centro crema e il blu al bordo.
const HEX_RE = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i;
const toRgb = (hex: string): [number, number, number] => {
  const m = HEX_RE.exec(hex);
  return m
    ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)]
    : [255, 255, 255];
};
const FLOW_RGB = FLOW_STOPS.map((s) => ({ offset: s.offset, rgb: toRgb(s.color) }));
const wrap01 = (t: number): number => ((t % 1) + 1) % 1;

/**
 * Raggio corrente del flusso (unità viewBox) al tempo `elapsed` (secondi).
 * Replica l'<animate> dell'SVG: ping-pong MIN→MAX→MIN in FLOW_PERIOD_S, con
 * ease-in-out (stesso feel delle keySplines "0.42 0 0.58 1"). A movimento
 * ridotto resta fisso al minimo, come il gradiente statico.
 */
export const flowRadiusAt = (elapsed: number): number => {
  if (reducedMotion) return FLOW_RADIUS_MIN;
  const cycle = wrap01(elapsed / FLOW_PERIOD_S); // 0..1
  const tri = cycle < 0.5 ? cycle * 2 : (1 - cycle) * 2; // 0..1..0
  const eased = tri * tri * (3 - 2 * tri); // smoothstep ≈ ease-in-out
  return FLOW_RADIUS_MIN + (FLOW_RADIUS_MAX - FLOW_RADIUS_MIN) * eased;
};

/** Colore del flusso come tripletta [r, g, b] all'OFFSET t (0..1, avvolto). */
export const sampleFlowRgb = (t: number): [number, number, number] => {
  const x = wrap01(t);
  let hi = 1;
  while (hi < FLOW_RGB.length && FLOW_RGB[hi].offset < x) hi += 1;
  const lo = Math.max(0, hi - 1);
  const a = FLOW_RGB[lo];
  const b = FLOW_RGB[Math.min(hi, FLOW_RGB.length - 1)];
  const span = b.offset - a.offset || 1;
  const f = Math.min(1, Math.max(0, (x - a.offset) / span));
  return [
    Math.round(a.rgb[0] + (b.rgb[0] - a.rgb[0]) * f),
    Math.round(a.rgb[1] + (b.rgb[1] - a.rgb[1]) * f),
    Math.round(a.rgb[2] + (b.rgb[2] - a.rgb[2]) * f),
  ];
};

/** Colore del flusso (stringa `rgb(...)`) all'OFFSET t (0..1, avvolto). */
export const sampleFlowColor = (t: number): string => {
  const [r, g, bl] = sampleFlowRgb(t);
  return `rgb(${r} ${g} ${bl})`;
};
