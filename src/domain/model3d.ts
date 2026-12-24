import type { CatalogItem } from './types';

/** Монтажні розміри товару з паспорта виробника, мм. Лише те, що є на сторінці. */
export interface Pasport {
  /** завіса: діаметр і глибина чашки, товщина фасаду, кут відкривання, висота планки */ cup?: number; cupDepth?: number; doorMin?: number; doorMax?: number; angle?: number; base?: number; drill?: string; mounting?: string;
  /** напрямна: номінальна довжина, мінімальна глибина корпусу KT, відстань між отворами b1, EB, навантаження, кг */ length?: number; kt?: number; b1?: number; eb?: number; load?: number;
}
/** 3D-модель товару: паспорт (url, at) і, якщо власник додав, файл виробника в katalog/modeli. */
export interface ModelRef { /** коли паспорта на сторінках не знайшли */ miss?: string; pasport?: Pasport; url?: string; at?: string; file?: string; fileAt?: string; tri?: number; size?: [number, number, number]; /** чашка ⌀35 у координатах моделі; без неї модель на шафу не ставимо */ cup?: Cup }
export type ModelState = 'vyrobnyk' | 'pasport' | 'pryblyzno';
export const MODEL_STATE: Record<ModelState, string> = { vyrobnyk: 'Модель виробника', pasport: 'З паспорта', pryblyzno: 'Приблизно' };

/** Артикул Hettich: 7 цифр у дужках у назві ВіЯру. Інших виробників поки не беремо. */
export function articleOf(c: CatalogItem): string | null {
  if (!/hettich/i.test(c.brand + ' ' + c.name)) return null;
  const m = c.name.match(/\((\d{7})\)/) || (c.attrs && Object.values(c.attrs).join(' ').match(/\b(\d{7})\b/));
  return m ? m[1] : null;
}
/** Асортимент eShop різний по країнах: напрямна 9267405 є лише в польському. */
export const hettichUrls = (a: string) => ['de_EN', 'pl_PL'].map(l => `https://shop.hettich.com/${l}/p/${a}`);

const ENT: Record<string, string> = { nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', deg: '°', le: '≤', ge: '≥', '#39': "'" };
export function pageText(html: string): string {
  return html.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&(#?\w+);/g, (m, k) => ENT[k] ?? (k[0] === '#' ? String.fromCharCode(+k.slice(1)) : m)).replace(/\s+/g, ' ').trim();
}
const num = (s: string) => +s.replace(',', '.');
// [поле, шаблон]. Лише підписи, бачені на справжніх сторінках 24.12.2026: завіса — de_EN і pl_PL (9071313), напрямна — pl_PL. Новий підпис — з прикладом у тесті.
const F: [keyof Pasport, RegExp][] = [
  ['cup', /(?:Cup diameter|Średnica puszki) (\d+(?:[.,]\d+)?) mm/],
  ['cupDepth', /(?:Cup depth|Głębokość puszki) (\d+(?:[.,]\d+)?) mm/],
  ['doorMin', /Min\. (?:door thickness|grubość drzwi) (\d+(?:[.,]\d+)?) mm/],
  ['doorMax', /Max\. (?:door thickness|grubość drzwi) (\d+(?:[.,]\d+)?) mm/],
  ['angle', /(?:Opening angle|Kąt otwarcia) (\d+(?:[.,]\d+)?) ?°/],
  ['base', /\b(?:Base|Baza) (\d+(?:[.,]\d+)?) mm/],
  ['length', /Długość nominalna (\d+(?:[.,]\d+)?) mm/],
  ['kt', /\bKT (\d+(?:[.,]\d+)?) mm/],
  ['b1', /\bb1 (\d+(?:[.,]\d+)?) mm/],
  ['eb', /\bEB (\d+(?:[.,]\d+)?)\b/],
  ['load', /Obciążenie (?:kg )?(\d+(?:[.,]\d+)?) kg/],
];
/** Розміри зі сторінки товару. null — сторінка не про цей артикул або на ній немає жодного розміру. */
export function parsePasport(text: string, article: string): Pasport | null {
  // Над даними товару — таблиця всіх варіантів серії (довжини 250…550, інші кути): її не читаємо. Беремо технічні дані після артикула.
  const a = text.search(new RegExp(`(Order no\\.|Art\\. ?nr)\\s*${article}\\b`)); if (a < 0) return null;
  const t0 = text.slice(a).search(/Technical details|Szczegóły techniczne/); if (t0 < 0) return null; text = text.slice(a + t0);
  // кінець блоку — наступний товар (схожі, аксесуари): інакше їхні числа підуть у паспорт
  const end = text.slice(1).search(/Order no\.\s*\d{7}|Art\. ?nr\s*\d{7}/); if (end >= 0) text = text.slice(0, end + 1);
  const p: Pasport = {};
  for (const [k, r] of F) { const m = text.match(r); const v = m?.[1]; if (v != null) (p as Record<string, number>)[k] = num(v) }
  if (!Object.keys(p).length) return null;
  const d = text.match(/(?:Drilling pattern|Rozstaw nawierceń) (TH \d+ x \d+(?:,\d+)? mm)/); if (d) p.drill = d[1];
  const o = text.match(/Door mounting option (overlay|inset|half overlay)/), pl = /Położenie drzwi drzwi nakładane/.test(text); if (o) p.mounting = o[1]; else if (pl) p.mounting = 'overlay'; // інші польські варіанти ще не бачили
  return p;
}
/** Паспорти й моделі за артикулом: одна завіса Hettich може бути і в каталозі, і в рушії (сімейство Sensys), а паспорт у неї один. */
export type Models = Record<string, ModelRef>;
export const withPasport = (M: Models, a: string, p: Pasport, url: string, at: string): Models => ({ ...M, [a]: { ...M[a], pasport: p, url, at, miss: undefined } });
export const withModel = (M: Models, a: string, f: { file: string; tri: number; size: [number, number, number]; cup?: Cup }, at: string): Models => ({ ...M, [a]: { ...M[a], file: f.file, fileAt: at, tri: f.tri, size: f.size, cup: f.cup } });
export const withMiss = (M: Models, a: string, at: string): Models => ({ ...M, [a]: { ...M[a], miss: at } });
export const modelState = (m?: ModelRef): ModelState => m?.file ? 'vyrobnyk' : m?.pasport ? 'pasport' : 'pryblyzno';
/** Ім'я файлу моделі: лише цифри артикула, щоб запит не вийшов за katalog/modeli. */
export const modelFile = (a: string) => /^\d{7}$/.test(a) ? `${a}.glb` : null;
const days = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / 864e5;
/** Артикули виробу (usedArticles з catalogEdit), яким бракує паспорта. Не знайшли — не питаємо 30 днів. */
export const needPasport = (arts: string[], M: Models, today: string): string[] => [...new Set(arts)].filter(a => !M[a]?.pasport && !(M[a]?.miss && days(M[a].miss!, today) < 30));
/** Моделі з першої версії лежали в товарах каталогу: переносимо в models за артикулом. */
export function liftModels(cat: CatalogItem[], M: Models = {}): { catalog: CatalogItem[]; models: Models } {
  const out = { ...M }; let moved = false;
  const catalog = cat.map(c => { const o = c as CatalogItem & { model?: ModelRef }; if (!o.model) return c; moved = true; const a = articleOf(c); if (a) out[a] = { ...o.model, ...out[a] }; const { model, ...rest } = o; void model; return rest });
  return moved ? { catalog, models: out } : { catalog: cat, models: M };
}

/** Чашка завіси в координатах моделі: o — центр на внутрішній площині фасаду, n — у двері, u — від кромки з завісами до центру дверей. */
export type V3 = [number, number, number];
export interface Cup { o: V3; n: V3; u: V3 }
const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], sub = (a: number[], b: number[]): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: number[], b: number[]): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: number[]): V3 => { const l = Math.hypot(a[0], a[1], a[2]); return [a[0] / l, a[1] / l, a[2] / l] };
const r2 = (a: number[]): V3 => [a[0], a[1], a[2]].map(v => Math.round(v * 100) / 100 + 0) as V3;

/** Шукає чашку ⌀35 (CYLINDRICAL_SURFACE радіусом 17,5) у STEP і за сіткою — де фасад і куди плече.
 *  Вертикаль — вісь Z моделі (так у моделях Hettich 9071205 і 9091746); вісь чашки має бути горизонтальна, інакше невідомо.
 *  ⌀35 — «Cup diameter 35 mm» у паспортах усіх завіс HINGES (eShop Hettich, 24.12.2026); інша чашка → невідомо, а не вгадана поза.
 *  Вісь циліндра в STEP — у системі деталі, а сітка OCCT — у системі збірки: для STEP-збірки зі зсунутими тілами стінки не знайдемо → невідомо. */
export function cupOf(step: string, meshes: ArrayLike<number>[]): Cup | undefined {
  const E = new Map<string, string>(); for (const m of step.matchAll(/#(\d+)\s*=\s*([^;]*);/g)) E.set(m[1], m[2]);
  const num = (id: string, kind: string) => { const t = E.get(id) || ''; if (!t.startsWith(kind)) return; const v = (t.match(/\(\s*'[^']*'\s*,\s*\(([^)]*)\)/) || [])[1]?.split(',').map(Number); return v?.length === 3 && v.every(Number.isFinite) ? v as V3 : undefined };
  const axes: { p: V3; a: V3 }[] = [];
  for (const t of E.values()) { const m = t.match(/^CYLINDRICAL_SURFACE\(\s*'[^']*'\s*,\s*#(\d+)\s*,\s*([\d.eE+-]+)\s*\)/); if (!m || Math.abs(+m[2] - 17.5) > .05) continue;
    const ref = (E.get(m[1]) || '').match(/^AXIS2_PLACEMENT_3D\(\s*'[^']*'\s*,\s*#(\d+)\s*,\s*#(\d+)/); const p = ref && num(ref[1], 'CARTESIAN_POINT'), a = ref && num(ref[2], 'DIRECTION'); if (p && a) axes.push({ p, a: unit(a) }) }
  if (!axes.length) return;
  const { p, a } = axes[0]; // кілька граней одного циліндра — на одній осі; інакше не знаємо, котра чашка
  if (axes.some(x => Math.abs(Math.abs(dot(x.a, a)) - 1) > 1e-3 || Math.hypot(...cross(sub(x.p, p), a)) > .5)) return;
  if (Math.abs(a[2]) > .1) return;
  let c: V3 = [0, 0, 0], k = 0; const wall: number[] = [];
  for (const P of meshes) for (let i = 0; i + 2 < P.length; i += 3) { const v = [P[i], P[i + 1], P[i + 2]], d = sub(v, p), t = dot(d, a); c = [c[0] + v[0], c[1] + v[1], c[2] + v[2]]; k++;
    if (Math.abs(t) < 25 && Math.abs(Math.hypot(...cross(d, a)) - 17.5) < .1) wall.push(t) }
  if (wall.length < 8) return; c = [c[0] / k, c[1] / k, c[2] / k];
  const n = dot(sub(c, p), a) > 0 ? a.map(v => -v) as V3 : a; // плече — у корпус, отже у двері — від центру мас
  const rim = Math.min(...wall.map(t => dot(a, n) > 0 ? t : -t)), o: V3 = [p[0] + n[0] * rim, p[1] + n[1] * rim, p[2] + n[2] * rim];
  // Напрям до центру дверей — правило системи координат Hettich (Z угору, n у двері, u = Z × n), а не центр мас:
  // звірено на 9071205, 9071206, 9071207 (STEP з Hettich CAD, 24.12.2026) за кінцем плеча на планці: накладна +8,7, напівнакладна −1,0, вкладна −8,0 мм від осі чашки.
  // Центр мас у вкладної зміщений до кромки (−3,2) і перевернув би модель.
  const u = unit(cross([0, 0, 1], n));
  return { o: r2(o), n: r2(n), u: r2(u) };
}

/** Матриця (стовпцями, як Matrix4.fromArray) з моделі в координати дверей: фасад дивиться на +Z, корпус — у −Z.
 *  side — бік завіс ('R' — справа), at — центр чашки на тильній площині фасаду. Без дзеркала: det = +1. */
export function hingePose(cup: Cup, side: 'L' | 'R', at: V3): number[] {
  const n = unit(cup.n), u = unit(cup.u), v = cross(n, u), Tn: V3 = [0, 0, 1], Tu: V3 = [side === 'R' ? -1 : 1, 0, 0], Tv = cross(Tn, Tu);
  const R = [0, 1, 2].map(r => [0, 1, 2].map(col => Tu[r] * u[col] + Tv[r] * v[col] + Tn[r] * n[col])); // R = T·Mᵀ
  const t = [0, 1, 2].map(r => at[r] - dot(R[r], cup.o));
  return [R[0][0], R[1][0], R[2][0], 0, R[0][1], R[1][1], R[2][1], 0, R[0][2], R[1][2], R[2][2], 0, t[0], t[1], t[2], 1];
}

/** Яку модель завіси ставити на кожні двері: накладні — full, середні — h, вкладні — inset. Лише з файлом і знайденою чашкою. */
export function doorHinges(doors: { i: number; outer?: boolean; inset?: boolean }[], art: Record<string, string> | undefined, M: Models): Record<string, { file: string; cup: Cup }> {
  const out: Record<string, { file: string; cup: Cup }> = {}; if (!art) return out;
  for (const d of doors) { const m = M[art[d.inset ? 'inset' : d.outer ? 'full' : 'h']]; if (m?.file && m.cup) out['Ф' + (d.i + 1)] = { file: m.file, cup: m.cup } }
  return out;
}
