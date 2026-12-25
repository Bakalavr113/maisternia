// Програма й незалежна перевірка мають погоджуватись: шафа, яку програма пропускає без помилок, проходить validate.py.
import { describe, expect, it } from 'vitest'; import { spawnSync } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { createRequire } from 'node:module'; import { calc, newItem, SECTION, specOf } from '../domain/calc'; import { SEED } from '../domain/catalog'; import { pluginSpec } from '../domain/exporters'; import { OPTS } from './opts';
const ENG = path.resolve('plugin/engine'), N = +(process.env.VALIDATOR_N || 40), py = spawnSync('python3', ['--version']).status === 0, req = createRequire(import.meta.url), node = req(path.join(ENG, 'shafa-engine.js'));
let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, pick = <X,>(a: readonly X[]) => a[Math.floor(rnd() * a.length)];
const rand = () => { const nS = 1 + Math.floor(rnd() * 5), open = pick(['push', 'handle'] as const); return newItem('shafa', 1, { nS, nW: Math.round(nS * (470 + rnd() * 120) + 40), nH: 2300 + Math.floor(rnd() * 350), nD: 560 + Math.floor(rnd() * 80), secs: Array.from({ length: nS }, () => pick(SECTION.map(s => s[0]).filter(s => s !== 'custom'))), open, hinge: open === 'push' ? 'sensys_push' : 'sensys_soft', toFloor: rnd() > .4, sidesF: rnd() > .4, base: pick(['sides', 'legs']), topF: pick([60, 90, 120]), ...(rnd() > .6 ? pick(OPTS)[1] : {}) }) };
const check = (i: ReturnType<typeof newItem>, tamper?: (r: any) => void) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'v-')), s = path.join(d, 'a.shafa.json'), r = path.join(d, 'a.result.json'); fs.writeFileSync(s, pluginSpec(i, specOf(i, SEED))); const res = node.run(JSON.parse(fs.readFileSync(s, 'utf8'))); tamper?.(res); fs.writeFileSync(r, JSON.stringify(res)); const v = spawnSync('python3', [path.join(ENG, 'validate.py'), s, r, '--json'], { encoding: 'utf8' }); return JSON.parse(v.stdout) as { errors: string[]; warnings: string[] } };
// Шафа з паспортом (config.fitData); tamper — підмінити оцінку рушія, щоб побачити, чи перевірка помітить.
const checkFit = (fit: object, tamper?: (r: any) => void) => { const i = newItem('shafa', 1, { nS: 2, nW: 1000, secs: ['drawers', 'shelves'], doors: '1', open: 'handle' } as any), d = fs.mkdtempSync(path.join(os.tmpdir(), 'v-')), s = path.join(d, 'a.shafa.json'), r = path.join(d, 'a.result.json');
  const spec = JSON.parse(pluginSpec(i, specOf(i, SEED))); spec.config.fitData = fit; fs.writeFileSync(s, JSON.stringify(spec)); const res = node.run(spec); tamper?.(res); fs.writeFileSync(r, JSON.stringify(res));
  return JSON.parse(spawnSync('python3', [path.join(ENG, 'validate.py'), s, r, '--json'], { encoding: 'utf8' }).stdout) as { errors: string[]; warnings: string[] } };
describe.skipIf(!py)('незалежна перевірка: паспорт виробника', () => {
  it('завіса й напрямна в межах паспорта — без помилок', () => { const v = checkFit({ hinge: { full: { doorMin: 15, doorMax: 28 } } }); expect(v.errors).toEqual([]) }, 60000);
  it('фасад поза паспортом — помилка рушія доходить до перевірки', () => { expect(checkFit({ hinge: { full: { doorMin: 10, doorMax: 17 } } }).errors.join()).toMatch(/за паспортом для фасаду 10–17 мм/) }, 60000);
  it('рушій назвав «підходить» без паспорта — перевірка не погоджується', () => { expect(checkFit({}, r => { r.fit.hinge = 'ok' }).errors.join()).toMatch(/Сумісність петель: рушій «ok», перевірка «unknown»/) }, 60000);
  it('інша довжина напрямної — перевірка погоджується на «warn», а без попередження рушія — помилка', () => {
    expect(checkFit({ slide: { kt: 263, length: 250 } }).errors.filter(e => /Сумісність|довжини/.test(e))).toEqual([]);
    expect(checkFit({ slide: { kt: 263, length: 250 } }, r => { r.warnings = r.warnings.filter((w: string) => !/напрямна 250/.test(w)) }).errors.join()).toMatch(/Напрямна 250 мм не тієї довжини/);
  }, 60000);
  it('рушій промовчав про KT — перевірка сама каже', () => { expect(checkFit({ slide: { kt: 900 } }, r => { r.errors = r.errors.filter((e: string) => !/KT/.test(e)) }).errors.join()).toMatch(/KT 900 мм більше за глибину секції/) }, 60000);
});
describe.skipIf(!py)('незалежна перевірка', () => {
  it(`${N} випадкових шаф: що пропускає програма, пропускає й validate.py`, () => { const bad: string[] = []; let n = 0; for (let k = 0; n < N && k < N * 6; k++) { const i = rand(); if (calc(i, SEED).errors.length) continue; n++; const v = check(i); if (v.errors.length) bad.push(`${JSON.stringify(i.config).slice(0, 220)}\n  → ${v.errors.join(' | ')}`) } expect(bad).toEqual([]); expect(n).toBe(N) }, 300000);
  for (const [name, p] of OPTS) it(`опція: ${name}`, () => { const i = newItem('shafa', 1, p); expect(calc(i, SEED).errors).toEqual([]); expect(check(i).errors).toEqual([]) }, 60000);
});
describe.skipIf(!py)('ніжки в незалежній перевірці', () => {
  it('без монтажної пластини опори — помилка; ніжка в цоколі — помилка', () => {
    expect(checkFit({}).errors.filter((e: string) => /Ніжк|пластин/.test(e))).toEqual([]);
    expect(checkFit({}, r => { r.hardware = r.hardware.filter((h: any) => !/^Монтажна пластина опори/.test(h.name)) }).errors.join()).toMatch(/Монтажних пластин опор у кошторисі 0/);
    expect(checkFit({}, r => { const l = r.boxes.find((b: any) => b.name === 'Ніжка' && b.z > -200); l.z += 30 }).errors.join()).toMatch(/Ніжка заходить у цоколь/);
  }, 60000);
});
describe.skipIf(!py)('торцеві опори REKORD у незалежній перевірці', () => {
  const it0 = () => newItem('shafa', 1, { base: 'rekord' } as any);
  it('шафа на REKORD — без помилок; без опор у кошторисі — помилка', () => {
    expect(check(it0()).errors).toEqual([]);
    expect(check(it0(), r => { r.hardware = r.hardware.filter((h: any) => !/^Опора торцева REKORD/.test(h.name)) }).errors.join()).toMatch(/Торцевих опор REKORD у кошторисі 0/);
    expect(check(it0(), r => { for (const p of r.drill) p.edge_holes = (p.edge_holes || []).filter((h: any) => h[2] !== 'rek12') }).errors.join()).toMatch(/2 отвори Ø12 під REKORD/);
    expect(check(it0(), r => { for (const p of r.drill) for (const h of p.holes) if (h[0] === 'rekKey') h[1] = 70 }).errors.join()).toMatch(/отвір під ключ REKORD .* не над дном/);
    expect(check(it0(), r => { r.hardware = r.hardware.filter((h: any) => !/^Кліпса цоколя PC20/.test(h.name)) }).errors.join()).toMatch(/Кліпса цоколя PC20: у кошторисі 0/);
  }, 60000);
});
