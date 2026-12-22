import { describe, expect, it } from 'vitest';
import { resolveMode, SCENE } from '../ui/kit/theme';

describe('тема', () => {
  it('«авто» йде за системою, вибрана — ні', () => {
    expect(resolveMode('auto', true)).toBe('dark'); expect(resolveMode('auto', false)).toBe('light');
    expect(resolveMode('light', true)).toBe('light'); expect(resolveMode('dark', false)).toBe('dark');
  });
  it('3D: темна сцена темніша за світлу, підлога відрізняється від тла', () => {
    const lum = (h: string) => { const n = parseInt(h.slice(1), 16); return .2126 * (n >> 16) + .7152 * (n >> 8 & 255) + .0722 * (n & 255) };
    expect(lum(SCENE.dark.bg)).toBeLessThan(lum(SCENE.light.bg) / 3);
    for (const t of [SCENE.light, SCENE.dark]) expect(Math.abs(lum(t.bg) - lum(t.floor))).toBeGreaterThan(8);
  });
});
