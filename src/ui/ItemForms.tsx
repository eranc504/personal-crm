import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import type { FollowUp, ItemPatch, Meeting, PersonalPoint, PointCategory } from '../types';
import { DraftNotice } from './DraftNotice';
import { CATEGORY_LABELS, KIND_LABELS } from './labels';
import { useDraft } from './useDraft';

const val = (e: Event) => (e.target as HTMLInputElement).value;

/** The device's local time, as a datetime-local field expects it. */
export const toLocalInput = (when: Date) => {
  const d = new Date(when);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
};

export const editKey = (kind: keyof ItemPatch, id: string) => `edit:${kind}:${id}`;

/** A new meeting, or an existing one when `meeting` is given. */
export function MeetingForm({ contactId, meeting, onSave, onCancel }: {
  contactId: string; meeting?: Meeting; onSave: (m: ItemPatch['meeting']) => void; onCancel: () => void;
}) {
  const startAt = toLocalInput(meeting ? new Date(meeting.at) : new Date());
  const draft = useDraft(meeting ? editKey('meeting', meeting.id) : `meeting:${contactId}`, {
    kind: meeting?.kind ?? 'meeting', at: startAt, place: meeting?.place ?? '', summary: meeting?.summary ?? '', decisions: meeting?.decisions ?? '',
  }, meeting ? { version: meeting.updatedAt } : { text: ['place', 'summary', 'decisions'], clock: 'at' });
  const { kind, at, place, summary, decisions } = draft.value;

  function when(): string {
    const d = new Date(at);
    if (meeting && (at === startAt || Number.isNaN(d.getTime()))) return meeting.at;
    return (Number.isNaN(d.getTime()) ? new Date() : d).toISOString();
  }

  return (
    <form class="card" aria-label={meeting ? 'עריכת פגישה' : 'פגישה חדשה'} onSubmit={(e) => {
      e.preventDefault();
      draft.clear();
      onSave({ kind, at: when(), place: place || undefined, summary, decisions: decisions || undefined });
    }}>
      <DraftNotice draft={draft} at={meeting ? undefined : at} />
      <label>סוג
        <select value={kind} onChange={(e) => draft.set({ kind: val(e) as Meeting['kind'] })}>
          {Object.entries(KIND_LABELS).map(([k, v]) => <option value={k} key={k}>{v}</option>)}
        </select>
      </label>
      <label>תאריך<input type="datetime-local" value={at} onInput={(e) => draft.set({ at: val(e) })} /></label>
      <label>מקום<input value={place} onInput={(e) => draft.set({ place: val(e) })} /></label>
      <label>סיכום<textarea value={summary} onInput={(e) => draft.set({ summary: val(e) })} /></label>
      <label>החלטות<textarea value={decisions} onInput={(e) => draft.set({ decisions: val(e) })} /></label>
      <div class="row">
        <button type="submit" class="primary">שמירת פגישה</button>
        <button type="button" onClick={() => { draft.clear(); onCancel(); }}>ביטול</button>
      </div>
    </form>
  );
}

function ShortForm({ name, text, draft, onSave, onCancel, children }: {
  name: string; text: string; draft: { restored: boolean; clear: () => void }; onSave: (text: string) => void; onCancel: () => void; children: ComponentChildren;
}) {
  const [error, setError] = useState('');
  return (
    <form class="card" aria-label={name} onSubmit={(e) => {
      e.preventDefault();
      if (!text.trim()) { setError('צריך טקסט'); return; }
      draft.clear();
      onSave(text.trim());
    }}>
      <DraftNotice draft={draft} />
      {children}
      {error && <p class="error">{error}</p>}
      <div class="row">
        <button type="submit" class="primary">שמירה</button>
        <button type="button" onClick={() => { draft.clear(); onCancel(); }}>ביטול</button>
      </div>
    </form>
  );
}

export function TaskForm({ task, onSave, onCancel }: { task: FollowUp; onSave: (p: ItemPatch['followUp']) => void; onCancel: () => void }) {
  const draft = useDraft(editKey('followUp', task.id), { text: task.text, due: task.due ?? '' }, { version: task.updatedAt });
  const { text, due } = draft.value;
  return (
    <ShortForm name="עריכת משימה" text={text} draft={draft} onCancel={onCancel} onSave={(t) => onSave({ text: t, due: due || undefined })}>
      <label>משימה<input value={text} onInput={(e) => draft.set({ text: val(e) })} /></label>
      <label>תאריך יעד<input type="date" value={due} onInput={(e) => draft.set({ due: val(e) })} /></label>
    </ShortForm>
  );
}

export function PointForm({ point, onSave, onCancel }: { point: PersonalPoint; onSave: (p: ItemPatch['point']) => void; onCancel: () => void }) {
  const draft = useDraft(editKey('point', point.id), { text: point.text, category: point.category }, { version: point.updatedAt });
  const { text, category } = draft.value;
  return (
    <ShortForm name="עריכת נקודה" text={text} draft={draft} onCancel={onCancel} onSave={(t) => onSave({ text: t, category })}>
      <label>נקודה אישית<input value={text} onInput={(e) => draft.set({ text: val(e) })} /></label>
      <label>קטגוריה
        <select value={category} onChange={(e) => draft.set({ category: val(e) as PointCategory })}>
          {Object.entries(CATEGORY_LABELS).map(([k, v]) => <option value={k} key={k}>{v}</option>)}
        </select>
      </label>
    </ShortForm>
  );
}
