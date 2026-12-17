import { birthdayInfo, birthdayGreeting } from './birthday';

const now = new Date(2026, 11, 16, 9); // 16 Dec 2026

test('upcoming birthday with a year gives the age they turn', () => {
  expect(birthdayInfo({ month: 12, day: 18, year: 1985 }, now)).toEqual({ inDays: 2, age: 41, dateLabel: '18 בדצמבר' });
});
test('without a year there is no age', () => {
  expect(birthdayInfo({ month: 12, day: 16 }, now)).toEqual({ inDays: 0, age: undefined, dateLabel: '16 בדצמבר' });
});
test('birthday already passed this year counts to next year, age is next age', () => {
  const r = birthdayInfo({ month: 12, day: 15, year: 1980 }, now);
  expect(r.inDays).toBe(364);
  expect(r.age).toBe(47);
});
test('29 February in a non-leap year is celebrated on 28 February', () => {
  expect(birthdayInfo({ month: 2, day: 29, year: 2000 }, new Date(2027, 1, 26)).inDays).toBe(2);
});
test('greeting uses the first name only', () => {
  expect(birthdayGreeting('דנה כהן')).toBe('מזל טוב ליום ההולדת דנה! שנה נהדרת');
  expect(birthdayGreeting('')).toBe('מזל טוב ליום ההולדת! שנה נהדרת');
});
