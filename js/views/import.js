import { html, useState, useMemo, useRef, useEffect } from '../vendor/preact.js';
import { Icon, Btn, Seg, saveFile } from '../ui.js';
import { COST_CATS, TAX_CAT } from '../logic.js';
import { catName, customCats, isCustom } from '../cats.js';
import { readTable, makeTemplate } from '../excel.js';
import { guess, ready, dateOrder, parseAmount, readItems, planCats, toEntries, totals, FIELDS, MAX_ITEMS } from '../import.js';

const Pick = ({ label, value, options, onChange }) => { const id = useRef(`s${Math.random().toString(36).slice(2)}`).current;
  return html`<div class="field"><label for=${id}>${label}</label><select id=${id} value=${value} onChange=${(e) => onChange(e.target.value)}>${options.map(([v, text]) => html`<option key=${v} value=${v} selected=${String(v) === String(value)}>${text}</option>`)}</select></div>`; };
const letter = (c) => (c > 25 ? String.fromCharCode(64 + Math.floor(c / 26)) : '') + String.fromCharCode(65 + (c % 26));

export function ImportPage({ app }) {
  const { t, f, store } = app;
  const [book, setBook] = useState(null), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [last, setLast] = useState(null), [done, setDone] = useState(null);
  const input = useRef();
  useEffect(() => { store.db.getMeta('lastImport').then((x) => setLast(x || null)); }, [done]);
  const pick = async (e) => {
    const file = e.target.files[0]; e.target.value = ''; if (!file) return;
    setErr(''); setBook(null); setDone(null); setBusy(true);
    try { setBook({ name: file.name, sheets: await readTable(new Uint8Array(await file.arrayBuffer()), file.name), at: 0 }); } catch (x) { console.error(x); setErr(t('im_' + (['oldXls', 'tooBig', 'oldDevice', 'emptyFile'].includes(x.message) ? x.message : 'notExcel'))); }
    setBusy(false);
  };
  const template = () => saveFile(`${t('imTemplateFile')}.xlsx`, makeTemplate(t('tab_money'), [
    { title: t('date'), width: 14, type: 'date' }, { title: t('kind'), width: 11, list: [t('income'), t('cost')] },
    { title: t('item'), width: 24, list: ['room', 'otherIncome', ...COST_CATS, TAX_CAT].map((c) => t('c_' + c)) }, { title: `${t('amount')} (${f.cur})`, width: 14, type: 'money' },
    { title: t('room'), width: 16, list: store.list('room').map((r) => r.name) }, { title: t('note'), width: 36 },
  ]), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  const left = last ? last.ids.filter((id) => { const r = store.find(id); return r && !r._deleted; }) : [];
  const undo = async () => {
    if (!(await app.ask({ title: t('imUndoQ', { n: left.length }), text: t('imUndoText'), yes: t('imUndoYes'), danger: true }))) return;
    await app.run(() => store.remove(left), t('imUndone', { n: left.length })); await store.db.setMeta('lastImport', null); setLast(null); setDone(null);
  };
  const undoBtn = left.length > 0 && html`<${Btn} wide icon="trash" onClick=${undo}>${t('imUndo', { n: left.length })}<//>`;
  const file = html`<input type="file" ref=${input} accept=".xlsx,.xlsm,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange=${pick} hidden />`;

  if (done) return html`<section role="status"><h2><${Icon} n="check" /> ${t('imDone', { n: done.n })}</h2><p>${t('imDoneText')}</p>
    <${Btn} kind="main" wide icon="book" onClick=${() => app.go(`money/entries?ym=${done.ym}`)}>${t('imSee')}<//>
    ${done.more && html`<${Btn} wide icon="next" onClick=${() => { setDone(null); setBook({ ...book, at: done.more }); }}>${t('imNextSheet', { name: book.sheets[done.more].name })}<//>`}
    <${Btn} wide icon="file" onClick=${() => { setDone(null); setBook(null); }}>${t('imAnother')}<//>${undoBtn}</section>`;
  return html`<section><h2>${t('imStep1')}</h2><p>${t('imIntro')}</p>${file}
      <${Btn} kind=${book ? 'plain' : 'main'} wide icon="file" disabled=${busy} onClick=${() => input.current.click()}>${busy ? t('imReading') : book ? t('imOther') : t('imPick')}<//>
      ${book && html`<p class="hint">${book.name}</p>`}${err && html`<p class="err" role="alert">${err}</p>`}</section>
    ${book ? html`${book.sheets.length > 1 && html`<section><h2>${t('imSheet')}</h2><div class="chips" role="radiogroup" aria-label=${t('imSheet')}>${book.sheets.map((s, i) => html`<button type="button" role="radio" key=${i} aria-checked=${String(i === book.at)} onClick=${() => setBook({ ...book, at: i })}>${s.name}</button>`)}</div></section>`}
        <${SheetImport} key=${`${book.name}${book.at}`} app=${app} sheet=${book.sheets[book.at]} onDone=${(n, ym) => setDone({ n, ym, more: book.at + 1 < book.sheets.length ? book.at + 1 : 0 })} />`
      : html`<section><h2>${t('imNew')}</h2><p>${t('imNewText')}</p>${!globalThis.HOMESTAY_DEMO && html`<${Btn} wide icon="list" onClick=${template}>${t('imTemplate')}<//>`}</section>
        ${undoBtn && html`<section><h2>${t('imLast')}</h2><p>${t('imLastText', { d: f.time(last.at), n: left.length })}</p>${undoBtn}</section>`}`}`;
}

function SheetImport({ app, sheet, onDone }) {
  const { t, f, store, today } = app, { rows, merges } = sheet;
  const first = useMemo(() => guess(rows), [rows]);
  const [map, setMap] = useState(first.map), [open, setOpen] = useState(!ready(first.map)), [sign, setSign] = useState(''), [order, setOrder] = useState(''), [edit, setEdit] = useState({}), [dups, setDups] = useState(false), [all, setAll] = useState(false), [saving, setSaving] = useState(false);
  const head = first.head, body = rows.slice(head + 1), entries = store.list('entry'), rooms = store.list('room');
  const width = rows.reduce((n, r) => Math.max(n, r.length), 0), sample = (c) => body.find((r) => r[c] != null && r[c] !== '')?.[c];
  const cols = Array.from({ length: width }, (_, c) => [c, `${letter(c)}　${String((head >= 0 && rows[head][c]) || sample(c) || '').slice(0, 24)}`]).filter(([c]) => (head >= 0 && rows[head][c]) || sample(c) != null);
  const ord = dateOrder(map.date == null ? [] : body.map((r) => r[map.date])), needSign = map.amount != null && map.kind == null;
  const signNow = sign || (needSign && body.some((r) => parseAmount(r[map.amount]) < 0) ? 'signed' : 'out'), orderNow = order || ord.order, ok = ready(map);
  const read = useMemo(() => (ok ? readItems(rows, { head, map, merges, order: orderNow, sign: signNow, rooms, today }) : { items: [], skipped: [] }), [rows, map, orderNow, signNow, store.version]);
  const plan = planCats(read.items, entries).map((p) => (edit[p.key] ? { ...p, cat: edit[p.key], sure: isCustom(edit[p.key]) } : p));
  const out = toEntries(read.items, plan, entries), dupN = out.filter((x) => x.dup).length, list = dups ? out : out.filter((x) => !x.dup), sum = totals(list);
  const setCol = (k, v) => setMap((m) => { const n = { ...m }; if (v === '') delete n[k]; else { for (const x of FIELDS) if (n[x] === +v) delete n[x]; n[k] = +v; if (k === 'amount') { delete n.income; delete n.cost; } if (k === 'income' || k === 'cost') delete n.amount; } return n; });
  const catOpts = (p) => { const base = p.kind === 'in' ? ['room', 'otherIncome'] : [...COST_CATS, TAX_CAT, ...customCats(entries)], own = p.kind === 'out' && p.name.length <= 20 ? `x:${p.name}` : null;
    const l = base.map((c) => [c, catName(t, c)]); for (const c of [own, p.cat]) if (c && !l.some(([v, n]) => v === c || n === catName(t, c))) l.push([c, t('imNewCat', { name: catName(t, c) })]); return l; };
  const save = async () => {
    setSaving(true);
    try {
      const ids = await app.run(() => store.save(list.map((x) => ({ type: 'entry', data: x.data }))));
      await store.db.setMeta('lastImport', { at: Date.now(), ids }); onDone(list.length, sum.to.slice(0, 7)); scrollTo(0, 0);
    } catch { setSaving(false); }
  };
  const real = read.skipped.filter((x) => x.why !== 'total');
  return html`<section><h2>${t('imStep2')}</h2>
      ${ok ? html`<ul class="colmap">${FIELDS.filter((k) => map[k] != null).map((k) => html`<li key=${k}><b>${t('imf_' + k)}</b><span>${cols.find(([c]) => c === map[k])?.[1]}</span></li>`)}</ul>` : html`<p class="err">${t('imNeedCols')}</p>`}
      ${open ? html`<div class="two">${FIELDS.map((k) => html`<${Pick} key=${k} label=${t('imf_' + k)} value=${map[k] ?? ''} options=${[['', t('imNone')], ...cols]} onChange=${(v) => setCol(k, v)} />`)}</div><p class="hint">${t('imColHint')}</p>` : html`<${Btn} icon="edit" onClick=${() => setOpen(true)}>${t('imFixCols')}<//>`}
      ${ok && needSign && html`<div class="field"><span class="lbl">${t('imSign')}</span><${Seg} label=${t('imSign')} value=${signNow} onChange=${setSign} options=${[['out', t('imAllOut')], ['in', t('imAllIn')], ['signed', t('imSigned')]]} /></div>`}
      ${ok && ord.unsure && html`<div class="field"><span class="lbl">${t('imOrder', { d: body.map((r) => r[map.date]).find((v) => typeof v === 'string' && /^\s*\d{1,2}[/.\-]\d{1,2}[/.\-]/.test(v)) })}</span><${Seg} label=${t('imOrderShort')} value=${orderNow} onChange=${setOrder} options=${[['dmy', t('imDmy')], ['mdy', t('imMdy')]]} /></div>`}</section>
    ${plan.length > 0 && html`<section><h2>${t('imCats')}</h2><p class="hint">${t('imCatsHint')}</p><div class="catmap">${plan.map((p) => html`<${Pick} key=${p.key} label=${`${p.name}（${t(p.kind === 'in' ? 'income' : 'cost')}，${t('imN', { n: p.n })}）`} value=${p.cat} options=${catOpts(p)} onChange=${(v) => setEdit({ ...edit, [p.key]: v })} />`)}</div></section>`}
    ${ok && html`<section><h2>${t('imStep3')}</h2>
      ${list.length ? html`<dl class="facts imsum"><div><dt>${t('imCount')}</dt><dd>${t('imN', { n: list.length })}</dd></div><div><dt>${t('imRange')}</dt><dd>${f.full(sum.from)} – ${f.full(sum.to)}</dd></div>
          <div><dt>${t('income')}</dt><dd>${f.money(sum.income)}</dd></div><div><dt>${t('cost')}</dt><dd>${f.money(sum.cost)}</dd></div></dl>
        <ul class="lines">${list.slice(0, all ? 100 : 5).map((x) => html`<li key=${`${x.row}${x.data.kind}`} class="imrow"><span><b>${catName(t, x.data.cat)}</b><small>${[f.full(x.data.date), store.find(x.data.roomId)?.name, x.data.note].filter(Boolean).join('，')}</small></span><b class=${x.data.kind}>${x.data.kind === 'in' ? (x.data.amount < 0 ? '' : '+') : '−'}${f.money(x.data.amount)}</b></li>`)}</ul>
        ${list.length > 5 && !all && html`<button type="button" class="link" onClick=${() => setAll(true)}>${t(list.length > 100 ? 'imShow100' : 'imShowAll')}</button>`}` : html`<p class="calm">${t(dupN ? 'imOnlyDups' : 'imNothing')}</p>`}
      ${dupN > 0 && html`<div class="note warn"><${Icon} n="warn" /><div><strong>${t('imDups', { n: dupN })}</strong><p>${t('imDupsText')}</p><label class="check"><input type="checkbox" checked=${dups} onChange=${(e) => setDups(e.target.checked)} /> ${t('imDupsToo')}</label></div></div>`}
      ${real.length > 0 && html`<details class="skips"><summary>${t('imSkipped', { n: real.length })}</summary><ul class="lines">${real.slice(0, 100).map((x) => html`<li key=${x.row} class="imrow"><span><b>${t('imRow', { n: x.row })}：${t('imw_' + x.why)}</b><small>${x.text}</small></span></li>`)}</ul></details>`}
      ${list.length > MAX_ITEMS ? html`<p class="err" role="alert">${t('imTooMany', { n: MAX_ITEMS })}</p>` : list.length > 0 && html`<${Btn} kind="main" wide icon="check" disabled=${saving} onClick=${save}>${t('imGo', { n: list.length })}<//><p class="hint">${t('imSafe')}</p>`}</section>`}`;
}
