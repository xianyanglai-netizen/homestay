// 同步时会不停记「读到哪里」和「上次同步时间」，每记一次手机就要写一次硬盘，真正要存的账反而要排队。
// 这两样晚一点记没关系（最多是下次多读几笔），所以合在一起、等空下来才写。账目和其他资料照旧马上写。
const LATER = new Set(['cursor', 'lastSync']);
export function quickDb(db, { wait = 1500, timers = globalThis } = {}) {
  const pending = new Map();
  let timer = null;
  const flush = async () => {
    timers.clearTimeout(timer); timer = null;
    const list = [...pending]; pending.clear();
    await Promise.all(list.map(([k, v]) => db.setMeta(k, v)));
  };
  return {
    ...db, flush,
    getMeta: async (k) => (pending.has(k) ? pending.get(k) : db.getMeta(k)),
    async setMeta(k, v) {
      // 清掉标记（从头核对）一定要马上写，不能等
      if (!LATER.has(k) || v == null) { pending.delete(k); return db.setMeta(k, v); }
      pending.set(k, v);
      timer ??= timers.setTimeout(() => flush().catch(console.error), wait);
    },
  };
}
