/** Дата й історія цін каталогу. Ціни приходять зі сторінок ВіЯру або вручну; тут лише облік, коли яка була. */
import type { CatalogItem } from './types';

/** Після скількох днів ціну позначаємо «стара» — нагадування оновити, не правило ВіЯру. */
export const STALE_DAYS = 30;
const KEEP = 24;
const ua = (d: string) => d ? d.split('-').reverse().join('.') : '';
const days = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 864e5);

export function priceInfo(c: CatalogItem, today: string) {
  const d = c.checked && !isNaN(Date.parse(c.checked)) ? days(c.checked, today) : null;
  return { price: c.price, date: ua(c.checked || ''), days: d, stale: c.price != null && (d === null || d > STALE_DAYS) };
}

/** Нова ціна на дату: попередня йде в історію, якщо змінилась. */
export function withPrice(c: CatalogItem, price: number, at: string): CatalogItem {
  const moved = c.price != null && Math.abs(price - c.price) > .009, hist = moved ? [...(c.hist || []), { at: c.checked, price: c.price! }].slice(-KEEP) : c.hist;
  return { ...c, price, checked: at, ...(hist ? { hist } : {}) };
}

/** Яка ціна діяла на дату (для пропозиції, складеної раніше); null — тоді ще не знали. */
export function priceAt(c: CatalogItem, date: string): number | null {
  const all = [...(c.hist || []), ...(c.price != null ? [{ at: c.checked, price: c.price }] : [])].filter(h => h.at && h.at <= date).sort((a, b) => a.at.localeCompare(b.at));
  return all.length ? all[all.length - 1].price : null;
}
