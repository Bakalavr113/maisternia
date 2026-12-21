# Майстерня

Внутрішня CRM меблевої майстерні: клієнти → замовлення → вироби. Поки підтримано шафи.

```bash
npm install
npm run dev     # робота
npm test        # рушій, отвори, пакети, заміри, каталог
npm run build   # один файл dist/index.html, відкривається без сервера
npm run check   # тести, хуки, збірка, екрани
npm run plugin  # dist-plugin/shafy-pid-viyar-<версія>.plugin
```

- `plugin/` — плагін shafy-pid-viyar разом із рушієм (`plugin/engine`). Це єдине джерело формул; `src/engine/engine.gen.js` збирається з нього сам. Карта: `docs/ARKHITEKTURA.md`.
- `src/domain/` — розрахунки без React: `kit.ts` (отвори й пакети, єдине джерело для 3D, присадки, гайда, наклейок і DXF), `calc.ts`, `measure.ts`, `catalog.ts`, `orders.ts`, `commands.ts`, `exporters.ts`, `productTypes.ts` (які навички плагіна працюють з типом виробу).
- `src/ui/` — екрани. `src/store.ts` — збереження в браузері (IndexedDB). Заміна на Supabase зачіпає лише цей файл.
- `.claude/` — оркестратор `/shafa` і агенти, `npm run -s shafa` — команди для них. Опис: `docs/AHENTY.md`, добірка інструментів: `docs/INSTRUMENTY.md`.

## Що де

- **Модель → праворуч:** корпус, стіна, підсвітка, купе. Це поля рушія, програма лише передає їх (`src/ui/Struct.tsx`).
- **Інженерія:** креслення А3 і перевірки (`src/domain/engineering.ts`). Чого немає в паспорті виробника, показано як «довідка», без оцінки.
- **Замовлення → Спільний розкрій, Пропозиція й кошторис:** `src/domain/joint.ts`, Excel без бібліотек — `src/domain/xlsx.ts`.
- **Склад:** залишки плит, іде в розкрій, якщо ввімкнено «Спершу залишки зі складу».
- `src/test/options.test.ts` проганяє кожну опцію. З `OPT_OUT=папка` ще й пише файли для `validate.py`.
