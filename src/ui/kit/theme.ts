// Тема лише системна: світла чи темна — як у macOS, iOS, Windows. Вибору в програмі немає.
const OLD = 'maisternia.theme', MQ = '(prefers-color-scheme: dark)';
/** Прибирає тему, вибрану колись у старому перемикачі. */
export function applyMode() { try { localStorage.removeItem(OLD) } catch { /* приватний режим */ } delete document.documentElement.dataset.theme }

export const resolveMode = (forced: 'light' | 'dark' | undefined, systemDark: boolean): 'light' | 'dark' => forced || (systemDark ? 'dark' : 'light');
const systemDark = () => typeof matchMedia !== 'undefined' && matchMedia(MQ).matches;
/** Чи зараз на екрані темна тема. data-theme лишився лише для друку й вітрини. */
export const isDark = () => resolveMode(document.documentElement.dataset.theme as 'light' | 'dark' | undefined, systemDark()) === 'dark';
/** Підписка на зміну теми системи. Повертає відписку. */
export function onTheme(f: (dark: boolean) => void) {
  const g = () => f(isDark()), mo = new MutationObserver(g), mq = matchMedia(MQ);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); mq.addEventListener('change', g);
  return () => { mo.disconnect(); mq.removeEventListener('change', g) };
}

/** Токени 3D-сцени: three.js не читає CSS, тому вони тут. Знімок для клієнта завжди світлий. */
export const SCENE = { light: { bg: '#f1f0ed', floor: '#dcd8d0' }, dark: { bg: '#1c1c24', floor: '#121218' } } as const;
