import { render, screen, fireEvent } from '@testing-library/preact';
import { BackupSection } from './BackupSection';
import { buildBackup } from '../logic/backup';
import { contact, crm } from '../logic/fixtures';

const dana = contact('1', { name: 'דנה כהן', phones: ['0501112222'] });
const data = crm({ points: [{ id: 'p1', contactId: 'people/1', category: 'family', text: 'שני ילדים', updatedAt: '2026-01-01T00:00:00.000Z' }] });
const text = JSON.stringify(buildBackup([dana], data, new Date('2026-12-20T10:00:00Z')));
const choose = (content: string) => fireEvent.change(screen.getByLabelText('קובץ גיבוי'), { target: { files: [new File([content], 'b.json', { type: 'application/json' })] } });

test('choosing a file shows what will be added; nothing changes until approved', async () => {
  const onRestore = vi.fn();
  render(<BackupSection contacts={[dana]} data={crm()} onRestore={onRestore} />);
  choose(text);
  expect(await screen.findByText(/יתווסף פריט אחד/)).toBeTruthy();
  expect(onRestore).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'שחזור' }));
  expect(onRestore).toHaveBeenCalledTimes(1);
  expect(onRestore.mock.calls[0][0].data.points[0].text).toBe('שני ילדים');
  expect(screen.getByText('השחזור הושלם')).toBeTruthy();
});
test('cancel restores nothing', async () => {
  const onRestore = vi.fn();
  render(<BackupSection contacts={[dana]} data={crm()} onRestore={onRestore} />);
  choose(text);
  fireEvent.click(await screen.findByRole('button', { name: 'ביטול' }));
  expect(onRestore).not.toHaveBeenCalled();
  expect(screen.queryByRole('button', { name: 'שחזור' })).toBeNull();
});
test('says so when there is nothing to restore', async () => {
  render(<BackupSection contacts={[dana]} data={data} onRestore={vi.fn()} />);
  choose(text);
  expect(await screen.findByText('כל מה שבגיבוי כבר קיים באפליקציה')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'שחזור' })).toBeNull();
});
test('refuses a file that is not a backup', async () => {
  render(<BackupSection contacts={[dana]} data={crm()} onRestore={vi.fn()} />);
  choose('שלום');
  expect(await screen.findByText('הקובץ אינו גיבוי של האפליקציה')).toBeTruthy();
});
test('warns about items whose contact is not in Google', async () => {
  render(<BackupSection contacts={[]} data={crm()} onRestore={vi.fn()} />);
  choose(text);
  expect(await screen.findByText(/לא נמצא איש קשר/)).toBeTruthy();
});
