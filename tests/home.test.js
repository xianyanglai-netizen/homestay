import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { tonight, todayNumbers } from '../js/home-stats.js';
import { TEXT } from '../js/i18n.js';

const D = '2026-12-31';
const rooms = [{ id: 'r1', state: 'ok' }, { id: 'r2', state: 'ok' }, { id: 'r3', state: 'cleaning' }, { id: 'r4', state: 'repair' }];
const bk = (id, roomId, checkIn, checkOut, status, total = 0) => ({ id, roomId, checkIn, checkOut, status, total });

test('今晚：今天退房的不算，还没入住的分开数', () => {
  const b = [bk('a', 'r1', '2026-12-29', D, 'staying'), bk('b', 'r2', D, '2027-01-02', 'booked'), bk('c', 'r3', '2026-12-30', '2027-01-01', 'staying')];
  assert.deepEqual(tonight(rooms, b, D), { guests: 2, waiting: 1, total: 4, rate: 0.5 });
});
test('今晚：订重复只算一间，取消、已删的房间不算，没有房间是 0', () => {
  const b = [bk('a', 'r1', D, '2027-01-02', 'staying'), bk('b', 'r1', D, '2027-01-01', 'booked'), bk('c', 'r2', D, '2027-01-01', 'cancelled'), bk('d', 'gone', D, '2027-01-01', 'staying')];
  assert.deepEqual(tonight(rooms, b, D), { guests: 1, waiting: 0, total: 4, rate: 0.25 });
  assert.equal(tonight([], b, D).rate, 0);
});
test('今日数字：办好了也算今天的，房间四种状态加起来等于全部', () => {
  const b = [bk('a', 'r1', '2026-12-29', D, 'done', 10000), bk('b', 'r2', D, '2027-01-02', 'staying', 20000), bk('c', 'r1', D, '2027-01-02', 'booked', 50000), bk('d', 'r2', '2026-12-01', D, 'cancelled', 9000)];
  const e = [{ kind: 'in', bookingId: 'a', amount: 4000 }, { kind: 'in', bookingId: 'b', amount: 25000 }];
  const n = todayNumbers(rooms, b, e, D);
  assert.deepEqual(n, { occupied: 1, vacant: 1, cleaning: 1, repair: 1, arriving: 2, leaving: 1, owed: 6000 });
  assert.equal(n.occupied + n.vacant + n.cleaning + n.repair, rooms.length);
});
test('每句文字都有中文和英文', () => {
  for (const [k, v] of Object.entries(TEXT)) assert.ok(v.length === 2 && v.every(Boolean), k);
});
test('全部程序文件都在 sw.js 的清单里', () => {
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  for (const dir of ['js', 'js/views']) for (const f of readdirSync(new URL(`../${dir}`, import.meta.url))) if (f.endsWith('.js')) assert.ok(sw.includes(`'${dir}/${f}'`), `${dir}/${f}`);
});
