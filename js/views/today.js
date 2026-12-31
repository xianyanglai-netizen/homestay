import { html } from '../vendor/preact.js';
import { Icon, Btn, Empty } from '../ui.js';
import { ColorIcon } from '../icons.js';
import { roomStatus, dueOf, summarize, allClashes, diffDays, occupancy } from '../logic.js';
import { tonight, todayNumbers } from '../home-stats.js';
import { checkoutFlow, PaySheet } from './booking.js';
import { EntrySheet } from './money.js';
import { Upcoming } from './remind.js';

export const STATUS_ICON = { vacant: 'key', occupied: 'bed', cleaning: 'broom', repair: 'wrench' };

/** 房间牌：左边是状态图标，右边写房名和状态 */
export function RoomTag({ app, room }) {
  const { t, f, store, today, go } = app;
  const s = roomStatus(room, store.list('booking'), today);
  const guest = (b) => store.find(b.guestId)?.name || '';
  let line = f.money(room.price ?? 0);
  if (s.staying) line = t('untilDay', { name: guest(s.staying), day: f.day(s.staying.checkOut) });
  else if (s.arriving) line = t('arrivingToday', { name: guest(s.arriving) });
  else if (s.next) line = t('nextOn', { day: f.day(s.next.checkIn) });
  return html`<button type="button" class=${`tag ${s.status}`} onClick=${() => go(`room/${room.id}`)}>
    <span class="dot"><${Icon} n=${STATUS_ICON[s.status]} s="28" /></span>
    <span class="info"><b>${room.name}</b>
      <span class="sub"><strong>${t('st_' + s.status)}</strong><small>${t('size_' + room.size)} · ${line}</small></span></span></button>`;
}

/** 半圆仪表盘。rate 是 0 到 1 */
const Gauge = ({ rate, label }) => {
  const arc = 'M10 62A50 50 0 0 1 110 62', pct = Math.round(rate * 100);
  return html`<div class="gauge" role="img" aria-label=${`${label} ${pct}%`}><svg viewBox="0 0 120 70"><path d=${arc} />
    ${pct > 0 && html`<path class="on" d=${arc} pathLength="100" stroke-dasharray=${`${pct} 200`} />`}</svg><b>${pct}%</b></div>`;
};

export function Today({ app }) {
  const { t, f, store, today, go, act, open, sync } = app;
  const rooms = app.rooms(), bookings = store.list('booking'), entries = store.list('entry');
  const arrivals = bookings.filter((b) => b.status === 'booked' && b.checkIn <= today);
  const leaving = bookings.filter((b) => b.status === 'staying' && b.checkOut <= today);
  const dirty = rooms.filter((r) => r.state === 'cleaning' && roomStatus(r, bookings, today).status === 'cleaning');
  const owing = bookings.filter((b) => b.status === 'done' && dueOf(b, entries) > 0);
  const clashes = allClashes(bookings).filter(([, b]) => b.checkOut >= today);
  const m = summarize(entries, today.slice(0, 7)), night = tonight(rooms, bookings, today), n = todayNumbers(rooms, bookings, entries, today), occ = occupancy(rooms, bookings, today.slice(0, 7), today);
  const who = (b) => store.find(b.guestId)?.name || t('noName');
  const roomName = (b) => store.find(b.roomId)?.name || '?';
  const addEntry = (kind) => open((close) => html`<${EntrySheet} app=${app} kind=${kind} close=${close} />`);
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
    <div class="cols"><div class="col">
    <section class="card"><h2>${t('tonightOcc')}</h2><div class="occ"><${Gauge} rate=${night.rate} label=${t('tonightOcc')} />
      <dl><div><dt>${t('withGuests')}</dt><dd>${t('nOfRooms', { a: night.guests, b: night.total })}${night.waiting > 0 && html`<small>${t('notYetIn', { n: night.waiting })}</small>`}</dd></div>
        <div><dt>${t('monthOcc')}</dt><dd>${occ ? `${Math.round(occ.rate * 100)}%` : '—'}</dd></div></dl></div></section>

    <section class="card"><h2>${t('todoToday')}</h2>
      ${nothing && html`<p class="calm"><${Icon} n="check" /> ${t('nothingToday')}</p>`}
      <ul class="todo">
        ${arrivals.map((b) => html`<li key=${b.id}><button class="what" onClick=${() => go(`booking/${b.id}`)}><b>${roomName(b)}　${who(b)}</b>
          <span>${b.checkIn < today ? t('lateArrive', { n: diffDays(b.checkIn, today) }) : t('arrivesToday', { time: f.clock(app.times.inTime), n: diffDays(b.checkIn, b.checkOut) })}</span></button>
          <${Btn} kind="main" onClick=${() => app.run(() => act.checkIn(b), t('checkedIn'))}>${t('checkIn')}<//></li>`)}
        ${leaving.map((b) => html`<li key=${b.id}><button class="what" onClick=${() => go(`booking/${b.id}`)}><b>${roomName(b)}　${who(b)}</b>
          <span>${b.checkOut < today ? t('lateLeave', { n: diffDays(b.checkOut, today) }) : t('leavesToday', { time: f.clock(app.times.outTime) })}${dueOf(b, entries) > 0 ? t('commaOwes', { m: f.money(dueOf(b, entries)) }) : ''}</span></button>
          <${Btn} kind="main" onClick=${() => checkoutFlow(app, b)}>${t('checkOut')}<//></li>`)}
        ${dirty.map((r) => html`<li key=${r.id}><button class="what" onClick=${() => go(`room/${r.id}`)}><b>${r.name}</b><span>${t('needsCleaning')}</span></button>
          <${Btn} icon="check" onClick=${() => app.run(() => act.roomState(r.id, 'ok'), t('cleanedOk'))}>${t('cleaned')}<//></li>`)}
        ${owing.map((b) => html`<li key=${'o' + b.id}><button class="what" onClick=${() => go(`booking/${b.id}`)}><b>${roomName(b)}　${who(b)}</b>
          <span>${t('stillOwes', { m: f.money(dueOf(b, entries)) })}</span></button>
          <${Btn} onClick=${() => open((close) => html`<${PaySheet} app=${app} b=${b} close=${close} />`)}>${t('takePay')}<//></li>`)}
      </ul></section>

    <${Upcoming} app=${app} />
    </div><div class="col">
    <section class="card"><h2>${t('todayNums')}</h2><div class="nums">
      <button type="button" class="half" onClick=${() => go('rooms/orders')}><b>${n.arriving}</b><span>${t('arriveN')}</span></button>
      <button type="button" class="half" onClick=${() => go('rooms/orders')}><b>${n.leaving}</b><span>${t('leaveN')}</span></button>
      ${[['occupied', 'rooms/orders', t('bs_staying')], ['vacant', 'rooms', t('st_vacant')], ['cleaning', 'rooms', t('st_cleaning')]].map(([k, to, text]) => html`<button type="button" class=${k} onClick=${() => go(to)}>
        <b>${n[k]}</b><span><${Icon} n=${STATUS_ICON[k]} s="20" />${text}</span></button>`)}
      <button type="button" class=${`owed ${n.owed > 0 ? 'has' : ''}`} onClick=${() => go('money')}><span>${t('owedMoney')}</span><b>${f.money(n.owed)}</b></button>
    </div></section>

    <section class="card"><h2>${t('shortcuts')}</h2><div class="apps">
      ${[['newBooking', t('newBooking'), () => go('booking/new')], ['cost', t('addCost'), () => addEntry('out')], ['income', t('addIncome'), () => addEntry('in')], ['calendar', t('calendar'), () => go('rooms/calendar')],
        ['orders', t('orders'), () => go('rooms/orders')], ['guests', t('tab_guests'), () => go('guests')], ['prices', t('prices'), () => go('rooms/prices')], ['report', t('report'), () => go('money/report')]]
        .map(([k, text, fn]) => html`<button type="button" onClick=${fn}><${ColorIcon} n=${k} /><span>${text}</span></button>`)}
    </div></section></div></div>

    <section class="card roomsnow"><h2>${t('roomsNow')}</h2><div class="board">${rooms.map((r) => html`<${RoomTag} key=${r.id} app=${app} room=${r} />`)}</div></section>

    <section class="card"><h2>${t('monthSoFar', { m: f.month(today) })}</h2>
      <button type="button" class="month" onClick=${() => go('money')}>
        <span>${t('income')}<b>${f.money(m.income)}</b></span>
        <span>${t('cost')}<b>${f.money(m.cost)}</b></span>
        <span class=${m.profit < 0 ? 'neg' : 'pos'}>${m.profit < 0 ? t('loss') : t('profit')}<b>${f.money(Math.abs(m.profit))}</b></span>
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
