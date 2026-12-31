import { html, useState, useMemo } from '../vendor/preact.js';
import { Icon, Btn, Text, Money, Seg, Stepper, DateInput, Empty, Sheet, parseMoney, moneyInput, addDays, diffDays } from '../ui.js';
import { quote, clashOf, paidOf, dueOf, DEFAULT_WEEKEND, isYmd } from '../logic.js';

const DRAFT = 'homestay-draft';
const readDraft = () => { try { return JSON.parse(localStorage.getItem(DRAFT)); } catch { return null; } };
const writeDraft = (v) => { try { v ? localStorage.setItem(DRAFT, JSON.stringify(v)) : localStorage.removeItem(DRAFT); } catch { /* 没有也不影响 */ } };

/** 把每晚的价钱合并成「2 晚 × RM 150 平日」 */
export const groupNights = (nights) => {
  const out = [];
  for (const n of nights) { const k = `${n.reason}|${n.name || ''}|${n.price}`; const g = out.find((x) => x.k === k); g ? g.n++ : out.push({ k, n: 1, ...n }); }
  return out;
};
const Nights = ({ app: { t, f }, nights }) => html`<ul class="nights">${groupNights(nights).map((g) => html`<li><span>${t('nNights', { n: g.n })} × ${f.money(g.price)}</span><small>${g.reason === 'holiday' ? g.name : t('r_' + g.reason)}</small></li>`)}</ul>`;

export function BookingForm({ app, id, query }) {
  const { t, f, store, today, go, act } = app;
  const old = id ? store.find(id) : null;
  const blank = () => {
    const date = isYmd(query?.get('date')) ? query.get('date') : today;
    const g = query?.get('guest') && store.find(query.get('guest'));
    return { checkIn: date, nights: 1, roomId: query?.get('room') || '', guestId: g?.id || '', name: '', phone: '', mode: g?.friend ? 'friend' : 'normal', per: '', total: '', deposit: '', note: '' };
  };
  const draft = useMemo(() => (id || query?.toString() ? null : readDraft()), []);
  const [restored, setRestored] = useState(!!draft);
  const [v, setV] = useState(() => (old
    ? { checkIn: old.checkIn, nights: diffDays(old.checkIn, old.checkOut), roomId: old.roomId, guestId: old.guestId, name: '', phone: '', mode: old.mode,
        per: moneyInput(Math.round(old.total / diffDays(old.checkIn, old.checkOut))), total: moneyInput(old.total), deposit: '', note: old.note || '' }
    : draft || blank()));
  const [err, setErr] = useState({});
  // 填到一半来电话、app 被关掉也不会白填
  const up = (patch) => {
    setErr({});
    setV((o) => { const n = { ...o, ...patch }; if (!id && (n.name || n.guestId || n.deposit || n.note)) writeDraft(n); return n; });
  };

  const checkOut = addDays(v.checkIn, v.nights);
  const rooms = store.list('room'), bookings = store.list('booking'), guests = store.list('guest');
  const opts = { holidays: store.list('holiday'), weekend: app.settings.weekend || DEFAULT_WEEKEND };
  const room = rooms.find((r) => r.id === v.roomId) || (old?.roomId === v.roomId ? store.find(v.roomId) : null);
  const guest = v.guestId ? store.find(v.guestId) : null;
  const clash = (rid) => clashOf(bookings, rid, v.checkIn, checkOut, id);
  // 只改备注或客人时，保留当初谈好的价钱
  const untouched = old && old.roomId === v.roomId && old.checkIn === v.checkIn && old.checkOut === checkOut && old.mode === v.mode;
  const q = room ? (untouched && v.mode !== 'custom' ? { nights: old.nights, total: old.total } : quote(room, v.checkIn, checkOut, { ...opts, mode: v.mode })) : null;
  const total = v.mode === 'custom' ? parseMoney(v.total) : q?.total;

  const setNights = (n) => up({ nights: n, ...(v.mode === 'custom' && parseMoney(v.per) >= 0 && v.per !== '' ? { total: moneyInput(parseMoney(v.per) * n) } : {}) });
  const setMode = (m) => up({ mode: m, ...(m === 'custom' && q ? { total: moneyInput(q.total), per: moneyInput(Math.round(q.total / v.nights)) } : {}) });
  const typed = v.name.trim().toLowerCase();
  const matches = !guest && typed ? guests.filter((g) => g.name.toLowerCase().includes(typed) || (g.phone || '').replace(/\D/g, '').includes(typed.replace(/\D/g, '') || '-')).slice(0, 4) : [];
  const pickGuest = (g) => up({ guestId: g.id, name: '', phone: '', ...(g.friend && v.mode === 'normal' ? { mode: 'friend' } : {}) });

  const save = async () => {
    const e = {}, dep = parseMoney(v.deposit);
    if (!room) e.room = t('needRoom'); else if (clash(room.id)) e.room = t('roomTaken');
    if (!guest && !v.name.trim()) e.name = t('needGuest');
    if (total == null || Number.isNaN(total)) e.total = t('badMoney');
    if (Number.isNaN(dep)) e.deposit = t('badMoney');
    else if (dep > total) e.deposit = t('depositTooBig');
    setErr(e);
    if (Object.keys(e).length) { setTimeout(() => document.querySelector('.err')?.scrollIntoView({ block: 'center', behavior: 'smooth' })); return; }
    const nights = v.mode === 'custom' ? [] : q.nights;
    const bid = await app.run(() => act.saveBooking({ id, roomId: room.id, guest: guest || { name: v.name, phone: v.phone }, checkIn: v.checkIn, checkOut, mode: v.mode, nights, total, note: v.note, deposit: dep || 0, today }), t('bookingSaved'));
    if (!id) writeDraft(null);
    go(`booking/${bid}`, true);
  };

  if (!rooms.length) return html`<${Empty} icon="key" title=${t('noRooms')}><${Btn} kind="main" onClick=${() => go('room/new')}>${t('addRoom')}<//><//>`;
  if (id && !old) return html`<${Empty} icon="book" title=${t('notFound')} />`;
  return html`<div class="bookform">
    ${restored && html`<div class="note"><${Icon} n="file" /><div><strong>${t('draftBack')}</strong><${Btn} onClick=${() => { writeDraft(null); setRestored(false); setV(blank()); }}>${t('startOver')}<//></div></div>`}
    <section><h2>${t('q_when')}</h2>
      <div class="two"><${DateInput} label=${t('checkInDay')} value=${v.checkIn} onInput=${(x) => up({ checkIn: x })} hint=${f.dayWk(v.checkIn)} />
        <${Stepper} t=${t} label=${t('howLong')} value=${v.nights} show=${(n) => t('nNights', { n })} max=${365} onChange=${setNights} /></div>
      <p class="answer">${t('leavesOn', { day: f.dayWk(checkOut) })}</p></section>

    <section><h2>${t('q_room')}</h2>
      <div class="pick" role="radiogroup" aria-label=${t('q_room')}>${rooms.map((r) => {
        const c = clash(r.id), p = quote(r, v.checkIn, checkOut, { ...opts, mode: v.mode === 'custom' ? 'normal' : v.mode });
        return html`<button type="button" role="radio" key=${r.id} aria-checked=${String(v.roomId === r.id)} disabled=${!!c} onClick=${() => up({ roomId: r.id })}>
          <b>${r.name}</b><span>${t('size_' + r.size)}</span><span>${c ? t('takenBy', { name: store.find(c.guestId)?.name || '' }) : r.state === 'repair' ? t('st_repair') : f.money(p.total)}</span></button>`;
      })}</div>${err.room && html`<p class="err" role="alert">${err.room}</p>`}</section>

    <section><h2>${t('q_guest')}</h2>
      ${guest ? html`<div class="chosen"><span><b>${guest.name}</b><small>${guest.phone || t('noPhone')}</small></span><${Btn} onClick=${() => up({ guestId: '' })}>${t('changeGuest')}<//></div>`
        : html`<${Text} label=${t('guestName')} placeholder=${t('guestSearchHint')} value=${v.name} onInput=${(x) => up({ name: x })} error=${err.name} />
          ${matches.length > 0 && html`<ul class="suggest" aria-label=${t('cameBefore')}>${matches.map((g) => html`<li key=${g.id}><button type="button" onClick=${() => pickGuest(g)}><b>${g.name}</b><small>${g.phone}</small><em>${t('cameBefore')}</em></button></li>`)}</ul>`}
          <${Text} label=${t('phoneOpt')} type="tel" inputmode="tel" value=${v.phone} onInput=${(x) => up({ phone: x })} />`}</section>

    <section><h2>${t('q_price')}</h2>
      <${Seg} label=${t('q_price')} value=${v.mode} onChange=${setMode} options=${[['normal', t('m_normal')], ['friend', t('m_friend')], ['custom', t('m_custom')]]} />
      ${v.mode === 'custom' ? html`<div class="two">
          <${Money} cur=${f.cur} label=${t('perNight')} value=${v.per} onInput=${(x) => { const m = parseMoney(x); up({ per: x, ...(m >= 0 && m !== null ? { total: moneyInput(m * v.nights) } : {}) }); }} />
          <${Money} cur=${f.cur} label=${t('totalFor', { n: v.nights })} value=${v.total} error=${err.total} onInput=${(x) => { const m = parseMoney(x); up({ total: x, ...(m >= 0 && m !== null ? { per: moneyInput(Math.round(m / v.nights)) } : {}) }); }} /></div>`
        : q ? html`<${Nights} app=${app} nights=${q.nights} />${v.mode === 'friend' && room.priceFriend == null && html`<p class="hint">${t('noFriendPrice')}</p>`}` : html`<p class="hint">${t('pickRoomFirst')}</p>`}
      ${!id && html`<${Money} cur=${f.cur} label=${t('paidNow')} hint=${t('paidNowHint')} value=${v.deposit} onInput=${(x) => up({ deposit: x })} error=${err.deposit} />`}
      <${Text} label=${t('noteOpt')} multiline value=${v.note} onInput=${(x) => up({ note: x })} /></section>

    <div class="savebar"><span><small>${t('total')}</small><b>${total >= 0 && total != null ? f.money(total) : '—'}</b></span><${Btn} kind="main" icon="check" onClick=${save}>${t('saveBooking')}<//></div></div>`;
}

export function PaySheet({ app, b, close }) {
  const { t, f, store, today, act } = app;
  const due = dueOf(b, store.list('entry'));
  const [amt, setAmt] = useState(due > 0 ? moneyInput(due) : ''), [date, setDate] = useState(today), [err, setErr] = useState('');
  const save = async () => {
    const m = parseMoney(amt);
    if (!(m > 0)) return setErr(t('badMoney'));
    if (m > due && !(await app.ask({ title: t('moreThanDue'), text: t('moreThanDueText', { a: f.money(m), b: f.money(Math.max(0, due)) }), yes: t('saveAnyway') }))) return;
    await app.run(() => act.pay(b, m, date), t('paySaved', { m: f.money(m) }));
    close();
  };
  return html`<${Sheet} title=${t('takePay')} onClose=${close} closeText=${t('close')}>
    <p class="answer">${due > 0 ? t('stillOwes', { m: f.money(due) }) : t('allPaid')}</p>
    <${Money} cur=${f.cur} label=${t('gotHowMuch')} value=${amt} onInput=${(x) => { setAmt(x); setErr(''); }} error=${err} />
    <${DateInput} label=${t('gotWhen')} hint=${f.dayWk(date)} value=${date} onInput=${setDate} />
    <${Btn} kind="main" wide icon="check" onClick=${save}>${t('save')}<//><//>`;
}

export async function checkoutFlow(app, b) {
  const { t, f, store, act, today, ask } = app;
  const due = dueOf(b, store.list('entry')), name = store.find(b.guestId)?.name || '';
  let pay = 0;
  if (due > 0) {
    const a = await ask({ title: t('owesOnLeave', { name, m: f.money(due) }), text: t('gotItNow'), yes: t('gotAll', { m: f.money(due) }), no: t('notYetLeave'), three: true });
    if (a === null) return;
    if (a) pay = due;
  } else if (!(await ask({ title: t('leaveQ', { name }), text: today < b.checkOut ? t('leaveEarly', { day: f.day(b.checkOut) }) : t('leaveText'), yes: t('checkOut') }))) return;
  await app.run(() => act.checkOut(b, today, pay), t('checkedOut'));
}

export function BookingPage({ app, id }) {
  const { t, f, store, today, go, act, open, ask } = app;
  const b = store.find(id);
  if (!b || b._deleted) return html`<${Empty} icon="book" title=${t('notFound')} />`;
  const guest = store.find(b.guestId), room = store.find(b.roomId);
  const pays = store.list('entry').filter((e) => e.bookingId === id), paid = paidOf(id, pays), due = dueOf(b, pays);
  const cancel = async () => {
    if (paid <= 0) { if (await ask({ title: t('cancelQ'), text: t('cancelText'), yes: t('cancelBooking'), danger: true })) await app.run(() => act.cancel(b, 0, today), t('cancelled')); return; }
    open((close) => html`<${CancelSheet} app=${app} b=${b} paid=${paid} close=${close} />`);
  };
  const del = async () => { if (await ask({ title: t('delBookingQ'), text: t('delBookingText', { n: pays.length }), yes: t('del'), danger: true })) { await app.run(() => act.removeBooking(b), t('deleted')); go('rooms/orders', true); } };
  return html`<div class=${`status b-${b.status}`}><${Icon} n=${{ booked: "book", staying: "bed", done: "check", cancelled: "close" }[b.status]} s="34" /><b>${t("bs_" + b.status)}</b></div>
    <dl class="facts">
      <div><dt>${t('guest')}</dt><dd><button class="link" onClick=${() => go(`guest/${b.guestId}`)}>${guest?.name}</button></dd></div>
      <div><dt>${t('room')}</dt><dd>${room?.name}（${t('size_' + room?.size)}）</dd></div>
      <div><dt>${t('checkInDay')}</dt><dd>${f.dayWk(b.checkIn)}</dd></div>
      <div><dt>${t('checkOutDay')}</dt><dd>${f.dayWk(b.checkOut)}（${t('nNights', { n: diffDays(b.checkIn, b.checkOut) })}）</dd></div>
      ${b.note && html`<div><dt>${t('note')}</dt><dd>${b.note}</dd></div>`}</dl>
    <div class="actions">
      ${b.status === 'booked' && b.checkIn <= today && html`<${Btn} kind="main" wide icon="key" onClick=${() => app.run(() => act.checkIn(b), t('checkedIn'))}>${t('checkIn')}<//>`}
      ${b.status === 'staying' && html`<${Btn} kind="main" wide icon="check" onClick=${() => checkoutFlow(app, b)}>${t('checkOut')}<//>`}
      ${guest?.phone && html`<a class="btn wide" href=${`tel:${guest.phone.replace(/[^\d+]/g, '')}`}><${Icon} n="phone" /><span>${t('call', { p: guest.phone })}</span></a>`}</div>
    <section><h2>${t('money')}</h2>
      ${b.mode !== 'custom' && b.nights?.length === diffDays(b.checkIn, b.checkOut) && html`<${Nights} app=${app} nights=${b.nights} />`}
      <dl class="facts"><div><dt>${t('total')}</dt><dd>${f.money(b.total)}</dd></div><div><dt>${t('received')}</dt><dd>${f.money(paid)}</dd></div>
        ${b.status !== 'cancelled' && html`<div class=${due > 0 ? 'owe' : ''}><dt>${due < 0 ? t('overpaid') : t('unpaid')}</dt><dd>${due === 0 ? t('allPaid') : f.money(Math.abs(due))}</dd></div>`}</dl>
      ${pays.length > 0 && html`<ul class="lines">${pays.map((e) => html`<li key=${e.id}><button class="line" onClick=${() => app.editEntry(e)}><span><b>${e.amount < 0 ? t('refund') : t('payment')}</b><small>${f.full(e.date)}</small></span><span class="end"><b>${f.money(e.amount)}</b></span></button></li>`)}</ul>`}
      ${b.status !== 'cancelled' && html`<${Btn} kind=${due > 0 && b.status !== 'booked' ? 'main' : 'plain'} icon="plus" onClick=${() => open((close) => html`<${PaySheet} app=${app} b=${b} close=${close} />`)}>${t('takePay')}<//>`}</section>
    <section class="more"><h2>${t('changeSomething')}</h2>
      ${b.status !== 'cancelled' && html`<${Btn} wide icon="edit" onClick=${() => go(`booking/${id}/edit`)}>${t('editBooking')}<//>`}
      <${Btn} wide onClick=${() => open((close) => html`<${StatusSheet} app=${app} b=${b} close=${close} />`)}>${t('fixStatus')}<//>
      ${b.status === 'booked' && html`<${Btn} wide onClick=${cancel}>${t('cancelBooking')}<//>`}
      <${Btn} wide kind="danger" icon="trash" onClick=${del}>${t('delBooking')}<//></section>`;
}
function StatusSheet({ app, b, close }) {
  const { t, store } = app;
  const set = async (status) => {
    if (b.status === 'cancelled' && clashOf(store.list('booking'), b.roomId, b.checkIn, b.checkOut, b.id)) return app.ask({ title: t('roomTaken'), text: t('roomTakenText'), yes: t('ok'), only: true });
    await app.run(() => store.save([{ type: 'booking', id: b.id, data: { status } }]), t('saved')); close();
  };
  return html`<${Sheet} title=${t('fixStatus')} onClose=${close} closeText=${t('close')}><p class="hint">${t('fixStatusHint')}</p>
    ${['booked', 'staying', 'done'].map((s) => html`<${Btn} wide icon=${s === b.status ? 'check' : undefined} disabled=${s === b.status} onClick=${() => set(s)}>${t('bs_' + s)}<//>`)}<//>`;
}
function CancelSheet({ app, b, paid, close }) {
  const { t, f, act, today } = app;
  const [v, set] = useState(moneyInput(paid)), [err, setErr] = useState('');
  const go = async () => { const m = parseMoney(v) ?? 0; if (Number.isNaN(m) || m > paid) return setErr(t('refundTooBig', { m: f.money(paid) })); await app.run(() => act.cancel(b, m, today), t('cancelled')); close(); };
  return html`<${Sheet} title=${t('cancelQ')} onClose=${close} closeText=${t('close')}><p>${t('refundText', { m: f.money(paid) })}</p>
    <${Money} cur=${f.cur} label=${t('refundHowMuch')} hint=${t('refundHint')} value=${v} onInput=${(x) => { set(x); setErr(''); }} error=${err} />
    <${Btn} kind="danger" wide onClick=${go}>${t('cancelBooking')}<//><//>`;
}
