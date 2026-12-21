# Майстерня

Внутрішня CRM меблевої майстерні: клієнти → замовлення → вироби. Поки підтримано шафи.

```bash
npm install
npm run dev     # робота
npm test        # рушій, отвори, пакети, заміри, каталог
npm run build   # один файл dist/index.html, відкривається без сервера
```

- `engine-src/` — рушій плагіна shafy-pid-viyar, копія. Формули правлять у плагіні, сюди копіюють папку `engine`. Файл `src/engine/engine.gen.js` збирається сам.
- `src/domain/` — розрахунки без React: `kit.ts` (отвори й пакети, єдине джерело для 3D, присадки, гайда, наклейок і DXF), `calc.ts`, `measure.ts`, `catalog.ts`, `orders.ts`, `commands.ts`, `exporters.ts`, `productTypes.ts` (які навички плагіна працюють з типом виробу).
- `src/ui/` — екрани. `src/store.ts` — збереження в браузері (IndexedDB). Заміна на Supabase зачіпає лише цей файл.
- `.claude/` — оркестратор `/shafa` і агенти, `npm run -s shafa` — команди для них. Опис: `docs/AHENTY.md`, добірка інструментів: `docs/INSTRUMENTY.md`.
