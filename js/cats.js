// 支出的种类：固定的那几种，加上家人自己取名的（纯计算，方便测试）
import { TEXT } from './i18n.js';
import { COST_CATS, TAX_CAT } from './logic.js';

// 自己取名的种类直接存在账目原本的 cat 栏位，前面加 x: 分开，例如 'x:宠物用品'
const MARK = 'x:';
export const isCustom = (cat) => !!cat?.startsWith(MARK);
export const catName = (t, cat) => (isCustom(cat) ? cat.slice(MARK.length) : t('c_' + cat));

/** 用过的自定义种类，最近用的排前面。没有账目在用就自然消失 */
export function customCats(entries) {
  const last = {};
  for (const e of entries) if (e.kind === 'out' && isCustom(e.cat) && !(last[e.cat] > e.date)) last[e.cat] = e.date;
  return Object.keys(last).sort((a, b) => (last[a] === last[b] ? (a < b ? -1 : 1) : last[a] > last[b] ? -1 : 1));
}
/** 把打的名字变成种类。跟现有的同名（中英文、大小写都比）就用现有的，账才不会分成两份。空白回传 null */
export function makeCat(name, entries) {
  const s = String(name ?? '').trim().replace(/\s+/g, ' '), low = s.toLowerCase();
  if (!s) return null;
  return [...COST_CATS, TAX_CAT].find((c) => TEXT['c_' + c].some((x) => x.toLowerCase() === low))
    || customCats(entries).find((c) => c.slice(MARK.length).toLowerCase() === low) || MARK + s;
}
export const CAT_ICON = {
  room: 'bed', otherIncome: 'coin', utilities: 'bolt', cleaning: 'broom', supplies: 'basket', repair: 'wrench', internet: 'wifi', furniture: 'sofa',
  wages: 'person', platform: 'megaphone', rent: 'home', insurance: 'shield', other: 'dots', tax: 'receipt',
};
export const catIcon = (cat) => CAT_ICON[cat] || 'tag';
