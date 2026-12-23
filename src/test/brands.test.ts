import { describe, expect, it } from 'vitest';
import { brandOf, knownBrand, mergeViyar, NO_BRAND, toItem } from '../domain/viyar';
import { facetsOf } from '../domain/catalogView';

describe('виробник з назви', () => {
  it('марка в кінці чи всередині назви', () => {
    expect(brandOf('Ніжка з цвяхом одинарна асиметрична Н=18мм, коричнева (RAL 8007) Siso')).toBe('Siso');
    expect(brandOf('Опора регульована CAMAR 19.6 max 50кг')).toBe('Camar');
    expect(brandOf('Самоклейка антиковзна повстяна для ніжок Folmag 20x20 чорний (28 шт)')).toBe('Folmag');
  });
  it('кирилична літера всередині латинської марки не заважає', () => {
    expect(brandOf('Ніжка регульована Sсilm h=100мм')).toBe('Scilm'); // «с» кирилична
  });
  it('схожі слова не плутає з маркою', () => {
    expect(brandOf('Ніжка меблева HAIRPIN Leg 2ROD Small h15см блакитна')).toBe(NO_BRAND);
    expect(brandOf('Ролик промисловий гумовий з майданчиком, Ø 150мм, max 160кг, чорний')).toBe(NO_BRAND);
    expect(brandOf('Кошик Blumen квіти')).toBe(NO_BRAND);
  });
  it('поле «Виробник» зі сторінки товару важливіше за назву', () => {
    expect(brandOf('Ніжка Siso', { 'Виробник': 'Італія Ferro' })).toBe('Італія Ferro');
  });
});

describe('невідомий виробник', () => {
  it('у фільтрі — «Не вказано», а не «без марки»', () => {
    const it0 = toItem({ url: 'https://viyar.ua/ua/catalog/a/', name: 'Ніжка меблева 40х40мм', code: '1', price: 1, unit: 'шт' }, 'nozhki_roliki_opory', '2026-12-23'), it1 = { ...it0, id: 'x2', code: '2', brand: 'Siso' };
    expect(knownBrand(it0)).toBe(false); expect(knownBrand(it1)).toBe(true);
    expect(facetsOf('other', [it0, it1], {})[0].options.map(o => o[0])).toEqual(['Siso', 'Не вказано']);
  });
  it('уточнений виробник зі сторінки товару замінює невідомий при оновленні', () => {
    const old = toItem({ url: 'https://viyar.ua/ua/catalog/a/', name: 'Ніжка меблева 40х40мм', code: '1', price: 1, unit: 'шт' }, 'nozhki_roliki_opory', '2026-12-20'), fresh = toItem({ url: 'https://viyar.ua/ua/catalog/a/', name: 'Ніжка меблева 40х40мм', code: '1', price: 1, unit: 'шт', attrs: { 'Виробник': 'GTV' } }, 'nozhki_roliki_opory', '2026-12-23');
    expect(mergeViyar([old], [fresh]).cat[0].brand).toBe('GTV');
    expect(mergeViyar([{ ...old, brand: 'Мій', own: true }], [fresh]).cat[0].brand).toBe('Мій');
  });
});

describe('марка за лінійкою', () => {
  it('Quadro, Atira — це Hettich, навіть без слова Hettich', () => {
    expect(brandOf('Направляючі прихованого монтажу Quadro част.в. з дотягувачем L=400 EB=23')).toBe('Hettich');
    expect(brandOf('Комплект внутрішньої шухляди AvanTech YOU А L=600 H=187 Inlay')).toBe('Hettich');
    expect(brandOf('Ручка Marella M 15098.160 золото')).toBe('Marella');
  });
  it('марка в назві важливіша за лінійку', () => {
    expect(brandOf('Завіса Clip-On P2O, 110°, накладна, нікель, Muller Profi Line')).toBe('Muller');
  });
});

describe('товщина плити з назви й адреси (живі приклади ВіЯру, 23.12.2026)', () => {
  const t = (name: string, slug: string) => toItem({ url: `https://viyar.ua/ua/catalog/${slug}/`, name, code: '1', price: 1, unit: 'лист' }, 'dsp', '2026-12-23').thickness;
  it.each([
    ['Egger U216 Камель бежевий (Каме) ST9', 'dsp-egger-u-216-st9-kamel-bezheviy-kame-2800kh2070kh10-mm', 10],
    ['Kronospan 3025 PR Дуб Сонома світлий', 'kronospan_3025_pr_dub_sonoma_svet_2800_2070_18', 18],
    ['Egger H3326 Дуб Гладстоун сіро-бежевий ST28', 'egger_h3326_st28_dub_gladstoun_sero_bezhevyy_18_6_mm', 18],
    ['Egger U104 Алебастр білий ST9', 'egger_u_104_alebastr_alebastr_belyy_st9_10mm', 10],
    ['CLEAF Pembroke/Maloja S126 Бук білий 2800х2070х8-8,8 мм', 'cleaf_pembroke_maloja_buk_belyy_s126_2800kh2070kh8_8_8mm', 8],
    ['Egger Flammex W1000 Білий преміум ST38 2800x2070x18,6', 'dsp-lam-egger-flammex-w1000-biliy-premium-st38-2800x2070x18-6', 18],
    ['SAVIOLA Blunt/Blunt T08 Мармур Потагонія', 'dsp_saviola_blunt_blunt_t08_mramor_potagoniya_2800kh2120x8_mm', 8],
    ['CLEAF Yosemite S013 Дерево морене (товщина 18-18.6мм)', 'x', 18],
    ['Egger U755 Гавана сірий ST9 NEW', 'dsp-lam-egger-u755-gavana-siriy-st9-new-2800kh20270kh18mm', 18], // помилка в адресі ВіЯру
    ['Kronospan K349 RT Шовковий камінь вологост. P3 NEW', 'dsp-lam-kronospan-k349-rt-shovkoviy-kamin-vologost-p3-new', undefined], // ніде немає — «невідомо»
  ])('%s', (name, slug, th) => expect(t(name, slug)).toBe(th));
});
