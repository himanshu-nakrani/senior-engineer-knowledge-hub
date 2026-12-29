// The pictures on the demo cards. They use the same logic as the demos, so they show the real thing.
import { range } from 'd3-array';
import { contours } from 'd3-contour';
import { Delaunay } from 'd3-delaunay';
import { arc, line } from 'd3-shape';
import { SURFACES, descend } from './logic/descent.js';
import { buildRing } from './logic/ring.js';
import { responseTime } from './logic/queue.js';
import { FRAUD, GOOD, density } from './logic/threshold.js';
import { TOKENS, attend } from './logic/attention.js';
import { choose } from './logic/sampling.js';
import { makeIndex } from './logic/vectors.js';
import { COLOURS } from './parts.jsx';

const L = { fill: 'var(--line)' };
const GO = { fill: 'var(--go)', stroke: 'var(--ink)', strokeWidth: 2 };
const BOX = { fill: 'var(--bg)', stroke: 'var(--muted)', strokeWidth: 1.5 };
const LINE = {
  fill: 'none',
  stroke: 'var(--line)',
  strokeWidth: 4,
  strokeLinejoin: 'round',
  strokeLinecap: 'round',
};

const PICTURES = {
  'binary-search': () =>
    [
      [0, 16],
      [0, 8],
      [4, 8],
      [6, 8],
    ].map(([lo, hi], row) => (
      <g key={row} transform={`translate(24 ${22 + row * 27})`}>
        {range(16).map((i) => (
          <rect
            key={i}
            x={i * 13.2}
            width="11"
            height="17"
            rx="2"
            style={i === (lo + hi) >> 1 ? GO : i >= lo && i < hi ? L : { fill: 'var(--rule)' }}
          />
        ))}
      </g>
    )),
  'sliding-window': () => (
    <g transform="translate(24 50)">
      {[...'programming'].map((c, i) => (
        <g key={i} transform={`translate(${i * 19.3} 0)`}>
          <rect width="17" height="34" rx="2" style={BOX} />
          <text
            x="8.5"
            y="22"
            textAnchor="middle"
            style={{ font: '600 14px var(--sans)', fill: 'var(--ink)' }}
          >
            {c}
          </text>
        </g>
      ))}
      <rect x="55" y="-6" width="80" height="46" rx="6" style={{ ...LINE, strokeWidth: 5 }} />
    </g>
  ),
  'path-finding': () => {
    const wall = new Set(['4,1', '4,2', '4,3', '4,4', '8,3', '8,4', '8,5', '8,6']);
    const way = [
      '1,3',
      '2,3',
      '3,3',
      '3,4',
      '3,5',
      '4,5',
      '5,5',
      '6,5',
      '6,4',
      '6,3',
      '6,2',
      '7,2',
      '8,2',
      '9,2',
      '10,2',
      '11,2',
      '11,3',
      '12,3',
    ];
    return range(7).flatMap((y) =>
      range(14).map((x) => {
        const k = `${x},${y}`;
        return (
          <rect
            key={k}
            x={24 + x * 15}
            y={19 + y * 15}
            width="13"
            height="13"
            rx="2"
            style={
              wall.has(k)
                ? { fill: 'var(--ink)' }
                : k === '1,3' || k === '12,3'
                  ? GO
                  : way.includes(k)
                    ? L
                    : { fill: 'var(--rule)' }
            }
          />
        );
      }),
    );
  },
  'rate-limiter': () => (
    <g>
      <path d="M128 16V118" style={{ stroke: 'var(--muted)', strokeWidth: 2, strokeDasharray: '4 5' }} />
      {[96, 112, 130, 146].flatMap((x, c) =>
        range(c % 3 === 0 ? 5 : 6).map((r) => (
          <rect key={`${x}${r}`} x={x} y={102 - r * 15} width="13" height="12" rx="2" style={L} />
        )),
      )}
      {range(3).map((r) => (
        <rect
          key={r}
          x="163"
          y={102 - r * 15}
          width="13"
          height="12"
          rx="2"
          style={{ fill: 'none', stroke: 'var(--c2)', strokeWidth: 2 }}
        />
      ))}
      <path d="M24 118H232" style={{ stroke: 'var(--ink)', strokeWidth: 2 }} />
    </g>
  ),
  'vector-search': () => {
    const { points, centres } = makeIndex(11, 5);
    const [w, h] = [256, 144];
    const cells = Delaunay.from(
      centres,
      (c) => c[0] * w,
      (c) => c[1] * h,
    ).voronoi([0, 0, w, h]);
    return (
      <>
        {centres.map((_, i) => (
          <path
            key={i}
            d={cells.renderCell(i)}
            style={{
              fill: i === 3 ? 'color-mix(in oklab, var(--line), transparent 82%)' : 'none',
              stroke: 'var(--rule)',
              strokeWidth: 1.5,
            }}
          />
        ))}
        {points.map((p, i) => (
          <circle
            key={i}
            cx={p.at[0] * w}
            cy={p.at[1] * h}
            r="3"
            style={p.cluster === 3 ? L : { fill: 'var(--muted)', opacity: 0.5 }}
          />
        ))}
        <circle cx="96" cy="62" r="7" style={GO} />
      </>
    );
  },
  raft: () => {
    const at = range(5).map((i) => [
      128 + 78 * Math.sin((i / 5) * 6.283),
      74 - 50 * Math.cos((i / 5) * 6.283),
    ]);
    return (
      <>
        {at.flatMap((a, i) =>
          at
            .slice(i + 1)
            .map((b, j) => (
              <path
                key={`${i}${j}`}
                d={`M${a}L${b}`}
                style={{ stroke: i === 0 ? 'var(--line)' : 'var(--rule)', strokeWidth: i === 0 ? 3 : 2 }}
              />
            )),
        )}
        {at.map(([x, y], i) => (
          <circle
            key={i}
            cx={x}
            cy={y}
            r="14"
            style={
              i === 0
                ? GO
                : i === 3
                  ? { ...BOX, strokeDasharray: '3 4' }
                  : { fill: 'var(--bg)', stroke: 'var(--ink)', strokeWidth: 3 }
            }
          />
        ))}
      </>
    );
  },
  'hash-ring': () => {
    const ring = buildRing(['A', 'B', 'C', 'D'], 8);
    return (
      <g transform="translate(128 72)">
        {ring.map((p, i) => (
          <path
            key={i}
            d={arc()({
              innerRadius: 38,
              outerRadius: 57,
              startAngle: (i ? ring[i - 1].at : ring.at(-1).at - 1) * 6.283,
              endAngle: p.at * 6.283,
            })}
            style={{ fill: COLOURS['ABCD'.indexOf(p.server)], stroke: 'var(--panel)', strokeWidth: 1.5 }}
          />
        ))}
      </g>
    );
  },
  queue: () => {
    const curve = (c) =>
      line()(
        range(0.02, 0.965, 0.01).map((v) => [
          24 + v * 214,
          124 - Math.min(116, (responseTime(c, v, 10) / 10) * 5.2),
        ]),
      );
    return (
      <>
        <path d="M24 14V124H238" style={{ fill: 'none', stroke: 'var(--muted)', strokeWidth: 1.5 }} />
        <path
          d={curve(4)}
          style={{ ...LINE, strokeWidth: 3, stroke: 'var(--muted)', strokeDasharray: '2 7' }}
        />
        <path d={curve(1)} style={LINE} />
        <circle cx={24 + 0.9 * 214} cy={124 - 52} r="7" style={GO} />
      </>
    );
  },
  'gradient-descent': () => {
    const s = SURFACES.valleys;
    const values = range(36).flatMap((j) => range(64).map((i) => s.loss((i / 63) * 8 - 4, 2 - (j / 35) * 4)));
    const levels = [0.6, 1.4, 2.4, 3.6, 5.4, 8];
    const { path } = descend(s, [0.9, 1.7], 0.07, 0.35, 26);
    return (
      <>
        {contours()
          .size([64, 36])
          .thresholds(levels)(values)
          .map((c, i) => (
            <path
              key={i}
              d={c.coordinates
                .map((p) =>
                  p
                    .map((l) => `M${l.map(([a, b]) => `${(a - 0.5) * 4.06},${(b - 0.5) * 4.1}`).join('L')}Z`)
                    .join(''),
                )
                .join('')}
              style={{ fill: 'none', stroke: 'var(--line)', strokeWidth: 1.8, opacity: 1 - i * 0.13 }}
            />
          ))}
        <path
          d={line()(path.map((p) => [(p.x + 4) * 32, (2 - p.y) * 36]))}
          style={{ fill: 'none', stroke: 'var(--ink)', strokeWidth: 2.5 }}
        />
        <circle cx={(0.9 + 4) * 32} cy={(2 - 1.7) * 36} r="6" style={GO} />
      </>
    );
  },
  threshold: () => {
    const hill = (d) =>
      `${line()(range(0, 1.001, 0.02).map((v) => [24 + v * 208, 122 - density(d, v) * 28]))}L232,122L24,122Z`;
    return (
      <>
        <path d={hill(GOOD)} style={{ fill: 'var(--c1)', opacity: 0.5 }} />
        <path d={hill(FRAUD)} style={{ fill: 'var(--c2)', opacity: 0.6 }} />
        <path d="M124 16V130" style={{ stroke: 'var(--ink)', strokeWidth: 3 }} />
        <circle cx="124" cy="18" r="7" style={GO} />
      </>
    );
  },
  attention: () => {
    const x = (i) => 28 + i * 25;
    return (
      <>
        {attend(6).map(
          (r, i) =>
            i < 6 && (
              <path
                key={i}
                d={`M${x(i)},108C${x(i)},${100 - (6 - i) * 14} ${x(6)},${100 - (6 - i) * 14} ${x(6)},108`}
                style={{ ...LINE, strokeWidth: 1.2 + r.weight * 14, opacity: 0.35 + r.weight }}
              />
            ),
        )}
        {TOKENS.map((_, i) => (
          <circle key={i} cx={x(i)} cy="114" r="7.5" style={i === 6 ? GO : { fill: 'var(--ink)' }} />
        ))}
      </>
    );
  },
  sampling: () =>
    choose(1.2, 5, 1).map(
      (o, i) =>
        i < 8 && (
          <rect
            key={o.token}
            x={24 + i * 26.5}
            y={122 - o.heated * 330}
            width="20"
            height={o.heated * 330}
            rx="2"
            style={
              o.kept
                ? i === 0
                  ? GO
                  : L
                : { fill: 'none', stroke: 'var(--muted)', strokeWidth: 1.5, strokeDasharray: '3 3' }
            }
          />
        ),
    ),
};

export function Thumb({ name }) {
  return (
    <svg viewBox="0 0 256 144" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
      {PICTURES[name]()}
    </svg>
  );
}
