// PreToolUse: що не правлять руками. Код 2 зупиняє дію й показує причину Claude.
let s = ''; for await (const c of process.stdin) s += c;
let p = ''; try { p = JSON.parse(s).tool_input?.file_path || '' } catch { /* не наш формат */ }
const no = (m) => { console.error(m); process.exit(2) };
if (/\.vyrib\.json$/.test(p)) no("Файл виробу не правлять вручну. Команда: npm run -s shafa -- zastosuvaty '<json>' " + p);
if (/src\/engine\/engine\.gen\.js$/.test(p)) no('engine.gen.js збирається сам. Правте plugin/engine, потім npm run sync-engine.');
if (/(^|\/)(dist|dist-cli|dist-plugin)\//.test(p)) no('Це результат збірки. Правте джерело й запустіть npm run build або npm run plugin.');
if (/\.perevirka\.json$|\.result\.json$/.test(p)) no('Результат рушія й перевірки пише сам рушій. Змініть проєкт *.shafa.json.');
