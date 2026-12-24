/** Склад залишків: фільтри, пошук, сортування — як у каталозі. */
import type { CatalogItem, Rem } from './types';

const days = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / 864e5;
const SIZES = ['Великі, від 1000 мм', 'Середні, 400–1000 мм', 'Малі, до 400 мм'], AGES = ['За тиждень', 'За місяць', 'Старші'], FROM = ['Вручну', 'З замовлень'];
type F = { id: string; label: string; of: (s: Rem, b: CatalogItem | undefined, t: string) => string | null; order?: string[] };
const FACETS: F[] = [
  { id: 'board', label: 'Плита', of: (s, b) => b ? `${b.brand} ${b.name}` : s.board },
  { id: 'thick', label: 'Товщина', of: (_, b) => b?.thickness ? `${b.thickness} мм` : null },
  { id: 'from', label: 'Звідки', order: FROM, of: s => s.from === 'вручну' ? FROM[0] : FROM[1] },
  { id: 'size', label: 'Розмір', order: SIZES, of: s => s.L >= 1000 ? SIZES[0] : s.L >= 400 ? SIZES[1] : SIZES[2] },
  { id: 'age', label: 'Дата', order: AGES, of: (s, _, t) => days(s.date, t) <= 7 ? AGES[0] : days(s.date, t) <= 30 ? AGES[1] : AGES[2] },
];
export type Active = Record<string, string[]>;
const by = (cat: CatalogItem[]) => { const m = new Map(cat.map(c => [c.id, c])); return (s: Rem) => m.get(s.board) };
const pass = (s: Rem, b: CatalogItem | undefined, a: Active, t: string, skip?: string) => FACETS.every(f => f.id === skip || !a[f.id]?.length || a[f.id].includes(f.of(s, b, t) ?? ''));

export function stockFacets(S: Rem[], cat: CatalogItem[], a: Active, t: string) {
  const B = by(cat);
  return FACETS.map(f => { const n = new Map<string, number>(), all = new Set<string>(); for (const s of S) { const v = f.of(s, B(s), t); if (!v) continue; all.add(v); if (pass(s, B(s), a, t, f.id)) n.set(v, (n.get(v) || 0) + 1) }
    return { id: f.id, label: f.label, options: [...all].sort((x, y) => f.order ? f.order.indexOf(x) - f.order.indexOf(y) : x.localeCompare(y, 'uk', { numeric: true })).map(v => [v, n.get(v) || 0] as [string, number]) } }).filter(f => f.options.length > 1);
}
/** Пошук — за плитою, кодом, звідки, розміром «600×400» (х, x, * теж). */
export function stockFilter(S: Rem[], cat: CatalogItem[], a: Active, q: string, t: string) {
  const B = by(cat), W = q.toLowerCase().replace(/[xх*]/g, '×').split(/\s+/).filter(Boolean);
  return S.filter(s => { const b = B(s), txt = `${b?.brand} ${b?.code} ${b?.name} ${s.from} ${s.L}×${s.W}`.toLowerCase(); return pass(s, b, a, t) && W.every(w => txt.includes(w)) });
}
export type StockSort = 'new' | 'big' | 'board';
export const STOCK_SORTS: [StockSort, string][] = [['new', 'Новіші першими'], ['big', 'Більші першими'], ['board', 'За плитою']];
export function stockSort(S: Rem[], cat: CatalogItem[], s: StockSort) {
  const B = by(cat), nm = (r: Rem) => B(r)?.name || r.board;
  return [...S].sort(s === 'new' ? (a, b) => b.date.localeCompare(a.date) : s === 'big' ? (a, b) => b.L * b.W - a.L * a.W : (a, b) => nm(a).localeCompare(nm(b), 'uk') || b.L * b.W - a.L * a.W);
}
/** Площа залишків, м². */
export const area = (S: Rem[]) => S.reduce((a, s) => a + s.L * s.W * s.qty, 0) / 1e6;
export const takeOne = (S: Rem[], id: string) => S.flatMap(s => s.id !== id ? [s] : s.qty > 1 ? [{ ...s, qty: s.qty - 1 }] : []);
