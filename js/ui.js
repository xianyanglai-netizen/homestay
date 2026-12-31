// 共用的画面零件
import { html, useState, useEffect, useRef } from './vendor/preact.js';
import { formatMoney, parseMoney, moneyInput, addDays, diffDays, weekday } from './logic.js';

const P = {
  home: 'M3 11.5 12 4l9 7.5M5.5 9.8V20h13V9.8M10 20v-5.5h4V20',
  key: 'M8 15.5a4.5 4.5 0 1 1 4.2-2.9L21 12v3h-2.5v2.5h-3V15h-3.6A4.5 4.5 0 0 1 8 15.5ZM7.5 11h.01',
  people: 'M9 11.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM2.5 20c.4-3.6 3-5.5 6.500-5.500s6.100 1.900 6.500 5.500M16 5a3.300 3.300 0 0 1 0 6.300M18 14.800c2 .7 3.200 2.500 3.500 5.200',
  book: 'M5 4h12a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2V4ZM5 17.500A2 2 0 0 1 7 16h12M9 8h6M9 11.500h6',
  gear: 'M12 15.200a3.200 3.200 0 1 0 0-6.400 3.200 3.200 0 0 0 0 6.400ZM12 3v2.500M12 18.500V21M3 12h2.500M18.500 12H21M5.600 5.600l1.800 1.800M16.600 16.600l1.800 1.800M18.400 5.600l-1.800 1.800M7.400 16.600l-1.800 1.800',
  grip: 'M5 8.500h14M5 12h14M5 15.500h14', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', check: 'm5 12.500 4.500 4.500L19 7.500',
  back: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7', close: 'M6 6l12 12M18 6 6 18',
  bed: 'M3 19v-6h18v6M3 16.500h18M5 13V7h14v6M8.500 10h7',
  broom: 'M14 4l-3 7M7.500 11h7l2 9h-11l2-9ZM9.500 20l.5-4M13.500 20l-.5-4',
  wrench: 'M14.500 9.500 5 19M20 7.500a4.500 4.500 0 0 1-6 4.200L11.800 9.500A4.500 4.500 0 0 1 16.500 4L14.500 6.500 17.500 9.500 20 7.500Z',
  cloud: 'M7 18.500a4.500 4.500 0 0 1-.4-9A5.500 5.500 0 0 1 17.200 10a4.300 4.300 0 0 1-.2 8.500H7Z',
  warn: 'M12 4 2.800 19.500h18.400L12 4ZM12 10v4.500M12 17h.01',
  phone: 'M6 3.500h3.500l1.500 4.500-2 1.500a11 11 0 0 0 5.500 5.500l1.500-2 4.500 1.500V18a2.500 2.500 0 0 1-2.700 2.500A16 16 0 0 1 3.500 6.200 2.500 2.500 0 0 1 6 3.500Z',
  file: 'M6 3.500h8l4 4V20.500H6v-17ZM13.500 3.500V8H18M9 12.500h6M9 16h6',
  trash: 'M4.500 7h15M9 7V4.500h6V7M6.500 7l1 13h9l1-13M10 11v5M14 11v5',
  search: 'M10.500 17a6.500 6.500 0 1 0 0-13 6.500 6.500 0 0 0 0 13ZM15.500 15.500 20.500 20.500',
  edit: 'M4 20l1-4.500L16 4.500l3.500 3.500L8.500 19 4 20Z', device: 'M7 2.500h10v19H7zM10.500 18.500h3',
  cal: 'M4 5.500h16v15H4zM4 10h16M8.500 3v4M15.500 3v4', list: 'M9 6.500h11M9 12h11M9 17.500h11M4.500 6.500h.01M4.500 12h.01M4.500 17.500h.01',
  bell: 'M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 1.500h-15L6 16.500ZM10 20.500h4M12 5V3.500',
  enter: 'M13 4h6v16h-6M4 12h10M10 8l4 4-4 4', leave: 'M11 4H5v16h6M10 12h10M16 8l4 4-4 4',
  bolt: 'M13 3 5.500 13.500H11L10 21l8.500-11H13V3Z', basket: 'M4 9.500h16L18.500 20h-13L4 9.500ZM8.500 9.500 11 4M15.500 9.500 13 4M9.500 13v4M14.500 13v4',
  wifi: 'M3 9.500a13 13 0 0 1 18 0M6.200 13a8.500 8.500 0 0 1 11.600 0M9.300 16.300a4 4 0 0 1 5.400 0M12 19.500h.01',
  sofa: 'M5 11V7.500A2.500 2.500 0 0 1 7.500 5h9A2.500 2.500 0 0 1 19 7.500V11M3 12.500a2 2 0 0 1 4 0V15h10v-2.500a2 2 0 0 1 4 0V18H3v-5.500ZM5.500 18v2M18.500 18v2',
  person: 'M12 11.500a3.700 3.700 0 1 0 0-7.400 3.700 3.700 0 0 0 0 7.400ZM5 20.500c.5-4 3.200-6 7-6s6.500 2 7 6',
  megaphone: 'M4 10v4h3l8 4.500v-13L7 10H4ZM18.500 9.500a4 4 0 0 1 0 5M7.500 14.500 9 20h2.500l-1.200-4', shield: 'M12 3.500 5 6v5.500c0 4.300 2.800 7.500 7 9 4.200-1.500 7-4.700 7-9V6l-7-2.500ZM9 12l2.200 2.200 4-4.200',
  dots: 'M5 12a.8.8 0 1 0 1.600 0A.8.8 0 0 0 5 12ZM11.200 12a.8.8 0 1 0 1.600 0 .8.8 0 0 0-1.600 0ZM17.400 12a.8.8 0 1 0 1.600 0 .8.8 0 0 0-1.600 0Z',
  receipt: 'M6 3.500h12v17l-2-1.500-2 1.500-2-1.500-2 1.500-2-1.500-2 1.500v-17ZM9 8h6M9 12h6', coin: 'M12 20.500a8.500 8.500 0 1 0 0-17 8.500 8.500 0 0 0 0 17ZM9 12h6M12 9v6',
  tag: 'M4 4.500h7.500L20 13l-7 7-9-8.500v-7ZM8 8.500h.01',
};
export const Icon = ({ n, s = 26 }) => html`<svg class="icon" width=${s} height=${s} viewBox="0 0 24 24" fill="none"
  stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d=${P[n]} /></svg>`;

export function Btn({ icon, kind = 'plain', wide, children, ...p }) {
  // 防止连按两下记成两笔
  const [busy, setBusy] = useState(false);
  const alive = useRef(true);
  useEffect(() => () => { alive.current = false; }, []);
  const onClick = async (e) => {
    if (busy) return;
    const r = p.onClick?.(e);
    if (r?.then) { setBusy(true); try { await r; } finally { alive.current && setBusy(false); } }
  };
  return html`<button type="button" ...${p} class=${`btn ${kind} ${wide ? 'wide' : ''}`} onClick=${onClick} disabled=${busy || p.disabled}>
    ${icon && html`<${Icon} n=${icon} />`}<span>${children}</span></button>`;
}

let uid = 0;
export const useId = () => useState(() => `f${++uid}`)[0];

export function Field({ label, hint, error, children }) {
  const id = useId();
  return html`<div class=${`field ${error ? 'bad' : ''}`}>
    <label for=${id}>${label}</label>
    ${children(id)}
    ${error ? html`<p class="err" role="alert">${error}</p>` : hint ? html`<p class="hint">${hint}</p>` : null}
  </div>`;
}
export const Text = ({ label, hint, error, value, onInput, ...p }) => html`<${Field} label=${label} hint=${hint} error=${error}>
  ${(id) => (p.multiline
    ? html`<textarea id=${id} rows="2" value=${value ?? ''} onInput=${(e) => onInput(e.target.value)}></textarea>`
    : html`<input id=${id} type="text" autocomplete="off" ...${p} value=${value ?? ''} onInput=${(e) => onInput(e.target.value)} />`)}<//>`;

/** 金额输入：value / onInput 都是文字，保存时才用 parseMoney 转成仙 */
export const Money = ({ label, hint, error, value, onInput, cur, ...p }) => html`<${Field} label=${label} hint=${hint} error=${error}>
  ${(id) => html`<div class="money"><span>${cur}</span><input id=${id} type="text" inputmode="decimal" autocomplete="off"
    placeholder="0" ...${p} value=${value ?? ''} onInput=${(e) => onInput(e.target.value)} onFocus=${(e) => e.target.select()} /></div>`}<//>`;

export const DateInput = ({ label, hint, error, value, onInput, ...p }) => html`<${Field} label=${label} hint=${hint} error=${error}>
  ${(id) => html`<input id=${id} type="date" ...${p} value=${value} onChange=${(e) => e.target.value && onInput(e.target.value)} />`}<//>`;

export const Seg = ({ label, value, options, onChange }) => html`<div class="seg" role="radiogroup" aria-label=${label}>
  ${options.map(([v, text, icon, cls]) => html`<button type="button" role="radio" class=${cls} aria-checked=${String(v === value)} onClick=${() => onChange(v)}>${icon && html`<${Icon} n=${icon} s="22" />`}${text}</button>`)}</div>`;

export const Stepper = ({ label, value, min = 1, max = 60, onChange, show, t }) => html`<div class="field"><span class="lbl">${label}</span>
  <div class="stepper"><button type="button" aria-label=${t('less')} disabled=${value <= min} onClick=${() => onChange(value - 1)}><${Icon} n="minus" /></button>
  <output aria-live="polite">${show(value)}</output>
  <button type="button" aria-label=${t('more')} disabled=${value >= max} onClick=${() => onChange(value + 1)}><${Icon} n="plus" /></button></div></div>`;

/** 从下面滑出来的小窗（电脑上在中间）。有 drop 就从上面滑下来；电脑上贴着按钮下面，drop 是离画面顶端多远 */
export function Sheet({ title, onClose, children, closeText, drop }) {
  const ref = useRef();
  useEffect(() => { const d = ref.current; d.showModal(); return () => d.open && d.close(); }, []);
  return html`<dialog ref=${ref} class=${`sheet ${drop == null ? '' : 'drop'}`} style=${drop == null ? undefined : `--drop:${drop}px`} aria-label=${title}
    onClick=${(e) => drop != null && e.target === ref.current && onClose()} onCancel=${(e) => { e.preventDefault(); onClose(); }}>
    <header><h2>${title}</h2><button type="button" class="x" aria-label=${closeText} onClick=${onClose}><${Icon} n="close" /></button></header>
    <div class="body">${children}</div></dialog>`;
}

export const Empty = ({ icon, title, children }) => html`<div class="empty"><${Icon} n=${icon} s="44" /><p class="big">${title}</p>${children}</div>`;

export const BOOKING_ICON = { booked: 'book', staying: 'bed', done: 'check', cancelled: 'close' };

// ── 显示格式 ──
export const makeFmt = (lang, cur) => {
  const wk = lang === 'zh' ? ['日', '一', '二', '三', '四', '五', '六'] : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const mon = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const p = (s) => s.split('-').map(Number);
  return {
    cur, wk,
    money: (sen) => formatMoney(sen, cur),
    money2: (sen) => formatMoney(sen, cur, true),
    wkDay: (s) => (lang === 'zh' ? '周' : '') + wk[weekday(s)],
    day: (s) => { const [, m, d] = p(s); return lang === 'zh' ? `${m}月${d}日` : `${d} ${mon[m - 1]}`; },
    dayWk: (s) => { const [, m, d] = p(s); const w = wk[weekday(s)]; return lang === 'zh' ? `${m}月${d}日 星期${w}` : `${w}, ${d} ${mon[m - 1]}`; },
    full: (s) => { const [y, m, d] = p(s); return lang === 'zh' ? `${y}年${m}月${d}日` : `${d} ${mon[m - 1]} ${y}`; },
    month: (s) => { const [y, m] = p(s); return lang === 'zh' ? `${y}年${m}月` : `${mon[m - 1]} ${y}`; },
    monthShort: (s) => { const m = p(s)[1]; return lang === 'zh' ? `${m}月` : mon[m - 1]; },
    /** '15:00' → 下午3:00 / 3:00 pm */
    clock: (hm) => { const [h, m] = hm.split(':').map(Number), x = `${h % 12 || 12}:${String(m).padStart(2, '0')}`; return lang === 'zh' ? `${h < 12 ? '上午' : h === 12 ? '中午' : '下午'}${x}` : `${x} ${h < 12 ? 'am' : 'pm'}`; },
    time: (ms) => new Date(ms).toLocaleString(lang === 'zh' ? 'zh-CN' : 'en-GB', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }),
  };
};
export { parseMoney, moneyInput, addDays, diffDays };

/** 存文件：手机用系统的「分享」存到 Drive / iCloud / WhatsApp，电脑直接下载 */
export async function saveFile(name, text, type) {
  const file = new File([text], name, { type });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: name }); return true; } catch (e) { if (e.name === 'AbortError') return false; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file); a.download = name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  return true;
}
