// 动态效果：新画面轻轻浮上来，换月份时左右滑。只动位置和透明度，做完不留痕迹。
// 手机设了「减少动态效果」就完全不动
import { useRef, useLayoutEffect } from './vendor/preact.js';

const EASE = 'cubic-bezier(.2,.8,.2,1)', GROUPS = '.cols,.col,.calcols,.bookform';
const still = () => !Element.prototype.animate || matchMedia('(prefers-reduced-motion:reduce)').matches;
const flat = (els) => [...els].flatMap((el) => (el.matches(GROUPS) ? flat(el.children) : [el]));
const enter = (els, from, gap = 40) => { if (!still()) els.slice(0, 12).forEach((el, i) => el.animate([{ opacity: 0, transform: from }, { opacity: 1, transform: 'none' }], { duration: 340, delay: Math.min(i, 6) * gap, easing: EASE, fill: 'backwards' })); };

/** 换画面：只有新出现的卡片会动，本来就在的（例如上面的分页）不动 */
export function useEnter(ref, route) {
  const seen = useRef(new Set());
  useLayoutEffect(() => {
    const all = flat(ref.current.children), fresh = all.filter((el) => !seen.current.has(el));
    seen.current = new Set(all); enter(fresh, 'translateY(14px)');
  }, [route]);
}

/** 换月份或年份：把 ref 放在有左右箭头的那一条，下面的内容会往对的方向滑。距离比页边小，不会撑出左右滑动 */
export function useTurn(at, mode) {
  const ref = useRef(), old = useRef({ at, mode });
  useLayoutEffect(() => {
    const was = old.current; old.current = { at, mode };
    if (was.at === at && was.mode === mode) return;
    const els = []; for (let el = ref.current?.nextElementSibling; el; el = el.nextElementSibling) els.push(el);
    enter(flat(els), was.at === at ? 'translateY(12px)' : `translateX(${at > was.at ? 14 : -14}px)`, 25);
  }, [at, mode]);
  return ref;
}
