// Dove stanno marchio e copertina di ogni lavoro. Prima il marchio, da solo e grande: è l'arrivo.
// Poi sale, si fa più piccolo e sotto si sviluppa la copertina: prima chi è, poi cosa ho fatto.
// Si ragiona in pixel, perché a comandare sono i margini della pagina, e si restituisce in unità della scena.

import type { CoverBox } from './journey';

/** Un posto per il marchio, in unità della scena sul piano della copertina: centro e mezza altezza. */
export interface MarkSeat { x: number; y: number; h: number }

export interface Stand {
  cover: CoverBox;
  mark: { seat: MarkSeat; solo: MarkSeat } | null;
}

/** Lo spazio libero per un lavoro, in pixel. */
export interface Area { x0: number; x1: number; y0: number; y1: number; /** a sinistra sul margine, o al centro */ flag: boolean }

export const standOf = (
  area: Area,
  /** larghezza su altezza di marchio e copertina */
  mark: number,
  cover: number,
  /** da pixel a unità della scena */
  local: (x: number, y: number) => [number, number],
  upp: number,
  z: number,
): Stand => {
  const W = area.x1 - area.x0, H = area.y1 - area.y0;
  const gap = Math.max(14, H * 0.045);
  // un marchio largo e uno alto devono pesare uguale: si pareggia l'area, non l'altezza
  const even = Math.sqrt((0.17 * W * H) / mark);
  const mh = Math.min(even, (H - gap) * 0.46, (W * (area.flag ? 0.86 : 0.94)) / mark);
  const ch = Math.min(H - gap - mh, H * 0.56, (W * (area.flag ? 0.86 : 0.98)) / cover);
  const top = area.y0 + (H - mh - gap - ch) / 2;
  const cx = (w: number) => (area.flag ? area.x0 + w / 2 : (area.x0 + area.x1) / 2);
  const sh = Math.min(H * 0.74, (W * 0.94) / mark, even * 1.75);
  const seat = (x: number, y: number, h: number): MarkSeat => {
    const [a, b] = local(x, y);
    return { x: a, y: b, h: (h / 2) * upp };
  };
  const [ix, iy] = local(cx(ch * cover), top + mh + gap + ch / 2);
  return {
    cover: { x: ix, y: iy, z, h: ch * upp, w: ch * cover * upp },
    mark: {
      seat: seat(cx(mh * mark), top + mh / 2, mh),
      solo: seat((area.x0 + area.x1) / 2, area.y0 + H / 2, sh),
    },
  };
};
