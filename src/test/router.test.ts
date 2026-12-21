import { describe, expect, it } from 'vitest'; import fs from 'node:fs'; import { AGENTS, route } from '../domain/router'; import { applyJson, run } from '../domain/commands'; import { calc, newItem } from '../domain/calc'; import { SEED } from '../domain/catalog'; import { itemFile, readItemFile } from '../domain/exporters';
const ids = (t: string, o = {}) => route(t, o).steps.map(s => s.agent).join(' ');
describe('маршрутизатор', () => {
  it.each([
    ['ось фото ескізу ніші, підганяй', 'zamirnyk kontroler'], ['підбери кошик у першу секцію', 'materialist kontroler'], ['який відступ завіси від краю', 'prysadnyk'], ['роздрукуй гайд', ''], ['дай dxf для цеху', ''],
    ['зроби дешевше', 'materialist rozkriinyk kontroler'], ['нова шафа під ключ, хочу темний дуб', 'konstruktor materialist kontroler'], ['перевір перед порізкою', 'kontroler'], ["зроби картинку в інтер'єрі для інстаграм", 'vizualizator'],
    ['чому 3 листи, можна менше?', 'rozkriinyk'], ['поясни крок 5 збирання', 'zbyralnyk'], ['зроби знижку клієнту 5%', 'koshtorysnyk'], ['переклади полиці, щоб влізли чоботи', 'konstruktor kontroler'], ['отвори перетинаються, виправ', 'prysadnyk kontroler'], ['заміни завіси на blum', 'pomichnyk'], ['додай у секцію 2 щось для ременів', 'pomichnyk'],
  ])('%s', (t, want) => { expect(ids(t)).toBe(want) });
  it('фото без слів — замірник', () => expect(ids('глянь', { photos: true })).toContain('zamirnyk'));
  it('кожен агент має файл із тією самою моделлю', () => { for (const a of AGENTS) { const s = fs.readFileSync(`.claude/agents/${a.id}.md`, 'utf8'); expect(s).toContain(`name: ${a.id}`); expect(s).toContain(`model: ${a.model}`); expect(s).toContain(`facts ${a.facts} `) } });
});
describe('зміни від агента', () => { const i = newItem('shafa', 1), R = calc(i, SEED), J = (o: object) => applyJson(i, JSON.stringify(o), SEED);
  it('приймає товари лише з каталогу й потрібного виду', () => { expect(J({ front: 'b-Eg-H3303ST10' }).item!.front).toBe('b-Eg-H3303ST10'); expect(J({ front: 'h-191333' }).item).toBeNull(); expect(J({ extras: [{ itemId: 'f-236510', section: 9 }] }).item).toBeNull(); expect(J({ config: { hinge: 'нема' } }).item).toBeNull(); expect(J({ config: { open: 'handle' } }).item!.config.open).toBe('handle') });
  it('не дає агенту підтвердити артикули', () => expect(J({ articlesOk: true }).item).toBeNull());
  it('файл виробу без фото й історії читається назад', () => { const t = itemFile({ ...i, photos: [{ id: '1', name: 'x', data: 'data:' }] }, SEED); expect(t).not.toContain('photos'); expect(readItemFile(t).item.config.nW).toBe(1800); expect(() => readItemFile('{}')).toThrow() });
  it('умову не ковтає мовчки', () => { expect(run(i, R, SEED, 'додай полицю в секцію 2 вище').item).toBeNull(); expect(run(i, R, SEED, 'додай полицю в секцію 1').item).not.toBeNull() });
});
