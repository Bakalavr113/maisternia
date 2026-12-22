import { expect, test } from '@playwright/test'; import { APP, openItem } from './helpers';

test('нове замовлення: без імені не створюється, з іменем — відкривається', async ({ page }) => {
  const err: string[] = []; page.on('pageerror', e => err.push(e.message)); await page.goto(APP);
  await page.getByRole('button', { name: 'Нове замовлення' }).click();
  const d = page.getByRole('dialog', { name: 'Нове замовлення' });
  await d.getByLabel('Телефон').fill('123'); await d.getByRole('button', { name: 'Створити' }).click();
  await expect(d.getByLabel('Імʼя')).toHaveAttribute('aria-invalid', 'true'); await expect(d.getByText('Телефон у форматі +380 XX XXX XX XX')).toBeVisible();
  await d.getByLabel('Імʼя').fill('Олена Петренко'); await d.getByLabel('Телефон').fill('0671234567'); await d.getByRole('button', { name: 'Створити' }).click();
  await expect(page).toHaveURL(/#order\//); await expect(page.getByRole('heading', { level: 1 })).toContainText('Шафа');
  await page.getByRole('link', { name: 'Клієнти' }).click();
  await page.getByLabel('Пошук клієнта').fill('Петренко');
  await expect(page.getByRole('table', { name: 'Клієнти' }).getByRole('row')).toHaveCount(2);
  expect(err).toEqual([]);
});

test('шапка: навігація показує поточний розділ, тема діє на всі екрани', async ({ page }) => {
  await page.goto(APP + '#cat'); await expect(page.getByRole('link', { name: 'Каталог' })).toHaveAttribute('aria-current', 'page');
  await page.getByRole('radio', { name: 'Темна' }).click(); await page.getByRole('link', { name: 'Замовлення' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark'); await expect(page.locator('.oc').first()).toBeVisible();
});

test('3D: у темній темі сцена темна, а знімок для клієнта світлий', async ({ page }) => {
  await page.goto(APP); await page.evaluate(() => localStorage.setItem('maisternia.theme', 'dark'));
  await openItem(page); await page.waitForTimeout(400);
  const px = (sel: string) => page.evaluate(async s => { const e = document.querySelector(s) as HTMLCanvasElement | HTMLImageElement; if (e instanceof HTMLImageElement) await e.decode(); const c = document.createElement('canvas'); c.width = 40; c.height = 40; const g = c.getContext('2d')!; g.drawImage(e, 0, 0); const d = g.getImageData(5, 5, 1, 1).data; return d[0] + d[1] + d[2] }, sel);
  expect(await px('.view3d canvas')).toBeLessThan(200);
  await page.getByRole('tab', { name: 'Клієнту' }).click(); await expect(page.getByRole('img', { name: 'Вигляд шафи' })).toBeVisible();
  expect(await px('img[alt="Вигляд шафи"]')).toBeGreaterThan(600);
  await page.getByRole('tab', { name: 'Модель' }).click(); await page.getByRole('radio', { name: 'Світла' }).click(); await page.waitForTimeout(200);
  expect(await px('.view3d canvas')).toBeGreaterThan(600);
});

test('шапка: копія даних і відновлення — у меню «Дані»', async ({ page }) => {
  await page.goto(APP); await page.getByRole('button', { name: 'Дані' }).click();
  await expect(page.getByRole('menuitem', { name: 'Зберегти копію даних' })).toBeVisible(); await expect(page.getByRole('menuitem', { name: 'Відновити з копії…' })).toBeVisible();
  await page.getByRole('menuitem', { name: 'Дизайн-система' }).click(); await expect(page).toHaveURL(/#kit$/);
});
