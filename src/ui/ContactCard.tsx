import { useState } from 'preact/hooks';
import type { Contact, CrmData, FollowUp, ItemPatch, Meeting, PersonalPoint, PointCategory } from '../types';
import { toWhatsappNumber } from '../logic/phone';
import { CATEGORY_LABELS, KIND_LABELS, fmtDate } from './labels';
import { DeleteContact } from './DeleteContact';
import { Avatar } from './Avatar';
import { MeetingForm, PointForm, TaskForm, editKey } from './ItemForms';
import { hasDraft, useDraft } from './useDraft';
import { birthdayGreeting, birthdayInfo, birthdayText } from '../logic/birthday';

export interface CardActions {
  addMeeting: (m: Omit<Meeting, 'id' | 'updatedAt'>) => void;
  addFollowUp: (f: { contactId: string; text: string; due?: string }) => void;
  toggleFollowUp: (id: string) => void;
  addPoint: (p: { contactId: string; category: PointCategory; text: string }) => void;
  updateItem: <K extends keyof ItemPatch>(kind: K, id: string, patch: ItemPatch[K]) => void;
  removeItem: (kind: 'meeting' | 'followUp' | 'point', id: string) => void;
  setEveryDays: (contactId: string, days?: number) => void;
  onEdit: () => void;
  onDelete: () => void;
  onBack: () => void;
  onQuickLog?: () => void;
  onPrep?: () => void;
}

const val = (e: Event) => (e.target as HTMLInputElement).value;

/** Edit and delete, at the end of a row. */
function RowButtons({ edit, onEdit, onDelete }: { edit: string; onEdit: () => void; onDelete: () => void }) {
  return (
    <span class="row-buttons">
      <button class="x" aria-label={edit} onClick={onEdit}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9a2.1 2.1 0 0 0-3-3L5 17l-1 3ZM14.5 7.5l3 3" /></svg>
      </button>
      <button class="x" aria-label="מחיקה" onClick={onDelete}>×</button>
    </span>
  );
}

export function ContactCard({ contact, data, ...a }: { contact: Contact; data: CrmData } & CardActions) {
  const id = contact.resourceName;
  const [showMeeting, setShowMeeting] = useState(() => hasDraft(`meeting:${id}`));
  const point = useDraft(`point:${id}`, { category: 'general' as PointCategory, text: '' }, { text: ['text'] });
  const task = useDraft(`task:${id}`, { text: '', due: '' }, { text: ['text'] });

  const meetings = data.meetings.filter((m) => m.contactId === id && !m.deletedAt).sort((x, y) => y.at.localeCompare(x.at));
  const tasks: FollowUp[] = data.followUps.filter((f) => f.contactId === id && !f.deletedAt && !f.done);
  const points: PersonalPoint[] = data.points.filter((p) => p.contactId === id && !p.deletedAt);
  const everyDays = data.settings.find((s) => s.contactId === id)?.everyDays;
  const sub = [contact.company, contact.title].filter(Boolean).join(', ');
  // One item at a time. An unfinished edit opens again when returning to the card.
  const [editing, setEditing] = useState<string | null>(() => [
    ...meetings.map((m) => [editKey('meeting', m.id), m.updatedAt]),
    ...tasks.map((f) => [editKey('followUp', f.id), f.updatedAt]),
    ...points.map((p) => [editKey('point', p.id), p.updatedAt]),
  ].find(([key, version]) => hasDraft(key, version))?.[0] ?? null);
  const editor = <K extends keyof ItemPatch>(kind: K, itemId: string) => ({
    onSave: (patch: ItemPatch[K]) => { a.updateItem(kind, itemId, patch); setEditing(null); },
    onCancel: () => setEditing(null),
  });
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
                <li key={p.id}>
                  {editing === editKey('point', p.id) ? <PointForm point={p} {...editor('point', p.id)} /> : (
                    <div class="entry"><span>{p.text}</span><RowButtons edit="עריכת נקודה" onEdit={() => setEditing(editKey('point', p.id))} onDelete={() => a.removeItem('point', p.id)} /></div>
                  )}
                </li>
              ))}</ul>
            </div>
          );
        })}
        <div class="row">
          <select aria-label="קטגוריה" value={point.value.category} onChange={(e) => point.set({ category: val(e) as PointCategory })}>
            {Object.entries(CATEGORY_LABELS).map(([k, v]) => <option value={k} key={k}>{v}</option>)}
          </select>
          <input data-kept aria-label="נקודה אישית חדשה" value={point.value.text} onInput={(e) => point.set({ text: val(e) })} />
          <button onClick={() => { const { category, text } = point.value; if (text.trim()) { a.addPoint({ contactId: id, category, text: text.trim() }); point.set({ text: '' }); } }}>הוספת נקודה</button>
        </div>
      </section>

      <section>
        <h2>משימות המשך</h2>
        <ul>{tasks.map((f) => (
          <li key={f.id}>
            {editing === editKey('followUp', f.id) ? <TaskForm task={f} {...editor('followUp', f.id)} /> : (
              <div class="entry">
                <div><label><input type="checkbox" checked={f.done} onChange={() => a.toggleFollowUp(f.id)} />{f.text}</label>
                  {f.due && <span class="muted"> עד {fmtDate(f.due)}</span>}</div>
                <RowButtons edit="עריכת משימה" onEdit={() => setEditing(editKey('followUp', f.id))} onDelete={() => a.removeItem('followUp', f.id)} />
              </div>
            )}
          </li>
        ))}</ul>
        <div class="row">
          <input data-kept aria-label="משימה חדשה" value={task.value.text} onInput={(e) => task.set({ text: val(e) })} />
          <input data-kept aria-label="תאריך יעד" type="date" value={task.value.due} onInput={(e) => task.set({ due: val(e) })} />
          <button onClick={() => { const { text, due } = task.value; if (text.trim()) { a.addFollowUp({ contactId: id, text: text.trim(), due: due || undefined }); task.clear(); } }}>הוספת משימה</button>
        </div>
      </section>

      <section>
        <h2>פגישות</h2>
        {showMeeting
          ? <MeetingForm contactId={id} onSave={(m) => { a.addMeeting({ ...m, contactId: id }); setShowMeeting(false); }} onCancel={() => setShowMeeting(false)} />
          : <button class="primary" onClick={() => setShowMeeting(true)}>פגישה חדשה</button>}
        {meetings.length === 0 && <p class="muted">עוד אין פגישות</p>}
        <ul class="timeline">{meetings.map((m) => (
          <li key={m.id}>{editing === editKey('meeting', m.id) ? <MeetingForm contactId={id} meeting={m} {...editor('meeting', m.id)} /> : <>
            <strong>{KIND_LABELS[m.kind]} {fmtDate(m.at)}</strong>{m.place && <span class="muted"> · {m.place}</span>}
            <p>{m.summary}</p>
            {m.decisions && <p class="muted">החלטות: {m.decisions}</p>}
            <RowButtons edit="עריכת פגישה" onEdit={() => setEditing(editKey('meeting', m.id))} onDelete={() => a.removeItem('meeting', m.id)} />
          </>}</li>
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
