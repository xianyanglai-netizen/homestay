import { html, useState, useRef } from '../vendor/preact.js';
import { Icon, BOOKING_ICON, Btn, Seg, Empty } from '../ui.js';
import { addDays, addMonths, weekday, roomStatus } from '../logic.js';
import { monthWeeks, monthStart, monthEnd, staysOn, takenOn, weekBars, agenda } from '../calendar.js';
import { STATUS_ICON } from './today.js';
import { useTurn } from '../motion.js';

// 看完订单按返回，还停在刚才那个月、那一天、那间房
let last = null;

export function Calendar({ app }) {
  const { t, f, store, today, prefs, setPref } = app, now = today.slice(0, 7);
  const [at, setAt] = useState(() => (last?.today === today ? last : { today, ym: now, day: today, room: '' }));
  const up = (patch) => setAt((o) => (last = { ...o, ...patch }));
  const setYm = (ym) => up({ ym, day: ym === now ? today : monthStart(ym) });
  const turn = useTurn(at.ym, prefs.calMode);
  if (!store.list('room').length) return html`<${Empty} icon="key" title=${t('noRooms')} />`;
  return html`<${Seg} label=${t('calendar')} value=${prefs.calMode} onChange=${(v) => setPref('calMode', v)} options=${[['month', t('calMonth'), 'cal'], ['list', t('calList'), 'list']]} />
    <div class="monthpager" ref=${turn}><button type="button" aria-label=${t('prevMonth')} onClick=${() => setYm(addMonths(at.ym, -1))}><${Icon} n="back" /></button>
      <b aria-live="polite">${f.month(at.ym)}</b><button type="button" aria-label=${t('nextMonth')} onClick=${() => setYm(addMonths(at.ym, 1))}><${Icon} n="next" /></button></div>
    ${at.ym !== now && html`<${Btn} onClick=${() => setYm(now)}>${t('backToday')}<//>`}
    ${prefs.calMode === 'list' ? html`<${Agenda} key=${at.ym} app=${app} ym=${at.ym} />` : html`<${Month} app=${app} at=${at} up=${up} />`}`;
}

/** 没人住的那一天，房间算什么状态。房间状态是「现在」的：待打扫只对今天有意义，维修中则以后也先提醒 */
const emptyState = (r, bookings, d, today) => (r.state === 'repair' && d >= today ? 'repair' : d === today && roomStatus(r, bookings, today).status === 'cleaning' ? 'cleaning' : 'vacant');

// ── 月历 ──
function Month({ app, at, up }) {
  const { t, f, store, today } = app, { ym, day } = at;
  const rooms = app.rooms(), bookings = store.list('booking'), hol = store.list('holiday');
  const room = rooms.find((r) => r.id === at.room), head = useRef(), hasHol = hol.some((h) => h.start <= monthEnd(ym) && h.end >= monthStart(ym));
  const pick = (d) => { up({ day: d }); // 手机上那天的内容在月历下面，轻轻带到看得见的地方
    setTimeout(() => head.current?.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' })); };
  const num = (st, n) => html`<${Icon} n=${STATUS_ICON[st]} s="15" />${n}`;
  const cell = (d, i) => {
    if (!d) return null;
    const stay = room && staysOn(bookings, room.id, d)[0], taken = room ? 0 : takenOn(rooms, bookings, d), free = rooms.length - taken, h = hol.find((x) => x.start <= d && d <= x.end);
    const word = room ? '' : d < today ? (taken ? t('dayTaken', { n: taken }) : '') : free ? t('dayFree', { n: free }) : t('dayFull');
    const st = room && !stay && d >= today ? emptyState(room, bookings, d, today) : ''; // 只看一间房时，没人住的日子也放图标
    const say = [f.dayWk(d), h?.name, room ? (stay ? `${store.find(stay.guestId)?.name || t('noName')} ${t('bs_' + stay.status)}` : t('st_' + (st || 'vacant'))) : word].filter(Boolean).join('，');
    return html`<button type="button" key=${d} style=${`grid-column:${i + 1}`} aria-label=${say} aria-pressed=${String(d === day)} aria-current=${d === today ? 'date' : undefined} onClick=${() => pick(d)}
      class=${['cday', stay?.status, d === today && 'now', h && 'hol', d < today ? 'gone' : room ? st : free ? 'free' : 'full'].filter(Boolean).join(' ')}><b>${+d.slice(8)}</b>${word && html`<small>${d < today ? num('occupied', taken) : free ? num('vacant', free) : num('occupied')}</small>`}${st && html`<small>${num(st)}</small>`}</button>`;
  };
  return html`<div class="calcols"><section class="card">
      <div class="roompick"><select aria-label=${t('q_room')} value=${room?.id || ''} onChange=${(e) => up({ room: e.target.value })}>${[{ id: '', name: t('allRooms') }, ...rooms].map((r) => html`<option key=${r.id} value=${r.id} selected=${(room?.id || '') === r.id}>${r.name}</option>`)}</select></div>
      <div class="chips roomchips" role="radiogroup" aria-label=${t('q_room')}>${[{ id: '', name: t('allRooms') }, ...rooms].map((r) => html`<button type="button" role="radio" key=${r.id} aria-checked=${String((room?.id || '') === r.id)} onClick=${() => up({ room: r.id })}>${r.name}</button>`)}</div>
      <div class="mcal"><div class="wk" aria-hidden="true">${f.wk.map((w) => html`<span>${w}</span>`)}</div>
        ${monthWeeks(ym).map((w) => html`<div class="wk" key=${w.find(Boolean)}>${room && weekBars(w, bookings, room.id).map(({ b, from, to, start, end }) => html`<span key=${b.id} aria-hidden="true" style=${`grid-column:${from}/${to}`}
          class=${`stay ${b.status} ${start ? 's' : ''} ${end ? 'e' : ''}`}><${Icon} n=${BOOKING_ICON[b.status]} s="16" />${to - from > 1 && html`<span>${store.find(b.guestId)?.name}</span>`}</span>`)}${w.map(cell)}</div>`)}</div>
      <div class="legend">${!room && html`${monthEnd(ym) >= today && html`<span><i class="daykey free"><${Icon} n=${STATUS_ICON.vacant} s="18" /></i>${t('keyFree')}</span><span><i class="daykey full"><${Icon} n=${STATUS_ICON.occupied} s="18" /></i>${t('keyFull')}</span>`}${monthStart(ym) < today && html`<span><i class="daykey"><${Icon} n=${STATUS_ICON.occupied} s="18" /></i>${t('keyTaken')}</span>`}`}${room && [...new Set(monthEnd(ym) >= today ? [emptyState(room, bookings, today, today), room.state === 'repair' ? 'repair' : 'vacant'] : [])].filter((s) => s !== 'cleaning' || ym === today.slice(0, 7)).map((s) => html`<span><i class=${`daykey ${s}`}><${Icon} n=${STATUS_ICON[s]} s="18" /></i>${t('st_' + s)}</span>`)}${room && ['booked', 'staying', 'done'].map((s) => html`<span><i class=${`stay ${s}`}><${Icon} n=${BOOKING_ICON[s]} s="18" /></i>${t('bs_' + s)}</span>`)}${hasHol && html`<span><i class="holdot"></i>${t('dayHol')}</span>`}</div>
    </section>
    <${Day} app=${app} day=${day} rooms=${room ? [room] : rooms} head=${head} /></div>`;
}

/** 选中的那一天：每间房谁住、谁要走、能不能订 */
function Day({ app, day, rooms, head }) {
  const { t, f, store, today, times, go } = app;
  const bookings = store.list('booking'), hol = store.list('holiday').filter((h) => h.start <= day && day <= h.end);
  const name = (b) => store.find(b.guestId)?.name || t('noName');
  const badge = (cls, icon, text) => html`<span class=${`way ${cls}`}><${Icon} n=${icon} s="22" /><b>${text}</b></span>`;
  return html`<section class="card"><div class="dayhead" ref=${head}><h2>${f.dayWk(day)}${day === today ? ` · ${t('today')}` : ''}</h2>${hol.map((h) => html`<span class="holtag" key=${h.id}>${h.name}</span>`)}</div>
    <ul class="lines fadein" key=${day}>${rooms.flatMap((r) => {
      const leaving = bookings.filter((b) => b.roomId === r.id && b.status !== 'cancelled' && b.checkOut === day).map((b) => html`<small key=${b.id}>${t('leavesAt', { name: name(b), time: f.clock(times.outTime) })}</small>`);
      const stays = staysOn(bookings, r.id, day);
      if (stays.length) return stays.map((b) => html`<li key=${b.id}><button type="button" class="line" onClick=${() => go(`booking/${b.id}`)}>${badge(b.status, BOOKING_ICON[b.status], t('bs_' + b.status))}
        <span><b>${r.name}</b><small>${t('untilDay', { name: name(b), day: f.day(b.checkOut) })}</small>${leaving}</span></button></li>`);
      const st = emptyState(r, bookings, day, today);
      return html`<li key=${r.id} class="freeroom">${badge(st, STATUS_ICON[st], t('st_' + st))}<span><b>${r.name}</b>${leaving}</span>
        ${day >= today && st !== 'repair' && html`<${Btn} icon="plus" aria-label=${t('bookThis', { room: r.name, day: f.day(day) })} onClick=${() => go(`booking/new?room=${r.id}&date=${day}`)}>${t('bookShort')}<//>`}</li>`;
    })}</ul></section>`;
}

// ── 日程 ──
function Agenda({ app, ym }) {
  const { t, f, store, today, times, go } = app, now = today.slice(0, 7);
  const [n, setN] = useState(2), [before, setBefore] = useState(false);
  const bookings = store.list('booking'), hol = store.list('holiday');
  const ev = (b, kind) => {
    const done = kind === 'in' ? b.status !== 'booked' : b.status === 'done';
    return html`<button type="button" key=${kind + b.id} class=${`ev ${done ? 'done' : kind}`} onClick=${() => go(`booking/${b.id}`)}><span class="kind"><${Icon} n=${done ? 'check' : kind === 'in' ? 'enter' : 'leave'} s="22" /><b>${t(kind === 'in' ? (done ? 'arrived' : 'checkInDay') : done ? 'bs_done' : 'checkOutDay')}</b></span>
      ${!done && html`<span class="when">${f.clock(kind === 'in' ? times.inTime : times.outTime)}</span>`}<span class="who">${store.find(b.roomId)?.name} · ${store.find(b.guestId)?.name || t('noName')}</span></button>`;
  };
  return html`<${Btn} kind="main" icon="plus" onClick=${() => go('booking/new')}>${t('newBooking')}<//>
    ${Array.from({ length: n }, (_, i) => addMonths(ym, i)).map((m) => {
      const cut = m === now && !before, days = agenda(bookings, hol, cut ? today : monthStart(m), monthEnd(m), today);
      const hidden = cut && today > monthStart(m) && agenda(bookings, hol, monthStart(m), addDays(today, -1)).length > 0;
      return html`<section class="card" key=${m}><h2>${f.month(m)}</h2>
        ${hidden && html`<button type="button" class="link" onClick=${() => setBefore(true)}>${t('showBefore')}</button>`}
        ${days.length ? html`<ol class="agenda">${days.map((x) => html`<li key=${x.date} class=${x.date === today ? 'now' : ''}><div class="d"><b>${+x.date.slice(8)}</b><small>${f.wkDay(x.date)}</small></div>
          <div class="evs">${x.date === today && html`<strong class="todaytag">${t('today')}</strong>`}${x.holidays.map((h) => html`<span class="holtag" key=${h.id}>${h.name}</span>`)}${x.leaving.map((b) => ev(b, 'out'))}${x.arriving.map((b) => ev(b, 'in'))}
            ${!x.leaving.length && !x.arriving.length && html`<p class="hint">${t('noMoves')}</p>`}</div></li>`)}</ol>` : html`<p class="calm">${t('noMovesMonth')}</p>`}</section>`;
    })}
    <${Btn} onClick=${() => setN(n + 1)}>${t('moreMonth', { m: f.month(addMonths(ym, n)) })}<//>`;
}
