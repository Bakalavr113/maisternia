import { expect, test } from '@playwright/test'; import { APP } from './helpers';

const lum = (rgb: string) => { const [r, g, b] = rgb.match(/\d+/g)!.map(Number); return r + g + b };

test('тема лише системна: перемикача немає, стара вибрана тема не діє', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto(APP); await page.evaluate(() => localStorage.setItem('maisternia.theme', 'dark')); await page.reload();
  await expect(page.getByRole('radiogroup', { name: 'Тема' })).toHaveCount(0);
  await expect(page.locator('html')).not.toHaveAttribute('data-theme');
  await page.emulateMedia({ colorScheme: 'dark' });
  expect(lum(await page.locator('.k-app').evaluate(e => getComputedStyle(e).backgroundColor))).toBeLessThan(150);
});

test('під сторінкою немає білого фону в темній темі', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' }); await page.goto(APP);
  for (const s of ['html', 'body']) expect(lum(await page.locator(s).evaluate(e => getComputedStyle(e).backgroundColor)), s).toBeLessThan(150);
});

test('дошка як kanban: колонки однакові, на висоту екрана, порожня підказує, картку можна перетягнути', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 }); await page.goto(APP);
  const cols = page.getByRole('region'); await expect(cols).toHaveCount(9);
  const box = await Promise.all([0, 1, 2].map(i => cols.nth(i).boundingBox()));
  expect(box[0]!.width).toBe(box[1]!.width); expect(box[0]!.height).toBeGreaterThan(900 * .55);
  const meas = page.getByRole('region', { name: 'Замір' });
  await expect(meas.getByText('Перетягніть сюди')).toBeVisible();
  await page.locator('.oc').first().dragTo(meas);
  await expect(meas.locator('.oc')).toHaveCount(1); await expect(meas.getByText('Перетягніть сюди')).toHaveCount(0);
});
