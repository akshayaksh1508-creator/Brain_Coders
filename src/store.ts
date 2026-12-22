import type { RecordData, Store } from "./records.js";

const done = <T>(r: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });

// Each visitor's projects stay in their own browser. The version check and the
// write share one transaction, so two tabs cannot overwrite each other.
export function browserStore(db: IDBDatabase): Store {
  const table = (mode: IDBTransactionMode) =>
    db.transaction("projects", mode).objectStore("projects");
  return {
    all: () => done<RecordData[]>(table("readonly").getAll()),
    async put(record, expected) {
      const t = table("readwrite");
      const old = await done<RecordData | undefined>(t.get(record.id));
      if ((old?.history.length || 0) !== expected) return false;
      const saved = new Promise<void>((resolve, reject) => {
        t.transaction.oncomplete = () => resolve();
        t.transaction.onabort = () => reject(t.transaction.error);
      });
      t.put(record);
      await saved;
      return true;
    },
    remove: async (id) => {
      await done(table("readwrite").delete(id));
    },
  };
}
export function memoryStore(): Store {
  const map = new Map<string, RecordData>();
  return {
    all: async () => [...map.values()],
    async put(record, expected) {
      if ((map.get(record.id)?.history.length || 0) !== expected) return false;
      map.set(record.id, record);
      return true;
    },
    remove: async (id) => {
      map.delete(id);
    },
  };
}
export async function openStore() {
  try {
    const req = indexedDB.open("briefready", 1);
    req.onupgradeneeded = () =>
      req.result.createObjectStore("projects", { keyPath: "id" });
    const db = await done(req);
    db.onversionchange = () => db.close();
    return { store: browserStore(db), temporary: false };
  } catch {
    // Some private windows block storage. The review still works.
    return { store: memoryStore(), temporary: true };
  }
}
