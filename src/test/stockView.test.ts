import { describe, expect, it } from 'vitest';
import type { CatalogItem, Rem } from '../domain/types';
import { area, stockFacets, stockFilter, stockSort, takeOne } from '../domain/stockView';

const cat: CatalogItem[] = [{ id: 'b1', kind: 'board', sub: '', name: 'Білий', brand: 'Egger', code: 'W1000', url: '', price: 1, checked: '', thickness: 18 }, { id: 'b2', kind: 'board', sub: '', name: 'Дуб', brand: 'Kronospan', code: 'K357', url: '', price: 1, checked: '', thickness: 16 }];
const r = (id: string, p: Partial<Rem>): Rem => ({ id, board: 'b1', L: 800, W: 400, qty: 1, from: 'вручну', date: '2026-12-20', ...p });
const S = [r('a', { L: 1200, W: 600 }), r('b', { board: 'b2', L: 500, W: 300, from: '№3', date: '2026-11-01' }), r('c', { L: 300, W: 200, qty: 2 })];

describe('склад', () => {
  it('фільтри з кількістю: плита, товщина, звідки, розмір, дата', () => {
    const F = stockFacets(S, cat, {}, '2026-12-24');
    expect(F.map(f => f.label)).toEqual(['Плита', 'Товщина', 'Звідки', 'Розмір', 'Дата']);
    expect(F.find(f => f.id === 'size')!.options).toEqual([['Великі, від 1000 мм', 1], ['Середні, 400–1000 мм', 1], ['Малі, до 400 мм', 1]]);
    expect(F.find(f => f.id === 'from')!.options).toEqual([['Вручну', 2], ['З замовлень', 1]]);
  });
  it('фільтр і пошук: за плитою й розміром «600×400»', () => {
    expect(stockFilter(S, cat, { thick: ['18 мм'] }, '', '2026-12-24').map(x => x.id)).toEqual(['a', 'c']);
    expect(stockFilter(S, cat, {}, 'дуб', '2026-12-24').map(x => x.id)).toEqual(['b']);
    expect(stockFilter(S, cat, {}, '1200×600', '2026-12-24').map(x => x.id)).toEqual(['a']);
  });
  it('сортування й площа', () => {
    expect(stockSort(S, cat, 'big').map(x => x.id)).toEqual(['a', 'b', 'c']); expect(stockSort(S, cat, 'new').map(x => x.id)).toEqual(['a', 'c', 'b']);
    expect(area(S)).toBeCloseTo(0.72 + 0.15 + 0.12, 5);
  });
  it('«Використано 1»: зменшує кількість, останній — прибирає', () => {
    expect(takeOne(S, 'c').find(x => x.id === 'c')!.qty).toBe(1); expect(takeOne(S, 'a').map(x => x.id)).toEqual(['b', 'c']);
  });
});
