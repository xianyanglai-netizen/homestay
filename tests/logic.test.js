import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../js/logic.js';

const room = { id: 'r1', size: 'large', price: 15000, priceWeekend: 18000, priceFriend: 10000 };

test('金额：输入与显示', () => {
  for (const [a, b] of [['150', 15000], ['1,200.50', 120050], ['RM 80', 8000], ['１５０', 15000], ['0.1', 10], ['19.99', 1999], ['', null]]) assert.equal(L.parseMoney(a), b);
  for (const x of ['abc', '-5', '1.2.3', '12a', '=1']) assert.ok(Number.isNaN(L.parseMoney(x)), x);
  assert.equal(L.formatMoney(123456789), 'RM 1,234,567.89');
  assert.equal(L.formatMoney(-5000), '−RM 50');
  assert.equal(L.parseMoney(L.moneyInput(1905)), 1905);
});
test('日期：跨年、闰年', () => {
  assert.equal(L.addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(L.addDays('2028-02-28', 1), '2028-02-29');
  assert.equal(L.diffDays('2026-12-30', '2027-01-02'), 3);
  assert.equal(L.addMonths('2026-01', -1), '2025-12');
  assert.equal(L.addMonths('2026-12', 1), '2027-01');
  assert.equal(L.daysInMonth('2026-02'), 28);
  assert.equal(L.isYmd('2026-02-30'), false);
});
test('房价：平日、周末、节日、好友', () => {
  // 2026-12-31 星期四，1/1 星期五，1/2 星期六，1/3 星期日
  const q = L.quote(room, '2026-12-31', '2027-01-04');
  assert.deepEqual(q.nights.map((n) => n.price), [15000, 18000, 18000, 15000]);
  assert.equal(q.total, 66000);
  const h = [{ name: '跨年', start: '2026-12-31', end: '2027-01-01', priceLarge: 25000, priceSmall: null }];
  assert.equal(L.quote(room, '2026-12-31', '2027-01-04', { holidays: h }).total, 25000 * 2 + 18000 + 15000);
  assert.equal(L.quote({ ...room, size: 'small' }, '2026-12-31', '2027-01-01', { holidays: h }).total, 15000, '小房没设节日价就照平时');
  assert.equal(L.quote(room, '2026-12-31', '2027-01-04', { holidays: h, mode: 'friend' }).total, 40000);
  assert.equal(L.quote({ ...room, priceFriend: null }, '2027-01-04', '2027-01-05', { mode: 'friend' }).total, 15000);
  assert.equal(L.quote(room, '2027-01-01', '2027-01-02', { weekend: [] }).total, 15000);
});
test('撞期：同一天退房再入住不算撞', () => {
  const b = [{ id: 'a', roomId: 'r1', checkIn: '2027-01-01', checkOut: '2027-01-03', status: 'booked' }];
  assert.ok(!L.clashOf(b, 'r1', '2027-01-03', '2027-01-04'));
  assert.ok(L.clashOf(b, 'r1', '2027-01-02', '2027-01-04'));
  assert.ok(!L.clashOf(b, 'r2', '2027-01-02', '2027-01-04'));
  assert.ok(!L.clashOf(b, 'r1', '2027-01-02', '2027-01-04', 'a'));
  assert.ok(!L.clashOf([{ ...b[0], status: 'cancelled' }], 'r1', '2027-01-02', '2027-01-04'));
  assert.equal(L.allClashes([b[0], { ...b[0], id: 'b', checkIn: '2027-01-02' }]).length, 1);
});
test('账目：退款、所得税分开、净赚', () => {
  const e = [
    { kind: 'in', cat: 'room', amount: 30000, date: '2026-12-01', roomId: 'r1', bookingId: 'b' },
    { kind: 'in', cat: 'room', amount: -10000, date: '2026-12-02', roomId: 'r1', bookingId: 'b' },
    { kind: 'in', cat: 'otherIncome', amount: 500, date: '2026-12-02' },
    { kind: 'out', cat: 'repair', amount: 8000, date: '2026-12-31' },
    { kind: 'out', cat: 'tax', amount: 99900, date: '2026-12-31' },
    { kind: 'out', cat: 'repair', amount: 1, date: '2027-01-01' },
  ];
  const s = L.summarize(e, '2026-12');
  assert.equal(s.income, 20500); assert.equal(s.cost, 8000); assert.equal(s.tax, 99900); assert.equal(s.profit, 12500); assert.equal(s.byRoom.r1, 20000);
  assert.equal(L.summarize(e, '2026').profit, 12500);
  assert.equal(L.paidOf('b', e), 20000);
  assert.equal(L.dueOf({ id: 'b', total: 30000, status: 'done' }, e), 10000);
  assert.equal(L.dueOf({ id: 'b', total: 30000, status: 'cancelled' }, e), 0);
});
test('入住率只算已经过去的日子', () => {
  const b = [{ roomId: 'r1', checkIn: '2026-12-01', checkOut: '2026-12-04', status: 'done' }, { roomId: 'r1', checkIn: '2026-12-20', checkOut: '2026-12-30', status: 'booked' }];
  assert.deepEqual(L.occupancy([room], b, '2026-12', '2026-12-10'), { sold: 3, total: 10, rate: 0.3 });
  assert.equal(L.occupancy([room], b, '2027-01', '2026-12-10'), null);
});
test('CSV：中文、逗号、公式注入', () => {
  const s = L.toCsv([['名字,A', '=1+1', -5, '说"好"']]);
  assert.equal(s, '\ufeff"名字,A",\'=1+1,-5,"说""好"""');
});
test('备份：坏文件不会被接受', () => {
  const good = JSON.stringify(L.makeBackup([{ id: 'x', type: 'room', data: { name: 'A' }, updatedAt: 1, dirty: 1 }]));
  assert.equal(L.readBackup(good).records[0].dirty, undefined);
  assert.throws(() => L.readBackup('hello'), /notBackup/);
  assert.throws(() => L.readBackup('{"app":"other","records":[]}'), /notBackup/);
  assert.throws(() => L.readBackup('{"app":"homestay","version":1,"records":[{"id":"x","type":"evil","data":{},"updatedAt":1}]}'), /damagedBackup/);
});
