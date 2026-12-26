import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import type { Contact, CrmData, FollowUp, ItemPatch, Meeting, PersonalPoint, PointCategory } from '../types';
import { emptyCrmData, mergeCrm, softDelete, updateItem as patchItem, upsertSetting } from '../logic/crmData';
import { cacheGet, cacheSet } from './localCache';
import { getAccessToken, hasSignedInBefore, invalidateToken, signOut as authSignOut } from '../google/auth';
import { HttpError } from '../google/fetchJson';
import { AuthError } from '../google/errors';
import * as people from '../google/people';
import type { NewContact } from '../google/people';
import { syncCrm } from '../sync/syncCrm';
import { clearQueue, flush, replacePending } from '../sync/queue';
import { clearDrafts } from '../ui/useDraft';
import { restoreFromBackup, type Backup } from '../logic/backup';

export type Status = 'loading' | 'signedOut' | 'needsAuth' | 'ready';

const uid = () => crypto.randomUUID();
const stamp = () => new Date().toISOString();

async function withToken<T>(fn: (token: string) => Promise<T>): Promise<T> {
  try {
    return await fn(await getAccessToken({ interactive: false }));
  } catch (e) {
    if (e instanceof HttpError && e.status === 401) { invalidateToken(); return fn(await getAccessToken({ interactive: false })); }
    throw e;
  }
}

export function useCrm() {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [data, setData] = useState<CrmData>(emptyCrmData());
  const [labels, setLabels] = useState<{ resourceName: string; name: string }[]>([]);
  const [status, setStatus] = useState<Status>('loading');
  const [message, setMessage] = useState('');
  const [lastSync, setLastSync] = useState<string | null>(null);
  const dataRef = useRef(data);

  const applyData = useCallback((next: CrmData) => {
    dataRef.current = next;
    setData(next);
    void cacheSet('crm', next);
  }, []);

  const runQueue = useCallback(async () => {
    const r = await flush(
      async (force) => {
        if (force) invalidateToken();
        try { return await getAccessToken({ interactive: false }); }
        catch (e) { if (e instanceof AuthError) setStatus((st) => (st === 'signedOut' ? st : 'needsAuth')); throw e; }
      },
      async (op, token) => {
        const merged = await syncCrm(token, op.payload as CrmData);
        applyData(mergeCrm(dataRef.current, merged));
      },
    );
    if (r.done > 0 || r.remaining === 0) { const t = stamp(); setLastSync(t); void cacheSet('lastSync', t); }
    if (r.remaining > 0) setMessage('השינויים נשמרו במכשיר ויסונכרנו כשיהיה חיבור');
    else setMessage('');
  }, [applyData]);

  const mutate = useCallback((fn: (d: CrmData) => CrmData) => {
    applyData(fn(dataRef.current));
    void replacePending({ id: uid(), kind: 'saveCrm', payload: dataRef.current }).then(runQueue);
  }, [applyData, runQueue]);

  const refresh = useCallback(async () => {
    try {
      const list = await withToken((t) => people.listContacts(t));
      setContacts(list);
      void cacheSet('contacts', list);
      setLabels(await withToken((t) => people.listLabels(t)));
      await replacePending({ id: uid(), kind: 'saveCrm', payload: dataRef.current });
      await runQueue();
      setStatus((st) => (st === 'needsAuth' ? st : 'ready'));
    } catch (e) {
      if (e instanceof AuthError) {
        setMessage(`נדרש חיבור מחדש לגוגל (${e.message}). השינויים נשמרים במכשיר`);
        setStatus('needsAuth');
      } else {
        setMessage('אין חיבור לגוגל כרגע, מוצג המידע השמור במכשיר');
        setStatus('ready');
      }
    }
  }, [runQueue]);

  useEffect(() => {
    (async () => {
      const [c, d, s] = await Promise.all([cacheGet<Contact[]>('contacts'), cacheGet<CrmData>('crm'), cacheGet<string>('lastSync')]);
      if (c) setContacts(c);
      if (d) { dataRef.current = d; setData(d); }
      if (s) setLastSync(s);
      if (hasSignedInBefore()) await refresh(); else setStatus('signedOut');
    })();
    const online = () => { void runQueue(); };
    window.addEventListener('online', online);
    return () => window.removeEventListener('online', online);
  }, [refresh, runQueue]);

  const signIn = useCallback(async () => {
    try { await getAccessToken({ interactive: true }); setStatus('loading'); await refresh(); }
    catch (e) {
      setMessage('ההתחברות נכשלה: ' + (e as Error).message);
      setStatus((st) => (st === 'loading' ? 'needsAuth' : st));
    }
  }, [refresh]);

  const signOut = useCallback(() => {
    authSignOut();
    clearDrafts();
    void clearQueue();
    void cacheSet('contacts', [] as Contact[]);
    void cacheSet('lastSync', '');
    setContacts([]);
    setLabels([]);
    setLastSync(null);
    setMessage('');
    applyData(emptyCrmData());
    setStatus('signedOut');
  }, [applyData]);

  const guard = async <T,>(fn: () => Promise<T>): Promise<T> => {
    try { return await fn(); } catch (e) { setMessage('הפעולה נכשלה, בדוק חיבור ונסה שוב'); throw e; }
  };

  const createContact = (input: NewContact) => guard(async () => {
    const c = await withToken((t) => people.createContact(t, input));
    setContacts((prev) => { const next = [...prev, c]; void cacheSet('contacts', next); return next; });
    return c;
  });

  const replaceContact = (c: Contact) =>
    setContacts((prev) => { const next = prev.map((x) => (x.resourceName === c.resourceName ? c : x)); void cacheSet('contacts', next); return next; });

  const saveContact = (updated: Contact, original: Contact) => guard(async () => {
    const nameToGroup = new Map(labels.map((l) => [l.name, l.resourceName]));
    const reload = async () => {
      const groups = new Map([...nameToGroup].map(([n, g]) => [g, n] as [string, string]));
      const fresh = await withToken((t) => people.getContact(t, updated.resourceName, groups));
      replaceContact(fresh);
      return fresh;
    };
    const changedLabels = updated.labels.length !== original.labels.length || updated.labels.some((l) => !original.labels.includes(l));
    try {
      const result = await withToken((t) => people.updateContact(t, updated));
      const resolved: string[] = [];
      for (const name of updated.labels) {
        let g = nameToGroup.get(name);
        if (!g) {
          const created = await withToken((t) => people.createLabel(t, name));
          g = created.resourceName;
          nameToGroup.set(name, g);
          setLabels((prev) => [...prev, created]);
        }
        resolved.push(g);
      }
      const current = original.labels.map((n) => nameToGroup.get(n)).filter((x): x is string => !!x);
      await withToken((t) => people.setLabels(t, updated.resourceName, resolved, current));
      if (changedLabels) return await reload();
      const done = { ...result, labels: updated.labels };
      replaceContact(done);
      return done;
    } catch (e) {
      // Google may already have changed the contact (new etag): reload so the next save is not rejected.
      await reload().catch(() => {});
      throw e;
    }
  });

  const deleteContact = (resourceName: string) => guard(async () => {
    await withToken((t) => people.deleteContact(t, resourceName));
    setContacts((prev) => { const next = prev.filter((c) => c.resourceName !== resourceName); void cacheSet('contacts', next); return next; });
  });

  const addMeeting = (m: Omit<Meeting, 'id' | 'updatedAt'>) =>
    mutate((d) => ({ ...d, meetings: [...d.meetings, { ...m, id: uid(), updatedAt: stamp() }] }));
  const addFollowUp = (f: { contactId: string; text: string; due?: string; meetingId?: string }) =>
    mutate((d) => ({ ...d, followUps: [...d.followUps, { ...f, id: uid(), done: false, updatedAt: stamp() }] }));
  const toggleFollowUp = (id: string) =>
    mutate((d) => ({ ...d, followUps: d.followUps.map((f) => (f.id === id ? { ...f, done: !f.done, updatedAt: stamp() } : f)) }));
  const addPoint = (p: { contactId: string; category: PointCategory; text: string }) =>
    mutate((d) => ({ ...d, points: [...d.points, { ...p, id: uid(), updatedAt: stamp() }] }));
  const updateItem = <K extends keyof ItemPatch>(kind: K, id: string, patch: ItemPatch[K]) =>
    mutate((d) => patchItem(d, kind, id, patch, new Date()));
  const removeItem = (kind: 'meeting' | 'followUp' | 'point', id: string) =>
    mutate((d) => {
      const now = new Date();
      const del = <T extends { id: string; deletedAt?: string; updatedAt: string }>(xs: T[]) => xs.map((x) => (x.id === id ? softDelete(x, now) : x));
      return kind === 'meeting' ? { ...d, meetings: del(d.meetings) } : kind === 'followUp' ? { ...d, followUps: del(d.followUps) } : { ...d, points: del(d.points) };
    });
  const restoreItem = (kind: 'meeting' | 'followUp' | 'point', id: string) =>
    mutate((d) => {
      const res = <T extends { id: string; deletedAt?: string; updatedAt: string }>(xs: T[]) =>
        xs.map((x) => { if (x.id !== id) return x; const { deletedAt: _x, ...rest } = x; return { ...rest, updatedAt: stamp() } as T; });
      return kind === 'meeting' ? { ...d, meetings: res(d.meetings) } : kind === 'followUp' ? { ...d, followUps: res(d.followUps) } : { ...d, points: res(d.points) };
    });
  const restoreBackup = (b: Backup) => mutate((d) => restoreFromBackup(d, b, contacts, new Date()).data);
  const setEveryDays = (contactId: string, days?: number) =>
    mutate((d) => upsertSetting(d, { contactId, everyDays: days, updatedAt: stamp() }));

  return {
    contacts, data, labels, status, message, lastSync,
    signIn, signOut, refresh, createContact, saveContact, deleteContact,
    addMeeting, addFollowUp, toggleFollowUp, addPoint, updateItem, removeItem, restoreItem, restoreBackup, setEveryDays,
  };
}

export type CrmStore = ReturnType<typeof useCrm>;
export type { FollowUp, PersonalPoint };
