export function DraftNotice({ draft }: { draft: { restored: boolean; clear: () => void } }) {
  if (!draft.restored) return null;
  return <p class="muted draft">שוחזר טקסט שלא נשמר <button type="button" class="link" onClick={draft.clear}>ניקוי הטקסט</button></p>;
}
