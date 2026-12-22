import { describe, expect, it } from 'vitest';
import { email, maxLen, need, parseNum, phoneUA, range, firstError, validateAll } from '../ui/kit/validate';

describe('число з поля', () => {
  it('кома, пробіли й мм', () => { expect(parseNum('1 800,5')).toBe(1800.5); expect(parseNum(' 600 мм')).toBe(600); expect(parseNum('')).toBeNull(); expect(parseNum('абв')).toBeNaN() });
});

describe('правила полів', () => {
  it('обовʼязкове поле', () => { expect(need('')).toBe("Заповніть поле"); expect(need('  ')).toBe("Заповніть поле"); expect(need('Іван')).toBeNull(); expect(need(null)).toBe("Заповніть поле") });
  it('межі числа з одиницею', () => {
    const r = range(300, 1200, 'мм');
    expect(r(250)).toBe('Не менше 300 мм'); expect(r(1300)).toBe('Не більше 1200 мм'); expect(r(600)).toBeNull(); expect(r(null)).toBeNull(); expect(r(NaN)).toBe('Введіть число');
  });
  it('телефон України', () => { expect(phoneUA('+380 67 123 45 67')).toBeNull(); expect(phoneUA('067-123-45-67')).toBeNull(); expect(phoneUA('12345')).toBe('Телефон у форматі +380 XX XXX XX XX'); expect(phoneUA('')).toBeNull() });
  it('пошта', () => { expect(email('a@b.ua')).toBeNull(); expect(email('a@b')).toBe('Пошта у форматі імʼя@домен'); expect(email('')).toBeNull() });
  it('довжина тексту', () => { expect(maxLen(5)('123456')).toBe('Не більше 5 символів'); expect(maxLen(5)('12345')).toBeNull() });
  it('перша помилка з кількох правил', () => { expect(firstError('', [need, phoneUA])).toBe('Заповніть поле'); expect(firstError('1', [need, phoneUA])).toMatch(/Телефон/) });
});

describe('форма цілком', () => {
  const rules = { name: [need], phone: [need, phoneUA], w: [range(300, 1200, 'мм')] };
  it('збирає помилки лише з неправильних полів', () => {
    const e = validateAll({ name: '', phone: '+380671234567', w: 2000 }, rules);
    expect(e).toEqual({ name: 'Заповніть поле', w: 'Не більше 1200 мм' });
  });
  it('правильна форма без помилок', () => { expect(validateAll({ name: 'Оля', phone: '0671234567', w: 600 }, rules)).toEqual({}) });
});
