import test from 'node:test';
import assert from 'node:assert/strict';
import { readTable, parseCsv, makeTemplate, decodeText } from '../js/excel.js';
import { guess, ready, parseDate, dateOrder, parseAmount, readItems, planCats, toEntries, matchCost, totals } from '../js/import.js';
import { toCsv, summarize, COST_CATS, TAX_CAT } from '../js/logic.js';
import { TEXT } from '../js/i18n.js';

const enc = new TextEncoder(), T = '2026-12-31';
const run = (rows, more = {}, entries = []) => { const g = guess(rows), r = readItems(rows, { ...g, today: T, ...more }), plan = planCats(r.items, entries); return { ...g, ...r, plan, out: toEntries(r.items, plan, entries) }; };

test('范本：写出来的 xlsx 自己读得回来，标题全部认得', async () => {
  const [s] = await readTable(makeTemplate('账目 & "表"', [{ title: '日期', width: 14, type: 'date' }, { title: '收支', width: 10, list: ['收入', '支出'] }, { title: '项目', width: 18 }, { title: '金额', width: 12, type: 'money' }, { title: '房间', width: 12 }, { title: '备注', width: 30 }]));
  assert.equal(s.name, '账目 & "表"');
  assert.deepEqual(guess(s.rows), { head: 0, map: { date: 0, kind: 1, cat: 2, amount: 3, room: 4, note: 5 } });
});
test('读不了的文件会说原因', async () => {
  const bad = (b) => readTable(b).then(() => 'ok', (e) => e.message);
  assert.equal(await bad(new Uint8Array([0xd0, 0xcf, 0x11, 0xe0])), 'oldXls');
  assert.equal(await bad(enc.encode('PK\x03\x04 broken')), 'notExcel');
  assert.equal(await bad(enc.encode('<html>')), 'notExcel');
  assert.equal(await bad(new Uint8Array()), 'emptyFile');
  assert.equal(await bad(enc.encode('\n , \n')), 'emptyFile');
});
test('CSV：引号、换行、分号、中文 Excel 的编码', () => {
  assert.deepEqual(parseCsv('\ufeffa,"b,""c""\nd"\r\n1,\'-5'), [['a', 'b,"c"\nd'], ['1', '-5']]);
  assert.deepEqual(parseCsv('日期;金额\n1/2/2026;"1,5"'), [['日期', '金额'], ['1/2/2026', '1,5']]);
  assert.equal(decodeText(new Uint8Array([0xc8, 0xd5, 0xc6, 0xda])), '日期');
});
test('日期：各种写法，看不懂的不猜', () => {
  for (const s of ['2026-12-05', '2026/12/5', '2026年12月5日', '5/12/2026', '05-12-26', '5 Dec 2026', '5-Dec-26', 'December 5, 2026', '2026-12-05 10:30', '５/１２/２０２６']) assert.equal(parseDate(s), '2026-12-05', s);
  assert.equal(parseDate('12/5/2026', 'mdy'), '2026-12-05');
  assert.equal(parseDate(46361), '2026-12-05');
  for (const s of ['31/2/2026', '12月5日', '5/12', 'abc', '', 12, '5 Foo 2026']) assert.equal(parseDate(s), null, String(s));
  assert.deepEqual(dateOrder(['3/4/2026', '25/4/2026']), { order: 'dmy', unsure: false });
  assert.deepEqual(dateOrder(['3/4/2026', '4/25/2026']), { order: 'mdy', unsure: false });
  assert.deepEqual(dateOrder(['3/4/2026']), { order: 'dmy', unsure: true });
  assert.deepEqual(dateOrder(['2026-04-03']), { order: 'dmy', unsure: false });
});
test('金额：RM、逗号、括号、小数', () => {
  assert.deepEqual(['RM 1,234.50', 89.9, '(120)', '-120', '1200元', '', '-', '.5'].map(parseAmount), [123450, 8990, -12000, -12000, 120000, null, null, 50]);
  assert.ok(Number.isNaN(parseAmount('约100')));
});
test('收入、支出分两栏：上面有大标题，下面有合计，日期只写一次', () => {
  const rows = [['2026 年民宿账'], [], ['日期', '说明', '收入 (RM)', '支出 (RM)', '付款方式', '余额'], ['2026-12-01', '兰花房 两晚', 360, '', '现金', 360], ['', 'TNB 电费', '', 210.5, '转账', 149.5], ['2026-12-03', '', '', '', '', ''], ['合计', '', 360, 210.5, '', '']];
  const r = run(rows, { merges: [{ c: 0, from: 3, to: 4 }] });
  assert.equal(r.head, 2); assert.deepEqual(r.map, { date: 0, note: 1, income: 2, cost: 3 });
  assert.deepEqual(r.out.map((x) => x.data), [{ kind: 'in', cat: 'room', amount: 36000, date: '2026-12-01', note: '兰花房 两晚' }, { kind: 'out', cat: 'utilities', amount: 21050, date: '2026-12-01', note: 'TNB 电费' }]);
  assert.deepEqual(r.skipped.map((x) => [x.row, x.why]), [[6, 'noAmount'], [7, 'total']]);
  assert.deepEqual(run(rows).skipped.map((x) => x.why), ['noDate', 'noAmount', 'total']);
});
test('英文支出表：只有一栏金额，类别归好', () => {
  const r = run([['Payment Date', 'Expense Category', 'Amount', 'Receipt No', 'Remarks'], ['5/12/2026', 'Water and Electricity Bills', '310.20', 'A1', ''], ['6/12/2026', 'Staff Salaries', '1,500', 'A2', 'Dec'], ['7/12/2026', 'Pool', '80', 'A3', ''], ['7/12/2026', 'Pool', '-80', 'A4', '']]);
  assert.deepEqual(r.map, { date: 0, cat: 1, amount: 2, note: 4 });
  assert.deepEqual(r.out.map((x) => [x.data.cat, x.data.amount]), [['utilities', 31020], ['wages', 150000], ['x:Pool', 8000]]);
  assert.deepEqual(r.skipped.map((x) => [x.row, x.why]), [[5, 'negative']]);
});
test('没有标题也认得日期和金额；正负号分收支', () => {
  const r = run([['1/12/2026', '房费', 200], ['2/12/2026', '电费', -50]], { sign: 'signed' });
  assert.equal(r.head, -1); assert.ok(ready(r.map));
  assert.deepEqual(r.items.map((x) => [x.kind, x.amount]), [['in', 20000], ['out', 5000]]);
});
test('类别：你写的五种都归对，杂乱的名称不会变出一堆新种类', () => {
  assert.deepEqual(['水电费', '清洁费', '维修费', '日常用品采购', '员工工资', '清洁用品'].map((n) => matchCost(n, []).cat), ['utilities', 'cleaning', 'repair', 'supplies', 'wages', 'cleaning']);
  const rows = [['日期', '项目', '支出'], ...Array.from({ length: 12 }, (_, i) => ['2026-12-01', `东西${i}号`, 10])], r = run(rows);
  assert.ok(r.out.every((x) => x.data.cat === 'other')); assert.equal(r.out[3].data.note, '东西3号');
  assert.equal(run([['日期', '项目', '支出'], ['2026-12-01', '宠物', 10]], {}, [{ kind: 'out', cat: 'x:宠物', date: T, amount: 5 }]).out[0].data.cat, 'x:宠物');
});
test('app 自己导出的 CSV 导回来：总数一样，而且全部认出是重复', () => {
  const e = [{ kind: 'in', cat: 'room', amount: 36000, date: '2026-12-01', roomId: 'r1', note: '' }, { kind: 'in', cat: 'room', amount: -5000, date: '2026-12-02', roomId: 'r1', note: '' }, { kind: 'out', cat: 'x:宠物', amount: 1250, date: '2026-12-03', note: '-买粮' }, { kind: 'out', cat: 'tax', amount: 9900, date: '2026-12-04', note: '' }];
  const csv = toCsv([['报表', '2026-12'], [], ['收入', ''], ['总收入', 310], [], ['日期', '收支', '项目', '房间', '金额 (RM)', '备注'], ['2026-12-01', '收入', '房费 林志强', '兰花房', 360, ''], ['2026-12-02', '收入', '退款', '兰花房', -50, ''], ['2026-12-03', '支出', '宠物', '', -12.5, '-买粮'], ['2026-12-04', '支出', '所得税', '', -99, '']]);
  const rooms = [{ id: 'r1', name: '兰花房' }], r = run(parseCsv(csv), { rooms }, e);
  assert.equal(r.skipped.length, 0); assert.ok(r.out.every((x) => x.dup));
  const a = summarize(e, '2026'), b = summarize(r.out.map((x) => x.data), '2026');
  assert.deepEqual([b.income, b.cost, b.tax, b.byRoom], [a.income, a.cost, a.tax, a.byRoom]);
  assert.equal(r.out[2].data.note, '-买粮');
  assert.deepEqual(totals(r.out), { income: 31000, cost: 11150, from: '2026-12-01', to: '2026-12-04' });
});
test('重复：账本里有一笔，表里有两笔一样的，只标一笔', () => {
  const r = run([['日期', '项目', '支出'], ['2026-12-01', '水电', 10], ['2026-12-01', '水电', 10]], {}, [{ kind: 'out', cat: 'utilities', amount: 1000, date: '2026-12-01' }]);
  assert.deepEqual(r.out.map((x) => x.dup), [true, false]);
});
test('范本：中英文种类都放得进下拉选项；房间太多或名字有逗号也不会弄坏文件', () => {
  for (const l of [0, 1]) { const names = ['room', 'otherIncome', ...COST_CATS, TAX_CAT].map((c) => TEXT['c_' + c][l]); assert.ok(names.join(',').length <= 255 && names.every((n) => !/[,"]/.test(n)), names.join()); }
  const xml = (list) => new TextDecoder().decode(makeTemplate('a', [{ title: 'x', width: 9, list }]));
  assert.match(xml(['A,"1"', 'B&B']), /<formula1>"A  1,B&amp;B"<\/formula1>/);
  assert.doesNotMatch(xml(Array(60).fill('很长的房间名字')), /dataValidation/);
  assert.doesNotMatch(xml([]), /dataValidation/);
});
