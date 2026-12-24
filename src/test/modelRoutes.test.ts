import { describe, expect, it } from 'vitest';
import { mkdtemp, readdir } from 'node:fs/promises'; import { tmpdir } from 'node:os'; import path from 'node:path';
import { Readable } from 'node:stream';
import { handleModel } from '../../scripts/kataloh-dev';

const req = (url: string, method = 'GET', body = '') => Object.assign(Readable.from(body ? [Buffer.from(body)] : []), { url, method, headers: {} }) as any;
async function call(url: string, opt: { method?: string; body?: string; dir?: string; pages?: Record<string, string>; down?: boolean } = {}) {
  const out: { n: number; b: any } = { n: 0, b: null }, res = { statusCode: 0, setHeader() {}, end(b: any) { out.n = res.statusCode; out.b = b } } as any;
  const send = (n: number, b: object) => { out.n = n; out.b = b };
  const p = url.split('?')[0], get = async (u: string) => { if (opt.down) throw new Error('timeout'); return opt.pages?.[u] ?? '' };
  await handleModel(req(url, opt.method, opt.body), res, opt.dir || tmpdir(), p, send, get); return out;
}

describe('маршрути моделей дев-сервера', () => {
  it('паспорт: перша країна без товару, друга з ним', async () => {
    const r = await call('/pasport?a=9267405', { pages: { 'https://shop.hettich.com/de_EN/p/9267405': '<title>eShop Hettich</title>', 'https://shop.hettich.com/pl_PL/p/9267405': '<p>Art. nr 9267405</p><h3>Szczegóły techniczne</h3><p>Minimalna głębokość korpusu KT 413 mm</p>' } });
    expect(r).toEqual({ n: 200, b: { url: 'https://shop.hettich.com/pl_PL/p/9267405', pasport: { kt: 413 } } });
  });
  it('паспорта немає — 404 з поясненням', async () => {
    expect((await call('/pasport?a=1234567')).n).toBe(404);
  });
  it('Hettich не відповів — 502, а не «немає»: інакше програма не питатиме 30 днів', async () => {
    expect((await call('/pasport?a=9091746', { down: true })).n).toBe(502);
  });
  it('артикул лише з 7 цифр: шлях за межі katalog/modeli не пройде', async () => {
    expect((await call('/model?a=../../x', { method: 'POST', body: 'x' })).n).toBe(400);
    expect((await call('/modeli/..%2F..%2Fpackage.json')).n).toBe(404);
  });
  it('не STEP — 400, файл не записано', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'mod-')), r = await call('/model?a=9091746', { method: 'POST', body: 'не step', dir });
    expect(r.n).toBe(400); expect(r.b.error).toMatch(/STEP/);
    await expect(readdir(path.join(dir, 'modeli'))).rejects.toThrow();
  }, 30000);
});
