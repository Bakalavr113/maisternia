// PostToolUse: після зміни рушія одразу перебудувати модуль для програми, щоб тести й екрани бачили нову формулу.
import { execFileSync } from 'node:child_process';
let s = ''; for await (const c of process.stdin) s += c;
let p = ''; try { p = JSON.parse(s).tool_input?.file_path || '' } catch { /* не наш формат */ }
if (/plugin\/engine\/[^/]+\.js$/.test(p)) { try { execFileSync('node', ['scripts/sync-engine.mjs'], { cwd: process.env.CLAUDE_PROJECT_DIR || '.' }); console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PostToolUse', additionalContext: 'Рушій змінено: engine.gen.js перебудовано. Перед готово: npm test і npm run test:validator.' } })) } catch (e) { console.error('sync-engine: ' + e.message); process.exit(2) } }
