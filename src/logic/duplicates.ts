import type { Contact } from '../types';
import { normalizePhone } from './phone';

const normName = (s: string) => s.trim().toLowerCase();

export function findDuplicates(candidate: { name: string; phones: string[] }, existing: Contact[]): Contact[] {
  const phones = new Set(candidate.phones.map(normalizePhone).filter(Boolean));
  const name = normName(candidate.name);
  return existing.filter((c) => {
    if (c.phones.some((p) => phones.has(normalizePhone(p)) && normalizePhone(p) !== '')) return true;
    return name !== '' && normName(c.name) === name;
  });
}
