import type { CrmData } from '../types';
import { emptyCrmData } from '../logic/crmData';
import { fetchJson } from './fetchJson';

const FILES = 'https://www.googleapis.com/drive/v3/files';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files';
const NAME = 'crm-data.json';

export async function loadCrmData(token: string): Promise<{ data: CrmData; fileId: string | null }> {
  const q = encodeURIComponent(`name='${NAME}'`);
  const list = (await fetchJson(`${FILES}?spaces=appDataFolder&q=${q}&fields=files(id)`, {}, token)) as { files?: { id: string }[] };
  const fileId = list.files?.[0]?.id ?? null;
  if (!fileId) return { data: emptyCrmData(), fileId: null };
  try {
    const raw = (await fetchJson(`${FILES}/${fileId}?alt=media`, {}, token)) as Partial<CrmData> | null;
    if (!raw || raw.version !== 1) return { data: emptyCrmData(), fileId };
    return { data: { ...emptyCrmData(), ...raw }, fileId };
  } catch (e) {
    if (e instanceof SyntaxError) return { data: emptyCrmData(), fileId };
    throw e;
  }
}

export async function saveCrmData(token: string, fileId: string | null, data: CrmData): Promise<string> {
  const content = JSON.stringify(data);
  if (fileId) {
    await fetchJson(`${UPLOAD}/${fileId}?uploadType=media`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: content }, token);
    return fileId;
  }
  const boundary = 'crm' + Math.random().toString(36).slice(2);
  const body =
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name: NAME, parents: ['appDataFolder'] })}\r\n` +
    `--${boundary}\r\nContent-Type: application/json\r\n\r\n${content}\r\n--${boundary}--`;
  const res = (await fetchJson(`${UPLOAD}?uploadType=multipart&fields=id`, { method: 'POST', headers: { 'Content-Type': `multipart/related; boundary=${boundary}` }, body }, token)) as { id: string };
  return res.id;
}
