import type { DrillPiece, Hole } from './kit';
export interface Spot { hole: Hole; piece: DrillPiece; x: number; y: number; z: number; axis: 'x' | 'y' | 'z'; len: number }
/** Координати отвору на плиті → точка в моделі. Та сама пара (u, v), що на кресленні. b — плита з результату рушія. */
export function spots(piece: DrillPiece, b: { code: string; x: number; y: number; z: number; w: number; h: number; d: number }): Spot[] {
  const c = b.code, F = b.z + b.d, T = 18, out: Spot[] = [], put = (hole: Hole, x: number, y: number, z: number, axis: Spot['axis'], len: number) => out.push({ hole, piece, x, y, z, axis, len });
  for (const h of piece.holes) { const dp = h.through ? T : h.depth || 6;
    if (/^(БЛ|БП|ПР)/.test(c) || /-ПС[ЛП]$/.test(c)) { const y = b.y + h.u, z = F - h.v; if (h.edge) { put(h, b.x + T / 2, h.u < b.h / 2 ? b.y + dp / 2 : b.y + b.h - dp / 2, z, 'y', dp); continue }
      const side = /-ПСЛ$/.test(c) ? 'right' : /-ПСП$/.test(c) ? 'left' : h.face; put(h, h.through ? b.x + T / 2 : side === 'left' ? b.x + dp / 2 : b.x + T - dp / 2, y, z, 'x', dp) }
    else if (/^Д[ХН]/.test(c) || /^Нерухома/.test(piece.name)) { const z = F - h.v; if (h.kind === 'sensor') put(h, b.x + h.u, b.y + T / 2, F - dp / 2, 'z', dp); else if (h.edge) put(h, h.u < b.w / 2 ? b.x + dp / 2 : b.x + b.w - dp / 2, b.y + T / 2, z, 'x', dp); else put(h, b.x + h.u, b.y + T / 2, z, 'y', dp) }
    else if (/^Ф\d/.test(c)) put(h, b.x + h.v, b.y + h.u, h.through ? b.z + T / 2 : b.z + dp / 2, 'z', dp);
    else if (/-Б$/.test(c)) put(h, b.x + T / 2, b.y + h.v, F - h.u, 'x', dp) }
  return out;
}
