// 本机数据库 (IndexedDB)。每次写入都等到真正落盘才算完成。
export function openDb(name) {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(name, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      db.createObjectStore('records', { keyPath: 'id' });
      db.createObjectStore('meta');
      db.createObjectStore('snapshots', { keyPath: 'at' });
    };
    req.onerror = () => reject(req.error);
    req.onsuccess = () => resolve(wrap(req.result));
  });
}
function wrap(db) {
  db.onversionchange = () => db.close();
  const read = (store, fn) => new Promise((res, rej) => {
    const r = fn(db.transaction(store).objectStore(store));
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  // strict：要求系统把数据写进硬盘/闪存，而不只是内存缓存
  const write = (stores, fn) => new Promise((res, rej) => {
    let tx;
    try { tx = db.transaction(stores, 'readwrite', { durability: 'strict' }); } catch (e) { return rej(e); }
    tx.oncomplete = () => res();
    tx.onerror = tx.onabort = () => rej(tx.error || new Error('aborted'));
    fn(tx);
  });
  return {
    allRecords: () => read('records', (s) => s.getAll()),
    getRecord: (id) => read('records', (s) => s.get(id)),
    putRecords: (list) => write(['records'], (tx) => { const s = tx.objectStore('records'); list.forEach((r) => s.put(r)); }),
    getMeta: (k) => read('meta', (s) => s.get(k)),
    setMeta: (k, v) => write(['meta'], (tx) => tx.objectStore('meta').put(v, k)),
    snapshotKeys: () => read('snapshots', (s) => s.getAllKeys()),
    getSnapshot: (at) => read('snapshots', (s) => s.get(at)),
    putSnapshot: (snap, drop = []) => write(['snapshots'], (tx) => {
      const s = tx.objectStore('snapshots'); s.put(snap); drop.forEach((k) => s.delete(k));
    }),
  };
}
