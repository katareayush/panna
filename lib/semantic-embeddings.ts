"use client";

type Kind = "query" | "passage";
const databaseName = "panna-semantic-index";
const storeName = "embeddings";
const modelVersion = "embeddinggemma-2:v1";
const memory = new Map<string, number[]>();

async function keyFor(kind: Kind, text: string): Promise<string> {
  const bytes = new TextEncoder().encode(`${modelVersion}:${kind}:${text}`);
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash), value => value.toString(16).padStart(2, "0")).join("");
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(storeName);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function readCached(keys: string[]): Promise<Map<string, number[]>> {
  const found = new Map<string, number[]>();
  if (!keys.length) return found;
  const database = await openDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction(storeName, "readonly");
      const store = transaction.objectStore(storeName);
      for (const key of keys) {
        const request = store.get(key);
        request.onsuccess = () => { if (Array.isArray(request.result) && request.result.length === 768) found.set(key, request.result); };
      }
      transaction.oncomplete = () => resolve(found);
      transaction.onerror = () => reject(transaction.error);
    });
  } finally { database.close(); }
}

async function writeCached(items: Array<{ key: string; vector: number[] }>): Promise<void> {
  const database = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(storeName, "readwrite");
      const store = transaction.objectStore(storeName);
      for (const item of items) store.put(item.vector, item.key);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
  } finally { database.close(); }
}

export async function semanticEmbeddings(kind: Kind, texts: string[], onProgress?: (done: number, total: number) => void): Promise<number[][]> {
  const keys = await Promise.all(texts.map(text => keyFor(kind, text)));
  const unique = new Map(keys.map((key, index) => [key, texts[index]]));
  const missingKeys = [...unique.keys()].filter(key => !memory.has(key));
  const cached = await readCached(missingKeys).catch(() => new Map<string, number[]>());
  cached.forEach((vector, key) => memory.set(key, vector));
  const missing = [...unique].filter(([key]) => !memory.has(key));
  onProgress?.(texts.length - missing.length, texts.length);
  for (let index = 0; index < missing.length; index += 24) {
    const batch = missing.slice(index, index + 24);
    const response = await fetch("/api/embeddings", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind, texts: batch.map(([, text]) => text) }) });
    const result = await response.json() as { vectors?: number[][]; error?: string };
    if (!response.ok || !result.vectors || result.vectors.length !== batch.length) throw new Error(result.error || "Could not index your reading right now.");
    const writes = batch.map(([key], offset) => ({ key, vector: result.vectors![offset] }));
    writes.forEach(item => memory.set(item.key, item.vector));
    await writeCached(writes).catch(() => {});
    onProgress?.(Math.min(texts.length, texts.length - missing.length + index + batch.length), texts.length);
  }
  return keys.map(key => memory.get(key)!);
}
