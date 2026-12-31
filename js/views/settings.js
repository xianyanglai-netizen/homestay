import { html, useState, useEffect, useRef } from '../vendor/preact.js';
import { Icon, Btn, Text, Seg, Empty, saveFile } from '../ui.js';
import { makeBackup, readBackup, DEFAULT_WEEKEND } from '../logic.js';
import { entryTitle } from './money.js';

export function Settings({ app }) {
  const { t, go, prefs, setPref, settings, store, sync, f } = app;
  const [name, setName] = useState(settings.name || ''), wk = settings.weekend || DEFAULT_WEEKEND;
  const shared = (data) => app.run(() => store.save([{ type: 'settings', id: 'settings-main', data }]), t('saved'));
  // 民宿名称：停下来就自动存，不用先点别的地方。拼音还没选好字时不存，清空了也等离开才存
  const typing = useRef({}), saveName = (v) => { const s = typing.current, n = v.trim(); clearTimeout(s.timer); s.next = null; if (n !== (s.saved ?? settings.name ?? '')) { s.saved = n; shared({ name: n }).catch(() => { s.saved = undefined; }); } };
  const later = (v) => { const s = typing.current; clearTimeout(s.timer); s.next = v; if (!s.ime && v.trim()) s.timer = setTimeout(() => s.save(v), 700); };
  typing.current.save = saveName;
  useEffect(() => () => { const s = typing.current; clearTimeout(s.timer); if (s.next != null) s.save(s.next); }, []);
  const row = (to, icon, title, sub) => html`<li><button class="line" onClick=${() => go(to)}><${Icon} n=${icon} /><span><b>${title}</b><small>${sub}</small></span><${Icon} n="next" s="20" /></button></li>`;
  return html`<section><h2>${t('looks')}</h2>
      <div class="field"><span class="lbl">语言 / Language</span><${Seg} label="Language" value=${prefs.lang} onChange=${(v) => setPref('lang', v)} options=${[['zh', '中文'], ['en', 'English']]} /></div>
      <div class="field"><span class="lbl">${t('textSize')}</span><${Seg} label=${t('textSize')} value=${prefs.size} onChange=${(v) => setPref('size', v)} options=${[['normal', t('sizeN')], ['large', t('sizeL')], ['xlarge', t('sizeXL')]]} /></div>
      <p class="hint">${t('looksHint')}</p></section>
    <section><h2>${t('dataSafe')}</h2><ul class="lines nav">
      ${row('settings/cloud', 'cloud', t('cloud'), app.syncText.text)}
      ${!globalThis.HOMESTAY_DEMO && row('settings/backup', 'file', t('backup'), app.lastBackup ? t('lastBackup', { d: f.time(app.lastBackup) }) : t('neverBackup'))}
      ${row('money/import', 'list', t('import'), t('importSub'))}
      ${row('settings/trash', 'trash', t('trash'), t('trashSub'))}</ul></section>
    <section><h2>${t('remindShort')}</h2><ul class="lines nav">${row('settings/remind', 'bell', t('remind'), prefs.remind === 'on' ? t('remindOn') : t('remindSub'))}</ul></section>
    <section><h2>${t('homestay')}</h2>
      <${Text} label=${t('homestayName')} hint=${t('homestayNameHint')} value=${name} onInput=${(v) => { setName(v); later(v); }} onBlur=${(e) => saveName(e.target.value)} enterkeyhint="done"
        onCompositionStart=${() => { typing.current.ime = true; }} onCompositionEnd=${(e) => { typing.current.ime = false; later(e.target.value); }} onKeyDown=${(e) => { if (e.key === 'Enter' && !e.isComposing) e.target.blur(); }} />
      <div class="field"><span class="lbl">${t('weekendNights')}</span><div class="chips week">${[1, 2, 3, 4, 5, 6, 0].map((d) => html`<button type="button" role="checkbox" aria-checked=${String(wk.includes(d))}
        onClick=${() => shared({ weekend: wk.includes(d) ? wk.filter((x) => x !== d) : [...wk, d] })}>${f.wk[d]}</button>`)}</div><p class="hint">${t('weekendHint')}</p></div></section>
    ${!globalThis.HOMESTAY_DEMO && html`<section><h2>${t('install')}</h2><${Install} app=${app} /></section>`}`;
}

function Install({ app }) {
  const { t, installEvent } = app;
  if (matchMedia('(display-mode: standalone)').matches || navigator.standalone) return html`<p class="calm"><${Icon} n="check" /> ${t('installed')}</p>`;
  const ios = /iPhone|iPad/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  const android = /Android/.test(navigator.userAgent);
  return html`${installEvent && html`<${Btn} kind="main" icon="device" onClick=${() => installEvent.prompt()}>${t('installNow')}<//>`}
    <ol class="steps">${(ios ? ['ios1', 'ios2', 'ios3'] : android ? ['and1', 'and2'] : ['win1', 'win2']).map((k) => html`<li>${t(k)}</li>`)}</ol>`;
}

export function Cloud({ app }) {
  const { t, f, sync, syncText, ask } = app, s = sync.state;
  const [email, setEmail] = useState(''), [pw, setPw] = useState(''), [err, setErr] = useState('');
  const login = async () => {
    setErr('');
    if (!email.trim() || !pw) return setErr(t('needLogin'));
    try { await sync.signIn(email.trim(), pw); setPw(''); app.toast(t('signedIn')); } catch (e) {
      const c = String(e.code || e.message);
      setErr(t(/network/.test(c) ? 'e_network' : /too-many/.test(c) ? 'e_many' : /credential|password|user-not|invalid-email|user-disabled/.test(c) ? 'e_wrong' : 'e_config', { c }));
    }
  };
  if (s.phase === 'off') return html`<div class="status"><${Icon} n="cloud" s="34" /><b>${t('cloudOff')}</b></div><p>${app.demo ? t('demoNoCloud') : t('cloudOffText')}</p>`;
  if (s.phase === 'signedOut' || s.phase === 'starting') return html`<p>${t('loginText')}</p>
    ${s.error === 'otherAccount' && html`<p class="err" role="alert">${t('e_other')}</p>`}
    <form onSubmit=${(e) => { e.preventDefault(); }}><${Text} label=${t('email')} type="email" name="email" autocomplete="username" inputmode="email" value=${email} onInput=${setEmail} />
    <${Text} label=${t('password')} type="password" name="password" autocomplete="current-password" value=${pw} onInput=${setPw} error=${err} />
    <${Btn} kind="main" wide type="submit" onClick=${login}>${t('signIn')}<//></form>`;
  const code = s.error || '';
  return html`<div class=${`status ${s.phase === 'ok' ? 'vacant' : s.phase === 'error' ? 'bad' : ''}`}><${Icon} n=${s.phase === 'error' ? 'warn' : 'cloud'} s="34" /><b>${syncText.text}</b></div>
    ${s.phase === 'error' && html`<p class="note danger"><${Icon} n="warn" /><span>${t(/permission/.test(code) ? 'e_perm' : /not-found|failed-precondition/.test(code) ? 'e_nodb' : /exhausted/.test(code) ? 'e_quota' : 'e_sync', { c: code })}</span></p>`}
    <dl class="facts"><div><dt>${t('account')}</dt><dd>${s.email}</dd></div><div><dt>${t('waitingUp')}</dt><dd>${t('nItems', { n: s.pending })}</dd></div><div><dt>${t('lastSync')}</dt><dd>${s.lastSync ? f.time(s.lastSync) : '—'}</dd></div></dl>
    <div class="btnrow"><${Btn} kind="main" wide onClick=${() => sync.syncNow()}>${t('syncNow')}<//>
    <${Btn} wide onClick=${async () => { if (await ask({ title: t('fullCheck'), text: t('fullCheckText'), yes: t('start') })) await sync.fullCheck(); }}>${t('fullCheck')}<//>
    <${Btn} wide onClick=${async () => { if (await ask({ title: t('signOutQ'), text: s.pending ? t('signOutPending', { n: s.pending }) : t('signOutText'), yes: t('signOut') })) await sync.signOut(); }}>${t('signOut')}<//></div>`;
}

export function Backup({ app }) {
  const { t, f, store, ask } = app;
  const [snaps, setSnaps] = useState([]), [err, setErr] = useState('');
  const load = () => store.db.snapshotKeys().then((k) => setSnaps(k.reverse()));
  useEffect(() => { load(); }, [store.version]);
  const doBackup = async () => {
    if (await saveFile(`${t('fileBackup')}-${app.today}.json`, JSON.stringify(makeBackup(store.raw())), 'application/json')) { await app.markBackup(); app.toast(t('backupDone')); }
  };
  const restore = async (list, when) => {
    if (!(await ask({ title: t('restoreQ', { d: when }), text: t('restoreText', { n: list.length }), yes: t('restoreYes') }))) return;
    const n = await app.run(() => store.restoreFrom(list)); app.toast(t('restored', { n })); load();
  };
  const pick = async (e) => {
    const file = e.target.files[0]; e.target.value = ''; setErr('');
    if (!file) return;
    try { const b = readBackup(await file.text()); await restore(b.records, f.time(Date.parse(b.exportedAt))); } catch (x) { setErr(t('e_' + (['notBackup', 'newerBackup', 'damagedBackup'].includes(x.message) ? x.message : 'notBackup'))); }
  };
  return html`<section><h2>${t('backupFile')}</h2><p>${t('backupText')}</p><${Btn} kind="main" wide icon="file" onClick=${doBackup}>${t('makeBackup')}<//>
      <label class="btn wide"><${Icon} n="file" /><span>${t('fromFile')}</span><input type="file" accept=".json,application/json" onChange=${pick} hidden /></label>${err && html`<p class="err" role="alert">${err}</p>`}</section>
    <section><h2>${t('autoSnaps')}</h2><p>${t('autoSnapsText')}</p>${snaps.length ? html`<ul class="lines">${snaps.map((at) => html`<li key=${at}><button class="line" onClick=${async () => { const s = await store.db.getSnapshot(at); restore(s.records, f.time(at)); }}>
      <span><b>${f.time(at)}</b></span><span class="end">${t('goBackTo')}</span></button></li>`)}</ul>` : html`<p class="calm">${t('noSnaps')}</p>`}</section>`;
}

export function Trash({ app }) {
  const { t, f, store } = app, seen = new Set(), items = [];
  const label = (r) => { const d = { ...r.data, id: r.id };
    if (r.type === 'room' || r.type === 'guest' || r.type === 'holiday') return d.name;
    if (r.type === 'booking') return `${store.find(d.guestId)?.name || ''}，${store.find(d.roomId)?.name || ''}，${f.full(d.checkIn)}`;
    return `${entryTitle(app, d)}　${f.money(d.amount || 0)}，${f.full(d.date)}`; };
  const order = ['booking', 'guest', 'room', 'holiday', 'entry'];
  for (const r of store.trash().sort((a, b) => b.updatedAt - a.updatedAt || order.indexOf(a.type) - order.indexOf(b.type))) if (!seen.has(r.delBatch)) { seen.add(r.delBatch); items.push(r); }
  if (!items.length) return html`<${Empty} icon="trash" title=${t('trashEmpty')} />`;
  return html`<p class="hint">${t('trashText')}</p><ul class="todo">${items.slice(0, 200).map((r) => html`<li key=${r.id}><div class="what"><b>${label(r)}</b><span>${t('ty_' + r.type)}，${t('deletedAt', { d: f.time(r.updatedAt) })}</span></div>
    <${Btn} onClick=${() => app.run(() => store.restore(r.delBatch), t('putBackDone'))}>${t('putBack')}<//></li>`)}</ul>`;
}
