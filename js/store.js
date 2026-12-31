// 数据中心：内存里放一份给画面用，每次改动先写进本机数据库再更新画面。
import { localYmd } from './logic.js';

const KEEP_SNAPSHOTS = 14;
export const newId = () => crypto.randomUUID?.() ??
  [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');

export async function createStore(db, { deviceId = newId(), channelName = null, now = Date.now } = {}) {
  const records = new Map();
  for (const r of await db.allRecords()) records.set(r.id, r);
  let clock = 0;
  for (const r of records.values()) clock = Math.max(clock, r.updatedAt);
  const listeners = new Set(), localListeners = new Set();
  let version = 0, lists = {};

  // 时间戳永远比见过的都大，就算某台设备时钟不准，后来的改动也不会输给先前的
  const stamp = () => (clock = Math.max(now(), clock + 1));
  const changed = () => { version++; lists = {}; listeners.forEach((f) => f()); };

  const channel = channelName && typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(channelName) : null;
  if (channel) channel.onmessage = async ({ data: ids }) => {
    for (const id of ids) { const r = await db.getRecord(id); if (r) { records.set(id, r); clock = Math.max(clock, r.updatedAt); } }
    changed();
  };
  async function commit(list) {
    await db.putRecords(list);
    for (const r of list) { records.set(r.id, r); clock = Math.max(clock, r.updatedAt); }
    changed();
    channel?.postMessage(list.map((r) => r.id));
  }

  const store = {
    db, deviceId,
    get version() { return version; },
    subscribe(f) { listeners.add(f); return () => listeners.delete(f); },
    onLocalChange(f) { localListeners.add(f); return () => localListeners.delete(f); },

    /** 某一类的全部资料（不含已删除），摊平成 {id, ...data} */
    list(type) {
      return (lists[type] ||= [...records.values()].filter((r) => r.type === type && !r.deleted)
        .sort((a, b) => a.createdAt - b.createdAt).map((r) => ({ ...r.data, id: r.id, _by: r.by, _createdAt: r.createdAt })));
    },
    /** 找一笔资料，包括已删除的（旧订单还要显示被删掉的房间名） */
    find(id) { const r = records.get(id); return r ? { ...r.data, id: r.id, _deleted: r.deleted } : null; },
    raw: () => [...records.values()],

    /** 一次保存多笔，要么全部成功，要么全部不变。ops: [{type, id?, data}]，data 会和旧资料合并 */
    async save(ops) {
      const at = stamp();
      const out = ops.map((op) => {
        const id = op.id || newId(), old = records.get(id);
        const data = { ...(old?.data || {}), ...op.data };
        for (const k of Object.keys(data)) if (data[k] === undefined || k === 'id' || k[0] === '_') delete data[k];
        return { id, type: op.type, data, createdAt: old?.createdAt ?? at, updatedAt: at, by: deviceId, deleted: false, dirty: 1 };
      });
      await commit(out);
      localListeners.forEach((f) => f());
      return out.map((r) => r.id);
    },
    /** 删除 = 移到回收站。一起删的会记住是同一批，可以一起还原 */
    async remove(ids) {
      const at = stamp(), delBatch = newId();
      await commit(ids.map((id) => records.get(id)).filter(Boolean)
        .map((r) => ({ ...r, deleted: true, delBatch, updatedAt: at, by: deviceId, dirty: 1 })));
      localListeners.forEach((f) => f());
    },
    trash: () => [...records.values()].filter((r) => r.deleted).sort((a, b) => b.updatedAt - a.updatedAt),
    async restore(delBatch) {
      const at = stamp();
      await commit([...records.values()].filter((r) => r.deleted && r.delBatch === delBatch)
        .map(({ delBatch: _, ...r }) => ({ ...r, deleted: false, updatedAt: at, by: deviceId, dirty: 1 })));
      localListeners.forEach((f) => f());
    },

    // ── 同步用 ──
    dirty: () => [...records.values()].filter((r) => r.dirty),
    async applyRemote(list) {
      const take = list.filter((r) => { const l = records.get(r.id); return !l || r.updatedAt > l.updatedAt || (r.updatedAt === l.updatedAt && l.dirty); });
      if (take.length) await commit(take.map((r) => ({ ...r, dirty: 0 })));
      return take.length;
    },
    async markClean(pushed) {
      const same = pushed.map((p) => records.get(p.id)).filter((r, i) => r && r.updatedAt === pushed[i].updatedAt && r.dirty);
      if (same.length) await commit(same.map((r) => ({ ...r, dirty: 0 })));
    },
    async markAllDirty() { await commit([...records.values()].map((r) => ({ ...r, dirty: 1 }))); },

    // ── 备份 ──
    async snapshot(reason = 'daily') {
      if (!records.size) return null;
      const keys = await db.snapshotKeys();
      const at = Math.max(now(), (keys.at(-1) || 0) + 1);
      const drop = keys.slice(0, Math.max(0, keys.length + 1 - KEEP_SNAPSHOTS));
      await db.putSnapshot({ at, reason, count: records.size, records: [...records.values()] }, drop);
      return at;
    },
    async dailySnapshot() {
      const keys = await db.snapshotKeys();
      if (keys.length && localYmd(new Date(keys.at(-1))) === localYmd(new Date(now()))) return null;
      return store.snapshot('daily');
    },
    /** 从备份还原：备份里有的以备份为准；备份之后新加的保留不动。还原前先自动留一份 */
    async restoreFrom(list) {
      await store.snapshot('beforeRestore');
      const at = stamp();
      const diff = list.filter((r) => {
        const l = records.get(r.id);
        return !l || !!l.deleted !== !!r.deleted || JSON.stringify(sortKeys(l.data)) !== JSON.stringify(sortKeys(r.data));
      }).map((r) => ({
        id: r.id, type: r.type, data: r.data, createdAt: r.createdAt ?? at, updatedAt: at, by: deviceId,
        deleted: !!r.deleted, ...(r.deleted && r.delBatch ? { delBatch: r.delBatch } : {}), dirty: 1,
      }));
      if (diff.length) await commit(diff);
      localListeners.forEach((f) => f());
      return diff.length;
    },
  };
  return store;
}
const sortKeys = (o) => (o && typeof o === 'object' && !Array.isArray(o)
  ? Object.fromEntries(Object.keys(o).sort().map((k) => [k, sortKeys(o[k])])) : Array.isArray(o) ? o.map(sortKeys) : o);
