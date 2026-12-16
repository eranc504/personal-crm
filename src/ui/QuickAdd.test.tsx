import { render, screen, fireEvent, waitFor } from '@testing-library/preact';
import { QuickAdd } from './QuickAdd';
import { DeleteContact } from './DeleteContact';
import { contact } from '../logic/fixtures';

const existing = [contact('1', { name: 'דנה כהן', phones: ['050-111 2222'] })];

function fill(name: string, phone: string) {
  fireEvent.input(screen.getByLabelText('שם'), { target: { value: name } });
  fireEvent.input(screen.getByLabelText('טלפון'), { target: { value: phone } });
}

test('saves a new contact with name and phone', async () => {
  const onSave = vi.fn(async (i: any) => contact('9', { name: i.name }));
  render(<QuickAdd existing={existing} onSave={onSave} onDone={() => {}} />);
  fill('רון לוי', '052-333 4444');
  fireEvent.click(screen.getByRole('button', { name: 'שמירה' }));
  await waitFor(() => expect(onSave).toHaveBeenCalledWith({ name: 'רון לוי', phones: ['052-333 4444'] }));
});
test('requires name and phone', () => {
  const onSave = vi.fn();
  render(<QuickAdd existing={existing} onSave={onSave} onDone={() => {}} />);
  fireEvent.click(screen.getByRole('button', { name: 'שמירה' }));
  expect(onSave).not.toHaveBeenCalled();
});
test('duplicate shows warning and needs a second explicit tap', async () => {
  const onSave = vi.fn(async (i: any) => contact('9', { name: i.name }));
  render(<QuickAdd existing={existing} onSave={onSave} onDone={() => {}} />);
  fill('מישהו אחר', '+972501112222');
  fireEvent.click(screen.getByRole('button', { name: 'שמירה' }));
  expect(screen.getByText('כבר קיים איש קשר דומה')).toBeTruthy();
  expect(onSave).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'שמור בכל זאת' }));
  await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
});

test('delete needs two steps: dialog then typing the word', () => {
  const onConfirm = vi.fn();
  render(<DeleteContact name="דנה" onConfirm={onConfirm} />);
  fireEvent.click(screen.getByRole('button', { name: 'מחיקת איש קשר' }));
  const confirm = screen.getByRole('button', { name: 'מחק לצמיתות' }) as HTMLButtonElement;
  expect(confirm.disabled).toBe(true);
  fireEvent.input(screen.getByLabelText('הקלד "מחק" לאישור'), { target: { value: 'מחק' } });
  expect(confirm.disabled).toBe(false);
  fireEvent.click(confirm);
  expect(onConfirm).toHaveBeenCalledTimes(1);
});
