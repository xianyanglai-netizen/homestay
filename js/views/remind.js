import { html, useState } from '../vendor/preact.js';
import { Icon, Btn, Field, Seg, Sheet } from '../ui.js';
import { turnOn } from '../push.js';
import { upcoming, notify, notifyState, REMIND_DAYS } from '../reminders.js';
import { addDays, diffDays } from '../logic.js';

/** 首页卡片：接下来几天谁几点来、谁几点走 */
export function Upcoming({ app }) {
  const { t, f, store, today, go, times } = app, list = upcoming(store.list('booking'), today, times);
  return html`<section class="card"><div class="cardhead"><h2>${t('nextDays', { n: REMIND_DAYS })}</h2>
      <button type="button" class="link" onClick=${() => go('settings/remind')}><${Icon} n="bell" s="22" /> ${t('remindShort')}</button></div>
    ${!list.length ? html`<p class="calm"><${Icon} n="check" /> ${t('noNextDays', { n: REMIND_DAYS })}</p>`
      : html`<ul class="lines">${list.map(({ kind, date, time, b }) => html`<li key=${kind + b.id}><button type="button" class="line" onClick=${() => go(`booking/${b.id}`)}>
        <span class=${`way ${kind}`}><${Icon} n=${kind === 'in' ? 'enter' : 'leave'} s="22" /><b>${t(kind === 'in' ? 'checkInDay' : 'checkOutDay')}</b></span>
        <span><b>${date === addDays(today, 1) ? t('tomorrow') : f.dayWk(date)} ${f.clock(time)}</b><small>${store.find(b.roomId)?.name} · ${store.find(b.guestId)?.name || t('noName')}</small></span></button></li>`)}</ul>`}</section>`;
}

/** 右上角的铃铛。红色数字是还没看过的消息 */
export const Bell = ({ app, count, onOpen }) => html`<button type="button" class="bell" aria-haspopup="dialog" aria-label=${count ? app.t('bellNew', { n: count }) : app.t('messages')}
  onClick=${(e) => onOpen(Math.round(e.currentTarget.getBoundingClientRect().bottom))}><${Icon} n="bell" s="28" />${count > 0 && html`<b key=${count}>${count > 99 ? '99+' : count}</b>`}</button>`;

/** 按铃铛出来的小窗：手机从上面滑下来，电脑在铃铛下面 */
export function Messages({ app, list, fresh, drop, close }) {
  const { t, f, store, today, go } = app, open = (to) => { close(); go(to); };
  const when = (m) => (m.stage === 'late' ? t(m.kind === 'in' ? 'lateArrive' : 'lateLeave', { n: diffDays(m.date, today) }) : `${t(m.stage === 'today' ? 'today' : 'tomorrow')} ${f.clock(m.time)}`);
  return html`<${Sheet} title=${t('messages')} closeText=${t('close')} drop=${drop} onClose=${close}>
    ${!list.length ? html`<p class="calm"><${Icon} n="check" /> ${t('noMessages')}</p>`
      : html`<ul class="lines">${list.map((m) => html`<li key=${m.key}><button type="button" class="line" onClick=${() => open(`booking/${m.b.id}`)}>
        <span class=${`way ${m.kind}`}><${Icon} n=${m.kind === 'in' ? 'enter' : 'leave'} s="22" /><b>${t(m.kind === 'in' ? 'checkInDay' : 'checkOutDay')}</b></span>
        <span class="msg"><b class=${m.stage}>${when(m)}${fresh.includes(m.key) && html` <i class="newtag">${t('newTag')}</i>`}</b><small>${store.find(m.b.roomId)?.name} · ${store.find(m.b.guestId)?.name || t('noName')}</small></span></button></li>`)}</ul>`}<//>`;
}

export function Remind({ app }) {
  const { t, f, prefs, setPref, times, store } = app;
  const [state, setState] = useState(notifyState), on = prefs.remind === 'on' && state === 'granted';
  const turn = async (v) => {
    if (v === 'off') return setPref('remind', 'off');
    let s = notifyState();
    if (s === 'default') s = await Notification.requestPermission();
    setState(s);
    if (s === 'granted') { setPref('remind', 'on'); app.toast(t('remindOn')); }
  };
  const push = on && prefs.push === 'on';
  const test = async () => { try { if (push && await turnOn(store, prefs, true)) return app.toast(t('pushTestSent')); await notify(t('remindTestTitle'), t('remindTestBody'), '#/settings/remind', () => {}); } catch (e) { console.error(e); app.toast(t('remindFail'), true); } };
  const time = (k, label) => html`<${Field} label=${label} hint=${f.clock(times[k])}>${(id) => html`<input id=${id} type="time" value=${times[k]} onChange=${(e) => e.target.value && e.target.value !== times[k] && app.run(() => store.save([{ type: 'settings', id: 'settings-main', data: { [k]: e.target.value } }]), t('saved'))} />`}<//>`;
  return html`<section><h2>${t('timesTitle')}</h2><div class="two">${time('inTime', t('inTime'))}${time('outTime', t('outTime'))}</div><p class="hint">${t('timesHint')}</p></section>
    <section class="form"><h2>${t('remindHere')}</h2><div class="field"><span class="lbl">${t('remindSwitch')}</span>
        <${Seg} label=${t('remindSwitch')} value=${on ? 'on' : 'off'} onChange=${turn} options=${[['off', t('off')], ['on', t('on')]]} />
        ${state === 'unsupported' ? html`<p class="err" role="alert">${t('remindNoSupport')}</p>` : state === 'denied' ? html`<p class="err" role="alert">${t('remindDenied')}</p>` : html`<p class="hint">${t('remindDevice')}</p>`}</div>
      <div class="field"><span class="lbl">${t('lead')}</span><${Seg} label=${t('lead')} value=${prefs.lead} onChange=${(v) => setPref('lead', v)}
        options=${[['0', t('lead0')], ['30', t('lead30')], ['60', t('lead60')], ['120', t('lead120')]]} /></div>
      ${on && html`<${Btn} wide icon="bell" onClick=${test}>${t('remindTest')}<//>`}</section>
    ${push ? html`<div class="note"><${Icon} n="check" /><div><strong>${t('pushOn')}</strong><p>${t('pushOnText')}</p></div></div>`
      : html`<div class="note warn"><${Icon} n="warn" /><div><strong>${t('remindLimit')}</strong><p>${t(on || app.demo ? 'remindLimitText' : 'pushHow')}</p></div></div>`}`;
}
