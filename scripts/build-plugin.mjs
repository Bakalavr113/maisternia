// Пакує плагін shafy-pid-viyar з папки plugin: той самий рушій, що в програмі. Результат: dist-plugin/shafy-pid-viyar-<версія>.plugin
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), src = path.join(root, 'plugin'), man = JSON.parse(fs.readFileSync(path.join(src, '.claude-plugin/plugin.json'), 'utf8')), out = path.join(root, 'dist-plugin'), file = path.join(out, `${man.name}-${man.version}.plugin`);
fs.mkdirSync(out, { recursive: true }); fs.rmSync(file, { force: true });
execFileSync('zip', ['-qr', file, '.', '-x', '*__pycache__*', '-x', '*.DS_Store'], { cwd: src, stdio: 'inherit' });
console.log(path.relative(root, file));
