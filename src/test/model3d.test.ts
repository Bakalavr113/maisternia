import { describe, expect, it } from 'vitest';
import { articleOf, hettichUrls, parsePasport, pageText, withPasport, withModel, modelState, needPasport, withMiss } from '../domain/model3d';
import { usedArticles, usedIds } from '../domain/catalogEdit';
import type { CatalogItem } from '../domain/types';

// Уривки зі справжніх сторінок eShop Hettich, завантажених 24.12.2026.
const HINGE = 'Overview table Door mounting option overlay Opening angle 110 ° Order no. 9091746 items Product details Technical details Design Corner cabinet 135° (W45) Door type Standard door / wooden door User friendly features with integrated silent system Door mounting option overlay Opening angle 95 ° Min. door thickness 15 mm Max. door thickness 28 mm Cup version TH 52 Base 9 mm Cup diameter 35 mm Cup depth 12.8 mm Type of installation for screwing on Hinge surface finish steel in obsidian black Drilling pattern TH 52 x 5,5 mm';
const RUNNER = 'Tabela poglądowa Klasa obciążenia 25 kg Długość nominalna 550 mm 500 mm 450 mm 400 mm Montaż (strona) prawy lewy Art. nr 9267405 J. op. 20 szt. Szczegóły techniczne Długość szuflady SKL 400 mm Obciążenie kg 25 kg Rozstaw otworów b1 224 mm Długość nominalna 400 mm Montaż (strona) lewy Typ prowadnicy Ukryte prowadnice Minimalna głębokość korpusu KT 413 mm Szerokość zabudowy (grubość boku szuflady) EB 23 (grubość boku szuflady ≤ 19 mm) Dane podstawowe Szczegóły techniczne Waga brutto 465 g Długość 400 mm Szerokość 39 mm Regulacja wysokości 40 mm Objętość 624 cm³';
const it0 = (p: Partial<CatalogItem>): CatalogItem => ({ id: 'x', kind: 'hinge', sub: '', name: '', brand: 'Hettich', code: '1', url: '', price: 1, checked: '2026-12-24', ...p });

describe('артикул виробника', () => {
  it('бере 7 цифр Hettich з дужок у назві ВіЯру', () => {
    expect(articleOf(it0({ name: 'Завіса  Clip-on, 45°,Sensys 8639і, накладна, з дотягом, , чорний обсидіан(9091746) Hettich' }))).toBe('9091746');
  });
  it('без марки Hettich чи без артикула — немає', () => {
    expect(articleOf(it0({ brand: 'Muller', name: 'Петля (9091746)' }))).toBeNull();
    expect(articleOf(it0({ name: 'Направляючі Quadro L=400 к-т' }))).toBeNull();
  });
  it('адреси eShop у кількох країнах, бо асортимент різний', () => {
    expect(hettichUrls('9267405')).toEqual(['https://shop.hettich.com/de_EN/p/9267405', 'https://shop.hettich.com/pl_PL/p/9267405']);
  });
});

describe('паспорт з eShop', () => {
  it('завіса: чашка, глибина, товщина фасаду, кут, присадка', () => {
    expect(parsePasport(HINGE, '9091746')).toEqual({ cup: 35, cupDepth: 12.8, doorMin: 15, doorMax: 28, angle: 95, base: 9, drill: 'TH 52 x 5,5 mm', mounting: 'overlay' });
  });
  it('напрямна: довжина, KT, b1, EB, навантаження; ширина упаковки — не розмір товару', () => {
    const p = parsePasport(RUNNER, '9267405');
    expect(p).toEqual({ length: 400, kt: 413, b1: 224, eb: 23, load: 25 });
    expect(p).not.toHaveProperty('width');
  });
  it('сторінка без цього артикула — null, а не вигадані числа', () => {
    expect(parsePasport('eShop Hettich - Your leading manufacturer of furniture fittings Cup diameter 35 mm', '9091746')).toBeNull();
    expect(parsePasport('Order no. 9091746 Colour black', '9091746')).toBeNull();
    expect(parsePasport('Overview table Cup diameter 35 mm Order no. 9091746', '9091746')).toBeNull();
  });
  it('завіса з польського eShop (9071313 є лише там)', () => {
    const t = 'Art. nr 9071313 J. op. 200 szt. Szczegóły techniczne Rodzaj konstrukcji konstrukcja 90° Położenie drzwi drzwi nakładane Kąt otwarcia 110 ° Min. grubość drzwi 15 mm Max. grubość drzwi 24 mm Wersja puszki TH 52 Baza 12,5 mm Średnica puszki 35 mm Głębokość puszki 12,8 mm Sposób montażu do przykręcania Rozstaw nawierceń TH 52 x 5,5 mm Element dociągający Nie EAN 4023149391897 Art. nr 9071313 J. op. 200 szt.';
    expect(parsePasport(t, '9071313')).toEqual({ cup: 35, cupDepth: 12.8, doorMin: 15, doorMax: 24, angle: 110, base: 12.5, drill: 'TH 52 x 5,5 mm', mounting: 'overlay' });
  });
  it('схожі товари нижче на сторінці не потрапляють у паспорт', () => {
    const t = 'Order no. 9091746 Technical details Cup diameter 35 mm Opening angle 95 ° Similar products Order no. 9071205 Technical details Cup depth 13.5 mm Min. door thickness 10 mm Max. door thickness 24 mm KT 450 mm';
    expect(parsePasport(t, '9091746')).toEqual({ cup: 35, angle: 95 });
  });
  it('KT, b1, EB — лише окремими словами', () => {
    expect(parsePasport('Art. nr 9267405 Szczegóły techniczne XKT 450 mm ab1 10 mm WEB 5 KT 413 mm', '9267405')).toEqual({ kt: 413 });
  });
  it('текст сторінки без скриптів і стилів', () => {
    expect(pageText('<style>a{}</style><p>Cup&nbsp;diameter <b>35</b> mm</p><script>x=1</script>')).toBe('Cup diameter 35 mm');
  });
});

describe('моделі за артикулом', () => {
  it('паспорт записується з адресою й датою, старий об’єкт не міняється', () => {
    const M = {}, r = withPasport(M, '9091746', { cup: 35 }, 'https://shop.hettich.com/de_EN/p/9091746', '2026-12-24');
    expect(r['9091746']).toMatchObject({ pasport: { cup: 35 }, url: 'https://shop.hettich.com/de_EN/p/9091746', at: '2026-12-24' }); expect(M).toEqual({});
  });
  it('файл виробника додається, паспорт лишається', () => {
    const r = withModel(withPasport({}, 'a', { cup: 35 }, 'u', '2026-12-24'), 'a', { file: '9091746.glb', tri: 1752, size: [42.8, 108.7, 67.2] }, '2026-12-25');
    expect(r.a).toMatchObject({ pasport: { cup: 35 }, file: '9091746.glb', fileAt: '2026-12-25', tri: 1752, size: [42.8, 108.7, 67.2] });
  });
  it('стан: виробника → з паспорта → приблизно', () => {
    expect(modelState(undefined)).toBe('pryblyzno');
    expect(modelState(withPasport({}, 'a', { cup: 35 }, 'u', 'd').a)).toBe('pasport');
    expect(modelState(withModel({}, 'a', { file: 'a.glb', tri: 1, size: [1, 1, 1] }, 'd').a)).toBe('vyrobnyk');
  });
});

describe('паспорт по потребі', () => {
  const H = it0({ id: 'h', kind: 'slide', name: 'Quadro 25 (9267405) Hettich' }), M = it0({ id: 'm', kind: 'slide', brand: 'Muller', name: 'Телескопічні 500 мм' });
  const item = { body: 'b', front: 'f', handle: { itemId: null, type: '', cc: 0 }, slideId: 'h', extras: [{ itemId: 'm' }], config: { open: 'handle', doors: '1', hinge: 'sensys_soft' } } as any;
  it('виріб використовує товари: плита, фасад, напрямна, наповнення і типовий TIP-ON, як у забороні видалення', () => {
    expect(usedIds(item).sort()).toEqual(['b', 'f', 'h', 'm', 'p-137363']);
  });
  it('артикули виробу: Hettich з каталогу й варіанти завіси з рушія', () => {
    expect(usedArticles(item, [H, M]).sort()).toEqual(['9071205', '9071206', '9071207', '9267405']);
    expect(usedArticles({ ...item, config: { ...item.config, doors: '0' } }, [H, M])).toEqual(['9267405']);
    expect(usedArticles(item, [], { hingeFull: 8, hingeHalf: 0, hingeInset: 0 })).toEqual(['9071205']); // лише варіанти, що стоять
  });
  it('бракує паспорта — лише без паспорта; не знайшли — не питаємо 30 днів', () => {
    expect(needPasport(['9267405', '9071205'], withPasport({}, '9071205', { doorMin: 15 }, 'u', 'd'), '2026-12-24')).toEqual(['9267405']);
    const miss = withMiss({}, '9267405', '2026-12-01');
    expect(needPasport(['9267405'], miss, '2026-12-24')).toEqual([]); expect(needPasport(['9267405'], miss, '2027-01-01')).toEqual(['9267405']);
  });
});
