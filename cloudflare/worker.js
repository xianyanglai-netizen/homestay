// 不开 app 也会弹的通知：这个小程序放在 Cloudflare，每 5 分钟看一次云端的订单，
// 到时间就把通知发给打开了提醒的设备。它只读资料，不会改任何东西。
//
// 整份贴进 Cloudflare 就能用，步骤在 README.md。要在 Cloudflare 设三个密码（Secret），不要写在这里：
//   FB_EMAIL     提醒专用账号的电邮（也要在 Firebase 的 members 名单里）
//   FB_PASSWORD  那个账号的密码
//   VAPID_KEY    通知密钥（只有它能发通知给家里的设备）
const PROJECT = 'homestay-9a230', API_KEY = 'AIzaSyBCr97LaSl_Pfu4t0QhgZIdHyl_zRL6NRs'; // 和 config.js 一样，不是密码
const VAPID_PUBLIC = 'BCBU3pQDHZjc-yCYoigjvjunKIPiD5NE5TJs8VdS09rIk81FdmhlR7qzdC_bghXeeLzHDav8-L59bPMk63Q1PdA'; // 和 js/push.js 一样
const SITE = 'https://xianyanglai-netizen.github.io/homestay/';
const EVERY = 5; // 分钟，要和 Cloudflare 的定时一样
const ZONE = 8 * 36e5;  // 马来西亚时间，全年都是 UTC+8

// ── 该提醒什么（纯计算，tests/worker.test.js 会测）──
const localDay = (ms) => new Date(ms + ZONE).toISOString().slice(0, 10);
const atTime = (day, hm) => Date.parse(`${day}T${hm}:00Z`) - ZONE;

/** 这一轮该发的：到点的时间刚好落在「上一轮之后、这一轮为止」，所以每件事只发一次。
    提醒时间过了才加的订单，在它传上云端的那一轮发。*/
export function dueNow(bookings, now, { inTime, outTime }, lead) {
  const day = localDay(now), from = now - EVERY * 6e4;
  return bookings.flatMap((b) => {
    const kind = b.status === 'booked' && b.checkIn === day ? 'in' : b.status === 'staying' && b.checkOut === day ? 'out' : null;
    if (!kind) return [];
    const time = kind === 'in' ? inTime : outTime, event = atTime(day, time);
    const planned = Math.max(atTime(day, '00:00'), event - Number(lead) * 6e4), due = b.created > planned && b.created <= event ? b.created : planned;
    return due > from && due <= now ? [{ kind, time, b }] : [];
  });
}

const clock = (hm, zh) => { const [h, m] = hm.split(':').map(Number), x = `${h % 12 || 12}:${String(m).padStart(2, '0')}`; return zh ? `${h < 12 ? '上午' : h === 12 ? '中午' : '下午'}${x}` : `${x} ${h < 12 ? 'am' : 'pm'}`; };
/** 通知的文字：只写时间和房间，不写客人名字 */
export function message(due, roomName, lang) {
  const zh = lang !== 'en', line = (x) => { const c = clock(x.time, zh), r = roomName(x.b.roomId); return zh ? `${c}${x.kind === 'in' ? '入住' : '退房'}：${r}` : `${x.kind === 'in' ? 'Check-in' : 'Check-out'} ${c}: ${r}`; };
  if (due.length === 1) return { title: line(due[0]), body: zh ? '按一下看订单' : 'Tap to see the booking', hash: `#/booking/${due[0].b.id}` };
  return { title: zh ? `今天有 ${due.length} 件入住或退房` : `${due.length} arrivals or departures today`, body: due.map(line).join('\n'), hash: '#/' };
}
const testMessage = (lang) => (lang === 'en' ? { title: 'Notifications work', body: 'You will get them even when the app is closed.', hash: '#/' } : { title: '通知可以用', body: '不开 app 也会这样提醒您。', hash: '#/' });

// ── 网页推送（RFC 8291 加密、RFC 8292 签名），只用 Cloudflare 自带的功能 ──
const enc = new TextEncoder();
export const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const unb64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const join = (...parts) => { const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; } return out; };
const hkdf = async (salt, key, info, len) => new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, await crypto.subtle.importKey('raw', key, 'HKDF', false, ['deriveBits']), len * 8));
const EC = { name: 'ECDH', namedCurve: 'P-256' };

/** 只有那台设备解得开，中间经过的 Google / Apple 看不到内容 */
export async function encrypt(text, keys, pair, salt = crypto.getRandomValues(new Uint8Array(16))) {
  pair ||= await crypto.subtle.generateKey(EC, true, ['deriveBits']);
  const theirs = unb64(keys.p256dh), mine = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey));
  const secret = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: await crypto.subtle.importKey('raw', theirs, EC, false, []) }, pair.privateKey, 256));
  const ikm = await hkdf(unb64(keys.auth), secret, join(enc.encode('WebPush: info\0'), theirs, mine), 32);
  const key = await crypto.subtle.importKey('raw', await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16), 'AES-GCM', false, ['encrypt']);
  const iv = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12);
  const body = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, join(enc.encode(text), new Uint8Array([2]))));
  return join(salt, new Uint8Array([0, 0, 16, 0, mine.length]), mine, body);
}
export async function vapid(endpoint, privateKey, publicKey, now) {
  const pub = unb64(publicKey), key = await crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', d: privateKey, x: b64(pub.slice(1, 33)), y: b64(pub.slice(33)) }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const part = (o) => b64(enc.encode(JSON.stringify(o))), head = `${part({ typ: 'JWT', alg: 'ES256' })}.${part({ aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 12 * 3600, sub: SITE })}`;
  return `vapid t=${head}.${b64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(head)))}, k=${publicKey}`;
}
async function send(sub, msg, env, now) {
  const r = await fetch(sub.endpoint, { method: 'POST', body: await encrypt(JSON.stringify(msg), sub.keys),
    headers: { authorization: await vapid(sub.endpoint, env.VAPID_KEY.trim(), VAPID_PUBLIC, now), 'content-encoding': 'aes128gcm', 'content-type': 'application/octet-stream', ttl: '7200', urgency: 'high' } });
  return r.status; // 201 = 收下了；404 / 410 = 那台设备已经删掉 app 或关了通知
}

// ── 读云端 ──
const plain = (v) => ('mapValue' in v ? fields(v.mapValue.fields) : 'arrayValue' in v ? (v.arrayValue.values || []).map(plain) : 'integerValue' in v ? Number(v.integerValue) : 'nullValue' in v ? null : Object.values(v)[0]);
const fields = (f = {}) => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, plain(v)]));
async function call(url, body, token) {
  const r = await fetch(url, { method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) } });
  if (!r.ok) throw new Error(`${new URL(url).pathname.split(/[:/]/).pop()} ${r.status} ${(await r.text()).match(/"message": *"([^"]*)"/)?.[1] || ''}`);
  return r.json();
}
export async function run(env, now) {
  for (const k of ['FB_EMAIL', 'FB_PASSWORD', 'VAPID_KEY']) if (!env[k]) throw new Error(`还没设定 ${k}`);
  const { idToken } = await call(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${API_KEY}`, { email: env.FB_EMAIL.trim(), password: env.FB_PASSWORD, returnSecureToken: true });
  const db = `projects/${PROJECT}/databases/(default)/documents`, api = `https://firestore.googleapis.com/v1/${db}`;
  const doc = (d) => { const r = fields(d.fields); return { ...r.data, id: d.name.split('/').pop(), deleted: r.deleted, created: Date.parse(d.createTime), synced: Date.parse(r.syncedAt) }; };
  const find = async (path, value) => (await call(`${api}/homes/main:runQuery`, { structuredQuery: { from: [{ collectionId: 'records' }], where: { fieldFilter: { field: { fieldPath: path }, op: 'EQUAL', value: { stringValue: value } } } } }, idToken)).filter((x) => x.document).map((x) => doc(x.document)).filter((x) => !x.deleted);
  // 只找今天的订单，不会每次把全部资料读一遍（免费额度才够用）
  const day = localDay(now), [arrive, leave, settings] = await Promise.all([find('data.checkIn', day), find('data.checkOut', day), find('type', 'settings')]);
  const bookings = [...new Map([...arrive, ...leave].map((b) => [b.id, b])).values()], home = settings.find((x) => x.id === 'settings-main') || {};
  const times = { inTime: home.inTime || '15:00', outTime: home.outTime || '12:00' }, jobs = [];
  for (const d of settings.filter((x) => x.id.startsWith('push-') && x.sub?.endpoint?.startsWith('https://') && x.sub.keys)) {
    if (d.test && d.synced > now - EVERY * 6e4 && d.synced <= now) jobs.push({ d, test: true });
    const due = dueNow(bookings, now, times, d.lead ?? 60);
    if (due.length) jobs.push({ d, due });
  }
  if (!jobs.length) return { jobs: 0, sent: [] };
  const ids = [...new Set(jobs.flatMap((j) => j.due || []).map((x) => x.b.roomId))];
  const rooms = ids.length ? (await call(`${api}:batchGet`, { documents: ids.map((id) => `${db}/homes/main/records/${id}`) }, idToken)).filter((x) => x.found).map((x) => doc(x.found)) : [];
  const name = (id) => rooms.find((r) => r.id === id)?.name || '?';
  const sent = await Promise.all(jobs.map(({ d, due, test }) => send(d.sub, test ? testMessage(d.lang) : message(due, name, d.lang), env, now).catch((e) => String(e.message))));
  return { jobs: jobs.length, sent };
}

export default {
  async scheduled(event, env) { console.log(JSON.stringify(await run(env, event.scheduledTime))); }, // 记录里只有数量和结果，没有客人资料
  fetch: () => new Response('ok'),
};
