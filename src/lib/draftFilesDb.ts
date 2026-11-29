const DB_NAME = "verodtr-activity-drafts";
const DB_VERSION = 1;
const STORE_NAME = "drafts";

interface ActivityDraftRecord {
  activityId: string;
  files: File[];
  summary: string;
  updatedAt: number;
}

function openDraftDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB not available"));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "activityId" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error("Failed to open IndexedDB"));
  });
}

export async function loadActivityDraft(
  activityId: string
): Promise<{ files: File[]; summary: string } | null> {
  try {
    const db = await openDraftDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(activityId);
      req.onsuccess = () => {
        const record = req.result as ActivityDraftRecord | undefined;
        if (!record) {
          resolve(null);
          return;
        }
        const validFiles = Array.isArray(record.files)
          ? record.files.filter((f): f is File => f instanceof File)
          : [];
        resolve({
          files: validFiles,
          summary: typeof record.summary === "string" ? record.summary : "",
        });
      };
      req.onerror = () => reject(req.error);
      tx.oncomplete = () => db.close();
    });
  } catch {
    return null;
  }
}

export async function saveActivityDraft(
  activityId: string,
  files: File[],
  summary: string
): Promise<void> {
  try {
    const db = await openDraftDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      if (files.length === 0 && !summary.trim()) {
        store.delete(activityId);
      } else {
        const record: ActivityDraftRecord = {
          activityId,
          files,
          summary,
          updatedAt: Date.now(),
        };
        store.put(record);
      }
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
    });
  } catch {
    // Ignore storage errors (e.g. private browsing quota)
  }
}

export async function clearActivityDraft(activityId: string): Promise<void> {
  try {
    const db = await openDraftDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).delete(activityId);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
    });
  } catch {
    // Ignore
  }
}
