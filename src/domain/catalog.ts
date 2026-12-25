import type { CatalogItem } from './types';
export const CHECKED = '2026-12-21';
const V = 'https://viyar.ua/ua/catalog/';
// Плити: перші сторінки розділів Egger, Kronospan, Swiss Krono, Saviola (viyar.ua, Ужгород). Колір на екрані приблизний, підібраний за назвою.
type B = [string, string, string, number, string, 0 | 1, string, number?, [number, number]?];
const B: B[] = [
  ['Egger', 'W1000 ST9', 'Білий преміум', 4778.58, '#f4f3ee', 0, 'egger_w_1000_belyy_premium_st9_rumyniya_2800kh2070kh18mm/'],
  ['Egger', 'W980 SM', 'Білий платиновий', 3986.88, '#efefec', 0, 'egger_w_980_belyy_platinovyy_platinovyy_belyy_sm_rumyniya_18mm/'],
  ['Egger', 'U702 ST9', 'Кашемір сірий', 5059.68, '#cfc4b6', 0, 'egger_u702_st9_kashemir_seryy_kashemir_18_mm/'],
  ['Egger', 'F186 ST9', 'Бетон Чикаго світло-сірий', 6785.40, '#b4b2ad', 0, 'egger_f_186_beton_chikago_svetlo_seryy_st9_2800kh2070kh18mm/'],
  ['Egger', 'H3303 ST10', 'Дуб Гамільтон натуральний', 5999.52, '#b98f62', 1, 'egger_h3303_st10_dub_gamilton_arlington_naturalnyy_18mm/'],
  ['Egger', 'H1180 ST37', 'Дуб Галіфакс натуральний', 9909.30, '#a87b4f', 1, 'egger_h_1180_dub_galifaks_naturalnyy_st37_2800kh2070kh18mm/'],
  ['Egger', 'H3322 ST17', 'Дуб Ровато натуральний світлий', 5999.52, '#c7a67c', 1, 'dsp-lam-egger-h3322-dub-rovato-naturalniy-svitliy-st17-new-2800kh20270kh18mm/'],
  ['Egger', 'H3430 ST22', 'Сосна Аланд біла', 5999.52, '#ddd6ca', 1, 'egger_h_3430_sosna_aland_belaya_st22_2800kh2070kh18mm/'],
  ['Egger', 'H3860 ST9', 'Клен цукровий шампань', 5999.52, '#d9bd96', 1, 'egger_h_3860_klyen_sakharnyy_shampan_st9_2800kh2070kh18mm/'],
  ['Egger', 'H3003 ST19', 'Дуб Норвіч', 7190.04, '#b3946f', 1, 'dsp-lam-egger-h-3003-dub-norvich-st19-2800kh2070kh18-mm/'],
  ['Egger', 'H1910 ST9', 'Бук Віллоу', 5071.26, '#cda579', 1, 'dsp-lam-egger-h-1910-buk-villou-st9-2800kh2070kh18-mm/'],
  ['Egger', 'U163 ST9', 'Каррі жовтий', 6785.40, '#c69a3c', 0, 'dsp-lam-egger-u-163-karri-zheltyy-st9-2800kh2070kh18-mm/'],
  ['Egger', 'U963 ST9', 'Діамант сірий, 25 мм', 7661.82, '#4f5051', 0, 'egger_u_963_diamant_siriy_antratsit_st9_2800kh2070kh25mm/', 25],
  ['Kronospan', 'K355 PW', 'Дуб Гранж платиновий', 4295.28, '#b0a18e', 1, 'dsp_kronospan_k355_pw_dub_granzh_platinovyy_2800kh2070kh18mm/'],
  ['Kronospan', 'K357 PW', 'Дуб Кастелло сірий', 4295.28, '#9d9486', 1, 'dsp_kronospan_k357_pw_dub_kastello_seryy_2800kh2070kh18mm/'],
  ['Kronospan', 'K356 PW', 'Дуб Гранж пісочний', 4295.28, '#c0a27b', 1, 'dsp_kronospan_k356_pw_dub_granzh_pesochnyy_2800kh2070kh18mm/'],
  ['Kronospan', 'K354 PW', 'Дуб Гранж колоніальний', 4295.28, '#8c6b4a', 1, 'dsp_kronospan_k354_pw_dub_granzh_kolonialnyy_2800kh2070kh18mm/'],
  ['Kronospan', 'K351 RT', 'Іржавий камінь', 4939.38, '#77625a', 0, 'dsp_kronospan_k351_rt_rzhavyy_kamen_2800kh2070kh18mm/'],
  ['Kronospan', 'K366 PW', "Дуб Евок скам'янілий", 4142.46, '#8b8379', 1, 'dsp_kronospan_k366_pw_dub_evok_okamenelyy_2800kh2070kh18mm/'],
  ['Kronospan', 'K010 SN', 'Сосна Лофт біла', 4142.46, '#ded9cf', 1, 'kronospan_k010_sn_sosna_loft_belaya_2800kh2070kh18_mm/'],
  ['Kronospan', '0110 SM', 'Білий корпусний, 16 мм', 3662.64, '#f3f2ee', 0, 'kronospan_0110_sm_belyy_belyy_korpusnyy_2800kh2070kh16_mm/', 16],
  ['Swiss Krono', '8685 SM', 'Білий Альпійський', 4025.76, '#f5f5f2', 0, 'dsp_swiss_krono_8685_sm_belyy_alpiyskiy_2800kh2070kh18mm/'],
  ['Swiss Krono', 'U164 PE', 'Антрацитовий', 4108.26, '#3d4043', 0, 'dsp_swiss_krono_u164_pe_antratsitovyy_2800kh2070kh18mm/'],
  ['Swiss Krono', 'U8681 MX', 'Німфея Альба', 4485.78, '#f0eee8', 0, 'swiss_krono_u8681_mkh_nimfeya_alba_2800kh2070kh18_mm/'],
  ['Swiss Krono', '1860 MX', 'Дуб Аппалачі', 4186.92, '#b9976f', 1, 'swiss_krono_1860_mx_dub_appalachi_2800kh2070kh18mm/'],
  ['Swiss Krono', 'D3273 MX', 'Дуб каньйон', 5009.82, '#96754f', 1, 'swiss_krono_d3273_mx_dub_kanon_2800kh2070kh18mm/'],
  ['Swiss Krono', 'D722 PR', 'Горіх', 4086.18, '#7d5a3f', 1, 'swiss_krono_d722_pr_orekh_2800kh2070kh18mm/'],
  ['Swiss Krono', 'D9450 PR', 'Горіх темний', 4485.78, '#5b4030', 1, 'swiss_krono_d9450_pr_orekh_temnyy_2800kh2070kh18mm/'],
  ['Swiss Krono', '4028 OW', 'Сосна Водевіль', 5147.10, '#c9b08a', 1, 'swiss_krono_4028_ow_sosna_vodevil_2800kh2070kh18mm/'],
  ['Swiss Krono', 'D2899 PE', 'Титан', 5147.10, '#8c8d8b', 0, 'swiss_krono_d2899_pe_titan_2800kh2070kh18mm/'],
  ['Swiss Krono', '6921 OW', 'Дуб Сіркесі', 5147.10, '#b89069', 1, 'dsp_swiss_krono_6921_ow_dub_sirkesi_2800kh2070kh18mm/'],
  ['Swiss Krono', '4428 OV', 'Дуб натуральний', 5482.74, '#c09a6b', 1, 'dsp_lam_swiss_krono_4428_ov_dub_naturalnyy_new_2800kh2070kh18_mm_sk_new/'],
  ['Swiss Krono', '3811 OW', 'Горіх Венеція', 5482.74, '#80604a', 1, 'dsp_lam_swiss_krono_3811_ow_orekh_venetsiya_new_2800kh2070kh18_mm_sk_new/'],
  ['Swiss Krono', '4423 OV', 'Металвуд чорний', 6077.76, '#2e2c2b', 1, 'dsp_lam_swiss_krono_4423_ov_metallvud_chernyy_new_2800kh2070kh18_mm_sk_new/'],
  ['Saviola', 'Topmat D70', 'Кашемір', 6280.32, '#c8baa9', 0, 'dsp-saviola-topmat-topmat-d70-kashemir-new-2800x2070x18mm/'],
  ['Saviola', 'Topmat 16F', 'Платиновий', 6280.32, '#d8d6d1', 0, 'dsp_saviola_topmat_topmat_16f_platinovyy_2800kh2120kh18mm/', 18, [2800, 2120]],
  ['Saviola', 'Portland DC7', 'Бетон Кіруна', 9491.58, '#a9a7a2', 0, 'saviola_portland_dc7_beton_kiruna_2800kh2120kh18mm/', 18, [2800, 2120]],
  ['Saviola', 'Artwood D72', 'Дуб натуральний', 8551.14, '#b98e5e', 1, 'dsp_saviola_artwood_artwood_d72_dub_naturalnyy_2800kh2120kh18mm/', 18, [2800, 2120]],
  ['Saviola', 'Vanguard P23', 'Горіх світлий', 10688.88, '#9b7552', 1, 'saviola_vanguard_p23_orekh_svetlyy_2800kh2120kh18mm/', 18, [2800, 2120]],
];
const boards: CatalogItem[] = B.map(b => ({ id: 'b-' + b[0].slice(0, 2) + '-' + b[1].replace(/\W/g, ''), kind: 'board', sub: b[0], name: b[2], brand: b[0], code: b[1], price: b[3], color: b[4], grain: !!b[5], url: V + b[6], thickness: b[7] || 18, sheet: b[8] || [2800, 2070], checked: CHECKED }));
type F = Partial<CatalogItem> & { code: string; name: string; sub: string; brand: string; price: number; url: string };
const f = (kind: CatalogItem['kind'], a: F[]): CatalogItem[] => a.map(x => ({ checked: CHECKED, ...x, id: kind[0] + '-' + x.code, kind, url: V + x.url }));
const fill = f('fill', [
  { code: '46218', sub: 'Кошики', brand: 'Vibo', name: 'Кошик навісний з перегородками 394 мм, графіт (ACLAV40DVGF)', price: 4093.56, fit: [394, 400], size: { w: 394, h: 154 }, needs: 'кріпиться до рами: підберіть раму окремо', url: 'korzina_dlya_odezhdy_navesnaya_s_peregorodkami_metall_394mm_grafit_venus_vibo_aclav40dvgf/' },
  { code: '46764', sub: 'Кошики', brand: 'Vibo', name: 'Кошик навісний 494 мм, графіт (ACLAV48VGF)', price: 2396.94, fit: [494, 500], size: { w: 494 }, needs: 'перевірте, чи потрібна рама', url: 'korzina_dlya_odezhdy_navesnaya_metall_494mm_grafit_venus_vibo_aclav48vgf/' },
  { code: '209012', sub: 'Кошики', brand: 'Muller', name: 'Кошик, металева сітка 661–695 мм, ONYX', price: 6201.18, fit: [661, 695], url: 'koshik-dlya-odyagu-metaleva-sitka-661-695mm-muller-onyx/' },
  { code: '209013', sub: 'Кошики', brand: 'Muller', name: 'Кошик, металева сітка 761–795 мм, ONYX', price: 6537.06, fit: [761, 795], url: 'koshik-dlya-odyagu-metaleva-sitka-761-795mm-muller-onyx/' },
  { code: '220068', sub: 'Кошики', brand: 'Servetto', name: 'Кошик Twin 870–1000 мм, частковий висув', price: 4644.72, fit: [870, 1000], url: 'koshik-dlya-odyagu-twin-870-1000mm-chastkovogo-visuvu-siriy-servetto/' },
  { code: '196005', sub: 'Кошики', brand: 'без марки', name: 'Кошик центральний 600 мм, 540×460×200, сірий', price: 924.12, fit: [560, 600], size: { w: 540, h: 200, d: 460 }, needs: 'межі ширини секції уточніть за рамою', url: 'koshik-tsentralniy-600mm-w-540-l-460-h-200-siriy/' },
  { code: '196004', sub: 'Кошики', brand: 'без марки', name: 'Кошик центральний 600 мм, 540×460×100, сірий', price: 871.20, fit: [560, 600], size: { w: 540, h: 100, d: 460 }, needs: 'межі ширини секції уточніть за рамою', url: 'koshik-tsentralniy-600mm-w-540-l-460-h-100-siriy/' },
  { code: '183484', sub: 'Кошики для білизни', brand: 'без марки', name: 'Кошик для білизни 300 мм, 230×250×580, чорний', price: 324.72, size: { w: 230, h: 580, d: 250 }, url: 'koshik-dlya-bilizni-300mm-w-230-l-250-h-580-chorniy/' },
  { code: '183485', sub: 'Кошики для білизни', brand: 'без марки', name: 'Кошик для білизни 400 мм, 330×250×580, чорний', price: 456.96, size: { w: 330, h: 580, d: 250 }, url: 'koshik-dlya-bilizni-400mm-w-330-l-250-h-580-chorniy/' },
  { code: '183486', sub: 'Кошики для білизни', brand: 'без марки', name: 'Кошик для білизни 500 мм, 430×250×580, чорний', price: 585.24, size: { w: 430, h: 580, d: 250 }, url: 'koshik-dlya-bilizni-500mm-w-430-l-250-h-580-chorniy/' },
  { code: '236510', sub: 'Органайзери', brand: 'Ergobox', name: 'Органайзер під ремені 49×200×472, горіх/беж', price: 2568.30, size: { w: 200, h: 49, d: 472 }, needs: 'ставиться в шухляду або на полицю', url: 'organayzer-pid-remeni-49kh200kh472-gorikh-b-zh-ergobox/' },
  { code: '236509', sub: 'Органайзери', brand: 'Ergobox', name: 'Органайзер для окулярів 49×200×472, горіх/беж', price: 2568.30, size: { w: 200, h: 49, d: 472 }, needs: 'ставиться в шухляду або на полицю', url: 'organayzer-dlya-okulyariv-49kh200kh472-gorikh-bezh-ergobox/' },
  { code: '224701', sub: 'Органайзери', brand: 'Muller', name: 'Вкладка для коштовностей 290×145, CREAM', price: 896.64, size: { w: 290, d: 145 }, url: 'organizatsiya-dlya-koshtovnostey-290-145-muller-cream/' },
  { code: '57754', sub: 'Взуття', brand: 'без марки', name: 'Полиця для взуття з боковим кріпленням 400–700 мм, чорна', price: 435.36, fit: [400, 700], url: 'polka_dlya_obuvi_s_krepleniem_tufelkoy_400_700_mm_khrom_chernaya/' },
  { code: '46224', sub: 'Взуття', brand: 'Vibo', name: 'Поличка дворівнева висувна бічна для взуття, права, Elite', price: 6794.04, size: { h: 580, d: 550 }, url: 'polka_2_kh_ur_vydvizhnaya_bokovaya_dlya_obuvi_pravaya_seraya_elite_vibo_asl2smdxalvg/' },
  { code: '46746', sub: 'Полички', brand: 'Vibo', name: 'Поличка висувна 550–620 мм, графіт/скло, Venus', price: 7622.10, fit: [550, 620], url: 'polka_vydvizhnaya_dlya_odezhdy_550_620mm_grafit_steklo_venus_vibo_acrv55_62gmvgf/' },
  { code: '52790', sub: 'Мікроліфти', brand: 'без марки', name: 'Мікроліфт 350 мм (торцева висувна штанга)', price: 95.88, size: { d: 350 }, url: 'mikrolift_l_350_mm/' },
  { code: '46774', sub: 'Вішалки', brand: 'Vibo', name: 'Вішалки навісні, 6 шт., графіт, Venus', price: 3118.50, url: 'veshalki_dlya_odezhdy_navesnye_6sht_grafit_venus_vibo_appv6vgf/' },
]);
const irons = f('fill', [{ code: '241314', sub: 'Прасувальні дошки', brand: 'Muller', name: 'Прасувальна дошка розкладна 140×340×1300, графіт', price: 7845.06, size: { w: 140, h: 1300, d: 340 }, needs: 'секція щонайменше 200×340 мм і 1830 мм від підлоги', url: 'prasuvalna-doshka-dlya-garderobu-rozkladna140-340-1300mm-grafit-muller/' }]);
const handles = f('handle', [
  { code: '191333', sub: 'Скоба', brand: 'Ferro Fiori', name: 'M 0734.160 чорний браш', price: 263.10, cc: 160, url: 'ruchka-ferro-fiori-m-0734-160-chorniy-brash/' },
  { code: '191334', sub: 'Скоба', brand: 'Ferro Fiori', name: 'M 0734.160 нікель браш', price: 259.86, cc: 160, url: 'ruchka-ferro-fiori-m-0734-160-nikel-brash/' },
  { code: '191343', sub: 'Довга', brand: 'Ferro Fiori', name: 'M 0734.1000 нікель браш', price: 1158.96, cc: 1000, url: 'ruchka-ferro-fiori-m-0734-1000-nikel-brash/' },
  { code: '92497', sub: 'Довга', brand: 'Ferro Fiori', name: 'М 7030.1000 чорний браш', price: 1750.86, cc: 1000, url: 'ruchka_ferro_fiori_m_7030_1000_chernyy_brash/' },
  { code: '222198', sub: 'Довга', brand: 'без марки', name: 'SA.1000 нікель браш', price: 571.14, cc: 1000, url: 'ruchka-sa-1000-nikel-brash/' },
  { code: '246910', sub: 'Скоба', brand: 'Cosma', name: 'M 24039.128 чорний браш', price: 776.82, cc: 128, url: 'ruchka-cosma-m-24039-128-chorniy-brash/' },
  { code: '246906', sub: 'Скоба', brand: 'Cosma', name: 'M 24039.320 сталь браш', price: 1253.70, cc: 320, url: 'ruchka-cosma-m-24039-320-stal-brash/' },
  { code: '246904', sub: 'Довга', brand: 'Cosma', name: 'M 24039.1000 чорний браш', price: 3596.52, cc: 1000, url: 'ruchka-cosma-m-24039-1000-chorniy-brash/' },
]);
const push = f('push', [
  { code: '137361', sub: 'Врізний', brand: 'Hettich', name: 'P2O PIN Strong, довгий хід, білий (9089599)', price: 67.62, url: 'mekhanizm_p2o_pin_strong_belyy_vreznoy_dlinnyy_khod_9089599_hettich/' },
  { code: '137363', sub: 'Накладний', brand: 'Hettich', name: 'P2O PIN Strong, довгий хід, антрацит (9089636)', price: 125.40, url: 'mekhanizm_p2o_pin_strong_antratsit_nakladnoy_dlinnyy_khod_9089636_hettich/' },
  { code: '137348', sub: 'Врізний', brand: 'Hettich', name: 'P2O PIN, короткий хід, сірий (9089602)', price: 116.76, url: 'mekhanizm_p2o_pin_seryy_vreznoy_korotkiy_khod_9089602_hettich/' },
  { code: '137351', sub: 'Накладний', brand: 'Hettich', name: 'P2O PIN, короткий хід, сірий (9089600)', price: 127.92, url: 'mekhanizm_p2o_pin_seryy_nakladnoy_korotkiy_khod_9089600_hettich/' },
]);
// Дрібна фурнітура: кожна ціна зі сторінки товару. date — дата на сторінці, якщо вона там стоїть, інакше день перегляду.
const base = f('other', [
  { code: 'pin', sub: 'Полицетримачі', brand: 'ВіЯр', name: 'Полицетримач Ø5, L=16, цинк', price: .33, url: 'politsetrimach-otsinkovaniy-5x16-mm-n/' },
  { code: 'conf', sub: 'Стяжки', brand: 'ВіЯр', name: 'Конфірмат 7×50, цинк (52559)', price: 1.2, url: 'konfirmaty/' },
  { code: 'cap', sub: 'Заглушки', brand: 'ВіЯр', name: 'Заглушка до конфірмата, пластик', price: .07, url: 'zaglushki_plastikovye/' },
  { code: 'rail', sub: 'Штанги', brand: 'ВіЯр', name: 'Труба овальна, L=3000 мм, хром (188400)', price: 195, url: 'truba-ovalna-l-3000mm-khrom-m-p/' },
  { code: 'holder', sub: 'Штанги', brand: 'ВіЯр', name: 'Тримач овальної штанги торцевий, нікель (52786)', price: 2.4, checked: '2026-12-16', url: 'furnitura-garderobnyh-system/' },
  { code: 'leg', sub: 'Ніжки', brand: 'Hafele', name: 'Опора AXILO 78, регулювання 80 мм (637.76.352)', price: 45.18, checked: '2026-12-23', url: 'opora_kukhonnaya_axilo_78_s_regulirovkoy_80mm_637_76_352/' },
  { code: 'legPlate', sub: 'Ніжки', brand: 'Hafele', name: 'Монтажна пластина AXILO 78 під шуруп (637.76.333)', price: 45.18, checked: '2026-12-23', url: 'montazhnaya_plastina_axilo_78_plastik_chernyy_pod_shurup_hafele_637_76_333/' },
  { code: 'clip', sub: 'Ніжки', brand: 'Hafele', name: 'Кліпса цоколя AXILO під шуруп (637.38.054)', price: 25.26, checked: '2026-12-25', url: 'klipsy_dlya_tsokolya_axilo_pod_shurup_plastik_belyy_hafele_637_38_054/' },
  { code: 'rekord', sub: 'Ніжки', brand: 'Italiana Ferramenta', name: 'Опора REKORD Tech H100 торцева, Ø12×110, отвір під ключ 100 мм', price: 126.24, checked: '2026-12-23', url: 'opora-rekord-h-108mm-tortseva-sverlinnya-12mm-l110mm-vis-reg-otvoru-100mm-150kg-italiana-ferramenta/' },
  { code: 'pc20', sub: 'Ніжки', brand: 'Italiana Ferramenta', name: 'Універсальна кліпса для цоколя PC20', price: 32.58, checked: '2026-12-25', url: 'universalna-klipsa-dlya-tsokolya-hc-20mm-stal-italiana-ferramenta/' },
  { code: 'pc20s', sub: 'Ніжки', brand: 'Italiana Ferramenta', name: 'Гвинт-тримач кліпси для цоколя PC20, d = 10 мм', price: 18.90, checked: '2026-12-25', url: 'gvint-trimach-klipsi-dlya-tsokolya-d-10mm-pz2-stal-otsinkovana-italiana-ferramenta/' },
  { code: 'screw16', sub: 'Шурупи', brand: 'ВіЯр', name: 'Саморіз 4,0×16, цинк (190064)', price: .23, checked: '2026-11-23', url: 'samorizi-otsinkovani-4-0-kh-16-mm-n/' },
  { code: 'screw30', sub: 'Шурупи', brand: 'ВіЯр', name: 'Саморіз 4,0×30, цинк (79056)', price: .42, url: 'samorezy_4_0kh30mm_otsinkovannye/' },
]);
const slides = f('slide', [
  { code: '96073', sub: 'Без доводчика', brand: 'Muller', name: 'Телескопічні 45 мм, 500 мм, повний висув', price: 292.26, url: 'napravlyayushchaya_teleskop_45mm_l_500mm_muller/' },
  { code: '25395', sub: 'З доводчиком', brand: 'Muller', name: 'Телескопічні 45 мм, 500 мм, з дотягувачем', price: 362.88, url: 'napravlyayushchaya_teleskop_45mm_l_500mm_muller_s_dovodchikom/' },
  { code: 'p2o500', sub: 'Натисканням', brand: 'Muller', name: 'Телескопічні 45 мм, 500 мм, P2O (відкривання натисканням)', price: 370.20, url: 'napravlyayushchaya_teleskop_45mm_l_500mm_muller_pushopen/' },
]);
export const SEED: CatalogItem[] = [...boards, ...fill, ...irons, ...handles, ...push, ...slides, ...base];
/** Скільки товарів у розділі ВіЯру станом на 21.12.2026 — щоб чесно бачити покриття. */
export const COVERAGE: { name: string; url: string; total: number; kind: CatalogItem['kind'] }[] = [
  { name: 'ЛДСП', url: 'https://viyar.ua/ua/uzh/catalog/dsp/', total: 1475, kind: 'board' }, { name: 'Гардеробне наповнення', url: 'https://viyar.ua/ua/uzh/catalog/garderobne-napovnenia/', total: 197, kind: 'fill' },
  { name: 'Ручки та гачки', url: 'https://viyar.ua/ua/uzh/catalog/ruchki_i_kryuchki/', total: 1387, kind: 'handle' }, { name: 'Завіси, амортизатори, push', url: 'https://viyar.ua/ua/uzh/catalog/petli_i_aksessuary/', total: 528, kind: 'push' },
];
const num = (s?: string) => { const v = parseFloat((s || '').replace(/\s/g, '').replace(',', '.')); return isFinite(v) ? v : undefined };
/** CSV: розділ;назва;марка;код;ціна;посилання;ширина від;ширина до;ш;в;г;міжцентрова;колір;товщина */
export function importCsv(text: string, today: string): { items: CatalogItem[]; bad: string[] } {
  const K: Record<string, CatalogItem['kind']> = { плита: 'board', лдсп: 'board', наповнення: 'fill', ручка: 'handle', push: 'push', 'tip-on': 'push', завіса: 'hinge', напрямна: 'slide' };
  const items: CatalogItem[] = [], bad: string[] = [];
  text.split(/\r?\n/).forEach((l, i) => { if (!l.trim()) return; const c = l.split(';').map(s => s.trim()); if (i === 0 && /назва/i.test(l)) return; if (c.length < 5 || !c[1]) { bad.push(`рядок ${i + 1}: замало колонок`); return }
    const p = num(c[4]); if (p == null) { bad.push(`рядок ${i + 1}: немає ціни`); return } const url = /^https:\/\//.test(c[5] || '') ? c[5] : '', a = num(c[6]), b = num(c[7]), kind = K[(c[0] || '').toLowerCase()] || 'other';
    items.push({ id: 'own-' + (c[3] || i) + '-' + kind, kind, sub: c[0], name: c[1], brand: c[2] || 'без марки', code: c[3] || '', price: p, url, checked: today, own: true, ...(a && b ? { fit: [a, b] as [number, number] } : {}), size: { w: num(c[8]), h: num(c[9]), d: num(c[10]) }, cc: num(c[11]), color: /^#[0-9a-f]{6}$/i.test(c[12] || '') ? c[12] : kind === 'board' ? '#c9c4ba' : undefined, thickness: num(c[13]) || (kind === 'board' ? 18 : undefined), sheet: kind === 'board' ? [2800, 2070] : undefined, grain: kind === 'board' && /дуб|горіх|ясен|сосна|бук|клен|в'яз/i.test(c[1]) }) });
  return { items, bad };
}
