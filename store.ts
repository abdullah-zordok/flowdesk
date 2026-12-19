import { seed, validate, type Data } from "./domain.ts";
import { protectReviews } from "./reviews.ts";
const channel = new BroadcastChannel("flowdesk-1");
let db: IDBDatabase;
function open() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const r = indexedDB.open("flowdesk", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("workspace");
    r.onerror = () => reject(r.error);
    r.onsuccess = () => resolve(r.result);
  });
}
export async function transact(edit?: (s: Data) => void, reset = false) {
  db ??= await open();
  return new Promise<Data>((resolve, reject) => {
    const tx = db.transaction("workspace", "readwrite"),
      store = tx.objectStore("workspace"),
      r = store.get(1);
    let data: Data;
    tx.oncomplete = () => {
      resolve(data);
      if (edit || reset) channel.postMessage(1);
    };
    tx.onabort = () => reject(tx.error);
    r.onsuccess = () => {
      try {
        data = reset || r.result === undefined ? seed() : validate(r.result);
        const previous = edit && !reset && r.result ? structuredClone({
          deals: data.deals.filter(d => d.delivery || d.reviews?.length)
        }) : undefined;
        edit?.(data);
        if (previous) protectReviews(previous, data);
        if (reset || edit || r.result === undefined)
          store.put(validate(data), 1);
      } catch (e) {
        tx.abort();
        reject(e);
      }
    };
  });
}
export function listen(fn: () => void) {
  channel.onmessage = fn;
}
