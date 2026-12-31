// 让 app 没有网络也能打开。
// 平时直接用存在手机里的版本；在后台检查有没有新版本，
// 必须「全部文件」都下载成功才整套换掉，不会出现新旧混在一起的情况。
// 改了程序不需要改版本号；新增文件时才要加进下面这个清单。
const FILES = [
  './', 'config.js', 'manifest.webmanifest', 'css/app.css',
  'js/main.js', 'js/logic.js', 'js/db.js', 'js/quick-db.js', 'js/room-order.js', 'js/store.js', 'js/sync.js', 'js/cloud.js', 'js/actions.js', 'js/i18n.js', 'js/ui.js', 'js/icons.js', 'js/home-stats.js', 'js/cats.js', 'js/calendar.js', 'js/motion.js', 'js/excel.js', 'js/import.js', 'js/reminders.js', 'js/push.js', 'js/demo.js',
  'js/views/today.js', 'js/views/rooms.js', 'js/views/room-list.js', 'js/views/booking.js', 'js/views/guests.js', 'js/views/money.js', 'js/views/settings.js', 'js/views/remind.js', 'js/views/calendar.js', 'js/views/import.js',
  'js/vendor/preact.js', 'js/vendor/firebase.js',
  'icons/ts-192.png', 'icons/ts-apple-180.png',
];
const PREFIX = 'homestay-', META = PREFIX + 'meta', KEY = new URL('./__current', self.registration.scope).href;
const current = async () => { const r = await (await caches.open(META)).match(KEY); return r ? r.text() : null; };
// 现在用的那一版记在内存里，不用每个文件都重新查一次（手机上查一次很慢）
let live = null;
const open = () => (live ||= current().then((name) => (name ? caches.open(name) : null)).then((c) => { if (!c) live = null; return c; }, (e) => { live = null; throw e; }));

let running = null;
const refresh = () => (running ||= doRefresh().finally(() => { running = null; }));
async function doRefresh() {
  const got = await Promise.all(FILES.map(async (f) => {
    const url = new URL(f, self.registration.scope).href, r = await fetch(url, { cache: 'no-cache' });
    if (!r.ok) throw new Error(`${r.status} ${url}`);
    return { url, body: await r.arrayBuffer(), type: r.headers.get('content-type') };
  }));
  const parts = [];
  for (const g of got) parts.push(new Uint8Array(await crypto.subtle.digest('SHA-256', g.body)));
  const all = new Uint8Array(parts.length * 32);
  parts.forEach((p, i) => all.set(p, i * 32));
  const name = PREFIX + [...new Uint8Array(await crypto.subtle.digest('SHA-256', all))].slice(0, 10).map((b) => b.toString(16).padStart(2, '0')).join('');
  const old = await current();
  if (name === old) return false;
  const cache = await caches.open(name);
  await Promise.all(got.map((g) => cache.put(g.url, new Response(g.body, { headers: { 'content-type': g.type } }))));
  await (await caches.open(META)).put(KEY, new Response(name));
  live = null;
  // 留着上一版，正在用旧画面的人还需要它
  for (const k of await caches.keys()) if (k.startsWith(PREFIX) && ![META, name, old].includes(k)) await caches.delete(k);
  return !!old;
}

self.addEventListener('install', (e) => e.waitUntil(refresh().then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('message', (e) => {
  if (e.data === 'check') e.waitUntil(refresh().then((isNew) => { if (isNew) e.source?.postMessage('updated'); }).catch(() => {}));
});
// 不开 app 也会收到：Cloudflare 的小程序发来的提醒。收到就一定要显示，不然系统会停掉通知
self.addEventListener('push', (e) => {
  let m = {};
  try { m = e.data.json(); } catch { /* 看不懂也照样提醒 */ }
  e.waitUntil(self.registration.showNotification(m.title || 'TS Homestay', { body: m.body || '', icon: 'icons/ts-192.png', tag: 'homestay-' + (m.hash || '#/'), renotify: true, vibrate: [200, 100, 200], data: { hash: m.hash || '#/' } }));
});
// 按了提醒通知：打开 app 并跳到那张订单
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const hash = e.notification.data?.hash || '#/';
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(async (list) => {
    const c = list.find((x) => x.url.startsWith(self.registration.scope));
    if (!c) return self.clients.openWindow(self.registration.scope + hash);
    c.postMessage({ go: hash });
    return c.focus();
  }));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || !url.href.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    const cache = await open();
    if (cache) {
      const key = e.request.mode === 'navigate' ? self.registration.scope : url.origin + url.pathname;
      const hit = await cache.match(key);
      if (hit) return hit;
    }
    return fetch(e.request);
  })());
});
