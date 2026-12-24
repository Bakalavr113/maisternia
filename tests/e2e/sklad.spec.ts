import { expect, test } from '@playwright/test'; import { APP } from './helpers';

async function add(page: import('@playwright/test').Page, L: string, W: string, qty = '1') {
  await page.getByRole('button', { name: 'Додати залишок' }).click(); const d = page.getByRole('dialog', { name: 'Новий залишок' });
  for (const [l, v] of [['Довжина', L], ['Ширина', W], ['Кількість', qty]]) { await d.getByLabel(l, { exact: true }).fill(v); await d.getByLabel(l, { exact: true }).press('Enter') }
  await d.getByRole('button', { name: 'Додати' }).click(); await expect(d).toHaveCount(0);
}

test('склад: та сама будова, що й каталог — панель, пошук за розміром, вікно, «Використано», видалення', async ({ page }) => {
  const err: string[] = []; page.on('pageerror', e => err.push(e.message)); await page.goto(APP + '#sklad');
  await expect(page.getByText('Склад порожній')).toBeVisible(); await expect(page.getByRole('complementary', { name: 'Фільтри складу' })).toBeVisible();
  await add(page, '1200', '600'); await add(page, '300', '200', '2');
  await expect(page.locator('.k-item')).toHaveCount(2); await expect(page.getByText(/Показано 2 з 2 · площа 0,84 м²/)).toBeVisible();
  await page.getByLabel('Пошук на складі').fill('1200x600'); await expect(page.locator('.k-item')).toHaveCount(1); await page.getByLabel('Пошук на складі').fill('');
  await page.getByRole('group', { name: /Розмір/ }).getByRole('checkbox', { name: /Малі/ }).check(); await expect(page.locator('.k-item')).toHaveCount(1); await page.getByRole('button', { name: /Скинути фільтри/ }).click();
  await page.getByRole('button', { name: /300×200 мм/ }).click(); const d = page.getByRole('dialog', { name: 'Залишок 300×200 мм' });
  await d.getByRole('button', { name: 'Використано 1' }).click(); await expect(page.getByRole('button', { name: /300×200 мм/ })).not.toContainText('2 шт');
  await page.getByRole('radio', { name: 'Таблиця' }).click(); const t = page.getByRole('table', { name: 'Залишки на складі' });
  await t.getByRole('checkbox', { name: 'Вибрати всі' }).check(); await page.getByRole('toolbar').getByRole('button', { name: 'Видалити' }).click(); await page.getByRole('toolbar').getByRole('button', { name: 'Точно видалити 2?' }).click();
  await expect(page.getByText('Склад порожній')).toBeVisible(); expect(err).toEqual([]);
});

test('склад: межі листа — 3000 мм не додати', async ({ page }) => {
  await page.goto(APP + '#sklad'); await page.getByRole('button', { name: 'Додати залишок' }).click(); const d = page.getByRole('dialog', { name: 'Новий залишок' });
  await d.getByLabel('Довжина', { exact: true }).fill('3000'); await d.getByLabel('Довжина', { exact: true }).press('Enter');
  await expect(d.getByText('Не більше 2800 мм')).toBeVisible(); await expect(d.getByRole('button', { name: 'Додати' })).toBeDisabled();
});

for (const p of ['#cat', '#sklad']) test(`${p} на телефоні: список на всю ширину`, async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 }); await page.goto(APP + p);
  const w = await page.locator('.k-cat-main').evaluate(e => e.getBoundingClientRect().width); expect(w).toBeGreaterThan(300);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
