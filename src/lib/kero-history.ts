export type StoredConversation = {
  id: string;
  title: string;
  updatedAt: number;
  turns: unknown[];
  project: unknown | null;
  icon: string | null;
};

const DB_NAME = "kero-history-db";
const STORE_NAME = "conversations";
const FALLBACK_KEY = "kero-history-fallback-v1";

function openDatabase(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);

  return new Promise((resolve) => {
    try {
      const request = indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: "id" });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function readFallback(): StoredConversation[] {
  try {
    const raw = localStorage.getItem(FALLBACK_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? (parsed as StoredConversation[]) : [];
  } catch {
    return [];
  }
}

function writeFallback(items: StoredConversation[]): boolean {
  try {
    localStorage.setItem(FALLBACK_KEY, JSON.stringify(items));
    return true;
  } catch {
    return false;
  }
}

export async function listConversations(): Promise<StoredConversation[]> {
  const db = await openDatabase();
  if (!db) return readFallback();

  return new Promise((resolve) => {
    try {
      const request = db.transaction(STORE_NAME, "readonly").objectStore(STORE_NAME).getAll();
      request.onsuccess = () => {
        const items = (request.result as StoredConversation[]).sort((a, b) => b.updatedAt - a.updatedAt);
        resolve(items);
        db.close();
      };
      request.onerror = () => {
        resolve(readFallback());
        db.close();
      };
    } catch {
      db.close();
      resolve(readFallback());
    }
  });
}

export async function saveConversation(conversation: StoredConversation): Promise<boolean> {
  const db = await openDatabase();
  if (!db) {
    const items = readFallback().filter((item) => item.id !== conversation.id);
    return writeFallback([conversation, ...items].sort((a, b) => b.updatedAt - a.updatedAt));
  }

  return new Promise((resolve) => {
    try {
      const transaction = db.transaction(STORE_NAME, "readwrite");
      transaction.objectStore(STORE_NAME).put(conversation);
      transaction.oncomplete = () => {
        db.close();
        resolve(true);
      };
      transaction.onerror = () => {
        db.close();
        const items = readFallback().filter((item) => item.id !== conversation.id);
        resolve(writeFallback([conversation, ...items]));
      };
      transaction.onabort = () => {
        db.close();
        const items = readFallback().filter((item) => item.id !== conversation.id);
        resolve(writeFallback([conversation, ...items]));
      };
    } catch {
      db.close();
      const items = readFallback().filter((item) => item.id !== conversation.id);
      resolve(writeFallback([conversation, ...items]));
    }
  });
}

export async function deleteConversation(id: string): Promise<void> {
  const db = await openDatabase();
  if (!db) {
    writeFallback(readFallback().filter((item) => item.id !== id));
    return;
  }

  await new Promise<void>((resolve) => {
    try {
      const transaction = db.transaction(STORE_NAME, "readwrite");
      transaction.objectStore(STORE_NAME).delete(id);
      transaction.oncomplete = () => {
        db.close();
        resolve();
      };
      transaction.onerror = () => {
        db.close();
        writeFallback(readFallback().filter((item) => item.id !== id));
        resolve();
      };
      transaction.onabort = () => {
        db.close();
        writeFallback(readFallback().filter((item) => item.id !== id));
        resolve();
      };
    } catch {
      db.close();
      writeFallback(readFallback().filter((item) => item.id !== id));
      resolve();
    }
  });
}
