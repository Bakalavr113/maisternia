import { describe, expect, it } from 'vitest'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { Crawler, type Net } from '../../scripts/viyar-crawl';
import { DOVIDNYK, pricesFrom, toItem } from '../domain/viyar';
import { withSeed } from '../store';
import { SEED } from '../domain/catalog';

const B = 'https://viyar.ua/ua/catalog/', RB = 'User-agent: *\nDisallow: /bitrix/';
const card = (s: string, n: string, c: string, p: string) => `<div><div><a href="/ua/catalog/${s}/"><img alt="x"></a></div><div><a href="/ua/catalog/${s}/">${n}</a><div>${c}<span class="i">\ue000</span></div><span>В наявності</span><div><div>${p}<span>₴ / шт</span></div></div></div></div>`;
const list = (cards: string, last: number) => `<html><body><nav aria-label="Breadcrumb"><a href="/ua/">Головна</a></nav><main><h1>Розділ</h1><div>${cards}</div><nav aria-label="pagination">${Array.from({ length: last }, (_, i) => `<a href="/ua/catalog/x/page-${i + 1}/">${i + 1}</a>`).join('')}</nav></main></body></html>`;
const fake = (M: Record<string, string>): Net & { seen: string[] } => { const seen: string[] = []; return { seen, sleep: async () => {}, get: async u => { seen.push(u); const v = u.endsWith('robots.txt') ? RB : M[u]; return v == null ? { status: 404, text: '', type: 'text/html' } : { status: 200, text: v, type: 'text/html' } } } };
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'dov-'));

describe('довідник ВіЯру', () => {
  const M = { [B + 'podemniki/']: list(card('a1', 'Підйомник A', '1001', '100.00') + card('a2', 'Підйомник B', '1002', '200.00'), 2), [B + 'podemniki/page-2/']: list(card('a3', 'Підйомник C', '1003', '300.00'), 2), [B + 'nozhki/']: list(card('n1', 'Ніжка', '2001', '10.00'), 1) };
  it('проходить усі сторінки розділів лише списками й пише окремий файл', async () => {
    const d = tmp(), n = fake(M), c = new Crawler(d, n, 0), s = await c.index([B + 'podemniki/', B + 'nozhki/'], { today: '2026-12-23' });
    expect(s).toMatchObject({ running: false, error: '', done: 4, added: 4 });
    expect(n.seen.filter(u => !u.endsWith('robots.txt'))).toEqual([B + 'podemniki/', B + 'podemniki/page-2/', B + 'nozhki/']);
    expect(c.items('dovidnyk').map(x => x.code)).toEqual(['1001', '1002', '1003', '2001']);
    expect(c.items()).toEqual([]); expect(fs.existsSync(path.join(d, 'dovidnyk.json'))).toBe(true);
  });
  it('другий обхід не дублює, а веде історію цін', async () => {
    const d = tmp(); await new Crawler(d, fake(M), 0).index([B + 'nozhki/'], { today: '2026-12-01' });
    const c = new Crawler(d, fake({ [B + 'nozhki/']: list(card('n1', 'Ніжка', '2001', '12.00'), 1) }), 0), s = await c.index([B + 'nozhki/'], { today: '2026-12-23' });
    expect(s).toMatchObject({ added: 0, updated: 1 }); expect(c.items('dovidnyk')[0]).toMatchObject({ price: 12, checked: '2026-12-23', hist: [{ at: '2026-12-01', price: 10 }] });
  });
  it('розділи довідника — лише ті, що стосуються шаф', () => {
    expect(DOVIDNYK.map(x => x[0])).toEqual(['dsp', 'petli_i_aksessuary', 'vydvizhnye_mekhanizmy', 'ruchki_i_kryuchki', 'garderobne-napovnenia', 'furnitura-garderobnyh-system', 'derzhateli_dlya_polok', 'zednuvalna-kripylna-furnitura', 'nozhki_roliki_opory']);
  });
});

describe('ціни мого каталогу з довідника', () => {
  const idx = [toItem({ url: 'https://viyar.ua/ua/uzh/catalog/organayzer-pid-remeni-49kh200kh472-gorikh-b-zh-ergobox/', name: 'x', code: '236510', price: 2700, unit: 'шт' }, 'garderobne-napovnenia', '2027-01-02'), toItem({ url: B + 'nove/', name: 'Нове', code: '999999', price: 5, unit: 'шт' }, 'dsp', '2027-01-02')];
  it('оновлює лише наявні товари, нових не додає, своє не чіпає', () => {
    const r = pricesFrom(SEED, idx), c = r.cat.find(x => x.code === '236510')!;
    expect(r.cat).toHaveLength(SEED.length); expect(c).toMatchObject({ price: 2700, checked: '2027-01-02' }); expect(c.hist?.length).toBe(1); expect(r.changed).toHaveLength(1);
    const own = SEED.map(x => x.code === '236510' ? { ...x, own: true, price: 1 } : x);
    expect(pricesFrom(own, idx).cat.find(x => x.code === '236510')!.price).toBe(1);
  });
  it('оновлена ціна базового товару не губиться після перезавантаження', () => {
    const cat = pricesFrom(SEED, idx).cat, db = withSeed({ clients: [], orders: [], items: [], catalog: cat, nextNo: 1 });
    expect(db.catalog.find(x => x.code === '236510')).toMatchObject({ price: 2700, checked: '2027-01-02' });
  });
});

describe('збої мережі', () => {
  it('сторінка, що не відповіла, — повтор, потім пропуск, а обхід іде далі', async () => {
    const M: Record<string, string> = { [B + 'podemniki/']: list(card('a1', 'A', '1001', '1.00'), 3), [B + 'podemniki/page-3/']: list(card('a3', 'C', '1003', '3.00'), 3) };
    let hits = 0; const n: Net = { sleep: async () => {}, get: async u => { if (u.endsWith('robots.txt')) return { status: 200, text: RB, type: 'text/plain' }; if (u.endsWith('page-2/')) { hits++; throw new Error('The operation was aborted due to timeout') } return { status: 200, text: M[u], type: 'text/html' } } };
    const s = await new Crawler(tmp(), n, 0).index([B + 'podemniki/'], { today: '2026-12-23' });
    expect(hits).toBe(2); expect(s).toMatchObject({ error: '', done: 2 }); expect(s.skipped[0]).toMatch(/page-2.*мережа/);
  });
});
