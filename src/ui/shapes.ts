// Умовні 3D-моделі фурнітури за видом і розміром з каталогу. Форма приблизна, габарит справжній, якщо він відомий.
import * as THREE from 'three'; import type { CatalogItem } from '../domain/types';
export interface Box3 { w: number; h: number; d: number; known: boolean }
/** Габарит у секції: чого в каталозі немає, беремо типове й позначаємо. */
export function sizeOf(c: CatalogItem, S: number, SD: number): Box3 { const s = c.size || {}, n = c.name.toLowerCase(), wide = !!c.fit || /кошик|полиц|поличк|брючниц|вішалк/.test(n); const w = Math.min(s.w || (wide ? S - 26 : 120), S), h = s.h || (/білизн/.test(n) ? 560 : /кошик/.test(n) ? 180 : /полиц|поличк/.test(n) ? 90 : /мікроліфт/.test(n) ? 30 : /вішалк/.test(n) ? 220 : /обмежувач/.test(n) ? 240 : 80), d = Math.min(s.d || (/обмежувач/.test(n) ? 26 : /мікроліфт/.test(n) ? 350 : Math.min(460, SD - 40)), SD); return { w, h, d, known: !!(s.w || c.fit) && !!s.h && !!s.d } }
export function shape(c: CatalogItem, b: Box3, bad: boolean): THREE.Group {
  const g = new THREE.Group(), n = c.name.toLowerCase(), col = bad ? '#d2232a' : /чорн|графіт|антрацит/.test(n) ? '#3b3e41' : /біл/.test(n) ? '#ecebe6' : /мок+о|беж|горіх/.test(n) ? '#8a6e55' : '#9aa0a5', M = new THREE.MeshStandardMaterial({ color: col, metalness: .45, roughness: .4 }), soft = new THREE.MeshStandardMaterial({ color: col, roughness: .8 }), { w, h, d } = b;
  const add = (geo: THREE.BufferGeometry, x: number, y: number, z: number, m = M, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); g.add(o); return o }, bar = (L: number, ax: 'x' | 'y' | 'z', x: number, y: number, z: number, r = 3) => add(new THREE.CylinderGeometry(r, r, L, 8), x, y, z, M, ax === 'z' ? Math.PI / 2 : 0, 0, ax === 'x' ? Math.PI / 2 : 0);
  const ring = (y: number, W = w, D = d) => { bar(W, 'x', 0, y, D / 2, 4); bar(W, 'x', 0, y, -D / 2, 4); bar(D, 'z', W / 2, y, 0, 4); bar(D, 'z', -W / 2, y, 0, 4) };
  if (/обмежувач|ножиці/.test(n)) { const L = 119; add(new THREE.BoxGeometry(3, 47, 15), 0, h / 2 - 24, -4); add(new THREE.BoxGeometry(3, L, 13), -4, h / 2 - 24 - L * .42, -2); add(new THREE.BoxGeometry(3, L, 13), 4, h / 2 - 24 - L * .5, 2); add(new THREE.BoxGeometry(17, 47, 3), 0, h / 2 - 24 - L, d / 2 - 2) }
  else if (/білизн/.test(n) && !/металева сітка/.test(n)) { add(new THREE.BoxGeometry(w - 10, h - 20, d - 10), 0, -10, 0, soft); ring(h / 2) }
  else if (/кошик/.test(n)) { ring(h / 2); ring(-h / 2, w - 24, d - 24); const nx = Math.max(4, Math.round(w / 45)), nz = Math.max(4, Math.round(d / 45)); for (let i = 0; i <= nx; i++) { const x = -w / 2 + 12 + (w - 24) * i / nx; bar(d - 24, 'z', x, -h / 2, 0, 1.6); for (const z of [-d / 2 + 6, d / 2 - 6]) bar(h, 'y', x, 0, z, 1.6) } for (let i = 1; i < nz; i++) for (const x of [-w / 2 + 6, w / 2 - 6]) bar(h, 'y', x, 0, -d / 2 + d * i / nz, 1.6); if (/перегород/.test(n)) for (const x of [-w / 6, w / 6]) add(new THREE.BoxGeometry(2, h * .8, d - 30), x, 0, 0, soft) }
  else if (/взутт/.test(n)) { const lv = /2-х|дворівн/.test(n) ? 2 : 1; for (let i = 0; i < lv; i++) for (let j = 0; j < 5; j++) bar(w, 'x', 0, -h / 2 + (lv > 1 ? i * h * .55 : 0) + j * 18, d / 2 - 20 - j * (Math.min(d, 320) - 40) / 4, 4) }
  else if (/органайзер|вкладк|розділюв/.test(n)) { add(new THREE.BoxGeometry(w, 6, d), 0, -h / 2 + 3, 0, soft); for (const x of [-w / 2 + 3, w / 2 - 3]) add(new THREE.BoxGeometry(6, h, d), x, 0, 0, soft); for (let i = 0; i <= 4; i++) add(new THREE.BoxGeometry(w, h, 5), 0, 0, -d / 2 + 3 + (d - 6) * i / 4, soft) }
  else if (/вішалк|брючниц/.test(n)) { bar(d, 'z', -w / 2 + 6, h / 2, 0, 5); bar(d, 'z', w / 2 - 6, h / 2, 0, 5); for (let i = 0; i < 6; i++) bar(w, 'x', 0, h / 2 - 12, -d / 2 + 30 + (d - 60) * i / 5, 4) }
  else if (/мікроліфт|штанг|труба/.test(n)) { add(new THREE.BoxGeometry(24, 14, d), 0, h / 2, 0); bar(d * .9, 'z', 0, -h / 2 + 6, 10, 6) }
  else if (/полиц|поличк/.test(n)) { ring(-h / 2 + 6); add(new THREE.BoxGeometry(w - 10, 4, d - 10), 0, -h / 2 + 6, 0, /скло/.test(n) ? new THREE.MeshStandardMaterial({ color: '#c5dde6', transparent: true, opacity: .5 }) : soft); bar(w, 'x', 0, h / 2, -d / 2, 4) }
  else { add(new THREE.BoxGeometry(w, h, d), 0, 0, 0, soft); }
  return g;
}

export interface Grip { type: string; cc: number; color: string; metal: boolean; long: boolean }
/** Вигляд ручки з каталогу: колір за назвою, довжина за міжцентровою. Профіль умовний. */
export function gripOf(c: CatalogItem | undefined, type: string, cc: number): Grip { const n = ((c?.name || '') + ' ' + (c?.sub || '')).toLowerCase(), K: [RegExp, string][] = [[/чорн|антрацит|графіт/, '#26272a'], [/біл/, '#efeeea'], [/золот|латун|gold/, '#c49a4a'], [/бронз|мідь/, '#8a5a38'], [/хром/, '#d9dde0'], [/сталь|inox/, '#9b9fa1'], [/нікел/, '#b9b4a8'], [/дерев|дуб|горіх/, '#9a744c']]; return { type, cc, color: K.find(([r]) => r.test(n))?.[1] || '#9b9fa1', metal: !/біл|дерев|дуб|горіх/.test(n), long: cc >= 600 } }
/** Ручка вздовж осі Y, основа в z = 0, на лице фасаду. Розміри типові для свого виду, довжина — від міжцентрової. */
export function gripShape(k: Grip): THREE.Group {
  const g = new THREE.Group(), M = new THREE.MeshStandardMaterial({ color: k.color, metalness: k.metal ? .7 : .05, roughness: k.metal ? .38 : .7 }), add = (q: THREE.BufferGeometry, x: number, y: number, z: number, rx = 0) => { const o = new THREE.Mesh(q, M); o.position.set(x, y, z); o.rotation.x = rx; g.add(o); return o };
  if (k.type === 'knob') { add(new THREE.CylinderGeometry(5, 7, 18, 20), 0, 0, 9, Math.PI / 2); add(new THREE.CylinderGeometry(14, 12, 9, 28), 0, 0, 22, Math.PI / 2) }
  // ракушка: накладна чаша 30 мм завширшки на довжину міжцентрової плюс 30, виступає на 14 мм
  else if (k.type === 'cup') { const L = k.cc + 30, sh = new THREE.Shape(); sh.absarc(0, -L / 2 + 15, 15, Math.PI, 2 * Math.PI, false); sh.absarc(0, L / 2 - 15, 15, 0, Math.PI, false); add(new THREE.ExtrudeGeometry(sh, { depth: 4, bevelEnabled: true, bevelThickness: 2, bevelSize: 2, bevelSegments: 3 }), 0, 0, 2); const lip = new THREE.CylinderGeometry(15, 15, L - 30, 20, 1, true, 0, Math.PI); add(lip, 0, 0, 6, 0).rotation.set(0, Math.PI / 2, 0); for (const s of [-1, 1]) add(new THREE.SphereGeometry(15, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), 0, s * (L / 2 - 15), 6).rotation.set(s * Math.PI / 2 * -1 + (s > 0 ? Math.PI : 0), 0, 0) }
  else if (k.type === 'edge') add(new THREE.BoxGeometry(4, Math.max(k.cc + 40, 120), 24), 0, 0, 6);
  else if (k.long) { add(new THREE.BoxGeometry(14, k.cc + 36, 8), 0, 0, 30); for (const s of [-1, 1]) add(new THREE.CylinderGeometry(5, 6, 26, 14), 0, s * k.cc / 2, 13, Math.PI / 2) }
  else { add(new THREE.CylinderGeometry(5, 5, k.cc + 24, 16), 0, 0, 32); for (const s of [-1, 1]) add(new THREE.CylinderGeometry(4.5, 5.5, 30, 14), 0, s * k.cc / 2, 15, Math.PI / 2) }
  return g;
}
