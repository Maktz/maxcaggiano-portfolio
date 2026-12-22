// La massa: quanta polvere porta ogni esperienza e quando arriva. Logica pura, senza WebGL.

import type { CvEntry } from '@/data/cv';
import { clamp } from '@/lib/scene/math';
import type { Vec3 } from '@/lib/scene/math';

/** Una tinta per esperienza, fra il bianco caldo, il vermiglio e l'oltremare del sito. */
export const TINTS: Vec3[] = [
  [1, 0.357, 0.227],
  [1, 0.42, 0.62],
  [0.345, 0.408, 1],
  [0.68, 0.47, 1],
  [1, 0.68, 0.25],
  [0.33, 0.78, 0.76],
  [0.925, 0.894, 0.812],
];

const monthIndex = (ym: string): number => {
  const [y, m] = ym.split('-').map(Number);
  return y * 12 + (m - 1);
};

/** Mesi di durata, estremi compresi. Un'esperienza in corso arriva a oggi, mai oltre. */
export const months = (e: Pick<CvEntry, 'start' | 'end'>, now: Date): number => {
  const today = now.getFullYear() * 12 + now.getMonth();
  const end = e.end ? Math.min(monthIndex(e.end), today) : today;
  return Math.max(1, end - monthIndex(e.start) + 1);
};

/**
 * La quota di polvere di ogni esperienza, somma 1. La durata pesa ma non in proporzione secca:
 * dieci anni accanto a uno renderebbero invisibili i progetti recenti.
 */
export const shares = (entries: CvEntry[], now: Date): number[] => {
  const w = entries.map((e) => Math.pow(months(e, now), 0.6));
  const sum = w.reduce((a, b) => a + b, 0);
  return w.map((v) => v / sum);
};

/** Quanto è arrivata la polvere di una voce, dalla sua posizione nello schermo: 0 sotto, 1 quando si legge. */
export const arrival = (top: number, viewH: number): number => clamp((viewH * 0.96 - top) / (viewH * 0.42));

/** La voce che si sta leggendo: quella che contiene la linea di lettura, o nessuna. */
export const readingIndex = (rects: { top: number; bottom: number }[], line: number): number =>
  rects.findIndex((r) => r.top <= line && r.bottom >= line);
