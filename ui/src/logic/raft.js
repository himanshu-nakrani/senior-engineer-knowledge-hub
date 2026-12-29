// A small model of Raft: leader election, replication and commit. One step at a time.
// Simplified: a step carries a whole round of messages, and there are no lost packets.

const MAJORITY = 3;
const timer = (state) => {
  state.seed = (state.seed * 1103515245 + 12345) % 2 ** 31;
  return 2 + (Math.floor(state.seed / 65536) % 5);
};

export function newCluster(seed = 7) {
  const state = { seed, term: 1, candidate: null, writes: 0, wires: [], say: '' };
  state.nodes = Array.from({ length: 5 }, (_, id) => ({
    id,
    alive: true,
    role: id === 0 ? 'leader' : 'follower',
    term: 1,
    log: [],
    committed: 0,
  }));
  for (const n of state.nodes) n.timer = timer(state);
  state.say = 'Node 1 leads term 1. The others follow it.';
  return state;
}

const copy = (s) => ({ ...s, wires: [], nodes: s.nodes.map((n) => ({ ...n, log: [...n.log] })) });
export const leader = (s) => s.nodes.find((n) => n.alive && n.role === 'leader');
const name = (n) => `Node ${n.id + 1}`;
const alive = (s) => s.nodes.filter((n) => n.alive);
const lastTerm = (n) => n.log.at(-1)?.term ?? 0;

/** A node votes only for a log that is at least as up to date as its own. */
export const mayVote = (voter, candidate) =>
  lastTerm(candidate) > lastTerm(voter) ||
  (lastTerm(candidate) === lastTerm(voter) && candidate.log.length >= voter.log.length);

export function step(previous) {
  const s = copy(previous);
  const boss = leader(s);
  if (boss) {
    const others = alive(s).filter((n) => n !== boss);
    for (const n of others) {
      const behind = n.log.length !== boss.log.length || lastTerm(n) !== lastTerm(boss);
      s.wires.push({ from: boss.id, to: n.id, kind: behind ? 'entry' : 'beat' });
      n.role = 'follower';
      n.term = boss.term;
      n.log = [...boss.log];
      n.timer = timer(s);
    }
    const holders = others.length + 1;
    const waiting = boss.log.length - boss.committed;
    // an old entry is only committed together with one from the leader's own term
    if (waiting && holders >= MAJORITY && lastTerm(boss) === boss.term) {
      for (const n of alive(s)) n.committed = boss.log.length;
      s.say = `${holders} of 5 nodes now store the write. That's a majority, so ${name(boss)} commits it and tells the client.`;
    } else if (holders < MAJORITY) {
      s.say = waiting
        ? `Only ${holders} of 5 nodes store the write. Without a majority it can't be committed, so the client gets no answer.`
        : `${name(boss)} still sends heartbeats, but only ${holders} of 5 nodes are up. No write can be committed.`;
    } else {
      for (const n of others) n.committed = Math.max(n.committed, boss.committed);
      s.say = `${name(boss)} sends heartbeats. Every follower resets its timer.`;
    }
    return s;
  }
  const up = alive(s);
  if (!up.length) {
    s.say = 'Every node is down. Restart some to go on.';
    return s;
  }
  if (s.candidate !== null && s.nodes[s.candidate].alive) {
    const c = s.nodes[s.candidate];
    let votes = 1;
    for (const n of up.filter((n) => n !== c)) {
      const yes = mayVote(n, c);
      s.wires.push({ from: n.id, to: c.id, kind: yes ? 'yes' : 'no' });
      n.term = c.term;
      n.role = 'follower';
      if (yes) votes += 1;
      if (yes) n.timer = timer(s) + 1;
    }
    s.candidate = null;
    if (votes >= MAJORITY) {
      c.role = 'leader';
      s.say = `${name(c)} gets ${votes} of 5 votes, a majority. It leads term ${c.term}.`;
    } else {
      c.role = 'follower';
      c.timer = timer(s) + 2;
      s.say =
        up.length < MAJORITY
          ? `${name(c)} gets ${votes} of 5 votes. With ${up.length} nodes up, nobody can win.`
          : `${name(c)} gets only ${votes} of 5 votes, because its log is behind. Another node will try.`;
    }
    return s;
  }
  s.candidate = null;
  const next = up.reduce((a, b) => (b.timer < a.timer ? b : a));
  const wait = next.timer;
  for (const n of up) n.timer -= wait;
  s.term = Math.max(...s.nodes.map((n) => n.term)) + 1;
  next.term = s.term;
  next.role = 'candidate';
  s.candidate = next.id;
  for (const n of up) if (n !== next) s.wires.push({ from: next.id, to: n.id, kind: 'ask' });
  s.say = `No heartbeat. ${name(next)}'s timer runs out first, so it starts term ${s.term} and asks for votes.`;
  return s;
}

export function toggle(previous, id) {
  const s = copy(previous);
  const n = s.nodes[id];
  n.alive = !n.alive;
  if (n.alive) {
    n.role = 'follower';
    n.timer = timer(s) + 2;
    s.say = `${name(n)} is back as a follower. It catches up at the next heartbeat.`;
  } else {
    const led = n.role === 'leader';
    n.role = 'follower';
    if (s.candidate === id) s.candidate = null;
    s.say = led
      ? `${name(n)} crashed, and it was the leader. The others wait for a heartbeat that won't come.`
      : `${name(n)} is down.`;
  }
  return s;
}

export function write(previous) {
  const s = copy(previous);
  const boss = leader(s);
  if (!boss) {
    s.say = 'There is no leader, so nobody can accept the write. Try again after the election.';
    return s;
  }
  s.writes += 1;
  boss.log.push({ term: boss.term, value: s.writes });
  s.say = `${name(boss)} adds the write to its own log. It isn't committed yet.`;
  return s;
}
