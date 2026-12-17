import type { Contact } from '../types';

export interface Visibility { hiddenLabels: string[]; hideUnlabeled: boolean }

/** A contact is shown if it has any label that is not hidden, or (with no labels) unlabeled contacts are allowed. */
export function isVisible(c: Contact, v: Visibility): boolean {
  if (c.labels.length === 0) return !v.hideUnlabeled;
  return c.labels.some((l) => !v.hiddenLabels.includes(l));
}

export function filterVisible(contacts: Contact[], v: Visibility): Contact[] {
  return contacts.filter((c) => isVisible(c, v));
}
