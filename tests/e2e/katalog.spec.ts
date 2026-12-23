import { expect, test } from '@playwright/test'; import { APP } from './helpers';

test('каталог: клік по картці відкриває товар; нова ціна йде в історію', async ({ page }) => {
  const err: string[] = []; page.on('pageerror', e => err.push(e.message)); await page.goto(APP + '#cat');
  const card = page.getByRole('button', { name: /Білий преміум/ });
  await expect(card).toContainText('ціна на 21.12.2026');
  await card.click(); const d = page.getByRole('dialog', { name: 'Білий преміум' });
  await d.getByLabel('Ціна', { exact: true }).fill('5000'); await d.getByLabel('Ціна', { exact: true }).press('Enter');
  await d.getByRole('button', { name: 'Зберегти' }).click(); await expect(d).toHaveCount(0);
  await expect(card).toContainText('5 000,00 ₴');
  await card.click(); await expect(d.getByRole('heading', { name: 'Як змінювалась ціна' })).toBeVisible();
  await expect(d.getByRole('table').first().getByRole('row')).toHaveCount(3); await expect(d.getByText('21.12.2026')).toBeVisible();
  expect(err).toEqual([]);
});

test('каталог: фільтри з кількістю, сортування, сітка й таблиця', async ({ page }) => {
  await page.goto(APP + '#cat');
  const total = await page.locator('.k-item').count(); expect(total).toBeGreaterThan(10);
  const brands = page.getByRole('group', { name: 'Виробник' });
  await brands.getByRole('button', { name: /^Kronospan/ }).click();
  await expect(page.locator('.k-item')).not.toHaveCount(total);
  for (const t of await page.locator('.k-item-main > small:first-of-type').allInnerTexts()) expect(t).toMatch(/^Kronospan/);
  await page.getByRole('button', { name: 'Скинути фільтри' }).click(); await expect(page.locator('.k-item')).toHaveCount(total);
  await page.getByLabel('Сортувати').selectOption('cheap');
  const prices = (await page.locator('.k-item-price strong').allInnerTexts()).filter(t => t.includes('₴')).map(t => +t.replace(/[^\d,]/g, '').replace(',', '.'));
  expect(prices).toEqual([...prices].sort((a, b) => a - b));
  await page.getByRole('radio', { name: 'Таблиця' }).click(); await expect(page.getByRole('table', { name: 'Товари каталогу' })).toBeVisible();
  await page.reload(); await expect(page.getByRole('table', { name: 'Товари каталогу' })).toBeVisible();
  await page.getByRole('button', { name: 'Білий преміум' }).click(); await expect(page.getByRole('dialog', { name: 'Білий преміум' })).toBeVisible();
});

test('каталог: новий товар і CSV — у вікнах', async ({ page }) => {
  await page.goto(APP + '#cat');
  await page.getByRole('button', { name: 'Додати товар' }).click(); const d = page.getByRole('dialog', { name: 'Новий товар' });
  await expect(d.getByRole('button', { name: 'Зберегти' })).toBeDisabled(); await d.getByLabel('Назва').fill('Моя плита'); await d.getByLabel('Назва').press('Tab');
  await d.getByRole('button', { name: 'Зберегти' }).click(); await expect(page.getByRole('button', { name: /Моя плита/ })).toBeVisible();
  await page.getByRole('button', { name: 'Ще дії з каталогом' }).click(); await page.getByRole('menuitem', { name: 'Завантажити з CSV…' }).click();
  await expect(page.getByRole('dialog', { name: 'Завантажити з CSV' })).toBeVisible();
});

test('каталог у конструкторі: клік по плиті вибирає її, 16 мм вимкнено', async ({ page }) => {
  const { openItem } = await import('./helpers'); await openItem(page);
  await page.getByRole('button', { name: /Корпус/ }).first().click(); const d = page.getByRole('dialog', { name: 'Плита для корпусу' });
  await expect(d.getByRole('button', { name: /Білий корпусний, 16 мм/ })).toBeDisabled();
  await d.getByRole('button', { name: /Антрацитовий/ }).click(); await expect(d).toHaveCount(0);
  await page.getByRole('button', { name: /Корпус/ }).first().click();
  await expect(page.getByRole('dialog', { name: 'Плита для корпусу' }).getByRole('button', { name: /Антрацитовий/ })).toHaveAttribute('aria-pressed', 'true');
});
