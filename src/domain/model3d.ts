import type { CatalogItem } from './types';

/** Монтажні розміри товару з паспорта виробника, мм. Лише те, що є на сторінці. */
export interface Pasport {
  /** завіса: діаметр і глибина чашки, товщина фасаду, кут відкривання, висота планки */ cup?: number; cupDepth?: number; doorMin?: number; doorMax?: number; angle?: number; base?: number; drill?: string; mounting?: string;
  /** напрямна: номінальна довжина, мінімальна глибина корпусу KT, відстань між отворами b1, EB, навантаження, кг */ length?: number; kt?: number; b1?: number; eb?: number; load?: number;
}
/** 3D-модель товару: паспорт (url, at) і, якщо власник додав, файл виробника в katalog/modeli. */
export interface ModelRef { /** коли паспорта на сторінках не знайшли */ miss?: string; pasport?: Pasport; url?: string; at?: string; file?: string; fileAt?: string; tri?: number; size?: [number, number, number] }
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
// [поле, шаблон]. Лише підписи, бачені на справжніх сторінках 24.12.2026: завіса — de_EN, напрямна — pl_PL. Новий підпис — з прикладом у тесті.
const F: [keyof Pasport, RegExp][] = [
  ['cup', /Cup diameter (\d+(?:[.,]\d+)?) mm/],
  ['cupDepth', /Cup depth (\d+(?:[.,]\d+)?) mm/],
  ['doorMin', /Min\. door thickness (\d+(?:[.,]\d+)?) mm/],
  ['doorMax', /Max\. door thickness (\d+(?:[.,]\d+)?) mm/],
  ['angle', /Opening angle (\d+(?:[.,]\d+)?) ?°/],
  ['base', /\bBase (\d+(?:[.,]\d+)?) mm/],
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
  const d = text.match(/Drilling pattern (TH \d+ x \d+(?:,\d+)? mm)/); if (d) p.drill = d[1];
  const o = text.match(/Door mounting option (overlay|inset|half overlay)/); if (o) p.mounting = o[1];
  return p;
}
export const withPasport = (c: CatalogItem, p: Pasport, url: string, at: string): CatalogItem => ({ ...c, model: { ...c.model, pasport: p, url, at } });
export const withModel = (c: CatalogItem, f: { file: string; tri: number; size: [number, number, number] }, at: string): CatalogItem => ({ ...c, model: { ...c.model, file: f.file, fileAt: at, tri: f.tri, size: f.size } });
export const modelState = (c: CatalogItem): ModelState => c.model?.file ? 'vyrobnyk' : c.model?.pasport ? 'pasport' : 'pryblyzno';
/** Ім'я файлу моделі: лише цифри артикула, щоб запит не вийшов за katalog/modeli. */
export const modelFile = (a: string) => /^\d{7}$/.test(a) ? `${a}.glb` : null;
export const withMiss = (c: CatalogItem, at: string): CatalogItem => ({ ...c, model: { ...c.model, miss: at } });
const days = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / 864e5;
/** Товари виробу (usedIds з catalogEdit), яким бракує паспорта: модель будуємо лише для того, що справді використано. */
export function needPasport(used: string[], cat: CatalogItem[], today: string): { id: string; a: string }[] {
  const ids = new Set(used);
  return cat.flatMap(c => { const a = ids.has(c.id) ? articleOf(c) : null; return a && !c.model?.pasport && !(c.model?.miss && days(c.model.miss, today) < 30) ? [{ id: c.id, a }] : [] });
}
