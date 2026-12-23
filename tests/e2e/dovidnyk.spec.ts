import { expect, test, type Page } from '@playwright/test'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
// Довідник працює лише з сервером програми: тут — справжній HTTP із dist, а відповіді /api/kataloh підмінені (на ВіЯр тест не ходить).
let srv: http.Server, URL0 = '';
test.beforeAll(async () => { const html = fs.readFileSync(path.resolve('dist/index.html')); srv = http.createServer((_, r) => { r.setHeader('content-type', 'text/html; charset=utf-8'); r.end(html) }); await new Promise<void>(ok => srv.listen(0, '127.0.0.1', ok)); URL0 = `http://127.0.0.1:${(srv.address() as any).port}/`; });
test.afterAll(() => srv.close());

const row = (code: string, name: string, brand: string, price: number, kind = 'board', checked = '2026-12-23') => ({ id: `${kind[0]}-${code}`, kind, sub: 'ЛДСП', name, brand, code, url: `https://viyar.ua/ua/uzh/catalog/item-${code}/`, price, checked, src: 'viyar', thickness: 18, color: '#ddd' });
async function api(page: Page, idx: object[]) {
  let running = false, ran = 0; const st = () => ({ running, what: '', page: 1, pages: 1, found: 3, done: 3, added: 3, updated: 0, price: [], skipped: [], error: '', at: '' });
  await page.route('**/api/kataloh/**', async r => { const u = r.request().url(), m = r.request().method(); const json = (b: object, s = 200) => r.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(b) });
    if (u.endsWith('/stan')) { if (running && ++ran > 1) running = false; return json(st()) } if (u.endsWith('/dovidnyk') && m === 'GET') return json({ items: idx, state: st() }); if (m === 'POST') { running = true; ran = 0; return json({ ok: true }, 202) } return json({ items: [], state: st() }) });
  await page.route('**/api/kataloh', r => r.request().method() === 'POST' ? r.fulfill({ status: 202, contentType: 'application/json', body: '{"ok":true}' }) : r.fulfill({ contentType: 'application/json', body: JSON.stringify({ items: [], state: st() }) }));
}

test('довідник: увесь вибір ВіЯру окремо від мого каталогу; товар додається одним кліком', async ({ page }) => {
  const err: string[] = []; page.on('pageerror', e => err.push(e.message));
  await api(page, [row('900001', 'Дуб Тестовий', 'Egger', 4100), row('900002', 'Сосна Тестова', 'Kronospan', 3900), row('W1000 ST9', 'Білий преміум', 'Egger', 4900)]);
  await page.goto(URL0 + '#cat'); await page.getByRole('radio', { name: 'Довідник ВіЯру' }).click();
  await expect(page.getByText(/У довіднику 3 товарів/)).toBeVisible(); await expect(page.locator('.k-item')).toHaveCount(3);
  await expect(page.getByRole('button', { name: /Білий преміум/ })).toContainText('у вашому каталозі');
  await page.getByRole('button', { name: /Дуб Тестовий/ }).click(); const d = page.getByRole('dialog', { name: 'Дуб Тестовий' });
  await d.getByRole('button', { name: 'Додати в мій каталог' }).click(); await expect(d).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Дуб Тестовий/ })).toContainText('у вашому каталозі');
  await page.getByRole('radio', { name: 'Мій каталог' }).click(); await expect(page.getByRole('button', { name: /Дуб Тестовий/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /Сосна Тестова/ })).toHaveCount(0);
  expect(err).toEqual([]);
});

test('довідник: оновлення бере ціни мого каталогу й каже, що змінилось', async ({ page }) => {
  await api(page, [row('W1000 ST9', 'Білий преміум', 'Egger', 4900, 'board', '2026-12-30')]);
  await page.goto(URL0 + '#cat'); await page.getByRole('radio', { name: 'Довідник ВіЯру' }).click();
  await page.getByRole('button', { name: 'Оновити довідник' }).click();
  await expect(page.getByText(/Змінилась ціна у вашому каталозі: 1/)).toBeVisible();
  await page.getByRole('radio', { name: 'Мій каталог' }).click();
  await expect(page.getByRole('button', { name: /Білий преміум/ })).toContainText('4 900,00 ₴'); await expect(page.getByRole('button', { name: /Білий преміум/ })).toContainText('ціна на 30.12.2026');
});

test('без сервера програми довідника немає', async ({ page }) => {
  await page.goto('file://' + path.resolve('dist/index.html') + '#cat'); await expect(page.getByRole('radio', { name: 'Довідник ВіЯру' })).toHaveCount(0);
});
