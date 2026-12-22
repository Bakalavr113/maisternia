import { expect, test, type Page } from '@playwright/test'; import { APP } from './helpers';
const open = async (page: Page) => { const err: string[] = []; page.on('pageerror', e => err.push(e.message)); await page.goto(APP + '#kit'); await expect(page.getByRole('heading', { name: 'Дизайн-система' })).toBeVisible(); return err };

test('вітрина: форма не зберігається з помилками й підказує, що виправити', async ({ page }) => {
  const err = await open(page);
  await page.getByRole('button', { name: 'Зберегти клієнта' }).click();
  await expect(page.getByLabel('Імʼя')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByLabel('Імʼя')).toBeFocused();
  await expect(page.locator('.k-err')).toHaveCount(2);
  await page.getByLabel('Імʼя').fill('Оля'); await page.getByLabel('Телефон').fill('12345'); await page.getByLabel('Телефон').blur();
  await expect(page.locator('.k-err')).toHaveText(['Телефон у форматі +380 XX XXX XX XX']);
  await page.getByLabel('Телефон').fill('+380 67 123 45 67');
  await page.getByRole('button', { name: 'Зберегти клієнта' }).click();
  await expect(page.getByRole('status')).toContainText('Клієнта збережено: Оля');
  expect(err).toEqual([]);
});

test('вітрина: число поза межами не записується', async ({ page }) => {
  await open(page); const w = page.getByLabel('Ширина секції');
  await w.fill('2000'); await w.press('Enter');
  await expect(page.locator('.k-err')).toHaveText(['Не більше 1200 мм']);
  await w.fill('800'); await w.press('Enter'); await expect(page.locator('.k-err')).toHaveCount(0); await expect(w).toHaveValue('800');
});

test('вітрина: тема перемикається й запамʼятовується', async ({ page }) => {
  await open(page);
  await page.getByRole('radio', { name: 'Темна' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.reload(); await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('radio', { name: 'Авто' }).click(); await expect(page.locator('html')).not.toHaveAttribute('data-theme');
});

test('вітрина: вікно закривається Escape, фокус повертається', async ({ page }) => {
  await open(page); const b = page.getByRole('button', { name: 'Відкрити вікно' });
  await b.click(); await expect(page.getByRole('dialog', { name: 'Нова полиця' })).toBeVisible();
  await page.keyboard.press('Escape'); await expect(page.getByRole('dialog')).toHaveCount(0); await expect(b).toBeFocused();
});

test('вітрина: телефон без горизонтальної прокрутки', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 }); await open(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(392);
});

test('вітрина: вибір рядків показує панель дій', async ({ page }) => {
  await open(page); const t = page.getByRole('table', { name: 'Приклад замовлень' });
  await expect(page.getByRole('toolbar', { name: 'Дії з вибраним' })).toHaveCount(0);
  await t.getByRole('checkbox', { name: 'Вибрати рядок' }).nth(1).check(); await t.getByRole('checkbox', { name: 'Вибрати рядок' }).nth(3).check();
  await expect(page.getByRole('toolbar')).toContainText('Вибрано: 2');
  await page.getByRole('button', { name: 'Зняти вибір' }).click(); await expect(page.getByRole('toolbar')).toHaveCount(0);
  await t.getByRole('checkbox', { name: 'Вибрати всі' }).check(); await expect(page.getByRole('toolbar')).toContainText('Вибрано: 5');
});

test('вітрина: меню відкривається, стрілки ходять пунктами, Escape закриває', async ({ page }) => {
  await open(page); const b = page.getByRole('button', { name: 'Ще дії' });
  await b.click(); const m = page.getByRole('menu', { name: 'Ще дії' }); await expect(m).toBeVisible();
  await expect(m.getByRole('menuitem', { name: 'Дублювати' })).toBeFocused(); await page.keyboard.press('ArrowDown'); await expect(m.getByRole('menuitem', { name: 'Експорт у Excel' })).toBeFocused();
  await page.keyboard.press('Escape'); await expect(m).toHaveCount(0); await expect(b).toBeFocused();
  await b.click(); await page.getByRole('menuitem', { name: 'Дублювати' }).click(); await expect(page.getByRole('status')).toContainText('Дубльовано');
});

test('вітрина: пігулки-перемикачі показують стан', async ({ page }) => {
  await open(page); const c = page.getByRole('group', { name: 'Показати' }).getByRole('button', { name: 'Каркас' });
  await expect(c).toHaveAttribute('aria-pressed', 'false'); await c.click(); await expect(c).toHaveAttribute('aria-pressed', 'true');
});

test('вітрина: плитка вибору, повзунок і розгортна картка', async ({ page }) => {
  await open(page); const t = page.getByRole('button', { name: /Egger U702/ });
  await t.click(); await expect(t).toHaveAttribute('aria-pressed', 'true'); await expect(page.getByRole('button', { name: /Swiss Krono/ })).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByRole('button', { name: /Кухня/ })).toBeDisabled();
  await page.getByLabel('Рознести').fill('0.6'); await expect(page.getByText('60 %')).toBeVisible();
  const d = page.locator('details', { hasText: 'Розгортна картка' }); await expect(d.getByText('Сюди ховають')).toBeHidden(); await d.locator('summary').click(); await expect(d.getByText('Сюди ховають')).toBeVisible();
});
