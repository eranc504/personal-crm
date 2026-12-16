import { enqueue, flush, pending, clearQueue, type QueuedOp } from './queue';
import { HttpError } from '../google/fetchJson';

const op = (id: string): QueuedOp => ({ id, kind: 'saveCrm', payload: id });
beforeEach(async () => { await clearQueue(); });

test('flush runs ops in order and empties the queue', async () => {
  await enqueue(op('1')); await enqueue(op('2'));
  const ran: string[] = [];
  const r = await flush(async () => 'tok', async (o) => { ran.push(o.id); });
  expect(ran).toEqual(['1', '2']);
  expect(r).toEqual({ done: 2, remaining: 0 });
});
test('401 refreshes the token once and retries the same op', async () => {
  await enqueue(op('1'));
  const tokens: (boolean | undefined)[] = [];
  const getToken = async (force?: boolean) => { tokens.push(force); return force ? 'fresh' : 'old'; };
  const used: string[] = [];
  const r = await flush(getToken, async (_o, tok) => { used.push(tok); if (tok === 'old') throw new HttpError(401, ''); });
  expect(used).toEqual(['old', 'fresh']);
  expect(tokens).toEqual([undefined, true]);
  expect(r.remaining).toBe(0);
});
test('failure keeps the op and all later ops (nothing is lost)', async () => {
  await enqueue(op('1')); await enqueue(op('2')); await enqueue(op('3'));
  const r = await flush(async () => 'tok', async (o) => { if (o.id === '2') throw new HttpError(500, ''); });
  expect(r).toEqual({ done: 1, remaining: 2 });
  expect((await pending()).map((o) => o.id)).toEqual(['2', '3']);
});
test('401 that persists after refresh keeps the op', async () => {
  await enqueue(op('1'));
  const r = await flush(async () => 'tok', async () => { throw new HttpError(401, ''); });
  expect(r).toEqual({ done: 0, remaining: 1 });
});
test('network error (offline) keeps the queue', async () => {
  await enqueue(op('1'));
  const r = await flush(async () => 'tok', async () => { throw new TypeError('Failed to fetch'); });
  expect(r.remaining).toBe(1);
});

test('replacePending keeps a single latest saveCrm op', async () => {
  const { replacePending } = await import('./queue');
  await replacePending(op('1')); await replacePending(op('2')); await replacePending(op('3'));
  expect((await pending()).map((o) => o.id)).toEqual(['3']);
});
