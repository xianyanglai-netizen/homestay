// 日历的计算：月历格子、每天谁住、日程（纯计算，方便测试）
import { addDays, diffDays, daysInMonth, weekday, isLive } from './logic.js';

export const monthStart = (ym) => `${ym}-01`;
export const monthEnd = (ym) => `${ym}-${String(daysInMonth(ym)).padStart(2, '0')}`;

/** 一个月排成一周一周，星期日开头；不是这个月的位置是 null */
export function monthWeeks(ym) {
  const first = monthStart(ym), cells = Array(weekday(first)).fill(null);
  for (let i = 0; i < daysInMonth(ym); i++) cells.push(addDays(first, i));
  while (cells.length % 7) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
}
/** 那一晚住在这间房的订单（退房那天晚上不算）。订重复时会有两张 */
export const staysOn = (bookings, roomId, d) => bookings.filter((b) => isLive(b) && b.roomId === roomId && b.checkIn <= d && d < b.checkOut);
export const takenOn = (rooms, bookings, d) => rooms.filter((r) => staysOn(bookings, r.id, d).length).length;

/** 一间房在这一周的长条。from、to 是格子编号（1 开始，to 不含）；start、end = 是不是真的从这里开始、到这里结束 */
export function weekBars(week, bookings, roomId) {
  const days = week.filter(Boolean), first = days[0], end = addDays(days.at(-1), 1);
  return bookings.filter((b) => isLive(b) && b.roomId === roomId && b.checkIn < end && b.checkOut > first).map((b) => {
    const a = b.checkIn > first ? b.checkIn : first, z = b.checkOut < end ? b.checkOut : end, from = week.indexOf(a) + 1;
    return { b, from, to: from + diffDays(a, z), start: a === b.checkIn, end: z === b.checkOut };
  });
}
/** 日程：from 到 to（都包含）每天的退房、入住和节日。没事的日子不列，keep 那天（今天）一定列 */
export function agenda(bookings, holidays, from, to, keep) {
  const live = bookings.filter(isLive), out = [];
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const x = { date: d, holidays: holidays.filter((h) => h.start <= d && d <= h.end), leaving: live.filter((b) => b.checkOut === d), arriving: live.filter((b) => b.checkIn === d) };
    if (d === keep || x.holidays.length || x.leaving.length || x.arriving.length) out.push(x);
  }
  return out;
}
