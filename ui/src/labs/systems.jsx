import { useMemo, useState } from 'react';
import { scaleLinear } from 'd3-scale';
import { arc, line } from 'd3-shape';
import { buildRing, moved, owner, place } from '../logic/ring.js';
import { TRAFFIC, busiest, fixedWindow, slidingLog, tokenBucket } from '../logic/limits.js';
import { responseTime } from '../logic/queue.js';
import { COLOURS, Choice, Range, Say, Stage, count, percent, useWidth, whole } from '../parts.jsx';

// ---------------------------------------------------------------- hash ring
const KEYS = Array.from({ length: 240 }, (_, i) => `user:${i * 7}`);
const SERVERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];

export function HashRing() {
  const [servers, setServers] = useState(['A', 'B', 'C', 'D']);
  const [points, setPoints] = useState(64);
  const [last, setLast] = useState(null);
  const ring = useMemo(() => buildRing(servers, points), [servers, points]);
  const keys = KEYS.map((key) => ({ key, at: place(key), server: owner(ring, place(key)) }));
  const before = useMemo(() => last && buildRing(last.from, points), [last, points]);
  const shifted = new Set(
    before ? keys.filter((k) => owner(before, k.at) !== k.server).map((k) => k.key) : [],
  );
  const change = last && moved(KEYS, last.from, servers, points);
  const colour = (s) => COLOURS[SERVERS.indexOf(s)];
  const share = servers.map((s) => ({ s, n: keys.filter((k) => k.server === s).length }));
  const most = Math.max(...share.map((x) => x.n));
  const set = (to, what) => {
    setLast({ from: servers, what });
    setServers(to);
  };
  const add = SERVERS.find((s) => !servers.includes(s));
  return (
    <>
      <div className="bar">
        <div className="row">
          <button
            type="button"
            className="main"
            disabled={!add}
            onClick={() => set([...servers, add], `Adding server ${add}`)}
          >
            Add a server
          </button>
          <button
            type="button"
            disabled={servers.length < 3}
            onClick={() => set(servers.slice(0, -1), `Removing server ${servers.at(-1)}`)}
          >
            Remove server {servers.at(-1)}
          </button>
        </div>
        <Choice
          label="Points per server on the ring"
          value={points}
          set={(p) => {
            setPoints(p);
            setLast(null);
          }}
          options={[
            [1, '1'],
            [8, '8'],
            [64, '64'],
          ]}
        />
      </div>
      <div className="stage">
        <div className="split">
          <svg
            viewBox="-145 -145 290 290"
            role="img"
            aria-label={`A ring shared by ${servers.length} servers. ${shifted.size} of ${KEYS.length} keys moved.`}
            style={{ display: 'block', width: '100%', maxWidth: 290, marginInline: 'auto' }}
          >
            {ring.map((p, i) => {
              // a point owns the stretch that ends at it
              const from = i ? ring[i - 1].at : ring.at(-1).at - 1;
              const shape = arc()({
                innerRadius: 112,
                outerRadius: 138,
                startAngle: from * 2 * Math.PI,
                endAngle: p.at * 2 * Math.PI,
              });
              return (
                <path
                  key={`${p.server}${p.at}`}
                  d={shape}
                  style={{ fill: colour(p.server), stroke: 'var(--bg)', strokeWidth: points > 8 ? 0.4 : 1.5 }}
                />
              );
            })}
            {keys.map(({ key, at, server }, i) => {
              const r = 100 - (i % 5) * 9;
              const x = r * Math.sin(at * 2 * Math.PI);
              const y = -r * Math.cos(at * 2 * Math.PI);
              return shifted.has(key) ? (
                <circle
                  key={key}
                  cx={x}
                  cy={y}
                  r="4.6"
                  style={{ fill: colour(server), stroke: 'var(--ink)', strokeWidth: 1.8 }}
                />
              ) : (
                <circle key={key} cx={x} cy={y} r="2.6" style={{ fill: colour(server) }} />
              );
            })}
            <text y="-2" textAnchor="middle" style={{ fontSize: 30, fontWeight: 700 }}>
              {last ? shifted.size : KEYS.length}
            </text>
            <text y="19" textAnchor="middle" className="dim">
              {last ? 'keys moved' : 'keys'}
            </text>
          </svg>
          <ul className="bars" style={{ '--lead': '74px' }}>
            {share.map(({ s, n }) => (
              <li key={s}>
                <span>Server {s}</span>
                <i style={{ '--v': n / Math.max(most, 1), '--b': colour(s) }} />
                <em>{n} keys</em>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <Say>
        {change
          ? `${last.what} moves ${change.ring} of ${KEYS.length} keys on the ring (${percent(change.ring / KEYS.length)}). With hash mod N it would be ${change.mod} (${percent(change.mod / KEYS.length)}).`
          : points === 1
            ? 'With one point each, the stretches differ a lot in size, and so does the work.'
            : 'Each key belongs to the next point clockwise. Many points per server even out the shares.'}
      </Say>
    </>
  );
}

// ---------------------------------------------------------------- rate limits
const LIMIT = 10;
const SPAN = 10;
const LANES = [
  ['Fixed window', fixedWindow],
  ['Sliding window log', slidingLog],
  ['Token bucket', tokenBucket],
];

function Lane({ name, times, allowed, width, seconds }) {
  const x = scaleLinear([0, seconds], [0, width]);
  const size = Math.min(13, Math.floor(width / seconds) - 1);
  const stack = {};
  const perSecond = times.reduce((n, t) => ({ ...n, [Math.floor(t)]: (n[Math.floor(t)] ?? 0) + 1 }), {});
  const height = Math.max(4, ...Object.values(perSecond)) * (size + 1) + 6;
  return (
    <svg width={width} height={height + 24} aria-hidden="true">
      {Array.from({ length: seconds / SPAN + 1 }, (_, i) => (
        <g key={i}>
          <line
            className="ax"
            x1={x(i * SPAN)}
            x2={x(i * SPAN)}
            y1="0"
            y2={height + 5}
            strokeDasharray="4 4"
          />
          <text
            className="dim"
            x={x(i * SPAN)}
            y={height + 20}
            textAnchor={i === 0 ? 'start' : i * SPAN === seconds ? 'end' : 'middle'}
          >
            {i * SPAN} s
          </text>
        </g>
      ))}
      <line className="axis" x1="0" x2={width} y1={height} y2={height} />
      {times.map((t, i) => {
        const second = Math.floor(t);
        const level = (stack[second] = (stack[second] ?? 0) + 1);
        const style = allowed[i]
          ? { fill: 'var(--line)' }
          : { fill: 'none', stroke: 'var(--c2)', strokeWidth: 1.6 };
        const inset = allowed[i] ? 0 : 0.8;
        return (
          <rect
            key={i}
            x={x(second) + 1 + inset}
            y={height - level * (size + 1) + inset}
            width={size - 2 * inset}
            height={size - 2 * inset}
            rx="2"
            style={style}
          />
        );
      })}
    </svg>
  );
}

export function RateLimiter() {
  const [traffic, setTraffic] = useState('edge');
  const [ref, width] = useWidth();
  const { times } = TRAFFIC[traffic];
  const seconds = traffic === 'edge' ? 20 : 30;
  const lanes = LANES.map(([name, run]) => {
    const allowed = run(times, LIMIT, SPAN);
    return { name, allowed, ok: allowed.filter(Boolean).length, most: busiest(times, allowed, SPAN) };
  });
  const fixed = lanes[0].most;
  return (
    <>
      <div className="bar">
        <Choice
          label="Traffic"
          value={traffic}
          set={setTraffic}
          options={Object.entries(TRAFFIC).map(([k, v]) => [k, v.name])}
        />
      </div>
      <div className="stage">
        <div ref={ref} style={{ display: 'grid', gap: 22 }}>
          {width > 0 &&
            lanes.map((lane) => (
              <div key={lane.name} style={{ minHeight: 0 }}>
                <p style={{ margin: '0 0 8px', lineHeight: 1.35 }}>
                  <strong>{lane.name}.</strong> Allowed {lane.ok} of {times.length}. Busiest 10 seconds:{' '}
                  <strong style={lane.most > LIMIT ? { color: 'var(--c2)' } : null}>{lane.most}</strong>
                </p>
                <Lane {...lane} times={times} width={width} seconds={seconds} />
              </div>
            ))}
        </div>
      </div>
      <p className="aside">
        One square is one request. Filled squares are allowed and hollow ones are refused.
      </p>
      <Say>
        {fixed > LIMIT
          ? `The fixed window lets ${fixed} requests through in 10 seconds, although the limit is ${LIMIT}. Its counter goes back to zero in the middle of the burst.`
          : lanes[2].most > LIMIT
            ? `The token bucket allows up to ${lanes[2].most} in 10 seconds: a full bucket, plus the tokens that come back meanwhile.`
            : `Nobody goes over the limit here. The three differ in which requests they refuse.`}
      </Say>
    </>
  );
}

// ---------------------------------------------------------------- waiting and load
const JOB = 10;

export function Queue() {
  const [load, setLoad] = useState(0.7);
  const [workers, setWorkers] = useState(1);
  const time = responseTime(workers, load, JOB);
  const top = 200;
  return (
    <>
      <div className="bar">
        <Range
          label="How busy the workers are"
          value={load}
          set={setLoad}
          min={0.1}
          max={0.99}
          step={0.01}
          show={(v) => percent(v)}
        />
        <Choice
          label="Workers sharing one line"
          value={workers}
          set={setWorkers}
          options={[1, 2, 4, 8].map((n) => [n, String(n)])}
        />
      </div>
      <Stage
        height={(w) => Math.min(330, Math.max(230, w * 0.5))}
        label={`Average response time against load. At ${percent(load)} it is ${whole(time)} milliseconds.`}
      >
        {(w, h) => {
          const x = scaleLinear([0, 1], [48, w - 8]);
          const y = scaleLinear([0, top], [h - 40, 8]);
          const curve = (c) =>
            line()(
              Array.from({ length: 199 }, (_, i) => i / 200).map((v) => [
                x(v),
                Math.max(y(top) - 40, y(responseTime(c, v, JOB))),
              ]),
            );
          return (
            <>
              <clipPath id="queue-box">
                <rect x="40" y="0" width={w - 40} height={h - 30} />
              </clipPath>
              {[0, 50, 100, 150, 200].map((v) => (
                <g key={v}>
                  <line className="ax" x1="48" x2={w - 8} y1={y(v)} y2={y(v)} />
                  <text className="dim" x="40" y={y(v) + 5} textAnchor="end">
                    {v}
                  </text>
                </g>
              ))}
              <text className="dim" x="48" y={h - 1}>
                0%
              </text>
              <text className="dim" x={(48 + w - 8) / 2} y={h - 1} textAnchor="middle">
                Load
              </text>
              <text className="dim" x={w - 8} y={h - 1} textAnchor="end">
                100%
              </text>
              <text className="dim" x="54" y="4" dominantBaseline="hanging">
                Response time, ms
              </text>
              <g clipPath="url(#queue-box)" fill="none" strokeWidth="3.5">
                {workers > 1 && (
                  <path d={curve(1)} style={{ stroke: 'var(--muted)', strokeDasharray: '3 7' }} />
                )}
                <path d={curve(workers)} style={{ stroke: 'var(--line)', transition: 'none' }} />
              </g>
              <line
                className="axis"
                x1={x(load)}
                x2={x(load)}
                y1={y(0)}
                y2={Math.max(8, y(Math.min(time, top)))}
                strokeDasharray="3 4"
              />
              {time <= top ? (
                <circle className="pt" cx={x(load)} cy={y(time)} r="8" />
              ) : (
                <path className="pt" d={`M${x(load)} 4l9 14h-18z`} />
              )}
            </>
          );
        }}
      </Stage>
      <p className="aside">
        Jobs take {JOB} ms on average and arrive at random (an M/M/{workers} queue).
        {workers > 1 && ' The dotted line is one worker.'}
      </p>
      <Say>
        At {percent(load)} load, a {JOB} ms job takes {whole(time)} ms on average.{' '}
        {time - JOB < 1 ? 'It hardly waits at all.' : `It spends ${whole(time - JOB)} ms of that waiting.`}
      </Say>
    </>
  );
}
