import { describe, expect, it } from 'vitest';
import { calc, newItem } from '../domain/calc'; import { SEED } from '../domain/catalog'; import { spots } from '../domain/place3d';
// REKORD Tech H100 (Italiana Ferramenta, лист Rekord Tech): Ø12 у нижньому торці боковини глибиною 110, ключ S4 через Ø6–Ø8 на висоті 100 зсередини.
const run = (p: object = {}) => calc(newItem('shafa', 1, { base: 'rekord', ...p } as any), SEED);
describe('боковини на торцевих опорах REKORD', () => {
  it('по 2 опори на кожну боковину до підлоги, ціна з каталогу; біля боковин AXILO немає', () => {
    const R = run(), r: any = R.r, s: any = calc(newItem('shafa', 1, { base: 'sides' } as any), SEED).r, row = r.hardware.find((h: any) => /^Опора торцева REKORD/.test(h.name));
    expect(R.errors).toEqual([]); expect(row.qty).toBe(4); expect(row.price).toBe(126.24);
    const legs = (x: any) => x.boxes.filter((b: any) => b.name === 'Ніжка').length; expect(legs(r)).toBe(legs(s) - 4);
  });
  it('отвори: Ø12 у нижньому торці за 25 мм від країв, ключ на 100 мм зсередини — над дном, канал минає конфірмати', () => {
    const r: any = run().r, P = r.drill.filter((p: any) => /^Боковина/.test(p.name)); expect(P.length).toBe(2);
    for (const p of P) {
      expect(p.edge_holes.filter((h: any) => h[2] === 'rek12').map((h: any) => [h[0], h[1]])).toEqual([[0, 25], [0, p.W - 25]]);
      expect(p.holes.filter((h: any) => h[0] === 'rekKey').map((h: any) => [h[1], h[2]])).toEqual([[100, 25], [100, p.W - 25]]);
      for (const c of p.holes.filter((h: any) => h[0] === 'c7' && h[1] < 110 + 3.5)) for (const v of [25, p.W - 25]) expect(Math.abs(c[2] - v)).toBeGreaterThan(6 + 3.5);
      const side = r.boxes.find((b: any) => b.code === p.code); expect(side.y + 100 - 4).toBeGreaterThan(r.geometry.IZ);
    }
  });
  it('у 3D опора — вертикальний отвір у торці внизу боковини', () => {
    const R = run(), q = R.drill.pieces.find(p => p.codes.includes('БЛ'))!, b: any = R.r.boxes.find((x: any) => x.code === 'БЛ');
    const S = spots(q, { ...b, code: 'БЛ' } as any).filter(s => s.hole.kind === 'rek12'); expect(S.length).toBe(2);
    for (const s of S) { expect(s.axis).toBe('y'); expect(s.y).toBeLessThan(b.y + 110) }
  });
});
describe('REKORD: краї (рев\'ю)', () => {
  it('одна секція: AXILO немає — кроків «Ніжки» й кліпс немає, звірка без помилок, попередження про цоколь', () => {
    const R = run({ nS: 1, nW: 600, secs: ['shelves'] }), r: any = R.r;
    expect(r.boxes.filter((b: any) => b.name === 'Ніжка').length).toBe(0); expect(R.errors).toEqual([]);
    expect(r.warnings.join()).toMatch(/кліпси PC20/);
  });
});
describe('REKORD: кінці цоколя на кліпсах PC20 (Italiana Ferramenta)', () => {
  for (const p of [{}, { nS: 1, nW: 600, secs: ['shelves'] }, { nW: 3600, nS: 6, secs: Array(6).fill('shelves') }]) it(`${JSON.stringify(p)}: кліпса й гвинт-тримач на кожну боковину до підлоги, у кроці «Цоколь» і з цінами каталогу`, () => {
    const R = run(p), r: any = R.r, floor = r.boxes.filter((b: any) => /^Боковина/.test(b.name) && b.y < r.geometry.PL).length;
    const q = (re: RegExp) => r.hardware.filter((h: any) => re.test(h.name)).reduce((a: number, h: any) => a + h.qty, 0);
    expect(R.errors).toEqual([]); expect(q(/^Кліпса цоколя PC20/)).toBe(floor); expect(q(/^Гвинт-тримач кліпси PC20/)).toBe(floor);
    expect(r.hardware.find((h: any) => /^Кліпса цоколя PC20/.test(h.name)).price).toBe(32.58); expect(r.hardware.find((h: any) => /^Гвинт-тримач кліпси PC20/.test(h.name)).price).toBe(18.9);
    expect(r.warnings.join()).not.toMatch(/кріпити нічим|не тримає жодна кліпса/);
  });
});
