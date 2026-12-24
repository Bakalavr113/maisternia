import { describe, expect, it } from 'vitest';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as THREE from 'three';
import { glbOf, stepToGlb } from '../../scripts/step-glb';

// Куб 10×20×30 мм: 8 вершин, 12 трикутників.
const cube = () => { const P: number[] = []; for (const x of [0, 10]) for (const y of [0, 20]) for (const z of [0, 30]) P.push(x, y, z);
  const I = [0, 1, 3, 0, 3, 2, 4, 6, 7, 4, 7, 5, 0, 4, 5, 0, 5, 1, 2, 3, 7, 2, 7, 6, 0, 2, 6, 0, 6, 4, 1, 5, 7, 1, 7, 3]; return { pos: new Float32Array(P), idx: new Uint32Array(I) } };

describe('STEP → GLB', () => {
  it('glbOf дає файл, який читає three.js, з тим самим габаритом', async () => {
    const r = glbOf([cube()]);
    expect(r.tri).toBe(12); expect(r.size).toEqual([10, 20, 30]);
    const buf = r.glb.buffer.slice(r.glb.byteOffset, r.glb.byteOffset + r.glb.byteLength) as ArrayBuffer;
    const g = await new Promise<any>((ok, bad) => new GLTFLoader().parse(buf, '', ok, bad));
    const b = new THREE.Box3().setFromObject(g.scene), s = b.getSize(new THREE.Vector3());
    expect([s.x, s.y, s.z]).toEqual([10, 20, 30]);
  });
  it('не STEP — зрозуміла помилка, а не порожня модель', async () => {
    await expect(stepToGlb(new TextEncoder().encode('не step'))).rejects.toThrow('У файлі немає 3D-тіл STEP');
  }, 30000);
});
