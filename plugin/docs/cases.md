# Бібліотека кейсів: кухні, тумби, вологі зони, HPL, акрил

Рушій плагіна рахує лише розпашні шафи. Для інших виробів цей файл дає перевірені правила з документації виробників. Числа для таких виробів рахуються вручну, тож кожне треба показувати з джерелом і позначати, що автоматичної перевірки для нього немає.

## Кухні
| Параметр | Значення | Джерело |
| --- | --- | --- |
| Нижній корпус | висота 720 мм, глибина 560–561 мм | nobilia: https://www.nobilia.de:443/fileadmin/assets/downloads/nobilia_typenuebersicht_kurztypenliste_EN.pdf |
| Цоколь | 70, 100, 150 або 200 мм (стандарт 150) | там само |
| Висота робочої поверхні | ~870–910 мм із цоколем 150 і стільницею 20–40 мм | https://kitchinsider.com/?p=1129 |
| Верхні шафи | глибина ~300 мм; висоти 570, 720, 900 мм | https://arcadium3d.com/articles/standard-kitchen-cabinet-sizes-eu-uk-us |
| Пенали | 1970 або 2150 мм | https://www.cutmy.co.uk/ideas-advice/kitchen-unit-sizes/ |
| Відстань від стільниці до верхніх | 500–550 мм | https://www.homestyler.com/article/optimal-kitchen-dimensions-and-ergonomic-design |
| Технологічний зазор за нижніми | ~57 мм під комунікації; верхні — 14 мм | https://www.unitsonline.co.uk/assets/unit-specifications-uol.pdf |

## Вологі зони (ванна, мийка)
- Плита: ДСП типу P3 за EN 312 / ЛДСП на P3 за EN 14322 — для «вологих умов». Egger: P3 годиться, якщо відносна вологість понад 85% лише кілька тижнів на рік, і конструкція має швидко віддавати вологу (https://www.scribd.com/document/876559986/Mfc-Data-Sheet, https://www.egger.com/en/interior/product-detail/EURODEKORE1P3?country=GB).
- Крайка на ПУР-клеї — водостійка (https://res.cloudinary.com/kitchens-bedrooms/image/upload/v1731923201/documents/wardrobe-shelf-units-nretail).
- Слабкі місця: відкриті торці внизу, виріз під мийку, чашки петель, отвори під труби й кріплення — їх герметизують до монтажу (https://welbm.co.uk/moisture-resistant-mdf-bathroom-cabinets/).
- У шафу під мийку — захисний піддон з бортом (https://shop.nobilia.de/en/products/wasserschutzmatte-fuer-spuelenunterschraenke).
- Опори: корпус не ставити дном на мокру підлогу; регульовані ніжки або підвісний монтаж.

## HPL і компакт-плита
- Fundermax Max Compact Interior — HPL за EN 438, двосторонній, для санвузлів, кухонних стільниць і фасадів; формати 2800×1300 і 4100×1300 мм; білий сердечник 4–15 мм (https://source.thenbs.com/product/max-compact-interior/d1NLxt5n3Znkfk5Qm1UQkm, https://direct.source.thenbs.com/product/max-compact-interior-white-core/65qB351F8cKzmg6WZHE8kT/i4BS6PN8KNaBWqxzbVp4Hh).
- Обробка, кріплення, вирізи під мийку — за інструкцією виробника (https://www.fundermax.com/Downloads/Technische%20Informationen/PR.013_Arbeitsplatten%20Verarbeitungsrichtlinie_Brosch%C3%BCre_EN.pdf, загальна: https://www.fundermax.com/Downloads/Technische%20Informationen/PR.010_Interior%20Technik%20HPL%20%26%20Aptico_Brosch%C3%BCre_EN.pdf).
- Компакт не ріжуть на звичайному обладнанні для ЛДСП без погодження з сервісом: уточнюйте у Віяра чи іншого сервісу.
- Альтернатива для вологих фасадів і стільниць — HPL, наклеєний на P3 (Pfleiderer Duropal Element P3: https://www.pfleiderer.com/file_pim/Dokumente/technical-data-duropal-element-p3-im0040384.pdf).

## Акрил (глянцеві й матові фасади)
- REHAU RAUVISIO brilliant — акриловий ламінат 0,7–0,8 мм на плиті з балансуючим шаром такої ж товщини проти жолоблення; крайка в тон, лазерна або гарячим повітрям (https://www.rehau.com/downloads/617326/rauvisio-brilliant.pdf, https://www.rehau.com/downloads/888132/rauvisio-crystal-fact-sheet.pdf).
- Фасади з акрилу замовляють готовими плитами-заготовками; деталізацію (розміри, крайка) звіряють із технічною інструкцією виробника плити.

## Фурнітура: що каже документація
- Кількість петель визначає насамперед вага фасаду, а також розміри й матеріал; для високих вузьких дверей — більше петель (Blum: https://ea.blum.com/en/number-of-hinges/). Таблиці Blum і Grass наведено для фасаду шириною 600 мм.
- TIP-ON: коротка версія — для фасадів до ~1300 мм, довга — від ~1300 мм; ставити не далі ~300 мм від місця натискання; потрібен пробний монтаж (https://online.flippingbook.com/view/1007601/392-393/, https://www.scribd.com/doc/256140207/Tipon-Doors-blum).
- Мініфікс 15: корпус Ø15, глибина 12,5 мм для плит від 16 мм, отвір під шток Ø5/7/8, відстань від краю 24 або 34 мм (https://www.dkhardware.com/hafele-26225533-connector-housing-minifix-15-8-mm-125-mm-05-mm-16-mm-nickel-plated-nickel-plated-product-6530899.html, https://homedecorhardware.com/hf-262-26-070.html). Рушій цю присадку не генерує.

## Джерела 3D/CAD
- **Фурнітура (інженерні дані з присадкою):** Blum CAD/CAM Data Service і Product Database — 3D, 2D-виробничі креслення, монтажні ситуації (https://www.blum.com/su/en/services/industrial-production/cad-cam-dataservice/); Hettich CAD — завантаження з eShop і бібліотеки для imos, Cabinet Vision, TopSolid, Pytha, PaletteCAD (https://www.hettich.com/en-ae/services/hettich-cad).
- **Декори:** Egger Virtual Design Studio і пакети даних декорів для CAD через myEGGER (https://www.egger.com/en/furniture-interior-design/decorative-collection/planning-and-visualization).
- **Меблі з робочими дверима й шухлядами (SketchUp Dynamic Components):** колекції KraftMaid у 3D Warehouse (https://forums.sketchup.com/t/kitchen-component/118421), SketchData Frameless Dynamic Components (https://modelnet.cs.princeton.edu/data/drawer/drawer_000000940/drawer_000000940_detail.html), повністю деталізована кухня з DC (https://embed-3dwarehouse-classic.sketchup.com/model/u7daefb9c-ebed-464a-8a16-320fdf3460ca/Full-detailed-kitchen-with-dynamic-components).
- **Візуалізаційні моделі (CGTrader, Sketchfab, Superhive)** — для картинок, а не для конструкції: частина з них не має внутрішнього наповнення (наприклад, https://www.cgtrader.com/3d-models/interior/bathroom/vanity-005). Розміри й конструкцію з них не брати.

## Наступні модулі рушія (дослідження 16.12.2026, ще не генеруються)
### Кутові модулі кухні
- Глухий кут з викатним механізмом Kessebohmer LeMans II: серія 40 — мінімальна внутрішня ширина корпусу 30¾" (≈ 781 мм), проріз ≥ 14¼" (≈ 362 мм) × глибина 19¾" (≈ 502 мм) × висота 21½" (≈ 546 мм), фасад має відчинятися ≥ 85°, навантаження 25 кг на полицю; серія 45 — проріз ≥ 16½" (≈ 419 мм), внутр. ширина ≥ 32¼" (≈ 819 мм) (cabinetparts.com, build.com). Перевірка мусить брати ці числа з паспорта обраної серії.
- Для генерації: модуль «кут-глухий» з шириною корпусу, прорізом, стороною (ліва/права), добірною планкою біля сусіднього модуля, щоб фасади не бились.
### Шафи-купе (розсувні двері) — з версії 0.8.0 рахує рушій (`doors: "2"`)
- Віяр, нижньоопорні Starke: внутрішній простір 100 мм, наповнення 4–10 мм (товще — чверть), двері до 3500×1500 мм, понад 1000 мм ділити на секції, висота до ширини 2:1–3:1, ролики 50 або 80 кг (https://viyar.ua/ua/articles/kakimi_byvayut_razdvizhnye_sistemy_starke/). Монтажна інструкція Віяра: верхня напрямна врівень з краєм даху, саморізи за 50 мм від боковин і далі до 700 мм; нижня на двосторонньому скотчі, за 10 мм від краю (Комбі, Combi Line, Slim, Slim Line, Квадро, Wave) або 19 мм (Люкс, Престиж, Люкс Лайт, Ray, Compact); регулювання шестигранником 4 мм; кривизна прорізу до 18 мм без дотягувача, до 13 мм з ним (files.viyar.ua, «Інструкція з монтажу нижньоопорних дверей Starke»).
- Формули Starke відновлено 21.12.2026 з контрольних розрахунків калькулятора https://vestrum.ua/system-wardrobe (проріз 1800×2400): w = (W + ov·(n−1))/n, ручка H − 42, ЛДСП 10 мм: h − 70 і w − fw, скло на 3 мм менше. ov/fw: Люкс 26/36, Престиж 40/42, Slim і Slim Line 33/25, Квадро 50/65, Комбі 39/45, Combi Line 34/38. Це не паспорт Віяра: перед замовленням звіряти з ViyarPro.
- Верхньоопорні: офіційні таблиці Віяра — files.viyar.ua/file/instrukcii/starke/raschet-rs-glatt.xlsx (Glatt: двері 700–1500 мм, до 2700 мм, 16–46 мм, до 80 кг, 90 мм до стелі) і .../hettich/tl_l.proschet.dlya_2_i_3_dvernogo_shkafa.xlsx (TopLine L). Обидві в рушії: `doors: "3"`.
- Версаль: w = (W + 26·(n−1) − 2·h1)/n для ручки 0621, 32 замість 26 для 0606; h = H − 40; напрямна W − 2 (https://cdn.mdm-complect.ru/img_catalog/cupe/versal/raschet-Versal.pdf).
- Верхньоопорні Hettich TopLine L (двері до 50 кг, 2600 мм, ширина 550–1500 мм) і Starke Glatt — накладні двері, `doors: "3"`. Отвори під ролики в дверях таблиці не дають: розмітка за шаблоном комплекту.
- Ширина дверей залежить від профілю системи: напр. INTEGRO — для 2 дверей w = (W + 41 − 2·h1)/2 для профілю 1, (W + 27 − 2·h1)/2 для профілю 2, де W — ширина прорізу (довжина напрямної), h1 — параметр профілю; для 3 і 4 дверей — свої формули (mdm-complect.ru, INTEGRO). Отже, розрахунок купе — тільки через таблицю обраної системи, без «універсальної» формули.
- Двері в закритому стані перекриваються (зазвичай 2–5 см залежно від профілю) — це «мертва зона» для шухляд: шухляда не має стояти за перекриттям (teletype.in, mebel-spb).
