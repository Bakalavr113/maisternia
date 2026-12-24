// Склад залишків плит: та сама будова, що й каталог (панель фільтрів, сітка/таблиця, вікно, вибір кількох).
import { useState } from 'react'; import { LayoutGrid, List, Trash2 } from 'lucide-react';
import type { Rem } from '../domain/types'; import { uid } from '../domain/types';
import { area, stockFacets, stockFilter, stockSort, STOCK_SORTS, takeOne, type Active, type StockSort } from '../domain/stockView';
import { setDb, useDb } from '../store';
import { ActionBar, Badge, Button, Empty, FilterGroup, ListLayout, NumberField, SearchField, Segmented, Select, Sheet, Table, toast, type Col } from './kit';
import { Swatch } from './Catalog';

const today = () => new Date().toISOString().slice(0, 10), ua = (d: string) => d.split('-').reverse().join('.'), VIEW = 'maisternia.stockView';
const Plus = () => <svg viewBox="0 0 20 20" aria-hidden="true" width="16" height="16"><path d="M10 4v12M4 10h12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>;
const setS = (f: (s: Rem[]) => Rem[]) => setDb(d => ({ ...d, stock: f(d.stock || []) }));

export function Stock() {
  const db = useDb(), S = db.stock || [], t = today(), [q, sq] = useState(''), [act, sa] = useState<Active>({}), [sort, so] = useState<StockSort>('new'), [view, sv0] = useState<'grid' | 'table'>(() => { try { return localStorage.getItem(VIEW) === 'table' ? 'table' : 'grid' } catch { return 'grid' } });
  const [ed, sed] = useState<Rem | null>(null), [sel, ssel] = useState<string[]>([]), [ask, sask] = useState(false);
  const sv = (v: 'grid' | 'table') => { sv0(v); try { localStorage.setItem(VIEW, v) } catch { /* приватний режим */ } };
  const board = (r: Rem) => db.catalog.find(c => c.id === r.board), name = (r: Rem) => { const b = board(r); return b ? `${b.brand} ${b.name}` : r.board };
  const F = stockFacets(S, db.catalog, act, t), L = stockSort(stockFilter(S, db.catalog, act, q, t), db.catalog, sort), nSel = Object.values(act).reduce((a, v) => a + v.length, 0);
  const tog = (f: string, v: string) => sa(a => { const x = a[f] || []; return { ...a, [f]: x.includes(v) ? x.filter(y => y !== v) : [...x, v] } });
  const blank = (): Rem => ({ id: '', board: db.catalog.find(c => c.kind === 'board' && !c.hidden)?.id || '', L: 0, W: 0, qty: 1, from: 'вручну', date: t });
  const bulk = (used: boolean) => { setS(s => used ? sel.reduce((a, id) => takeOne(a, id), s) : s.filter(x => !sel.includes(x.id))); toast(used ? `Використано: ${sel.length}` : `Видалено: ${sel.length}`, 'ok'); ssel([]); sask(false) };
  const cols: Col<Rem>[] = [{ key: 's', title: '', cell: r => board(r) ? <Swatch c={board(r)!} sm /> : null }, { key: 'z', title: 'Розмір, мм', cell: r => <button type="button" className="k-linkbtn" onClick={() => sed(r)}>{r.L}×{r.W}</button> }, { key: 'b', title: 'Плита', cell: name }, { key: 'q', title: 'Шт', num: true, cell: r => r.qty }, { key: 'f', title: 'Звідки', cell: r => r.from }, { key: 'd', title: 'Дата', cell: r => ua(r.date) }];
  const side = <>{F.map(f => <FilterGroup key={f.id} label={f.label} options={f.options} sel={act[f.id] || []} onToggle={v => tog(f.id, v)} />)}{nSel > 0 && <Button size="sm" variant="ghost" onClick={() => sa({})}>Скинути фільтри ({nSel})</Button>}{!F.length && <p className="k-mut k-small">Фільтри з'являться, коли залишків стане більше.</p>}</>;
  return <ListLayout id="sklad" label="Фільтри складу" side={side} active={nSel} shown={L.length}
    bar={<><SearchField label="Пошук на складі" placeholder="Плита, код або розмір 600×400" value={q} onChange={sq} /><Select className="bare" label="Сортувати" value={sort} options={STOCK_SORTS} onChange={so} /><Segmented iconOnly label="Вигляд" value={view} options={[['grid', 'Сітка', <LayoutGrid key="g" size={16} aria-hidden />], ['table', 'Таблиця', <List key="t" size={16} aria-hidden />]]} onChange={sv} /><span className="k-grow" /><Button variant="primary" icon={<Plus />} onClick={() => sed(blank())}>Додати залишок</Button></>}
    info={<p className="k-mut k-small" aria-live="polite">Показано {L.length} з {S.length} · площа {area(L).toLocaleString('uk-UA', { maximumFractionDigits: 2 })} м² · програма пускає залишки в наступну шафу: «Деталі й розкрій» → «Спершу залишки зі складу».</p>}>
    {ed && <RemSheet r={ed} onClose={() => sed(null)} />}
    {view === 'grid' ? <div className="k-cat-grid">{L.map(r => <div key={r.id} className="k-item"><button type="button" className="k-item-main" onClick={() => sed(r)}>{board(r) ? <Swatch c={board(r)!} /> : <i className="k-swatch" aria-hidden="true" />}<b>{r.L}×{r.W} мм</b><small>{name(r)}</small><span className="k-item-tags">{r.qty > 1 && <Badge tone="accent">{r.qty} шт</Badge>}<Badge>{r.from}</Badge></span><span className="k-item-price"><small>додано {ua(r.date)}</small></span></button></div>)}</div>
      : <Table label="Залишки на складі" rows={L} cols={cols} rowId={r => r.id} selected={sel} onSelect={x => { ssel(x); sask(false) }} />}
    {!L.length && <Empty title={S.length ? 'Нічого не знайдено' : 'Склад порожній'}>{S.length ? 'Змініть пошук або скиньте фільтри.' : 'Залишки записує розкрій замовлення («Записати на склад») або кнопка «Додати залишок».'}</Empty>}
    {sel.length > 0 && <ActionBar count={sel.length} onClear={() => { ssel([]); sask(false) }}><Button onClick={() => bulk(true)}>Використано по 1</Button><Button variant="danger" icon={<Trash2 size={16} aria-hidden />} onClick={() => ask ? bulk(false) : sask(true)}>{ask ? `Точно видалити ${sel.length}?` : 'Видалити'}</Button></ActionBar>}
  </ListLayout>;
}

/** Межі листа — як було на цьому екрані: від 100×60 до 2800×2070 мм. */
function RemSheet({ r, onClose }: { r: Rem; onClose: () => void }) {
  const db = useDb(), B = db.catalog.filter(c => c.kind === 'board' && (!c.hidden || c.id === r.board)), [x, sx] = useState(r), [ask, sask] = useState(false), isNew = !r.id;
  const L = Math.max(x.L, x.W), W = Math.min(x.L, x.W), ok = !!x.board && L >= 100 && W >= 60 && L <= 2800 && W <= 2070 && x.qty > 0;
  const save = () => { const v = { ...x, L, W }; setS(s => isNew ? [...s, { ...v, id: uid() }] : s.map(y => y.id === r.id ? v : y)); toast(isNew ? 'Залишок додано' : 'Збережено', 'ok'); onClose() };
  return <Sheet title={isNew ? 'Новий залишок' : `Залишок ${r.L}×${r.W} мм`} onClose={onClose} footer={<>{!isNew && <><Button variant="danger" icon={<Trash2 size={16} aria-hidden />} onClick={() => { if (!ask) { sask(true); return } setS(s => s.filter(y => y.id !== r.id)); toast('Залишок видалено', 'ok'); onClose() }}>{ask ? 'Точно видалити?' : 'Видалити'}</Button><Button onClick={() => { setS(s => takeOne(s, r.id)); toast('Використано 1', 'ok'); onClose() }}>Використано 1</Button></>}<span className="k-grow" /><Button onClick={onClose}>Скасувати</Button><Button variant="primary" disabled={!ok} onClick={save}>{isNew ? 'Додати' : 'Зберегти'}</Button></>}>
    <div className="k-form-grid"><Select label="Плита" value={x.board} options={B.map(c => [c.id, `${c.brand} ${c.code} ${c.name}`] as [string, string])} onChange={v => sx({ ...x, board: v })} /><NumberField label="Довжина" min={100} max={2800} value={x.L || null} onCommit={v => sx({ ...x, L: v || 0 })} /><NumberField label="Ширина" min={60} max={2070} value={x.W || null} onCommit={v => sx({ ...x, W: v || 0 })} /><NumberField label="Кількість" unit="шт" min={1} max={99} value={x.qty} onCommit={v => sx({ ...x, qty: v || 1 })} /></div>
    {!isNew && <p className="k-mut k-small">Звідки: {r.from} · додано {ua(r.date)}</p>}
  </Sheet>;
}
