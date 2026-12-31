// 房间次序、合并写入
import test from 'node:test';
import assert from 'node:assert/strict';
import { sortRooms, move, nearest } from '../js/room-order.js';
import { quickDb } from '../js/quick-db.js';
import { memoryDb } from '../js/demo.js';
import { createStore } from '../js/store.js';

const R = ['a', 'b', 'c', 'd'].map((id) => ({ id })), ids = (l) => l.map((r) => r.id).join('');
test('房间次序：照排好的来，新房间在最后，删掉的不影响', () => {
  assert.equal(ids(sortRooms(R, undefined)), 'abcd');
  assert.equal(ids(sortRooms(R, ['d', 'gone', 'b'])), 'dbac');
  assert.equal(ids(R), 'abcd', '不能改到原本的清单');
});
test('移动：往前、往后、超出范围', () => {
  assert.equal(move([...'abcd'], 0, 2).join(''), 'bcad'); assert.equal(move([...'abcd'], 3, 0).join(''), 'dabc'); assert.equal(move([...'abcd'], 1, 99).join(''), 'acdb');
});
test('拖动落点：一栏和两栏都找得到最近的格子', () => {
  const box = (left, top) => ({ left, top, width: 100, height: 50 });
  assert.equal(nearest([box(0, 0), box(0, 60), box(0, 120)], 50, 90), 1); assert.equal(nearest([box(0, 0), box(110, 0), box(0, 60), box(110, 60)], 150, 80), 3);
});
test('排次序只多存一串编号，民宿名称和房间资料都不变', async () => {
  const s = await createStore(memoryDb(), { deviceId: 'x' });
  await s.save([{ type: 'settings', id: 'settings-main', data: { name: '小屋', weekend: [5, 6] } }]);
  const [a, b] = await s.save([{ type: 'room', data: { name: '1' } }, { type: 'room', data: { name: '2' } }]), before = JSON.stringify(s.list('room'));
  await s.save([{ type: 'settings', id: 'settings-main', data: { roomOrder: [b, a] } }]);
  assert.deepEqual([s.find('settings-main').name, s.find('settings-main').weekend], ['小屋', [5, 6]]);
  assert.equal(JSON.stringify(s.list('room')), before);
  assert.deepEqual(sortRooms(s.list('room'), s.find('settings-main').roomOrder).map((r) => r.name), ['2', '1']);
});
test('同步标记合在一起写；读得到最新的；清掉标记和其他资料马上写', async () => {
  const real = memoryDb(), log = []; let fire;
  const db = quickDb({ ...real, setMeta: (k, v) => { log.push(`${k}=${v}`); return real.setMeta(k, v); } }, { timers: { setTimeout: (f) => { fire = f; return 1; }, clearTimeout() {} } });
  for (let i = 1; i <= 5; i++) { await db.setMeta('cursor', i); await db.setMeta('lastSync', i * 10); }
  assert.deepEqual(log, []); assert.equal(await db.getMeta('cursor'), 5);
  await db.setMeta('owner', 'main'); assert.deepEqual(log, ['owner=main']);
  fire(); await new Promise((r) => setTimeout(r)); assert.deepEqual(log.slice(1).sort(), ['cursor=5', 'lastSync=50']);
  await db.setMeta('cursor', 6); await db.setMeta('cursor', null); assert.equal(log.at(-1), 'cursor=null');
  await db.flush(); assert.equal(await db.getMeta('cursor'), null, '等着写的旧标记不能盖回来');
});
