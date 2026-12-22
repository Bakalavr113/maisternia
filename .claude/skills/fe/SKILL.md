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
| Екрани, панелі, форми, гайд, документи | `src/ui/*.tsx` | `fe-ekrany` |
| 3D | `Viewer3D.tsx`, `shapes.ts`, `mech.ts` | `fe-3d` |

## Порядок
1. Бракує компонента чи стану → спершу `fe-kit` (компонент + вітрина + тест), потім екран.
2. `fe-ekrany` і `fe-3d` можна пускати паралельно, якщо вони не пишуть в один файл (`ItemPage.tsx` спільний — по черзі).
3. Після них — `qa-vizual` (знімки, тема, 390 px), потім `qa-recenzent`.

## Компоненти (`import { … } from './kit'`)
Каркас сторінки: `Hero` (темна шапка: бренд, навігація, заголовок, пошук, головна дія) → `Body` → `Surface`/`Card`.
`Button` (primary | secondary | ghost | danger, sm, loading, icon) · `IconButton` (label обовʼязковий; line — з обведенням; tone="bad") · `TextField` (area, type) · `NumberField` (unit, min, max; пише після Enter або виходу з поля) · `Select` · `Switch` · `Checkbox` · `Segmented` · `Tabs` · `SearchField` · `Avatar` · `Table` (вибір рядків) + `ActionBar` (плаваюча панель дій над вибраним) · `Glass` · `Card` · `Stat` · `Badge` (tone: ok, warn, bad, accent, violet, mint, peach) · `Note` · `Empty` · `Sheet` · `toast()` + `<Toasts/>` · `useForm(init, rules)` · `ThemeSwitch`.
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
- Класи `k-*`, тон `t-*`. Старий `style.css` і `bits.tsx` — до переведення екранів; нові екрани їх не беруть.
- Одна головна дія (primary) на екрані. Кнопка називає дію.
- Картки суцільні (`--k-surface`); скло — для того, що пливе поверх: вікна, панель дій, повідомлення, елементи в шапці. Друк чорно-білий, як був.
- Етапи замовлення мають сталі тони: замір — violet, проєкт — accent, виробництво — peach, монтаж — mint, готово — ok.
- Ширина 390 px без горизонтальної прокрутки, обидві теми, `prefers-reduced-motion` і `prefers-reduced-transparency` враховано в токенах.
- Референс вигляду: `docs/ref/crm-leads-list.png`. Ідеї: Mobbin (MCP `mobbin`, якщо підключено). Беремо патерн, а не чужий бренд.
