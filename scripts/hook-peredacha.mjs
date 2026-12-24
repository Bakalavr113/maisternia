// Хуки передачі контексту. Ніколи не блокують: будь-яка помилка → вихід 0.
//   compact (PreCompact): механічний стан у .handoff/auto.md — гілка, коміти, зміни, шлях до запису розмови.
//   start (SessionStart): 2–3 рядки в контекст — що прочитати, щоб продовжити.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const mode = process.argv[2];
const dir = process.env.CLAUDE_PROJECT_DIR || process.cwd();
const auto = join(dir, '.handoff/auto.md');
let s = ''; try { for await (const c of process.stdin) s += c } catch { /* немає вводу */ }
let p = {}; try { p = JSON.parse(s) } catch { /* не наш формат */ }
const git = (...a) => { try { return execFileSync('git', a, { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() } catch { return '—' } };
try {
  if (mode === 'compact') {
    mkdirSync(join(dir, '.handoff'), { recursive: true });
    const st = git('status', '--short');
    writeFileSync(auto, [
      `# Автостан перед стисненням (${new Date().toLocaleString('uk-UA', { dateStyle: 'short', timeStyle: 'short' })}, ${p.trigger || '?'})`,
      `- Гілка: ${git('branch', '--show-current')}`,
      `- Останні коміти:\n${git('log', '-5', '--format=%h %<(90,trunc)%s').replace(/ +$/gm, '').split('\n').map(l => '  - ' + l).join('\n')}`,
      `- Незакомічене: ${st === '' ? 'нічого' : '\n' + st.split('\n').slice(0, 30).map(l => '  ' + l).join('\n')}`,
      `- Повний запис розмови: ${p.transcript_path || '—'}`,
      '', 'Зміст (рішення, план) — у docs/handoff/STAN.md і звітах .handoff/<гілка>/.', '',
    ].join('\n'));
  } else if (mode === 'start') {
    const l = ['Продовження роботи: спершу прочитай docs/handoff/STAN.md.'];
    if (existsSync(auto)) l.push('Механічний стан останньої сесії перед стисненням: .handoff/auto.md.');
    console.log(l.join('\n'));
  }
} catch { /* хук не має заважати */ }
process.exit(0);
