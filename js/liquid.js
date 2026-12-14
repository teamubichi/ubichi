const halfTurn = Math.PI, quarterTurn = Math.PI / 2;
const point = (center, angle, length) => [center[0] + Math.cos(angle) * length, center[1] + Math.sin(angle) * length];
const number = value => Math.round(value * 1000) / 1000;
const pair = value => number(value[0]) + ' ' + number(value[1]);
function bridge(first, second, radius) {
  const dx = second[0] - first[0], dy = second[1] - first[1], distance = Math.hypot(dx, dy);
  const middle = pair([(first[0] + second[0]) / 2, (first[1] + second[1]) / 2]);
  const empty = 'M ' + middle + ' C ' + middle + ' ' + middle + ' ' + middle + ' L ' + middle + ' C ' + middle + ' ' + middle + ' ' + middle + ' Z';
  const maximum = radius * 2.9;
  if (dx <= 0 || distance < .001 || distance >= maximum || radius <= 0) return empty;
  const overlap = distance < radius * 2 ? Math.acos(Math.min(1, distance / (radius * 2))) : 0;
  const remaining = Math.max(0, Math.min(1, (maximum - distance) / (maximum - radius * 2)));
  const blend = .5 * remaining * remaining * (3 - 2 * remaining);
  const angle = Math.atan2(dy, dx);
  const a = angle + overlap + (quarterTurn - overlap) * blend;
  const b = angle - overlap - (quarterTurn - overlap) * blend;
  const c = angle + halfTurn - overlap - (halfTurn - overlap - quarterTurn) * blend;
  const d = angle - halfTurn + overlap + (halfTurn - overlap - quarterTurn) * blend;
  const firstA = point(first, a, radius), firstB = point(first, b, radius);
  const secondA = point(second, c, radius), secondB = point(second, d, radius);
  let handle = Math.min(blend * 2.4, Math.hypot(firstA[0] - secondA[0], firstA[1] - secondA[1]) / (radius * 2));
  handle *= radius * Math.min(1, distance / radius);
  return 'M ' + pair(firstB) + ' C ' + pair(point(firstB, b + quarterTurn, handle)) + ' ' + pair(point(secondB, d - quarterTurn, handle)) + ' ' + pair(secondB) +
    ' L ' + pair(secondA) + ' C ' + pair(point(secondA, c + quarterTurn, handle)) + ' ' + pair(point(firstA, a - quarterTurn, handle)) + ' ' + pair(firstA) + ' Z';
}
function capsule(center, width, height) {
  const radius = height / 2, left = center[0] - width / 2, right = center[0] + width / 2;
  const top = center[1] - radius, bottom = center[1] + radius;
  const r = number(radius);
  return 'M ' + pair([left + radius, top]) + ' H ' + number(right - radius) +
    ' A ' + r + ' ' + r + ' 0 0 1 ' + pair([right, center[1]]) +
    ' A ' + r + ' ' + r + ' 0 0 1 ' + pair([right - radius, bottom]) +
    ' H ' + number(left + radius) + ' A ' + r + ' ' + r + ' 0 0 1 ' + pair([left, center[1]]) +
    ' A ' + r + ' ' + r + ' 0 0 1 ' + pair([left + radius, top]) + ' Z';
}
export function liquidShape(source, target, progress) {
  const p = Math.max(0, Math.min(1, progress));
  const phase = Math.sin(halfTurn * p) ** 2;
  const from = [source.x + source.width / 2, source.y + source.height / 2];
  const to = [target.x + target.width / 2, target.y + target.height / 2];
  const dx = to[0] - from[0], dy = to[1] - from[1], length = Math.hypot(dx, dy);
  const center = [from[0] + dx * p, from[1] + dy * p];
  const height = (source.height + (target.height - source.height) * p) * (1 - .08 * phase);
  const width = Math.max(height, (source.width + (target.width - source.width) * p) * (1 - .44 * phase));
  const spread = Math.min(23, length * .3) * phase;
  const unit = length ? [dx / length, dy / length] : [1, 0];
  const first = [center[0] - unit[0] * spread, center[1] - unit[1] * spread];
  const second = [center[0] + unit[0] * spread, center[1] + unit[1] * spread];
  const [left, right] = first[0] <= second[0] ? [first, second] : [second, first];
  const offset = (width - height) / 2;
  const connection = bridge([left[0] + offset, left[1]], [right[0] - offset, right[1]], height / 2);
  return { path: capsule(first, width, height) + ' ' + capsule(second, width, height) + ' ' + connection, center, width, height, spread, connection };
}
