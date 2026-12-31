// 入住和退房提醒：什么时候该提醒（纯计算），以及怎么弹出系统通知
import { addDays } from './logic.js';

// 要不要弹、提早多久：每台设备自己决定
// push：这台设备已经登记好，app 关掉也会由 Cloudflare 的小程序提醒（js/push.js）
export const REMIND_DEFAULT = { remind: 'off', lead: '60', push: 'off' };
/** 几点入住、几点退房：全家共用，存在民宿资料里。还没设过就用常见的时间 */
export const homeTimes = (settings) => ({ inTime: settings?.inTime || '15:00', outTime: settings?.outTime || '12:00' });
export const REMIND_DAYS = 7;
const mins = (hm) => { const [h, m] = hm.split(':').map(Number); return h * 60 + m; };

/** 从明天起 7 天内的入住和退房，早的排前面（今天的已经在「今天要做的事」） */
export function upcoming(bookings, today, { inTime, outTime }) {
  const end = addDays(today, REMIND_DAYS), near = (d) => d > today && d <= end, out = [];
  for (const b of bookings) {
    if (b.status === 'booked' && near(b.checkIn)) out.push({ kind: 'in', date: b.checkIn, time: inTime, b });
    if (['booked', 'staying'].includes(b.status) && near(b.checkOut)) out.push({ kind: 'out', date: b.checkOut, time: outTime, b });
  }
  const key = (x) => x.date + x.time;
  return out.sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0));
}

/** 铃铛里的消息：迟了的、今天的和明天的，还没办好才算。
    key 带着日期和阶段，所以「明天」看过了，到了当天或迟了，会再当成新的一条 */
export function messages(bookings, today, { inTime, outTime }) {
  const last = addDays(today, 1), out = [];
  const add = (kind, date, time, b) => {
    if (date > last) return;
    const stage = date < today ? 'late' : date === today ? 'today' : 'soon';
    out.push({ kind, date, time, stage, b, key: `${kind}-${b.id}-${date}-${stage}` });
  };
  for (const b of bookings) {
    if (b.status === 'booked') add('in', b.checkIn, inTime, b);
    if (b.status === 'staying') add('out', b.checkOut, outTime, b);
  }
  const at = (x) => x.date + x.time;
  return out.sort((a, b) => (at(a) < at(b) ? -1 : at(a) > at(b) ? 1 : 0));
}

/** 现在该提醒的：今天的、时间到了、还没办好、也还没提醒过。now = 从半夜算起的分钟 */
export function dueNow(bookings, today, now, { inTime, outTime, lead }, done = []) {
  const reached = (time) => now >= Math.max(0, mins(time) - Number(lead));
  return bookings.flatMap((b) => {
    if (b.status === 'booked' && b.checkIn === today && reached(inTime)) return [{ kind: 'in', time: inTime, b, key: `in-${b.id}` }];
    if (b.status === 'staying' && b.checkOut === today && reached(outTime)) return [{ kind: 'out', time: outTime, b, key: `out-${b.id}` }];
    return [];
  }).filter((x) => !done.includes(x.key));
}

// ── 系统通知 ──
/** unsupported 不支持 / default 还没问过 / granted 允许 / denied 被挡住 */
export const notifyState = () => ('Notification' in globalThis ? Notification.permission : 'unsupported');
export async function notify(title, body, hash, onOpen) {
  const opt = { body, icon: 'icons/ts-192.png', tag: 'homestay-' + hash, data: { hash } };
  // 手机一定要通过 service worker；示例模式和还没装好时才直接弹
  const reg = await navigator.serviceWorker?.getRegistration?.().catch(() => null);
  if (reg?.active) return reg.showNotification(title, opt);
  const n = new Notification(title, opt);
  n.onclick = () => { focus(); onOpen(hash); n.close(); };
}
