// Каркас кожного екрана програми: темна шапка з навігацією й спільними інструментами, під нею вміст білою карткою.
import { useRef, type ReactNode } from 'react';
import type { Status } from '../domain/types';
import { save } from '../domain/exporters';
import { getDb, restore, useReady } from '../store';
import { Body, Hero, Menu, Note, Surface, ThemeSwitch, toast } from './kit';

export const NAV = [['#board', 'Замовлення'], ['#clients', 'Клієнти'], ['#cat', 'Каталог'], ['#sklad', 'Склад']] as const;
/** Сталі кольори етапів замовлення: однакові на дошці, у таблицях і на картках. */
export const STATUS_TONE: Record<Status, 'info' | 'violet' | 'accent' | 'mint' | 'peach' | 'ok' | 'bad'> = { lead: 'info', measure: 'violet', design: 'accent', offer: 'accent', agreed: 'mint', production: 'peach', assembly: 'mint', done: 'ok', lost: 'bad' };

function Tools() {
  const file = useRef<HTMLInputElement>(null), backup = () => save(`maisternia ${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(getDb()), 'application/json');
  return <><ThemeSwitch /><Menu label="Дані" icon={<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="4.5" cy="10" r="1.6" fill="currentColor" /><circle cx="10" cy="10" r="1.6" fill="currentColor" /><circle cx="15.5" cy="10" r="1.6" fill="currentColor" /></svg>} items={[{ label: 'Зберегти копію даних', onSelect: backup }, { label: 'Відновити з копії…', onSelect: () => file.current?.click() }, { label: 'Дизайн-система', onSelect: () => { location.hash = 'kit' } }]} />
    <input ref={file} type="file" accept=".json" hidden aria-label="Файл резервної копії" onChange={async e => { const f = e.target.files?.[0]; if (!f) return; try { restore(await f.text()); toast('Дані відновлено', 'ok') } catch { toast('Файл не схожий на резервну копію, дані не змінено', 'bad') } e.target.value = '' }} /></>;
}

/** title — для списків; у замовленні й виробі шапка компактна, заголовок усередині екрана. bare — без білої картки (свої картки всередині). */
export function Page({ cur, title, actions, children, bare }: { cur: string; title?: ReactNode; actions?: ReactNode; children: ReactNode; bare?: boolean }) {
  const ready = useReady();
  return <><Hero nav={NAV} current={cur} title={title} actions={actions} tools={<Tools />} />
    <Body>{ready !== 'ok' && <Note tone="bad">{ready}</Note>}{bare ? children : <Surface>{children}</Surface>}</Body></>;
}
