import test from 'node:test';
import assert from 'node:assert/strict';
import { customCats, makeCat, catName, catIcon, CAT_ICON } from '../js/cats.js';
import { upcoming, dueNow, homeTimes, messages } from '../js/reminders.js';
import { createStore } from '../js/store.js';
import { memoryDb } from '../js/demo.js';
import { makeBackup, readBackup } from '../js/logic.js';
import { summarize, COST_CATS, TAX_CAT } from '../js/logic.js';
import { translator } from '../js/i18n.js';
import { makeFmt } from '../js/ui.js';

const D = '2026-12-31', P = { inTime: '15:00', outTime: '12:00', lead: '60' };
const bk = (id, checkIn, checkOut, status) => ({ id, roomId: 'r', guestId: 'g', checkIn, checkOut, status });

test('自定义种类：空白不收，跟现有的同名就用现有的', () => {
  const e = [{ kind: 'out', cat: 'x:Pets', date: '2026-12-01', amount: 100 }, { kind: 'out', cat: 'x:花园', date: '2026-12-09', amount: 200 }, { kind: 'out', cat: 'rent', date: D, amount: 1 }];
  assert.equal(makeCat('   ', e), null);
  assert.equal(makeCat(' 宠物  用品 ', e), 'x:宠物 用品');
  assert.equal(makeCat('水电', e), 'utilities');
  assert.equal(makeCat('income TAX', e), 'tax');
  assert.equal(makeCat('pets', e), 'x:Pets');
  assert.deepEqual(customCats(e), ['x:花园', 'x:Pets']);
});
test('自定义种类：算进支出，名字显示正确，每种都有图标', () => {
  const s = summarize([{ kind: 'out', cat: 'x:花园', date: D, amount: 200 }], '2026-12');
  assert.equal(s.cost, 200); assert.equal(s.byCat['x:花园'], 200);
  for (const l of ['zh', 'en']) { assert.equal(catName(translator(l), 'x:花园'), '花园'); assert.notEqual(catName(translator(l), 'rent'), 'c_rent'); }
  for (const c of [...COST_CATS, TAX_CAT, 'room', 'otherIncome']) assert.ok(CAT_ICON[c], c);
  assert.equal(catIcon('x:花园'), 'tag');
});
test('接下来 7 天：不含今天，已取消和已退房不算，照时间排', () => {
  const b = [bk('a', D, '2027-01-02', 'staying'), bk('b', '2027-01-02', '2027-01-05', 'booked'), bk('c', '2027-01-08', '2027-01-09', 'booked'), bk('d', '2027-01-02', '2027-01-03', 'cancelled'), bk('e', '2026-12-30', '2027-01-01', 'done')];
  assert.deepEqual(upcoming(b, D, P).map((x) => x.kind + x.b.id + x.date.slice(5)), ['outa01-02', 'inb01-02', 'outb01-05']);
});
test('提醒：提早一小时，办好了或提醒过就不再响', () => {
  const b = [bk('a', '2026-12-29', D, 'staying'), bk('b', D, '2027-01-01', 'booked'), bk('c', '2026-12-30', D, 'done'), bk('d', '2026-12-30', '2027-01-01', 'booked')];
  const at = (h, m, done, p = P) => dueNow(b, D, h * 60 + m, p, done).map((x) => x.key);
  assert.deepEqual(at(10, 59), []);
  assert.deepEqual(at(11, 0), ['out-a']);
  assert.deepEqual(at(14, 0), ['out-a', 'in-b']);
  assert.deepEqual(at(14, 0, ['out-a']), ['in-b']);
  assert.deepEqual(at(11, 59, [], { ...P, lead: '0' }), []);
  assert.deepEqual(at(0, 0, [], { ...P, outTime: '00:30' }), ['out-a'], '不会跑到前一天');
});
test('时间显示：半夜、中午', () => {
  const zh = makeFmt('zh', 'RM'), en = makeFmt('en', 'RM');
  assert.deepEqual(['00:05', '09:30', '12:00', '15:00'].map(zh.clock), ['上午12:05', '上午9:30', '中午12:00', '下午3:00']);
  assert.deepEqual(['00:05', '12:00', '15:00'].map(en.clock), ['12:05 am', '12:00 pm', '3:00 pm']);
});
test('入住退房时间：全家共用，不会盖掉民宿名称，同步和备份都带着走', async () => {
  assert.deepEqual(homeTimes(null), { inTime: '15:00', outTime: '12:00' });
  const a = await createStore(memoryDb(), { deviceId: 'a' }), b = await createStore(memoryDb(), { deviceId: 'b' });
  await a.save([{ type: 'settings', id: 'settings-main', data: { name: '海边小屋', weekend: [5] } }]);
  await a.save([{ type: 'settings', id: 'settings-main', data: { inTime: '14:00' } }]);
  await b.applyRemote(readBackup(JSON.stringify(makeBackup(a.raw()))).records);
  const s = b.find('settings-main');
  assert.equal(s.name, '海边小屋'); assert.deepEqual(s.weekend, [5]);
  assert.deepEqual(homeTimes(s), { inTime: '14:00', outTime: '12:00' });
});
test('铃铛消息：迟了的、今天和明天的才算，办好就不见，换了阶段算新的一条', () => {
  const b = [bk('late', '2026-12-28', '2026-12-30', 'staying'), bk('now', D, '2027-01-01', 'booked'), bk('soon', '2026-12-29', '2027-01-01', 'staying'), bk('far', '2027-01-02', '2027-01-04', 'booked'), bk('x', D, '2027-01-01', 'cancelled'), bk('y', '2026-12-29', D, 'done')];
  assert.deepEqual(messages(b, D, P).map((m) => m.key), ['out-late-2026-12-30-late', `in-now-${D}-today`, 'out-soon-2027-01-01-soon']);
  assert.deepEqual(messages(b, '2027-01-01', P).map((m) => m.key).filter((k) => k.includes('soon-')), ['out-soon-2027-01-01-today']);
  assert.deepEqual(messages([bk('n', D, '2027-01-01', 'staying')], '2026-12-30', P), []);
});
