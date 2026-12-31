// 首页的数字（纯计算，不碰画面也不碰数据库，方便测试）
import { isLive, roomStatus, dueOf } from './logic.js';

/** 今晚：日期包含今晚的订单占了几间房。waiting = 其中客人还没办理入住的 */
export function tonight(rooms, bookings, today) {
  const covers = bookings.filter((b) => isLive(b) && b.checkIn <= today && today < b.checkOut);
  const taken = rooms.filter((r) => covers.some((b) => b.roomId === r.id));
  const waiting = taken.filter((r) => covers.every((b) => b.roomId !== r.id || b.status === 'booked'));
  return { guests: taken.length, waiting: waiting.length, total: rooms.length, rate: rooms.length ? taken.length / rooms.length : 0 };
}

/** 今天入住、退房是全天的总数，办好了也算；住着、空房、待打扫跟房间牌上的状态一致 */
export function todayNumbers(rooms, bookings, entries, today) {
  const n = { occupied: 0, vacant: 0, cleaning: 0, repair: 0 };
  for (const r of rooms) n[roomStatus(r, bookings, today).status]++;
  return {
    ...n,
    arriving: bookings.filter((b) => isLive(b) && b.checkIn === today).length,
    leaving: bookings.filter((b) => ['staying', 'done'].includes(b.status) && b.checkOut === today).length,
    // 算法跟账本总览的「客人一共还差」一样：还没入住的不算
    owed: bookings.filter((b) => b.status !== 'booked').reduce((s, b) => s + Math.max(0, dueOf(b, entries)), 0),
  };
}
