import type { Db } from './types'; import { uid } from './types';
const now = () => new Date().toISOString();
/** Виділені вироби — в нове замовлення того самого клієнта. */
export function split(db: Db, orderId: string, ids: string[]): Db {
  const o = db.orders.find(x => x.id === orderId)!, take = o.itemIds.filter(i => ids.includes(i)); if (!take.length || take.length === o.itemIds.length) return db;
  const n = { ...o, id: uid(), no: db.nextNo, title: `${o.title}, частина`, itemIds: take, created: now(), log: [{ at: now(), text: `Виділено із замовлення №${o.no}` }] };
  return { ...db, nextNo: db.nextNo + 1, orders: [...db.orders.map(x => x.id === o.id ? { ...x, itemIds: x.itemIds.filter(i => !take.includes(i)), log: [...x.log, { at: now(), text: `${take.length} вироб. перенесено в №${n.no}` }] } : x), n] };
}
/** Друге замовлення вливається в перше. Лише того самого клієнта. */
export function merge(db: Db, intoId: string, fromId: string): Db {
  const a = db.orders.find(x => x.id === intoId)!, b = db.orders.find(x => x.id === fromId)!; if (a === b || a.clientId !== b.clientId) return db;
  return { ...db, orders: db.orders.filter(x => x.id !== b.id).map(x => x.id === a.id ? { ...x, itemIds: [...x.itemIds, ...b.itemIds], log: [...x.log, ...b.log, { at: now(), text: `Об'єднано із замовленням №${b.no}` }] } : x) };
}
