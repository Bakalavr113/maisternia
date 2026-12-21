// Збирає рушій плагіна в один модуль для React. Джерело правди — папка engine плагіна, тут формул немає.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const src = [process.env.SHAFY_ENGINE, path.join(here, '../../plugin/engine'), path.join(here, '../engine-src')].find(p => p && fs.existsSync(path.join(p, 'shafa-engine.js')));
if (!src) { console.error('Не знайдено рушій: покладіть engine плагіна в engine-src або задайте SHAFY_ENGINE'); process.exit(1); }
const mods = ['led', 'walls', 'extras', 'cutting', 'systems', 'shafa-engine', 'scene', 'entourage', 'closet-view'];
const body = mods.map(m => `'./${m}.js':function(module,exports,require,window){${fs.readFileSync(path.join(src, m + '.js'), 'utf8').replace(/^#!.*\n/, '')}\n}`).join(',\n');
const out = `// ЗГЕНЕРОВАНО scripts/sync-engine.mjs — не редагувати
/* eslint-disable */
const M={},F={${body}};
const q=n=>{if(!M[n]){M[n]={exports:{}};F[n](M[n],M[n].exports,q,undefined)}return M[n].exports};q.main=null;
export const shafa=q('./shafa-engine.js');export const scene=q('./scene.js');export const systems=q('./systems.js');export const walls=q('./walls.js');export const extras=q('./extras.js');export const closet=q('./closet-view.js');
`;
fs.writeFileSync(path.join(here, '../src/engine/engine.gen.js'), out);
