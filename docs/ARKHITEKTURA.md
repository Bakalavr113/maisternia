# Архітектура

```
maisternia/
├── plugin/                  плагін shafy-pid-viyar для Claude, ставиться з цього ж репо
│   ├── engine/              ЄДИНЕ джерело формул: шафа, кухня, тумби, LED, розкрій + validate*.py
│   ├── skills/ docs/        навички плагіна й довідники норм
│   └── hooks/               перевірка після збереження проєкту, Stop-хук без ШІ
├── src/                     програма «Майстерня» (React)
│   ├── domain/              логіка без React: calc, kit, engineering, joint, variants…
│   ├── ui/                  екрани, 3D, гайд, документи
│   ├── engine/engine.gen.js зібраний з plugin/engine, руками не правити
│   └── test/                vitest; opts.ts — усі опції панелей
├── tests/e2e/               Playwright на dist/index.html
├── tests/hooks/             pytest для хуків плагіна
├── montazh/                 картки монтажу товарів (схеми виробників)
├── scripts/                 sync-engine, build-plugin, хуки проєкту, CLI для агентів
├── .claude/                 правила для Claude Code: навички, агенти, хуки, плагіни
└── .github/workflows/ci.yml перевірка кожного pull request
```

## Шари
1. **Рушій** (`plugin/engine`) рахує все з файлу проєкту. Той самий код працює в плагіні, у браузері й у тестах.
2. **Незалежна перевірка** (`validate.py`) написана окремо й ловить помилки рушія.
3. **Домен** (`src/domain`) переводить налаштування програми в проєкт рушія, збирає отвори, пакети, інженерні перевірки, замовлення.
4. **Екрани** (`src/ui`) лише показують і передають зміни. Кожна зміна йде в історію виробу.

## Claude Code
| Що | Де | Для чого |
|---|---|---|
| Правила | `CLAUDE.md` | коротко, обов'язково для всіх |
| Оркестратори | `/rozrobka`, `/shafa` | розробка коду; робота зі шафою клієнта |
| Навички | `rushii`, `3d`, `dyzain`, `hayd`, `testy`, `reliz` | як робити в кожній частині |
| Субагенти розробки | `rushiinyk`, `ekrany`, `testuvalnyk` — sonnet/haiku; `recenzent` — sonnet, лише читає | паралельна робота й незалежне рев'ю |
| Агенти шафи | 11 у `.claude/agents`, див. `docs/AHENTY.md` | проєктування для клієнта |
| Хуки проєкту | `scripts/hook-pre.mjs`, `scripts/hook-post.mjs` | заборона правити згенероване; перебудова рушія |
| Хуки плагіна | `check_project.py`, `stop_check.py` | перевірка проєкту; відповідь із цінами без ШІ |
| Плагіни | `shafy-pid-viyar@maisternia`, `superpowers` | у `.claude/settings.json`, вмикаються для всіх, хто відкриє репо |
| MCP | за потреби, див. `docs/INSTRUMENTY.md` | кожен займає місце в розмові |

## Перевірки перед злиттям
`npm run check` локально; на GitHub те саме плюс 150 випадкових шаф через `validate.py`.
