// 房间列表：按住右边的把手拖动来换次序，手机和电脑都一样；键盘用上下键。
import { html, useState, useRef, useEffect } from '../vendor/preact.js';
import { Icon } from '../ui.js';
import { sortRooms, move, nearest } from '../room-order.js';
import { RoomTag } from './today.js';

const EDGE = 100; // 拖到画面上下边缘时自动往那边滚
const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;

export function RoomList({ app }) {
  const { t, store } = app;
  const [draft, setDraft] = useState(null), [say, setSay] = useState('');
  const board = useRef(), drag = useRef(null), focus = useRef(null);
  const rooms = draft ? sortRooms(app.rooms(), draft) : app.rooms();

  useEffect(() => () => drag.current?.stop(), []);
  useEffect(() => { if (focus.current) { board.current?.querySelector(`[data-grip="${focus.current}"]`)?.focus(); focus.current = null; } });

  const commit = async (ids, id) => {
    setDraft(ids); // 画面先换好，再存
    setSay(t('movedTo', { room: store.find(id)?.name, n: ids.indexOf(id) + 1 }));
    try { await app.run(() => store.save([{ type: 'settings', id: 'settings-main', data: { roomOrder: ids } }])); } catch { /* 已经提醒没存成功 */ }
    setDraft((d) => (d === ids ? null : d));
  };

  const start = (e, from) => {
    if (e.button || drag.current) return;
    e.preventDefault();
    const items = [...board.current.children], ids = rooms.map((r) => r.id), el = items[from];
    const boxes = items.map((x) => { const r = x.getBoundingClientRect(); return { left: r.left + scrollX, top: r.top + scrollY, width: r.width, height: r.height }; });
    const x0 = e.pageX, y0 = e.pageY, pid = e.pointerId;
    const end = document.documentElement.scrollHeight - innerHeight; // 拖着的牌子会把页面撑长，所以先记住底在哪里
    const column = boxes.every((b) => Math.abs(b.left - boxes[0].left) < 2), gap = column && boxes[1] ? boxes[1].top - boxes[0].top - boxes[0].height : 0;
    let cx = e.clientX, cy = e.clientY, to = from, moved = false, raf = 0;
    const draw = () => {
      const dx = cx + scrollX - x0, dy = cy + scrollY - y0, b = boxes[from];
      if (!moved && Math.hypot(dx, dy) < 5) return;
      if (!moved) { moved = true; board.current.classList.add('sorting'); el.classList.add('held'); }
      el.style.transform = `translate(${dx}px,${dy}px)`;
      to = nearest(boxes, b.left + b.width / 2 + dx, b.top + b.height / 2 + dy);
      // 只有一栏时牌子高矮不同，要照实际高度叠；好几栏时直接站到那一格
      let top = boxes[0].top;
      move(ids.map((_, i) => i), from, to).forEach((i, slot) => {
        const y = column ? top : boxes[slot].top; top += boxes[i].height + gap;
        if (i !== from) items[i].style.transform = i === slot && y === boxes[i].top ? '' : `translate(${boxes[slot].left - boxes[i].left}px,${y - boxes[i].top}px)`;
      });
    };
    const loop = () => {
      const low = innerHeight - EDGE, v = !moved ? 0 : cy < EDGE ? (cy - EDGE) / 8 : cy > low ? (cy - low) / 8 : 0;
      if (v) { scrollTo(0, Math.max(0, Math.min(end, scrollY + Math.max(-14, Math.min(14, v))))); draw(); }
      raf = requestAnimationFrame(loop);
    };
    const onMove = (ev) => { if (ev.pointerId !== pid) return; cx = ev.clientX; cy = ev.clientY; draw(); };
    const stop = () => {
      cancelAnimationFrame(raf); drag.current = null;
      for (const [n, f] of [['pointermove', onMove], ['pointerup', onUp], ['pointercancel', onCancel], ['keydown', onKey]]) removeEventListener(n, f);
      items.forEach((x) => { x.style.transform = ''; }); el.classList.remove('held'); board.current?.classList.remove('sorting');
    };
    const onCancel = (ev) => { if (ev.pointerId === pid) stop(); };
    const onKey = (ev) => { if (ev.key === 'Escape') stop(); };
    const onUp = (ev) => {
      if (ev.pointerId !== pid) return;
      const was = el.getBoundingClientRect(); stop();
      if (!moved) return app.toast(t('dragHow'));
      if (to !== from) commit(move(ids, from, to), ids[from]);
      // 放手后轻轻滑进格子
      requestAnimationFrame(() => { if (calm() || !el.isConnected || !el.animate) return; const now = el.getBoundingClientRect(); el.animate([{ transform: `translate(${was.left - now.left}px,${was.top - now.top}px)` }, { transform: 'none' }], { duration: 160, easing: 'ease-out' }); });
    };
    for (const [n, f] of [['pointermove', onMove], ['pointerup', onUp], ['pointercancel', onCancel], ['keydown', onKey]]) addEventListener(n, f);
    drag.current = { stop }; raf = requestAnimationFrame(loop);
  };
  const key = (e, i) => {
    const d = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[e.key];
    if (!d || drag.current) return;
    e.preventDefault();
    if (i + d < 0 || i + d >= rooms.length) return;
    const ids = rooms.map((r) => r.id); focus.current = ids[i];
    commit(move(ids, i, i + d), ids[i]);
  };

  return html`${rooms.length > 1 && html`<p class="hint draghint"><${Icon} n="grip" s="20" /> ${t('dragHow')}</p>`}
    <div class="board" ref=${board}>${rooms.map((r, i) => html`<div class="roomrow" key=${r.id}><${RoomTag} app=${app} room=${r} />
      ${rooms.length > 1 && html`<button type="button" class="grip" data-grip=${r.id} aria-label=${t('dragRoom', { room: r.name, n: i + 1 })} onPointerDown=${(e) => start(e, i)} onKeyDown=${(e) => key(e, i)} onContextMenu=${(e) => e.preventDefault()}><${Icon} n="grip" /></button>`}</div>`)}</div>
    <p class="sr" aria-live="polite">${say}</p>`;
}
