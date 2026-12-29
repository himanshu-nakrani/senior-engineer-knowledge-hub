import test from 'node:test';
import assert from 'node:assert/strict';
import { binarySearch, slidingWindow } from '../src/logic/steps.js';
import { findPath, MUD_COST } from '../src/logic/paths.js';
import { buildRing, moved, owner, place } from '../src/logic/ring.js';
import { TRAFFIC, busiest, fixedWindow, slidingLog, tokenBucket } from '../src/logic/limits.js';
import { chanceOfWaiting, responseTime } from '../src/logic/queue.js';
import { leader, newCluster, step, toggle, write } from '../src/logic/raft.js';
import { SURFACES, descend } from '../src/logic/descent.js';
import { FRAUD, GOOD, above, density, outcome } from '../src/logic/threshold.js';
import { KEYS, QUERIES, TOKENS, attend, softmax } from '../src/logic/attention.js';
import { LOGITS, choose, sample } from '../src/logic/sampling.js';
import { makeIndex, search } from '../src/logic/vectors.js';
import { WAIT, isDue, pickCards, rate } from '../src/logic/deck.js';
import { find } from '../src/logic/search.js';

const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) <= e, `${a} is not close to ${b}`);
let seed = 1;
const random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const whole = (n) => Math.floor(random() * n);

test('binary search finds the first value that is large enough', () => {
  for (let round = 0; round < 500; round++) {
    const values = Array.from({ length: whole(20) }, () => whole(40)).sort((a, b) => a - b);
    const target = whole(42);
    const steps = binarySearch(values, target);
    const want = values.findIndex((v) => v >= target);
    assert.equal(steps.at(-1).answer, want < 0 ? values.length : want);
    assert.ok(steps.length - 2 <= Math.ceil(Math.log2(values.length + 1)));
  }
});

test('sliding window finds a longest stretch without repeats', () => {
  for (let round = 0; round < 300; round++) {
    const text = Array.from({ length: whole(12) }, () => 'abcd'[whole(4)]).join('');
    let want = 0;
    for (let i = 0; i < text.length; i++)
      for (let j = i + 1; j <= text.length; j++)
        if (new Set(text.slice(i, j)).size === j - i) want = Math.max(want, j - i);
    const { l, r } = slidingWindow(text).at(-1);
    assert.equal(r - l, want);
    assert.equal(new Set(text.slice(l, r)).size, r - l);
  }
});

function cheapest({ cols, rows, kinds, start, goal }, price) {
  const best = Array(cols * rows).fill(Infinity);
  best[start] = 0;
  for (let round = 0; round < cols * rows; round++)
    for (let i = 0; i < best.length; i++) {
      if (kinds[i] === 'wall' || best[i] === Infinity) continue;
      const x = i % cols;
      for (const j of [x + 1 < cols && i + 1, x > 0 && i - 1, i + cols, i - cols]) {
        if (j === false || j < 0 || j >= best.length || kinds[j] === 'wall') continue;
        best[j] = Math.min(best[j], best[i] + price(kinds[j]));
      }
    }
  return best[goal];
}

test('BFS takes the fewest steps, Dijkstra and A* the cheapest route', () => {
  for (let round = 0; round < 120; round++) {
    const cols = 8;
    const rows = 6;
    const kinds = Array.from({ length: cols * rows }, () => ['', '', '', 'wall', 'mud'][whole(5)]);
    const grid = { cols, rows, kinds, start: 0, goal: 47 };
    kinds[0] = kinds[47] = '';
    const steps = cheapest(grid, () => 1);
    const price = cheapest(grid, (k) => (k === 'mud' ? MUD_COST : 1));
    const bfs = findPath(grid, 'bfs');
    const dijkstra = findPath(grid, 'dijkstra');
    const astar = findPath(grid, 'astar');
    assert.equal(bfs.cost === Infinity ? Infinity : bfs.path.length - 1, steps);
    assert.equal(dijkstra.cost, price);
    assert.equal(astar.cost, price);
    assert.ok(astar.order.length <= dijkstra.order.length + 1);
  }
});

test('the ring moves about 1 key in N, hash mod N moves nearly all', () => {
  const keys = Array.from({ length: 4000 }, (_, i) => `user:${i}`);
  const before = ['A', 'B', 'C', 'D'];
  const after = [...before, 'E'];
  const { ring, mod } = moved(keys, before, after, 128);
  assert.ok(ring / keys.length > 0.13 && ring / keys.length < 0.27, `ring ${ring}`);
  assert.ok(mod / keys.length > 0.74 && mod / keys.length < 0.86, `mod ${mod}`);
  const a = buildRing(before, 128);
  const b = buildRing(after, 128);
  for (const k of keys) if (owner(a, place(k)) !== owner(b, place(k))) assert.equal(owner(b, place(k)), 'E');
});

test('more points on the ring spread the keys more evenly', () => {
  const keys = Array.from({ length: 5000 }, (_, i) => `user:${i}`);
  const spread = (points) => {
    const ring = buildRing(['A', 'B', 'C', 'D', 'E'], points);
    const n = {};
    for (const k of keys) n[owner(ring, place(k))] = (n[owner(ring, place(k))] ?? 0) + 1;
    return Math.max(...Object.values(n)) / (keys.length / 5);
  };
  assert.ok(spread(1) > spread(100));
  assert.ok(spread(100) < 1.35);
});

test('a fixed window lets double the limit through at its edge, a sliding log never does', () => {
  const { times } = TRAFFIC.edge;
  assert.equal(busiest(times, fixedWindow(times, 10, 10), 10), 20);
  for (const { times: t } of Object.values(TRAFFIC)) assert.ok(busiest(t, slidingLog(t, 10, 10), 10) <= 10);
  // a full bucket plus what refills in one window is the most a token bucket allows
  for (const { times: t } of Object.values(TRAFFIC)) assert.ok(busiest(t, tokenBucket(t, 10, 10), 10) <= 20);
  assert.deepEqual(tokenBucket([0, 0, 0], 2, 10), [true, true, false]);
});

test('response time matches the formula in the lesson for one worker', () => {
  for (const [load, want] of [
    [0.5, 20],
    [0.8, 50],
    [0.9, 100],
    [0.95, 200],
    [0.99, 1000],
  ])
    near(responseTime(1, load, 10), want, 1e-6);
  near(chanceOfWaiting(2, 0.75), 0.642857, 1e-5); // a textbook Erlang C value
  assert.ok(responseTime(8, 0.9, 10) < responseTime(1, 0.9, 10));
});

test('Raft: a crashed leader is replaced, a minority stops, nothing committed is lost', () => {
  let s = newCluster();
  s = step(write(s));
  assert.equal(leader(s).committed, 1);
  s = toggle(s, 0);
  assert.equal(leader(s), undefined);
  for (let i = 0; i < 6 && !leader(s); i++) s = step(s);
  assert.ok(leader(s) && leader(s).id !== 0 && leader(s).term === 2);
  assert.equal(leader(s).log.length, 1);
  for (const n of s.nodes.filter((n) => n.alive && n.role !== 'leader').slice(0, 2)) s = toggle(s, n.id);
  s = step(write(s));
  assert.equal(leader(s).committed, 1);
  assert.match(s.say, /Without a majority/);
});

test('Raft: random crashes and writes never lose a committed write or make two leaders in a term', () => {
  for (let run = 0; run < 400; run++) {
    let s = newCluster(run + 1);
    let safe = [];
    const led = new Map();
    for (let k = 0; k < 60; k++) {
      const r = random();
      s = r < 0.18 ? toggle(s, whole(5)) : r < 0.4 ? write(s) : step(s);
      assert.ok(s.nodes.filter((n) => n.alive && n.role === 'leader').length <= 1);
      const boss = leader(s);
      if (boss) {
        assert.equal(led.get(boss.term) ?? boss.id, boss.id, 'two leaders in one term');
        led.set(boss.term, boss.id);
        safe.forEach((v, i) => assert.equal(boss.log[i]?.value, v, 'a committed write was lost'));
        const now = boss.log.slice(0, boss.committed).map((e) => e.value);
        if (now.length > safe.length) safe = now;
      }
    }
  }
});

test('gradients are right, and the bowl blows up exactly above 2 / curvature', () => {
  for (const s of Object.values(SURFACES))
    for (let k = 0; k < 40; k++) {
      const [x, y] = [random() * 6 - 3, random() * 4 - 2];
      const [gx, gy] = s.grad(x, y);
      near(gx, (s.loss(x + 1e-5, y) - s.loss(x - 1e-5, y)) / 2e-5, 1e-4);
      near(gy, (s.loss(x, y + 1e-5) - s.loss(x, y - 1e-5)) / 2e-5, 1e-4);
    }
  const { bowl } = SURFACES;
  assert.equal(descend(bowl, bowl.start, 0.15, 0, 400).end, 'settled');
  assert.equal(descend(bowl, bowl.start, 0.175, 0, 400).end, 'diverged');
  assert.ok(descend(bowl, bowl.start, 0.05, 0.6, 400).at < descend(bowl, bowl.start, 0.05, 0, 400).at);
});

test('threshold: the curves are right and the counts add up', () => {
  near(above(GOOD, GOOD.mean), 0.5, 1e-6);
  near(above(FRAUD, FRAUD.mean - 1.96 * FRAUD.sd), 0.975, 1e-3);
  let area = 0;
  for (let x = 0.62; x < 1.6; x += 0.0005) area += density(FRAUD, x) * 0.0005;
  near(area, 0.5, 2e-3);
  for (const cut of [0.1, 0.4, 0.5, 0.7]) {
    const o = outcome(10000, 0.02, cut);
    assert.equal(o.caught + o.missed + o.falseAlarms + (o.good - o.falseAlarms), 10000);
    near(o.precision, o.caught / (o.caught + o.falseAlarms));
  }
});

test('attention: weights add up to 1, the mask hides later tokens, "it" looks at the cup', () => {
  assert.equal(KEYS.length, TOKENS.length);
  assert.equal(QUERIES.length, TOKENS.length);
  TOKENS.forEach((_, i) => {
    const row = attend(i);
    near(
      row.reduce((s, r) => s + r.weight, 0),
      1,
    );
    row.slice(i + 1).forEach((r) => assert.equal(r.weight, 0));
  });
  const it = attend(TOKENS.indexOf('it'));
  assert.equal(it.reduce((a, b) => (b.weight > a.weight ? b : a)).token, 'cup');
  const max = (row) => Math.max(...row.map((r) => r.weight));
  assert.ok(max(attend(6, { scaled: false })) > max(attend(6)));
  near(softmax([1, 2, 3])[2], 0.665241, 1e-5);
});

test('sampling: temperature, top-k and top-p do what the lesson says', () => {
  const sum = (o, key) => o.reduce((s, x) => s + x[key], 0);
  const plain = choose(1, 10, 1);
  near(sum(plain, 'final'), 1);
  assert.equal(plain.filter((o) => o.kept).length, LOGITS.length);
  assert.ok(choose(0.5, 10, 1)[0].final > plain[0].final);
  assert.ok(choose(1.8, 10, 1)[0].final < plain[0].final);
  assert.equal(choose(1, 3, 1).filter((o) => o.kept).length, 3);
  const p = choose(1, 10, 0.8);
  const kept = p.filter((o) => o.kept);
  assert.ok(sum(kept, 'heated') >= 0.8 && sum(kept.slice(0, -1), 'heated') < 0.8);
  assert.equal(choose(0, 10, 1)[0].final, 1);
  assert.equal(sample(choose(0, 10, 1)), 'database');
  const n =
    Array.from({ length: 20000 }, () => sample(plain, random)).filter((t) => t === 'database').length / 20000;
  near(n, plain[0].final, 0.015);
});

test('vector search: opening every cluster is exact, opening more never compares less', () => {
  const index = makeIndex();
  assert.ok(index.points.every((p) => p.at.every((v) => v > 0 && v < 1)));
  let missed = 0;
  for (let k = 0; k < 200; k++) {
    const q = [random(), random()];
    const one = search(index, q, 5, 1);
    if (one.recall < 1) missed += 1;
    assert.equal(search(index, q, 5, index.centres.length).recall, 1);
    assert.ok(search(index, q, 5, 3).recall >= one.recall);
    assert.ok(search(index, q, 5, 3).compared >= one.compared);
  }
  assert.ok(missed > 20, 'one cluster should miss sometimes, or the demo shows nothing');
});

test('flashcards: right answers wait longer, wrong ones come back today', () => {
  const day = 86_400_000;
  let card;
  assert.equal(rate(undefined, 'hard', 0).due, day);
  assert.equal(rate(rate(undefined, 'again', 0), 'good', 0).due, day);
  WAIT.slice(2).forEach((days) => {
    card = rate(card, 'good', 0);
    assert.equal(card.due, days * day);
  });
  assert.equal(rate(card, 'good', 0).box, 4);
  assert.equal(rate(card, 'again', 0).due, 0);
  assert.ok(isDue(rate(card, 'again', 0), 0));
  const saved = { b: { box: 1, due: 5 }, c: { box: 2, due: 1 }, d: { box: 1, due: 99 } };
  assert.deepEqual(pickCards(['a', 'b', 'c', 'd', 'e'], saved, 4, 10), ['c', 'b', 'a', 'e']);
});

test('search: titles beat text, and every word must be there', () => {
  const make = (kind, title, body) => ({
    kind,
    title,
    body,
    titleText: title.toLowerCase(),
    bodyText: body.toLowerCase(),
  });
  const items = [
    make('lesson', 'Rate limiting', 'Token buckets'),
    make('lesson', 'Caching', 'limit the rate rate rate'),
    make('term', 'Rate', ''),
  ];
  const groups = find(items, 'rate limit', {});
  assert.equal(groups[0].items[0].title, 'Rate limiting');
  assert.equal(groups[0].items.length, 2);
  assert.equal(groups.length, 1);
  assert.deepEqual(find(items, '  ', {}), []);
  const near = [
    make('lesson', 'Editing', 'draft draft draft draft'),
    make('lesson', 'Consensus', 'Raft in plain words'),
  ];
  assert.equal(find(near, 'raft', {})[0].items[0].title, 'Consensus');
});
