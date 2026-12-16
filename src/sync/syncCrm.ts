import type { CrmData } from '../types';
import { loadCrmData, saveCrmData } from '../google/driveStore';
import { mergeCrm, purgeDeleted } from '../logic/crmData';

/** Reload remote, merge with local, drop old tombstones, write back. Returns the merged data. */
export async function syncCrm(token: string, local: CrmData): Promise<CrmData> {
  const remote = await loadCrmData(token);
  const merged = purgeDeleted(mergeCrm(remote.data, local), new Date());
  await saveCrmData(token, remote.fileId, merged);
  return merged;
}
