import { expect, test } from '@playwright/test'; import { APP } from './helpers';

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
