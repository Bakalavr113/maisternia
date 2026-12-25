// Єдиний список отворів і пакетів: з нього беруть дані 3D, присадка, гайд, наклейки й експорт.
import type { MountCard } from './mount'; import { systems } from '../engine/engine.gen.js';
export type Face = 'left' | 'right' | 'top' | 'bottom' | 'back' | 'front' | 'end0' | 'end1' | 'face';
export interface Hole { id: string; kind: string; u: number; v: number; dia: number | null; depth: number | null; through: boolean; face: Face; place: 'factory' | 'site'; edge: boolean; shared?: boolean; note?: string }
/** Виріз у плиті: u, v — кут або центр уздовж довжини й ширини; h — розмір уздовж u, w — уздовж v. */
export interface Cut { u: number; v: number; w: number; h: number; type: string; what: string; hand: boolean }
export interface DrillPiece { key: string; code: string; codes: string[]; name: string; qty: number; L: number; W: number; uName: string; vName: string; holes: Hole[]; cuts?: Cut[] }
export interface PackLine { name: string; qty: number }
export interface Pack { id: string; step: number; title: string; lines: PackLine[]; loose: boolean }
export const KIND: Record<string, { name: string; dia: number | null; depth: number | null; through: boolean; place: 'factory' | 'site'; color: string; src: string }> = {
  c7: { name: 'Конфірмат, площина', dia: 7, depth: null, through: true, place: 'factory', color: '#d2232a', src: 'конфірмат 7×50' },
  c5: { name: 'Конфірмат, торець', dia: 5, depth: 35, through: false, place: 'factory', color: '#d2232a', src: 'конфірмат 7×50' },
  plate: { name: 'Планка завіси', dia: 5, depth: 12, through: false, place: 'factory', color: '#0a62b0', src: 'завіса' },
  cup: { name: 'Чашка завіси', dia: 35, depth: 12, through: false, place: 'factory', color: '#0a62b0', src: 'завіса' },
  pin: { name: 'Полицетримач', dia: 5, depth: 12, through: false, place: 'factory', color: '#1c8a43', src: 'полицетримач Ø5' },
  tie: { name: 'Стяжка корпусів', dia: 5, depth: null, through: true, place: 'factory', color: '#7a3fb0', src: 'Hettich VHS 79660' },
  handle: { name: 'Ручка', dia: 5, depth: null, through: true, place: 'factory', color: '#b35a00', src: 'ручка' },
  rail: { name: 'Тримач штанги', dia: null, depth: null, through: false, place: 'site', color: '#555', src: 'за тримачем' },
  slide: { name: 'Напрямна шухляди', dia: null, depth: null, through: false, place: 'site', color: '#a07800', src: 'за шаблоном напрямної' },
  mount: { name: 'Кріплення товару', dia: null, depth: null, through: false, place: 'site', color: '#0b7285', src: 'за карткою монтажу' },
  led: { name: 'Кабель LED', dia: 10, depth: null, through: true, place: 'site', color: '#b88600', src: 'кабель LED' },
  sensor: { name: 'Датчик LED, передній торець', dia: 10, depth: 25, through: false, place: 'site', color: '#b88600', src: 'ІЧ-датчик' },
  // REKORD Tech H100 (Italiana Ferramenta, лист Rekord Tech): торець Ø12×110, ключ S4 через Ø6–Ø8 зсередини
  rek12: { name: 'Опора REKORD, торець', dia: 12, depth: 110, through: false, place: 'factory', color: '#5c636a', src: 'REKORD Tech H100' },
  rekKey: { name: 'Отвір під ключ REKORD', dia: 8, depth: 9 /* до осі каналу Ø12 посередині плити 18 мм */, through: false, place: 'factory', color: '#5c636a', src: 'REKORD Tech H100' },
  push: { name: 'TIP-ON', dia: null, depth: null, through: false, place: 'site', color: '#c0398b', src: 'за шаблоном виробника' },
};
const near = (a: number, b: number) => Math.abs(a - b) < .6;
/** З якого боку плити отвір. Рушій дає лише координати, тож бік відновлюємо за полицями, дверима й штангами секції. */
function sideOf(r: any, code: string, h: any[], base: number, used: Set<string>): Face {
  const g = r.geometry, [kind, u, v] = h, m = code.match(/^(БЛ|БП|ПР)(\d*)$/); if (!m) return 'face';
  const n = +(m[2] || 1), md = g.modules, L = m[1] === 'ПР' ? n - 1 : m[1] === 'БП' ? md[n - 1].last : null, R = m[1] === 'ПР' ? n : m[1] === 'БЛ' ? md[n - 1].first : null;
  if (L == null) return 'right'; if (R == null) return 'left'; // зовнішні стінки: лише внутрішній бік
  if (kind === 'c7' || kind === 'tie') return 'face';
  const hit = (k: number, left: boolean) => {
    const s = r.sections[k], dz = s.drawer_zone;
    if (kind === 'pin') return s.shelves.some((q: any) => !q.fixed && [-32, 0, 32].some(z => near(q.y - 8 - base + z, u)));
    if (kind === 'rail') return s.rails.some((y: number) => near(y + 12.5 - base, u));
    if (kind === 'plate') return r.doors.some((d: any) => d.i === k && d.left === left && d.hinges_y.some((y: number) => [-16, 16].some(z => near(y - base + z, u))));
    if (kind === 'push') return r.doors.some((d: any) => d.i === k && d.left !== left && d.push && near(d.push.y - base, u));
    return !!dz;
  };
  // секція праворуч бачить праву грань перегородки, і ця перегородка для неї ліва
  const right = hit(R, true), left = hit(L, false), key = [kind, u.toFixed(1), v.toFixed(1)].join();
  if (right && left) { if (used.has(key)) return 'right'; used.add(key); return 'left' }
  return right ? 'right' : left ? 'left' : 'face';
}
export function drill(r: any, handle: { type: string; cc: number } | null): { pieces: DrillPiece[]; errors: string[]; warnings: string[] } {
  const warnings: string[] = [], errors: string[] = [], labels = r.labels as any[], fixed = labels.filter(l => /^С\d+-/.test(l.code) && r.boxes.some((b: any) => b.code === l.code && b.name === 'Полиця')).map(l => l.code as string);
  const fixedOf = (first: boolean) => fixed.filter(c => { const k = +c.match(/^С(\d+)/)![1] - 1, b = r.boxes.find((q: any) => q.code === c), s = r.sections[k].shelves.find((q: any) => near(q.y, b.y)); return s && s.fixed && r.geometry.modules.some((m: any) => m.first === k) === first });
  const pieces: DrillPiece[] = r.drill.map((p: any, i: number) => {
    const sec = (p.name.match(/секція (\d+)/) || [])[1], first = /перша секція|секція 1$|секція 1,/.test(p.name);
    const codes = p.code ? [p.code] : /^Нерухома/.test(p.name) ? fixedOf(first) : labels.map(l => l.code).filter((c: string) => /^Проставка/.test(p.name) ? c.startsWith(`С${sec}-ПС`) : /бік/.test(p.name) ? new RegExp(`^С${sec}-Ш\\d+-Б$`).test(c) : /перед/.test(p.name) ? new RegExp(`^С${sec}-Ш\\d+-ПЗ$`).test(c) : false);
    const box = r.boxes.find((b: any) => b.code === p.code), base = box ? box.y : 0, used = new Set<string>(), key = p.code || codes[0] || 'Д' + i;
    let n = 0; const mk = (h: any[], edge: boolean): Hole => {
      const kd = edge ? (typeof h[2] === 'string' ? h[2] : 'c5') : h[0], K = KIND[kd] || KIND.c7, u = edge ? h[0] : h[1], v = edge ? h[1] : h[2];
      const face: Face = edge ? (u < p.L / 2 ? 'end0' : 'end1') : /^ДХ/.test(p.code || '') ? 'bottom' : /^ДН/.test(p.code || '') ? 'top' : /^Ф\d/.test(p.code || '') ? (kd === 'handle' ? 'front' : 'back') : sideOf(r, p.code || '', h, base, used);
      return { id: `${key}-${String(++n).padStart(2, '0')}`, kind: kd, u, v, dia: K.dia, depth: K.depth, through: K.through, face, place: K.place, edge };
    };
    const holes = [...p.holes.map((h: any[]) => mk(h, false)), ...p.edge_holes.map((h: any[]) => mk(h, true))];
    const door = /^Ф(\d+)$/.exec(p.code || '');
    if (door && handle) { const d = r.doors.find((q: any) => q.i === +door[1] - 1), q = systems.handleHoles({ type: handle.type, cc: handle.cc }, 'tall_up', p.W, p.L, d.left ? 'L' : 'R', d.y); if (q.err) errors.push(`${p.code}: ${q.err}`); for (const h of q.holes) holes.push(mk(h, false)) }
    return { key, code: p.code || codes.join(', '), codes, name: p.name.replace(/ \((вигляд|чашки).*?\)/, ''), qty: p.qty, L: p.L, W: p.W, uName: door || /Боковина|Перегородка|Проставка/.test(p.name) ? 'від низу' : 'від лівого торця', vName: door ? 'від лівого краю' : /Шухляда|Царга/.test(p.name) ? 'від низу' : 'від переднього краю', holes };
  });
  // LED: ті самі отвори, що в кроках гайда, але на карті даху
  for (const h of r.led?.holes || []) { const m = /^Дах\D*(\d*)/.exec(h.panel || ''); if (!m) continue; const b = r.boxes.find((q: any) => /^ДХ/.test(q.code) && h.x >= q.x && h.x <= q.x + q.w), p = b && pieces.find(q => q.codes.includes(b.code)); if (!p) { errors.push(`LED: для отвору на ${h.x} мм немає даху`); continue } const sen = h.face === 'edge', n = p.holes.length + 1; p.holes.push({ id: `${p.code}-L${n}`, kind: sen ? 'sensor' : 'led', u: Math.round((h.x - b.x) * 10) / 10, v: sen ? 0 : p.W - 40, dia: h.d, depth: sen ? h.depth : null, through: !sen, face: sen ? 'front' : 'face', place: 'site', edge: false, note: h.what }) }
  // вирізи: розетки, вентиляція, роутер, плінтус. Деталь без отворів теж отримує карту
  for (const z of r.cuts || []) { let p = pieces.find(q => q.codes.includes(z.code)); const l = labels.find(q => q.code === z.code); if (!l) continue; if (!p || p.codes.length > 1) { const q0: DrillPiece = { key: z.code + (p ? '-виріз' : ''), code: z.code, codes: [z.code], name: l.name, qty: 1, L: l.L, W: l.W, uName: /^ЗС/.test(z.code) ? 'від низу' : 'від лівого торця', vName: /^ЗС/.test(z.code) ? 'від лівого краю' : /^ЦК/.test(z.code) ? 'від низу' : 'від переднього краю', holes: p ? p.holes.map(h => ({ ...h, id: h.id.replace(p!.key, z.code) })) : [] }; if (p) { p.codes = p.codes.filter(c => c !== z.code); p.code = p.code.split(', ').filter(c => c !== z.code).join(', '); p.qty = Math.max(1, p.qty - 1) } pieces.push(q0); p = q0 } (p.cuts ||= []).push({ u: z.u, v: z.v == null ? p.W - z.w : z.v, w: z.w, h: z.h, type: z.type, what: z.what, hand: !!z.hand }) }
  // полиці сусідніх секцій на одній висоті: 12+12 мм у плиті 18 мм не стають, тож це один наскрізний отвір на обидва полицетримачі
  for (const p of pieces) { let n = 0; for (let i = 0; i < p.holes.length; i++) { const a = p.holes[i]; if (a.kind !== 'pin') continue; const j = p.holes.findIndex((b, k) => k > i && b.kind === 'pin' && Math.hypot(a.u - b.u, a.v - b.v) < .1 && b.face !== a.face); if (j > 0) { p.holes.splice(j, 1); Object.assign(a, { through: true, depth: null, shared: true, face: 'face' }); n++ } } if (n) warnings.push(`${p.code}: ${n} отворів Ø5 під полицетримачі наскрізні, бо полиці по обидва боки на одній висоті. Штир полицетримача має бути до 8 мм.`) }
  for (const p of pieces) for (const h of p.holes) {
    const t = `${p.code}, отвір ${h.id}`;
    if (h.u < -.1 || h.v < -.1 || h.u > p.L + .1 || h.v > p.W + .1) errors.push(`${t}: поза плитою`);
    if (h.kind !== 'push' && h.kind !== 'cup' && h.kind !== 'sensor' && !h.edge && h.dia && (h.v < 8 || h.v > p.W - 8 || h.u < 8 || h.u > p.L - 8)) errors.push(`${t}: ближче 8 мм до краю`);
    if (h.kind === 'cup' && (Math.min(h.v, p.W - h.v) < 20.4)) errors.push(`${t}: чашка виходить за край`);
  }
  // перетин отворів на одній плиті
  for (const p of pieces) { const H = p.holes.filter(h => !h.edge && h.dia && h.kind !== 'sensor'); for (let i = 0; i < H.length; i++) for (let j = i + 1; j < H.length; j++) { const a = H[i], b = H[j]; if (a.face !== b.face && a.face !== 'face' && b.face !== 'face' && (a.depth || 99) + (b.depth || 99) < 18) continue; const d = Math.hypot(a.u - b.u, a.v - b.v); if (d < .1 && a.kind === b.kind) { if (a.face !== b.face && !a.through) errors.push(`${p.code}: отвори ${a.id} і ${b.id} з двох боків навпроти, разом ${(a.depth || 0) + (b.depth || 0)} мм у плиті 18 мм`); continue } if (d < (a.dia! + b.dia!) / 2 + 1) errors.push(`${p.code}: отвори ${a.id} (${KIND[a.kind].name.toLowerCase()}) і ${b.id} (${KIND[b.kind].name.toLowerCase()}) перетинаються${a.kind === 'pin' && b.kind === 'pin' ? ': полиці сусідніх секцій різняться на кілька міліметрів, вирівняйте їх або розведіть щонайменше на 10 мм' : ''}`) } }
  // отвір у площині проти конфірмата, що йде з торця посередині товщини: між стінками має лишитись 3 мм
  for (const p of pieces) for (const e of p.holes.filter(h => h.edge)) for (const h of p.holes) { if (h.edge || !h.dia || h.kind === 'sensor' || (h.kind === 'rekKey' && e.kind === 'rek12') || (!h.through && (h.depth || 0) <= 6)) continue; const deep = e.u < p.L / 2 ? h.u - h.dia / 2 : p.L - h.u - h.dia / 2; if (deep < (e.depth || 35) + 1 && Math.abs(h.v - e.v) < h.dia / 2 + (e.kind === 'rek12' ? 6 : 3.5) + 3) errors.push(`${p.code}: отвір ${h.id} (${KIND[h.kind].name.toLowerCase()}) зачіпає ${e.kind === 'rek12' ? 'канал опори REKORD' : 'конфірмат'} ${e.id} у торці`) }
  return { pieces, errors: [...new Set(errors)], warnings };
}
/** Точки кріплення товару з картки → отвори на потрібній боковині чи перегородці. */
export function mountHoles(r: any, pieces: DrillPiece[], card: MountCard, k: number, side: 'L' | 'R', tag: string): { code: string; errors: string[] } {
  const g = r.geometry, m = g.modules.findIndex((q: any) => k >= q.first && k <= q.last), md = g.modules[m], many = g.modules.length > 1 ? String(m + 1) : '', code = side === 'L' ? (k === md.first ? 'БЛ' + many : 'ПР' + k) : k === md.last ? 'БП' + many : 'ПР' + (k + 1), p = pieces.find(q => q.codes.includes(code)), b = r.boxes.find((q: any) => q.code === code), errors: string[] = []; if (!p || !b) return { code, errors: ['не знайшов боковину для кріплення'] };
  let n = 0; for (const t of card.parts) for (const a of (side === 'L' && t.absLeft) || t.abs || []) { const u = Math.round((a.floor - b.y) * 10) / 10, v = a.front; if (u < 5 || u > p.L - 5 || v > p.W - 5) { errors.push(`точка ${a.floor} мм від підлоги поза деталлю ${code}`); continue } const face: Face = side === 'L' ? 'right' : 'left', c = p.holes.find(h => !h.edge && h.place === 'factory' && (h.face === face || h.through) && Math.hypot(h.u - u, h.v - v) < (h.dia || 5) / 2 + 5); if (c) errors.push(`точка на ${Math.round(u)} мм деталі ${code} збігається з отвором ${c.id}`); p.holes.push({ id: `${code}-${tag}${++n}`, kind: 'mount', u, v, dia: null, depth: null, through: false, face, place: 'site', edge: false }) } return { code, errors };
}
/** LED: рушій у кроках пише метри, а купують котушки й хлисти. Показуємо те, що справді лежить у пакеті. */
const ledItems = (r: any, s: any): PackLine[] | null => { if (!/^LED:/.test(s.title) || !r.led_items?.length) return null; const el = (n: string) => /^(Блок живлення|Розподільник)|датчик|вимикач|кнопка|контролер|Радіопульт/i.test(n), L = r.led_items.map((x: any) => ({ name: x.name, qty: x.qty })), sum = (A: PackLine[]) => [...A.reduce((m, x) => m.set(x.name, (m.get(x.name) || 0) + x.qty), new Map<string, number>())].map(([name, qty]) => ({ name, qty })); return /профілі/.test(s.title) ? sum(L.filter((x: PackLine) => !el(x.name))) : /блок/.test(s.title) ? sum(L.filter((x: PackLine) => el(x.name))) : [] };
export interface GuideStep { n: number; title: string; parts: string[]; actions: string[]; check: string; items: PackLine[]; pack: string | null; stage: string | null; card?: MountCard }
const LOOSE = /^(Штанга$|Напрямн|Прасувальна|Гардеробний ліфт|Висувна|Кошик|Комплект|Ніжка|Полиця|Поличка|Полички|Органайзер|Вішалки|Вкладка|Обмежувач|Мікроліфт|Прасувальна|Амортизатор|К-т|Механізм|Труба|Ручка)/;
const keyOf = (n: string) => /^Полицетримач/.test(n) ? 'Полицетримач' : /^Напрямні кулькові/.test(n) ? 'Напрямні кулькові' : /^(Push|TIP)/.test(n) ? 'TIP-ON' : /^Петля/.test(n) ? n.split(' ').slice(0, 2).join(' ') : /^Ручка/.test(n) ? 'Ручка' : /^Гардеробний ліфт/.test(n) ? 'Ліфт' : /^Прасувальна/.test(n) ? 'Дошка' : /^Кошик для білизни VIBO/.test(n) ? 'Кошик VIBO' : /^Стяжка/.test(n) ? 'Стяжка' : /^Відбійник/.test(n) ? 'Відбійник' : /^Висувна/.test(n) ? n.split(' ').slice(0, 3).join(' ') : n;
/** Кроки, пакети й звірка: сума за кроками має збігтися зі специфікацією, різниця — окремий запас. */
export function kit(r: any, prefix: string, extra: { name: string; qty: number; section: number; url: string; card?: MountCard }[], self: boolean, factory: number) {
  const steps: GuideStep[] = r.steps.map((s: any) => ({ n: 0, title: s.title, parts: s.parts, actions: s.actions.map((a: string) => a.replace('вкладкою «Маркування»', 'вкладкою «Наклейки»').replace('малярний скотч із кодом', 'наклейку з кодом')), check: s.check, items: ledItems(r, s) || s.items.filter((i: any) => i.kind !== 'tool').map((i: any) => ({ name: i.name, qty: i.qty })), pack: null, stage: s.stage }));
  // рушій купує ручки й на внутрішні шухляди, але в його кроках їх немає: додаємо туди, де їх ставлять
  const hs = r.hardware.find((h: any) => /^Ручка/.test(h.name)), hd = steps.flatMap(s => s.items).filter(i => /^Ручка/.test(i.name)).reduce((a, i) => a + i.qty, 0), dn = r.sections.reduce((a: number, s: any) => a + s.drawers.length, 0);
  if (hs && dn && hs.qty - hd === dn) for (const s of steps) { const m = s.title.match(/^Секція (\d+): шухляди/), q = m && r.sections[+m[1] - 1].drawers.length; if (q) { s.items.push({ name: 'Ручка', qty: q }); s.actions.push('Прикрутіть ручки до фасадів шухляд по центру, отвори розмітьте за самою ручкою. Перевірте, що двері над ними зачиняються: ручка не має виступати за край корпусу.') } }
  if (self) steps.splice(1, 0, { n: 0, title: 'Просвердліть отвори за картами', parts: [], actions: [`На картах присадки ${factory} отворів. Перенесіть розміри на деталі й накерніть.`, 'Свердло з обмежувачем глибини: Ø5 на 12 мм, у торець Ø5 на 35 мм; Ø7 наскрізь з підкладкою; чашка Ø35 на 12 мм.', 'Спершу просвердліть один зразок на обрізку.'], check: 'Кількість отворів на деталі дорівнює карті.', items: [], pack: null, stage: null });
  const at = Math.max(1, steps.findIndex(s => /^Фініш/.test(s.title)) < 0 ? steps.length : steps.findIndex(s => /^Фініш/.test(s.title)));
  extra.forEach((x, i) => steps.splice(at + i, 0, { n: 0, title: `Секція ${x.section + 1}: ${x.name}`, parts: [], actions: x.card ? [...x.card.steps, ...x.card.unknown.map(u => 'Уточнити: ' + u)] : ['Розмітьте й закріпіть за інструкцією виробника: точних відступів для цього товару в базі немає.', ...(x.url ? [`Сторінка товару: ${x.url}`] : [])], check: x.card?.check || 'Рухається вільно, двері зачиняються.', card: x.card, items: [{ name: x.name, qty: x.qty }], pack: null, stage: null }));
  const packs: Pack[] = [];
  steps.forEach((s, i) => { s.n = i + 1; const small = s.items.filter(x => !LOOSE.test(x.name)); if (small.length) { s.pack = `${prefix}·B${String(packs.length + 1).padStart(2, '0')}`; packs.push({ id: s.pack, step: s.n, title: s.title, lines: small, loose: false }) } });
  const loose: Pack[] = []; steps.forEach(s => s.items.filter(x => LOOSE.test(x.name)).forEach(x => loose.push({ id: `${prefix}·К${String(loose.length + 1).padStart(2, '0')}`, step: s.n, title: x.name, lines: [x], loose: true })));
  const sum = new Map<string, { name: string; steps: number; spec: number }>(), add = (n: string, q: number, f: 'steps' | 'spec') => { const k = keyOf(n), e = sum.get(k) || { name: n, steps: 0, spec: 0 }; e[f] += q; sum.set(k, e) };
  steps.forEach(s => s.items.forEach(x => add(x.name, x.qty, 'steps'))); [...r.hardware, ...r.consumables, ...(r.led_items || [])].forEach((x: any) => add(x.name, x.qty, 'spec')); extra.forEach(x => add(x.name, x.qty, 'spec'));
  const rows: { name: string; steps: number; spec: number; spare: number; note: string }[] = [], errors: string[] = [], spare: PackLine[] = [];
  for (const [k, e] of sum) {
    let note = '', ok = e.spec >= e.steps - 1e-6;
    if (k === 'Планка петлі') { const h = r.hardware.filter((x: any) => /^Петля/.test(x.name)).reduce((a: number, x: any) => a + x.qty, 0); note = 'у комплекті із завісою'; ok = h === e.steps }
    else if (/^Штанга/.test(k)) { const cuts = r.sections.reduce((a: number, s: any) => a + s.rails.length, 0); note = 'відрізки зі штанги 3 м'; ok = k === 'Штанга' ? e.steps <= cuts : true }
    else if (/^Фрезерування/.test(k)) note = 'послуга цеху, не деталь';
    else if (r.sliding_items?.length && e.spec === 0 && /^(Напрямна (верхня|нижня)|Стопор|Комплект|Профіль|Вирівнювач|Ручка врізна|Шлегель|Дзеркало)/.test(k)) { note = 'входить у розсувну систему'; ok = true }
    else if (/скл/i.test(k) && e.steps === 0) note = 'деталь, не кріплення';
    else if (e.steps === 0) { note = 'немає в жодному кроці'; ok = false }
    else if (e.spec > e.steps && !/^(Конфірмат|Полицетримач|Шуруп|Цвях)/.test(k)) ok = false; // запас рушій дає лише на дрібні кріплення
    if (!ok) errors.push(`${e.name}: у кроках ${e.steps}, у специфікації ${e.spec}`);
    const d = !note && e.spec > e.steps ? Math.round((e.spec - e.steps) * 100) / 100 : 0; if (d && !/^(LED|Профіль|Кабель)/.test(k)) spare.push({ name: e.name, qty: d }); rows.push({ ...e, spare: d, note });
  }
  if (spare.length) packs.push({ id: `${prefix}·B00`, step: 0, title: 'Запас', lines: spare, loose: false });
  return { steps, packs, loose, rows, errors };
}
