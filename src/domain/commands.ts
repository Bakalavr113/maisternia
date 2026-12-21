// Швидкі команди без ШІ. Чого не зрозуміли — іде запитом у Claude, відповідь повертається як короткий JSON.
import type { CatalogItem, Item } from './types'; import { addShelf, toCustom, withCustom, SECTION, type Result } from './calc';
const mm = (n: string, unit?: string) => { const v = parseFloat(n.replace(',', '.')); return Math.round(unit && /^см/.test(unit) ? v * 10 : unit && /^м($|\.)/.test(unit) ? v * 1000 : v < 10 ? v * 1000 : v < 400 ? v * 10 : v) };
export interface Cmd { item: Item | null; text: string }
export function run(it: Item, res: Result, cat: CatalogItem[], raw: string): Cmd {
  const s = raw.toLowerCase().replace(/[’`]/g, "'").trim(), c = it.config, N = '(\\d+(?:[.,]\\d+)?)\\s*(мм|см|м)?', set = (p: object, t: string): Cmd => ({ item: { ...it, config: { ...c, ...p } }, text: t }); let m: RegExpMatchArray | null;
  const dims: [RegExp, string, string][] = [[new RegExp('(?:ширин\\S*|ширше|вужче)\\D{0,12}' + N), 'nW', 'Ширина ніші'], [new RegExp('(?:висот\\S*|вище|нижче)\\D{0,12}' + N), 'nH', 'Висота ніші'], [new RegExp('глибин\\S*\\D{0,12}' + N), 'nD', 'Глибина ніші']];
  if (!/полиц|секц|шухляд/.test(s)) { const p: Record<string, number> = {}, t: string[] = []; for (const [re, k, n] of dims) if ((m = s.match(re))) { p[k] = mm(m[1], m[2]); t.push(`${n}: ${c[k]} → ${p[k]} мм`) } if (t.length) return set(p, t.join('; ')) }
  if (/(без|прибер\S*|забер\S*)\s+руч|push|натиск|tip/.test(s)) return set({ open: 'push' }, 'Відкривання натисканням, завіси без пружини');
  if (/ручк/.test(s)) return set({ open: 'handle' }, 'Відкривання ручками, завіси з доводчиком');
  if ((m = s.match(/(\d)\s*секц/)) && !/в секц|секції \d|секцію \d/.test(s)) return set({ nS: +m[1] }, `Секцій: ${c.nS} → ${m[1]}`);
  const k = (m = s.match(/секц\S*\s*№?\s*(\d)/)) ? +m[1] - 1 : +c.nS === 1 ? 0 : null;
  if (k != null && k >= 0 && k < +c.nS) {
    if (/дода\S*.*полиц|ще .*полиц/.test(s)) return { item: addShelf(it, res.r, k, /нерухом/.test(s)), text: `Секція ${k + 1}: додано полицю` };
    if (/(прибер|видали|забер)\S*.*полиц/.test(s)) { const q = toCustom(it, res.r, k), i = q.shelves.findIndex(z => !z.fixed); if (i < 0) return { item: null, text: `У секції ${k + 1} немає знімних полиць` }; q.shelves.splice(i, 1); return { item: withCustom(it, k, q), text: `Секція ${k + 1}: прибрано знімну полицю` } }
    if (/шухляд/.test(s)) { const q = toCustom(it, res.r, k); if (/прибер|видали|забер|без/.test(s)) q.drawers = null; else { const a = s.replace(/секц\S*\s*№?\s*\d/, '').match(/(\d)/); q.drawers = { z: q.drawers?.z ?? 298, n: a ? +a[1] : (q.drawers?.n || 0) + 1 } } return { item: withCustom(it, k, q), text: `Секція ${k + 1}: шухляд ${q.drawers ? q.drawers.n : 0}` } }
    const t = SECTION.find(([, n]) => n !== 'Своє наповнення' && s.includes(n.toLowerCase().split(' ')[0].slice(0, 6)) && s.includes(n.toLowerCase().split(' ').pop()!.slice(0, 5))); if (t) { const secs = Array.from({ length: +c.nS }, (_, i) => c.secs[i] || 'shelves'); secs[k] = t[0]; return set({ secs }, `Секція ${k + 1}: ${t[1].toLowerCase()}`) }
  }
  const boards = cat.filter(b => b.kind === 'board' && b.thickness === 18), b = boards.find(b => s.includes(b.code.toLowerCase().split(' ')[0])) || boards.find(b => s.includes(b.name.toLowerCase()));
  if (b && /фасад|корпус/.test(s)) return { item: /фасад/.test(s) ? { ...it, front: b.id } : { ...it, body: b.id }, text: `${/фасад/.test(s) ? 'Фасади' : 'Корпус'}: ${b.brand} ${b.code} ${b.name}` };
  return { item: null, text: '' };
}
export function prompt(it: Item, text: string, photos: boolean): string {
  return `Шафа «${it.name}» (${it.code}), плагін shafy-pid-viyar, навичка proektuvannia.\n${photos ? 'До повідомлення додаю фото або ескіз із замірами. Прочитай з них лише те, що видно; нечітке число назви окремо.\n' : ''}Завдання: ${text || 'прочитай заміри'}\nПоверни лише JSON зі зміненими полями, розміри в мм:\n{"config":{"nW":…,"nH":…,"nD":…,"nS":…,"secs":[…],"custom":{"0":{"shelves":[{"h":…,"fixed":false}],"rails":[…],"drawers":{"z":298,"n":2}}}},"measure":{"walls":[{"h":100,"left":…,"right":…}],"heights":[…],"depths":[…],"sockets":[{"type":"socket","x":…,"y":…,"w":80,"h":80,"d":12}]}}\nЗараз: ${JSON.stringify({ nW: it.config.nW, nH: it.config.nH, nD: it.config.nD, nS: it.config.nS, secs: it.config.secs, custom: it.config.custom, open: it.config.open })}`;
}
const NUM = ['nW', 'nH', 'nD', 'nS', 'topF'];
/** Приймає лише відомі поля з розумними межами: чужий текст у відповіді нічого не зламає. */
export function applyJson(it: Item, text: string): Cmd {
  const a = text.indexOf('{'), z = text.lastIndexOf('}'); if (a < 0 || z < a) return { item: null, text: 'У тексті немає JSON' }; let q: any; try { q = JSON.parse(text.slice(a, z + 1)) } catch { return { item: null, text: 'JSON пошкоджений' } }
  const n: Item = JSON.parse(JSON.stringify(it)), t: string[] = [], cf = q.config || {}, ok = (v: unknown, lo: number, hi: number): v is number => typeof v === 'number' && v >= lo && v <= hi;
  for (const k of NUM) if (cf[k] != null) { if (ok(cf[k], k === 'nS' ? 1 : 0, k === 'nS' ? 12 : 9000)) { if (n.config[k] !== cf[k]) t.push(`${k}: ${n.config[k]} → ${cf[k]}`); n.config[k] = cf[k] } else return { item: null, text: `Поле ${k} має дивне значення` } }
  if (Array.isArray(cf.secs)) { const S = SECTION.map(x => x[0]); if (!cf.secs.every((x: string) => S.includes(x))) return { item: null, text: 'Невідомий тип секції' }; n.config.secs = cf.secs; t.push('наповнення секцій') }
  if (cf.custom && typeof cf.custom === 'object') { const C: any = {}; for (const [k, v] of Object.entries<any>(cf.custom)) { if (!/^\d+$/.test(k) || !v || !Array.isArray(v.shelves)) return { item: null, text: 'Пошкоджене наповнення секції' }; C[k] = { shelves: v.shelves.filter((x: any) => ok(x?.h, 0, 4000)).map((x: any) => ({ h: x.h, fixed: !!x.fixed })), rails: (v.rails || []).filter((x: unknown) => ok(x, 0, 4000)), drawers: v.drawers && ok(v.drawers.z, 0, 3000) && ok(v.drawers.n, 0, 8) ? { z: v.drawers.z, n: v.drawers.n } : null } } n.config.custom = { ...(n.config.custom || {}), ...C } }
  const M = q.measure; if (M) { const nn = (v: unknown) => ok(v, -500, 9000) ? v : null; if (Array.isArray(M.walls)) n.measure.walls = M.walls.map((w: any) => ({ h: nn(w?.h) ?? 0, left: nn(w?.left), right: nn(w?.right) })); if (Array.isArray(M.heights)) n.measure.heights = M.heights.map(nn); if (Array.isArray(M.depths)) n.measure.depths = M.depths.map(nn); if (Array.isArray(M.sockets)) n.measure.sockets = M.sockets.filter((s: any) => ok(s?.x, 0, 9000) && ok(s?.y, 0, 4000)).map((s: any) => ({ type: ['socket', 'switch', 'pipe', 'cable'].includes(s.type) ? s.type : 'socket', x: s.x, y: s.y, w: ok(s.w, 1, 2000) ? s.w : 80, h: ok(s.h, 1, 2000) ? s.h : 80, d: ok(s.d, 0, 500) ? s.d : 12 })); t.push('заміри') }
  return t.length ? { item: n, text: t.join('; ') } : { item: null, text: 'Змін у відповіді немає' };
}
