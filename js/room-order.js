// 房间的先后次序：全家共用，存在民宿资料里（只是一串房间编号，不改房间本身的资料）
/** 照排好的次序排；没排过的新房间放在最后，已删掉的编号不理会 */
export function sortRooms(rooms, order) {
  if (!Array.isArray(order) || !order.length) return rooms;
  const at = new Map(order.map((id, i) => [id, i]));
  return rooms.map((r, i) => [at.get(r.id) ?? order.length + i, r]).sort((a, b) => a[0] - b[0]).map(([, r]) => r);
}
/** 把第 from 个移到第 to 个的位置，其他的依次让开 */
export function move(list, from, to) {
  const out = [...list], [x] = out.splice(from, 1);
  out.splice(Math.max(0, Math.min(to, out.length)), 0, x);
  return out;
}
/** 拖到 (x, y) 时最靠近哪一格。boxes: [{left, top, width, height}] */
export function nearest(boxes, x, y) {
  let best = 0, min = Infinity;
  boxes.forEach((b, i) => { const d = Math.hypot(b.left + b.width / 2 - x, b.top + b.height / 2 - y); if (d < min) { min = d; best = i; } });
  return best;
}
