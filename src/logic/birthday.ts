import type { Birthday } from '../types';
import { daysUntilBirthday } from './today';

export interface BirthdayInfo { inDays: number; age: number | undefined; dateLabel: string }

export function birthdayInfo(b: Birthday, now: Date): BirthdayInfo {
  const inDays = daysUntilBirthday(b, now);
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + inDays);
  return {
    inDays,
    age: b.year ? next.getFullYear() - b.year : undefined,
    dateLabel: new Date(2000, b.month - 1, b.day).toLocaleDateString('he-IL', { day: 'numeric', month: 'long' }),
  };
}

export function birthdayText(info: BirthdayInfo): string {
  const when = info.inDays === 0 ? 'היום' : info.inDays === 1 ? 'מחר' : info.inDays <= 30 ? `בעוד ${info.inDays} ימים` : '';
  return ['יום הולדת' + (info.age ? ` ${info.age}` : '') + ` ב-${info.dateLabel}`, when].filter(Boolean).join(', ');
}

export function birthdayGreeting(name: string): string {
  const first = name.trim().split(/\s+/)[0];
  return `מזל טוב ליום ההולדת${first ? ' ' + first : ''}! שנה נהדרת`;
}
