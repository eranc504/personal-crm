import type { Contact, CrmData, FollowUp } from '../types';
import { computeToday } from '../logic/today';
import { matchEvent } from '../logic/matchEvent';
import type { CalendarEvent } from '../google/calendar';

const inDaysText = (n: number) => (n === 0 ? 'היום' : n === 1 ? 'מחר' : `בעוד ${n} ימים`);
const hm = (iso: string) => new Date(iso).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' });

export function TodayScreen({ contacts, data, now = new Date(), onOpen, toggleFollowUp, onQuickLog, calendar, onPrep }: {
  contacts: Contact[]; data: CrmData; now?: Date; onOpen: (c: Contact) => void; toggleFollowUp: (id: string) => void; onQuickLog?: () => void;
  calendar?: { enabled: boolean; events: CalendarEvent[] | null; error: string }; onPrep?: (c: Contact) => void;
}) {
  const t = computeToday(contacts, data, now);
  const byId = new Map(contacts.map((c) => [c.resourceName, c]));
  const empty = !t.dueFollowUps.length && !t.undatedFollowUps.length && !t.overdueContacts.length && !t.birthdays.length && !(calendar?.enabled && (calendar.events?.length || calendar.error));
  const soon = new Map(t.upcomingFollowUps.map((x) => [x.followUp.id, x.inDays]));
  const tasks = (title: string, items: FollowUp[]) => items.length > 0 && (
    <section>
      <h2>{title}</h2>
      <ul>{items.map((f) => {
        const c = byId.get(f.contactId)!;
        return (
          <li key={f.id}>
            <label><input type="checkbox" checked={f.done} onChange={() => toggleFollowUp(f.id)} />{f.text}</label>
            {soon.has(f.id) && <span class="muted">{inDaysText(soon.get(f.id)!)}</span>}
            <button class="link" onClick={() => onOpen(c)}>{c.name}</button>
          </li>
        );
      })}</ul>
    </section>
  );
  return (
    <div>
      <h1>היום</h1>
      {onQuickLog && <button class="primary wide" onClick={onQuickLog}>תיעוד מהיר</button>}
      {empty && <p class="muted">אין משהו דחוף היום</p>}
      {calendar?.enabled && (
        <section>
          <h2>פגישות היום</h2>
          {calendar.error && <p class="muted">{calendar.error}</p>}
          {!calendar.error && !calendar.events && <p class="muted">טוען את היומן</p>}
          {calendar.events?.length === 0 && <p class="muted">אין פגישות ביומן היום</p>}
          {!!calendar.events?.length && (
            <ul>{calendar.events.map((e) => {
              const people = matchEvent(e, contacts);
              return (
                <li key={e.id}>
                  <strong>{e.title}</strong>
                  <p class="muted">{e.allDay ? 'כל היום' : <bdi dir="ltr">{`${hm(e.start)}-${hm(e.end)}`}</bdi>}{e.location ? ` · ${e.location}` : ''}</p>
                  {people.map((c) => <button key={c.resourceName} class="link" onClick={() => onPrep?.(c)}>{`הכנה לפגישה: ${c.name}`}</button>)}
                  {people.length === 0 && <p class="muted">לא זוהה איש קשר</p>}
                </li>
              );
            })}</ul>
          )}
        </section>
      )}
      {tasks('משימות', t.dueFollowUps)}
      {tasks('משימות לשבוע הקרוב', t.upcomingFollowUps.map((x) => x.followUp))}
      {t.overdueContacts.length > 0 && (
        <section>
          <h2>כדאי ליצור קשר</h2>
          <ul>{t.overdueContacts.map(({ contact, daysSince }) => (
            <li key={contact.resourceName}>
              <button class="link" onClick={() => onOpen(contact)}>{contact.name}</button>
              <span class="muted">{daysSince === null ? 'עוד לא נפגשתם' : `לא דיברתם ${daysSince} ימים`}</span>
            </li>
          ))}</ul>
        </section>
      )}
      {t.birthdays.length > 0 && (
        <section>
          <h2>ימי הולדת</h2>
          <ul>{t.birthdays.map(({ contact, inDays }) => (
            <li key={contact.resourceName}>
              <button class="link" onClick={() => onOpen(contact)}>{contact.name}</button>
              <span class="muted">{inDaysText(inDays)}</span>
            </li>
          ))}</ul>
        </section>
      )}
      {tasks('משימות ללא תאריך', t.undatedFollowUps)}
    </div>
  );
}
