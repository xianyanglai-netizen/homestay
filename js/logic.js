// 纯计算：日期、价格、订单、账目。这里不碰画面也不碰数据库，方便测试。
// 所有金额都用「仙」(整数) 计算，避免小数误差。

// ── 日期（一律用 'YYYY-MM-DD' 字符串）────────────────────────
const DAY = 86400000;
const toUtc = (s) => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); };
const fromUtc = (ms) => new Date(ms).toISOString().slice(0, 10);
export const isYmd = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(toUtc(s)) && fromUtc(toUtc(s)) === s;
export const addDays = (s, n) => fromUtc(toUtc(s) + n * DAY);
export const diffDays = (a, b) => Math.round((toUtc(b) - toUtc(a)) / DAY);
export const weekday = (s) => new Date(toUtc(s)).getUTCDay(); // 0 = 星期日
export const localYmd = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const addMonths = (ym, n) => {
  const [y, m] = ym.split('-').map(Number);
  const t = y * 12 + (m - 1) + n;
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`;
};
export const daysInMonth = (ym) => { const [y, m] = ym.split('-').map(Number); return new Date(Date.UTC(y, m, 0)).getUTCDate(); };
export const nightsOf = (checkIn, checkOut) => {
  const out = [];
  for (let d = checkIn; d < checkOut; d = addDays(d, 1)) out.push(d);
  return out;
};

// ── 金额 ──────────────────────────────────────────────────
export function parseMoney(text) {
  if (typeof text === 'number') return Math.round(text * 100);
  const s = String(text ?? '')
    .replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/[．。]/g, '.').replace(/[，,\s]/g, '').replace(/^RM/i, '');
  if (s === '') return null;
  if (!/^\d+(\.\d*)?$|^\.\d+$/.test(s)) return NaN;
  return Math.round(parseFloat(s) * 100);
}
export function formatMoney(sen, symbol = 'RM', always2 = false) {
  const neg = sen < 0;
  const abs = Math.abs(Math.round(sen));
  const whole = Math.floor(abs / 100).toString().replace(/\B(?=(\d{3})+$)/g, ',');
  const cents = String(abs % 100).padStart(2, '0');
  const num = always2 || cents !== '00' ? `${whole}.${cents}` : whole;
  return `${neg ? '−' : ''}${symbol} ${num}`;
}
export const moneyInput = (sen) => (sen == null ? '' : sen % 100 ? (sen / 100).toFixed(2) : String(sen / 100));

// ── 房价 ──────────────────────────────────────────────────
export const DEFAULT_WEEKEND = [5, 6]; // 星期五、星期六晚上

/** 某一晚的价钱。节日价 > 周末价 > 平日价；好友价不分日子。 */
export function nightPrice(room, date, { mode = 'normal', holidays = [], weekend = DEFAULT_WEEKEND } = {}) {
  if (mode === 'friend' && room.priceFriend != null) return { price: room.priceFriend, reason: 'friend' };
  const hits = holidays.filter((h) => h.start <= date && date <= h.end);
  // 两段节日重叠时，用比较短（比较具体）的那一段
  hits.sort((a, b) => diffDays(a.start, a.end) - diffDays(b.start, b.end));
  for (const h of hits) {
    const p = room.size === 'large' ? h.priceLarge : h.priceSmall;
    if (p != null) return { price: p, reason: 'holiday', name: h.name };
  }
  if (weekend.includes(weekday(date)) && room.priceWeekend != null) return { price: room.priceWeekend, reason: 'weekend' };
  return { price: room.price ?? 0, reason: 'normal' };
}
export function quote(room, checkIn, checkOut, opts) {
  const nights = nightsOf(checkIn, checkOut).map((date) => ({ date, ...nightPrice(room, date, opts) }));
  return { nights, total: nights.reduce((s, n) => s + n.price, 0) };
}

// ── 订单 ──────────────────────────────────────────────────
export const isLive = (b) => b.status !== 'cancelled';
export const overlaps = (a, b) => a.checkIn < b.checkOut && b.checkIn < a.checkOut;
export const clashOf = (bookings, roomId, checkIn, checkOut, exceptId) =>
  bookings.find((b) => b.id !== exceptId && b.roomId === roomId && isLive(b) && overlaps(b, { checkIn, checkOut }));
export function allClashes(bookings) {
  const out = [], byRoom = {};
  for (const b of bookings) if (isLive(b)) (byRoom[b.roomId] ||= []).push(b);
  for (const list of Object.values(byRoom)) {
    list.sort((a, b) => (a.checkIn < b.checkIn ? -1 : 1));
    for (let i = 0; i < list.length; i++)
      for (let j = i + 1; j < list.length && list[j].checkIn < list[i].checkOut; j++) out.push([list[i], list[j]]);
  }
  return out;
}
export const initialStatus = (checkIn, checkOut, today) =>
  checkOut <= today ? 'done' : checkIn < today ? 'staying' : 'booked';

export const paidOf = (bookingId, entries) =>
  entries.reduce((s, e) => (e.bookingId === bookingId && e.kind === 'in' ? s + e.amount : s), 0);
export const dueOf = (booking, entries) => (isLive(booking) ? booking.total - paidOf(booking.id, entries) : 0);

/** 房间现在的状态：repair 维修 / occupied 有客 / cleaning 待打扫 / vacant 空房 */
export function roomStatus(room, bookings, today) {
  const mine = bookings.filter((b) => b.roomId === room.id);
  const staying = mine.find((b) => b.status === 'staying');
  const arriving = mine.find((b) => b.status === 'booked' && b.checkIn <= today && b.checkOut > today);
  const next = mine.filter((b) => b.status === 'booked' && b.checkOut > today)
    .sort((a, b) => (a.checkIn < b.checkIn ? -1 : 1))[0];
  let status = 'vacant';
  if (staying) status = 'occupied';
  else if (room.state === 'repair') status = 'repair';
  else if (room.state === 'cleaning') status = 'cleaning';
  return { status, staying, arriving, next };
}

// ── 账目 ──────────────────────────────────────────────────
export const COST_CATS = ['utilities', 'cleaning', 'supplies', 'repair', 'internet', 'furniture', 'wages', 'platform', 'rent', 'insurance', 'other'];
export const TAX_CAT = 'tax'; // 已缴的税，不算进经营成本

/** 汇总某段时间（period 可以是 '2026' 或 '2026-12'），按实际收钱、付钱的日期算。 */
export function summarize(entries, period) {
  const r = { income: 0, roomIncome: 0, otherIncome: 0, refunds: 0, cost: 0, tax: 0, profit: 0, byCat: {}, byRoom: {}, count: 0 };
  for (const e of entries) {
    if (!e.date?.startsWith(period)) continue;
    r.count++;
    if (e.kind === 'in') {
      r.income += e.amount;
      if (e.cat === 'room') {
        r.roomIncome += e.amount;
        const k = e.roomId || '';
        r.byRoom[k] = (r.byRoom[k] || 0) + e.amount;
      } else r.otherIncome += e.amount;
      if (e.amount < 0) r.refunds += e.amount;
    } else if (e.cat === TAX_CAT) r.tax += e.amount;
    else {
      r.cost += e.amount;
      r.byCat[e.cat] = (r.byCat[e.cat] || 0) + e.amount;
    }
  }
  r.profit = r.income - r.cost;
  return r;
}
/** 入住率：这个月已经过去的日子里，有客人的房晚 ÷ 全部房晚 */
export function occupancy(rooms, bookings, ym, today) {
  const first = `${ym}-01`;
  const monthEnd = addDays(first, daysInMonth(ym));
  const end = monthEnd <= today ? monthEnd : addDays(today, 1);
  if (first >= end || !rooms.length) return null;
  const ids = new Set(rooms.map((r) => r.id));
  let sold = 0;
  for (const b of bookings) {
    if (!isLive(b) || !ids.has(b.roomId)) continue;
    const a = b.checkIn > first ? b.checkIn : first;
    const z = b.checkOut < end ? b.checkOut : end;
    if (a < z) sold += diffDays(a, z);
  }
  const total = rooms.length * diffDays(first, end);
  return { sold, total, rate: Math.min(1, sold / total) };
}
export const trend = (entries, ym, n = 6) =>
  Array.from({ length: n }, (_, i) => { const m = addMonths(ym, i - n + 1); return { ym: m, ...summarize(entries, m) }; });

// ── 导出 ──────────────────────────────────────────────────
/** CSV：加 BOM 让 Excel 认得中文；开头是 = + - @ 的文字加单引号，防止被当成公式 */
export function toCsv(rows) {
  const cell = (v) => {
    if (typeof v === 'number') return String(v);
    let s = String(v ?? '');
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return '\ufeff' + rows.map((r) => r.map(cell).join(',')).join('\r\n');
}

// ── 备份文件 ───────────────────────────────────────────────
export const TYPES = ['room', 'guest', 'booking', 'entry', 'holiday', 'settings'];
export const makeBackup = (records) => ({
  app: 'homestay', version: 1, exportedAt: new Date().toISOString(),
  records: records.map(({ dirty, ...r }) => r),
});
export function readBackup(text) {
  let j;
  try { j = JSON.parse(text); } catch { throw new Error('notBackup'); }
  if (j?.app !== 'homestay' || !Array.isArray(j.records)) throw new Error('notBackup');
  if (j.version > 1) throw new Error('newerBackup');
  const ok = j.records.every((r) => r && typeof r.id === 'string' && r.id && TYPES.includes(r.type)
    && r.data && typeof r.data === 'object' && !Array.isArray(r.data) && Number.isFinite(r.updatedAt));
  if (!ok) throw new Error('damagedBackup');
  return j;
}
