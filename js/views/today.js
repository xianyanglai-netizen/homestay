import { html } from '../vendor/preact.js';
import { Icon, Btn, Empty } from '../ui.js';
import { roomStatus, dueOf, summarize, allClashes, diffDays } from '../logic.js';
import { checkoutFlow, PaySheet } from './booking.js';
import { EntrySheet } from './money.js';

export const STATUS_ICON = { vacant: 'key', occupied: 'bed', cleaning: 'broom', repair: 'wrench' };

/** 房间牌：像挂在柜台后面的钥匙牌。空房 = 钥匙还挂着（实心），有客 = 钥匙拿走了（空心） */
export function RoomTag({ app, room }) {
  const { t, f, store, today, go } = app;
  const s = roomStatus(room, store.list('booking'), today);
  const guest = (b) => store.find(b.guestId)?.name || '';
  let line = f.money(room.price ?? 0);
  if (s.staying) line = t('untilDay', { name: guest(s.staying), day: f.day(s.staying.checkOut) });
  else if (s.arriving) line = t('arrivingToday', { name: guest(s.arriving) });
  else if (s.next) line = t('nextOn', { day: f.day(s.next.checkIn) });
  return html`<button type="button" class=${`tag ${s.status}`} onClick=${() => go(`room/${room.id}`)}>
    <span class="fob"><i></i><b>${room.name}</b></span>
    <span class="info"><strong><${Icon} n=${STATUS_ICON[s.status]} s="22" /> ${t('st_' + s.status)}</strong>
      <small>${t('size_' + room.size)}</small><small>${line}</small></span></button>`;
}

export function Today({ app }) {
  const { t, f, store, today, go, act, open, sync } = app;
  const rooms = store.list('room'), bookings = store.list('booking'), entries = store.list('entry');
  const arrivals = bookings.filter((b) => b.status === 'booked' && b.checkIn <= today);
  const leaving = bookings.filter((b) => b.status === 'staying' && b.checkOut <= today);
  const dirty = rooms.filter((r) => r.state === 'cleaning' && roomStatus(r, bookings, today).status === 'cleaning');
  const owing = bookings.filter((b) => b.status === 'done' && dueOf(b, entries) > 0);
  const clashes = allClashes(bookings).filter(([, b]) => b.checkOut >= today);
  const m = summarize(entries, today.slice(0, 7));
  const who = (b) => store.find(b.guestId)?.name || t('noName');
  const roomName = (b) => store.find(b.roomId)?.name || '?';
  const nothing = !arrivals.length && !leaving.length && !dirty.length && !owing.length;

  if (!rooms.length) return html`<${Banners} app=${app} /><${Empty} icon="key" title=${t('welcome')}>
    <p>${t('welcomeText')}</p>
    <${Btn} kind="main" icon="plus" onClick=${() => go('room/new')}>${t('addFirstRoom')}<//>
    ${!app.demo && html`<${Btn} onClick=${() => { location.href = '?demo'; }}>${t('tryDemo')}<//>`}
    ${sync.state.phase === 'signedOut' && html`<${Btn} icon="cloud" onClick=${() => go('settings/cloud')}>${t('familyLogin')}<//>`}<//>`;

  return html`
    <${Banners} app=${app} />
    ${clashes.map(([a, b]) => html`<div class="note danger"><${Icon} n="warn" /><div><strong>${t('clashTitle', { room: roomName(a) })}</strong>
      <p>${t('clashText', { a: who(a), b: who(b), day: f.day(b.checkIn) })}</p>
      <div class="row"><${Btn} onClick=${() => go(`booking/${a.id}`)}>${who(a)}<//><${Btn} onClick=${() => go(`booking/${b.id}`)}>${who(b)}<//></div></div></div>`)}
    <div class="two">
      <${Btn} kind="main" icon="plus" onClick=${() => go('booking/new')}>${t('newBooking')}<//>
      <${Btn} icon="book" onClick=${() => open((close) => html`<${EntrySheet} app=${app} kind="out" close=${close} />`)}>${t('addCost')}<//>
    </div>

    <section><h2>${t('todoToday')}</h2>
      ${nothing && html`<p class="calm"><${Icon} n="check" /> ${t('nothingToday')}</p>`}
      <ul class="todo">
        ${arrivals.map((b) => html`<li key=${b.id}><button class="what" onClick=${() => go(`booking/${b.id}`)}><b>${roomName(b)}　${who(b)}</b>
          <span>${b.checkIn < today ? t('lateArrive', { n: diffDays(b.checkIn, today) }) : t('arrivesToday', { n: diffDays(b.checkIn, b.checkOut) })}</span></button>
          <${Btn} kind="main" onClick=${() => app.run(() => act.checkIn(b), t('checkedIn'))}>${t('checkIn')}<//></li>`)}
        ${leaving.map((b) => html`<li key=${b.id}><button class="what" onClick=${() => go(`booking/${b.id}`)}><b>${roomName(b)}　${who(b)}</b>
          <span>${b.checkOut < today ? t('lateLeave', { n: diffDays(b.checkOut, today) }) : t('leavesToday')}${dueOf(b, entries) > 0 ? t('commaOwes', { m: f.money(dueOf(b, entries)) }) : ''}</span></button>
          <${Btn} kind="main" onClick=${() => checkoutFlow(app, b)}>${t('checkOut')}<//></li>`)}
        ${dirty.map((r) => html`<li key=${r.id}><button class="what" onClick=${() => go(`room/${r.id}`)}><b>${r.name}</b><span>${t('needsCleaning')}</span></button>
          <${Btn} icon="check" onClick=${() => app.run(() => act.roomState(r.id, 'ok'), t('cleanedOk'))}>${t('cleaned')}<//></li>`)}
        ${owing.map((b) => html`<li key=${'o' + b.id}><button class="what" onClick=${() => go(`booking/${b.id}`)}><b>${roomName(b)}　${who(b)}</b>
          <span>${t('stillOwes', { m: f.money(dueOf(b, entries)) })}</span></button>
          <${Btn} onClick=${() => open((close) => html`<${PaySheet} app=${app} b=${b} close=${close} />`)}>${t('takePay')}<//></li>`)}
      </ul></section>

    <section><h2>${t('roomsNow')}</h2><div class="board">${rooms.map((r) => html`<${RoomTag} key=${r.id} app=${app} room=${r} />`)}</div></section>

    <section><h2>${t('monthSoFar', { m: f.month(today) })}</h2>
      <button type="button" class="sums" onClick=${() => go('money')}>
        <span><small>${t('income')}</small><b>${f.money(m.income)}</b></span>
        <span><small>${t('cost')}</small><b>${f.money(m.cost)}</b></span>
        <span class=${m.profit < 0 ? 'neg' : 'pos'}><small>${m.profit < 0 ? t('loss') : t('profit')}</small><b>${f.money(Math.abs(m.profit))}</b></span>
      </button></section>`;
}

function Banners({ app }) {
  const { t, sync, go, store, lastBackup, demo } = app;
  if (demo) return null;
  const has = store.list('booking').length + store.list('entry').length > 0;
  if (sync.state.phase === 'signedOut' && has) return html`<div class="note warn"><${Icon} n="cloud" /><div><strong>${t('notSignedIn')}</strong><p>${t('onlyHere')}</p>
    <${Btn} onClick=${() => go('settings/cloud')}>${t('goSignIn')}<//></div></div>`;
  if (sync.state.phase === 'off' && has && (!lastBackup || Date.now() - lastBackup > 7 * 864e5)) return html`<div class="note warn"><${Icon} n="file" /><div><strong>${t('backupDue')}</strong>
    <p>${t('backupDueText')}</p><${Btn} onClick=${() => go('settings/backup')}>${t('goBackup')}<//></div></div>`;
  return null;
}
