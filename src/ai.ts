// Зв'язок із ШІ лише через свій сервер: ключ у браузер не потрапляє.
const URL_ = '/api/pomichnyk'; const local = () => location.protocol.startsWith('http');
export async function aiReady(): Promise<boolean> { if (!local()) return false; try { const r = await fetch(URL_); return r.ok && (await r.json()).ready === true } catch { return false } }
export async function askAi(body: object): Promise<{ text: string }> { const r = await fetch(URL_, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }), q = await r.json().catch(() => ({})); if (!r.ok) throw new Error(q.error || 'ШІ зараз не відповідає'); return q }
