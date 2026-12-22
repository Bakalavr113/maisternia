// Тема: «авто» йде за системою, «світла» й «темна» записуються в браузері.
export type Mode = 'auto' | 'light' | 'dark';
const KEY = 'maisternia.theme';
export const getMode = (): Mode => { try { const v = localStorage.getItem(KEY); return v === 'light' || v === 'dark' ? v : 'auto' } catch { return 'auto' } };
export function applyMode(m: Mode = getMode()) { const r = document.documentElement; if (m === 'auto') delete r.dataset.theme; else r.dataset.theme = m }
export function setMode(m: Mode) { try { m === 'auto' ? localStorage.removeItem(KEY) : localStorage.setItem(KEY, m) } catch { /* приватний режим: лише до перезавантаження */ } applyMode(m) }
