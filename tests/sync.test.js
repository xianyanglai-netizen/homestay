// 用一个假的云端，模拟几台设备同时使用、断网、上传到一半断线。
import test from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../js/store.js';
import { createSync } from '../js/sync.js';
import { HOME, asMember } from '../js/cloud.js';
import { readFileSync } from 'node:fs';
import { memoryDb } from '../js/demo.js';
import { actions } from '../js/actions.js';
import { TEXT } from '../js/i18n.js';

class FakeServer {
  docs = new Map(); seq = 1000; subs = new Set();
  put(id, r) { this.docs.set(id, { ...structuredClone(r), s: ++this.seq }); for (const f of this.subs) f(); }
}
function fakeCloud(server, net) {
  let onUser;
  return {
    net, loseReply: 0,
    async start(cb) { onUser = cb; setTimeout(() => cb({ uid: 'home', email: 'a@b' })); },
    async signIn() { onUser({ uid: 'home', email: 'a@b' }); }, async signOut() { onUser(null); }, as: (uid) => onUser({ uid, email: uid }),
    async push(uid, { dirty, ...r }) {
      await tick();
      if (!net.on) throw new Error('unavailable');
      const cur = server.docs.get(r.id);
      if (cur && cur.updatedAt > r.updatedAt) { const { s, ...x } = structuredClone(cur); return x; }
      server.put(r.id, r);
      if (this.loseReply-- > 0) throw new Error('network lost'); // 云端存了，但回复没收到
      return null;
    },
    listen(uid, cursor, onData) {
      let from = (cursor || 0) - 5;
      const f = () => { if (!net.on) return onData([], null, false);
        const l = [...server.docs.values()].filter((d) => d.s > from); from = Math.max(from, server.seq);
        onData(l.map(({ s, ...r }) => structuredClone(r)), server.seq, true); };
      server.subs.add(f); setTimeout(f);
      return () => server.subs.delete(f);
    },
  };
}
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
async function device(server, name, { db = memoryDb(), skew = 0, on = true } = {}) {
  const net = { on }, store = await createStore(db, { deviceId: name, now: () => Date.now() + skew }), cloud = fakeCloud(server, net);
  const fast = { setTimeout: (f, ms) => setTimeout(f, Math.min(ms, 15)), clearTimeout };
  const sync = createSync(store, cloud, { online: () => net.on, timers: fast });
  await sync.start(); await tick(15);
  return { store, sync, cloud, net, db, act: actions(store), async goOnline() { net.on = true; sync.syncNow(); await tick(60); } };
}
const names = (d, type = 'guest') => d.store.list(type).map((g) => g.name).sort();

test('两台设备互相看得到', async () => {
  const s = new FakeServer(), a = await device(s, 'a'), b = await device(s, 'b');
  await a.store.save([{ type: 'guest', data: { name: '甲' } }]); await b.store.save([{ type: 'guest', data: { name: '乙' } }]); await tick(50);
  assert.deepEqual(names(a), names(b)); assert.equal(names(a).length, 2);
  assert.equal(a.sync.state.phase, 'ok'); assert.equal(a.sync.state.pending, 0);
});
test('断网时照样记，状态不会谎称已同步，有网后补上传', async () => {
  const s = new FakeServer(), a = await device(s, 'a', { on: false }), b = await device(s, 'b');
  for (let i = 0; i < 37; i++) await a.store.save([{ type: 'entry', data: { kind: 'out', cat: 'other', amount: i, date: '2026-12-31' } }]);
  await tick(30);
  assert.equal(a.sync.state.phase, 'offline'); assert.equal(a.sync.state.pending, 37); assert.equal(s.docs.size, 0);
  await a.goOnline(); await tick(100);
  assert.equal(b.store.list('entry').length, 37); assert.equal(a.sync.state.phase, 'ok');
});
test('断网时关掉 app 再打开，未上传的资料还在', async () => {
  const s = new FakeServer(), a = await device(s, 'a', { on: false });
  await a.store.save([{ type: 'guest', data: { name: '甲' } }]);
  const again = await device(s, 'a', { db: a.db }); await tick(40);
  assert.equal(s.docs.size, 1); assert.equal(again.store.dirty().length, 0);
});
test('云端存了但回复丢失：重试不会变成两笔', async () => {
  const s = new FakeServer(), a = await device(s, 'a'); a.cloud.loseReply = 1;
  await a.store.save([{ type: 'entry', data: { kind: 'in', cat: 'room', amount: 100, date: '2026-12-31' } }]); await tick(120);
  assert.equal(s.docs.size, 1); assert.equal(a.sync.state.phase, 'ok');
});
test('两台同时改同一笔：最后两边一致，后改的赢', async () => {
  const s = new FakeServer(), a = await device(s, 'a'), b = await device(s, 'b');
  const [id] = await a.store.save([{ type: 'guest', data: { name: '原本' } }]); await tick(40);
  a.net.on = b.net.on = false;
  await b.store.save([{ type: 'guest', id, data: { name: '先改' } }]); await tick(5);
  await a.store.save([{ type: 'guest', id, data: { name: '后改' } }]);
  await a.goOnline(); await b.goOnline(); await tick(60);
  assert.equal(a.store.find(id).name, '后改'); assert.equal(b.store.find(id).name, '后改');
});
test('时钟慢了一天的设备，看过最新资料后再改也算数', async () => {
  const s = new FakeServer(), a = await device(s, 'a'), b = await device(s, 'b', { skew: -864e5 });
  const [id] = await a.store.save([{ type: 'guest', data: { name: '原本' } }]); await tick(40);
  await b.store.save([{ type: 'guest', id, data: { name: '慢钟改的' } }]); await tick(50);
  assert.equal(a.store.find(id).name, '慢钟改的');
});
test('两台同时替同一张订单收款：两笔都在', async () => {
  const s = new FakeServer(), a = await device(s, 'a'), b = await device(s, 'b');
  const bid = await a.act.saveBooking({ roomId: 'r', guest: { name: '甲', phone: '' }, checkIn: '2026-12-30', checkOut: '2026-12-31', mode: 'normal', nights: [], total: 30000, note: '', deposit: 0, today: '2026-12-30' }); await tick(40);
  a.net.on = b.net.on = false;
  await a.act.pay(a.store.find(bid), 10000, '2026-12-31'); await b.act.pay(b.store.find(bid), 20000, '2026-12-31');
  await a.goOnline(); await b.goOnline(); await tick(60);
  assert.equal(a.act.paid({ id: bid }), 30000); assert.equal(b.act.paid({ id: bid }), 30000);
});
test('新手机登录后拿回全部资料；删除也会同步，还能找回来', async () => {
  const s = new FakeServer(), a = await device(s, 'a');
  const ids = await a.store.save([1, 2, 3].map((n) => ({ type: 'guest', data: { name: `客${n}` } }))); await tick(40);
  const c = await device(s, 'c'); await tick(40); assert.equal(names(c).length, 3);
  await c.store.remove([ids[0], ids[1]]); await tick(40); assert.equal(names(a).length, 1);
  await a.store.restore(a.store.trash()[0].delBatch); await tick(40); assert.equal(names(c).length, 3);
});
test('不同账号不会混在一起', async () => {
  const s = new FakeServer(), a = await device(s, 'a'); await a.store.save([{ type: 'guest', data: { name: '甲' } }]); await tick(30);
  a.cloud.as('stranger'); await tick(30);
  assert.equal(a.sync.state.phase, 'signedOut'); assert.equal(a.sync.state.error, 'otherAccount'); assert.equal(names(a).length, 1);
});
test('云端拒绝存取时会显示出错，不会一直说同步中', async () => {
  const s = new FakeServer(), a = await device(s, 'a');
  a.cloud.push = async () => { throw Object.assign(new Error('x'), { code: 'permission-denied' }); };
  await a.store.save([{ type: 'guest', data: { name: '甲' } }]); await tick(20);
  assert.equal(a.sync.state.phase, 'error'); assert.equal(a.sync.state.error, 'permission-denied'); assert.equal(a.store.dirty().length, 1);
  await a.sync.signOut().catch(() => {});
});
test('存不进硬盘时：报错，画面和资料都不变', async () => {
  const db = memoryDb(), st = await createStore(db); await st.save([{ type: 'guest', data: { name: '甲' } }]);
  db.putRecords = async () => { throw new Error('QuotaExceeded'); };
  await assert.rejects(st.save([{ type: 'guest', data: { name: '乙' } }])); assert.equal(st.list('guest').length, 1);
});
test('还原备份：改错的变回来，后来新加的不消失，还原前自动留底', async () => {
  const db = memoryDb(), st = await createStore(db);
  const [id] = await st.save([{ type: 'guest', data: { name: '对的' } }]); const at = await st.snapshot();
  await st.save([{ type: 'guest', id, data: { name: '改错' } }, { type: 'guest', data: { name: '新来的' } }]);
  assert.equal(await st.restoreFrom((await db.getSnapshot(at)).records), 1);
  assert.equal(st.find(id).name, '对的'); assert.equal(st.list('guest').length, 2); assert.equal((await db.snapshotKeys()).length, 2);
  for (let i = 0; i < 20; i++) await st.snapshot(); assert.equal((await db.snapshotKeys()).length, 14);
});
test('退房：提早走会空出日子，房间变待打扫，尾款一起记', async () => {
  const st = await createStore(memoryDb()), act = actions(st);
  const [rid] = await st.save([{ type: 'room', data: { name: 'A', price: 1, state: 'ok' } }]);
  const bid = await act.saveBooking({ roomId: rid, guest: { name: '甲', phone: '' }, checkIn: '2026-12-28', checkOut: '2027-01-02', mode: 'normal', nights: [], total: 500, note: '', deposit: 200, today: '2026-12-31' });
  assert.equal(st.find(bid).status, 'staying');
  await act.checkOut(st.find(bid), '2026-12-31', 300);
  assert.equal(st.find(bid).checkOut, '2026-12-31'); assert.equal(st.find(rid).state, 'cleaning'); assert.equal(act.paid({ id: bid }), 500);
  await act.removeBooking(st.find(bid)); assert.equal(st.list('entry').length, 0);
  await st.restore(st.trash()[0].delBatch); assert.equal(act.paid({ id: bid }), 500);
});
test('中英文每一句都有', () => { for (const [k, v] of Object.entries(TEXT)) assert.ok(v.length === 2 && v[0] && v[1], k); });

test('不同的账号进同一份账；安全规则用的是同一个位置', () => {
  const a = asMember({ uid: 'u1', email: 'a@x' }), b = asMember({ uid: 'u2', email: 'b@x' });
  assert.equal(a.uid, b.uid); assert.equal(a.uid, HOME); assert.equal(b.account, 'u2'); assert.equal(asMember(null), null);
  assert.ok(readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8').includes(`match /homes/${HOME}/records/`));
});
test('换账号登录同一台设备可以；以前用自己账号同步过的设备，资料会搬到共用的那一份', async () => {
  const server = new FakeServer(), db = memoryDb();
  await db.setMeta('owner', 'u1'); await db.setMeta('cursor', 9999);
  const store = await createStore(db, { deviceId: 'a' });
  await store.save([{ type: 'guest', data: { name: '甲' } }]); await store.markClean(store.dirty());
  let onUser;
  const cloud = { ...fakeCloud(server, { on: true }), async start(cb) { onUser = cb; }, async signOut() { onUser(null); } };
  const sync = createSync(store, cloud, { online: () => true });
  await sync.start();
  await onUser(asMember({ uid: 'u1', email: 'a@x' })); await tick(60);
  assert.equal(await db.getMeta('owner'), HOME); assert.equal(server.docs.size, 1); assert.equal(sync.state.pending, 0);
  await onUser(null); await onUser(asMember({ uid: 'u2', email: 'b@x' })); await tick(30);
  assert.equal(sync.state.error, null); assert.equal(sync.state.email, 'b@x');
});
