import test from 'node:test';
import assert from 'node:assert/strict';
import { monthWeeks, staysOn, takenOn, weekBars, agenda, monthEnd } from '../js/calendar.js';
import { weekday } from '../js/logic.js';

const bk = (id, roomId, checkIn, checkOut, status = 'booked') => ({ id, roomId, checkIn, checkOut, status });
const rooms = [{ id: 'r1' }, { id: 'r2' }];

test('月历：每个月天数对、位置对，每周 7 格', () => {
  for (const [ym, n] of [['2026-12', 31], ['2027-02', 28], ['2028-02', 29], ['2027-08', 31]]) {
    const w = monthWeeks(ym), days = w.flat().filter(Boolean);
    assert.equal(days.length, n); assert.equal(days.at(-1), monthEnd(ym)); assert.ok(w.every((x) => x.length === 7 && x.some(Boolean)));
    w.forEach((x) => x.forEach((d, i) => d && assert.equal(weekday(d), i)));
  }
});
test('那一晚谁住：退房当晚不算，取消不算，订重复只算一间', () => {
  const b = [bk('a', 'r1', '2027-01-02', '2027-01-04'), bk('b', 'r1', '2027-01-03', '2027-01-05'), bk('c', 'r2', '2027-01-03', '2027-01-04', 'cancelled')];
  assert.equal(takenOn(rooms, b, '2027-01-01'), 0);
  assert.equal(takenOn(rooms, b, '2027-01-03'), 1);
  assert.deepEqual(staysOn(b, 'r1', '2027-01-03').map((x) => x.id), ['a', 'b']);
  assert.equal(takenOn(rooms, b, '2027-01-05'), 0);
});
test('长条：跨周、跨月会接着画，同一天一走一来不重叠', () => {
  const b = [bk('a', 'r1', '2026-12-30', '2027-01-03'), bk('b', 'r1', '2027-01-03', '2027-01-05')];
  const bars = (ym, i) => weekBars(monthWeeks(ym).at(i), b, 'r1').map(({ b: x, ...r }) => ({ id: x.id, ...r }));
  assert.deepEqual(bars('2026-12', -1), [{ id: 'a', from: 4, to: 6, start: true, end: false }]);
  assert.deepEqual(bars('2027-01', 0), [{ id: 'a', from: 6, to: 8, start: false, end: true }]);
  assert.deepEqual(bars('2027-01', 1), [{ id: 'b', from: 1, to: 3, start: true, end: true }]);
});
test('日程：没事的日子不列，今天一定列，取消的不列', () => {
  const b = [bk('a', 'r1', '2027-01-02', '2027-01-05'), bk('b', 'r2', '2027-01-05', '2027-02-01'), bk('c', 'r2', '2027-01-08', '2027-01-09', 'cancelled')];
  const l = agenda(b, [{ id: 'h', start: '2027-01-10', end: '2027-01-10' }], '2027-01-01', '2027-01-31', '2027-01-04');
  assert.deepEqual(l.map((x) => [x.date.slice(8), x.leaving.length, x.arriving.length, x.holidays.length]), [['02', 0, 1, 0], ['04', 0, 0, 0], ['05', 1, 1, 0], ['10', 0, 0, 1]]);
});
