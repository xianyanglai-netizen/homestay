// 会改动资料的动作都集中在这里：每个动作一次存完，不会只存一半。
import { newId } from './store.js';
import { initialStatus, paidOf, addDays } from './logic.js';

export const actions = (store) => ({
  /** 建立或修改订单；新客人、订金一起存 */
  async saveBooking({ id, roomId, guest, checkIn, checkOut, mode, nights, total, note, deposit, today }) {
    const guestId = guest.id || newId(), bookingId = id || newId(), ops = [];
    if (!guest.id) ops.push({ type: 'guest', id: guestId, data: { name: guest.name.trim(), phone: guest.phone.trim(), friend: mode === 'friend' } });
    const data = { roomId, guestId, checkIn, checkOut, mode, nights, total, note: note.trim() };
    if (!id) data.status = initialStatus(checkIn, checkOut, today);
    ops.push({ type: 'booking', id: bookingId, data });
    if (deposit > 0) ops.push({ type: 'entry', data: { kind: 'in', cat: 'room', amount: deposit, date: checkIn < today ? checkIn : today, bookingId, roomId, note: '' } });
    // 换了房间：已收的钱也跟着算到新房间
    if (id) for (const e of store.list('entry')) if (e.bookingId === id && e.roomId !== roomId) ops.push({ type: 'entry', id: e.id, data: { roomId } });
    await store.save(ops);
    return bookingId;
  },
  pay: (b, amount, date, note = '') => store.save([{ type: 'entry', data: { kind: 'in', cat: 'room', amount, date, bookingId: b.id, roomId: b.roomId, note } }]),
  checkIn: (b) => store.save([{ type: 'booking', id: b.id, data: { status: 'staying' } }]),
  /** 退房：房间变成待打扫；提早走就把后面的日子空出来（价钱不变） */
  checkOut(b, today, payNow) {
    const min = addDays(b.checkIn, 1), end = today < b.checkOut ? (today > min ? today : min) : b.checkOut;
    const ops = [{ type: 'booking', id: b.id, data: { status: 'done', checkOut: end } }];
    if (store.find(b.roomId) && !store.find(b.roomId)._deleted) ops.push({ type: 'room', id: b.roomId, data: { state: 'cleaning' } });
    if (payNow > 0) ops.push({ type: 'entry', data: { kind: 'in', cat: 'room', amount: payNow, date: today, bookingId: b.id, roomId: b.roomId, note: '' } });
    return store.save(ops);
  },
  cancel(b, refund, today) {
    const ops = [{ type: 'booking', id: b.id, data: { status: 'cancelled' } }];
    if (refund > 0) ops.push({ type: 'entry', data: { kind: 'in', cat: 'room', amount: -refund, date: today, bookingId: b.id, roomId: b.roomId, note: '' } });
    return store.save(ops);
  },
  removeBooking: (b) => store.remove([b.id, ...store.list('entry').filter((e) => e.bookingId === b.id).map((e) => e.id)]),
  roomState: (id, state) => store.save([{ type: 'room', id, data: { state } }]),
  paid: (b) => paidOf(b.id, store.list('entry')),
});
