// Path finding on a grid. A cell costs 1 to enter, mud costs 5, and walls are closed.
export const MUD_COST = 5;

const cost = (kind) => (kind === 'mud' ? MUD_COST : 1);

/** Returns the order cells were taken off the queue, the path, and what it cost. */
export function findPath({ cols, rows, kinds, start, goal }, method) {
  const guess = (i) =>
    method === 'astar'
      ? Math.abs((i % cols) - (goal % cols)) + Math.abs(Math.floor(i / cols) - Math.floor(goal / cols))
      : 0;
  const from = new Map([[start, null]]);
  const spent = new Map([[start, 0]]);
  const closed = new Set();
  let queue = [{ i: start, rank: guess(start), age: 0 }];
  let age = 0;
  const order = [];
  while (queue.length) {
    if (method !== 'bfs') queue.sort((a, b) => a.rank - b.rank || b.age - a.age);
    const { i } = queue.shift();
    if (closed.has(i)) continue;
    closed.add(i);
    order.push(i);
    if (i === goal) break;
    const x = i % cols;
    const y = Math.floor(i / cols);
    for (const [dx, dy] of [
      [1, 0],
      [0, 1],
      [-1, 0],
      [0, -1],
    ]) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      const j = ny * cols + nx;
      if (kinds[j] === 'wall' || closed.has(j)) continue;
      const total = spent.get(i) + cost(kinds[j]);
      if (method === 'bfs' ? from.has(j) : total >= (spent.get(j) ?? Infinity)) continue;
      from.set(j, i);
      spent.set(j, total);
      queue.push({ i: j, rank: total + guess(j), age: ++age });
    }
  }
  if (!closed.has(goal)) return { order, path: [], cost: Infinity };
  const path = [];
  for (let i = goal; i !== null; i = from.get(i)) path.unshift(i);
  return { order, path, cost: path.slice(1).reduce((sum, i) => sum + cost(kinds[i]), 0) };
}
