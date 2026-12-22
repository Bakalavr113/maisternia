import { describe, expect, it } from 'vitest';
import type { Db, Order } from '../domain/types';
import { balance, checkExpense, checkPayment, debts, dealOf, drift, issues, moneyDataErr, month, orderMoney, paidFor, withDeal } from '../domain/money';

const ord = (id: string, status: Order['status'], deal?: Order['deal']): Order => ({ id, no: 1, clientId: 'c', title: 'Шафа', status, created: '2026-12-01T10:00:00Z', due: '', note: '', itemIds: [], log: [], ...(deal ? { deal } : {}) });
const base = (p: Partial<Db> = {}): Db => ({ clients: [], orders: [], items: [], catalog: [], nextNo: 1, ...p });

describe('договір', () => {
  it('сума з виробів, округлена до копійок', () => {
    expect(dealOf([{ price: 0.1, asm: 120, cost: 555.55 }, { price: 0.2, asm: 60, cost: 277.7 }], '2026-12-05')).toEqual({ sum: 0.3, asm: 180, cost: 833.25, at: '2026-12-05' });
  });
  it('фіксується один раз, повторне погодження не переписує', () => {
    const o = withDeal(ord('a', 'agreed'), { sum: 100, asm: 10, cost: 50, at: '2026-12-01' });
    expect(withDeal(o, { sum: 999, asm: 1, cost: 1, at: '2026-12-09' }).deal!.sum).toBe(100);
  });
  it('різниця проєкту й договору', () => {
    expect(drift({ sum: 1000, asm: 0, cost: 0, at: '' }, 1100.4)).toBe(100.4);
    expect(drift(undefined, 1100)).toBeNull();
  });
});

describe('оплати й борги', () => {
  const db = base({
    orders: [ord('a', 'production', { sum: 20000, asm: 2000, cost: 9000, at: '2026-12-01' }), ord('b', 'done', { sum: 5000, asm: 0, cost: 2000, at: '2026-11-20' }), ord('c', 'lead')],
    payments: [{ id: 'p1', orderId: 'a', at: '2026-12-02', sum: 10000, way: 'card', note: 'передоплата' }, { id: 'p2', orderId: 'b', at: '2026-11-21', sum: 5000, way: 'cash', note: '' }],
    expenses: [{ id: 'e1', at: '2026-12-03', sum: 9500, kind: 'viyar', orderId: 'a', ref: 'рах. 123', note: '' }, { id: 'e2', at: '2026-12-10', sum: 3000, kind: 'rent', ref: '', note: '' }],
  });
  it('сплачено й залишок', () => {
    expect(paidFor(db, 'a')).toBe(10000);
    expect(balance(db, db.orders[0])).toBe(10000);
    expect(balance(db, db.orders[2])).toBeNull();
  });
  it('борги — лише замовлення з договором і залишком', () => {
    expect(debts(db).map(d => [d.order.id, d.left])).toEqual([['a', 10000]]);
  });
  it('гроші замовлення: отримано, витрачено, очікуваний і фактичний прибуток', () => {
    expect(orderMoney(db, db.orders[0])).toEqual({ deal: 20000, paid: 10000, left: 10000, spent: 9500, cost: 9000, profit: 500, planned: 9000 });
    // як «Лишається» в Excel: договір − собівартість − збирання
  });
  it('старі дані без оплат і витрат не ламаються', () => {
    const old = base({ orders: [ord('a', 'agreed', { sum: 100, asm: 0, cost: 0, at: '' })] });
    expect(paidFor(old, 'a')).toBe(0);
    expect(month(old, '2026-12').income).toBe(0);
  });
});

describe('місяць', () => {
  const db = base({
    orders: [ord('a', 'production', { sum: 20000, asm: 0, cost: 0, at: '' })],
    payments: [{ id: 'p1', orderId: 'a', at: '2026-12-02', sum: 10000, way: 'card', note: '' }, { id: 'p0', orderId: 'a', at: '2026-11-30', sum: 1000, way: 'cash', note: '' }],
    expenses: [{ id: 'e1', at: '2026-12-03', sum: 4000, kind: 'viyar', orderId: 'a', ref: '', note: '' }, { id: 'e2', at: '2026-12-10', sum: 1000, kind: 'rent', ref: '', note: '' }, { id: 'e3', at: '2026-12-20', sum: 200, kind: 'tax', ref: '', note: '' }],
  });
  it('без ставки податок невідомий', () => {
    const m = month(db, '2026-12');
    expect(m).toMatchObject({ income: 10000, spent: 5200, tax: null, taxLeft: null, net: 4800 });
    expect(m.byKind).toEqual({ viyar: 4000, rent: 1000, tax: 200 });
  });
  it('зі ставкою власника: відкласти податок мінус уже сплачений', () => {
    const m = month({ ...db, money: { taxRate: 5 } }, '2026-12');
    expect(m).toMatchObject({ tax: 500, taxLeft: 300, net: 4500 });
  });
});

describe('перевірки', () => {
  it('нова оплата', () => {
    const db = base({ orders: [ord('a', 'agreed')] });
    expect(checkPayment(db, { orderId: 'a', at: '2026-12-01', sum: 100 })).toBe('');
    expect(checkPayment(db, { orderId: 'a', at: '2026-12-01', sum: 0 })).toMatch(/більше 0/);
    expect(checkPayment(db, { orderId: 'x', at: '2026-12-01', sum: 5 })).toMatch(/замовлення/);
    expect(checkPayment(db, { orderId: 'a', at: '1.12.2026', sum: 5 })).toMatch(/дата/);
    expect(checkPayment(db, { orderId: 'a', at: '2026-02-30', sum: 5 })).toMatch(/дата/);
  });
  it('нова витрата', () => {
    const db = base();
    expect(checkExpense(db, { at: '2026-12-01', sum: 50, kind: 'tools' })).toBe('');
    expect(checkExpense(db, { at: '2026-12-01', sum: -1, kind: 'tools' })).toMatch(/більше 0/);
    expect(checkExpense(db, { at: '2026-12-01', sum: 5, kind: 'tools', orderId: 'x' })).toMatch(/замовлення/);
  });
  it('переплата, борг після здачі, оплата без договору', () => {
    const db = base({
      orders: [ord('a', 'production', { sum: 100, asm: 0, cost: 0, at: '' }), ord('b', 'done', { sum: 100, asm: 0, cost: 0, at: '' }), ord('c', 'measure')],
      payments: [{ id: '1', orderId: 'a', at: '2026-12-01', sum: 150, way: 'cash', note: '' }, { id: '2', orderId: 'b', at: '2026-12-01', sum: 40, way: 'cash', note: '' }, { id: '3', orderId: 'c', at: '2026-12-01', sum: 10, way: 'cash', note: '' }],
    });
    expect(issues(db).map(i => [i.orderId, i.code])).toEqual([['a', 'overpaid'], ['b', 'done-debt'], ['c', 'no-deal']]);
  });
  it('повернення закриває переплату й зменшує надходження місяця', () => {
    const db = base({
      orders: [ord('a', 'production', { sum: 100, asm: 0, cost: 0, at: '' })],
      payments: [{ id: '1', orderId: 'a', at: '2026-12-01', sum: 150, way: 'cash', note: '' }, { id: '2', orderId: 'a', at: '2026-12-05', sum: 50, way: 'cash', note: 'зайве', back: true }],
    });
    expect(paidFor(db, 'a')).toBe(100);
    expect(issues(db)).toEqual([]);
    expect(month(db, '2026-12').income).toBe(100);
  });
  it('місяць лише у форматі YYYY-MM', () => {
    expect(() => month(base(), '12.2026')).toThrow(/місяць/);
  });
  it('бита резервна копія й ставка податку', () => {
    expect(moneyDataErr({})).toBe('');
    expect(moneyDataErr({ payments: [], expenses: [], money: { taxRate: 5 } })).toBe('');
    expect(moneyDataErr({ payments: {} })).toMatch(/оплат/);
    expect(moneyDataErr({ payments: [{ id: '1', orderId: 'a', at: '2026-12-01', sum: '5' }] })).toMatch(/оплат/);
    expect(moneyDataErr({ expenses: [{ id: '1', at: '2026-12-01', sum: 5, kind: 'щось' }] })).toMatch(/витрат/);
    expect(moneyDataErr({ money: { taxRate: 120 } })).toMatch(/ставк/);
    expect(moneyDataErr({ money: { taxRate: null } })).toBe('');
  });
});
