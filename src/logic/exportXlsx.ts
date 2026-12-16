import type { Contact, CrmData } from '../types';
import { CATEGORY_LABELS, KIND_LABELS } from '../ui/labels';
import { lastContactAt } from './today';

export interface ExportRows { contacts: string[][]; meetings: string[][]; followUps: string[][]; points: string[][] }

const date = (iso?: Date | null) => (iso ? iso.toISOString().slice(0, 10) : '');

export function buildExportRows(contacts: Contact[], data: CrmData): ExportRows {
  const nameOf = (id: string) => contacts.find((c) => c.resourceName === id)?.name ?? 'איש קשר לא קיים';
  return {
    contacts: [
      ['שם', 'חברה', 'תפקיד', 'טלפון', 'מייל', 'תגיות', 'קשר אחרון'],
      ...contacts.map((c) => [c.name, c.company ?? '', c.title ?? '', c.phones.join(', '), c.emails.join(', '), c.labels.join(', '), date(lastContactAt(c.resourceName, data))]),
    ],
    meetings: [
      ['איש קשר', 'תאריך', 'סוג', 'מקום', 'סיכום', 'החלטות'],
      ...data.meetings.filter((m) => !m.deletedAt).map((m) => [nameOf(m.contactId), m.at.slice(0, 10), KIND_LABELS[m.kind], m.place ?? '', m.summary, m.decisions ?? '']),
    ],
    followUps: [
      ['איש קשר', 'משימה', 'יעד', 'בוצע'],
      ...data.followUps.filter((f) => !f.deletedAt).map((f) => [nameOf(f.contactId), f.text, f.due ?? '', f.done ? 'כן' : 'לא']),
    ],
    points: [
      ['איש קשר', 'קטגוריה', 'נקודה'],
      ...data.points.filter((p) => !p.deletedAt).map((p) => [nameOf(p.contactId), CATEGORY_LABELS[p.category], p.text]),
    ],
  };
}

export async function exportToXlsx(rows: ExportRows): Promise<Blob> {
  const XLSX = await import('xlsx');
  const wb = XLSX.utils.book_new();
  const sheets: [string, string[][]][] = [['אנשי קשר', rows.contacts], ['פגישות', rows.meetings], ['משימות', rows.followUps], ['נקודות אישיות', rows.points]];
  for (const [name, aoa] of sheets) XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(aoa), name);
  const out = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
  return new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}
