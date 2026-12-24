// Сервер програми (npm run dev) на комп'ютері власника: ВіЯр, паспорти Hettich, моделі STEP. Без нього — лише те, що вже збережено.
import { useEffect, useState } from 'react';
import type { Cup, Pasport } from './domain/model3d';

let srvP: Promise<boolean> | null = null;
export const server = () => srvP ||= !location.protocol.startsWith('http') ? Promise.resolve(false) : fetch('/api/kataloh/stan').then(r => r.ok && /json/.test(r.headers.get('content-type') || '')).catch(() => false);
export function useServer() { const [ok, so] = useState(false); useEffect(() => { void server().then(so) }, []); return ok }

async function json<T>(r: Response): Promise<T> { const q = /json/.test(r.headers.get('content-type') || '') ? await r.json() : {}; if (!r.ok) throw Object.assign(new Error(q.error || 'Сервер програми не відповів'), { status: r.status }); return q }
/** 404 — на сторінках справді немає; решта (мережа, 500) — спробуємо наступного разу. */
export const notFound = (e: unknown) => (e as { status?: number })?.status === 404;
/** Розміри з eShop Hettich. Помилка з поясненням, якщо на сторінках їх немає. */
export const fetchPasport = (a: string) => fetch('/api/kataloh/pasport?a=' + a).then(r => json<{ url: string; pasport: Pasport }>(r));
/** STEP від Hettich CAD → GLB у katalog/modeli. */
export const uploadStep = (a: string, f: File) => fetch('/api/kataloh/model?a=' + a, { method: 'POST', headers: { 'content-type': 'application/octet-stream' }, body: f }).then(r => json<{ file: string; tri: number; size: [number, number, number]; cup?: Cup }>(r));
export const modelUrl = (file: string) => '/api/kataloh/modeli/' + file;
