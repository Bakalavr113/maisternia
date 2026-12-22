// Вітрина дизайн-системи (#kit): кожен компонент у всіх станах. Тут перевіряють вигляд у темі й на телефоні, перш ніж нести в екрани.
import { useState } from 'react';
import { Badge, Button, Card, Checkbox, email, Empty, Glass, IconButton, maxLen, need, Note, NumberField, phoneUA, Segmented, Select, Sheet, Stat, Switch, Tabs, TextField, ThemeSwitch, toast, Toasts, useForm } from './kit';

const Plus = () => <svg viewBox="0 0 20 20" aria-hidden="true" width="16" height="16"><path d="M10 4v12M4 10h12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>;
const SECS = [['knopky', 'Кнопки'], ['polia', 'Поля й перевірка'], ['peremykachi', 'Перемикачі'], ['poverkhni', 'Картки й значки'], ['vikna', 'Вікна й повідомлення']] as const;

export function KitPage() {
  const [sheet, ss] = useState(false), [busy, sb] = useState(false), [sw, ssw] = useState(true), [ck, sck] = useState(false), [seg, sseg] = useState<'a' | 'b' | 'c'>('a'), [tab, stab] = useState<'one' | 'two'>('one'), [w, sw2] = useState<number | null>(600);
  const f = useForm({ name: '', phone: '', mail: '', source: 'Instagram', note: '' }, { name: [need], phone: [need, phoneUA], mail: [email], note: [maxLen(300)] });
  return <div className="k-app"><div className="k-shell">
    <Glass as="nav" className="k-side" aria-label="Розділи вітрини"><div className="k-brand">Майстерня · UI</div>{SECS.map(([id, n]) => <a key={id} href={'#kit'} onClick={e => { e.preventDefault(); document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' }) }}>{n}</a>)}<a href="#board">← До програми</a></Glass>
    <div className="k-main">
      <Glass as="header" className="k-top"><h1>Дизайн-система</h1><ThemeSwitch /></Glass>
      <div className="k-stats"><Stat label="Замовлень у роботі" value="4" note="приклад" /><Stat label="Готові до монтажу" value="2" note="+1 за тиждень" tone="ok" /><Stat label="Прострочено" value="1" note="потрібна увага" tone="bad" /></div>

      <Card title="Кнопки"><div id="knopky" className="k-stack">
        <div className="k-row"><Button variant="primary">Зберегти</Button><Button>Скасувати</Button><Button variant="ghost">Детальніше</Button><Button variant="danger">Видалити</Button><Button disabled>Недоступно</Button></div>
        <div className="k-row"><Button variant="primary" size="sm" icon={<Plus />}>Додати полицю</Button><Button size="sm">Мала</Button><Button variant="primary" loading={busy} onClick={() => { sb(true); setTimeout(() => sb(false), 1200) }}>{busy ? 'Рахую…' : 'Порахувати'}</Button><IconButton label="Додати"><Plus /></IconButton><IconButton label="Додати мала" size="sm"><Plus /></IconButton></div>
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

      <Card title="Перемикачі"><div id="peremykachi" className="k-stack">
        <Switch label="Доводчики на дверях" hint="Плавне закривання" checked={sw} onChange={ssw} /><Switch label="Недоступний перемикач" checked={false} onChange={() => { }} disabled />
        <Checkbox label="Показати отвори" checked={ck} onChange={sck} />
        <Segmented label="Вид" value={seg} options={[['a', 'Спереду'], ['b', 'Збоку'], ['c', '3/4']]} onChange={sseg} />
        <Tabs label="Приклад вкладок" value={tab} tabs={[['one', 'Модель'], ['two', 'Деталі й розкрій']]} onChange={stab} />
        <p className="k-mut">Вкладка: {tab === 'one' ? 'Модель' : 'Деталі й розкрій'}</p>
      </div></Card>

      <Card title="Картки й значки"><div id="poverkhni" className="k-stack">
        <div className="k-row"><Badge>Чернетка</Badge><Badge tone="accent">У роботі</Badge><Badge tone="ok">Підходить</Badge><Badge tone="warn">Невідомо</Badge><Badge tone="bad">Перетин отворів</Badge></div>
        <Note tone="accent">Ціна попередня: на 22.12.2026 з каталогу ВіЯру.</Note><Note tone="warn">Немає монтажних розмірів у документі виробника — статус «невідомо».</Note><Note tone="bad">Полиця перетинає завісу на 4 мм.</Note>
        <Glass strong><Empty title="Ще немає виробів">Додайте шафу, тумбу чи кухню до замовлення.</Empty></Glass>
      </div></Card>

      <Card title="Вікна й повідомлення"><div id="vikna" className="k-row">
        <Button onClick={() => ss(true)}>Відкрити вікно</Button><Button onClick={() => toast('Збережено', 'ok')}>Показати «Збережено»</Button><Button variant="danger" onClick={() => toast('Не вдалося зберегти', 'bad')}>Показати помилку</Button>
      </div></Card>
    </div>
  </div>
  {sheet && <Sheet title="Нова полиця" onClose={() => ss(false)} footer={<><Button onClick={() => ss(false)}>Скасувати</Button><Button variant="primary" onClick={() => { ss(false); toast('Полицю додано', 'ok') }}>Додати</Button></>}>
    <NumberField label="Висота від підлоги" value={1200} onCommit={() => { }} /><Switch label="Скляна" checked={false} onChange={() => { }} />
  </Sheet>}
  <Toasts /></div>;
}
