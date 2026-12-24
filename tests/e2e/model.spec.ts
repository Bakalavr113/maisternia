import { expect, test, type Page } from '@playwright/test'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { glbOf } from '../../scripts/step-glb';
// Модель товару працює з сервером програми: справжній HTTP із dist, /api/kataloh підмінено (на Hettich тест не ходить).
let srv: http.Server, URL0 = '';
test.beforeAll(async () => { const html = fs.readFileSync(path.resolve('dist/index.html')); srv = http.createServer((_, r) => { r.setHeader('content-type', 'text/html; charset=utf-8'); r.end(html) }); await new Promise<void>(ok => srv.listen(0, '127.0.0.1', ok)); URL0 = `http://127.0.0.1:${(srv.address() as any).port}/`; });
test.afterAll(() => srv.close());

const HINGE = { id: 'h-159955', kind: 'hinge', sub: 'Завіси', name: 'Завіса Clip-on 45° Sensys 8639і (9091746) Hettich', brand: 'Hettich', code: '159955', url: 'https://viyar.ua/ua/catalog/x/', price: 400, checked: '2026-12-23', src: 'viyar' };
// Куб 10×20×30 мм замість справжньої моделі: файли CADENAS у репозиторій не йдуть.
const hinges = (page: Page) => page.getByText('Завіси', { exact: true }).first().click();
const cube = () => { const P: number[] = []; for (const x of [0, 10]) for (const y of [0, 20]) for (const z of [0, 30]) P.push(x, y, z); return glbOf([{ pos: new Float32Array(P), idx: new Uint32Array([0, 1, 3, 0, 3, 2, 4, 6, 7, 4, 7, 5, 0, 4, 5, 0, 5, 1, 2, 3, 7, 2, 7, 6, 0, 2, 6, 0, 6, 4, 1, 5, 7, 1, 7, 3]) }]).glb };
async function api(page: Page, calls: string[]) {
  const st = { running: false, what: '', page: 1, pages: 1, found: 1, done: 1, added: 0, updated: 0, price: [], skipped: [], error: '', at: '' };
  await page.route('**/api/kataloh/**', async r => { const u = r.request().url(), m = r.request().method(); calls.push(m + ' ' + u.replace(/^.*\/api\/kataloh/, '')); const json = (b: object, s = 200) => r.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(b) });
    if (u.endsWith('/stan')) return json(st); if (u.endsWith('/dovidnyk')) return json({ items: [HINGE], state: st });
    if (u.includes('/pasport?a=9091746')) return json({ url: 'https://shop.hettich.com/de_EN/p/9091746', pasport: { cup: 35, cupDepth: 12.8, doorMin: 15, doorMax: 28, angle: 95 } });
    if (u.includes('/model?a=9091746') && m === 'POST') return json({ file: '9091746.glb', tri: 12, size: [10, 20, 30] });
    if (u.endsWith('/modeli/9091746.glb')) return r.fulfill({ status: 200, contentType: 'model/gltf-binary', body: Buffer.from(cube()) });
    return json({ items: [], state: st }) });
}

test('модель товару: паспорт Hettich, потім STEP виробника', async ({ page }) => {
  const err: string[] = [], calls: string[] = []; page.on('pageerror', e => err.push(e.message)); await api(page, calls);
  await page.goto(URL0 + '#cat/viyar'); await hinges(page); await page.getByRole('button', { name: /Sensys 8639і/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Додати в мій каталог' }).click();
  await page.goto(URL0 + '#cat'); await hinges(page); await page.getByRole('button', { name: /Sensys 8639і/ }).click();
  const d = page.getByRole('dialog', { name: /Sensys 8639і/ }), m = d.getByRole('region', { name: /3D-модель/ });
  await expect(m).toContainText('Приблизно'); await expect(m).toContainText('«чи влізе» — невідомо');
  await m.getByRole('button', { name: 'Взяти розміри з Hettich' }).click();
  await expect(m).toContainText('З паспорта'); await expect(m).toContainText('⌀35 мм, глибина 12,8'); await expect(m).toContainText('15–28 мм');
  await m.locator('input[type=file]').setInputFiles({ name: '9091746.stp', mimeType: 'application/octet-stream', buffer: Buffer.from('ISO-10303-21;') });
  await expect(m).toContainText('Модель виробника'); await expect(m).toContainText('10 × 20 × 30 мм');
  await expect(m).toContainText('⌀35 мм, глибина 12,8'); await expect(m).not.toContainText('Без паспорта'); // паспорт не затерся файлом
  await expect(m.locator('.k-model-view canvas')).toBeVisible();
  await d.getByRole('button', { name: 'Зберегти' }).click(); await page.getByRole('button', { name: /Sensys 8639і/ }).click(); // «Зберегти» не стирає модель
  await expect(m).toContainText('Модель виробника'); await expect(m).toContainText('⌀35 мм, глибина 12,8');
  expect(calls.filter(c => /pasport|model\?/.test(c))).toEqual(['GET /pasport?a=9091746', 'POST /model?a=9091746']);
  expect(err).toEqual([]);
});

test('без сервера програми — пояснення замість кнопок', async ({ page }) => {
  await page.goto('file://' + path.resolve('dist/index.html') + '#cat');
  await page.evaluate(h => new Promise<void>(ok => { const q = indexedDB.open('maisternia'); q.onsuccess = () => { const t = q.result.transaction('kv', 'readwrite'); t.objectStore('kv').put([h], 'viyar'); t.oncomplete = () => ok() } }), HINGE);
  await page.reload(); await hinges(page); await page.getByRole('button', { name: /Sensys 8639і/ }).click();
  const m = page.getByRole('dialog').getByRole('region', { name: /3D-модель/ });
  await expect(m).toContainText('npm run dev'); await expect(m.getByRole('button', { name: 'Взяти розміри з Hettich' })).toHaveCount(0);
});
