// Тема: «авто» йде за системою, «світла» й «темна» записуються в браузері.
export type Mode = 'auto' | 'light' | 'dark';
const KEY = 'maisternia.theme', MQ = '(prefers-color-scheme: dark)';
export const getMode = (): Mode => { try { const v = localStorage.getItem(KEY); return v === 'light' || v === 'dark' ? v : 'auto' } catch { return 'auto' } };
export function applyMode(m: Mode = getMode()) { const r = document.documentElement; if (m === 'auto') delete r.dataset.theme; else r.dataset.theme = m }
export function setMode(m: Mode) { try { m === 'auto' ? localStorage.removeItem(KEY) : localStorage.setItem(KEY, m) } catch { /* приватний режим: лише до перезавантаження */ } applyMode(m) }

export const resolveMode = (m: Mode, systemDark: boolean): 'light' | 'dark' => m === 'auto' ? (systemDark ? 'dark' : 'light') : m;
const systemDark = () => typeof matchMedia !== 'undefined' && matchMedia(MQ).matches;
/** Чи зараз на екрані темна тема (з урахуванням «авто»). */
export const isDark = () => resolveMode((document.documentElement.dataset.theme as Mode) || 'auto', systemDark()) === 'dark';
/** Підписка на зміну теми: перемикач у шапці або налаштування системи. Повертає відписку. */
export function onTheme(f: (dark: boolean) => void) {
  const g = () => f(isDark()), mo = new MutationObserver(g), mq = matchMedia(MQ);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); mq.addEventListener('change', g);
  return () => { mo.disconnect(); mq.removeEventListener('change', g) };
}

/** Токени 3D-сцени: three.js не читає CSS, тому вони тут. Знімок для клієнта завжди світлий. */
export const SCENE = { light: { bg: '#f1f0ed', floor: '#dcd8d0' }, dark: { bg: '#1c1c24', floor: '#121218' } } as const;
