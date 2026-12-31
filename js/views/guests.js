import { html, useState } from '../vendor/preact.js';
import { Icon, Btn, Text, Empty } from '../ui.js';
import { dueOf, paidOf } from '../logic.js';
import { BookingRow } from './rooms.js';

export function Guests({ app }) {
  const { t, f, store, go, today } = app;
  const [q, setQ] = useState(''), [show, setShow] = useState(50);
  const guests = store.list('guest'), bookings = store.list('booking');
  const last = {}, count = {};
  for (const b of bookings) if (b.status !== 'cancelled' && b.checkIn <= today) { count[b.guestId] = (count[b.guestId] || 0) + 1; if (!(last[b.guestId] > b.checkIn)) last[b.guestId] = b.checkIn; }
  const s = q.trim().toLowerCase(), digits = s.replace(/\D/g, '');
  const hit = guests.filter((g) => !s || g.name.toLowerCase().includes(s) || (digits && (g.phone || '').replace(/\D/g, '').includes(digits)) || (g.from || '').toLowerCase().includes(s))
    .sort((a, b) => ((last[a.id] || '') > (last[b.id] || '') ? -1 : 1));
  return html`<div class="bar-top"><div class="search"><${Icon} n="search" /><input type="search" aria-label=${t('searchGuest')} placeholder=${t('searchGuest')} value=${q} onInput=${(e) => setQ(e.target.value)} /></div>
      <${Btn} icon="plus" onClick=${() => go('guest/new')}>${t('addGuest')}<//></div>
    ${!guests.length ? html`<${Empty} icon="people" title=${t('noGuests')}><p>${t('noGuestsText')}</p><//>`
      : !hit.length ? html`<p class="calm">${t('noMatch', { q })}</p>`
      : html`<ul class="lines">${hit.slice(0, show).map((g) => html`<li key=${g.id}><button class="line" onClick=${() => go(`guest/${g.id}`)}>
        <span><b>${g.name}${g.friend ? html` <em class="pill">${t('friend')}</em>` : ''}</b><small>${g.phone || t('noPhone')}</small></span>
        <span class="end"><b>${t('nTimes', { n: count[g.id] || 0 })}</b><small>${last[g.id] ? t('lastCame', { day: f.full(last[g.id]) }) : ''}</small></span></button></li>`)}</ul>
        ${hit.length > show && html`<${Btn} onClick=${() => setShow(show + 100)}>${t('showMore')}<//>`}`}`;
}

export function GuestPage({ app, id }) {
  const { t, f, store, go, today } = app;
  const g = store.find(id);
  if (!g || g._deleted) return html`<${Empty} icon="people" title=${t('notFound')} />`;
  const entries = store.list('entry'), list = store.list('booking').filter((b) => b.guestId === id).sort((a, b) => (a.checkIn > b.checkIn ? -1 : 1));
  const spent = list.reduce((s, b) => s + paidOf(b.id, entries), 0), due = list.reduce((s, b) => s + Math.max(0, dueOf(b, entries)), 0);
  return html`<dl class="facts"><div><dt>${t('phone')}</dt><dd>${g.phone || '—'}</dd></div>
      ${g.from && html`<div><dt>${t('from')}</dt><dd>${g.from}</dd></div>`}
      <div><dt>${t('stays')}</dt><dd>${t('nTimes', { n: list.filter((b) => b.status !== 'cancelled' && b.checkIn <= today).length })}</dd></div>
      <div><dt>${t('totalReceived')}</dt><dd>${f.money(spent)}</dd></div>
      ${due > 0 && html`<div class="owe"><dt>${t('unpaid')}</dt><dd>${f.money(due)}</dd></div>`}
      ${g.friend && html`<div><dt>${t('friend')}</dt><dd>${t('friendYes')}</dd></div>`}
      ${g.note && html`<div><dt>${t('note')}</dt><dd>${g.note}</dd></div>`}</dl>
    <div class="two"><${Btn} kind="main" icon="plus" onClick=${() => go(`booking/new?guest=${id}`)}>${t('bookForGuest')}<//>
      ${g.phone && html`<a class="btn" href=${`tel:${g.phone.replace(/[^\d+]/g, '')}`}><${Icon} n="phone" /><span>${t('callShort')}</span></a>`}</div>
    <section><h2>${t('history')}</h2>${list.length ? html`<ul class="lines">${list.map((b) => html`<${BookingRow} key=${b.id} app=${app} b=${b} showGuest=${false} />`)}</ul>` : html`<p class="calm">${t('noHistory')}</p>`}</section>
    <${Btn} icon="edit" onClick=${() => go(`guest/${id}/edit`)}>${t('editGuest')}<//>`;
}

export function GuestEdit({ app, id }) {
  const { t, store, go } = app;
  const g = id ? store.find(id) : null;
  const [v, set] = useState({ name: g?.name || '', phone: g?.phone || '', from: g?.from || '', friend: !!g?.friend, note: g?.note || '' }), [err, setErr] = useState('');
  const up = (k) => (x) => set((o) => ({ ...o, [k]: x }));
  const same = v.phone.replace(/\D/g, '').length > 6 && store.list('guest').find((x) => x.id !== id && (x.phone || '').replace(/\D/g, '') === v.phone.replace(/\D/g, ''));
  const save = async () => {
    if (!v.name.trim()) return setErr(t('needGuest'));
    const [gid] = await app.run(() => store.save([{ type: 'guest', id: id || undefined, data: { ...v, name: v.name.trim(), phone: v.phone.trim(), from: v.from.trim(), note: v.note.trim() } }]), t('saved'));
    go(`guest/${gid}`, true);
  };
  const del = async () => {
    if (store.list('booking').some((b) => b.guestId === id && ['booked', 'staying'].includes(b.status))) return app.ask({ title: t('cantDelGuest'), text: t('cantDelGuestText'), yes: t('ok'), only: true });
    if (await app.ask({ title: t('delQ', { x: g.name }), text: t('delGuestText'), yes: t('del'), danger: true })) { await app.run(() => store.remove([id]), t('deleted')); go('guests', true); }
  };
  return html`<section class="form"><${Text} label=${t('guestName')} value=${v.name} onInput=${(x) => { up('name')(x); setErr(''); }} error=${err} />
    <${Text} label=${t('phoneOpt')} type="tel" inputmode="tel" value=${v.phone} onInput=${up('phone')} hint=${same ? t('samePhone', { name: same.name }) : ''} />
    <${Text} label=${t('fromOpt')} placeholder=${t('fromEg')} value=${v.from} onInput=${up('from')} />
    <label class="check"><input type="checkbox" checked=${v.friend} onChange=${(e) => up('friend')(e.target.checked)} /><span>${t('friendTick')}</span></label>
    <${Text} label=${t('noteOpt')} multiline value=${v.note} onInput=${up('note')} />
    <${Btn} kind="main" wide onClick=${save}>${t('save')}<//>
    ${id && html`<${Btn} kind="danger" wide icon="trash" onClick=${del}>${t('delGuest')}<//>`}</section>`;
}
