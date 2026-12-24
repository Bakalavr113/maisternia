// STEP виробника → GLB для 3D. Лише на дев-сервері: OpenCascade (occt-import-js, LGPL) важить 7,6 МБ і в програму не йде.
import { createRequire } from 'node:module';
import { cupOf, type Cup } from '../src/domain/model3d';

export interface Mesh { pos: Float32Array; nrm?: Float32Array; idx: Uint32Array; color?: [number, number, number] }
export interface Glb { glb: Uint8Array; tri: number; size: [number, number, number]; cup?: Cup }

/** Сітки → один файл glTF 2.0 (binary). Одиниці — мм, як у сцені програми. */
export function glbOf(meshes: Mesh[]): Glb {
  const views: { buffer: number; byteOffset: number; byteLength: number; target: number }[] = [], acc: object[] = [], parts: Uint8Array[] = [];
  let off = 0, tri = 0; const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  const put = (a: Float32Array | Uint32Array, target: number) => { const b = new Uint8Array(a.buffer, a.byteOffset, a.byteLength), pad = (4 - (b.length % 4)) % 4; views.push({ buffer: 0, byteOffset: off, byteLength: b.length, target }); parts.push(b, new Uint8Array(pad)); off += b.length + pad; return views.length - 1 };
  const prims = meshes.map((m, i) => {
    const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
    for (let j = 0; j < m.pos.length; j += 3) for (let k = 0; k < 3; k++) { const v = m.pos[j + k]; if (v < mn[k]) mn[k] = v; if (v > mx[k]) mx[k] = v }
    for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], mn[k]); hi[k] = Math.max(hi[k], mx[k]) }
    tri += m.idx.length / 3;
    const attributes: Record<string, number> = { POSITION: acc.push({ bufferView: put(m.pos, 34962), componentType: 5126, count: m.pos.length / 3, type: 'VEC3', min: mn, max: mx }) - 1 };
    if (m.nrm && m.nrm.length === m.pos.length) attributes.NORMAL = acc.push({ bufferView: put(m.nrm, 34962), componentType: 5126, count: m.nrm.length / 3, type: 'VEC3' }) - 1;
    const indices = acc.push({ bufferView: put(m.idx, 34963), componentType: 5125, count: m.idx.length, type: 'SCALAR' }) - 1;
    return { mesh: { primitives: [{ attributes, indices, material: i }] }, material: { pbrMetallicRoughness: { baseColorFactor: [...(m.color || [0.62, 0.64, 0.66]), 1], metallicFactor: 0.6, roughnessFactor: 0.35 } } };
  });
  const json = { asset: { version: '2.0', generator: 'Майстерня step-glb' }, scene: 0, scenes: [{ nodes: prims.map((_, i) => i) }], nodes: prims.map((_, i) => ({ mesh: i })), meshes: prims.map(p => p.mesh), materials: prims.map(p => p.material), buffers: [{ byteLength: off }], bufferViews: views, accessors: acc };
  const js = new TextEncoder().encode(JSON.stringify(json)), jp = (4 - (js.length % 4)) % 4, jl = js.length + jp, total = 12 + 8 + jl + 8 + off;
  const out = new Uint8Array(total), dv = new DataView(out.buffer);
  dv.setUint32(0, 0x46546c67, true); dv.setUint32(4, 2, true); dv.setUint32(8, total, true);
  dv.setUint32(12, jl, true); dv.setUint32(16, 0x4e4f534a, true); out.set(js, 20); out.fill(0x20, 20 + js.length, 20 + jl);
  let p = 20 + jl; dv.setUint32(p, off, true); dv.setUint32(p + 4, 0x004e4942, true); p += 8; for (const b of parts) { out.set(b, p); p += b.length }
  const r1 = (v: number) => Math.round(v * 10) / 10;
  return { glb: out, tri, size: meshes.length ? [r1(hi[0] - lo[0]), r1(hi[1] - lo[1]), r1(hi[2] - lo[2])] : [0, 0, 0] };
}

let occt: Promise<any> | null = null;
/** Розбирає STEP. Помилка — коли файл не STEP або в ньому немає тіл. */
export async function stepToGlb(bytes: Uint8Array): Promise<Glb> {
  occt ||= createRequire(import.meta.url)('occt-import-js')().catch((e: unknown) => { occt = null; throw e }); // невдалий запуск не кешуємо
  const r = (await occt).ReadStepFile(bytes, null);
  if (!r?.success || !r.meshes?.length) throw new Error('У файлі немає 3D-тіл STEP');
  const g = glbOf(r.meshes.map((m: any) => ({ pos: new Float32Array(m.attributes.position.array), nrm: m.attributes.normal ? new Float32Array(m.attributes.normal.array) : undefined, idx: new Uint32Array(m.index.array), color: m.color })));
  g.cup = cupOf(new TextDecoder('latin1').decode(bytes), r.meshes.map((m: any) => m.attributes.position.array)); // чашка ⌀35: де фасад і куди плече
  return g;
}
