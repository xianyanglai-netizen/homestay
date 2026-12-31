// 和 Firebase 说话的唯一地方。以后想换别的云端，只改这个文件。
const OVERLAP = 600; // 每次多往回读 10 分钟，避免漏掉刚好同时写入的资料
// 全家每人一个账号，读写同一份资料。谁能进来由 firestore.rules 和 Firebase 里的 members 名单决定
export const HOME = 'main';
/** 对同步引擎来说，uid 是「这台设备放的是哪一份账」，account 才是登录的那个人 */
export const asMember = (u) => u && { uid: HOME, account: u.uid, email: u.email };

export function createCloud(config) {
  if (!config?.apiKey || !config?.projectId) return null;
  let fb, auth, fs;
  const col = (home) => fb.collection(fs, 'homes', home, 'records');
  const fromDoc = (id, d) => ({
    id, type: d.type, data: d.data, updatedAt: d.updatedAt, createdAt: d.createdAt, by: d.by,
    deleted: d.deleted, ...(d.delBatch ? { delBatch: d.delBatch } : {}),
  });
  return {
    async start(onUser) {
      fb = await import('./vendor/firebase.js');
      const app = fb.initializeApp(config);
      auth = fb.initializeAuth(app, { persistence: [fb.indexedDBLocalPersistence, fb.browserLocalPersistence] });
      fs = fb.initializeFirestore(app, { localCache: fb.memoryLocalCache(), ignoreUndefinedProperties: true });
      fb.onAuthStateChanged(auth, (u) => onUser(asMember(u)));
    },
    signIn: (email, password) => fb.signInWithEmailAndPassword(auth, email, password),
    signOut: () => fb.signOut(auth),
    /** 上传一笔。云端已有更新的版本时不覆盖，而是把云端那份带回来；成功则回传 null */
    push(uid, r) {
      const ref = fb.doc(col(uid), r.id);
      return withTimeout(fb.runTransaction(fs, async (tx) => {
        const snap = await tx.get(ref);
        if (snap.exists() && snap.data().updatedAt > r.updatedAt) return fromDoc(r.id, snap.data());
        const { id, dirty, ...body } = r;
        tx.set(ref, { ...body, syncedAt: fb.serverTimestamp() });
        return null;
      }));
    },
    listen(uid, cursor, onData, onError) {
      const parts = [col(uid)];
      if (cursor) parts.push(fb.where('syncedAt', '>', new fb.Timestamp(Math.max(0, cursor - OVERLAP), 0)));
      parts.push(fb.orderBy('syncedAt'));
      let max = cursor || 0;
      return fb.onSnapshot(fb.query(...parts), { includeMetadataChanges: true }, (snap) => {
        const list = [];
        snap.docChanges().forEach((c) => {
          const d = c.doc.data();
          if (c.type === 'removed' || !d.syncedAt) return;
          max = Math.max(max, d.syncedAt.seconds);
          list.push(fromDoc(c.doc.id, d));
        });
        onData(list, max || null, !snap.metadata.fromCache);
      }, onError);
    },
  };
}
const withTimeout = (p, ms = 30000) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);
