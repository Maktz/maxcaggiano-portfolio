let pen: CanvasRenderingContext2D | null = null;
/** La spaziatura delle parole della barra, in em: la stessa di .bar button nel CSS. */
export const TRACK = -0.012;
/** Quanto è larga una parola nella barra, prima di scriverla. */
export const textWidth = (text: string, weight: number, px: number): number => {
  pen ??= document.createElement('canvas').getContext('2d');
  if (!pen) return text.length * px * 0.55;
  pen.font = `${weight} ${px}px MC, sans-serif`;
  return pen.measureText(text).width + TRACK * px * text.length;
};
