// 示例模式：资料只放在内存里，关掉就没有，不会碰到真正的资料。
import { addDays, addMonths, localYmd, daysInMonth, quote } from './logic.js';

export function memoryDb(initial = []) {
  const rec = new Map(initial.map((r) => [r.id, r])), meta = new Map(), snaps = new Map();
  return {
    allRecords: async () => [...rec.values()], getRecord: async (id) => rec.get(id),
    putRecords: async (l) => { l.forEach((r) => rec.set(r.id, structuredClone(r))); },
    getMeta: async (k) => meta.get(k), setMeta: async (k, v) => { meta.set(k, v); },
    snapshotKeys: async () => [...snaps.keys()].sort((a, b) => a - b), getSnapshot: async (at) => snaps.get(at),
    putSnapshot: async (s, drop = []) => { snaps.set(s.at, structuredClone(s)); drop.forEach((k) => snaps.delete(k)); },
  };
}
export function demoDb(today = localYmd()) {
  const out = []; let n = 0, seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, pick = (a) => a[Math.floor(rnd() * a.length)];
  const add = (type, data, id = `d${++n}`) => { out.push({ id, type, data, createdAt: n, updatedAt: n, by: 'demo', deleted: false, dirty: 0 }); return id; };
  add('settings', { name: '海边小屋（示例）' }, 'settings-main');
  const rooms = [['兰花房', 'large', 180, 220, 150], ['茉莉房', 'large', 180, 220, 150], ['竹房', 'small', 120, 150, 100], ['椰子房', 'small', 110, 140, 90]]
    .map(([name, size, p, w, fr], i) => ({ id: add('room', { name, size, price: p * 100, priceWeekend: w * 100, priceFriend: fr * 100, note: '', state: i === 2 ? 'cleaning' : 'ok' }), size, price: p * 100, priceWeekend: w * 100, priceFriend: fr * 100 }));
  const y = +today.slice(0, 4);
  const hol = { name: '跨年', start: `${y}-12-30`, end: `${y + 1}-01-01`, priceLarge: 28000, priceSmall: 19000 };
  add('holiday', hol);
  const guests = ['陈美玲', '林志强', 'Farid Hassan', '黄淑芬', 'Priya Nair', '李国华', '王秀英', 'David Wong', '张伟明'].map((name, i) => add('guest', { name, phone: `01${i}-555 01${i}${i}`, friend: i === 3, from: pick(['槟城', '吉隆坡', '新加坡', '怡保']), note: '' }));
  const book = (r, g, a, nights, status, paid) => {
    const mode = g === guests[3] ? 'friend' : 'normal', b = addDays(a, nights), q = quote(r, a, b, { mode, holidays: [hol] });
    const id = add('booking', { roomId: r.id, guestId: g, checkIn: a, checkOut: b, mode, nights: q.nights, total: q.total, status, note: '' });
    if (paid) add('entry', { kind: 'in', cat: 'room', amount: Math.round(q.total * paid), date: a < today ? a : today, bookingId: id, roomId: r.id, note: '' });
  };
  rooms.forEach((r, i) => { let d = addDays(today, -170 + i); while (d < addDays(today, -5)) { const k = 1 + Math.floor(rnd() * 3); book(r, pick(guests), d, k, 'done', 1); d = addDays(d, k + 1 + Math.floor(rnd() * 6)); } });
  book(rooms[0], guests[1], addDays(today, -2), 2, 'staying', 0.5);
  book(rooms[2], guests[4], addDays(today, -2), 2, 'done', 1);
  book(rooms[3], guests[3], today, 2, 'booked', 0.5);
  book(rooms[1], guests[7], addDays(today, 2), 3, 'booked', 0.3);
  book(rooms[0], guests[0], addDays(today, 3), 2, 'booked', 0);
  for (let i = -5; i <= 0; i++) { const ym = addMonths(today.slice(0, 7), i), day = (d) => { const x = `${ym}-${String(Math.min(d, daysInMonth(ym))).padStart(2, '0')}`; return x > today ? today : x; };
    for (const [cat, amt, d, note] of [['utilities', 320 + rnd() * 90, 8, '水费和电费'], ['internet', 129, 5, ''], ['cleaning', 180 + rnd() * 120, 20, '床单送洗'], ['supplies', 60 + rnd() * 90, 14, '牙刷、毛巾']]) add('entry', { kind: 'out', cat, amount: Math.round(amt) * 100, date: day(d), note });
    if (i === -3) add('entry', { kind: 'out', cat: 'repair', amount: 145000, date: day(11), note: '修冷气、换水管', roomId: rooms[0].id }); }
  return memoryDb(out);
}
