import type { Contact, CrmData, PointCategory } from '../types';
import { calendarDaysSince, lastContactAt } from '../logic/today';
import { birthdayInfo, birthdayText } from '../logic/birthday';
import { toWhatsappNumber } from '../logic/phone';
import { Avatar } from './Avatar';
import { CATEGORY_LABELS, KIND_LABELS, fmtDate } from './labels';

function ago(days: number): string {
  return days <= 0 ? 'היום' : days === 1 ? 'אתמול' : `לפני ${days} ימים`;
}

export function PreMeeting({ contact, data, now = new Date(), onBack, onToggle, onQuickLog }: {
  contact: Contact; data: CrmData; now?: Date; onBack: () => void; onToggle: (id: string) => void; onQuickLog: () => void;
}) {
  const id = contact.resourceName;
  const last = lastContactAt(id, data);
  const lastMeeting = data.meetings.filter((m) => m.contactId === id && !m.deletedAt).sort((a, b) => b.at.localeCompare(a.at))[0];
  const tasks = data.followUps.filter((f) => f.contactId === id && !f.deletedAt && !f.done);
  const points = data.points.filter((p) => p.contactId === id && !p.deletedAt);
  const bday = contact.birthday ? birthdayInfo(contact.birthday, now) : null;
  const sub = [contact.company, contact.title].filter(Boolean).join(', ');

  return (
    <div>
      <button class="link" onClick={onBack}>חזרה</button>
      <div class="hero">
        <Avatar name={contact.name} large />
        <div>
          <h1>{contact.name}</h1>
          {sub && <p class="muted">{sub}</p>}
        </div>
      </div>
      <div class="actions">
        {contact.phones[0] && <a role="link" href={`tel:${contact.phones[0]}`}>חיוג</a>}
        {contact.phones[0] && <a role="link" href={`https://wa.me/${toWhatsappNumber(contact.phones[0])}`}>וואטסאפ</a>}
        <button onClick={onQuickLog}>תיעוד מהיר</button>
      </div>

      <section>
        <h2>מתי דיברנו לאחרונה</h2>
        {last ? <p class="big">{ago(calendarDaysSince(last, now))}</p> : <p class="big">עוד לא נפגשתם</p>}
        {lastMeeting && (
          <>
            <p class="muted">{KIND_LABELS[lastMeeting.kind]} {fmtDate(lastMeeting.at)}{lastMeeting.place ? ` · ${lastMeeting.place}` : ''}</p>
            <p>{lastMeeting.summary}</p>
            {lastMeeting.decisions && <><h3>החלטות</h3><p>{lastMeeting.decisions}</p></>}
          </>
        )}
      </section>

      {tasks.length > 0 && (
        <section>
          <h2>משימות פתוחות</h2>
          <ul>{tasks.map((f) => (
            <li key={f.id}><label><input type="checkbox" checked={f.done} onChange={() => onToggle(f.id)} />{f.text}</label>
              {f.due && <span class="muted"> עד {fmtDate(f.due)}</span>}</li>
          ))}</ul>
        </section>
      )}

      {points.length > 0 && (
        <section>
          <h2>נקודות אישיות</h2>
          {(Object.keys(CATEGORY_LABELS) as PointCategory[]).map((cat) => {
            const items = points.filter((p) => p.category === cat);
            return items.length === 0 ? null : (
              <div key={cat}><h3>{CATEGORY_LABELS[cat]}</h3><ul>{items.map((p) => <li key={p.id}>{p.text}</li>)}</ul></div>
            );
          })}
        </section>
      )}

      {bday && bday.inDays <= 30 && <p class="banner">{birthdayText(bday)}</p>}
    </div>
  );
}
