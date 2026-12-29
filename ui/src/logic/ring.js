// A consistent-hashing ring with virtual nodes, next to plain "hash mod N".

/** FNV-1a with a final mix, as a whole number below 2^32. */
export function hash(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

export const place = (text) => hash(text) / 2 ** 32; // a position on the ring, from 0 to 1

export function buildRing(servers, points) {
  return servers
    .flatMap((server) => Array.from({ length: points }, (_, k) => ({ server, at: place(`${server}#${k}`) })))
    .sort((a, b) => a.at - b.at);
}

/** The key belongs to the next point clockwise. */
export function owner(ring, at) {
  let lo = 0;
  let hi = ring.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (ring[mid].at < at) lo = mid + 1;
    else hi = mid;
  }
  return ring[lo % ring.length]?.server;
}

export const ownerByMod = (servers, key) => servers[hash(key) % servers.length];

/** How many keys change hands between two sets of servers, both ways of placing them. */
export function moved(keys, before, after, points) {
  const a = buildRing(before, points);
  const b = buildRing(after, points);
  return {
    ring: keys.filter((k) => owner(a, place(k)) !== owner(b, place(k))).length,
    mod: keys.filter((k) => ownerByMod(before, k) !== ownerByMod(after, k)).length,
  };
}
