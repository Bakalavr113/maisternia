---
name: fe
description: FE-лід «Майстерні»: як ділити роботу з інтерфейсом між fe-kit, fe-ekrany, fe-3d і в якому порядку. Використовувати в /rozrobka, коли зміна торкається src/ui.
---
# FE: дизайн-система й екрани

## Шари інтерфейсу
| Шар | Де | Хто |
|---|---|---|
| Токени: колір, скло, радіуси, тіні, шрифт, рух, світла й темна тема | `src/ui/kit/tokens.css` | `fe-kit` |
| Компоненти й перевірка полів | `src/ui/kit/index.tsx`, `kit.css`, `validate.ts`, `theme.ts` | `fe-kit` |
| Вітрина всіх компонентів | `#kit` → `src/ui/KitPage.tsx`, тест `tests/e2e/kit.spec.ts` | `fe-kit` |
| Каркас екрана: шапка, навігація, тема, копія даних; кольори етапів `STATUS_TONE` | `src/ui/Page.tsx` | `fe-ekrany` |
| Перехідні стилі старих класів (лише екран, лише `.k-app`) | `src/ui/kit/legacy.css` | `fe-kit` |
| Екрани, панелі, форми, гайд, документи | `src/ui/*.tsx` | `fe-ekrany` |
| 3D | `Viewer3D.tsx`, `shapes.ts`, `mech.ts` | `fe-3d` |

## Порядок
1. Бракує компонента чи стану → спершу `fe-kit` (компонент + вітрина + тест), потім екран.
2. `fe-ekrany` і `fe-3d` можна пускати паралельно, якщо вони не пишуть в один файл (`ItemPage.tsx` спільний — по черзі).
3. Після них — `qa-vizual` (знімки, тема, 390 px), потім `qa-recenzent`.

## Компоненти (`import { … } from './kit'`)
Екран програми: `<Page cur="#board" title="…" actions={…}>` (з `Page.tsx`) — він сам ставить `Hero`, `Body`, `Surface`, тему й копію даних. Без `title` шапка компактна (замовлення, виріб). `bare` — без білої картки.
`Button` (primary | secondary | ghost | danger, sm, loading, icon) · `IconButton` (label обовʼязковий; line — з обведенням; tone="bad") · `TextField` (area, type) · `NumberField` (unit, min, max; пише після Enter або виходу з поля) · `Select` · `Switch` · `Checkbox` · `Segmented` · `Tabs` · `LinkButton` (посилання/завантаження) · `FileButton` · `Slider` · `Tile` (плитка вибору) · `Disclosure` (розгортна картка) · `TabLinks` (вкладки-адреси) · `Chip` (дія або перемикач `pressed`) + `ChipGroup` (група з підписом) · `Menu` (рідкі дії за кнопкою-значком) · `SearchField` · `Avatar` · `Table` (вибір рядків) + `ActionBar` (плаваюча панель дій над вибраним) · `Glass` · `Card` · `Stat` · `Badge` (tone: ok, warn, bad, accent, violet, mint, peach) · `Note` · `Empty` · `Sheet` · `toast()` + `<Toasts/>` · `useForm(init, rules)` · `ThemeSwitch`.
Списки з фільтрами (каталог, склад, далі — клієнти й замовлення): `ListLayout` (ліва панель, що плавно згортається й памʼятається; ряд інструментів; сторінка стоїть, панель і список гортаються окремо; на телефоні — вікно «Фільтри» з «Показати N»), `FilterGroup` (прапорці з кількістю, «Ще N»), `SideNav` (розділи з кількістю). Вигляд «сітка/таблиця» — `Segmented iconOnly` зі значками lucide. Видалення — двома натисканнями, кілька — вибором у `Table` + `ActionBar`.
Правила полів: `need`, `range(min, max, unit)`, `phoneUA`, `email`, `maxLen(n)`, `parseNum`.

## Форма
```tsx
const f = useForm({ name: '', phone: '' }, { name: [need], phone: [need, phoneUA] });
<form ref={f.form} noValidate onSubmit={f.submit(v => save(v))}>
  <TextField label="Імʼя" {...f.field('name')} />
  <Button type="submit" variant="primary">Зберегти</Button>
</form>
```
Помилку видно після виходу з поля або спроби зберегти; фокус стає на перше хибне поле.

## Правила
- Класи `k-*`, тон `t-*`.
- Одна головна дія (primary) на екрані. Кнопка називає дію.
- Картки суцільні (`--k-surface`); скло — для того, що пливе поверх: вікна, панель дій, повідомлення, елементи в шапці. Друк чорно-білий, як був.
- Етапи замовлення мають сталі тони — лише з `STATUS_TONE` у `Page.tsx`, не задавати вручну.
- `bits.tsx` (`Num`, `Sel`, `Txt`, `Chk`, `Modal`, `CopyBtn`) — тонкі обгортки над kit для старих екранів. Новий код бере kit напряму.
- Усі екрани вже на kit. `legacy.css` лишає лише структурні класи (дошка `.board/.oc`, картки `.pc/.ci/.var`, чат, історія) і білий аркуш документів — нового туди не додавати. Документи `.doc`, `.book`, `.dwg` на екрані — білий аркуш у будь-якій темі; друк — `style.css`, не чіпати.
- Тема в JS: `isDark()`, `onTheme(cb)`; кольори 3D — `SCENE` у `kit/theme.ts` (three.js не читає CSS).
- E2E шукають поля за підписом: `field(page, 'Ширина ніші')` з `tests/e2e/helpers.ts`.
- Ширина 390 px без горизонтальної прокрутки, обидві теми, `prefers-reduced-motion` і `prefers-reduced-transparency` враховано в токенах.
- Референс вигляду: `docs/ref/crm-leads-list.png`. Ідеї: Mobbin (MCP `mobbin`, якщо підключено). Беремо патерн, а не чужий бренд.
