import { describe, expect, it } from 'vitest';
import type { CatalogItem } from '../domain/types';
import { applyFacets, facetsOf, sortItems } from '../domain/catalogView';

const b = (id: string, p: Partial<CatalogItem>): CatalogItem => ({ id, kind: 'board', sub: '', name: id, brand: 'Egger', code: id, url: '', price: 100, checked: '2026-12-01', ...p });
const L = [b('a', { thickness: 18, grain: true, price: 300 }), b('b', { thickness: 18, brand: 'Kronospan', price: 100 }), b('c', { thickness: 25, price: null, checked: '2026-12-20' }), b('d', { thickness: 16, brand: 'Kronospan', grain: true, price: 200, checked: '2026-12-10' })];

describe('фільтри каталогу', () => {
  it('для плит: виробник, товщина, малюнок; варіанти з кількістю', () => {
    const F = facetsOf('board', L, {});
    expect(F.map(f => f.label)).toEqual(['Виробник', 'Товщина', 'Малюнок', 'Дата ціни']);
    expect(F[0].options).toEqual([['Egger', 2], ['Kronospan', 2]]);
    expect(F[1].options).toEqual([['16 мм', 1], ['18 мм', 2], ['25 мм', 1]]);
    expect(F[2].options).toEqual([['Деревина', 2], ['Однотонні', 2]]);
  });
  it('у межах фільтра — «або», між фільтрами — «і»', () => {
    expect(applyFacets('board', L, { brand: ['Kronospan'], thick: ['16 мм', '18 мм'] }).map(c => c.id)).toEqual(['b', 'd']);
    expect(applyFacets('board', L, { brand: ['Kronospan'], grain: ['Деревина'] }).map(c => c.id)).toEqual(['d']);
  });
  it('кількість у фільтрі рахується з урахуванням інших фільтрів', () => {
    const F = facetsOf('board', L, { brand: ['Kronospan'] });
    expect(F[1].options).toEqual([['16 мм', 1], ['18 мм', 1], ['25 мм', 0]]); // 0 — видно, але вимкнено
    expect(F[0].options).toEqual([['Egger', 2], ['Kronospan', 2]]);
  });
  it('фільтр з одним варіантом не показуємо', () => {
    expect(facetsOf('handle', [b('h', { kind: 'handle', cc: 128 })], {})).toEqual([]);
  });
});

describe('сортування', () => {
  it('ціна: без ціни в кінці', () => {
    expect(sortItems(L, 'cheap').map(c => c.id)).toEqual(['b', 'd', 'a', 'c']);
    expect(sortItems(L, 'dear').map(c => c.id)).toEqual(['a', 'd', 'b', 'c']);
  });
  it('свіжі ціни першими; назва — за абеткою', () => {
    expect(sortItems(L, 'fresh').map(c => c.id)).toEqual(['c', 'd', 'a', 'b']);
    expect(sortItems([b('я', {}), b('а', {})], 'name').map(c => c.id)).toEqual(['а', 'я']); expect(sortItems([b('Дуб 10', {}), b('Дуб 2', {})], 'name').map(c => c.id)).toEqual(['Дуб 2', 'Дуб 10']);
  });
});
