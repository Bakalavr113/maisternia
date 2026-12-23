import { expect, test } from '@playwright/test'; import { APP } from './helpers';

const locked = (page: import('@playwright/test').Page) => page.evaluate(() => getComputedStyle(document.documentElement).overflow === 'hidden');

test('свій повзунок прокрутки: правило є, повзунок із токена теми', async ({ page }) => {
  // Playwright запускає Chromium з --hide-scrollbars, тож ширину смуги тут не виміряти — перевіряємо правила.
  await page.goto(APP);
  const r = await page.evaluate(() => { const out: Record<string, string> = {}; for (const sh of Array.from(document.styleSheets)) for (const x of Array.from(sh.cssRules) as CSSStyleRule[]) if (x.selectorText?.startsWith('::-webkit-scrollbar')) out[x.selectorText] = x.style.width || x.style.backgroundColor; return out });
  expect(r['::-webkit-scrollbar']).toBe('12px'); expect(r['::-webkit-scrollbar-thumb']).toContain('var(--k-scroll)');
});

test('вікно «Нове замовлення» блокує прокрутку, а Escape, «Скасувати», хрестик і Enter її повертають', async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 500 }); await page.goto(APP);
  const open = async () => { await page.getByRole('button', { name: 'Нове замовлення' }).click(); await expect(page.getByRole('dialog')).toBeVisible(); expect(await locked(page)).toBe(true) };
  await open(); await page.keyboard.press('Escape'); await expect(page.getByRole('dialog')).toHaveCount(0); expect(await locked(page)).toBe(false);
  await open(); await page.getByRole('button', { name: 'Скасувати' }).click(); expect(await locked(page)).toBe(false);
  await open(); await page.getByRole('button', { name: 'Закрити' }).click(); expect(await locked(page)).toBe(false);
  await open(); await page.getByRole('dialog').getByLabel('Імʼя').fill('Ігор'); await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#order\//); expect(await locked(page)).toBe(false);
  await page.mouse.wheel(0, 400); await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0);
});
