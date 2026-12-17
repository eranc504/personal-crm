import type { Contact, CrmData } from '../types';
import { computeToday } from '../logic/today';

export function TodayScreen({ contacts, data, now = new Date(), onOpen, toggleFollowUp, onQuickLog }: {
  contacts: Contact[]; data: CrmData; now?: Date; onOpen: (c: Contact) => void; toggleFollowUp: (id: string) => void; onQuickLog?: () => void;
}) {
  const t = computeToday(contacts, data, now);
  const byId = new Map(contacts.map((c) => [c.resourceName, c]));
  const empty = !t.dueFollowUps.length && !t.overdueContacts.length && !t.birthdays.length;
  return (
    <div>
      <h1>היום</h1>
      {onQuickLog && <button class="primary wide" onClick={onQuickLog}>תיעוד מהיר</button>}
      {empty && <p class="muted">אין משהו דחוף היום</p>}
      {t.dueFollowUps.length > 0 && (
        <section>
          <h2>משימות</h2>
          <ul>{t.dueFollowUps.map((f) => {
            const c = byId.get(f.contactId)!;
            return (
              <li key={f.id}>
                <label><input type="checkbox" checked={f.done} onChange={() => toggleFollowUp(f.id)} />{f.text}</label>
                <button class="link" onClick={() => onOpen(c)}>{c.name}</button>
              </li>
            );
          })}</ul>
        </section>
      )}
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
              <span class="muted">{inDays === 0 ? 'היום' : inDays === 1 ? 'מחר' : `בעוד ${inDays} ימים`}</span>
            </li>
          ))}</ul>
        </section>
      )}
    </div>
  );
}
