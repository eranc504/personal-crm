import type { PointCategory } from '../types';

export const CATEGORY_LABELS: Record<PointCategory, string> = {
  family: 'משפחה', hobbies: 'תחביבים', preferences: 'העדפות', general: 'כללי',
};
export const KIND_LABELS = { meeting: 'פגישה', call: 'שיחה', message: 'הודעה' } as const;
export const fmtDate = (iso: string) => new Date(iso).toLocaleDateString('he-IL');
