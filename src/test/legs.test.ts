import { describe, expect, it } from 'vitest';
import { calc, newItem } from '../domain/calc'; import { SEED } from '../domain/catalog';

// Опора Hafele AXILO 78 (637.76.352) — лише п'ята зі штоком; ставиться в монтажну пластину 637.76.333 (каталог Hafele, с. 11-45).
// стик цоколя на перегородці → дві ніжки під ним (знайдено перебором рушія)
const JOINT = { nW: 2800, nS: 4, secs: ['shelves', 'shelves', 'shelves', 'shelves'] };
const hw = (r: any, re: RegExp) => r.hardware.find((h: any) => re.test(h.name));
const ov = (a: any, b: any) => a.x < b.x + b.w && b.x < a.x + a.w && a.z < b.z + b.d && b.z < a.z + a.d;
describe('ніжки з каталогу', () => {
  for (const base of ['sides', 'legs']) it(`${base}: пластина на кожну ніжку, ціна з каталогу`, () => {
    const r = calc(newItem('shafa', 1, { base } as any), SEED).r, n = r.boxes.filter((b: any) => b.name === 'Ніжка').length;
    expect(n).toBeGreaterThan(0); expect(hw(r, /^Ніжка/).qty).toBe(n);
    const p = hw(r, /^Монтажна пластина опори/); expect(p.qty).toBe(n); expect(p.price).toBe(45.18);
  });
  for (const [base, extra] of [['sides', {}], ['legs', {}], ['sides', { doors: '3' }], ['legs', { doors: '3' }], ['sides', { nW: 3600, nS: 5 }], ['legs', { nW: 3600, nS: 5 }], ['legs', JOINT]] as [string, object][]) it(`${base} ${JSON.stringify(extra)}: опора Ø78 за кресленням Hafele, не заходить у цоколь і боковини`, () => {
    const r = calc(newItem('shafa', 1, { base, ...extra } as any), SEED).r, L = r.boxes.filter((b: any) => b.name === 'Ніжка'), K = r.boxes.filter((b: any) => b.name === 'Цоколь' || /^Боковина/.test(b.name));
    expect(L.length).toBeGreaterThan(0); const p = hw(r, /^Монтажна пластина опори/); expect(p.qty).toBe(L.length);
    for (const l of L) { expect([l.w, l.d]).toEqual([78, 78]); expect(K.filter((k: any) => k.y < l.y + l.h && ov(l, k))).toEqual([]) }
  });
  it('стик цоколя: дві ніжки під ним, обидві з пластинами', () => { const r = calc(newItem('shafa', 1, { base: 'legs', ...JOINT } as any), SEED).r, F = r.boxes.filter((b: any) => b.name === 'Ніжка' && b.z > -300); expect(F.length).toBeGreaterThan(5) });
  it('широка шафа: кілька корпусів і ніжки під кожним', () => { const r = calc(newItem('shafa', 1, { nW: 3600, nS: 5 } as any), SEED).r; expect(r.geometry.modules.length).toBeGreaterThan(1) });
  it('кліпса цоколя — ціна з каталогу ВіЯру (637.38.054), кількість — передні ніжки', () => {
    const r: any = calc(newItem('shafa', 1), SEED).r, c = r.consumables.find((x: any) => /^Кліпса цоколя/.test(x.name)), F = r.boxes.filter((b: any) => b.name === 'Ніжка' && b.z > -300).length;
    expect(c.price).toBe(25.26); expect(c.qty).toBe(F);
  });
});
