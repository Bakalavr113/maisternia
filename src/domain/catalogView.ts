/** Фільтри й сортування каталогу: які варіанти показати й скільки товарів у кожному. */
import type { CatalogItem } from './types'; import { knownBrand } from './viyar';

type Kind = CatalogItem['kind'];
interface Facet { id: string; label: string; of: (c: CatalogItem) => string | null }
const NONE = 'Не вказано', brand: Facet = { id: 'brand', label: 'Виробник', of: c => knownBrand(c) ? c.brand : NONE };
const type: Facet = { id: 'type', label: 'Тип', of: c => c.sub || null };
const FACETS: Record<Kind, Facet[]> = {
  board: [brand, { id: 'thick', label: 'Товщина', of: c => c.thickness ? `${c.thickness} мм` : null }, { id: 'grain', label: 'Малюнок', of: c => c.grain ? 'Деревина' : 'Однотонні' }],
  handle: [brand, { id: 'cc', label: 'Між отворами', of: c => c.cc ? `${c.cc} мм` : null }, type],
  fill: [brand, type], hinge: [brand, type], slide: [brand, type], push: [brand, type], other: [brand, type],
};
export type Active = Record<string, string[]>;
const num = (s: string) => parseFloat(s.replace(',', '.'));
const pass = (c: CatalogItem, F: Facet[], a: Active, skip?: string) => F.every(f => f.id === skip || !a[f.id]?.length || a[f.id].includes(f.of(c) ?? ''));

export const applyFacets = (kind: Kind, L: CatalogItem[], a: Active) => L.filter(c => pass(c, FACETS[kind], a));

/** Фільтри з варіантами й кількістю. Кількість — з урахуванням інших вибраних фільтрів, щоб не вести в порожнечу. */
export function facetsOf(kind: Kind, L: CatalogItem[], a: Active) {
  return FACETS[kind].map(f => {
    const n = new Map<string, number>(), all = new Set<string>();
    for (const c of L) { const v = f.of(c); if (!v) continue; all.add(v); if (pass(c, FACETS[kind], a, f.id)) n.set(v, (n.get(v) || 0) + 1) }
    const options = [...all].map(v => [v, n.get(v) || 0] as [string, number]).sort((x, y) => x[0] === NONE ? 1 : y[0] === NONE ? -1 : isNaN(num(x[0])) || isNaN(num(y[0])) ? x[0].localeCompare(y[0], 'uk') : num(x[0]) - num(y[0]));
    return { id: f.id, label: f.label, options };
  }).filter(f => f.options.length > 1);
}

export type Sort = 'name' | 'cheap' | 'dear' | 'fresh';
export const SORTS: [Sort, string][] = [['name', 'За назвою'], ['cheap', 'Спершу дешевші'], ['dear', 'Спершу дорожчі'], ['fresh', 'Свіжі ціни першими']];
export function sortItems(L: CatalogItem[], s: Sort): CatalogItem[] {
  const by: Record<Sort, (a: CatalogItem, b: CatalogItem) => number> = {
    name: (a, b) => a.name.localeCompare(b.name, 'uk', { numeric: true }),
    cheap: (a, b) => (a.price ?? Infinity) - (b.price ?? Infinity),
    dear: (a, b) => a.price == null ? 1 : b.price == null ? -1 : b.price - a.price,
    fresh: (a, b) => (b.checked || '').localeCompare(a.checked || ''),
  };
  return [...L].sort(by[s]);
}
