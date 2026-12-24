import { describe, expect, it } from 'vitest';
import { cupOf, doorHinges, hingePose, type Cup } from '../domain/model3d';

// Синтетичний STEP і сітка: чашка ⌀35 глибиною 12,8 (стінка від y=-12,8 до 0), плече в +Y і трохи в +X — як у Hettich 9071205.
const step = (p: string, a: string, r = '17.5') => `#1=CYLINDRICAL_SURFACE('',#2,${r});\n#2=AXIS2_PLACEMENT_3D('',#3,#4,#5);\n#3=CARTESIAN_POINT('',(${p}));\n#4=DIRECTION('',(${a}));\n#5=DIRECTION('',(0.,0.,-1.));`;
const mesh = (rot = (v: number[]) => v) => { const P: number[] = [];
  for (let k = 0; k < 24; k++) for (const y of [-12.8, -6, 0]) { const t = k / 24 * 2 * Math.PI; P.push(...rot([17.5 * Math.cos(t), y, 17.5 * Math.sin(t)])) }
  for (let y = 10; y <= 70; y += 5) P.push(...rot([12, y, 0]), ...rot([12, y, 20]), ...rot([12, y, -20])); return new Float32Array(P) };
const near = (a: number[], b: number[]) => a.forEach((v, i) => expect(v).toBeCloseTo(b[i], 1));

describe('чашка в моделі виробника', () => {
  it('9071205: нуль на площині фасаду, у двері −Y, до центру дверей +X', () => {
    const c = cupOf(step('0.,-12.8,0.', '0.,-1.,0.'), [mesh()])!;
    near(c.o, [0, 0, 0]); near(c.n, [0, -1, 0]); near(c.u, [1, 0, 0]);
  });
  it('вкладна (9071207): плече зміщене до кромки, а напрям до центру дверей той самий', () => {
    const P = [...mesh().slice(0, 72 * 3)]; for (let y = 10; y <= 70; y += 5) P.push(-15, y, 0, -15, y, 20, -15, y, -20);
    const c = cupOf(step('0.,-12.8,0.', '0.,-1.,0.'), [new Float32Array(P)])!;
    near(c.n, [0, -1, 0]); near(c.u, [1, 0, 0]);
  });
  it('напрям осі в STEP протилежний — результат той самий', () => {
    const c = cupOf(step('0.,-12.8,0.', '0.,1.,0.'), [mesh()])!;
    near(c.o, [0, 0, 0]); near(c.n, [0, -1, 0]);
  });
  it('модель повернута на 45° навколо вертикалі — так само знаходить', () => {
    const s = Math.SQRT1_2, R = ([x, y, z]: number[]) => [s * x - s * y, s * x + s * y, z];
    const c = cupOf(step(R([0, -12.8, 0]).join(','), R([0, -1, 0]).join(',')), [mesh(R)])!;
    near(c.o, [0, 0, 0]); near(c.n, R([0, -1, 0])); near(c.u, R([1, 0, 0]));
  });
  it('немає чашки ⌀35 або вісь не горизонтальна — невідомо', () => {
    expect(cupOf(step('0.,-12.8,0.', '0.,-1.,0.', '5.'), [mesh()])).toBeUndefined();
    expect(cupOf(step('0.,0.,-12.8', '0.,0.,-1.'), [mesh(([x, y, z]) => [x, z, y])])).toBeUndefined();
    expect(cupOf('не step', [mesh()])).toBeUndefined();
  });
});

describe('завіса на дверях', () => {
  const cup: Cup = { o: [0, 0, 0], n: [0, -1, 0], u: [1, 0, 0] };
  const ap = (m: number[], v: number[]) => [0, 1, 2].map(r => m[r] * v[0] + m[4 + r] * v[1] + m[8 + r] * v[2] + m[12 + r]);
  it('завіси справа: чашка в місці отвору, у двері = +Z, до центру = −X, без дзеркала', () => {
    const m = hingePose(cup, 'R', [400, 300, -9]);
    near(ap(m, [0, 0, 0]), [400, 300, -9]); near(ap(m, [0, -10, 0]), [400, 300, 1]); near(ap(m, [10, 0, 0]), [390, 300, -9]); near(ap(m, [0, 0, 10]), [400, 290, -9]);
  });
  it('завіси зліва: до центру = +X, вертикаль у дзеркало не перевертається', () => {
    const m = hingePose(cup, 'L', [-400, 300, -9]);
    near(ap(m, [10, 0, 0]), [-390, 300, -9]); near(ap(m, [0, 0, 10]), [-400, 310, -9]);
  });
  it('зсунутий нуль моделі враховано', () => {
    near(ap(hingePose({ ...cup, o: [5, 0, 2] }, 'R', [0, 0, 0]), [5, 0, 2]), [0, 0, 0]);
  });
  it('варіант завіси за дверима: накладні, середні, вкладні; без моделі чи чашки — нічого', () => {
    const M = { '9071205': { file: '9071205.glb', cup }, '9071206': { file: '9071206.glb', cup }, '9071207': { file: '9071207.glb' } };
    const art = { full: '9071205', h: '9071206', inset: '9071207' };
    expect(doorHinges([{ i: 0, outer: true }, { i: 1, outer: false }, { i: 2, outer: false, inset: true }], art, M)).toEqual({ 'Ф1': { file: '9071205.glb', cup }, 'Ф2': { file: '9071206.glb', cup } });
    expect(doorHinges([{ i: 0, outer: true }], undefined, M)).toEqual({});
  });
});
