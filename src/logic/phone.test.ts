import { normalizePhone } from './phone';

test('Israeli formats normalize to the same number', () => {
  expect(normalizePhone('050-123 4567')).toBe('0501234567');
  expect(normalizePhone('+972501234567')).toBe('0501234567');
  expect(normalizePhone('+972 (50) 123-4567')).toBe('0501234567');
  expect(normalizePhone('972501234567')).toBe('0501234567');
});
test('empty or junk gives empty string', () => { expect(normalizePhone('abc')).toBe(''); });
