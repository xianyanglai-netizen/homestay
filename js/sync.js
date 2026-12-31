// 同步引擎：本机永远是第一份，云端是第二份。
// 改动先存本机并标记「未上传」，有网时逐笔上传，云端确认收到才取消标记。
const BACKOFF = [3, 10, 30, 60, 180, 300].map((s) => s * 1000);

export function createSync(store, cloud, { online = () => navigator.onLine !== false, timers = globalThis } = {}) {
  // phase: off 没设置云端 | starting | signedOut | syncing | ok | offline | error
  const state = { phase: cloud ? 'starting' : 'off', pending: store.dirty().length, lastSync: null, email: null, error: null };
  const subs = new Set();
  let stopListen = null, user = null, busy = false, again = false, tries = 0, timer = null, listening = false, applying = Promise.resolve();

  const set = (patch) => { Object.assign(state, patch, { pending: store.dirty().length }); subs.forEach((f) => f()); };
  const settle = () => {
    if (!user) return;
    const pending = store.dirty().length;
    if (!pending && listening) { set({ phase: 'ok', lastSync: Date.now(), error: null }); store.db.setMeta('lastSync', state.lastSync); }
    else if (state.error) set({ phase: 'error' }); // 出错后要等真正成功才算恢复
    else set({ phase: online() && (listening || pending) ? 'syncing' : 'offline' });
  };
  const fail = (e) => {
    const code = String(e?.code || e?.message || e).replace(/^.*\//, '');
    const net = !online() || /unavailable|network|deadline|timeout/.test(code);
    set(net ? { phase: 'offline' } : { phase: 'error', error: code });
    timers.clearTimeout(timer);
    timer = timers.setTimeout(() => { if (!stopListen) listen(); flush(); }, BACKOFF[Math.min(tries++, BACKOFF.length - 1)]);
  };

  async function flush() {
    if (!user) return;
    if (!online()) return set({ phase: 'offline' });
    if (busy) { again = true; return; }
    busy = true;
    try {
      let list;
      while ((list = store.dirty()).length) {
        set({ phase: 'syncing' });
        for (let i = 0; i < list.length; i += 10) {
          const batch = list.slice(i, i + 10), uid = user?.uid;
          if (!uid) return;
          const results = await Promise.allSettled(batch.map((r) => cloud.push(uid, r)));
          const sent = [], newer = [];
          results.forEach((x, k) => { if (x.status === 'fulfilled') x.value ? newer.push(x.value) : sent.push(batch[k]); });
          await store.markClean(sent);
          await store.applyRemote(newer); // 云端那份更新：以云端为准
          const bad = results.find((x) => x.status === 'rejected');
          if (bad) throw bad.reason;
          set({});
        }
      }
      tries = 0;
      settle();
    } catch (e) { fail(e); } finally {
      busy = false;
      if (again) { again = false; flush(); }
    }
  }

  async function listen() {
    stopListen?.(); stopListen = null; listening = false;
    const uid = user?.uid;
    if (!uid) return;
    const cursor = await store.db.getMeta('cursor');
    if (user?.uid !== uid || stopListen) return;
    stopListen = cloud.listen(uid, cursor, (list, newCursor, fromServer) => {
      // 依次处理；先存进本机，才往前移动「读到哪里」的标记
      applying = applying.then(async () => {
        if (user?.uid !== uid) return;
        await store.applyRemote(list);
        if (newCursor) await store.db.setMeta('cursor', newCursor);
        listening = fromServer;
        settle();
      }).catch(fail);
    }, (e) => { stopListen = null; listening = false; fail(e); });
  }

  const api = {
    state,
    subscribe(f) { subs.add(f); return () => subs.delete(f); },
    async start() {
      if (!cloud) return;
      state.lastSync = (await store.db.getMeta('lastSync')) || null;
      store.onLocalChange(() => { set({}); flush(); });
      const wake = () => { tries = 0; if (user && !stopListen) listen(); flush(); };
      globalThis.addEventListener?.('online', wake);
      globalThis.addEventListener?.('offline', () => user && set({ phase: 'offline' }));
      globalThis.document?.addEventListener('visibilitychange', () => !document.hidden && wake());
      try {
        await cloud.start(async (u) => {
          if (!u) { user = null; stopListen?.(); stopListen = null; listening = false; timers.clearTimeout(timer); return set({ phase: 'signedOut', email: null }); }
          // 一台设备只能属于一个账号，避免两家的资料混在一起
          let owner = await store.db.getMeta('owner');
          // 以前这台设备用自己账号那一份同步过：改成全家共用的那一份，本机的资料全部重新上传
          if (owner && owner !== u.uid && owner === u.account) {
            await store.db.setMeta('cursor', null); await store.markAllDirty(); await store.db.setMeta('owner', u.uid); owner = u.uid;
          }
          if (owner && owner !== u.uid) { await cloud.signOut(); return set({ phase: 'signedOut', error: 'otherAccount' }); }
          if (!owner) await store.db.setMeta('owner', u.uid);
          user = u;
          set({ phase: online() ? 'syncing' : 'offline', email: u.email, error: null });
          await listen();
          flush();
        });
      } catch (e) { fail(e); }
    },
    async signIn(email, password) { state.error = null; await cloud.signIn(email, password); },
    signOut: () => cloud.signOut(),
    syncNow() { tries = 0; if (user && !stopListen) listen(); return flush(); },
    /** 从头和云端核对一次：重新下载全部，也重新上传全部 */
    async fullCheck() { await store.db.setMeta('cursor', null); await store.markAllDirty(); await listen(); return flush(); },
  };
  return api;
}
