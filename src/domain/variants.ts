// Готові компоновки під розмір ніші. Кожну рахує той самий рушій; що не проходить перевірку, не показуємо.
import type { CatalogItem, Item } from './types'; import { calc, type Result } from './calc';
export interface Variant { id: string; name: string; why: string; item: Item; res: Result; current: boolean; lost: string[] }
interface Plan { id: string; name: string; why: string; secs: string[] }
const rep = (a: string[], n: number) => Array.from({ length: Math.max(0, n) }, (_, i) => a[i % a.length]);
/** Кількість секцій від ширини: дверям зручно 500–600 мм. */
export function plans(nW: number): Plan[] {
  const W = nW - 10, n = Math.min(12, Math.max(1, Math.round(W / 580), Math.ceil((W + 30) / 660))), P: Plan[] = [], add = (id: string, name: string, why: string, secs: string[]) => { if (secs.length && secs.length <= 12) P.push({ id, name, why, secs }) };
  add('bal', 'Збалансована', 'Довге вішання, шухляди й полиці: класика для спальні.', n === 1 ? ['drawers'] : n === 2 ? ['long', 'shelves'] : ['long', 'drawers', ...rep(['shelves', 'shortsh'], n - 2)]);
  add('hang', 'Максимум вішання', 'Для верхнього одягу й суконь: майже все під плічка.', n === 1 ? ['long'] : [...rep(['long'], n - 1), 'shortsh']);
  add('shelf', 'Багато полиць', 'Для складеного одягу й білизни: одна секція вішання, решта полиці.', n === 1 ? ['shelves'] : ['long', ...rep(['shelves'], n - 1)]);
  const t = Math.max(2, n), side = Math.floor(t / 2), half = ['drawers', 'long', 'shelves', 'shortsh', 'shelves', 'long'].slice(0, side); add('two', 'Для двох', 'Кожному своя половина, однакова з обох боків.', [...half].reverse().concat(t % 2 ? ['shelves'] : [], half));
  add('draw', 'Багато шухляд', 'Дрібні речі й білизна: шухляди у двох секціях.', n === 1 ? ['drawers'] : ['drawers', ...rep(['long', 'shelves'], n - 2), 'drawers']);
  add('eco', 'Без шухляд', 'Простіша й дешевша: лише вішання й полиці.', n === 1 ? ['shortsh'] : ['long', ...rep(['shelves', 'shortsh'], n - 1)]);
  if (n > 1 && W / (n - 1) <= 700) add('wide', 'Широкі секції', 'Менше дверей і перегородок, але полиці ширші.', ['long', 'drawers', 'shelves', 'shortsh', 'long', 'shelves', 'shortsh', 'long', 'shelves', 'shortsh', 'long'].slice(0, n - 1));
  if (W / (n + 1) >= 380) add('slim', 'Вузькі секції', 'Більше вузьких дверей: легше відчиняти в тісній кімнаті.', ['long', 'drawers', 'shelves', 'shortsh', 'long', 'shelves', 'shortsh', 'long', 'shelves', 'shortsh', 'long', 'shelves'].slice(0, n + 1));
  return P;
}
export function variants(it: Item, cat: CatalogItem[]): Variant[] {
  const c = it.config, out: Variant[] = [], seen = new Set<string>(), cur = c.secs.slice(0, +c.nS).join();
  const L: Plan[] = plans(c.nW); if (+c.nS > 1 && !c.secs.slice(0, +c.nS).includes('custom')) L.push({ id: 'mirror', name: 'Дзеркально', why: 'Те саме, що зараз, але зліва направо.', secs: c.secs.slice(0, +c.nS).reverse() });
  for (const p of L) { const k = p.secs.join(); if (seen.has(k)) continue; seen.add(k); const base: Item = { ...it, extras: [], config: { ...c, nS: p.secs.length, secs: p.secs, custom: {}, swing: undefined } }; let r = calc(base, cat); if (r.errors.length) continue;
    // Додане з каталогу лишаємо там, де воно далі стає; решту чесно називаємо.
    let item = base; const lost: string[] = []; for (const x of it.extras) { const n = { ...item, extras: [...item.extras, x] }, q = x.section < p.secs.length ? calc(n, cat) : null; if (q && !q.errors.length) { item = n; r = q } else lost.push(cat.find(z => z.id === x.itemId)?.name || 'товар') }
    out.push({ ...p, item, res: r, lost, current: k === cur }) }
  return out;
}
