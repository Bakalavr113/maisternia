// Один товар ВіЯру за посиланням. Сторінку читає сервер npm run dev на комп'ютері власника.
import type { CatalogItem } from './domain/types'; import { isCat, slug } from './domain/viyar';
export async function fetchViyar(url: string, s: string): Promise<CatalogItem> {
  const u = url.split(/[?#]/)[0].replace(/([^/])$/, '$1/'); if (!isCat(u)) throw new Error('Це не сторінка товару ВіЯру. Відкрийте товар і скопіюйте адресу.');
  const need = new Error('Посилання читаються, коли програму запущено через npm run dev. Або додайте товар у каталозі вручну.'); if (!location.protocol.startsWith('http')) throw need;
  const api = async (p: string, body?: object) => { let r: Response; try { r = await fetch('/api/kataloh' + p, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : undefined) } catch { throw need } if (!/json/.test(r.headers.get('content-type') || '')) throw need; const q = await r.json(); if (!r.ok) throw new Error(q.error || 'Не вдалося прочитати'); return q };
  await api('', { url: u, pages: 1, details: false }); let st: any; for (let i = 0; i < 60; i++) { await new Promise(r => setTimeout(r, 700)); st = await api('/stan'); if (!st.running) break } if (st.running) throw new Error('ВіЯр довго не відповідає. Спробуйте ще раз.');
  if (st.error) throw new Error(st.error); const q = await api(''), c = (q.items as CatalogItem[]).find(x => slug(x.url || '') === s); if (!c) throw new Error('Це розділ, а не товар: ціни звідти вже в каталозі. Для шафи дайте посилання на один товар.'); return c;
}
