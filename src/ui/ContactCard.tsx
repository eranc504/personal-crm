import { useState } from 'preact/hooks';
import type { Contact, CrmData, FollowUp, Meeting, PersonalPoint, PointCategory } from '../types';
import { toWhatsappNumber } from '../logic/phone';
import { CATEGORY_LABELS, KIND_LABELS, fmtDate } from './labels';
import { DeleteContact } from './DeleteContact';
import { Avatar } from './Avatar';
import { birthdayGreeting, birthdayInfo, birthdayText } from '../logic/birthday';

export interface CardActions {
  addMeeting: (m: Omit<Meeting, 'id' | 'updatedAt'>) => void;
  addFollowUp: (f: { contactId: string; text: string; due?: string }) => void;
  toggleFollowUp: (id: string) => void;
  addPoint: (p: { contactId: string; category: PointCategory; text: string }) => void;
  removeItem: (kind: 'meeting' | 'followUp' | 'point', id: string) => void;
  setEveryDays: (contactId: string, days?: number) => void;
  onEdit: () => void;
  onDelete: () => void;
  onBack: () => void;
  onQuickLog?: () => void;
  onPrep?: () => void;
}

const nowLocal = () => {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
};
const val = (e: Event) => (e.target as HTMLInputElement).value;

function MeetingForm({ contactId, onSave, onCancel }: { contactId: string; onSave: CardActions['addMeeting']; onCancel: () => void }) {
  const [kind, setKind] = useState<Meeting['kind']>('meeting');
  const [at, setAt] = useState(nowLocal());
  const [place, setPlace] = useState('');
  const [summary, setSummary] = useState('');
  const [decisions, setDecisions] = useState('');
  return (
    <form class="card" onSubmit={(e) => {
      e.preventDefault();
      const when = new Date(at);
      onSave({ contactId, kind, at: (Number.isNaN(when.getTime()) ? new Date() : when).toISOString(), place: place || undefined, summary, decisions: decisions || undefined });
    }}>
      <label>סוג
        <select value={kind} onChange={(e) => setKind(val(e) as Meeting['kind'])}>
          {Object.entries(KIND_LABELS).map(([k, v]) => <option value={k} key={k}>{v}</option>)}
        </select>
      </label>
      <label>תאריך<input type="datetime-local" value={at} onInput={(e) => setAt(val(e))} /></label>
      <label>מקום<input value={place} onInput={(e) => setPlace(val(e))} /></label>
      <label>סיכום<textarea value={summary} onInput={(e) => setSummary(val(e))} /></label>
      <label>החלטות<textarea value={decisions} onInput={(e) => setDecisions(val(e))} /></label>
      <div class="row">
        <button type="submit" class="primary">שמירת פגישה</button>
        <button type="button" onClick={onCancel}>ביטול</button>
      </div>
    </form>
  );
}

export function ContactCard({ contact, data, ...a }: { contact: Contact; data: CrmData } & CardActions) {
  const id = contact.resourceName;
  const [showMeeting, setShowMeeting] = useState(false);
  const [pointText, setPointText] = useState('');
  const [pointCat, setPointCat] = useState<PointCategory>('general');
  const [taskText, setTaskText] = useState('');
  const [taskDue, setTaskDue] = useState('');

  const meetings = data.meetings.filter((m) => m.contactId === id && !m.deletedAt).sort((x, y) => y.at.localeCompare(x.at));
  const tasks: FollowUp[] = data.followUps.filter((f) => f.contactId === id && !f.deletedAt && !f.done);
  const points: PersonalPoint[] = data.points.filter((p) => p.contactId === id && !p.deletedAt);
  const everyDays = data.settings.find((s) => s.contactId === id)?.everyDays;
  const sub = [contact.company, contact.title].filter(Boolean).join(', ');
  const bday = contact.birthday ? birthdayInfo(contact.birthday, new Date()) : null;

  return (
    <div class="contact-card">
      <button class="link" onClick={a.onBack}>חזרה</button>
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
        {contact.emails[0] && <a role="link" href={`mailto:${contact.emails[0]}`}>מייל</a>}
        <button onClick={a.onEdit}>עריכה</button>
        {a.onPrep && <button onClick={a.onPrep}>הכנה לפגישה</button>}
        {a.onQuickLog && <button onClick={a.onQuickLog}>תיעוד מהיר</button>}
      </div>
      {bday && (
        <p class="birthday">
          <span>{birthdayText(bday)}</span>
          {bday.inDays <= 7 && contact.phones[0] && (
            <a role="link" href={`https://wa.me/${toWhatsappNumber(contact.phones[0])}?text=${encodeURIComponent(birthdayGreeting(contact.name))}`}>ברכה בוואטסאפ</a>
          )}
        </p>
      )}
      {contact.labels.length > 0 && <p class="tags">{contact.labels.map((l) => <span key={l}>{l}</span>)}</p>}

      <section>
        <h2>נקודות אישיות</h2>
        {(Object.keys(CATEGORY_LABELS) as PointCategory[]).map((cat) => {
          const items = points.filter((p) => p.category === cat);
          return items.length === 0 ? null : (
            <div key={cat}>
              <h3>{CATEGORY_LABELS[cat]}</h3>
              <ul>{items.map((p) => (
                <li key={p.id}>{p.text} <button class="x" aria-label="מחיקה" onClick={() => a.removeItem('point', p.id)}>×</button></li>
              ))}</ul>
            </div>
          );
        })}
        <div class="row">
          <select aria-label="קטגוריה" value={pointCat} onChange={(e) => setPointCat(val(e) as PointCategory)}>
            {Object.entries(CATEGORY_LABELS).map(([k, v]) => <option value={k} key={k}>{v}</option>)}
          </select>
          <input aria-label="נקודה אישית חדשה" value={pointText} onInput={(e) => setPointText(val(e))} />
          <button onClick={() => { if (pointText.trim()) { a.addPoint({ contactId: id, category: pointCat, text: pointText.trim() }); setPointText(''); } }}>הוספת נקודה</button>
        </div>
      </section>

      <section>
        <h2>משימות המשך</h2>
        <ul>{tasks.map((f) => (
          <li key={f.id}><label><input type="checkbox" checked={f.done} onChange={() => a.toggleFollowUp(f.id)} />{f.text}</label>
            {f.due && <span class="muted"> עד {fmtDate(f.due)}</span>}</li>
        ))}</ul>
        <div class="row">
          <input aria-label="משימה חדשה" value={taskText} onInput={(e) => setTaskText(val(e))} />
          <input aria-label="תאריך יעד" type="date" value={taskDue} onInput={(e) => setTaskDue(val(e))} />
          <button onClick={() => { if (taskText.trim()) { a.addFollowUp({ contactId: id, text: taskText.trim(), due: taskDue || undefined }); setTaskText(''); setTaskDue(''); } }}>הוספת משימה</button>
        </div>
      </section>

      <section>
        <h2>פגישות</h2>
        {showMeeting
          ? <MeetingForm contactId={id} onSave={(m) => { a.addMeeting(m); setShowMeeting(false); }} onCancel={() => setShowMeeting(false)} />
          : <button class="primary" onClick={() => setShowMeeting(true)}>פגישה חדשה</button>}
        {meetings.length === 0 && <p class="muted">עוד אין פגישות</p>}
        <ul class="timeline">{meetings.map((m) => (
          <li key={m.id}>
            <strong>{KIND_LABELS[m.kind]} {fmtDate(m.at)}</strong>{m.place && <span class="muted"> · {m.place}</span>}
            <p>{m.summary}</p>
            {m.decisions && <p class="muted">החלטות: {m.decisions}</p>}
            <button class="x" aria-label="מחיקה" onClick={() => a.removeItem('meeting', m.id)}>×</button>
          </li>
        ))}</ul>
      </section>

      <section>
        <label>תזכורת אם לא היה קשר (בימים)
          <input type="number" min="1" value={everyDays ?? ''} onChange={(e) => { const n = Number(val(e)); a.setEveryDays(id, n > 0 ? n : undefined); }} />
        </label>
      </section>

      <DeleteContact name={contact.name} onConfirm={a.onDelete} />
    </div>
  );
}
