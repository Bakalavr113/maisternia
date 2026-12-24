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

// Виріб використовує завісу з рушія (сімейство Sensys): паспорт її артикулів береться сам, а «чи влізе» рахує рушій.
async function itemWith(page: Page, door: [number, number], calls: string[]) {
  await page.route('**/api/kataloh/**', r => { const u = r.request().url(); calls.push(u.replace(/^.*\/api\/kataloh/, '')); const json = (b: object, s = 200) => r.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(b) });
    if (u.endsWith('/stan')) return json({ running: false }); const a = u.match(/pasport\?a=(\d{7})/)?.[1]; if (a) return json({ url: 'https://shop.hettich.com/de_EN/p/' + a, pasport: { cup: 35, doorMin: door[0], doorMax: door[1] } }); return json({ items: [] }) });
  await page.goto(URL0); await page.locator('.oc').first().click(); await page.locator('.pc a').first().click(); await expect(page.locator('.view3d canvas')).toBeVisible();
}
test('виріб: паспорт завіси з рушія береться сам, фасад 18 мм у межах — підходить', async ({ page }) => {
  const calls: string[] = [], err: string[] = []; page.on('pageerror', e => err.push(e.message)); await itemWith(page, [15, 28], calls);
  await expect(page.getByText('Завіси за паспортом Hettich: товщина фасаду.')).toBeVisible();
  const P = calls.filter(c => c.startsWith('/pasport')); expect(P.length).toBeGreaterThan(0); expect(new Set(P).size).toBe(P.length); // кожен артикул — один раз
  expect(err).toEqual([]);
});
test('виріб: фасад 18 мм поза паспортом — не підходить і помилка з числами', async ({ page }) => {
  await itemWith(page, [10, 17], []);
  await expect(page.getByText('Завіси: причина в помилках розрахунку.')).toBeVisible(); await expect(page.getByText(/за паспортом для фасаду 10–17 мм, а фасад 18 мм/).first()).toBeVisible();
});
test('виріб без сервера: завіси «невідомо», а не «підходить»', async ({ page }) => {
  await page.goto('file://' + path.resolve('dist/index.html')); await page.locator('.oc').first().click(); await page.locator('.pc a').first().click();
  await expect(page.getByText(/Завіси: паспорта Hettich ще немає/)).toBeVisible(); await expect(page.getByText(/Завіси за паспортом Hettich/)).toHaveCount(0);
});

// Модель завіси виробника на шафі: файл із чашкою в db.models → GLB на тильному боці дверей, кожна адреса — один раз.
test('виріб: модель завіси виробника ставиться на двері, файл береться раз', async ({ page }) => {
  const calls: string[] = [], err: string[] = []; page.on('pageerror', e => err.push(e.message));
  await page.route('**/api/kataloh/**', r => { const u = r.request().url(); calls.push(u.replace(/^.*\/api\/kataloh/, '')); if (u.endsWith('/modeli/9071205.glb')) return r.fulfill({ status: 200, contentType: 'model/gltf-binary', body: Buffer.from(cube()) });
    const json = (b: object) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) }); if (u.endsWith('/stan')) return json({ running: false });
    const a = u.match(/pasport\?a=(\d{7})/)?.[1]; if (a) return json({ url: 'https://shop.hettich.com/de_EN/p/' + a, pasport: { cup: 35, doorMin: 15, doorMax: 24 } }); return json({ items: [] }) });
  await page.goto(URL0); await page.locator('.oc').first().click(); await page.locator('.pc a').first().click(); await expect(page.getByText('Завіси за паспортом Hettich: товщина фасаду.')).toBeVisible();
  expect(calls.filter(c => c.startsWith('/modeli/'))).toEqual([]); // без файла моделі — лише примітиви
  await expect.poll(() => page.evaluate(async () => { const d: IDBDatabase = await new Promise(ok => { const q = indexedDB.open('maisternia', 1); q.onsuccess = () => ok(q.result) }); const v: any = await new Promise(ok => { const q = d.transaction('kv').objectStore('kv').get('db'); q.onsuccess = () => ok(q.result) });
    if (!v?.models) return false; const cup = { o: [0, 0, 0], n: [0, -1, 0], u: [1, 0, 0] }; for (const a of Object.keys(v.models)) v.models[a] = { ...v.models[a], file: '9071205.glb', cup };
    await new Promise(ok => { const t = d.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, 'db'); t.oncomplete = ok }); return true })).toBe(true);
  await page.reload(); await expect(page.locator('.view3d canvas')).toBeVisible();
  await expect.poll(() => calls.filter(c => c.startsWith('/modeli/'))).toEqual(['/modeli/9071205.glb']);
  await page.getByText('Відчинити все', { exact: true }).click(); await page.waitForTimeout(800); await page.getByText('Відчинити все', { exact: true }).or(page.getByText('Зачинити все', { exact: true })).first().click();
  expect(calls.filter(c => c.startsWith('/modeli/')).length).toBe(1); expect(err).toEqual([]);
});
