import type { Dataset, Entry } from "./model";
import type { SiteNote } from "./notes";
const DB = "skin-journal-v1";
export class ConflictError extends Error {
  constructor() {
    super("另一個分頁已更新資料。請關閉編輯視窗並重新整理，再進行修改。");
  }
}
function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore("journal");
    req.onsuccess = () => resolve(req.result);
    req.onerror = () =>
      reject(new Error("無法開啟瀏覽器儲存空間，請確認未封鎖網站資料。"));
  });
}
export async function load(): Promise<Dataset> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("journal", "readonly");
    const r = tx.objectStore("journal").get("data");
    tx.oncomplete = () => {
      db.close();
      resolve(r.result || { revision: 0, entries: [] });
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}
export async function save(
  entries: Entry[],
  expectedRevision: number,
): Promise<Dataset> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("journal", "readwrite");
    const store = tx.objectStore("journal");
    const r = store.get("data");
    const next = { revision: expectedRevision + 1, entries };
    let conflict = false;
    r.onsuccess = () => {
      if ((r.result?.revision || 0) !== expectedRevision) {
        conflict = true;
        tx.abort();
      } else store.put(next, "data");
    };
    tx.oncomplete = () => {
      db.close();
      resolve(next);
    };
    tx.onabort = tx.onerror = () => {
      db.close();
      reject(
        conflict
          ? new ConflictError()
          : new Error(
              "儲存失敗，可能空間不足。資料尚未變更，請先匯出備份或減少附件。",
            ),
      );
    };
  });
}
// 筆記與紀錄放在同一個 object store 的不同 key，不需要升級資料庫版本，
// 仍開著舊版頁面的分頁也不會動到筆記。
export async function loadNotes(): Promise<SiteNote[]> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("journal", "readonly");
    const r = tx.objectStore("journal").get("notes");
    tx.oncomplete = () => {
      db.close();
      resolve(r.result || []);
    };
    tx.onerror = () => {
      db.close();
      reject(new Error("無法讀取筆記，請重新整理再試。"));
    };
  });
}
const notesChannel = () =>
  typeof BroadcastChannel !== "undefined"
    ? new BroadcastChannel("skin-journal-notes")
    : null;
/** 任何分頁寫入筆記後通知；回傳停止監聽的函式。 */
export function watchNotes(onChange: () => void) {
  const channel = notesChannel();
  if (channel) channel.onmessage = onChange;
  return () => channel?.close();
}
/** 在同一個交易內讀取最新筆記並寫回；change 拋錯時不會寫入任何內容。 */
export async function updateNotes(
  change: (notes: SiteNote[]) => SiteNote[],
): Promise<SiteNote[]> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("journal", "readwrite");
    const store = tx.objectStore("journal");
    const r = store.get("notes");
    let next: SiteNote[] = [];
    let refused: unknown;
    r.onsuccess = () => {
      try {
        next = change(r.result || []);
        store.put(next, "notes");
      } catch (e) {
        refused = e;
        tx.abort();
      }
    };
    tx.oncomplete = () => {
      db.close();
      const channel = notesChannel();
      channel?.postMessage("changed");
      channel?.close();
      resolve(next);
    };
    tx.onabort = tx.onerror = () => {
      db.close();
      reject(
        refused || new Error("筆記儲存失敗，可能空間不足。筆記尚未變更。"),
      );
    };
  });
}
