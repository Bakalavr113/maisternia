// Дизайн-система «Майстерні»: усі кнопки, поля, перемикачі, вікна й повідомлення. Нові екрани беруть компоненти лише звідси.
import { useEffect, useId, useRef, useState, useSyncExternalStore, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { firstError, need, parseNum, range, validateAll, type Errors, type Rule, type Rules } from './validate';
export * from './validate'; export * from './theme'; export * from './list';

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');
type Tone = 'ok' | 'warn' | 'bad' | 'accent' | 'info' | 'violet' | 'mint' | 'peach';

/* ── Кнопки ─────────────────────────────────────────── */
type BtnP = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'ghost' | 'danger'; size?: 'md' | 'sm'; loading?: boolean; icon?: ReactNode; wide?: boolean };
/** Кнопка називає дію: «Зберегти», «Додати полицю». Головна дія на екрані — одна, variant="primary". */
export function Button({ variant = 'secondary', size = 'md', loading, icon, wide, className, children, disabled, type = 'button', ...p }: BtnP) {
  return <button type={type} className={cx('k-btn', variant, size === 'sm' && 'sm', wide && 'wide', className)} disabled={disabled || loading} aria-busy={loading || undefined} {...p}>{loading ? <i className="k-spin" aria-hidden="true" /> : icon}{children}</button>;
}
/** Кнопка-значок: підпис обовʼязковий, його читає екранний диктор і показує підказка. */
/** Посилання, що виглядає як кнопка: перехід, завантаження файлу (download). */
export const LinkButton = ({ variant = 'secondary', size = 'md', icon, className, children, ...p }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { variant?: BtnP['variant']; size?: 'md' | 'sm'; icon?: ReactNode }) =>
  <a className={cx('k-btn', variant, size === 'sm' && 'sm', className)} {...p}>{icon}{children}</a>;
/** Кнопка вибору файлу: «Завантажити CSV», «Додати фото». */
export function FileButton({ children, accept, multiple, onFiles, variant = 'secondary', size = 'md', className }: { children: ReactNode; accept?: string; multiple?: boolean; onFiles: (f: File[]) => void; variant?: BtnP['variant']; size?: 'md' | 'sm'; className?: string }) {
  return <label className={cx('k-btn k-file', variant, size === 'sm' && 'sm', className)}>{children}<input type="file" accept={accept} multiple={multiple} onChange={e => { const f = [...(e.target.files || [])]; e.target.value = ''; if (f.length) onFiles(f) }} /></label>;
}
export const IconButton = ({ label, size, line, tone, className, children, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; size?: 'sm'; line?: boolean; tone?: 'bad' }) =>
  <button type="button" className={cx('k-icon', size, line && 'line', tone && 't-' + tone, className)} aria-label={label} title={label} {...p}>{children}</button>;

/* ── Поле: підпис, підказка, помилка ───────────────── */
type FieldP = { label: string; hint?: string; error?: string | null; required?: boolean; className?: string; /** підпис для диктора, коли видимого немає (клітинка таблиці) */ 'aria-label'?: string };
function useField({ hint, error }: FieldP) { const id = useId(); return { id, desc: error ? id + 'e' : hint ? id + 'h' : undefined, invalid: !!error } }
function Field({ label, hint, error, required, className, id, unit, children }: FieldP & { id: string; unit?: string; children: ReactNode }) {
  return <div className={cx('k-field', error && 't-bad', className)}>
    <label className="k-lbl" htmlFor={id}>{label}{required && <b aria-hidden="true"> *</b>}</label>
    <div className={cx('k-ctl', unit && 'u')}>{children}{unit && <span className="k-unit" aria-hidden="true">{unit}</span>}</div>
    {error ? <span className="k-err" id={id + 'e'} role="alert">{error}</span> : hint && <span className="k-hint" id={id + 'h'}>{hint}</span>}
  </div>;
}

type TextP = FieldP & { value: string; onChange: (v: string) => void; onBlur?: () => void; type?: 'text' | 'tel' | 'email' | 'search' | 'url' | 'date' | 'color'; placeholder?: string; autoComplete?: string; disabled?: boolean; area?: boolean; name?: string };
export function TextField(p: TextP) {
  const f = useField(p), a = { id: f.id, name: p.name, value: p.value, placeholder: p.placeholder, disabled: p.disabled, required: p.required, 'aria-invalid': f.invalid || undefined, 'aria-describedby': f.desc, onBlur: p.onBlur };
  return <Field {...p} id={f.id}>{p.area ? <textarea {...a} onChange={e => p.onChange(e.target.value)} /> : <input {...a} type={p.type || 'text'} autoComplete={p.autoComplete} inputMode={p.type === 'tel' ? 'tel' : undefined} onChange={e => p.onChange(e.target.value)} />}</Field>;
}

/**
 * Число з одиницею. Записується після виходу з поля або Enter, щоб рушій не рахував кожну цифру.
 * min/max приходять від того, хто знає межу (рушій, норма), тут їх не вигадують. Неправильне число не записується.
 */
export function NumberField({ value, onCommit, unit = 'мм', min = null, max = null, placeholder, disabled, ...p }: FieldP & { value: number | null | undefined; onCommit: (v: number | null) => void; unit?: string; min?: number | null; max?: number | null; placeholder?: string; disabled?: boolean }) {
  const show = (v: number | null | undefined) => v == null ? '' : String(Math.round(v * 10) / 10).replace('.', ',');
  const [t, st] = useState(show(value)), [own, so] = useState<string | null>(null), f = useField({ ...p, error: own || p.error });
  useEffect(() => { st(show(value)); so(null) }, [value]);
  const commit = () => { const v = parseNum(t), e = firstError(v, [range(min, max, unit)]); so(e); if (!e && v !== (value ?? null)) onCommit(v) };
  return <Field {...p} error={own || p.error} id={f.id} unit={unit}><input id={f.id} aria-label={p['aria-label']} inputMode="decimal" value={t} placeholder={placeholder} disabled={disabled} aria-invalid={f.invalid || undefined} aria-describedby={f.desc} onChange={e => { st(e.target.value); if (own) so(null) }} onBlur={commit} onKeyDown={e => e.key === 'Enter' && (e.target as HTMLInputElement).blur()} /></Field>;
}

export function Select<T extends string>({ value, options, onChange, disabled, ...p }: FieldP & { value: T; options: readonly (readonly [T, string])[]; onChange: (v: T) => void; disabled?: boolean }) {
  const f = useField(p);
  return <Field {...p} id={f.id}><select id={f.id} value={value} disabled={disabled} aria-invalid={f.invalid || undefined} aria-describedby={f.desc} onChange={e => onChange(e.target.value as T)}>{options.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></Field>;
}

/** Повзунок з підписом і значенням: «Рознести», «Розріз», прозорість. */
export const Slider = ({ label, value, min, max, step = 1, onChange, show }: { label: string; value: number; min: number; max: number; step?: number; onChange: (v: number) => void; show?: string }) =>
  <label className="k-range">{label}<input type="range" min={min} max={max} step={step} value={value} onChange={e => onChange(+e.target.value)} />{show && <b>{show}</b>}</label>;

/* ── Перемикачі ─────────────────────────────────────── */
export const Switch = ({ label, hint, checked, onChange, disabled }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) =>
  <label className="k-switch"><span>{label}{hint && <small>{hint}</small>}</span><input type="checkbox" role="switch" checked={checked} disabled={disabled} onChange={e => onChange(e.target.checked)} /><i aria-hidden="true" /></label>;
export const Checkbox = ({ label, hint, checked, onChange, disabled }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) =>
  <label className="k-check"><input type="checkbox" checked={checked} disabled={disabled} onChange={e => onChange(e.target.checked)} /><span>{label}{hint && <small>{hint}</small>}</span></label>;

/** Сегменти iOS: вибір одного з 2–5 варіантів. Стрілки вліво/вправо переходять між ними. */
/** iconOnly — лише значки (третій елемент варіанта); назва тоді йде в підказку й для читалки екрана. */
export function Segmented<T extends string>({ label, value, options, onChange, iconOnly }: { label: string; value: T; options: readonly (readonly [T, string, ReactNode?])[]; onChange: (v: T) => void; iconOnly?: boolean }) {
  const key = (e: React.KeyboardEvent, i: number) => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!d) return; e.preventDefault(); const n = options[(i + d + options.length) % options.length]; onChange(n[0]); ((e.currentTarget.parentElement!.children[(i + d + options.length) % options.length]) as HTMLElement).focus() };
  return <div className={cx('k-seg', iconOnly && 'icons')} role="radiogroup" aria-label={label}>{options.map(([k, n, ic], i) => <button key={k} type="button" role="radio" aria-checked={k === value} tabIndex={k === value ? 0 : -1} aria-label={iconOnly ? n : undefined} title={iconOnly ? n : undefined} onKeyDown={e => key(e, i)} onClick={() => onChange(k)}>{iconOnly ? ic : <>{ic}{n}</>}</button>)}</div>;
}
/** Вкладки-посилання: коли вкладка — окрема адреса (#order/1/rozkrii). */
export const TabLinks = ({ label, value, tabs }: { label: string; value: string; tabs: readonly (readonly [string, string, string])[] }) =>
  <nav className="k-tabs" aria-label={label}>{tabs.map(([k, n, href]) => <a key={k} href={href} aria-current={k === value ? 'page' : undefined}>{n}</a>)}</nav>;
export function Tabs<T extends string>({ label, value, tabs, onChange }: { label: string; value: T; tabs: readonly (readonly [T, string])[]; onChange: (v: T) => void }) {
  return <div className="k-tabs" role="tablist" aria-label={label}>{tabs.map(([k, n]) => <button key={k} type="button" role="tab" aria-selected={k === value} onClick={() => onChange(k)}>{n}</button>)}</div>;
}

/** Пігулка: дія або перемикач (pressed). Для панелей інструментів і фільтрів. */
export const Chip = ({ pressed, className, children, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { pressed?: boolean }) =>
  <button type="button" className={cx('k-chip', className)} aria-pressed={pressed} {...p}>{children}</button>;
/** Група пігулок з підписом: «Вид: Спереду Збоку…». */
export const ChipGroup = ({ label, children }: { label: string; children: ReactNode }) => <div className="k-chips" role="group" aria-label={label}><span aria-hidden="true">{label}</span>{children}</div>;

/** Випадне меню для рідких дій: кнопка-значок відкриває список. Escape, клік поза ним і вибір закривають; стрілки ходять пунктами. */
export function Menu({ label, icon, items }: { label: string; icon: ReactNode; items: { label: string; onSelect: () => void; tone?: 'bad' }[] }) {
  const [open, so] = useState(false), box = useRef<HTMLDivElement>(null), id = useId();
  useEffect(() => {
    if (!open) return; const L = () => [...(box.current?.querySelectorAll<HTMLElement>('[role=menuitem]') || [])]; L()[0]?.focus();
    const out = (e: PointerEvent) => !box.current?.contains(e.target as Node) && so(false);
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { so(false); box.current?.querySelector<HTMLElement>('button')?.focus(); return } const d = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0; if (!d) return; e.preventDefault(); const l = L(), i = l.indexOf(document.activeElement as HTMLElement); l[(i + d + l.length) % l.length]?.focus() };
    addEventListener('pointerdown', out); addEventListener('keydown', key); return () => { removeEventListener('pointerdown', out); removeEventListener('keydown', key) };
  }, [open]);
  return <div className="k-menu" ref={box}><IconButton label={label} aria-haspopup="menu" aria-expanded={open} aria-controls={id} onClick={() => so(!open)}>{icon}</IconButton>
    {open && <div className="k-pop k-glass strong" role="menu" id={id} aria-label={label}>{items.map(i => <button key={i.label} type="button" role="menuitem" className={cx(i.tone && 't-' + i.tone)} onClick={() => { so(false); i.onSelect() }}>{i.label}</button>)}</div>}</div>;
}

/* ── Поверхні ───────────────────────────────────────── */
export const Glass = ({ strong, className, children, as: As = 'div', ...p }: { strong?: boolean; className?: string; children: ReactNode; as?: 'div' | 'section' | 'aside' | 'nav' | 'header' | 'article' } & React.HTMLAttributes<HTMLElement>) =>
  <As className={cx('k-glass', strong && 'strong', className)} {...p}>{children}</As>;
export const Card = ({ title, actions, children, className, selected }: { title?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string; selected?: boolean }) =>
  <section className={cx('k-sheet-main k-card', selected && 'on', className)}>{(title || actions) && <header>{title && <h3>{title}</h3>}{actions}</header>}{children}</section>;
/** Картка, що згортається: рідкісні налаштування, журнал. */
export const Disclosure = ({ title, note, open, children, className }: { title: ReactNode; note?: ReactNode; open?: boolean; children: ReactNode; className?: string }) =>
  <details className={cx('k-sheet-main k-card k-disc', className)} open={open}><summary>{title}{note && <em>{note}</em>}</summary><div className="k-disc-body">{children}</div></details>;
/** Плитка вибору: матеріал, тип виробу, варіант. swatch — колір або картинка зліва. */
export const Tile = ({ title, sub, swatch, img, selected, disabled, onClick, children }: { title: ReactNode; sub?: ReactNode; swatch?: string; img?: string; selected?: boolean; disabled?: boolean; onClick?: () => void; children?: ReactNode }) =>
  <button type="button" className={cx('k-tile', selected && 'on')} aria-pressed={selected} disabled={disabled} onClick={onClick}>{(swatch || img) && <i style={img ? { backgroundImage: `url(${img})` } : { background: swatch }} aria-hidden="true" />}<span><b>{title}</b>{sub && <small>{sub}</small>}{children}</span></button>;
export const Stat = ({ label, value, note, tone }: { label: string; value: ReactNode; note?: string; tone?: 'ok' | 'warn' | 'bad' }) =>
  <Glass className="k-stat"><span>{label}</span><b>{value}</b>{note && <small className={tone && 't-' + tone}>{note}</small>}</Glass>;
export const Badge = ({ tone = 'info', children }: { tone?: Tone; children: ReactNode }) => <span className={cx('k-badge', tone !== 'info' && 't-' + tone)}>{children}</span>;
export const Note = ({ tone, children, className }: { tone?: Tone; children: ReactNode; className?: string }) => <div className={cx('k-note', tone && 't-' + tone, className)} role={tone === 'bad' ? 'alert' : undefined}>{children}</div>;
export const Empty = ({ title, children }: { title: string; children?: ReactNode }) => <div className="k-empty"><b>{title}</b>{children}</div>;

/* ── Каркас ─────────────────────────────────────────── */
/** Темна шапка: бренд, навігація-пігулки, заголовок і дії праворуч. Без заголовка — компактна. Вміст іде в <Body>, він заходить на шапку. */
export function Hero({ brand = 'Майстерня', nav, current, title, actions, tools }: { brand?: ReactNode; nav: readonly (readonly [string, string])[]; current: string; title?: ReactNode; actions?: ReactNode; tools?: ReactNode }) {
  return <header className={cx('k-hero np', !title && 'compact')}><div className="k-hero-top"><a className="k-brand" href={nav[0]?.[0] || '#'}>{brand}</a><nav className="k-nav" aria-label="Розділи">{nav.map(([h, n]) => <a key={h} href={h} aria-current={h === current ? 'page' : undefined}>{n}</a>)}</nav>{tools}</div>
    {title ? <div className="k-hero-row"><h1>{title}</h1>{actions}</div> : actions && <div className="k-hero-row">{actions}</div>}</header>;
}
export const Body = ({ children }: { children: ReactNode }) => <main className="k-body">{children}</main>;
export const Surface = ({ children, className }: { children: ReactNode; className?: string }) => <section className={cx('k-sheet-main', className)}>{children}</section>;
export function SearchField({ label, value, onChange, placeholder = 'Пошук' }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string }) {
  return <label className="k-search"><input type="search" aria-label={label} placeholder={placeholder} value={value} onChange={e => onChange(e.target.value)} /><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="9" cy="9" r="6" fill="none" stroke="currentColor" strokeWidth="2" /><path d="M14 14l4 4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg></label>;
}
/** Аватар: фото або ініціали; колір з імені, щоб у списку той самий клієнт мав той самий колір. */
export function Avatar({ name, src }: { name: string; src?: string }) {
  const ini = name.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase(), c = [...name].reduce((a, ch) => a + ch.charCodeAt(0), 0) % 4;
  return src ? <img className="k-avatar" src={src} alt="" /> : <span className={cx('k-avatar', c > 0 && 'c' + c)} aria-hidden="true">{ini || '?'}</span>;
}

/* ── Таблиця ────────────────────────────────────────── */
export type Col<R> = { key: string; title: string; cell: (r: R) => ReactNode; num?: boolean };
/** Таблиця з вибором рядків. Вибрані id віддає наверх — над ними зʼявляється <ActionBar>. */
export function Table<R>({ label, rows, cols, rowId, selected, onSelect }: { label: string; rows: R[]; cols: Col<R>[]; rowId: (r: R) => string; selected?: string[]; onSelect?: (ids: string[]) => void }) {
  const sel = selected || [], all = rows.length > 0 && rows.every(r => sel.includes(rowId(r)));
  const tog = (id: string, on: boolean) => onSelect?.(on ? [...sel, id] : sel.filter(x => x !== id));
  return <div className="k-table-wrap"><table className="k-table" aria-label={label}><thead><tr>{onSelect && <th><label className="k-check"><input type="checkbox" aria-label="Вибрати всі" checked={all} onChange={e => onSelect(e.target.checked ? rows.map(rowId) : [])} /></label></th>}{cols.map(c => <th key={c.key} className={c.num ? 'k-num' : undefined}>{c.title}</th>)}</tr></thead>
    <tbody>{rows.map(r => { const id = rowId(r), on = sel.includes(id); return <tr key={id} aria-selected={onSelect ? on : undefined}>{onSelect && <td><label className="k-check"><input type="checkbox" aria-label="Вибрати рядок" checked={on} onChange={e => tog(id, e.target.checked)} /></label></td>}{cols.map(c => <td key={c.key} className={c.num ? 'k-num' : undefined}>{c.cell(r)}</td>)}</tr> })}</tbody></table></div>;
}
/** Плаваюча темна панель дій над вибраним: «3 вибрано» і кнопки-значки. */
export const ActionBar = ({ count, children, onClear }: { count: number; children: ReactNode; onClear: () => void }) => count > 0 ?
  <div className="k-actionbar" role="toolbar" aria-label="Дії з вибраним"><IconButton label="Зняти вибір" size="sm" onClick={onClear}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg></IconButton><b>Вибрано: {count}</b>{children}</div> : null;

/* ── Вікно ──────────────────────────────────────────── */
/** Аркуш поверх екрана: Escape і клік поза ним закривають, фокус іде всередину й повертається назад. */
/** Блок прокрутки сторінки під вікнами. Лічильник: два вікна — одне блокування; знімається, коли закрите останнє (будь-яким способом, бо в прибиранні ефекту). */
let locks = 0;
function lockScroll() { if (locks++ === 0) document.documentElement.classList.add('k-locked'); return () => { if (--locks === 0) document.documentElement.classList.remove('k-locked') } }
export function Sheet({ title, onClose, children, footer, wide }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null), id = useId();
  useEffect(() => {
    const back = document.activeElement as HTMLElement | null, f = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    addEventListener('keydown', f); (ref.current?.querySelector<HTMLElement>('input,select,textarea,button:not(.k-icon)') || ref.current)?.focus(); const unlock = lockScroll();
    return () => { removeEventListener('keydown', f); unlock(); back?.focus?.() };
  }, []);
  return <div className="k-scrim" onPointerDown={e => e.target === e.currentTarget && onClose()}>
    <div ref={ref} tabIndex={-1} className={cx('k-sheet k-glass strong', wide && 'wide')} role="dialog" aria-modal="true" aria-labelledby={id}>
      <header><h2 id={id}>{title}</h2><IconButton label="Закрити" size="sm" onClick={onClose}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg></IconButton></header>
      {children}{footer && <footer>{footer}</footer>}
    </div>
  </div>;
}

/* ── Повідомлення ───────────────────────────────────── */
type T = { id: number; text: string; tone?: 'ok' | 'bad' }; let toasts: T[] = [], tid = 0; const tsubs = new Set<() => void>(), tping = () => tsubs.forEach(f => f());
/** Коротке повідомлення внизу екрана на 3 с: «Збережено», «Не вдалося зберегти». */
export function toast(text: string, tone?: 'ok' | 'bad') { const t = { id: ++tid, text, tone }; toasts = [...toasts, t].slice(-3); tping(); setTimeout(() => { toasts = toasts.filter(x => x !== t); tping() }, 3000) }
export function Toasts() {
  const L = useSyncExternalStore(f => { tsubs.add(f); return () => tsubs.delete(f) }, () => toasts);
  return <div className="k-toasts" role="status" aria-live="polite">{L.map(t => <div key={t.id} className={cx('k-toast k-glass strong', t.tone && 't-' + t.tone)}>{t.text}</div>)}</div>;
}

/* ── Форма ──────────────────────────────────────────── */
/**
 * Стан форми з перевіркою. Помилку поля видно після виходу з нього або після спроби надіслати.
 * field('name') віддає value/onChange/onBlur/error для TextField; submit не викликає дію, поки є помилки, і ставить фокус на перше хибне поле.
 */
export function useForm<F extends Record<string, any>>(init: F, rules: Rules<F>) {
  const [values, sv] = useState(init), [touched, stt] = useState<Partial<Record<keyof F, boolean>>>({}), [tried, str] = useState(false), form = useRef<HTMLFormElement>(null);
  const all: Errors<F> = validateAll(values, rules), errors: Errors<F> = {};
  for (const k in all) if (tried || touched[k]) errors[k] = all[k];
  const set = <K extends keyof F>(k: K, v: F[K]) => sv(s => ({ ...s, [k]: v }));
  return {
    values, errors, set, form, ok: Object.keys(all).length === 0,
    field: <K extends keyof F>(k: K) => ({ value: values[k], onChange: (v: F[K]) => set(k, v), onBlur: () => stt(s => ({ ...s, [k]: true })), error: errors[k], required: !!(rules[k] as Rule[] | undefined)?.includes(need) }),
    reset: (v: F = init) => { sv(v); stt({}); str(false) },
    submit: (ok: (v: F) => void) => (e?: React.FormEvent) => { e?.preventDefault(); str(true); if (Object.keys(all).length) { requestAnimationFrame(() => form.current?.querySelector<HTMLElement>('[aria-invalid=true]')?.focus()); return } ok(values) },
  };
}

/* ── Тема ───────────────────────────────────────────── */
