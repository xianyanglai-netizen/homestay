import { html, render, useState, useEffect, useMemo, useRef } from './vendor/preact.js';
import config from '../config.js';
import { openDb } from './db.js';
import { quickDb } from './quick-db.js';
import { sortRooms } from './room-order.js';
import { createStore, newId } from './store.js';
import { createSync } from './sync.js';
import { createCloud } from './cloud.js';
import { actions } from './actions.js';
import { localYmd } from './logic.js';
import { translator } from './i18n.js';
import { Icon, Btn, Sheet, makeFmt } from './ui.js';
import { Today } from './views/today.js';
import { Rooms, RoomPage, RoomEdit } from './views/rooms.js';
import { BookingForm, BookingPage } from './views/booking.js';
import { Guests, GuestPage, GuestEdit } from './views/guests.js';
import { MoneyPage, EntrySheet } from './views/money.js';
import { Settings, Cloud, Backup, Trash } from './views/settings.js';
import { Remind, Bell, Messages } from './views/remind.js';
import { ImportPage } from './views/import.js';
import { useEnter } from './motion.js';
import { turnOn, turnOff } from './push.js';
import { REMIND_DEFAULT, homeTimes, dueNow, messages, notify, notifyState } from './reminders.js';

const demo = globalThis.HOMESTAY_DEMO || new URLSearchParams(location.search).has('demo');
const ls = { get: (k) => { try { return localStorage.getItem('homestay-' + k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem('homestay-' + k, v); } catch { /* 忽略 */ } } };

function applyLook({ size, lang }) {
  document.documentElement.dataset.size = size;
  document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
}

// 网上试玩版不能用网址换页，改成记在内存里
const trail = globalThis.HOMESTAY_DEMO ? ['#/'] : null;
const here = () => (trail ? trail.at(-1) : location.hash);
const parseRoute = () => { const [path, q] = here().replace(/^#\/?/, '').split('?'); return { parts: path.split('/').filter(Boolean), query: new URLSearchParams(q || '') }; };

function App({ store, sync }) {
  const [, tick] = useState(0), redraw = () => tick((n) => n + 1);
  const [route, setRoute] = useState(parseRoute), [prefs, setPrefs] = useState(() => ({ lang: ls.get('lang') || 'zh', size: ls.get('size') || 'large', calMode: ls.get('calMode') || 'month', ...Object.fromEntries(Object.entries(REMIND_DEFAULT).map(([k, v]) => [k, ls.get(k) || v])) }));
  const [today, setToday] = useState(localYmd), [toast, setToast] = useState(null), [sheet, setSheet] = useState(null), [question, setQuestion] = useState(null);
  const [lastBackup, setLastBackup] = useState(null), [installEvent, setInstall] = useState(null), [update, setUpdate] = useState(false);
  const [order, setOrder] = useState(null), ordering = useRef({}); // 刚拖好、还在存的房间次序
  const [read, setRead] = useState(() => { try { return (!demo && JSON.parse(ls.get('read'))) || []; } catch { return []; } }); // 铃铛里看过的消息，每台设备自己记
  const main = useRef(), depth = useRef(0);
  useEnter(main, route);

  useEffect(() => {
    const offs = [store.subscribe(redraw), sync.subscribe(redraw)];
    const onHash = () => { setRoute(parseRoute()); setSheet(null); setQuestion((q) => { q?.done(null); return null; }); scrollTo(0, 0); main.current?.focus({ preventScroll: true }); };
    const day = () => setToday((d) => { const n = localYmd(); if (n !== d) store.dailySnapshot().catch(console.error); return n; });
    const inst = (e) => { e.preventDefault(); setInstall(e); };
    addEventListener('hashchange', onHash); addEventListener('beforeinstallprompt', inst);
    document.addEventListener('visibilitychange', day);
    const iv = setInterval(day, 60000);
    navigator.serviceWorker?.addEventListener('message', (e) => { if (e.data === 'updated') setUpdate(true); else if (e.data?.go) location.hash = e.data.go; });
    // 换了新的 sw.js 时，新版本会自己先装好，不会另外发「updated」，所以这里也要提示
    const had = navigator.serviceWorker?.controller;
    navigator.serviceWorker?.addEventListener('controllerchange', () => had && setUpdate(true));
    store.db.getMeta('lastBackup').then((v) => setLastBackup(v || null));
    return () => { offs.forEach((x) => x()); removeEventListener('hashchange', onHash); clearInterval(iv); };
  }, []);
  useEffect(() => applyLook(prefs), [prefs]);
  useEffect(() => { if (!toast) return; const id = setTimeout(() => setToast(null), toast.bad ? 12000 : 3500); return () => clearTimeout(id); }, [toast]);

  const t = useMemo(() => translator(prefs.lang), [prefs.lang]);
  // 提醒：app 开着时每半分钟看一次。弹成功了才记下，同一件事一天只提醒一次
  useEffect(() => {
    if (prefs.remind !== 'on' || prefs.push === 'on') return; // 登记好的设备由小程序提醒，这里就不重复弹
    let busy = false;
    const f = makeFmt(prefs.lang, 'RM'), name = (id) => store.find(id)?.name || '';
    const look = async () => {
      if (busy || notifyState() !== 'granted') return;
      const day = localYmd(), now = new Date();
      let log; try { log = JSON.parse(ls.get('reminded')); } catch { /* 当作还没提醒过 */ }
      const done = log?.day === day ? log.keys : [], due = dueNow(store.list('booking'), day, now.getHours() * 60 + now.getMinutes(), { ...homeTimes(store.find('settings-main')), lead: prefs.lead }, done);
      if (!due.length) return;
      busy = true;
      const line = (x) => t(x.kind === 'in' ? 'rIn' : 'rOut', { time: f.clock(x.time), room: name(x.b.roomId) }), who = (x) => name(x.b.guestId);
      try {
        if (due.length === 1) await notify((demo ? `${t('demoTag')} ` : '') + line(due[0]), who(due[0]), `#/booking/${due[0].b.id}`, (h) => { location.hash = h; });
        else await notify((demo ? `${t('demoTag')} ` : '') + t('rMany', { n: due.length }), due.map((x) => `${line(x)} ${who(x)}`).join('\n'), '#/', (h) => { location.hash = h; });
        ls.set('reminded', JSON.stringify({ day, keys: [...done, ...due.map((x) => x.key)] }));
      } catch (e) { console.error(e); } finally { busy = false; }
    };
    look();
    const id = setInterval(look, 30000);
    document.addEventListener('visibilitychange', look);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', look); };
  }, [prefs, t]);
  // 不开 app 也会弹：登录了云端、又打开了提醒的设备才登记；关掉提醒或退出登录就取消
  const { email, phase } = sync.state;
  useEffect(() => {
    if (demo || (!email && phase !== 'signedOut')) return;
    const want = !!email && prefs.remind === 'on' && notifyState() === 'granted';
    if (!want && prefs.push !== 'on') return;
    let gone = false;
    (want ? turnOn(store, prefs) : turnOff(store, !!email).then(() => false))
      .catch((e) => { console.error(e); return false; }).then((ok) => { const v = ok ? 'on' : 'off'; if (!gone && v !== prefs.push) app.setPref('push', v); });
    return () => { gone = true; };
  }, [email, phase === 'signedOut', prefs.remind, prefs.lead, prefs.lang]);
  const settings = store.find('settings-main') || {};
  const act = useMemo(() => actions(store), [store]);
  const s = sync.state;
  const syncText = demo ? { text: t('demoTag'), icon: 'warn', cls: '' } : {
    off: { text: t('s_off'), icon: 'check', cls: '' }, starting: { text: t('s_syncing'), icon: 'cloud', cls: '' }, signedOut: { text: t('s_signedOut'), icon: 'cloud', cls: 'warn' },
    syncing: { text: s.pending ? t('s_pending', { n: s.pending }) : t('s_syncing'), icon: 'cloud', cls: '' }, ok: { text: t('s_ok'), icon: 'cloud', cls: 'good' },
    offline: { text: t('s_offline'), icon: 'cloud', cls: 'warn' }, error: { text: t('s_error'), icon: 'warn', cls: 'bad' } }[s.phase];
  const app = {
    store, sync, act, t, settings, times: homeTimes(settings), prefs, today, syncText, lastBackup, installEvent, demo, lang: prefs.lang, f: makeFmt(prefs.lang, 'RM'),
    rooms: () => sortRooms(store.list('room'), order || settings.roomOrder),
    /** 换房间次序：全部画面马上跟着变，再到后面存。连续拖好几次只存最后的样子；存不进去就变回原来的 */
    async orderRooms(ids) {
      const s = ordering.current;
      setOrder(ids); s.next = ids;
      if (s.busy) return;
      s.busy = true;
      try {
        while (s.next) { const roomOrder = s.next; s.next = null; await app.run(() => store.save([{ type: 'settings', id: 'settings-main', data: { roomOrder } }])); }
      } catch { s.next = null; /* app.run 已经提醒没存成功 */ } finally { s.busy = false; setOrder(null); }
    },
    setPref: (k, v) => { ls.set(k, v); setPrefs((p) => ({ ...p, [k]: v })); },
    go(to, replace) { const h = `#/${to}`; if (h === here()) return; if (trail) { if (replace) trail.pop(); else depth.current++; trail.push(h); dispatchEvent(new Event('hashchange')); } else if (replace) location.replace(h); else { depth.current++; location.hash = h; } },
    toast: (text, bad) => setToast({ text, bad }),
    open: (fn) => setSheet(() => fn),
    ask: (q) => new Promise((res) => setQuestion({ ...q, done: res })),
    editEntry: (e) => setSheet(() => (close) => html`<${EntrySheet} app=${app} e=${e} close=${close} />`),
    markBackup: async () => { const n = Date.now(); await store.db.setMeta('lastBackup', n); setLastBackup(n); },
    /** 执行一个会存资料的动作。确定存好了才说「已保存」；存不进去就大声说 */
    async run(fn, ok) {
      try { const r = await fn(); if (ok) setToast({ text: ok }); return r; } catch (e) { console.error(e); setToast({ text: t('saveFailed'), bad: true }); throw e; }
    },
  };

  const msgs = messages(store.list('booking'), today, app.times), fresh = msgs.filter((m) => !read.includes(m.key)).map((m) => m.key);
  const openBell = (drop) => {
    const keys = msgs.map((m) => m.key);
    app.open((close) => html`<${Messages} app=${app} list=${msgs} fresh=${fresh} drop=${drop} close=${close} />`);
    setRead(keys); if (!demo) ls.set('read', JSON.stringify(keys));
  };

  const [a, b, c] = route.parts, k = here();
  const pages = {
    '': () => ['', html`<${Today} app=${app} />`],
    rooms: () => ['rooms', html`<${Rooms} app=${app} tab=${b} />`, t('tab_rooms')],
    room: () => ['rooms', b === 'new' ? html`<${RoomEdit} app=${app} />` : c === 'edit' ? html`<${RoomEdit} key=${k} app=${app} id=${b} />` : html`<${RoomPage} app=${app} id=${b} />`, b === 'new' ? t('addRoom') : store.find(b)?.name || '', 1],
    booking: () => ['rooms', b === 'new' ? html`<${BookingForm} key=${k} app=${app} query=${route.query} />` : c === 'edit' ? html`<${BookingForm} key=${k} app=${app} id=${b} />` : html`<${BookingPage} app=${app} id=${b} />`, b === 'new' ? t('newBooking') : c === 'edit' ? t('editBooking') : t('booking'), 1],
    guests: () => ['guests', html`<${Guests} app=${app} />`, t('tab_guests')],
    guest: () => ['guests', b === 'new' ? html`<${GuestEdit} app=${app} />` : c === 'edit' ? html`<${GuestEdit} key=${k} app=${app} id=${b} />` : html`<${GuestPage} app=${app} id=${b} />`, b === 'new' ? t('addGuest') : store.find(b)?.name || '', 1],
    money: () => (b === 'import' ? ['money', html`<${ImportPage} app=${app} />`, t('import'), 1] : ['money', html`<${MoneyPage} app=${app} tab=${b} start=${route.query.get('ym')} />`, t('tab_money')]),
    settings: () => ['settings', b === 'cloud' ? html`<${Cloud} app=${app} />` : b === 'backup' ? html`<${Backup} app=${app} />` : b === 'trash' ? html`<${Trash} app=${app} />` : b === 'remind' ? html`<${Remind} app=${app} />` : html`<${Settings} app=${app} />`, b ? t(b) : t('tab_settings'), b ? 1 : 0],
  };
  const [tab, view, title, sub] = (pages[a || ''] || pages[''])();
  const back = () => (depth.current > 0 ? (depth.current--, trail ? (trail.pop(), dispatchEvent(new Event('hashchange'))) : history.back()) : app.go(tab, true));
  const tabs = [['', 'home', t('tab_today')], ['rooms', 'key', t('tab_rooms')], ['guests', 'people', t('tab_guests')], ['money', 'book', t('tab_money')], ['settings', 'gear', t('tab_settings')]];

  return html`<div class="shell">
    <nav aria-label=${t('mainNav')}><p class="brand">${settings.name || t('appName')}</p>${tabs.map(([to, icon, text]) => html`<button class=${tab === to ? 'on' : ''} aria-current=${tab === to ? 'page' : undefined} onClick=${() => app.go(to)}><${Icon} n=${icon} s="28" /><span>${text}</span></button>`)}</nav>
    <div class="page"><header class=${`top ${tab ? '' : 'home'}`}>${sub ? html`<button class="backbtn" onClick=${back}><${Icon} n="back" /><span>${t('back')}</span></button>` : ''}
        ${tab ? html`<h1>${title}</h1>` : html`<p class="date">${app.f.dayWk(today)}</p><h1>${settings.name || t('appName')}</h1>`}
        <button class=${`sync ${syncText.cls}`} onClick=${() => (demo ? app.go('settings') : app.go('settings/cloud'))}><${Icon} n=${syncText.icon} s="20" /><span>${syncText.text}</span></button><${Bell} app=${app} count=${fresh.length} onOpen=${openBell} /></header>
      ${demo && html`<div class="demo noprint"><span>${t('demoTitle')}</span>${!globalThis.HOMESTAY_DEMO && html`<button class="link" onClick=${() => { location.href = location.pathname; }}>${t('leaveDemo')}</button>`}</div>`}
      ${update && html`<div class="newver noprint" role="status"><${Icon} n="cloud" s="28" /><strong>${t('newVersion')}</strong><${Btn} onClick=${() => location.reload()}>${t('updateNow')}<//></div>`}
      <main tabindex="-1" ref=${main}>${view}</main></div>
    ${sheet && sheet(() => setSheet(null))}
    ${question && html`<${Sheet} key="q" title=${question.title} closeText=${t('close')} onClose=${() => { question.done(question.three ? null : false); setQuestion(null); }}>
      <p>${question.text}</p><${Btn} kind=${question.danger ? 'danger' : 'main'} wide onClick=${() => { question.done(true); setQuestion(null); }}>${question.yes}<//>
      ${!question.only && html`<${Btn} wide onClick=${() => { question.done(false); setQuestion(null); }}>${question.no || t('no')}<//>`}<//>`}
    <div class="toasts" role="status" aria-live="polite">${toast && html`<p key=${toast.text} class=${toast.bad ? 'bad' : ''}><${Icon} n=${toast.bad ? 'warn' : 'check'} /> ${toast.text}</p>`}</div></div>`;
}

async function boot() {
  applyLook({ size: ls.get('size') || 'large', lang: ls.get('lang') || 'zh' });
  const root = document.getElementById('app');
  try {
    let db;
    if (demo) { const { demoDb } = await import('./demo.js'); db = demoDb(); } else db = quickDb(await openDb('homestay'));
    // 设备编号另外记一份，打开时就不用排队等上一次的同步标记写完
    let deviceId = !demo && ls.get('deviceId');
    if (!deviceId) {
      deviceId = await db.getMeta('deviceId');
      if (!deviceId) await db.setMeta('deviceId', (deviceId = newId().slice(0, 8)));
      if (!demo) ls.set('deviceId', deviceId);
    }
    const store = await createStore(db, { deviceId, channelName: demo ? null : 'homestay' });
    if (!demo) store.dailySnapshot().catch(console.error);
    // 离开 app 前把还没写的同步标记写好
    if (db.flush) document.addEventListener('visibilitychange', () => document.hidden && db.flush().catch(console.error));
    const sync = createSync(store, demo ? null : createCloud(config));
    root.textContent = '';
    render(html`<${App} store=${store} sync=${sync} />`, root);
    // 云端程序比较大，先让画面出来、可以按了，再去载入
    const later = globalThis.requestIdleCallback || ((f) => setTimeout(f, 300));
    later(() => sync.start(), { timeout: 1500 });
    if (demo) return;
    navigator.storage?.persist?.().catch(() => {}); // 请系统不要自动清掉我们的资料
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.register('./sw.js');
      // 打开后看一次；一直开着没关的，每次回到这个画面再看（最多十分钟一次）
      let last = 0;
      const check = () => { if (document.hidden || Date.now() - last < 6e5) return; last = Date.now(); reg.update().catch(() => {}); (reg.active || navigator.serviceWorker.controller)?.postMessage('check'); };
      setTimeout(check, 5000);
      document.addEventListener('visibilitychange', check);
    }
  } catch (e) {
    console.error(e);
    if (!root.childElementCount || root.querySelector('.loading')) root.innerHTML = '<div class="empty"><p class="big">打不开资料库 / Cannot open data</p><p>请关掉这个 app 再打开一次。如果是无痕模式，请改用普通模式。您的资料没有被删除。</p><p>Close and reopen the app. If you are in private browsing, use a normal window. Your data has not been deleted.</p></div>';
  }
}
boot();
