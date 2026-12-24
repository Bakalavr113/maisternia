import { describe, expect, it } from 'vitest';
import { calc, newItem } from '../domain/calc'; import { SEED } from '../domain/catalog';

// Опора Hafele AXILO 78 (637.76.352) — лише п'ята зі штоком; ставиться в монтажну пластину 637.76.333 (каталог Hafele, с. 11-45).
const hw = (r: any, re: RegExp) => r.hardware.find((h: any) => re.test(h.name));
const ov = (a: any, b: any) => a.x < b.x + b.w && b.x < a.x + a.w && a.z < b.z + b.d && b.z < a.z + a.d;
describe('ніжки з каталогу', () => {
  for (const base of ['sides', 'legs']) it(`${base}: пластина на кожну ніжку, ціна з каталогу`, () => {
    const r = calc(newItem('shafa', 1, { base } as any), SEED).r, n = r.boxes.filter((b: any) => b.name === 'Ніжка').length;
    expect(n).toBeGreaterThan(0); expect(hw(r, /^Ніжка/).qty).toBe(n);
    const p = hw(r, /^Монтажна пластина опори/); expect(p.qty).toBe(n); expect(p.price).toBe(45.18);
  });
  for (const base of ['sides', 'legs']) it(`${base}: опора Ø78 за кресленням Hafele, не заходить у цоколь і боковини`, () => {
    const r = calc(newItem('shafa', 1, { base } as any), SEED).r, L = r.boxes.filter((b: any) => b.name === 'Ніжка'), K = r.boxes.filter((b: any) => b.name === 'Цоколь' || /^Боковина/.test(b.name));
    for (const l of L) { expect([l.w, l.d]).toEqual([78, 78]); expect(K.filter((k: any) => k.y < l.y + l.h && ov(l, k))).toEqual([]) }
  });
});
