// Правила полів форм. Лише перевірка введення: межі шафи (ширини, глибини) приходять з рушія як min/max, тут їх не вигадуємо.
export type Rule<T = any> = (v: T) => string | null;
export type Rules<F> = { [K in keyof F]?: Rule<F[K]>[] };
export type Errors<F> = { [K in keyof F]?: string };

/** «1 800,5 мм» → 1800.5; порожньо → null; не число → NaN. */
export function parseNum(t: string): number | null {
  const s = t.replace(/мм|см|м|₴|\s/gi, '').replace(',', '.');
  return s === '' ? null : /^-?\d*\.?\d+$/.test(s) ? parseFloat(s) : NaN;
}

const empty = (v: unknown) => v == null || (typeof v === 'string' && v.trim() === '');
export const need: Rule = v => empty(v) ? 'Заповніть поле' : null;
export const range = (min: number | null, max: number | null, unit = ''): Rule<number | null> => v => {
  if (v == null) return null; if (!Number.isFinite(v)) return 'Введіть число';
  const u = unit ? ' ' + unit : '';
  return min != null && v < min ? `Не менше ${min}${u}` : max != null && v > max ? `Не більше ${max}${u}` : null;
};
export const phoneUA: Rule<string> = v => { if (empty(v)) return null; const d = v.replace(/\D/g, ''); return /^380\d{9}$/.test(d) || /^0\d{9}$/.test(d) ? null : 'Телефон у форматі +380 XX XXX XX XX' };
export const email: Rule<string> = v => empty(v) || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) ? null : 'Пошта у форматі імʼя@домен';
export const maxLen = (n: number): Rule<string> => v => (v ?? '').length > n ? `Не більше ${n} символів` : null;

export const firstError = <T>(v: T, rules: Rule<T>[] = []) => { for (const r of rules) { const e = r(v); if (e) return e } return null };
export function validateAll<F extends Record<string, any>>(values: F, rules: Rules<F>): Errors<F> {
  const out: Errors<F> = {};
  for (const k in rules) { const e = firstError(values[k], rules[k]); if (e) out[k] = e }
  return out;
}
