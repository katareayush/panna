const key = "panna:reader:v1";
const databaseName = "panna-reading-shelf";
const storeName = "snapshots";

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1);
    request.onupgradeneeded = () => { request.result.createObjectStore(storeName); };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function storedSnapshot(mode: "read" | "write" | "delete", value?: string): Promise<string | null> {
  const database = await openDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction(storeName, mode === "read" ? "readonly" : "readwrite");
      const store = transaction.objectStore(storeName);
      const request = mode === "read" ? store.get(key) : mode === "write" ? store.put(value, key) : store.delete(key);
      if (mode === "read") request.onsuccess = () => resolve((request.result as string | undefined) || null);
      else transaction.oncomplete = () => resolve(null);
      request.onerror = () => reject(request.error);
      transaction.onerror = () => reject(transaction.error);
    });
  } finally { database.close(); }
}

export async function loadLocalShelf(): Promise<string | null> {
  return localStorage.getItem(key) || storedSnapshot("read");
}

export async function saveLocalShelf(serialized: string): Promise<void> {
  if (serialized.length < 1_500_000) {
    try {
      localStorage.setItem(key, serialized);
      await storedSnapshot("delete").catch(() => {});
      return;
    } catch { /* Larger existing shelves may fill localStorage before this one does. */ }
  }
  await storedSnapshot("write", serialized);
  localStorage.removeItem(key);
}

export async function clearLocalShelf(): Promise<void> {
  localStorage.removeItem(key);
  await storedSnapshot("delete").catch(() => {});
}
