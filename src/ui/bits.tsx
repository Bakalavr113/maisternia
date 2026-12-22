// Старі назви полів для наявних екранів. Малюють компоненти дизайн-системи (src/ui/kit); новий код бере kit напряму.
import { useEffect, useState, type ReactNode } from 'react';
import { Button, Checkbox, NumberField, Select, Sheet, TextField } from './kit';
export const uah = (v: number) => Math.round(v).toLocaleString('uk-UA') + ' ₴'; export const mm = (v: number) => (Math.round(v * 10) / 10).toString().replace('.', ',');
/** Число записується після виходу з поля або Enter, щоб не рахувати кожну цифру. */
export const Num = ({ label, value, onSet, unit = 'мм', ph }: { label: string; value: number | null | undefined; onSet: (v: number | null) => void; unit?: string; ph?: string }) =>
  <NumberField label={label} value={value} onCommit={onSet} unit={unit} placeholder={ph} />;
export const Sel = ({ label, value, opts, onSet }: { label: string; value: string; opts: [string, string][]; onSet: (v: string) => void }) =>
  <Select label={label} value={value} options={opts} onChange={onSet} />;
/** Текст записується після виходу з поля. */
export function Txt({ label, value, onSet, area }: { label: string; value: string; onSet: (v: string) => void; area?: boolean }) {
  const [t, s] = useState(value); useEffect(() => s(value), [value]);
  return <TextField label={label} value={t} onChange={s} onBlur={() => t !== value && onSet(t)} area={area} />;
}
export const Chk = ({ label, on, onSet, hint }: { label: string; on: boolean; onSet: (v: boolean) => void; hint?: string }) => <Checkbox label={label} hint={hint} checked={on} onChange={onSet} />;
export const Modal = ({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) => <Sheet title={title} onClose={onClose} wide={wide}>{children}</Sheet>;
/** Друк лише документа на екрані; розмір аркуша задає сам документ. */
export function print(page = 'A4 portrait; margin: 12mm') { const s = document.createElement('style'); s.textContent = `@page{size:${page}}`; document.head.append(s); window.print(); setTimeout(() => s.remove(), 800) }
export async function copy(t: string) { try { await navigator.clipboard.writeText(t); return true } catch { const a = document.createElement('textarea'); a.value = t; document.body.append(a); a.select(); const ok = document.execCommand('copy'); a.remove(); return ok } }
export function CopyBtn({ text, children }: { text: () => string; children: ReactNode }) { const [k, s] = useState(false); return <Button onClick={async () => { if (await copy(text())) { s(true); setTimeout(() => s(false), 1500) } }}>{k ? 'Скопійовано' : children}</Button> }
