// Вітрина дизайн-системи (#kit): кожен компонент у всіх станах і каркас сторінки, як у референсі docs/ref/crm-leads-list.png.
// Дані тут — приклад для вигляду, не з бази.
import { useState } from 'react';
import { ActionBar, Avatar, Badge, Body, Button, Card, Checkbox, Chip, ChipGroup, Disclosure, FileButton, LinkButton, Menu, Slider, TabLinks, Tile, email, Empty, Hero, IconButton, maxLen, need, Note, NumberField, phoneUA, SearchField, Segmented, Select, Sheet, Stat, Surface, Switch, Table, Tabs, TextField, ThemeSwitch, toast, Toasts, useForm, type Col } from './kit';

const I = { plus: 'M10 4v12M4 10h12', edit: 'M4 14.5V16h1.5L14 7.5 12.5 6zM12.5 6L14 4.5 15.5 6 14 7.5', del: 'M5 6h10M8 6V4h4v2M6.5 6l.7 10h5.6l.7-10', msg: 'M4 5h12v8H8l-4 3z', bell: 'M6 13V9a4 4 0 0 1 8 0v4l1.5 2h-11zM8.5 17h3' } as const;
const Ico = ({ d }: { d: string }) => <svg viewBox="0 0 20 20" aria-hidden="true" width="16" height="16"><path d={d} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>;
type Row = { id: string; name: string; item: string; st: [string, 'violet' | 'accent' | 'peach' | 'mint' | 'ok']; src: string; due: string };
const ROWS: Row[] = [
  { id: '1', name: 'Оксана Мельник', item: 'Шафа-купе 2400', st: ['Замір', 'violet'], src: 'Instagram', due: '12.01.2027' },
  { id: '2', name: 'Андрій Коваль', item: 'Кухня 3200', st: ['Проєкт', 'accent'], src: 'OLX', due: '20.01.2027' },
  { id: '3', name: 'Ірина Бондар', item: 'Шафа в нішу 1800', st: ['Виробництво', 'peach'], src: 'Сарафан', due: '05.01.2027' },
  { id: '4', name: 'Тарас Шевчук', item: 'Тумба під ТВ', st: ['Монтаж', 'mint'], src: 'Сайт', due: '28.12.2026' },
  { id: '5', name: 'Марія Ткач', item: 'Гардероб 2 секції', st: ['Готово', 'ok'], src: 'Google', due: '18.12.2026' },
];
const COLS: Col<Row>[] = [
  { key: 'n', title: 'Клієнт', cell: r => <span className="k-who"><Avatar name={r.name} />{r.name}</span> },
  { key: 'i', title: 'Виріб', cell: r => r.item }, { key: 's', title: 'Етап', cell: r => <Badge tone={r.st[1]}>{r.st[0]}</Badge> },
  { key: 'c', title: 'Звідки', cell: r => <span className="k-mut">{r.src}</span> }, { key: 'd', title: 'Здача', cell: r => r.due, num: true },
  { key: 'a', title: '', cell: r => <span className="k-row nw"><IconButton line size="sm" label={'Змінити: ' + r.name}><Ico d={I.edit} /></IconButton><IconButton line size="sm" label={'Видалити: ' + r.name}><Ico d={I.del} /></IconButton></span> },
];

export function KitPage() {
  const [sheet, ss] = useState<'' | 'order' | 'shelf'>(''), [busy, sb] = useState(false), [sw, ssw] = useState(true), [ck, sck] = useState(false), [seg, sseg] = useState<'a' | 'b' | 'c'>('a'), [tab, stab] = useState<'one' | 'two'>('one'), [w, sw2] = useState<number | null>(600), [q, sq] = useState(''), [sel, ssel] = useState<string[]>([]), [lay, slay] = useState<string[]>(['f']), [boom, sboom] = useState(0.3), [mat, smat] = useState('w');
  const f = useForm({ name: '', phone: '', mail: '', source: 'Instagram', note: '' }, { name: [need], phone: [need, phoneUA], mail: [email], note: [maxLen(300)] });
  const rows = ROWS.filter(r => !q || (r.name + r.item).toLowerCase().includes(q.toLowerCase()));
  return <div className="k-app">
    <Hero nav={[['#kit', 'Дизайн-система'], ['#board', 'Замовлення'], ['#clients', 'Клієнти'], ['#cat', 'Каталог'], ['#sklad', 'Склад']]} current="#kit" title="Дизайн-система"
      tools={<><ThemeSwitch /><IconButton label="Сповіщення"><Ico d={I.bell} /></IconButton></>}
      actions={<><SearchField label="Пошук у прикладі" value={q} onChange={sq} placeholder="Пошук клієнта або виробу" /><Button variant="primary" icon={<Ico d={I.plus} />} onClick={() => ss('order')}>Нове замовлення</Button></>} />
    <Body>
      <Surface><div className="k-stats"><Stat label="Замовлень у роботі" value="4" note="приклад" /><Stat label="Готові до монтажу" value="2" note="+1 за тиждень" tone="ok" /><Stat label="Прострочено" value="1" note="потрібна увага" tone="bad" /></div></Surface>

      <Surface><h2>Таблиця з вибором</h2><Table label="Приклад замовлень" rows={rows} cols={COLS} rowId={r => r.id} selected={sel} onSelect={ssel} />{!rows.length && <Empty title="Нічого не знайдено">Змініть пошук.</Empty>}</Surface>

      <Card title="Кнопки"><div id="knopky" className="k-stack">
        <div className="k-row"><Button variant="primary">Зберегти</Button><Button>Скасувати</Button><Button variant="ghost">Детальніше</Button><Button variant="danger">Видалити</Button><Button disabled>Недоступно</Button></div>
        <div className="k-row"><Button variant="primary" size="sm" icon={<Ico d={I.plus} />}>Додати полицю</Button><Button size="sm">Мала</Button><Button variant="primary" loading={busy} onClick={() => { sb(true); setTimeout(() => sb(false), 1200) }}>{busy ? 'Рахую…' : 'Порахувати'}</Button><IconButton label="Додати"><Ico d={I.plus} /></IconButton><IconButton line label="Змінити"><Ico d={I.edit} /></IconButton><IconButton line size="sm" label="Видалити"><Ico d={I.del} /></IconButton></div>
      </div></Card>

      <Card title="Поля й перевірка" actions={<Badge tone={f.ok ? 'ok' : 'warn'}>{f.ok ? 'Можна зберегти' : 'Є незаповнені'}</Badge>}>
        <form id="polia" ref={f.form} className="k-form" noValidate onSubmit={f.submit(v => { toast('Клієнта збережено: ' + v.name, 'ok'); f.reset() })}>
          <TextField label="Імʼя" autoComplete="name" {...f.field('name')} />
          <TextField label="Телефон" type="tel" autoComplete="tel" placeholder="+380 67 123 45 67" {...f.field('phone')} />
          <TextField label="Пошта" type="email" hint="Необовʼязково" {...f.field('mail')} />
          <Select label="Звідки прийшов" value={f.values.source} onChange={v => f.set('source', v)} options={['Instagram', 'OLX', 'Сарафан', 'Сайт', 'Інше'].map(x => [x, x] as const)} />
          <NumberField label="Ширина секції" value={w} onCommit={sw2} min={300} max={1200} hint="Межі тут — приклад; у виробі їх дає рушій" />
          <TextField label="Коментар" area className="k-full" hint="До 300 символів" {...f.field('note')} />
          <div className="k-row k-full"><Button type="submit" variant="primary">Зберегти клієнта</Button><Button onClick={() => f.reset()}>Очистити</Button></div>
        </form>
      </Card>

      <div className="k-grid">
        <Card title="Перемикачі"><div id="peremykachi" className="k-stack">
          <Switch label="Доводчики на дверях" hint="Плавне закривання" checked={sw} onChange={ssw} /><Switch label="Недоступний перемикач" checked={false} onChange={() => { }} disabled />
          <Checkbox label="Показати отвори" checked={ck} onChange={sck} />
          <Segmented label="Вид" value={seg} options={[['a', 'Спереду'], ['b', 'Збоку'], ['c', '3/4']]} onChange={sseg} />
          <ChipGroup label="Показати">{([['f', 'Фасади'], ['b', 'Каркас'], ['h', 'Присадка']] as const).map(([k, n]) => <Chip key={k} pressed={lay.includes(k)} onClick={() => slay(lay.includes(k) ? lay.filter(x => x !== k) : [...lay, k])}>{n}</Chip>)}<Chip onClick={() => toast('Вид спереду', 'ok')}>Спереду</Chip></ChipGroup>
          <Tabs label="Приклад вкладок" value={tab} tabs={[['one', 'Модель'], ['two', 'Деталі й розкрій']]} onChange={stab} />
          <p className="k-mut">Вкладка: {tab === 'one' ? 'Модель' : 'Деталі й розкрій'}</p>
        </div></Card>
        <Card title="Значки й плашки"><div id="poverkhni" className="k-stack">
          <div className="k-row"><Badge>Чернетка</Badge><Badge tone="violet">Замір</Badge><Badge tone="accent">Проєкт</Badge><Badge tone="peach">Виробництво</Badge><Badge tone="mint">Монтаж</Badge><Badge tone="ok">Підходить</Badge><Badge tone="warn">Невідомо</Badge><Badge tone="bad">Перетин отворів</Badge></div>
          <Note tone="accent">Ціна попередня: на 22.12.2026 з каталогу ВіЯру.</Note><Note tone="warn">Немає монтажних розмірів у документі виробника — статус «невідомо».</Note><Note tone="bad">Полиця перетинає завісу на 4 мм.</Note>
        </div></Card>
      </div>

      <div className="k-grid">
        <Card title="Вибір і дії"><div className="k-stack">
          <Tile title="Swiss Krono 8685 SM" sub="Білий альпійський · корпус" swatch="#f4f3ef" selected={mat === 'w'} onClick={() => smat('w')} />
          <Tile title="Egger U702 ST9" sub="Кашемір сірий · фасади" swatch="#d4c8b8" selected={mat === 'g'} onClick={() => smat('g')} />
          <Tile title="Кухня" sub="Скоро" disabled />
          <Slider label="Рознести" min={0} max={1} step={0.05} value={boom} onChange={sboom} show={Math.round(boom * 100) + ' %'} />
          <div className="k-row"><LinkButton href="#kit" size="sm">Посилання-кнопка</LinkButton><FileButton size="sm" accept=".csv" onFiles={f => toast('Файл: ' + f[0].name, 'ok')}>Завантажити CSV</FileButton></div>
        </div></Card>
        <div className="k-stack">
          <Card title="Вкладки-посилання"><TabLinks label="Приклад розділів" value="a" tabs={[['a', 'Вироби', '#kit'], ['b', 'Спільний розкрій', '#kit'], ['c', 'Пропозиція', '#kit']]} /><p className="k-mut">Кожна вкладка — окрема адреса.</p></Card>
          <Disclosure title="Розгортна картка" note="рідкісні налаштування"><p>Сюди ховають те, що потрібне раз на замовлення.</p></Disclosure>
          <Card title="Вибрана картка" selected><p className="k-mut">Позначка «вибрано» — синя рамка.</p></Card>
        </div>
      </div>

      <Card title="Вікна й повідомлення"><div id="vikna" className="k-row">
        <Button onClick={() => ss('shelf')}>Відкрити вікно</Button><Button onClick={() => toast('Збережено', 'ok')}>Показати «Збережено»</Button><Button variant="danger" onClick={() => toast('Не вдалося зберегти', 'bad')}>Показати помилку</Button><Menu label="Ще дії" icon={<Ico d="M4.5 10h.01M10 10h.01M15.5 10h.01" />} items={[{ label: 'Дублювати', onSelect: () => toast('Дубльовано', 'ok') }, { label: 'Експорт у Excel', onSelect: () => toast('Експорт', 'ok') }, { label: 'Видалити', tone: 'bad', onSelect: () => toast('Видалено', 'ok') }]} />
      </div></Card>
    </Body>
    <ActionBar count={sel.length} onClear={() => ssel([])}><IconButton size="sm" label="Написати клієнтам"><Ico d={I.msg} /></IconButton><IconButton size="sm" label="Змінити етап"><Ico d={I.edit} /></IconButton><IconButton size="sm" tone="bad" label="Видалити вибрані" onClick={() => { toast('Видалено: ' + sel.length, 'ok'); ssel([]) }}><Ico d={I.del} /></IconButton></ActionBar>
    {sheet === 'shelf' && <Sheet title="Нова полиця" onClose={() => ss('')} footer={<><Button onClick={() => ss('')}>Скасувати</Button><Button variant="primary" onClick={() => { ss(''); toast('Полицю додано', 'ok') }}>Додати</Button></>}>
      <NumberField label="Висота від підлоги" value={1200} onCommit={() => { }} /><Switch label="Скляна" checked={false} onChange={() => { }} />
    </Sheet>}
    {sheet === 'order' && <Sheet title="Нове замовлення" onClose={() => ss('')} footer={<><Button onClick={() => ss('')}>Скасувати</Button><Button variant="primary" onClick={() => { ss(''); toast('Приклад: замовлення не створюється', 'ok') }}>Створити</Button></>}>
      <TextField label="Що робимо" value="Шафа" onChange={() => { }} hint="На вітрині — лише вигляд" />
    </Sheet>}
    <Toasts /></div>;
}
