import { loadCrmData, saveCrmData } from './driveStore';
import { emptyCrmData } from '../logic/crmData';

const respond = (body: unknown, status = 200) => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status });

test('first load with no file returns empty data and null id', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => respond({ files: [] })));
  const r = await loadCrmData('t');
  expect(r.fileId).toBeNull();
  expect(r.data).toEqual(emptyCrmData());
});
test('existing file is loaded', async () => {
  const data = { ...emptyCrmData(), settings: [{ contactId: 'c', everyDays: 5, updatedAt: 'x' }] };
  vi.stubGlobal('fetch', vi.fn(async (url: string) => url.includes('alt=media') ? respond(data) : respond({ files: [{ id: 'F1' }] })));
  const r = await loadCrmData('t');
  expect(r.fileId).toBe('F1');
  expect(r.data.settings).toHaveLength(1);
});
test('invalid or empty file content gives empty data but keeps file id', async () => {
  for (const content of ['{not json', '']) {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => url.includes('alt=media') ? respond(content) : respond({ files: [{ id: 'F1' }] })));
    const r = await loadCrmData('t');
    expect(r.fileId).toBe('F1');
    expect(r.data).toEqual(emptyCrmData());
  }
});
test('save creates in appDataFolder when no id, patches when id exists', async () => {
  const f = vi.fn(async () => respond({ id: 'NEW' }));
  vi.stubGlobal('fetch', f);
  expect(await saveCrmData('t', null, emptyCrmData())).toBe('NEW');
  const [url, init] = f.mock.calls[0] as any;
  expect(url).toContain('uploadType=multipart');
  expect(init.method).toBe('POST');
  expect(init.body).toContain('appDataFolder');
  expect(await saveCrmData('t', 'F1', emptyCrmData())).toBe('F1');
  const [url2, init2] = f.mock.calls[1] as any;
  expect(url2).toContain('/files/F1');
  expect(init2.method).toBe('PATCH');
});
