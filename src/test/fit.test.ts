import { describe, expect, it } from 'vitest';
import { shafa } from '../engine/engine.gen.js'; import { calc, newItem, setModels, specOf } from '../domain/calc'; import { itemFile, readItemFile } from '../domain/exporters'; import { SEED } from '../domain/catalog';

// «Чи влізе» за паспортом виробника: рушій порівнює, програма лише передає паспорт (config.fitData).
const run = (fit?: object, secs = ['drawers', 'shelves']) => { const it = newItem('shafa', 1); it.config.nS = 2; it.config.secs = secs; it.config.doors = '1'; it.config.open = 'handle'; const s = specOf(it, SEED); if (fit) s.config.fitData = fit; return shafa.run(s) };

describe('рушій: завіса за паспортом', () => {
  it('у рушії в кожного сімейства Hettich є артикули варіантів', () => {
    expect(shafa.HINGES.sensys_soft.art).toEqual({ full: '9071205', h: '9071206', inset: '9071207' });
    expect(shafa.HINGES.muller_clip.art).toBeUndefined();
  });
  it('фасад 18 мм у межах паспорта — підходить', () => {
    const r = run({ hinge: { full: { doorMin: 15, doorMax: 28 }, h: { doorMin: 15, doorMax: 28 } } });
    expect(r.fit.hinge).toBe('ok'); expect(r.errors.join()).not.toMatch(/фасад.*паспорт/);
  });
  it('фасад 18 мм поза межами — помилка з числами паспорта', () => {
    const r = run({ hinge: { full: { doorMin: 10, doorMax: 17 } } });
    expect(r.fit.hinge).toBe('bad'); expect(r.errors.some((e: string) => /фасаду 10–17 мм.*18 мм/.test(e))).toBe(true);
  });
  it('без паспорта — «невідомо», а не «підходить»', () => {
    expect(run().fit.hinge).toBe('unknown');
    expect(run({ hinge: { h: { doorMin: 15, doorMax: 28 } } }).fit.hinge).toBe('unknown'); // двері накладні, а паспорт лише напівнакладної
  });
  it('без дверей завіс немає', () => {
    const it = newItem('shafa', 1); it.config.doors = '0'; expect(shafa.run(specOf(it, SEED)).fit.hinge).toBeNull();
  });
});

describe('рушій: напрямна за паспортом', () => {
  it('KT більший за глибину секції — помилка', () => {
    const r = run({ slide: { kt: 900, length: 500 } });
    expect(r.fit.slide).toBe('bad'); expect(r.errors.some((e: string) => /KT 900 мм/.test(e))).toBe(true);
  });
  it('приховані напрямні (EB у паспорті) — невідомо: короб рахується під кулькові', () => {
    const r = run({ slide: { kt: 413, length: 400, eb: 23 } }); expect(r.fit.slide).toBe('unknown'); expect(r.warnings.some((w: string) => /приховані \(EB 23\)/.test(w))).toBe(true);
  });
  it('довжина не та, що в розрахунку шухляди, — «warn» і попередження, не помилка', () => {
    const r = run({ slide: { kt: 263, length: 250 } }), nom = r.sections.find((s: any) => s.drawers.length).nominal;
    expect(nom).not.toBe(250); expect(r.fit.slide).toBe('warn'); expect(r.errors.join()).not.toMatch(/250 мм/); expect(r.warnings.some((w: string) => w.includes(`напрямна 250 мм, а шухляду розраховано на ${nom} мм`))).toBe(true);
  });
  it('усе збігається — підходить; без паспорта — невідомо; без шухляд — немає', () => {
    const nom = run().sections.find((s: any) => s.drawers.length).nominal;
    expect(run({ slide: { kt: nom + 13, length: nom } }).fit.slide).toBe('ok');
    expect(run().fit.slide).toBe('unknown'); expect(run(undefined, ['shelves', 'shelves']).fit.slide).toBeNull();
  });
});

describe('файл для агентів', () => {
  it('несе паспорти виробу: CLI рахує «чи влізе» так само, як програма', () => {
    const it0 = newItem('shafa', 1); it0.config.doors = '1'; it0.config.open = 'handle'; it0.config.hinge = 'sensys_soft';
    const M = { '9071205': { pasport: { doorMin: 10, doorMax: 17 }, url: 'u', at: '2026-12-24' } }; setModels(M);
    const app = calc(it0, SEED).r.fit, q = readItemFile(itemFile(it0, SEED, M)); setModels({}); expect(calc(it0, SEED).r.fit.hinge).toBe('unknown');
    setModels(q.models || {}); expect(calc(it0, SEED).r.fit).toEqual(app); expect(app.hinge).toBe('bad'); setModels({});
  });
});
