export interface Birthday { month: number; day: number; year?: number }

export interface Contact {
  resourceName: string;
  etag: string;
  name: string;
  phones: string[];
  emails: string[];
  company?: string;
  title?: string;
  birthday?: Birthday;
  note?: string;
  labels: string[];
  /** Raw People API person, kept so edits preserve fields we do not show. */
  raw?: unknown;
}

export interface Meeting {
  id: string;
  contactId: string;
  at: string;
  kind: 'meeting' | 'call' | 'message';
  place?: string;
  summary: string;
  decisions?: string;
  updatedAt: string;
  deletedAt?: string;
}

export interface FollowUp {
  id: string;
  contactId: string;
  meetingId?: string;
  text: string;
  due?: string;
  done: boolean;
  updatedAt: string;
  deletedAt?: string;
}

export type PointCategory = 'family' | 'hobbies' | 'preferences' | 'general';

export interface PersonalPoint {
  id: string;
  contactId: string;
  category: PointCategory;
  text: string;
  updatedAt: string;
  deletedAt?: string;
}

export interface ContactSetting {
  contactId: string;
  everyDays?: number;
  updatedAt: string;
}

/** The fields the user can change in an existing item. */
export interface ItemPatch {
  meeting: Pick<Meeting, 'kind' | 'at' | 'place' | 'summary' | 'decisions'>;
  followUp: Pick<FollowUp, 'text' | 'due'>;
  point: Pick<PersonalPoint, 'text' | 'category'>;
}

export interface CrmData {
  version: 1;
  meetings: Meeting[];
  followUps: FollowUp[];
  points: PersonalPoint[];
  settings: ContactSetting[];
}
