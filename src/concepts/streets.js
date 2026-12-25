// Street offsets are measured from the front of each block, with north at -Z.
export const streets = [
  { name: 'Birthday Quay', z: 0 },
  { name: 'Fountain Walk', z: -19 },
  { name: 'Lantern Lane', z: -38 },
];
export const lanes = [-18, -6, 6, 18];
export const blocks = streets.flatMap(({ z }, row) => {
  const xs = row === 1 ? [12, 0, -12] : [-12, 0, 12];
  return xs.map((x) => ({ x, z }));
});
export const shops = blocks.filter(({ x, z }) => x !== 0 || z !== streets[1].z);
const roads = [
  ...streets.map(({ z }) => [-20, 20, z - 1.7, z + 6.45]),
  ...lanes.map((x) => [x - 1.85, x + 1.85, streets.at(-1).z + 2, 2]),
];
function contains([left, right, top, bottom], { x, z }) {
  return x >= left && x <= right && z >= top && z <= bottom;
}
export function walkable(x, z) {
  return roads.some((r) => contains(r, { x, z }));
}
const crossings = streets.flatMap(({ z }) => lanes.map((x) => ({ x, z: z + 2 })));
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// Two points on the same road have a clear straight path. Include the
// current position and destination so short walks don't snap to a grid.
export function routeBetween(start, end) {
  const nodes = [start, ...crossings, end];
  const costs = nodes.map(() => Infinity),
    previous = [];
  const open = new Set(nodes.keys());
  costs[0] = 0;
  while (open.size) {
    let i;
    for (const k of open) if (i === undefined || costs[k] < costs[i]) i = k;
    if (!Number.isFinite(costs[i])) return [];
    if (i === nodes.length - 1) {
      const path = [];
      while (i !== 0) {
        path.unshift(nodes[i]);
        i = previous[i];
      }
      return path;
    }
    open.delete(i);
    for (const j of open) {
      if (!roads.some((r) => contains(r, nodes[i]) && contains(r, nodes[j]))) continue;
      const cost = costs[i] + distance(nodes[i], nodes[j]);
      if (cost < costs[j]) {
        costs[j] = cost;
        previous[j] = i;
      }
    }
  }
  return [];
}

// Reserve standing room on the side Alice is approaching from. The patrols
// run near the south curb, while the fountain hosts stand on the north side.
export function conversationRoute(start, resident) {
  const side = start.x < resident.x ? -1 : 1;
  for (const sign of [side, -side]) {
    const x = resident.x + sign * 2.1;
    for (const dz of [-0.45, 0.45]) {
      const z = resident.z + dz;
      if (walkable(x, z)) return routeBetween(start, { x, z });
    }
  }
  return [];
}
