import { extras as XT, shafa } from '../engine/engine.gen.js'; import { drill, kit } from './kit'; import type { CatalogItem, Config, CustomSection, Item } from './types'; import { uid } from './types';
export const T = 18;
/** Пилка ВіЯру 5,5 мм + фуга 0,5 мм з двох сторін під крайку (vp.viyar.ua, виробничі обмеження). */
export const KERF = 6.5;
/** Найдовша деталь з листа 2800: мінус обпил 10+10, пилка 5,5 і фуга 0,5. */
export const MAX_L = 2774;
export const pushOf = (it: Item) => it.pushId || 'p-137363';
/** Без ручок шухляду за дверима відкривають натисканням. */
export const slideOf = (it: Item) => it.slideId || (it.config.open === 'push' ? 's-p2o500' : 's-96073');
export const SECTION: [string, string][] = [['long', 'Довге вішання'], ['shortsh', 'Вішання й полиці'], ['drawers', 'Вішання й 2 шухляди'], ['shelves', 'Полиці'], ['trousers', 'Брючниця'], ['shoes', 'Рамки для взуття'], ['basket', 'Кошик для білизни'], ['iron', 'Прасувальна дошка'], ['lift', 'Гардеробний ліфт'], ['glass', 'Скляні полиці'], ['custom', 'Своє наповнення']];
export const HINGES = shafa.HINGES as Record<string, { name: string; full: number | null; h: number | null; angle: number; soft: boolean; spring: boolean; lvl: string; use: string }>;
export function newItem(type: string, n: number, config: Partial<Config> = {}): Item {
  return { id: uid(), type, code: 'Ш' + n, name: 'Шафа', body: 'b-Sw-8685SM', front: 'b-Eg-U702ST9', handle: { itemId: 'h-191333', type: 'bar', cc: 160 }, extras: [], drillBy: 'viyar', articlesOk: false, label: { w: 43, h: 25 },
    config: { nW: 1800, nH: 2600, nD: 620, nS: 3, secs: ['long', 'drawers', 'shelves'], doors: '1', open: 'push', hinge: 'sensys_push', toFloor: true, sidesF: true, base: 'sides', topF: 90, lvl: '1', coef: 1.8, asm: 12, usd: 45.22, pH: 700, kerf: KERF, ...config },
    measure: { walls: [{ h: 100, left: null, right: null }, { h: 1300, left: null, right: null }, { h: 2500, left: null, right: null }], heights: [null, null, null], depths: [null, null], gap: 0, sockets: [] }, photos: [], rev: 1, printed: {}, history: [], pos: -1 };
}
export interface Line { name: string; amount: string; uah: number }
export interface Result { r: any; errors: string[]; warnings: string[]; blocks: string[]; drill: ReturnType<typeof drill>; kit: ReturnType<typeof kit>; lines: Line[]; cost: number; price: number; asm: number; diy: number; holes: number; siteHoles: number; extras: { x: Item['extras'][number]; c: CatalogItem; fit: 'ok' | 'bad' | 'unknown'; why: string; inner: number }[] }
export function specOf(it: Item, cat: CatalogItem[]) {
  const B = cat.find(c => c.id === it.body), F = cat.find(c => c.id === it.front), H = cat.find(c => c.id === it.handle.itemId);
  const reg = (b?: CatalogItem) => { if (!b) return; const D = shafa.DECORS as any[], i = D.findIndex(d => d.id === b.id), v = { id: b.id, name: `${b.brand} ${b.code} ${b.name}`, c: b.color || '#ccc', grain: !!b.grain }; if (i < 0) D.push(v); else D[i] = v };
  reg(B); reg(F);
  const c: Config = JSON.parse(JSON.stringify(it.config)); c.secs = Array.from({ length: +c.nS }, (_, i) => c.secs[i] || 'shelves');
  Object.assign(c, { decC: B ? B.id : 'white', decF: F ? F.id : 'cash', pC: B?.price ?? 3300, pF: F?.price ?? 3300 });
  if (it.drillBy === 'self') Object.assign(c, { sDrill: 0, sCup: 0 });
  if (c.doors === '1') { const ok = c.hinge && HINGES[c.hinge] && HINGES[c.hinge].spring === (c.open === 'handle'); if (!ok) c.hinge = c.open === 'handle' ? 'sensys_soft' : 'sensys_push' } else delete c.hinge;
  if (!c.kerf || +c.kerf < KERF) c.kerf = KERF; // старі проєкти мали 4 мм
  const pr = (id: string) => cat.find(x => x.id === id)?.price ?? undefined, clean = (o: Record<string, number | undefined>) => Object.fromEntries(Object.entries(o).filter(([, v]) => v != null));
  c.hwPrices = { ...clean({ handle: H?.price ?? undefined, push: pr(pushOf(it)), slide: pr(slideOf(it)), rail: pr('o-rail'), holder: pr('o-holder'), conf: pr('o-conf'), cap: pr('o-cap'), pin: pr('o-pin'), leg: pr('o-leg') }), ...(c.hwPrices as object || {}) };
  c.conPrices = clean({ 'Шуруп 4×16': pr('o-screw16'), 'Шуруп 4×30': pr('o-screw30') }); c.doorKgM2 = 12.6;
  const used = [it.body, it.front, it.handle.itemId, pushOf(it), slideOf(it), ...['rail', 'holder', 'conf', 'cap', 'pin', 'leg', 'screw16', 'screw30'].map(x => 'o-' + x)].map(id => cat.find(x => x.id === id)).filter((x): x is CatalogItem => !!x?.url);
  const so = it.measure.sockets.filter(s => s.w > 0); if (so.length) c.obstacles = so.map(s => ({ ...s }));
  return { name: it.name, config: c, status: 'draft', assemble_upright: !!c.upright, prices_checked: used.map(x => x.checked).sort()[0], price_sources: [...new Set(used.map(x => x.url))], materials: { corpus: B && { brand: B.brand, code: B.code, name: B.name, url: B.url, grain: !!B.grain }, fronts: F && { brand: F.brand, code: F.code, name: F.name, url: F.url, grain: !!F.grain } } };
}
export const norm = (r: any) => XT.shelfNorm(r.geometry, r.config) as { kgM: number; kg: number; sag: number; limit: number; ok: boolean; railKg: number };
export function innerWidth(r: any): number { return r.geometry.S }
export function calc(it: Item, cat: CatalogItem[]): Result {
  const spec = specOf(it, cat), c0 = spec.config, r = shafa.run(spec), errors: string[] = [...r.errors], blocks: string[] = [];
  const B = cat.find(c => c.id === it.body), F = cat.find(c => c.id === it.front);
  for (const [n, b] of [['Корпус', B], ['Фасади', F]] as const) { if (!b) errors.push(`${n}: матеріал не вибрано`); else { if (b.thickness !== 18) errors.push(`${n}: ${b.brand} ${b.code} має товщину ${b.thickness} мм, а розрахунок іде лише для 18 мм`); if (b.sheet && b.sheet[1] > 2070) r.warnings.push(`${n}: лист ${b.sheet.join('×')} мм, розкрій пораховано на 2800×2070: реально вийде не гірше`); if (b.sheet && b.sheet[1] < 2070) errors.push(`${n}: лист ${b.sheet.join('×')} мм менший за розрахунковий`) } }
  for (const l of r.labels) if (l.mat !== 'H' && Math.max(l.saw_L, l.saw_W) > MAX_L) errors.push(`${l.code}: ${Math.round(l.saw_L)} мм довше за ${MAX_L} мм, більше з листа 2800 ВіЯр не вирізає. ${/^(Б|Ф\d|ПР)/.test(l.code) ? 'Збільште фальшпанель.' : 'Змініть ширину корпусу або кількість секцій.'}`);
  const nomi = r.sections.map((q: any) => q.nominal).filter((v: number) => v && v !== 500); if (nomi.length) r.warnings.push(`Напрямні потрібні ${[...new Set(nomi)].join(', ')} мм, а ціна в каталозі за 500 мм: уточніть.`);
  if (!it.config.upright) for (const w of r.warnings) if (/не підніметься/.test(w)) errors.push(w);
  const nm = norm(r); if (!nm.ok) errors.push(`Полиця ${Math.round(r.geometry.S)} мм прогнеться на ${nm.sag.toFixed(1)} мм, а норма ДСТУ ГОСТ 16371 ${nm.limit.toFixed(1)} мм. Додайте секцію.`);
  const extras = it.extras.map(x => { const c = cat.find(q => q.id === x.itemId)!; if (!c) return null; const inner = Math.round(innerWidth(r) * 10) / 10; let fit: 'ok' | 'bad' | 'unknown' = 'unknown', why = 'у каталозі немає монтажних розмірів, перевірте за інструкцією';
    if (c.fit) { if (inner < c.fit[0]) { fit = 'bad'; why = `секція ${inner} мм, потрібно щонайменше ${c.fit[0]} мм` } else if (inner > c.fit[1]) { fit = 'bad'; why = `секція ${inner} мм, товар лише до ${c.fit[1]} мм` } else { fit = 'ok'; why = `за шириною стає: ${inner} мм` } }
    else if (c.size?.w) { if (c.size.w > inner) { fit = 'bad'; why = `ширина ${c.size.w} мм більша за секцію ${inner} мм` } else why = `за шириною вміщується; кріплення перевірте за інструкцією` }
    if (c.size?.d && c.size.d > r.geometry.SD) { fit = 'bad'; why = `глибина ${c.size.d} мм більша за ${Math.round(r.geometry.SD)} мм` } else if (fit === 'ok' && !c.size?.d) { why += '; глибина невідома, перевірте за інструкцією'; fit = 'unknown' }
    return { x, c, fit, why, inner } }).filter(Boolean) as Result['extras'];
  for (const e of extras) if (e.fit === 'bad') errors.push(`Секція ${e.x.section + 1}, ${e.c.name}: ${e.why}`);
  const d = drill(r, it.config.open === 'handle' && it.config.doors === '1' ? it.handle : null); errors.push(...d.errors);
  if (it.config.open === 'handle' && it.config.doors === '1' && r.sections.some((q: any) => q.drawers.length)) r.warnings.push('Шухляди за дверима: від їхнього фасаду до дверей близько 10 мм, звичайна скоба не стане. Візьміть врізну чи торцеву ручку або зробіть виріз у фасаді шухляди.');
  if (it.config.open === 'handle' && it.config.doors === '1') { const w = Math.min(...r.sections.filter((q: any) => q.drawers.length).map((q: any) => q.box_width || r.geometry.S)); if (isFinite(w) && it.handle.cc > w - 60) r.warnings.push(`Ручка з міжцентровою ${it.handle.cc} мм не стає на внутрішню шухляду ${Math.round(w)} мм, а ціну пораховано за однакові ручки всюди: для шухляд візьміть іншу.`) }
  { const h = c0.hinge && HINGES[String(c0.hinge)]; if (h && it.config.doors === '1') { const n = r.hardware.filter((x: any) => /^Петля/.test(x.name)).map((x: any) => x.name).filter((x: string) => (/напівнакладна/.test(x) && h.h == null) || (/^Петля накладна/.test(x) && h.full == null)); if (n.length) r.warnings.push(`${h.name}: ціни для ${/напів/.test(n[0]) ? 'напівнакладної' : 'накладної'} завіси немає, у сумі оцінка.`) } }
  const fac = d.pieces.flatMap(p => p.holes.filter(h => h.place === 'factory').map(() => p.qty)).reduce((a, b) => a + b, 0), site = d.pieces.flatMap(p => p.holes.filter(h => h.place === 'site').map(() => p.qty)).reduce((a, b) => a + b, 0);
  const k = kit(r, it.code, extras.map(e => ({ name: e.c.name, qty: e.x.qty, section: e.x.section, url: e.c.url })), it.drillBy === 'self', fac); errors.push(...k.errors);
  const lines: Line[] = r.cost.rows.map((x: any) => ({ name: x.name, amount: x.amount, uah: x.uah })).filter((x: Line) => x.uah > 0), ex = extras.reduce((a, e) => a + (e.c.price || 0) * e.x.qty, 0);
  if (ex) lines.push({ name: 'Додаткове наповнення', amount: extras.length + ' поз.', uah: ex });
  const cost = lines.reduce((a, l) => a + l.uah, 0), price = cost * +it.config.coef, asm = price * +it.config.asm / 100;
  if (!it.articlesOk) blocks.push('Артикули завіс, напрямних, TIP-ON і ручок не підтверджено: файли присадки позначено як чернетку.');
  if (errors.length) blocks.push('Є помилки розрахунку.');
  return { r, errors: [...new Set(errors)], warnings: [...new Set<string>([...r.warnings, ...d.warnings])], blocks, drill: d, kit: k, lines, cost, price, asm, diy: price - asm, holes: fac, siteHoles: site, extras };
}
/** Поточне наповнення секції як вільне: щоб рухати полиці й додавати шухляди. */
export function toCustom(it: Item, r: any, k: number): CustomSection {
  const c = it.config; if (c.secs[k] === 'custom' && c.custom?.[k]) return JSON.parse(JSON.stringify(c.custom[k]));
  const s = r.sections[k], g = r.geometry, dz = s.drawer_zone, f = (v: number) => Math.round(v * 10) / 10;
  return { shelves: s.shelves.map((q: any) => ({ h: f(q.y - g.IZ), fixed: !!q.fixed })).filter((q: any) => !dz || Math.abs(q.h - (dz.hi - g.IZ)) > 1).sort((a: any, b: any) => a.h - b.h), rails: s.rails.map((y: number) => f(y - g.IZ)), drawers: s.drawers.length ? { z: f(dz.lo - g.IZ), n: s.drawers.length } : null };
}
export function withCustom(it: Item, k: number, s: CustomSection): Item { const c = it.config, secs = Array.from({ length: +c.nS }, (_, i) => c.secs[i] || 'shelves'); secs[k] = 'custom'; s.shelves.sort((a, b) => a.h - b.h); return { ...it, config: { ...c, secs, custom: { ...(c.custom || {}), [k]: s } } } }
/** Нова полиця стає посередині найвищого вільного відсіку секції. */
export function addShelf(it: Item, r: any, k: number, fixed = false): Item {
  const s = toCustom(it, r, k), top = r.geometry.Hi, base = s.drawers ? s.drawers.z + r.sections[k].drawers.length * 337 + 26 : 0, rail = s.rails.length ? Math.min(...s.rails) : null;
  const E = [base, ...s.shelves.map(q => q.h).filter(h => h > base), top].sort((a, b) => a - b); let best = [base, top], m = -1; for (let i = 0; i < E.length - 1; i++) { let g = E[i + 1] - E[i]; if (rail != null && rail > E[i] && rail < E[i + 1]) g = Math.max(0, rail - 1000 - E[i]); if (g > m) { m = g; best = [E[i], rail != null && rail > E[i] && rail < E[i + 1] ? Math.max(E[i] + 200, rail - 1000) : E[i + 1]] } }
  s.shelves.push({ h: Math.round((best[0] + best[1]) / 2), fixed }); return withCustom(it, k, s);
}
