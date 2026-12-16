import type { Contact, CrmData } from '../types';
import type { Status } from '../store/useCrm';
import { buildExportRows, exportToXlsx } from '../logic/exportXlsx';
import { FONT_SCALES, type Prefs, type Theme } from './prefs';

const THEMES: { id: Theme; label: string }[] = [
  { id: 'light', label: 'בהיר' },
  { id: 'dark', label: 'כהה' },
  { id: 'system', label: 'לפי המכשיר' },
];

export function SettingsScreen({ status, lastSync, message, contacts, data, signIn, signOut, restoreItem, prefs, setPrefs }: {
  prefs: Prefs; setPrefs: (p: Prefs) => void;
  status: Status; lastSync: string | null; message: string; contacts: Contact[]; data: CrmData;
  signIn: () => void; signOut: () => void; restoreItem: (kind: 'meeting' | 'followUp' | 'point', id: string) => void;
}) {
  const deleted = [
    ...data.meetings.filter((x) => x.deletedAt).map((x) => ({ kind: 'meeting' as const, id: x.id, text: x.summary, at: x.deletedAt! })),
    ...data.followUps.filter((x) => x.deletedAt).map((x) => ({ kind: 'followUp' as const, id: x.id, text: x.text, at: x.deletedAt! })),
    ...data.points.filter((x) => x.deletedAt).map((x) => ({ kind: 'point' as const, id: x.id, text: x.text, at: x.deletedAt! })),
  ].sort((a, b) => b.at.localeCompare(a.at));

  async function download() {
    const blob = await exportToXlsx(buildExportRows(contacts, data));
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `crm-${new Date().toISOString().slice(0, 10)}.xlsx`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  return (
    <div>
      <h1>הגדרות</h1>
      <section>
        <h2>תצוגה</h2>
        <div class="field">
          <span>גודל כתב</span>
          <div class="stepper">
            <button aria-label="הקטנת כתב" disabled={prefs.fontStep <= 0} onClick={() => setPrefs({ ...prefs, fontStep: prefs.fontStep - 1 })}>−</button>
            <span class="value" aria-live="polite">{Math.round(FONT_SCALES[prefs.fontStep] * 100)}%</span>
            <button aria-label="הגדלת כתב" disabled={prefs.fontStep >= FONT_SCALES.length - 1} onClick={() => setPrefs({ ...prefs, fontStep: prefs.fontStep + 1 })}>+</button>
          </div>
        </div>
        <div class="field">
          <span>מצב תצוגה</span>
          <div class="seg" role="radiogroup" aria-label="מצב תצוגה">
            {THEMES.map((t) => (
              <button key={t.id} role="radio" aria-checked={prefs.theme === t.id} class={prefs.theme === t.id ? 'on' : ''}
                onClick={() => setPrefs({ ...prefs, theme: t.id })}>{t.label}</button>
            ))}
          </div>
        </div>
      </section>
      <section>
        <h2>חשבון גוגל</h2>
        {status === 'signedOut'
          ? <button class="primary" onClick={signIn}>התחברות עם גוגל</button>
          : <>{status === 'needsAuth' && <button class="primary" onClick={signIn}>חיבור מחדש לגוגל</button>} <button onClick={signOut}>התנתקות</button></>}
        {lastSync && <p class="muted">סנכרון אחרון: {new Date(lastSync).toLocaleString('he-IL')}</p>}
        {message && <p class="warn">{message}</p>}
      </section>
      <section>
        <h2>גיבוי</h2>
        <button onClick={() => void download()}>ייצוא לאקסל</button>
      </section>
      <section>
        <h2>נמחקו לאחרונה</h2>
        {deleted.length === 0 && <p class="muted">אין פריטים שנמחקו</p>}
        <ul>{deleted.map((d) => (
          <li key={d.id}>{d.text} <button onClick={() => restoreItem(d.kind, d.id)}>שחזור</button></li>
        ))}</ul>
      </section>
    </div>
  );
}
