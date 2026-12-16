import { useState } from 'preact/hooks';

export function DeleteContact({ name, onConfirm }: { name: string; onConfirm: () => void }) {
  const [open, setOpen] = useState(false);
  const [word, setWord] = useState('');
  if (!open) return <button class="danger" onClick={() => setOpen(true)}>מחיקת איש קשר</button>;
  return (
    <div class="warn">
      <p>למחוק את {name} מגוגל ומהטלפון? לא ניתן לשחזר.</p>
      <label>הקלד "מחק" לאישור
        <input value={word} onInput={(e) => setWord((e.target as HTMLInputElement).value)} />
      </label>
      <div class="row">
        <button class="danger" disabled={word.trim() !== 'מחק'} onClick={onConfirm}>מחק לצמיתות</button>
        <button onClick={() => { setOpen(false); setWord(''); }}>ביטול</button>
      </div>
    </div>
  );
}
