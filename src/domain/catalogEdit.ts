/** Видалення й відновлення товарів каталогу. Товар у виробі не видаляється: інакше шафа втратить плиту чи фурнітуру. */
import type { CatalogItem, Db, Item } from './types';
import { SEED } from './catalog';
import { pushOf, slideOf } from './calc';

/** Які товари каталогу стоять у виробі. */
export const usedIds = (it: Item) => [...new Set([it.body, it.front, it.handle?.itemId, pushOf(it), slideOf(it), ...it.extras.map(x => x.itemId)].filter((x): x is string => !!x))];
/** Де стоїть товар: назви виробів. */
export const usage = (db: Db, id: string) => db.items.filter(i => usedIds(i).includes(id)).map(i => i.name || i.code);
export const visible = (L: CatalogItem[]) => L.filter(c => !c.hidden);
const base = (c: CatalogItem) => !!c.src || SEED.some(s => s.id === c.id);
/** Свій товар зникає зовсім; базовий і з ВіЯру — ховається (інакше повернеться з оновленням), його можна відновити. */
export function removeItems(db: Db, ids: string[]) {
  const blocked: { id: string; where: string[] }[] = []; let removed = 0;
  const catalog = db.catalog.flatMap(c => { if (!ids.includes(c.id)) return [c]; const where = usage(db, c.id); if (where.length) { blocked.push({ id: c.id, where }); return [c] } removed++; return base(c) ? [{ ...c, hidden: true }] : [] });
  return { db: { ...db, catalog }, blocked, removed };
}
export const restoreItems = (db: Db, ids: string[]): Db => ({ ...db, catalog: db.catalog.map(c => { if (!ids.includes(c.id)) return c; const { hidden, ...r } = c; void hidden; return r }) });
