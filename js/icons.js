// 首页宫格的彩色图标，全部自己画的。.s 是同色的浅色块，.w 是白色细节，其他是主色（颜色在 app.css 最上面）
import { html } from './vendor/preact.js';

const badge = (minus) => html`<circle class="ring" cx="31" cy="10" r="8.500" /><path class="w" d=${`M26.500 8.700h9v2.600h-9z${minus ? '' : 'M29.700 5.500h2.600v9h-2.600z'}`} />`;
const ART = {
  newBooking: html`<rect class="s" x="4" y="9" width="28" height="18" rx="5" /><rect class="w" x="8" y="15" width="10" height="7" rx="2.500" />
    <rect x="3" y="21" width="34" height="10" rx="3.500" /><rect x="5" y="28" width="4" height="7" rx="1.500" /><rect x="31" y="28" width="4" height="7" rx="1.500" />${badge()}`,
  cost: html`<rect class="s" x="7" y="6" width="22" height="14" rx="4" /><rect x="3" y="12" width="32" height="23" rx="6" /><circle class="w" cx="28" cy="25" r="3" />${badge(1)}`,
  income: html`<rect x="3" y="28" width="25" height="7" rx="3.500" /><rect class="s" x="5" y="19.500" width="25" height="7" rx="3.500" /><rect x="3" y="11" width="25" height="7" rx="3.500" />${badge()}`,
  calendar: html`<rect class="s" x="4" y="8" width="32" height="28" rx="6" /><path d="M10 8h20a6 6 0 0 1 6 6v3H4v-3a6 6 0 0 1 6-6Z" /><rect x="11" y="3.500" width="4" height="8" rx="2" /><rect x="25" y="3.500" width="4" height="8" rx="2" />
    ${[[9, 21], [17.5, 21], [26, 21], [9, 28.5], [17.5, 28.5]].map(([x, y]) => html`<rect x=${x} y=${y} width="5" height="4.500" rx="1.400" />`)}`,
  orders: html`<rect class="s" x="6" y="7" width="28" height="30" rx="5" /><rect x="13" y="3" width="14" height="8" rx="3" />
    <rect x="11.500" y="16.500" width="17" height="3.400" rx="1.700" /><rect x="11.500" y="23" width="17" height="3.400" rx="1.700" /><rect x="11.500" y="29.500" width="10" height="3.400" rx="1.700" />`,
  guests: html`<circle class="s" cx="28" cy="13" r="5.500" /><path class="s" d="M27 21c6.500 0 11 4 11 10.500 0 1.500-1 2.500-2.500 2.500H29Z" />
    <circle cx="15" cy="12" r="7" /><path d="M2.500 32.500C2.500 25.500 8 21.500 15 21.500s12.500 4 12.500 11c0 1.700-1.100 3-2.800 3H5.300c-1.700 0-2.800-1.300-2.800-3Z" />`,
  prices: html`<path class="s" d="M22 3h11a4 4 0 0 1 4 4v11Z" /><path d="M18.500 6H29a4.500 4.500 0 0 1 4.500 4.500V21a4.500 4.500 0 0 1-1.300 3.200L21.700 34.700a4 4 0 0 1-5.700 0L4.800 23.500a4 4 0 0 1 0-5.700L15.300 7.300A4.500 4.500 0 0 1 18.500 6Z" />
    <circle class="w" cx="26.500" cy="13" r="3" /><path class="w" d="m11.300 20.400 1.900-1.900 7.800 7.800-1.900 1.900z" />`,
  report: html`<rect class="s" x="3" y="4" width="34" height="32" rx="6" /><rect x="9" y="20" width="5.500" height="10" rx="1.800" /><rect x="17.250" y="15" width="5.500" height="15" rx="1.800" /><rect x="25.500" y="10" width="5.500" height="20" rx="1.800" />`,
};
export const ColorIcon = ({ n }) => html`<svg class=${`art ${n}`} viewBox="0 0 40 40" aria-hidden="true">${ART[n]}</svg>`;
