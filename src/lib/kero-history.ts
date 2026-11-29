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

function compactFallback(conversation: StoredConversation): StoredConversation {
  return {
    ...conversation,
    project: null,
    icon: null,
    turns: conversation.turns.map((turn) => {
      if (!turn || typeof turn !== "object") return turn;
      const item = turn as Record<string, unknown>;
      const compact: Record<string, unknown> = {};
      for (const key of ["id", "role", "text", "status", "reply", "summary", "error", "plan", "thoughtSeconds", "reviewSummary", "webSources", "searchQueries", "buildStarted", "pausedFrom"]) {
        if (key in item) compact[key] = item[key];
      }
      return compact;
    }),
  };
}

function writeFallback(items: StoredConversation[]): boolean {
  try {
    const compact = items
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, 30)
      .map(compactFallback);
    localStorage.setItem(FALLBACK_KEY, JSON.stringify(compact));
    return true;
  } catch {
    return false;
  }
}

export async function listConversations(): Promise<StoredConversation[]> {
  const fallback = readFallback();
  const db = await openDatabase();
  if (!db) return fallback.sort((a, b) => b.updatedAt - a.updatedAt);

  return new Promise((resolve) => {
    try {
      const request = db.transaction(STORE_NAME, "readonly").objectStore(STORE_NAME).getAll();
      request.onsuccess = () => {
        const byId = new Map<string, StoredConversation>();
        for (const item of request.result as StoredConversation[]) byId.set(item.id, item);
        for (const backup of fallback) {
          const stored = byId.get(backup.id);
          if (!stored) {
            byId.set(backup.id, backup);
          } else if (backup.updatedAt > stored.updatedAt) {
            const storedTurns = new Map(
              stored.turns
                .filter((turn): turn is Record<string, unknown> => Boolean(turn) && typeof turn === "object")
                .map((turn) => [String(turn["id"]), turn]),
            );
            const mergedTurns = backup.turns.map((turn) => {
              if (!turn || typeof turn !== "object") return turn;
              const compact = turn as Record<string, unknown>;
              const full = storedTurns.get(String(compact["id"]));
              return full ? { ...full, ...compact } : compact;
            });
            byId.set(backup.id, {
              ...stored,
              ...backup,
              project: backup.project ?? stored.project,
              icon: backup.icon ?? stored.icon,
              turns: mergedTurns,
            });
          }
        }
        resolve([...byId.values()].sort((a, b) => b.updatedAt - a.updatedAt));
        db.close();
      };
      request.onerror = () => {
        resolve(fallback.sort((a, b) => b.updatedAt - a.updatedAt));
        db.close();
      };
    } catch {
      db.close();
      resolve(fallback.sort((a, b) => b.updatedAt - a.updatedAt));
    }
  });
}

export async function saveConversation(conversation: StoredConversation): Promise<boolean> {
  const fallbackItems = readFallback().filter((item) => item.id !== conversation.id);
  const fallbackSaved = writeFallback([compactFallback(conversation), ...fallbackItems]);

  const db = await openDatabase();
  if (!db) return fallbackSaved;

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
        resolve(fallbackSaved);
      };
      transaction.onabort = () => {
        db.close();
        resolve(fallbackSaved);
      };
    } catch {
      db.close();
      resolve(fallbackSaved);
    }
  });
}

export async function deleteConversation(id: string): Promise<void> {
  writeFallback(readFallback().filter((item) => item.id !== id));
  const db = await openDatabase();
  if (!db) return;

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
        resolve();
      };
      transaction.onabort = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}
