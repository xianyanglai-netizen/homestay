// 把 Excel 的表变成账目：认栏位、认日期和金额、归类、找重复（纯计算，方便测试）
import { isYmd, TAX_CAT } from './logic.js';
import { makeCat, isCustom } from './cats.js';
import { TEXT } from './i18n.js';
import { serialToYmd } from './excel.js';

export const FIELDS = ['date', 'income', 'cost', 'amount', 'kind', 'cat', 'room', 'note'];
export const MAX_ITEMS = 5000;
const wide = (s) => String(s ?? '').replace(/[！-～]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/\u3000/g, ' ');
const norm = (s) => wide(s).toLowerCase().replace(/\([^)]*\)|（[^）]*）/g, '').replace(/[\s:：*/_.\-]/g, '');

// 顺序有意义：「支出类别」是类别不是支出，「支出金额」是支出不是金额
const HEAD = [
  ['', /方式|余额|结余|净|单号|编号|收据|balance|profit|method|receipt|invoice|^no$|^#$/],
  ['date', /日期|日子|^时间$|^date|date$|^day$/], ['cat', /类别|种类|分类|科目|名目|用途|项目|categor|^item|expensetype|costtype/],
  ['kind', /^类型$|收支|收入或支出|^type$|incomeorexpense|^incomeexpense$|^in\s?out$/], ['note', /备注|说明|摘要|内容|详情|描述|note|remark|descri|detail|memo|particular/],
  ['room', /房间|房号|^房$|^room/], ['income', /收入|进账|入账|收款|income|revenue|credit|sales|^received$|^in$/], ['cost', /支出|开销|花费|付款|费用|expense|cost|debit|spent|^paid$|^out$/],
  ['amount', /金额|数额|总额|总价|价钱|^rm$|^myr$|amount|total|price|^sum$/],
];
const fieldOf = (v) => { if (typeof v !== 'string' || isYmd(v)) return ''; const s = norm(v); return (s && s.length < 30 && HEAD.find(([, re]) => re.test(s))?.[0]) || ''; };
const IN = /^(收|进|入|in|revenue|credit|sales|\+)/i, OUT = /^(支|付|花|出|out|expens|cost|debit|spen|paid|pay|-)/i;

/** 找标题在哪一行，每一栏是什么。没有标题就看内容猜。map: { date: 0, amount: 3, … }；head = -1 表示没有标题 */
export function guess(rows) {
  let head = -1, map = {}, best = 0;
  rows.slice(0, 60).forEach((r, i) => {
    const m = {}; r.forEach((v, c) => { const k = fieldOf(v); if (k && m[k] == null) m[k] = c; });
    const score = Object.keys(m).length + (m.date != null ? 1 : 0);
    if (score > best && Object.keys(m).length >= 2) { best = score; head = i; map = m; }
  });
  const body = rows.slice(head + 1, head + 201), width = Math.max(0, ...rows.slice(0, 200).map((r) => r.length)), col = (c) => body.map((r) => r[c] ?? '').filter((v) => v !== '');
  const used = () => Object.values(map), share = (c, ok) => { const l = col(c); return l.length ? l.filter(ok).length / l.length : 0; };
  const free = (ok) => Array.from({ length: width }, (_, c) => c).find((c) => !used().includes(c) && share(c, ok) > 0.6);
  if (map.date == null) { const c = free((v) => typeof v === 'string' && !!parseDate(v)); if (c != null) map.date = c; }
  if (map.amount == null && map.income == null && map.cost == null) { const c = free((v) => parseAmount(v) > 0 || parseAmount(v) < 0); if (c != null) map.amount = c; }
  // 「类型」里面写的其实是水电、维修，那就是类别
  if (map.kind != null && map.cat == null && share(map.kind, (v) => IN.test(norm(v)) || OUT.test(norm(v))) < 0.5) { map.cat = map.kind; delete map.kind; }
  if (map.income != null || map.cost != null) delete map.amount;
  return { head, map };
}
export const ready = (map) => map.date != null && [map.amount, map.income, map.cost].some((c) => c != null);

// ── 日期 ──
const MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const ymd = (y, m, d) => { const s = `${+y < 100 ? 2000 + +y : +y}-${String(+m).padStart(2, '0')}-${String(+d).padStart(2, '0')}`; return isYmd(s) ? s : null; };
const SHORT = /^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4}|\d{2})(?!\d)/;
export function parseDate(v, order = 'dmy') {
  if (typeof v === 'number') return v >= 36526 && v < 73051 ? serialToYmd(v) : null; // 2000 年到 2099 年
  const s = wide(v).trim(); let m;
  if ((m = s.match(/^(\d{4})\s*[年/.\-]\s*(\d{1,2})\s*[月/.\-]\s*(\d{1,2})(?!\d)/))) return ymd(m[1], m[2], m[3]);
  if ((m = s.match(SHORT))) return order === 'mdy' ? ymd(m[3], m[1], m[2]) : ymd(m[3], m[2], m[1]);
  if ((m = s.match(/^(\d{1,2})[\s\-/]*([a-z]{3})[a-z]*[\s\-/,.]*(\d{4}|\d{2})(?!\d)/i))) return ymd(m[3], MON.indexOf(m[2].toLowerCase()) + 1, m[1]);
  if ((m = s.match(/^([a-z]{3})[a-z]*[\s.]*(\d{1,2})[\s,]+(\d{4})(?!\d)/i))) return ymd(m[3], MON.indexOf(m[1].toLowerCase()) + 1, m[2]);
  return null;
}
/** 3/4/2026 是 4 月 3 日还是 3 月 4 日？有大过 12 的就知道；看不出来就先当「日/月」并请人确认 */
export function dateOrder(values) {
  let short = 0, dmy = 0, mdy = 0;
  for (const v of values) { const m = typeof v === 'string' && wide(v).trim().match(SHORT); if (m) { short++; if (+m[1] > 12) dmy++; if (+m[2] > 12) mdy++; } }
  return { order: mdy > dmy ? 'mdy' : 'dmy', unsure: short > 0 && !dmy === !mdy };
}
// ── 金额 ──
/** 变成仙。空白是 null，看不懂是 NaN；(120) 和 -120 是负数 */
export function parseAmount(v) {
  if (typeof v === 'number') return Math.round(v * 100);
  let s = wide(v).replace(/[\s,，]/g, '').replace(/−|–/g, '-').replace(/RM|MYR|[$¥￥]/gi, '').replace(/元$/, '');
  if (s === '' || s === '-') return null;
  const neg = /^\(.+\)$/.test(s) || s[0] === '-'; s = s.replace(/^\(|\)$/g, '').replace(/^[+-]/, '');
  if (!/^(\d+(\.\d*)?|\.\d+)$/.test(s)) return NaN;
  return Math.round(parseFloat(s) * 100) * (neg ? -1 : 1);
}

// ── 种类 ──
const WORDS = [
  [TAX_CAT, /所得税|income tax/], ['insurance', /保险|门牌税|地税|insurance|assessment|quit rent/], ['platform', /平台|佣金|广告|commission|airbnb|booking\.com|agoda|advert|marketing/],
  ['utilities', /水电|水费|电费|煤气|water|electric|utilit|\btnb\b|syabas/], ['cleaning', /清洁|洗衣|打扫|床单|laundry|clean|housekeeping/], ['repair', /维修|修理|保养|repair|mainten/],
  ['internet', /网络|网费|宽频|宽带|电视|internet|wi-?fi|broadband|astro|unifi/], ['furniture', /家具|家电|电器|furniture|appliance/], ['wages', /工资|薪|人工|员工|salar|wage|staff/],
  ['rent', /租金|房租|贷款|房贷|\brent\b|loan|mortgage/], ['supplies', /日用|日常用品|用品|采购|suppl|toiletr|grocer/], ['other', /^(其他|其它|杂费|杂项|others?|misc.*)$/],
];
const FILL = /费用|费|用|支出|开销|和|与|及|、|\b(fees?|bills?|expenses?|costs?|charges?|and|the)\b|[&,/\s]/gi;
const label = (cat, s) => !isCustom(cat) && TEXT['c_' + cat].some((x) => x.toLowerCase() === s);
/** 表里写的支出名称 → app 的种类。sure = 是同一个意思，不必再把原文写进备注 */
export function matchCost(name, entries) {
  const s = wide(name).trim().toLowerCase(); if (!s) return null;
  const made = makeCat(name, entries), known = entries.some((e) => e.cat === made);
  if (made && (!isCustom(made) || known)) return { cat: made, sure: true };
  const hit = WORDS.find(([, re]) => re.test(s));
  return hit ? { cat: hit[0], sure: !s.replace(hit[1], '').replace(FILL, '') } : null;
}
export function matchIncome(name) {
  const s = wide(name).trim().toLowerCase();
  if (!s || /房|住|租|订金|退款|room|stay|rent|book|guest|accommodation|refund/.test(s)) return { cat: 'room', sure: !s || label('room', s) || /^(房租|住宿费?|退款|room( rental| rent)?)$/.test(s) };
  return { cat: 'otherIncome', sure: label('otherIncome', s) };
}

/**
 * 读出每一笔。opt: { head, map, merges, order, sign: 'out'|'in'|'signed', rooms, today }
 * items: { row, kind, date, amount, name, note, roomId }；skipped: { row, why, text }。row 是 Excel 里的行号
 */
export function readItems(rows, { head, map, merges = [], order = 'dmy', sign = 'out', rooms = [], today }) {
  const items = [], skipped = [], lastYear = +today.slice(0, 4) + 1, room = new Map(rooms.map((r) => [norm(r.name), r.id]));
  const dates = new Map(); // 合并的日期格子：下面几行也算同一天
  for (const m of merges) if (m.c === map.date) for (let i = m.from + 1; i <= m.to; i++) dates.set(i, rows[m.from]?.[m.c]);
  rows.forEach((r, i) => {
    if (i <= head || !r.some((v) => v !== '')) return;
    const get = (k) => (map[k] == null ? '' : r[map[k]] ?? ''), txt = (k) => String(get(k)).trim();
    const skip = (why) => skipped.push({ row: i + 1, why, text: r.filter((v) => v !== '').slice(0, 4).join('　').slice(0, 60) });
    const rawDate = get('date') === '' ? dates.get(i) ?? '' : get('date'), date = parseDate(rawDate, order);
    if (!date && r.some((v) => /^(合计|总计|小计|总额|总共|共计|grand ?total|sub ?total|total|sum)/i.test(wide(v).trim()))) return skip('total');
    if (!date) return skip(rawDate === '' ? 'noDate' : 'badDate');
    if (date < '2000' || +date.slice(0, 4) > lastYear) return skip('badDate');
    const found = [];
    if (map.income != null || map.cost != null) {
      for (const kind of ['in', 'out']) { const m = parseAmount(get(kind === 'in' ? 'income' : 'cost')); if (m) found.push([kind, m]); else if (Number.isNaN(m)) return skip('badAmount'); }
    } else {
      const m = parseAmount(get('amount')); if (Number.isNaN(m)) return skip('badAmount');
      let kind = sign;
      if (map.kind != null) { const k = norm(get('kind')) || String(get('kind')).trim(); kind = IN.test(k) ? 'in' : OUT.test(k) ? 'out' : ''; if (m && !kind) return skip('badKind'); }
      if (m) found.push(kind === 'signed' ? [m < 0 ? 'out' : 'in', Math.abs(m)] : [kind, kind === 'out' && map.kind != null ? Math.abs(m) : m]);
    }
    if (!found.length) return skip('noAmount');
    if (found.some(([k, m]) => k === 'out' && m < 0)) return skip('negative');
    const rn = txt('room'), roomId = room.get(norm(rn));
    for (const [kind, amount] of found) items.push({ row: i + 1, kind, date, amount, name: txt('cat'), note: txt('note'), roomId, roomName: roomId ? '' : rn });
  });
  return { items, skipped };
}
export const nameKey = (x) => `${x.kind}:${x.name.toLowerCase()}`;

/** 每个不同的名称先归到哪一类：[{ key, kind, name, n, cat, sure }]。cat 是 'x:…' 表示新的自定义种类 */
export function planCats(items, entries) {
  const m = new Map();
  for (const x of items) { if (!x.name) continue; const k = nameKey(x); if (m.has(k)) m.get(k).n++; else m.set(k, { key: k, kind: x.kind, name: x.name, n: 1, ...(x.kind === 'in' ? matchIncome(x.name) : matchCost(x.name, entries)) }); }
  const list = [...m.values()], unknown = list.filter((x) => !x.cat);
  // 名称太多太杂（每行都不同）时不要变出一堆新种类，先放「其他」，原文留在备注
  for (const x of unknown) Object.assign(x, unknown.length <= 8 && x.name.length <= 20 ? { cat: makeCat(x.name, entries), sure: true } : { cat: 'other', sure: false });
  return list;
}
/** 变成可以保存的账目。plan 是 planCats 的结果（可能被人改过） */
export function toEntries(items, plan, entries) {
  const by = new Map(plan.map((p) => [p.key, p]));
  const out = items.map((x) => {
    const p = by.get(nameKey(x)), cat = p?.cat || (x.kind === 'in' ? 'room' : matchCost(x.note, entries)?.cat || 'other');
    const note = [p && !p.sure && x.name, x.roomName, x.note].filter((s, i, a) => s && a.indexOf(s) === i).join('，').slice(0, 500);
    return { row: x.row, data: { kind: x.kind, cat, amount: x.amount, date: x.date, note, ...(x.roomId && { roomId: x.roomId }) } };
  });
  // 同一天、同种类、同金额已经在账本里的，可能是重复。账本里有几笔就标几笔
  const key = (e) => [e.date, e.kind, e.cat, e.amount].join('|'), have = new Map();
  for (const e of entries) have.set(key(e), (have.get(key(e)) || 0) + 1);
  for (const x of out) { const k = key(x.data), n = have.get(k) || 0; x.dup = n > 0; if (n) have.set(k, n - 1); }
  return out;
}
export const totals = (list) => list.reduce((s, { data: d }) => { if (d.kind === 'in') s.income += d.amount; else s.cost += d.amount; if (!s.from || d.date < s.from) s.from = d.date; if (!s.to || d.date > s.to) s.to = d.date; return s; }, { income: 0, cost: 0, from: '', to: '' });
