interface StoredRecord {
  key: string;
  value: unknown;
  updatedAt: number;
}

const DATABASE_NAME = "hanipick-device-data";
const DATABASE_VERSION = 1;
const STATE_STORE = "app-state";

let databasePromise: Promise<IDBDatabase> | undefined;

function openDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") {
    return Promise.reject(new Error("이 브라우저는 기기 내 저장소를 지원하지 않아요."));
  }
  if (!databasePromise) {
    databasePromise = new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
      request.onupgradeneeded = () => {
        const database = request.result;
        if (!database.objectStoreNames.contains(STATE_STORE)) {
          database.createObjectStore(STATE_STORE, { keyPath: "key" });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error("저장소를 열지 못했어요."));
      request.onblocked = () => reject(new Error("다른 창에서 저장소를 사용 중이에요."));
    }).catch((error: unknown) => {
      databasePromise = undefined;
      throw error;
    });
  }
  return databasePromise!;
}

export async function readLocalState<T>(key: string): Promise<T | undefined> {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const request = database
      .transaction(STATE_STORE, "readonly")
      .objectStore(STATE_STORE)
      .get(key);
    request.onsuccess = () =>
      resolve((request.result as StoredRecord | undefined)?.value as T | undefined);
    request.onerror = () => reject(request.error ?? new Error("저장된 데이터를 읽지 못했어요."));
  });
}

export async function writeLocalState<T>(key: string, value: T): Promise<void> {
  const database = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(STATE_STORE, "readwrite");
    transaction.objectStore(STATE_STORE).put({ key, value, updatedAt: Date.now() });
    transaction.oncomplete = () => resolve();
    transaction.onerror = () =>
      reject(transaction.error ?? new Error("데이터를 저장하지 못했어요."));
    transaction.onabort = () =>
      reject(transaction.error ?? new Error("데이터 저장이 취소됐어요."));
  });
}
