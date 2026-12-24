import { describe, expect, it } from 'vitest';
import type { CatalogItem, Db } from '../domain/types';
import { removeItems, restoreItems, usage, visible } from '../domain/catalogEdit';
import { applyFacets, facetsOf, inPrice, sortItems } from '../domain/catalogView';
import { SEED } from '../domain/catalog';
import { newItem } from '../domain/calc';
import { start, withSeed } from '../store'; import { liftModels } from '../domain/model3d';

const b = (id: string, p: Partial<CatalogItem> = {}): CatalogItem => ({ id, kind: 'board', sub: '', name: id, brand: 'Egger', code: id, url: '', price: 100, checked: '2026-12-20', ...p });

describe('видалення товару з каталогу', () => {
  const it0 = start(newItem('shafa', 1)), db: Db = { clients: [], orders: [], items: [{ ...it0, name: 'Шафа 1', body: 'b-used' }], nextNo: 1, catalog: [b('b-used'), b('own-1', { own: true }), b(SEED[0].id)] };
  it('показує, де товар стоїть', () => { expect(usage(db, 'b-used')).toEqual(['Шафа 1']); expect(usage(db, 'own-1')).toEqual([]) });
  it('використаний не видаляє; свій — прибирає зовсім; базовий — ховає', () => {
    const r = removeItems(db, ['b-used', 'own-1', SEED[0].id]);
    expect(r.blocked).toEqual([{ id: 'b-used', where: ['Шафа 1'] }]); expect(r.removed).toBe(2);
    expect(r.db.catalog.map(c => c.id)).toEqual(['b-used', SEED[0].id]); expect(r.db.catalog[1].hidden).toBe(true);
    expect(visible(r.db.catalog).map(c => c.id)).toEqual(['b-used']);
  });
  it('схований базовий товар не повертається після перезавантаження, а відновлений — є', () => {
    const r = removeItems({ ...db, catalog: SEED }, [SEED[0].id]), re = withSeed(r.db);
    expect(re.catalog.find(c => c.id === SEED[0].id)!.hidden).toBe(true);
    expect(restoreItems(re, [SEED[0].id]).catalog.find(c => c.id === SEED[0].id)!.hidden).toBeFalsy();
  });
});

describe('ще фільтри й сортування', () => {
  const L = [b('a', { checked: '2026-12-22', price: 300 }), b('b', { checked: '2026-12-01', price: 100, brand: 'Kronospan' }), b('c', { checked: '2026-10-01', price: 200 }), b('d', { price: null })];
  it('дата ціни кошиками', () => {
    const F = facetsOf('board', L, {}, '2026-12-24').find(f => f.id === 'age')!;
    expect(F.label).toBe('Дата ціни'); expect(F.options).toEqual([['За тиждень', 1], ['За місяць', 1], ['Старіша за 30 днів', 1], ['Без ціни', 1]]);
    expect(applyFacets('board', L, { age: ['За тиждень', 'За місяць'] }, '2026-12-24').map(c => c.id)).toEqual(['a', 'b']);
  });
  it('ціна від і до; без ціни випадає, коли задано межу', () => {
    expect(inPrice(L, 150, null).map(c => c.id)).toEqual(['a', 'c']); expect(inPrice(L, null, 150).map(c => c.id)).toEqual(['b']); expect(inPrice(L, null, null)).toHaveLength(4);
  });
  it('за виробником і старі ціни першими', () => {
    expect(sortItems(L, 'brand').map(c => c.id)).toEqual(['a', 'c', 'd', 'b']);
    expect(sortItems(L, 'old').map(c => c.id)).toEqual(['c', 'b', 'a', 'd']);
  });
});

describe('моделі першої версії', () => {
  it('переносяться з товару каталогу в models за артикулом, і SEED їх уже не затре', () => {
    const c = { ...SEED[0], name: 'Завіса (9091746) Hettich', brand: 'Hettich', model: { pasport: { cup: 35 }, url: 'u', at: '2026-12-24' } } as any, L = liftModels([c, SEED[1]]);
    expect(L.models).toEqual({ '9091746': { pasport: { cup: 35 }, url: 'u', at: '2026-12-24' } }); expect(L.catalog[0]).not.toHaveProperty('model'); expect(L.catalog[1]).toBe(SEED[1]);
    expect(liftModels([SEED[1]]).catalog[0]).toBe(SEED[1]);
  });
});
