/**
 * Come si presenta il ritratto nella hero.
 *
 * - `retino`: il viso e' disegnato dalle STESSE particelle della nebulosa,
 *   disposte come una stampa a retino (punti grandi nelle luci, piccoli nelle
 *   ombre). Il passaggio alla nebulosa e' continuo per costruzione: non c'e'
 *   un disegno che se ne va e una polvere che arriva, sono gli stessi punti.
 *   L'SVG resta solo come marchio nell'header, e compare mentre vola li'.
 * - `cartoon`: il ritratto SVG a colori con le sue reazioni, come prima.
 *
 * Una sola costante perche' le due strade toccano due componenti (la hero e
 * il canvas) che devono essere d'accordo, e perche' si possa tornare indietro
 * cambiando una riga.
 */
export type PortraitMode = 'retino' | 'cartoon';
// Di nuovo il disegno: col retino il ritratto a riposo era nascosto, e le
// reazioni (sguardo, sorriso, sorpresa) non si vedevano piu'.
export const PORTRAIT_MODE: PortraitMode = 'cartoon';

/**
 * Particelle senza il colore del pixel d'origine. Con la palette monocroma il
 * rosa della pelle sui punti appena staccati dal viso stonava: la sagoma nasce
 * gia' del grigio carta della nebulosa.
 */
export const PARTICLES_MONOCHROME = false;
