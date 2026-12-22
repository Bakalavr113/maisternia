/** Облік грошей: лише суми фактів (оплати, витрати, договір). Формули ціни — у рушії. */
import type { Db, Deal, Expense, ExpenseKind, Order, Payment, Status } from './types';
import { EXPENSE_KINDS, PAY_WAYS } from './types';

const r2 = (x: number) => Math.round(x * 100) / 100;
const sum = (a: { sum: number; back?: boolean }[]) => r2(a.reduce((s, x) => s + (x.back ? -x.sum : x.sum), 0));
const pays = (db: Db): Payment[] => db.payments || [];
const exps = (db: Db): Expense[] => db.expenses || [];
/** Справжня дата YYYY-MM-DD (2026-02-30 — ні). */
const isDay = (s: unknown) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && new Date(s + 'T00:00:00Z').toISOString().slice(0, 10) === s;
/** Етапи, де договір уже діє й чекаємо гроші. */
const OWING: Status[] = ['agreed', 'production', 'assembly', 'done'];

/** Договір із розрахунків виробів (price, asm, cost — з рушія). */
export function dealOf(items: { price: number; asm: number; cost: number }[], at: string): Deal {
  return { sum: r2(items.reduce((a, i) => a + i.price, 0)), asm: r2(items.reduce((a, i) => a + i.asm, 0)), cost: r2(items.reduce((a, i) => a + i.cost, 0)), at };
}
/** Договір фіксується один раз. */
export const withDeal = (o: Order, d: Deal): Order => o.deal ? o : { ...o, deal: d };
/** Скільки проєкт зараз відрізняється від договору; null — договору ще немає. */
export const drift = (d: Deal | undefined, now: number): number | null => d ? r2(now - d.sum) : null;

export const paidFor = (db: Db, orderId: string) => sum(pays(db).filter(p => p.orderId === orderId));
export const spentFor = (db: Db, orderId: string) => sum(exps(db).filter(e => e.orderId === orderId));
/** Залишок до сплати; null — договору ще немає. */
export const balance = (db: Db, o: Order): number | null => o.deal ? r2(o.deal.sum - paidFor(db, o.id)) : null;

/** planned — як «Лишається» у внутрішньому Excel: договір − собівартість − збирання. profit — фактично: оплати − витрати на замовлення. */
export function orderMoney(db: Db, o: Order) {
  const paid = paidFor(db, o.id), spent = spentFor(db, o.id), deal = o.deal?.sum ?? null;
  return { deal, paid, left: deal === null ? null : r2(deal - paid), spent, cost: o.deal?.cost ?? null, profit: r2(paid - spent), planned: o.deal ? r2(o.deal.sum - o.deal.cost - o.deal.asm) : null };
}

/** Хто винен: договір діє, залишок більше 0. */
export const debts = (db: Db) => db.orders.filter(o => o.deal && OWING.includes(o.status)).map(o => ({ order: o, left: balance(db, o)! })).filter(d => d.left > 0);

/** Місяць YYYY-MM: надходження (мінус повернення), витрати за статтями, податок за ставкою власника.
 *  taxLeft — податок місяця мінус витрати «Податки», внесені в цьому ж місяці. */
export function month(db: Db, ym: string) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(ym)) throw new Error('Невірний місяць: ' + ym);
  const P = pays(db).filter(p => p.at.startsWith(ym)), E = exps(db).filter(e => e.at.startsWith(ym)), income = sum(P), spent = sum(E);
  const byKind: Partial<Record<ExpenseKind, number>> = {}; for (const e of E) byKind[e.kind] = r2((byKind[e.kind] || 0) + e.sum);
  const rate = db.money?.taxRate, tax = rate == null ? null : r2(income * rate / 100), taxLeft = tax === null ? null : r2(Math.max(0, tax - (byKind.tax || 0)));
  return { ym, income, spent, byKind, tax, taxLeft, net: r2(income - spent - (taxLeft || 0)), payments: P, expenses: E };
}

const orderErr = (db: Db, id?: string) => id && !db.orders.some(o => o.id === id) ? 'Немає такого замовлення' : '';
const base = (x: { at: string; sum: number }) => !isDay(x.at) ? 'Невірна дата' : !(x.sum > 0) ? 'Сума має бути більше 0' : '';
export const checkPayment = (db: Db, p: Pick<Payment, 'orderId' | 'at' | 'sum'>) => (p.orderId ? orderErr(db, p.orderId) : 'Виберіть замовлення') || base(p);
export const checkExpense = (db: Db, e: Pick<Expense, 'at' | 'sum' | 'kind'> & { orderId?: string }) => orderErr(db, e.orderId) || base(e);

export type Issue = { orderId: string; code: 'overpaid' | 'done-debt' | 'no-deal'; text: string };
/** Що власнику варто глянути. */
export function issues(db: Db): Issue[] {
  const out: Issue[] = [];
  for (const o of db.orders) {
    const paid = paidFor(db, o.id), left = balance(db, o);
    if (left !== null && left < 0) out.push({ orderId: o.id, code: 'overpaid', text: `№${o.no}: сплачено більше договору на ${-left} грн` });
    else if (left !== null && left > 0 && o.status === 'done') out.push({ orderId: o.id, code: 'done-debt', text: `№${o.no}: здано, але винні ${left} грн` });
    else if (left === null && paid > 0) out.push({ orderId: o.id, code: 'no-deal', text: `№${o.no}: є оплата ${paid} грн, а договір не зафіксовано` });
  }
  return out;
}

const WAYS = PAY_WAYS.map(w => w[0]) as string[], KINDS = EXPENSE_KINDS.map(k => k[0]) as string[];
const okSum = (x: unknown) => typeof x === 'number' && isFinite(x) && x > 0;
/** Перевірка грошових даних резервної копії; '' — усе гаразд або їх немає (стара копія). */
export function moneyDataErr(v: { payments?: unknown; expenses?: unknown; money?: unknown }): string {
  if (v.payments !== undefined && (!Array.isArray(v.payments) || !v.payments.every((p: any) => p && typeof p.id === 'string' && typeof p.orderId === 'string' && isDay(p.at) && okSum(p.sum) && (p.way === undefined || WAYS.includes(p.way))))) return 'Копія пошкоджена: оплати';
  if (v.expenses !== undefined && (!Array.isArray(v.expenses) || !v.expenses.every((e: any) => e && typeof e.id === 'string' && isDay(e.at) && okSum(e.sum) && KINDS.includes(e.kind)))) return 'Копія пошкоджена: витрати';
  const r = (v.money as any)?.taxRate; if (v.money !== undefined && (typeof v.money !== 'object' || (r !== null && r !== undefined && !(typeof r === 'number' && r >= 0 && r <= 100)))) return 'Копія пошкоджена: ставка податку має бути від 0 до 100 %';
  return '';
}
