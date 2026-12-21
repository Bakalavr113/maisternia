// Контурна ізометрія для гайда: білі плити з чорним контуром, ближчі закривають дальші.
export interface B3 { code: string; x: number; y: number; z: number; w: number; h: number; d: number; tone?: 'new' | 'old' | 'hot'; name?: string }
export interface Poly { d: string; tone: string; code: string; face: 't' | 'f' | 's' }
/** Дивимось згори, спереду й трохи справа. y — вгору, z — до глядача. */
export const P2 = (x: number, y: number, z: number): [number, number] => [x * .94 - z * .5, -y + x * .18 + z * .4];
const pt = (p: [number, number]) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`;
/** Порядок малювання: A раніше за B, якщо A далі. Коробки не перетинаються, тож вистачає розділювальної осі. */
export function order(B: B3[]): B3[] {
  const n = B.length, E = 1, behind = (a: B3, b: B3) => a.z + a.d <= b.z + E ? 1 : b.z + b.d <= a.z + E ? -1 : a.y + a.h <= b.y + E ? 1 : b.y + b.h <= a.y + E ? -1 : b.x + b.w <= a.x + E ? 1 : a.x + a.w <= b.x + E ? -1 : a.z + a.d < b.z + b.d ? 1 : -1, box = B.map(b => { const q = corners(b); return [Math.min(...q.map(p => p[0])), Math.max(...q.map(p => p[0])), Math.min(...q.map(p => p[1])), Math.max(...q.map(p => p[1]))] }), out: number[][] = B.map(() => []), deg = B.map(() => 0);
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const a = box[i], b = box[j]; if (a[1] <= b[0] || b[1] <= a[0] || a[3] <= b[2] || b[3] <= a[2]) continue; if (behind(B[i], B[j]) > 0) { out[i].push(j); deg[j]++ } else { out[j].push(i); deg[i]++ } }
  const Q = B.map((_, i) => i).filter(i => !deg[i]), R: number[] = [], done = new Set<number>(); while (R.length < n) { let i = Q.shift(); if (i == null) { let best = -1; for (let k = 0; k < n; k++) if (!done.has(k) && (best < 0 || deg[k] < deg[best])) best = k; i = best } if (done.has(i)) continue; done.add(i); R.push(i); for (const j of out[i]) if (--deg[j] === 0 && !done.has(j)) Q.push(j) } return R.map(i => B[i]);
}
export function corners(b: B3): [number, number][] { const o: [number, number][] = []; for (const x of [b.x, b.x + b.w]) for (const y of [b.y, b.y + b.h]) for (const z of [b.z, b.z + b.d]) o.push(P2(x, y, z)); return o }
/** Видимі грані: верх, перед і лівий або правий бік залежно від нахилу проєкції. */
export function faces(b: B3): Poly[] { const { x, y, z, w, h, d } = b, X = x + w, Y = y + h, Z = z + d, q = (...a: [number, number, number][]) => 'M' + a.map(p => pt(P2(...p))).join('L') + 'Z', t = b.tone || 'old'; return [{ face: 's', code: b.code, tone: t, d: q([X, y, z], [X, Y, z], [X, Y, Z], [X, y, Z]) }, { face: 't', code: b.code, tone: t, d: q([x, Y, z], [X, Y, z], [X, Y, Z], [x, Y, Z]) }, { face: 'f', code: b.code, tone: t, d: q([x, y, Z], [X, y, Z], [X, Y, Z], [x, Y, Z]) }] }
export function view(B: B3[], pad = 60): [number, number, number, number] { const q = B.flatMap(corners); if (!q.length) return [0, 0, 100, 100]; const x = q.map(p => p[0]), y = q.map(p => p[1]), a = Math.min(...x) - pad, b = Math.min(...y) - pad; return [a, b, Math.max(...x) + pad - a, Math.max(...y) + pad - b] }
/** Корпус збирають лицем донизу: перед унизу, верх шафи до глядача. */
export const lay = (b: B3): B3 => ({ ...b, x: b.x, y: -(b.z + b.d), z: b.y, w: b.w, h: b.d, d: b.h });
/** Окрема деталь лежить на підлозі, довга сторона вздовж. */
export const flat = (code: string, L: number, W: number, t = 18, tone: B3['tone'] = 'new'): B3 => ({ code, x: 0, y: 0, z: 0, w: L, h: t, d: W, tone });
