import { expect, test } from '@playwright/test'; import { APP } from './helpers';

test('каталог: ціна з датою; нова ціна вручну йде в історію', async ({ page }) => {
  const err: string[] = []; page.on('pageerror', e => err.push(e.message)); await page.goto(APP + '#cat');
  const card = page.locator('.ci').filter({ hasText: 'Білий преміум' });
  await expect(card.getByText('ціна на 21.12.2026')).toBeVisible();
  await card.getByRole('button', { name: 'Правити' }).click();
  await page.getByLabel('Ціна', { exact: true }).fill('5000'); await page.getByLabel('Ціна', { exact: true }).press('Enter');
  await page.getByRole('button', { name: 'Зберегти' }).click();
  await expect(card.getByText('5 000,00 ₴')).toBeVisible();
  await card.getByRole('button', { name: 'Докладно' }).click();
  const d = page.getByRole('dialog'); await expect(d.getByRole('heading', { name: 'Як змінювалась ціна' })).toBeVisible();
  await expect(d.getByRole('row')).toHaveCount(3); await expect(d.getByText('21.12.2026')).toBeVisible();
  expect(err).toEqual([]);
});
