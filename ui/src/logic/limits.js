// Three rate limiters fed the same requests. `times` are sorted seconds.

export function fixedWindow(times, limit, span) {
  const used = new Map();
  return times.map((t) => {
    const w = Math.floor(t / span);
    const n = used.get(w) ?? 0;
    if (n >= limit) return false;
    used.set(w, n + 1);
    return true;
  });
}

export function slidingLog(times, limit, span) {
  let log = [];
  return times.map((t) => {
    log = log.filter((x) => x > t - span);
    if (log.length >= limit) return false;
    log.push(t);
    return true;
  });
}

export function tokenBucket(times, limit, span) {
  let tokens = limit;
  let last = 0;
  return times.map((t) => {
    tokens = Math.min(limit, tokens + ((t - last) * limit) / span);
    last = t;
    if (tokens < 1 - 1e-9) return false;
    tokens -= 1;
    return true;
  });
}

/** The most allowed requests inside any stretch of `span` seconds. */
export function busiest(times, allowed, span) {
  const ok = times.filter((_, i) => allowed[i]);
  let l = 0;
  let most = 0;
  ok.forEach((t, r) => {
    while (ok[l] <= t - span) l += 1;
    most = Math.max(most, r - l + 1);
  });
  return most;
}

const spread = (from, to, n) => Array.from({ length: n }, (_, i) => from + ((to - from) * i) / n);

export const TRAFFIC = {
  edge: { name: 'A burst at the window edge', times: [...spread(8.6, 9.9, 10), ...spread(10.1, 11.4, 10)] },
  steady: { name: 'Steady, a little too fast', times: spread(0.2, 29.8, 36) },
  bursts: {
    name: 'Quiet, then big bursts',
    times: [...spread(4, 5.5, 14), ...spread(17, 18.5, 14), ...spread(25, 26.5, 14)],
  },
};
