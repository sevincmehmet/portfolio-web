import type { CounterStore } from "../usageLimit.ts";

/** Kalıcı deponun yerel karşılığı; yalnız geliştirme ve testte */
export const memoryStore = (): CounterStore & { keys: () => string[] } => {
  const records = new Map<string, { value: unknown; etag: string }>();
  let version = 0;
  return {
    keys: () => [...records.keys()],
    read: async (key) => structuredClone(records.get(key) ?? null),
    write: async (key, value, etag) => {
      if ((records.get(key)?.etag ?? null) !== etag) return false;
      records.set(key, { value, etag: String(++version) });
      return true;
    },
    removeExcept: async (key) => {
      for (const other of records.keys()) if (other !== key) records.delete(other);
    },
  };
};
