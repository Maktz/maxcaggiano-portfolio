// Dove stanno logo e copertina di un lavoro: nello stesso posto, uno dopo l'altra. Prima chi è, poi cosa ho fatto.
// Si ragiona in pixel, perché a comandare sono i margini della pagina, e si restituisce in unità della scena.

import type { CoverBox } from './journey';

export interface Stand {
  cover: CoverBox;
  /** centro e mezza altezza del logo, in unità della scena sul piano della copertina */
  mark: { x: number; y: number; h: number } | null;
}

/** Lo spazio libero per un lavoro, in pixel. */
export interface Area { x0: number; x1: number; y0: number; y1: number; /** a sinistra sul margine, o al centro */ flag: boolean }

export const standOf = (
  area: Area,
  /** larghezza su altezza; null se il lavoro non ha un logo */
  mark: number | null,
  cover: number,
  /** da pixel a unità della scena */
  local: (x: number, y: number) => [number, number],
  upp: number,
  z: number,
): Stand => {
  const W = area.x1 - area.x0, H = area.y1 - area.y0;
  const at = (w: number) => local(area.flag ? area.x0 + w / 2 : (area.x0 + area.x1) / 2, area.y0 + H / 2);
  const ch = Math.min(H * 0.94, W / cover);
  const [cx, cy] = at(ch * cover);
  const box = { x: cx, y: cy, z, h: ch * upp, w: ch * cover * upp };
  if (mark === null) return { cover: box, mark: null };
  // un logo largo e uno alto devono pesare uguale: si pareggia l'area, non l'altezza
  const mh = Math.min(Math.sqrt(((area.flag ? 0.24 : 0.3) * W * H) / mark), H * 0.6, (W * 0.96) / mark);
  const [mx, my] = at(mh * mark);
  return { cover: box, mark: { x: mx, y: my, h: (mh / 2) * upp } };
};
