import { useSyncExternalStore } from 'react'; import type { Db, Item } from './domain/types'; import { uid } from './domain/types'; import { SEED } from './domain/catalog'; import { newItem } from './domain/calc';
const now = () => new Date().toISOString();
const snap = (i: Item) => { const { history, pos, photos, printed, rev, ...s } = i; void history; void pos; void photos; void printed; void rev; return JSON.stringify(s) };
export const start = (i: Item): Item => ({ ...i, history: [{ rev: i.rev, text: 'Створено', at: now(), snap: snap(i) }], pos: 0 });
function demo(): Db { const i = start(newItem('shafa', 1)), c = { id: uid(), name: 'Приклад клієнта', phone: '', address: 'Ужгород', source: 'Інше', note: 'Можна видалити' }; return { clients: [c], orders: [{ id: uid(), no: 1, clientId: c.id, title: 'Шафа у спальню', status: 'design', created: now(), due: '', note: '', itemIds: [i.id], log: [{ at: now(), text: 'Створено' }] }], items: [i], catalog: SEED, nextNo: 2 } }
let db: Db = demo(), ready = false, saveErr = ''; const subs = new Set<() => void>(), ping = () => subs.forEach(f => f());
let idb: Promise<IDBDatabase> | null = null; const open = () => idb ||= new Promise((ok, no) => { const q = indexedDB.open('maisternia', 1); q.onupgradeneeded = () => q.result.createObjectStore('kv'); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error) });
const kv = async (m: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest) => { const d = await open(); return new Promise<any>((ok, no) => { const q = f(d.transaction('kv', m).objectStore('kv')); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error) }) };
/** Свіжі дані ВіЯру не затирають власні товари й правки (own). */
const withSeed = (d: Db): Db => { const own = new Map(d.catalog.map(c => [c.id, c])); return { ...d, catalog: [...SEED.map(s => own.get(s.id)?.own ? own.get(s.id)! : s), ...d.catalog.filter(c => !SEED.some(s => s.id === c.id))] } };
export async function load() { try { const v = await kv('readonly', s => s.get('db')); if (v?.orders) db = withSeed(v) } catch { saveErr = 'Браузер не дає зберігати дані. Користуйтесь файлом резервної копії.' } ready = true; ping() }
let t: ReturnType<typeof setTimeout>; const persist = () => { clearTimeout(t); t = setTimeout(() => kv('readwrite', s => s.put(db, 'db')).then(() => { if (saveErr) { saveErr = ''; ping() } }, () => { saveErr = 'Не вдалося зберегти зміни. Завантажте резервну копію.'; ping() }), 250) };
export const setDb = (f: (d: Db) => Db) => { const n = f(db); if (n === db) return; db = n; persist(); ping() };
export const getDb = () => db; export const restore = (text: string) => { const v = JSON.parse(text); if (!Array.isArray(v.orders) || !Array.isArray(v.items) || !Array.isArray(v.clients) || !Array.isArray(v.catalog)) throw new Error('Це не резервна копія'); setDb(() => withSeed(v)) };
export const useDb = () => useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f) }, () => db); export const useReady = () => useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f) }, () => ready ? saveErr || 'ok' : '');
const put = (i: Item) => setDb(d => ({ ...d, items: d.items.map(x => x.id === i.id ? i : x) }));
export function edit(i: Item, text: string) { const cur = db.items.find(x => x.id === i.id)!; if (snap(cur) === snap(i)) { if (cur !== i) put({ ...i, history: cur.history, pos: cur.pos, rev: cur.rev }); return } const rev = cur.rev + 1, h = [...cur.history.slice(0, cur.pos + 1), { rev, text, at: now(), snap: snap(i) }].slice(-60); put({ ...i, rev, history: h, pos: h.length - 1 }) }
export function go(i: Item, pos: number) { const h = i.history[pos]; if (h) put({ ...i, ...JSON.parse(h.snap), rev: i.rev + 1, pos }) }
export const current = (id: string) => db.items.find(x => x.id === id);
export const quiet = (i: Item) => put(i);
