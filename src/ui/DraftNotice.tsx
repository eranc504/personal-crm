import { fmtDate } from './labels';

/** `at`: the date the restored text carries, shown when it is not today. */
export function DraftNotice({ draft, at }: { draft: { restored: boolean; clear: () => void }; at?: string }) {
  if (!draft.restored) return null;
  const day = at && fmtDate(at) !== fmtDate(new Date().toISOString()) ? ` מתאריך ${fmtDate(at)}` : '';
  return <p class="muted draft">{`שוחזר טקסט שלא נשמר${day}`} <button type="button" class="link" onClick={draft.clear}>ניקוי הטקסט</button></p>;
}
