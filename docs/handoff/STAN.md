# Стан на 22.12.2026

## Гілки
main = 24ef250 — дизайн-система (kit), нова оболонка (Page), 3D у темі, меню «Дані».
Відкрита: `vse-na-kit` — усі екрани на kit, `legacy.css` 60 рядків (структура + білий аркуш); check зелений; чекає «так» власника.

## Зроблено нещодавно
- `src/ui/kit`: токени (світла/темна тема, референс `docs/ref/crm-leads-list.png`), Button, LinkButton, FileButton, IconButton, TextField, NumberField, Select, Switch, Checkbox, Segmented, Tabs, TabLinks, Chip/ChipGroup, Menu, Slider, Card (selected), Disclosure, Tile, Stat, Badge, Note, Empty, Table+ActionBar, Sheet, toast, useForm, Hero/Body/Surface, ThemeSwitch. Вітрина `#kit`.
- `src/ui/Page.tsx`: шапка з навігацією на всіх екранах, `STATUS_TONE` для етапів.
- `bits.tsx` — обгортки над kit (Num/Sel/Txt/Chk/Modal/CopyBtn).
- 3D: тло й підлога з `SCENE`, знімок для клієнта завжди світлий.
- Агенти FE/BE/QA (`fe-kit`, `fe-ekrany`, `fe-3d`, `be-rushii`, `qa-testy`, `qa-vizual`, `qa-recenzent`), навички `fe`, `peredacha`.

## Далі
1. Злити `vse-na-kit`. Низькі вади вигляду — `.handoff/vse-na-kit/qa-vizual.md` (локально): таблиці «Деталі»/«Фурнітура» на 390 гортаються без підказки, бліді вимкнені кнопки, шапка виробу на 390.
2. Робота над UX і продуктом (власник: «далі UX і продукт в цілому»).
3. Відомі недоробки продукту: сканер ВіЯру на живому сайті; картки монтажу дошки й обмежувача — чернетки; секції лише однакової ширини; плити корпусу не тягнуться окремо в 3D; тумби, кухні, обшивка — у рушії, не в програмі; ШІ «Помічника» з живим ключем не перевірено.

## Рішення (чому так)
- «Заміри» — форма, не документ: без `.doc`, на картках kit.
- У пропозиції 1790 мм проти ніші 1800 — це ширина корпусу після монтажних зазорів, не помилка (перевірити з власником, якщо сумнів).
- Друк (гайд, креслення, наклейки, пропозиція) лишається чорно-білим; на екрані в темній темі — білий аркуш.
- Скло — лише для того, що поверх (вікна, меню, панель дій, повідомлення); картки суцільні.
- Межі чисел у полях не вигадуються: приходять з рушія як min/max.
- Субагент не запускає субагентів: команду збирає `/rozrobka`.
- Пуш через SSH-адресу (`git@github.com:Bakalavr113/maisternia.git`): у `origin` HTTPS без токена.

## Відкриті питання до власника
- Перемкнути `origin` на SSH? Видалити злиті гілки `dyzain-systema`, `obolonka`, `panel-3d`?
- `gh auth login` — щоб бачити CI.
- Mobbin: увійти через `/mcp` → mobbin → Authenticate.

## Як перевірити
`PATH="$PWD/.venv/bin:$PATH" npm run check` (pytest із `.venv`). Вітрина: `npm run build`, потім `dist/index.html#kit`.
