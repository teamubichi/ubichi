export function framePaintKey(frame, title = '', focused = false) {
  return JSON.stringify([title, focused, frame?.W, frame?.H, frame?.N,
    frame?.active, frame?.maximized, frame?.buttons?.map(({ kind, x, y, w, h, state }) => [kind, x, y, w, h, state])]);
}
export function drawClassicFrame(ctx, frame) {
  if (!frame) return;
  const { W: width, H: height, N: edges, buttons = [], title = '', active } = frame;
  ctx.save();
  ctx.fillStyle = '#c0c0c0';
  ctx.fillRect(0, 0, width, edges.t);
  ctx.fillRect(0, edges.t, edges.l, Math.max(0, height - edges.t));
  ctx.fillRect(width - edges.r, edges.t, edges.r, Math.max(0, height - edges.t));
  ctx.fillRect(edges.l, height - edges.b, Math.max(0, width - edges.l - edges.r), edges.b);
  ctx.strokeStyle = '#808080';
  ctx.strokeRect(0.5, 0.5, Math.max(0, width - 1), Math.max(0, height - 1));
  ctx.fillStyle = active ? '#1b4b80' : '#626b75';
  ctx.fillRect(3, 3, Math.max(0, width - 6), Math.max(0, edges.t - 6));
  const visible = buttons.filter(button => button.state && button.w > 0 && button.h > 0);
  const right = visible.length ? Math.min(...visible.map(button => button.x)) - 6 : width - 8;
  ctx.save();
  ctx.beginPath(); ctx.rect(8, 3, Math.max(0, right - 8), Math.max(0, edges.t - 6)); ctx.clip();
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff';
  ctx.fillText(title, 8, edges.t / 2);
  ctx.restore();
  for (const button of visible) {
    const { x, y, w, h, kind, state } = button;
    ctx.fillStyle = state === 3 ? '#999' : '#ddd';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#666'; ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    const cx = Math.round(x + w / 2), cy = Math.round(y + h / 2);
    ctx.strokeStyle = '#151515'; ctx.lineWidth = 1.5; ctx.beginPath();
    if (kind === 'close') {
      ctx.moveTo(cx - 4, cy - 4); ctx.lineTo(cx + 4, cy + 4);
      ctx.moveTo(cx + 4, cy - 4); ctx.lineTo(cx - 4, cy + 4);
    } else if (kind === 'max') ctx.rect(cx - 4, cy - 4, 8, 8);
    else { ctx.moveTo(cx - 4, cy + 3); ctx.lineTo(cx + 4, cy + 3); }
    ctx.stroke();
  }
  ctx.restore();
}
