import type { ModelRef } from './model3d';
export type Status = 'lead' | 'measure' | 'design' | 'offer' | 'agreed' | 'production' | 'assembly' | 'done' | 'lost';
export const STATUSES: [Status, string][] = [['lead', 'Заявка'], ['measure', 'Замір'], ['design', 'Проєкт'], ['offer', 'Пропозиція'], ['agreed', 'Погоджено'], ['production', 'Виробництво'], ['assembly', 'Збирання'], ['done', 'Здано'], ['lost', 'Відмова']];
export interface Client { id: string; name: string; phone: string; address: string; source: string; note: string }
export interface Order { id: string; no: number; clientId: string; title: string; status: Status; created: string; due: string; note: string; itemIds: string[]; /** умови пропозиції: заповнює майстер, порожнє не друкується */ offer?: { firm: string; days: string; prepay: string; until: string; note: string }; /** договір: фіксується при «Погоджено», далі не змінюється */ deal?: Deal; log: { at: string; text: string }[] }
export interface CustomSection { shelves: { h: number; fixed: boolean }[]; rails: number[]; drawers: { z: number; n: number } | null }
export interface Led { preset: string; voltage: number; switch?: string }
export interface Sliding { system: string; n?: number; fill?: string[]; front?: string; kitPrice?: number }
export interface Config {
  nW: number; nH: number; nD: number; nS: number; secs: string[]; custom?: Record<string, CustomSection>;
  doors: string; open: 'push' | 'handle'; hinge?: string; toFloor: boolean; sidesF: boolean; base: string; topF: number;
  lvl: string; coef: number; asm: number; usd: number; pH: number; wallType?: string; ceilingType?: string; backGap?: number; sideFill?: { l: number; r: number }; skirting?: { h: number; d: number; sides: boolean }; extWall?: boolean; vent?: boolean; router?: { sec: number }; top?: string; cabH?: number; prefab?: string; rail?: string; doorPos?: string; doorFill?: string[]; led?: Led; sliding?: Sliding; useStock?: boolean; floor?: number; [k: string]: unknown
}
export interface CatalogItem {
  id: string; kind: 'board' | 'fill' | 'handle' | 'hinge' | 'push' | 'slide' | 'other'; sub: string; name: string; brand: string; code: string; url: string; price: number | null; checked: string;
  thickness?: number; sheet?: [number, number]; color?: string; grain?: boolean;
  /** потрібна внутрішня ширина секції, мм */ fit?: [number, number]; size?: { w?: number; h?: number; d?: number }; cc?: number; needs?: string; hingeId?: string; own?: boolean;
  /** видалений власником (базовий чи з ВіЯру — лише схований) */ hidden?: boolean; /** попередні ціни: at — дата, коли ціну бачили */ hist?: { at: string; price: number }[]; /** зібрано скрейпером */ src?: 'viyar'; unit?: string; images?: string[]; pdfs?: string[]; attrs?: Record<string, string>; /** паспорт і модель виробника, src/domain/model3d.ts */ model?: ModelRef
}
export interface Extra { id: string; itemId: string; section: number; qty: number; y: number; /** відступ від лівої стінки секції; без нього — посередині */ x?: number; /** боковина, до якої кріпиться */ side?: 'L' | 'R'; /** зсув углиб від типового місця, мм */ z?: number; /** поворот навколо вертикалі, 0/90/180/270 */ rot?: number; /** розмір, виміряний майстром, коли в каталозі його немає або він інший */ size?: { w: number; h: number; d: number } }
export interface WallPoint { h: number; left: number | null; right: number | null }
export interface Measure { walls: WallPoint[]; heights: (number | null)[]; depths: (number | null)[]; gap: number; sockets: { x: number; y: number; w: number; h: number; d: number; type: string }[] }
export interface Photo { id: string; name: string; data: string }
export interface Item {
  id: string; type: string; code: string; name: string; config: Config; body: string; front: string; handle: { itemId: string | null; type: string; cc: number };
  pushId?: string; slideId?: string; extras: Extra[]; drillBy: 'viyar' | 'self'; articlesOk: boolean; label: { w: number; h: number }; measure: Measure; photos: Photo[];
  rev: number; printed: Record<string, number>; history: { rev: number; text: string; at: string; snap: string }[]; pos: number
}
/** Залишок плити на складі майстерні. */
export interface Rem { id: string; board: string; L: number; W: number; qty: number; from: string; date: string }
/** Сума договору на дату погодження, грн. asm — частина за збирання, cost — собівартість. */
export interface Deal { sum: number; asm: number; cost: number; at: string }
export type PayWay = 'cash' | 'card' | 'account';
export const PAY_WAYS: [PayWay, string][] = [['cash', 'Готівка'], ['card', 'Картка'], ['account', 'Рахунок ФОП']];
/** Оплата клієнта. at — YYYY-MM-DD; sum завжди > 0, back — повернення клієнту. */
export interface Payment { id: string; orderId: string; at: string; sum: number; way: PayWay; note: string; back?: boolean }
export type ExpenseKind = 'viyar' | 'hardware' | 'delivery' | 'rent' | 'tools' | 'salary' | 'tax' | 'other';
export const EXPENSE_KINDS: [ExpenseKind, string][] = [['viyar', 'Матеріали ВіЯр'], ['hardware', 'Фурнітура'], ['delivery', 'Доставка'], ['rent', 'Оренда'], ['tools', 'Інструмент'], ['salary', 'Зарплата'], ['tax', 'Податки'], ['other', 'Інше']];
/** Витрата майстерні; orderId — якщо на конкретне замовлення. ref — номер рахунку чи посилання. */
export interface Expense { id: string; at: string; sum: number; kind: ExpenseKind; orderId?: string; ref: string; note: string }
/** taxRate — відсоток від доходу, вводить власник; null — податок не рахуємо. */
export interface MoneySettings { taxRate: number | null }
export interface Db { stock?: Rem[]; payments?: Payment[]; expenses?: Expense[]; money?: MoneySettings; clients: Client[]; orders: Order[]; items: Item[]; catalog: CatalogItem[]; nextNo: number }
export const uid = () => Math.random().toString(36).slice(2, 9);
