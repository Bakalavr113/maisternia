import { expect, type Page } from '@playwright/test'; import path from 'node:path';
export const APP = 'file://' + path.resolve('dist/index.html');
/** Відкриває демо-шафу й ловить помилки сторінки. */
export async function openItem(page: Page) { const errors: string[] = []; page.on('pageerror', e => errors.push(e.message)); await page.goto(APP); await page.locator('.oc').first().click(); await page.locator('.pc a').first().click(); await expect(page.locator('.view3d canvas')).toBeVisible(); return errors }
/** Поле за підписом, як його бачить власник (і екранний диктор). */
export const field = (page: Page, label: string) => page.getByLabel(label, { exact: true }).first();
export const pick = (page: Page, label: string, value: string) => field(page, label).selectOption(value);
export async function lastChange(page: Page) { await page.getByRole('button', { name: 'Історія' }).click(); const t = await page.locator('.hist').first().innerText(); await page.keyboard.press('Escape'); return t }
