import { describe, expect, it } from 'vitest';
import type { CatalogItem } from '../domain/types';
import { priceAt, priceInfo, STALE_DAYS, withPrice } from '../domain/prices';
import { mergeViyar, toItem } from '../domain/viyar';
import { SEED } from '../domain/catalog';

const item = (p: Partial<CatalogItem> = {}): CatalogItem => ({ id: 'b-1', kind: 'board', sub: '', name: 'Білий', brand: 'Egger', code: 'W1000', url: '', price: 100, checked: '2026-12-01', ...p });

describe('дата ціни', () => {
  it('показує дату й вік ціни', () => {
    expect(priceInfo(item(), '2026-12-11')).toEqual({ price: 100, date: '01.12.2026', days: 10, stale: false });
  });
  it(`ціна старша за ${STALE_DAYS} днів — стара`, () => {
    expect(priceInfo(item(), '2027-01-15').stale).toBe(true);
  });
  it('без ціни або без дати — не «свіжа»', () => {
    expect(priceInfo(item({ price: null }), '2026-12-11')).toMatchObject({ price: null, stale: false });
    expect(priceInfo(item({ checked: '' }), '2026-12-11')).toMatchObject({ date: '', stale: true });
  });
});

describe('історія цін', () => {
  it('нова ціна кладе стару в історію, та сама — ні', () => {
    const a = withPrice(item(), 120, '2026-12-20');
    expect(a).toMatchObject({ price: 120, checked: '2026-12-20', hist: [{ at: '2026-12-01', price: 100 }] });
    expect(withPrice(a, 120, '2026-12-22')).toMatchObject({ checked: '2026-12-22', hist: [{ at: '2026-12-01', price: 100 }] });
  });
  it('історія не росте без кінця', () => {
    let c = item(); for (let i = 1; i <= 40; i++) c = withPrice(c, 100 + i, `2027-01-${String(i % 28 + 1).padStart(2, '0')}`);
    expect(c.hist!.length).toBe(24);
  });
  it('ціна на дату пропозиції', () => {
    const c = withPrice(withPrice(item(), 120, '2026-12-20'), 150, '2027-01-10');
    expect(priceAt(c, '2026-11-30')).toBeNull();
    expect(priceAt(c, '2026-12-05')).toBe(100); expect(priceAt(c, '2026-12-25')).toBe(120); expect(priceAt(c, '2027-02-01')).toBe(150);
  });
  it('оновлення з ВіЯру веде історію', () => {
    const f = toItem({ url: 'https://viyar.ua/ua/uzh/catalog/organayzer-pid-remeni-49kh200kh472-gorikh-b-zh-ergobox/', name: 'x', code: '236510', price: 2700, unit: 'шт' }, 'garderobne-napovnenia', '2027-01-02');
    const old = SEED.find(x => x.code === '236510')!, c = mergeViyar(SEED, [f]).cat.find(x => x.code === '236510')!;
    expect(c.hist).toEqual([{ at: old.checked, price: old.price }]);
  });
});
