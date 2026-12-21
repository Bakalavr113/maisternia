// PreToolUse: файл виробу міняють лише через рушій, інакше помилку помітять уже в цеху.
let s = ''; for await (const c of process.stdin) s += c;
let p = ''; try { p = JSON.parse(s).tool_input?.file_path || '' } catch { /* не наш формат */ }
if (/\.vyrib\.json$/.test(p)) { console.error("Файл виробу не правлять вручну. Команда: npm run -s shafa -- zastosuvaty '<json>' " + p); process.exit(2) }
