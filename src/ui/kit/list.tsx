// Каркас списку з фільтрами (каталог, склад): ліва панель, що плавно згортається, ряд інструментів, окрема прокрутка.
// На телефоні панель — у вікні «Фільтри» з кнопкою «Показати N». На комп'ютері сторінка стоїть, гортаються панель і список.
import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronDown, PanelLeftClose, PanelLeftOpen, SlidersHorizontal } from 'lucide-react';
import { Button, IconButton, Sheet } from './index';

/** Вузький екран: фільтри не панеллю, а у вікні. */
export function useNarrow() { const q = '(max-width: 899px)', [n, sn] = useState(() => typeof matchMedia !== 'undefined' && matchMedia(q).matches); useEffect(() => { const m = matchMedia(q), f = () => sn(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f) }, []); return n }

/** Група фільтра: прапорці з кількістю, згортається; довгий перелік — перші 8 і «Ще». */
export function FilterGroup({ label, options, sel, onToggle }: { label: string; options: [string, number][]; sel: string[]; onToggle: (v: string) => void }) {
  const [shut, ss] = useState(false), [all, sa] = useState(false), id = useId(), O = all ? options : options.slice(0, 8);
  return <fieldset className="k-fgroup"><legend><button type="button" aria-expanded={!shut} aria-controls={id} onClick={() => ss(!shut)}><ChevronDown size={16} aria-hidden className={shut ? 'shut' : ''} />{label}{sel.length > 0 && <span className="k-chip-n">{sel.length}</span>}</button></legend>
    {!shut && <div id={id}>{O.map(([v, c]) => { const on = sel.includes(v); return <label key={v} className={'k-fopt' + (!c && !on ? ' off' : '')}><input type="checkbox" checked={on} disabled={!c && !on} onChange={() => onToggle(v)} /><span>{v}</span><span className="k-chip-n">{c}</span></label> })}{options.length > 8 && <button type="button" className="k-linkbtn k-small" onClick={() => sa(!all)}>{all ? 'Згорнути' : `Ще ${options.length - 8}`}</button>}</div>}</fieldset>;
}

/** Розділи зліва списком з кількістю (Плити 39, Ручки 8). */
export function SideNav<T extends string>({ label, value, items, onChange }: { label: string; value: T; items: [T, string, number][]; onChange: (v: T) => void }) {
  return <nav className="k-side-nav" aria-label={label}>{items.map(([x, t, n]) => <button key={x} type="button" aria-current={x === value ? 'true' : undefined} onClick={() => onChange(x)}><span>{t}</span><span className="k-chip-n">{n}</span></button>)}</nav>;
}

/**
 * id — ключ, під яким памʼятаємо, чи панель згорнута. label — назва панелі для читалки. active — скільки фільтрів вибрано, shown — скільки показано.
 * bar — ряд інструментів (кнопку панелі каркас ставить сам). fixed=false — у вікні (вибір у конструкторі): без нерухомої сторінки.
 */
export function ListLayout({ id, label, side, active, shown, bar, info, top, children, fixed = true }: { id: string; label: string; side: ReactNode; active: number; shown: number; bar: ReactNode; info?: ReactNode; top?: ReactNode; children: ReactNode; fixed?: boolean }) {
  const narrow = useNarrow(), key = 'maisternia.side.' + id, [on, so0] = useState(() => { if (narrow) return false; try { return localStorage.getItem(key) !== '0' } catch { return true } }), box = useRef<HTMLDivElement>(null), fix = fixed && !narrow;
  const so = (v: boolean) => { so0(v); if (!narrow) try { localStorage.setItem(key, v ? '1' : '0') } catch { /* приватний режим */ } };
  useLayoutEffect(() => { if (!fix) return; const h = document.documentElement, fit = () => { const e = box.current; if (e) e.style.height = Math.max(420, innerHeight - (e.getBoundingClientRect().top + scrollY) - 24) + 'px' }; h.classList.add('k-fixed'); scrollTo(0, 0); fit(); addEventListener('resize', fit); return () => { h.classList.remove('k-fixed'); removeEventListener('resize', fit); if (box.current) box.current.style.height = '' } }, [fix]);
  const aside = <aside className="k-side" aria-label={label}>{side}</aside>;
  return <div ref={box} className={'k-cat' + (on && !narrow ? '' : ' closed') + (fix ? ' fixed' : '')}>{!narrow && <div className="k-side-wrap" inert={!on || undefined}>{aside}</div>}{narrow && on && <Sheet title="Фільтри" onClose={() => so(false)} footer={<Button variant="primary" onClick={() => so(false)}>Показати {shown}</Button>}>{aside}</Sheet>}
    <div className="k-cat-main">{top}<div className="k-cat-bar">{narrow ? <Button icon={<SlidersHorizontal size={16} aria-hidden />} onClick={() => so(true)}>Фільтри{active ? ` · ${active}` : ''}</Button> : <IconButton label={on ? 'Сховати фільтри' : 'Показати фільтри'} onClick={() => so(!on)}>{on ? <PanelLeftClose size={18} aria-hidden /> : <PanelLeftOpen size={18} aria-hidden />}</IconButton>}{bar}</div>
      {info}<div className="k-cat-scroll">{children}</div></div></div>;
}
