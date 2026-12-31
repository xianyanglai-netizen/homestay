import { html, useState } from '../vendor/preact.js';
import { Icon, Btn, Text, Money as MoneyInput, Seg, DateInput, Empty, Sheet, parseMoney, moneyInput, saveFile } from '../ui.js';
import { summarize, trend, occupancy, addMonths, COST_CATS, TAX_CAT, toCsv, dueOf } from '../logic.js';
import { useTurn } from '../motion.js';
import { catName, catIcon, customCats, makeCat } from '../cats.js';

export function MoneyPage({ app, tab = 'overview', start }) {
  const { t, go, open } = app;
  const [ym, setYm] = useState(/^\d{4}-\d{2}$/.test(start || '') ? start : app.today.slice(0, 7));
  const add = (kind) => open((close) => html`<${EntrySheet} app=${app} kind=${kind} close=${close} />`);
  return html`<${Seg} label=${t('tab_money')} value=${tab} onChange=${(v) => go(v === 'overview' ? 'money' : `money/${v}`, true)}
      options=${[['overview', t('overview')], ['entries', t('entries')], ['report', t('report')], ['tax', t('tax')]]} />
    ${(tab === 'overview' || tab === 'entries') && html`<div class="two noprint"><${Btn} kind="main" icon="minus" onClick=${() => add('out')}>${t('addCost')}<//><${Btn} icon="plus" onClick=${() => add('in')}>${t('addIncome')}<//></div>
      <${MonthPager} app=${app} ym=${ym} set=${setYm} />`}
    ${tab === 'overview' && html`<${Overview} app=${app} ym=${ym} setYm=${setYm} />`}
    ${tab === 'entries' && html`<${Entries} app=${app} ym=${ym} /><${Btn} icon="file" onClick=${() => go('money/import')}>${t('import')}<//>`}
    ${tab === 'report' && html`<${Report} app=${app} ym=${ym} setYm=${setYm} />`}
    ${tab === 'tax' && html`<${Tax} app=${app} />`}`;
}
const MonthPager = ({ app: { t, f, today }, ym, set }) => html`<div class="monthpager noprint" ref=${useTurn(ym)}><button aria-label=${t('prevMonth')} onClick=${() => set(addMonths(ym, -1))}><${Icon} n="back" /></button>
  <b aria-live="polite">${f.month(ym)}</b><button aria-label=${t('nextMonth')} disabled=${ym >= today.slice(0, 7)} onClick=${() => set(addMonths(ym, 1))}><${Icon} n="next" /></button></div>`;

function Overview({ app, ym, setYm }) {
  const { t, f, store, today } = app;
  const entries = store.list('entry'), bookings = store.list('booking'), rooms = store.list('room');
  const m = summarize(entries, ym), prev = summarize(entries, addMonths(ym, -1)), occ = occupancy(rooms, bookings, ym, today);
  const owed = bookings.filter((b) => b.status !== 'booked').reduce((s, b) => s + Math.max(0, dueOf(b, entries)), 0);
  const cats = Object.entries(m.byCat).sort((a, b) => b[1] - a[1]), byRoom = Object.entries(m.byRoom).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  const diff = m.profit - prev.profit;
  return html`<section><div class="result ${m.profit < 0 ? 'neg' : 'pos'}"><small>${m.profit < 0 ? t('lossMonth') : t('profitMonth')}</small><b>${f.money(Math.abs(m.profit))}</b>
      ${prev.count > 0 && html`<span>${diff === 0 ? t('sameAsLast') : t(diff > 0 ? 'betterThanLast' : 'worseThanLast', { m: f.money(Math.abs(diff)) })}</span>`}</div>
    <div class="month"><span>${t('income')}<b>${f.money(m.income)}</b></span><span>${t('cost')}<b>${f.money(m.cost)}</b></span>
      <span>${t('occupancy')}<b>${occ ? `${Math.round(occ.rate * 100)}%` : '—'}</b></span></div></section>
    ${owed > 0 && html`<p class="note warn"><${Icon} n="warn" /><span>${t('owedTotal', { m: f.money(owed) })}</span></p>`}
    <section><h2>${t('sixMonths')}</h2><${Bars} app=${app} data=${trend(entries, ym >= addMonths(today.slice(0, 7), -5) ? today.slice(0, 7) : ym)} sel=${ym} onPick=${setYm} /></section>
    <section><h2>${t('whereSpent')}</h2>${cats.length ? html`<${HBars} f=${f} rows=${cats.map(([k, v]) => [catName(t, k), v])} cls="out" />` : html`<p class="calm">${t('noCostMonth')}</p>`}</section>
    <section><h2>${t('whichRoom')}</h2>${byRoom.length ? html`<${HBars} f=${f} rows=${byRoom.map(([k, v]) => [store.find(k)?.name || t('noRoom'), v])} cls="in" />` : html`<p class="calm">${t('noIncomeMonth')}</p>`}</section>`;
}

const nice = (v) => { if (v <= 0) return 100; const p = 10 ** Math.floor(Math.log10(v)); return [1, 2, 4, 5, 10].map((x) => x * p).find((x) => x >= v); };
function Bars({ app: { t, f }, data, sel, onPick }) {
  const W = 360, H = 200, L = 46, B = 26, T = 8, top = nice(Math.max(...data.flatMap((d) => [d.income, d.cost])) / 100), slot = (W - L) / data.length;
  const y = (sen) => T + (H - T - B) * (1 - Math.max(0, sen) / 100 / top);
  const bar = (x, sen, cls) => { const h = H - B - y(sen), r = Math.min(4, h); return h > 0.3 && html`<path class=${cls} d=${`M${x} ${H - B}v${-(h - r)}q0 ${-r} ${r} ${-r}h${16 - 2 * r}q${r} 0 ${r} ${r}v${h - r}z`} />`; };
  const [hover, setHover] = useState(null), d = data.find((x) => x.ym === (hover || sel)) || data.at(-1);
  return html`<div class="chart"><div class="legend"><span><i class="in"></i>${t('income')}</span><span><i class="out"></i>${t('cost')}</span></div>
    <svg viewBox=${`0 0 ${W} ${H}`} role="group" aria-label=${t('sixMonths')} onMouseLeave=${() => setHover(null)}>
      ${[0, 0.5, 1].map((k) => html`<line x1=${L} x2=${W} y1=${y(k * top * 100)} y2=${y(k * top * 100)} class="axis" /><text x=${L - 6} y=${y(k * top * 100) + 4} text-anchor="end">${(k * top).toLocaleString('en')}</text>`)}
      ${data.map((m, i) => { const x = L + i * slot, c = x + slot / 2; return html`<g class=${`mon ${m.ym === sel ? 'sel' : ''}`} role="button" tabindex="0" aria-label=${`${f.month(m.ym)}：${t('income')} ${f.money(m.income)}，${t('cost')} ${f.money(m.cost)}`}
        onClick=${() => onPick(m.ym)} onKeyDown=${(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onPick(m.ym))} onMouseEnter=${() => setHover(m.ym)}>
        <rect class="hit" x=${x + 1} y="0" width=${slot - 2} height=${H} rx="6" />${bar(c - 17, m.income, 'in')}${bar(c + 1, m.cost, 'out')}
        <text x=${c} y=${H - 8} text-anchor="middle">${f.monthShort(m.ym)}</text></g>`; })}</svg>
    <p class="readout" aria-live="polite"><b>${f.month(d.ym)}</b><span>${t('income')} ${f.money(d.income)}</span><span>${t('cost')} ${f.money(d.cost)}</span><span>${d.profit < 0 ? t('loss') : t('profit')} ${f.money(Math.abs(d.profit))}</span></p></div>`;
}
const HBars = ({ rows, f, cls }) => { const max = Math.max(...rows.map((r) => r[1])); return html`<ul class="hbars">${rows.map(([n, v]) => html`<li><span>${n}</span><b>${f.money(v)}</b><i class=${cls} style=${`width:${Math.max(1, (v / max) * 100)}%`}></i></li>`)}</ul>`; };

// ── 明细 ──
export const entryTitle = (app, e) => {
  const { t, store } = app;
  if (e.kind === 'in' && e.cat === 'room') { const b = e.bookingId && store.find(e.bookingId); const who = b && store.find(b.guestId)?.name; return `${e.amount < 0 ? t('refund') : t('c_room')}${who ? `　${who}` : ''}`; }
  return catName(t, e.cat);
};
function Entries({ app, ym }) {
  const { t, f, store } = app;
  const list = store.list('entry').filter((e) => e.date.startsWith(ym)).sort((a, b) => (a.date === b.date ? b._createdAt - a._createdAt : a.date > b.date ? -1 : 1));
  if (!list.length) return html`<${Empty} icon="book" title=${t('noEntries')} />`;
  const days = [...new Set(list.map((e) => e.date))];
  return html`${days.map((d) => html`<section key=${d} class="day"><h3>${f.dayWk(d)}</h3><ul class="lines">${list.filter((e) => e.date === d).map((e) => html`<li key=${e.id}><button class="line" onClick=${() => app.editEntry(e)}>
    <span><b>${entryTitle(app, e)}</b><small>${[store.find(e.roomId)?.name, e.note].filter(Boolean).join('，')}</small></span>
    <span class="end"><b class=${e.kind}>${e.kind === 'in' ? (e.amount < 0 ? '' : '+') : '−'}${f.money(e.amount)}</b></span></button></li>`)}</ul></section>`)}`;
}

export function EntrySheet({ app, e, kind: k0, cat: c0, close }) {
  const { t, f, store, today } = app;
  const kind = e?.kind || k0, linked = !!e?.bookingId, refund = e?.amount < 0;
  const [v, set] = useState({ amount: e ? moneyInput(Math.abs(e.amount)) : '', cat: e?.cat || c0 || (kind === 'in' ? 'otherIncome' : ''), date: e?.date || today, note: e?.note || '', roomId: e?.roomId || '', own: '' }), [err, setErr] = useState({});
  const up = (key) => (x) => { setErr({}); set((o) => ({ ...o, [key]: x })); };
  // 「自定义」选中时 cat 是 '+'，保存时才变成真正的种类
  const cats = kind === 'in' ? ['room', 'otherIncome'] : [...COST_CATS, TAX_CAT, ...customCats(store.list('entry'))];
  const chip = (c, icon, text) => html`<button type="button" role="radio" key=${c} aria-checked=${String(v.cat === c)} onClick=${() => up('cat')(c)}><${Icon} n=${icon} />${text}</button>`;
  const save = async () => {
    const m = parseMoney(v.amount), x = {}, cat = v.cat === '+' ? makeCat(v.own, store.list('entry')) : v.cat;
    if (!(m > 0)) x.amount = t('badMoney');
    if (!v.cat) x.cat = t('needCat'); else if (!cat) x.own = t('needName');
    setErr(x); if (Object.keys(x).length) return;
    await app.run(() => store.save([{ type: 'entry', id: e?.id, data: { kind, amount: refund ? -m : m, cat, date: v.date, note: v.note.trim(), roomId: v.roomId || undefined } }]), t('savedMoney', { m: f.money(m) }));
    close();
  };
  const del = async () => { if (await app.ask({ title: t('delEntryQ'), text: linked ? t('delLinkedText') : t('delText'), yes: t('del'), danger: true })) { await app.run(() => store.remove([e.id]), t('deleted')); close(); } };
  return html`<${Sheet} title=${e ? t('editEntry') : kind === 'in' ? t('addIncome') : t('addCost')} onClose=${close} closeText=${t('close')}>
    <${MoneyInput} cur=${f.cur} label=${refund ? t('refundHowMuch') : t('howMuch')} value=${v.amount} onInput=${up('amount')} error=${err.amount} autofocus=${!e} />
    ${!linked && html`<div class="field"><span class="lbl">${t('whatFor')}</span><div class="chips cats" role="radiogroup" aria-label=${t('whatFor')}>${cats.map((c) => chip(c, catIcon(c), catName(t, c)))}${kind === 'out' && chip('+', 'edit', t('ownCat'))}</div>
      ${err.cat && html`<p class="err" role="alert">${err.cat}</p>`}</div>
      ${v.cat === '+' && html`<${Text} label=${t('ownCatName')} placeholder=${t('ownCatEg')} hint=${t('ownCatHint')} maxlength="20" autofocus value=${v.own} onInput=${up('own')} error=${err.own} />`}`}
    <${DateInput} label=${t('whichDay')} hint=${f.dayWk(v.date)} value=${v.date} onInput=${up('date')} />
    <${Text} label=${t('noteOpt')} value=${v.note} onInput=${up('note')} />
    <${Btn} kind="main" wide icon="check" onClick=${save}>${t('save')}<//>
    ${linked && html`<${Btn} wide onClick=${() => { close(); app.go(`booking/${e.bookingId}`); }}>${t('seeBooking')}<//>`}
    ${e && html`<${Btn} kind="danger" wide icon="trash" onClick=${del}>${t('del')}<//>`}<//>`;
}

// ── 报表 ──
function reportRows(app, period) {
  const { t, store } = app, s = summarize(store.list('entry'), period), rows = [];
  rows.push(['h', t('income')]);
  for (const [id, v] of Object.entries(s.byRoom).sort((a, b) => b[1] - a[1])) rows.push(['r', `${t('c_room')} ${store.find(id)?.name || t('noRoom')}`, v]);
  if (s.otherIncome) rows.push(['r', t('c_otherIncome'), s.otherIncome]);
  rows.push(['t', t('totalIncome'), s.income], ['h', t('cost')]);
  for (const [c, v] of Object.entries(s.byCat).sort((a, b) => b[1] - a[1])) rows.push(['r', catName(t, c), v]);
  rows.push(['t', t('totalCost'), s.cost], ['n', s.profit < 0 ? t('loss') : t('profit'), s.profit]);
  if (s.tax) rows.push(['r', t('taxPaidLine'), s.tax]);
  return rows;
}
const exportCsv = (app, period) => {
  const { t, store } = app;
  const rows = reportRows(app, period).map(([k, n, v]) => [n, v == null ? '' : v / 100]);
  const list = store.list('entry').filter((e) => e.date.startsWith(period)).sort((a, b) => (a.date < b.date ? -1 : 1));
  const detail = list.map((e) => [e.date, e.kind === 'in' ? t('income') : t('cost'), entryTitle(app, e).replace('　', ' '), store.find(e.roomId)?.name || '', (e.kind === 'in' ? e.amount : -e.amount) / 100, e.note || '']);
  return saveFile(`${t('fileReport')}-${period}.csv`, toCsv([[t('report'), period], [], ...rows, [], [t('date'), t('kind'), t('item'), t('room'), `${t('amount')} (${app.f.cur})`, t('note')], ...detail]), 'text/csv');
};
const ReportTable = ({ app, period, title }) => html`<div class="paper"><h2>${app.settings.name || t0(app)}</h2><p>${title}</p>
  <table class="report"><tbody>${reportRows(app, period).map(([k, n, v]) => html`<tr class=${k}><th scope="row" colspan=${k === 'h' ? 2 : 1}>${n}</th>${k !== 'h' && html`<td>${app.f.money2(v)}</td>`}</tr>`)}</tbody></table>
  <p class="hint">${app.t('cashBasis')}</p></div>`;
const t0 = (app) => app.t('appName');
const Exports = ({ app, period }) => !globalThis.HOMESTAY_DEMO && html`<div class="two noprint"><${Btn} icon="file" onClick=${() => print()}>${app.t('printPdf')}<//><${Btn} icon="file" onClick=${() => exportCsv(app, period)}>${app.t('exportExcel')}<//></div>`;

function YearPager({ app: { t, today }, y, set }) {
  return html`<div class="monthpager noprint" ref=${useTurn(y)}><button aria-label=${t('prevYear')} onClick=${() => set(y - 1)}><${Icon} n="back" /></button><b aria-live="polite">${t('yearN', { y })}</b><button aria-label=${t('nextYear')} disabled=${y >= +today.slice(0, 4)} onClick=${() => set(y + 1)}><${Icon} n="next" /></button></div>`;
}
function Report({ app, ym, setYm }) {
  const { t, f, today } = app;
  const [by, setBy] = useState('month'), [y, setY] = useState(+today.slice(0, 4));
  const period = by === 'month' ? ym : String(y);
  return html`<div class="noprint"><${Seg} label=${t('reportBy')} value=${by} onChange=${setBy} options=${[['month', t('byMonth')], ['year', t('byYear')]]} /></div>
    ${by === 'month' ? html`<${MonthPager} app=${app} ym=${ym} set=${setYm} />` : html`<${YearPager} app=${app} y=${y} set=${setY} />`}
    <${ReportTable} app=${app} period=${period} title=${by === 'month' ? f.month(ym) : t('yearN', { y })} /><${Exports} app=${app} period=${period} />`;
}

// ── 报税 ──
function Tax({ app }) {
  const { t, f, store, today, open } = app;
  // 每年 1 至 6 月通常在报前一年的税
  const [y, setY] = useState(+today.slice(0, 4) - (+today.slice(5, 7) <= 6 ? 1 : 0));
  const entries = store.list('entry'), s = summarize(entries, String(y)), paid = entries.filter((e) => e.cat === TAX_CAT && e.date.startsWith(String(y)));
  return html`<p class="noprint">${t('taxIntro')}</p><${YearPager} app=${app} y=${y} set=${setY} />
    <${ReportTable} app=${app} period=${String(y)} title=${t('taxTitle', { y })} /><${Exports} app=${app} period=${String(y)} />
    <section class="noprint"><h2>${t('taxPaid')}</h2>${paid.length ? html`<ul class="lines">${paid.map((e) => html`<li key=${e.id}><button class="line" onClick=${() => app.editEntry(e)}><span><b>${f.full(e.date)}</b><small>${e.note}</small></span><span class="end"><b>${f.money(e.amount)}</b></span></button></li>`)}</ul>` : html`<p class="calm">${t('noTaxPaid')}</p>`}
      <${Btn} icon="plus" onClick=${() => open((close) => html`<${EntrySheet} app=${app} kind="out" cat="tax" close=${close} />`)}>${t('addTaxPaid')}<//></section>
    <section class="noprint"><h2>${t('taxTips')}</h2><ul class="tips"><li>${t('tip_declare')}</li><li>${t('tip_keep')}</li><li>${t('tip_ttx')}${store.list('room').length >= 5 ? html` <b>${t('tip_ttx5', { n: store.list('room').length })}</b>` : ''}</li><li>${t('tip_ask')}</li></ul></section>`;
}
