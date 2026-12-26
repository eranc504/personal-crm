import type { ContactSetting, CrmData, ItemPatch } from '../types';

const DAY = 86400000;

export function emptyCrmData(): CrmData {
  return { version: 1, meetings: [], followUps: [], points: [], settings: [] };
}

function mergeById<T extends { updatedAt: string }>(a: T[], b: T[], key: (x: T) => string): T[] {
  const out = new Map<string, T>();
  for (const item of [...a, ...b]) {
    const cur = out.get(key(item));
    if (!cur || item.updatedAt > cur.updatedAt) out.set(key(item), item);
  }
  return [...out.values()];
}

export function mergeCrm(a: CrmData, b: CrmData): CrmData {
  return {
    version: 1,
    meetings: mergeById(a.meetings, b.meetings, (x) => x.id),
    followUps: mergeById(a.followUps, b.followUps, (x) => x.id),
    points: mergeById(a.points, b.points, (x) => x.id),
    settings: mergeById(a.settings, b.settings, (x) => x.contactId),
  };
}

export function softDelete<T extends { deletedAt?: string; updatedAt: string }>(item: T, now: Date): T {
  const t = now.toISOString();
  return { ...item, deletedAt: t, updatedAt: t };
}

export function purgeDeleted(data: CrmData, now: Date): CrmData {
  const cutoff = now.getTime() - 30 * DAY;
  const keep = <T extends { deletedAt?: string }>(x: T) => !x.deletedAt || new Date(x.deletedAt).getTime() >= cutoff;
  return {
    ...data,
    meetings: data.meetings.filter(keep),
    followUps: data.followUps.filter(keep),
    points: data.points.filter(keep),
  };
}

export function updateItem<K extends keyof ItemPatch>(data: CrmData, kind: K, id: string, patch: ItemPatch[K], now: Date): CrmData {
  const list = ({ meeting: 'meetings', followUp: 'followUps', point: 'points' } as const)[kind];
  const change = (x: { id: string }) => (x.id === id ? { ...x, ...patch, updatedAt: now.toISOString() } : x);
  return { ...data, [list]: data[list].map(change) };
}

export function upsertSetting(data: CrmData, s: ContactSetting): CrmData {
  return { ...data, settings: [...data.settings.filter((x) => x.contactId !== s.contactId), s] };
}
