import type { Contact, CrmData } from '../types';
import { emptyCrmData } from './crmData';

export const contact = (id: string, extra: Partial<Contact> = {}): Contact => ({
  resourceName: `people/${id}`, etag: 'e', name: `Name ${id}`, phones: [], emails: [], labels: [], ...extra,
});
export const crm = (extra: Partial<CrmData> = {}): CrmData => ({ ...emptyCrmData(), ...extra });
