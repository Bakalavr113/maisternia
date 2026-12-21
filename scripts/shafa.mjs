// Збирає команди один раз і запускає; повторна збірка лише після змін коду.
import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), bin = path.join(root, 'dist-cli/shafa.mjs');
const newest = d => Math.max(0, ...fs.readdirSync(d, { withFileTypes: true }).map(f => f.isDirectory() ? newest(path.join(d, f.name)) : f.name === 'engine.gen.js' ? 0 : fs.statSync(path.join(d, f.name)).mtimeMs));
if (!fs.existsSync(bin) || fs.statSync(bin).mtimeMs < Math.max(newest(path.join(root, 'src')), newest(path.join(root, 'plugin', 'engine')), newest(path.join(root, 'montazh')), newest(path.join(root, 'scripts')))) {
  for (const a of [['scripts/sync-engine.mjs'], ['node_modules/vite/bin/vite.js', 'build', '--config', 'vite.cli.config.ts']]) { const p = spawnSync(process.execPath, a, { cwd: root, encoding: 'utf8' }); if (p.status) { console.error(p.stderr || p.stdout); process.exit(1) } }
}
const p = spawnSync(process.execPath, [bin, ...process.argv.slice(2)], { stdio: 'inherit' }); process.exit(p.status ?? 1);
