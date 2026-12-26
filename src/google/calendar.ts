import { fetchJson } from './fetchJson';

export interface CalendarEvent {
  id: string; title: string; start: string; end: string; allDay: boolean; location?: string;
  /** Lower-cased attendee addresses, without the user and rooms. */
  emails: string[];
}

const URL_ = 'https://www.googleapis.com/calendar/v3/calendars/primary/events';
const NOT_MEETINGS = ['workingLocation', 'birthday', 'outOfOffice', 'focusTime'];

export async function listTodayEvents(token: string, now = new Date()): Promise<CalendarEvent[]> {
  const day = (n: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + n).toISOString();
  const q = new URLSearchParams({
    timeMin: day(0), timeMax: day(1), singleEvents: 'true', orderBy: 'startTime', maxResults: '100',
    fields: 'items(id,status,summary,location,start,end,eventType,attendees(email,self,resource,responseStatus))',
  });
  const res = (await fetchJson(`${URL_}?${q}`, {}, token)) as { items?: any[] };
  return (res.items ?? [])
    .filter((e) => e.status !== 'cancelled' && !NOT_MEETINGS.includes(e.eventType)
      && !e.attendees?.some((a: any) => a.self && a.responseStatus === 'declined'))
    .map((e) => ({
      id: e.id, title: e.summary || 'ללא כותרת', location: e.location,
      start: e.start?.dateTime ?? e.start?.date ?? '', end: e.end?.dateTime ?? e.end?.date ?? '', allDay: !e.start?.dateTime,
      emails: (e.attendees ?? []).filter((a: any) => a.email && !a.self && !a.resource).map((a: any) => a.email.toLowerCase()),
    }));
}
