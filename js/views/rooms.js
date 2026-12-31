import { html, useState } from '../vendor/preact.js';
import { Icon, Btn, Text, Money, Seg, DateInput, Empty, Sheet, parseMoney, moneyInput, addDays, diffDays } from '../ui.js';
import { roomStatus, weekday, DEFAULT_WEEKEND, dueOf } from '../logic.js';
import { RoomTag, STATUS_ICON } from './today.js';

export function Rooms({ app, tab = 'list' }) {
  const { t, go, store } = app;
  const rooms = store.list('room');
  return html`<${Seg} label=${t('tab_rooms')} value=${tab} onChange=${(v) => go(v === 'list' ? 'rooms' : `rooms/${v}`, true)}
      options=${[['list', t('tab_rooms')], ['calendar', t('calendar')], ['orders', t('orders')], ['prices', t('prices')]]} />
    ${tab === 'list' && html`${rooms.length ? html`<div class="board">${rooms.map((r) => html`<${RoomTag} key=${r.id} app=${app} room=${r} />`)}</div>`
      : html`<${Empty} icon="key" title=${t('noRooms')} />`}
      <${Btn} kind=${rooms.length ? 'plain' : 'main'} icon="plus" onClick=${() => go('room/new')}>${t('addRoom')}<//>`}
    ${tab === 'calendar' && html`<${Calendar} app=${app} />`}
    ${tab === 'orders' && html`<${Orders} app=${app} />`}
    ${tab === 'prices' && html`<${Prices} app=${app} />`}`;
}

// ── 日历 ──
function Calendar({ app }) {
  const { t, f, store, today, go } = app;
  const [start, setStart] = useState(addDays(today, -1));
  const N = 14, days = Array.from({ length: N }, (_, i) => addDays(start, i)), end = addDays(start, N);
  const rooms = store.list('room'), bookings = store.list('booking').filter((b) => b.status !== 'cancelled' && b.checkIn < end && b.checkOut > start);
  const weekend = app.settings.weekend || DEFAULT_WEEKEND, hol = store.list('holiday');
  const special = (d) => hol.find((h) => h.start <= d && d <= h.end);
  if (!rooms.length) return html`<${Empty} icon="key" title=${t('noRooms')} />`;
  return html`<div class="pager"><${Btn} icon="back" aria-label=${t('earlier')} onClick=${() => setStart(addDays(start, -7))}>${t('earlier')}<//>
      <${Btn} onClick=${() => setStart(addDays(today, -1))}>${t('today')}<//>
      <${Btn} icon="next" onClick=${() => setStart(addDays(start, 7))}>${t('later')}<//></div>
    <p class="hint">${t('calHint')}</p>
    <div class="cal" style=${`--n:${N}`}>
      <div class="crow head"><span class="rn"></span>${days.map((d) => html`<span class=${`dh ${d === today ? 'now' : ''} ${special(d) ? 'hol' : weekend.includes(weekday(d)) ? 'wkd' : ''}`}>
        <small>${f.wk[weekday(d)]}</small><b>${+d.slice(8)}</b><small>${special(d)?.name?.slice(0, 4) || (d.slice(8) === '01' || d === start ? f.monthShort(d) : '')}</small></span>`)}</div>
      ${rooms.map((r) => html`<div class="crow" key=${r.id}><button class="rn" onClick=${() => go(`room/${r.id}`)}>${r.name}</button>
        ${days.map((d, i) => html`<button class=${`cell ${d === today ? 'now' : ''}`} style=${`grid-column:${i + 2}`} aria-label=${t('bookThis', { room: r.name, day: f.day(d) })}
          onClick=${() => go(`booking/new?room=${r.id}&date=${d}`)}></button>`)}
        ${bookings.filter((b) => b.roomId === r.id).map((b) => {
          const a = Math.max(0, diffDays(start, b.checkIn)), z = Math.min(N, diffDays(start, b.checkOut));
          return html`<button class=${`bar ${b.status}`} style=${`grid-column:${a + 2}/${z + 2}`} onClick=${() => go(`booking/${b.id}`)}>${store.find(b.guestId)?.name}</button>`;
        })}</div>`)}
    </div>
    <div class="legend"><span><i class="bar booked"></i>${t('bs_booked')}</span><span><i class="bar staying"></i>${t('bs_staying')}</span><span><i class="bar done"></i>${t('bs_done')}</span></div>`;
}

// ── 订单列表 ──
export function BookingRow({ app, b, showGuest = true }) {
  const { t, f, store, go } = app;
  const due = dueOf(b, store.list('entry'));
  return html`<li><button class="line" onClick=${() => go(`booking/${b.id}`)}>
    <span><b>${showGuest ? store.find(b.guestId)?.name || t('noName') : f.full(b.checkIn)}</b>
      <small>${store.find(b.roomId)?.name}，${f.day(b.checkIn)} – ${f.day(b.checkOut)}（${t('nNights', { n: diffDays(b.checkIn, b.checkOut) })}）</small></span>
    <span class="end"><b>${f.money(b.total)}</b><small class=${b.status}>${t('bs_' + b.status)}${due > 0 ? `，${t('owes', { m: f.money(due) })}` : ''}</small></span></button></li>`;
}
function Orders({ app }) {
  const { t, store, go } = app;
  const [show, setShow] = useState(30);
  const all = store.list('booking');
  const now = all.filter((b) => ['booked', 'staying'].includes(b.status)).sort((a, b) => (a.checkIn < b.checkIn ? -1 : 1));
  const past = all.filter((b) => ['done', 'cancelled'].includes(b.status)).sort((a, b) => (a.checkIn > b.checkIn ? -1 : 1));
  return html`<${Btn} kind="main" icon="plus" onClick=${() => go('booking/new')}>${t('newBooking')}<//>
    <section><h2>${t('upcoming')}</h2>${now.length ? html`<ul class="lines">${now.map((b) => html`<${BookingRow} key=${b.id} app=${app} b=${b} />`)}</ul>` : html`<p class="calm">${t('noUpcoming')}</p>`}</section>
    ${past.length > 0 && html`<section><h2>${t('past')}</h2><ul class="lines">${past.slice(0, show).map((b) => html`<${BookingRow} key=${b.id} app=${app} b=${b} />`)}</ul>
      ${past.length > show && html`<${Btn} onClick=${() => setShow(show + 50)}>${t('showMore')}<//>`}</section>`}`;
}

// ── 价格 ──
function Prices({ app }) {
  const { t, f, store, go, open, today } = app;
  const rooms = store.list('room'), hol = store.list('holiday').sort((a, b) => (a.start < b.start ? -1 : 1));
  const p = (v) => (v == null ? '—' : f.money(v));
  const edit = (h) => open((close) => html`<${HolidaySheet} app=${app} h=${h} close=${close} />`);
  const wk = app.settings.weekend || DEFAULT_WEEKEND;
  return html`<p class="hint">${t('priceOrder')}</p>
    <section><h2>${t('roomPrices')}</h2>
      ${rooms.length ? html`<div class="scroll"><table class="grid"><thead><tr><th>${t('room')}</th><th>${t('p_normal')}</th><th>${t('p_weekend')}</th><th>${t('p_friend')}</th></tr></thead>
        <tbody>${rooms.map((r) => html`<tr key=${r.id}><td><button class="link" onClick=${() => go(`room/${r.id}/edit`)}>${r.name}</button></td>
          <td>${p(r.price)}</td><td>${p(r.priceWeekend)}</td><td>${p(r.priceFriend)}</td></tr>`)}</tbody></table></div>
        <p class="hint">${t('weekendIs', { days: wk.map((d) => (app.lang === 'zh' ? '星期' : '') + f.wk[d]).join(app.lang === 'zh' ? '、' : ', ') })}</p>`
        : html`<p class="calm">${t('noRooms')}</p>`}</section>
    <section><h2>${t('holidayPrices')}</h2>
      ${hol.length > 0 && html`<ul class="lines">${hol.map((h) => html`<li key=${h.id} class=${h.end < today ? 'old' : ''}><button class="line" onClick=${() => edit(h)}>
        <span><b>${h.name}</b><small>${f.full(h.start)} – ${f.day(h.end)}</small></span>
        <span class="end"><small>${t('size_large')} ${p(h.priceLarge)}</small><small>${t('size_small')} ${p(h.priceSmall)}</small></span></button></li>`)}</ul>`}
      <${Btn} icon="plus" onClick=${() => edit(null)}>${t('addHoliday')}<//></section>`;
}
function HolidaySheet({ app, h, close }) {
  const { t, f, store, today } = app;
  const [v, set] = useState({ name: h?.name || '', start: h?.start || today, end: h?.end || addDays(today, 2), large: moneyInput(h?.priceLarge), small: moneyInput(h?.priceSmall) });
  const [err, setErr] = useState({});
  const up = (k) => (x) => set((o) => ({ ...o, [k]: x, ...(k === 'start' && x > o.end ? { end: x } : {}) }));
  const save = async () => {
    const L = parseMoney(v.large), S = parseMoney(v.small), e = {};
    if (!v.name.trim()) e.name = t('needName');
    if (v.end < v.start) e.end = t('endBeforeStart');
    if (Number.isNaN(L)) e.large = t('badMoney');
    if (Number.isNaN(S)) e.small = t('badMoney');
    if (L == null && S == null) e.large = t('needOnePrice');
    setErr(e);
    if (Object.keys(e).length) return;
    await app.run(() => store.save([{ type: 'holiday', id: h?.id, data: { name: v.name.trim(), start: v.start, end: v.end, priceLarge: L, priceSmall: S } }]), t('saved'));
    close();
  };
  return html`<${Sheet} title=${h ? t('editHoliday') : t('addHoliday')} onClose=${close} closeText=${t('close')}>
    <${Text} label=${t('holidayName')} placeholder=${t('holidayEg')} value=${v.name} onInput=${up('name')} error=${err.name} />
    <div class="two"><${DateInput} label=${t('firstNight')} value=${v.start} onInput=${up('start')} /><${DateInput} label=${t('lastNight')} value=${v.end} onInput=${up('end')} error=${err.end} /></div>
    <div class="two"><${Money} cur=${f.cur} label=${t('largePerNight')} value=${v.large} onInput=${up('large')} error=${err.large} />
      <${Money} cur=${f.cur} label=${t('smallPerNight')} value=${v.small} onInput=${up('small')} error=${err.small} /></div>
    <p class="hint">${t('holidayHint')}</p>
    <${Btn} kind="main" wide onClick=${save}>${t('save')}<//>
    ${h && html`<${Btn} kind="danger" wide icon="trash" onClick=${async () => { if (await app.ask({ title: t('delQ', { x: h.name }), text: t('delText'), yes: t('del'), danger: true })) { await app.run(() => store.remove([h.id]), t('deleted')); close(); } }}>${t('del')}<//>`}<//>`;
}

// ── 单间房 ──
export function RoomPage({ app, id }) {
  const { t, f, store, today, go, act } = app;
  const room = store.find(id);
  if (!room || room._deleted) return html`<${Empty} icon="key" title=${t('notFound')} />`;
  const bookings = store.list('booking'), s = roomStatus(room, bookings, today);
  const mine = bookings.filter((b) => b.roomId === id && ['booked', 'staying'].includes(b.status)).sort((a, b) => (a.checkIn < b.checkIn ? -1 : 1));
  const row = (k, v) => html`<div><dt>${k}</dt><dd>${v == null ? '—' : f.money(v)}</dd></div>`;
  return html`<div class=${`status ${s.status}`}><${Icon} n=${STATUS_ICON[s.status]} s="34" /><b>${t('st_' + s.status)}</b></div>
    ${s.status !== 'occupied' && html`<div class="field"><span class="lbl">${t('changeStatus')}</span>
      <${Seg} label=${t('changeStatus')} value=${room.state || 'ok'} onChange=${(v) => app.run(() => act.roomState(id, v), t('saved'))}
        options=${[['ok', t('st_vacant')], ['cleaning', t('st_cleaning')], ['repair', t('st_repair')]]} /></div>`}
    <${Btn} kind="main" wide icon="plus" onClick=${() => go(`booking/new?room=${id}`)}>${t('bookRoom')}<//>
    <section><h2>${t('prices')}</h2><dl class="facts">${row(t('p_normal'), room.price)}${row(t('p_weekend'), room.priceWeekend)}${row(t('p_friend'), room.priceFriend)}
      <div><dt>${t('roomType')}</dt><dd>${t('size_' + room.size)}</dd></div>${room.note && html`<div><dt>${t('note')}</dt><dd>${room.note}</dd></div>`}</dl>
      <${Btn} icon="edit" onClick=${() => go(`room/${id}/edit`)}>${t('editRoom')}<//></section>
    <section><h2>${t('upcoming')}</h2>${mine.length ? html`<ul class="lines">${mine.map((b) => html`<${BookingRow} key=${b.id} app=${app} b=${b} />`)}</ul>` : html`<p class="calm">${t('noUpcoming')}</p>`}</section>`;
}
export function RoomEdit({ app, id }) {
  const { t, f, store, go } = app;
  const r = id ? store.find(id) : null;
  const [v, set] = useState({ name: r?.name || '', size: r?.size || 'large', price: moneyInput(r?.price), weekend: moneyInput(r?.priceWeekend), friend: moneyInput(r?.priceFriend), note: r?.note || '' });
  const [err, setErr] = useState({});
  const up = (k) => (x) => set((o) => ({ ...o, [k]: x }));
  const save = async () => {
    const P = parseMoney(v.price), W = parseMoney(v.weekend), F = parseMoney(v.friend), e = {}, name = v.name.trim();
    if (!name) e.name = t('needRoomName');
    else if (store.list('room').some((x) => x.id !== id && x.name === name)) e.name = t('sameRoomName');
    if (P == null) e.price = t('needPrice');
    for (const [k, x] of [['price', P], ['weekend', W], ['friend', F]]) if (Number.isNaN(x)) e[k] = t('badMoney');
    setErr(e);
    if (Object.keys(e).length) return;
    const [rid] = await app.run(() => store.save([{ type: 'room', id: id || undefined, data: { name, size: v.size, price: P, priceWeekend: W, priceFriend: F, note: v.note.trim(), state: r?.state || 'ok' } }]), t('saved'));
    go(id ? `room/${rid}` : 'rooms', true);
  };
  const del = async () => {
    if (store.list('booking').some((b) => b.roomId === id && ['booked', 'staying'].includes(b.status))) return app.ask({ title: t('cantDelRoom'), text: t('cantDelRoomText'), yes: t('ok'), only: true });
    if (await app.ask({ title: t('delQ', { x: r.name }), text: t('delRoomText'), yes: t('del'), danger: true })) { await app.run(() => store.remove([id]), t('deleted')); go('rooms', true); }
  };
  return html`<form onSubmit=${(e) => { e.preventDefault(); save(); }}>
    <${Text} label=${t('roomName')} placeholder=${t('roomNameEg')} value=${v.name} onInput=${up('name')} error=${err.name} />
    <div class="field"><span class="lbl">${t('roomType')}</span><${Seg} label=${t('roomType')} value=${v.size} onChange=${up('size')} options=${[['large', t('size_large')], ['small', t('size_small')]]} /></div>
    <${Money} cur=${f.cur} label=${t('p_normalNight')} value=${v.price} onInput=${up('price')} error=${err.price} />
    <${Money} cur=${f.cur} label=${t('p_weekendNight')} hint=${t('blankSame')} value=${v.weekend} onInput=${up('weekend')} error=${err.weekend} />
    <${Money} cur=${f.cur} label=${t('p_friendNight')} hint=${t('blankNoFriend')} value=${v.friend} onInput=${up('friend')} error=${err.friend} />
    <${Text} label=${t('noteOpt')} multiline value=${v.note} onInput=${up('note')} />
    <${Btn} kind="main" wide onClick=${save}>${t('save')}<//>
    ${id && html`<${Btn} kind="danger" wide icon="trash" onClick=${del}>${t('delRoom')}<//>`}</form>`;
}
