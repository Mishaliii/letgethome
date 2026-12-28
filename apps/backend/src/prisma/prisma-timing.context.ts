import { AsyncLocalStorage } from 'node:async_hooks';

export interface DbTimingStore {
  dbMs: number;
  queryCount: number;
}

const dbTimingStorage = new AsyncLocalStorage<DbTimingStore>();

export function runWithDbTiming<T>(fn: () => T): { store: DbTimingStore; result: T } {
  const store: DbTimingStore = { dbMs: 0, queryCount: 0 };
  const result = dbTimingStorage.run(store, fn);
  return { store, result };
}

export function enterDbTiming(): DbTimingStore {
  const store: DbTimingStore = { dbMs: 0, queryCount: 0 };
  dbTimingStorage.enterWith(store);
  return store;
}

export function recordDbQueryTime(ms: number): void {
  const store = dbTimingStorage.getStore();
  if (!store) return;
  store.dbMs += ms;
  store.queryCount += 1;
}
