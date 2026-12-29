// Points in two dimensions standing in for embeddings, split into clusters as an IVF index does.
export const TOPICS = [
  'Refunds',
  'Delivery',
  'Sign-in',
  'Payments',
  'Returns',
  'Accounts',
  'Offers',
  'App errors',
];
const CENTRES = [
  [0.2, 0.24],
  [0.52, 0.17],
  [0.83, 0.27],
  [0.34, 0.53],
  [0.14, 0.78],
  [0.68, 0.55],
  [0.46, 0.84],
  [0.85, 0.8],
];

function random(seed) {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

const far = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2;
const nearest = (p, centres) =>
  centres.reduce((best, c, i) => (far(p, c) < far(p, centres[best]) ? i : best), 0);

export function makeIndex(perTopic = 26, seed = 11) {
  const next = random(seed);
  const bell = () => Math.sqrt(-2 * Math.log(1 - next())) * Math.cos(2 * Math.PI * next());
  const clamp = (v) => Math.min(0.985, Math.max(0.015, v));
  const points = CENTRES.flatMap(([x, y], topic) =>
    Array.from({ length: perTopic }, () => ({
      at: [clamp(x + bell() * 0.075), clamp(y + bell() * 0.075)],
      topic,
    })),
  );
  let centres = CENTRES;
  for (let round = 0; round < 12; round++) {
    const groups = centres.map(() => []);
    for (const p of points) groups[nearest(p.at, centres)].push(p.at);
    centres = groups.map((g, i) =>
      g.length ? [0, 1].map((d) => g.reduce((s, p) => s + p[d], 0) / g.length) : centres[i],
    );
  }
  for (const p of points) p.cluster = nearest(p.at, centres);
  return { points, centres };
}

/** The true nearest k, and what an index finds when it opens only the `probes` nearest clusters. */
export function search({ points, centres }, query, k, probes) {
  const by = (ids) => ids.sort((a, b) => far(points[a].at, query) - far(points[b].at, query)).slice(0, k);
  const all = points.map((_, i) => i);
  const opened = centres
    .map((_, i) => i)
    .sort((a, b) => far(centres[a], query) - far(centres[b], query))
    .slice(0, probes);
  const inside = all.filter((i) => opened.includes(points[i].cluster));
  const compared = inside.length;
  const exact = by([...all]);
  const found = by(inside);
  return { exact, found, opened, compared, recall: exact.filter((i) => found.includes(i)).length / k };
}
