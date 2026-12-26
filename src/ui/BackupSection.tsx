import { useRef, useState } from 'preact/hooks';
import type { Contact, CrmData } from '../types';
import { buildBackup, parseBackup, restoreFromBackup, type Backup } from '../logic/backup';
import { buildExportRows, exportToXlsx } from '../logic/exportXlsx';
import { fmtDate } from './labels';

function download(blob: Blob, ext: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `crm-${new Date().toISOString().slice(0, 10)}.${ext}`;
  a.click();
  URL.revokeObjectURL(a.href);
}

export function BackupSection({ contacts, data, onRestore }: { contacts: Contact[]; data: CrmData; onRestore?: (b: Backup) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [backup, setBackup] = useState<Backup | null>(null);
  const [message, setMessage] = useState('');

  async function read(e: Event) {
    const el = e.target as HTMLInputElement;
    const file = el.files?.[0];
    if (!file) return;
    const content = await file.text().catch(() => '');
    el.value = ''; // lets the same file be chosen again
    const b = parseBackup(content);
    setBackup(b);
    setMessage(b ? '' : 'הקובץ אינו גיבוי של האפליקציה');
  }

  const preview = backup && restoreFromBackup(data, backup, contacts, new Date());

  return (
    <section>
      <h2>גיבוי</h2>
      {onRestore && (
        <>
          <p class="muted">הגיבוי כולל פגישות, משימות, נקודות אישיות ותזכורות. אנשי הקשר עצמם שמורים בגוגל. הקובץ מכיל מידע אישי, לכן כדאי לשמור אותו במקום פרטי.</p>
          <div class="row">
            <button onClick={() => download(new Blob([JSON.stringify(buildBackup(contacts, data, new Date()))], { type: 'application/json' }), 'json')}>שמירת גיבוי</button>
            <button onClick={() => input.current?.click()}>שחזור מגיבוי</button>
          </div>
          <input ref={input} type="file" accept=".json,application/json" aria-label="קובץ גיבוי" hidden onChange={(e) => void read(e)} />
          {message && <p class="muted" role="status">{message}</p>}
          {preview && (
            <div class="card">
              <p>גיבוי מתאריך {fmtDate(backup.savedAt)}</p>
              {preview.restored === 0 ? <p>כל מה שבגיבוי כבר קיים באפליקציה</p> : (
                <>
                  <p>{preview.restored === 1 ? 'יתווסף פריט אחד' : `יתווספו ${preview.restored} פריטים`}, כולל פריטים שנמחקו אחרי הגיבוי. מה שקיים היום לא יימחק.</p>
                  {preview.unmatched > 0 && <p class="muted">{`ל-${preview.unmatched} מהם לא נמצא איש קשר בגוגל, ולכן הם לא יוצגו.`}</p>}
                </>
              )}
              <div class="row">
                {preview.restored > 0 && <button class="primary" onClick={() => { onRestore(backup); setBackup(null); setMessage('השחזור הושלם'); }}>שחזור</button>}
                <button onClick={() => setBackup(null)}>{preview.restored > 0 ? 'ביטול' : 'סגירה'}</button>
              </div>
            </div>
          )}
        </>
      )}
      <button onClick={() => void exportToXlsx(buildExportRows(contacts, data)).then((blob) => download(blob, 'xlsx'))}>ייצוא לאקסל</button>
    </section>
  );
}
