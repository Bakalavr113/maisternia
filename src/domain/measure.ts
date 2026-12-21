import type { Measure } from './types';
export interface MeasureResult { width: number | null; height: number | null; depth: number | null; left: number | null; right: number | null; lean: number; notes: string[]; narrow: number | null }
const mins = (a: (number | null)[]) => { const b = a.filter((v): v is number => v != null && v > 0); return b.length ? Math.min(...b) : null };
/** Координати обох стін міряють від однієї вертикальної лазерної площини. Прямий корпус стає лише у спільний проміжок усіх висот. */
export function solve(m: Measure): MeasureResult {
  const P = m.walls.filter(p => p.left != null && p.right != null) as { h: number; left: number; right: number }[], notes: string[] = [];
  let left: number | null = null, right: number | null = null, width: number | null = null, narrow: number | null = null, lean = 0;
  if (P.length) {
    left = Math.max(...P.map(p => p.left)); right = Math.min(...P.map(p => p.right)); narrow = Math.min(...P.map(p => p.right - p.left)); width = right - left;
    lean = Math.max(...P.map(p => p.left)) - Math.min(...P.map(p => p.left));
    if (P.length < 3) notes.push('Міряйте щонайменше на трьох висотах: унизу, посередині, вгорі.');
    if (narrow - width > .5) notes.push(`Стіни нахилені: найвужче місце ${narrow} мм, але прямий корпус стане лише в ${width} мм.`);
    if (width <= 0) notes.push('Лівий замір більший за правий: перевірте, що обидва зроблені від однієї площини.');
  }
  const height = mins(m.heights), depth = mins(m.depths);
  const hs = m.heights.filter((v): v is number => v != null && v > 0); if (hs.length > 1 && Math.max(...hs) - Math.min(...hs) > 5) notes.push(`Висота гуляє на ${Math.max(...hs) - Math.min(...hs)} мм: лишіть фальшпанель під підрізку.`);
  return { width, height, depth, left, right, lean, notes, narrow };
}
