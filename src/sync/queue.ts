import { cacheGet, cacheSet } from '../store/localCache';
import { HttpError } from '../google/fetchJson';

export interface QueuedOp { id: string; kind: 'saveCrm'; payload: unknown }

const KEY = 'queue';
let chain: Promise<unknown> = Promise.resolve();
const serial = <T,>(fn: () => Promise<T>): Promise<T> => {
  const next = chain.then(fn, fn);
  chain = next.catch(() => {});
  return next;
};

export const pending = async (): Promise<QueuedOp[]> => (await cacheGet<QueuedOp[]>(KEY)) ?? [];
export const clearQueue = () => serial(() => cacheSet(KEY, [] as QueuedOp[]));
export const enqueue = (op: QueuedOp) => serial(async () => cacheSet(KEY, [...(await pending()), op]));

/** The latest saveCrm snapshot contains every earlier one, so keep only that. */
export const replacePending = (op: QueuedOp) => serial(() => cacheSet(KEY, [op]));

export function flush(
  getToken: (force?: boolean) => Promise<string>,
  run: (op: QueuedOp, token: string) => Promise<void>,
): Promise<{ done: number; remaining: number }> {
  return serial(async () => {
    const ops = await pending();
    let done = 0;
    for (const op of ops) {
      try {
        try {
          await run(op, await getToken());
        } catch (e) {
          if (!(e instanceof HttpError && e.status === 401)) throw e;
          await run(op, await getToken(true));
        }
        done++;
        await cacheSet(KEY, ops.slice(done));
      } catch {
        break;
      }
    }
    return { done, remaining: ops.length - done };
  });
}
