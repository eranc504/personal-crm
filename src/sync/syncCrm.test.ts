import { syncCrm } from './syncCrm';
import { emptyCrmData } from '../logic/crmData';
import * as drive from '../google/driveStore';

test('merges remote into local before writing, so other device edits survive', async () => {
  const remote = { ...emptyCrmData(), settings: [{ contactId: 'remote', everyDays: 7, updatedAt: '2026-01-01T00:00:00Z' }] };
  const local = { ...emptyCrmData(), settings: [{ contactId: 'local', everyDays: 9, updatedAt: '2026-01-02T00:00:00Z' }] };
  vi.spyOn(drive, 'loadCrmData').mockResolvedValue({ data: remote, fileId: 'F' });
  const save = vi.spyOn(drive, 'saveCrmData').mockResolvedValue('F');
  const merged = await syncCrm('tok', local);
  expect(merged.settings.map((s) => s.contactId).sort()).toEqual(['local', 'remote']);
  expect(save).toHaveBeenCalledWith('tok', 'F', merged);
});
