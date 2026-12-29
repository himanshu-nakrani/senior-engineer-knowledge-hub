import { useMemo, useState } from 'react';
import { Delaunay } from 'd3-delaunay';
import { scaleLinear } from 'd3-scale';
import { TOPICS, makeIndex, search } from '../logic/vectors.js';
import { Range, Say, Stage, count } from '../parts.jsx';

const K = 5;

export function VectorSearch() {
  const index = useMemo(() => makeIndex(), []);
  const [query, setQuery] = useState([0.44, 0.36]);
  const [probes, setProbes] = useState(1);
  const r = search(index, query, K, probes);
  const missed = r.exact.filter((i) => !r.found.includes(i));
  const clamp = (v) => Math.min(0.98, Math.max(0.02, v));
  const keys = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  return (
    <>
      <div className="bar">
        <Range
          label="Groups to open (nprobe)"
          value={probes}
          set={setProbes}
          min={1}
          max={index.centres.length}
        />
      </div>
      <Stage
        flush
        group
        height={(w) => Math.min(460, w * (w < 480 ? 0.95 : 0.62))}
        label="A map of texts by meaning"
      >
        {(w, h) => {
          const x = scaleLinear([0, 1], [0, w]);
          const y = scaleLinear([0, 1], [0, h]);
          const cells = Delaunay.from(
            index.centres,
            (c) => x(c[0]),
            (c) => y(c[1]),
          ).voronoi([0, 0, w, h]);
          const move = (e) => {
            const box = e.currentTarget.ownerSVGElement.getBoundingClientRect();
            setQuery([clamp(x.invert(e.clientX - box.left)), clamp(y.invert(e.clientY - box.top))]);
          };
          return (
            <g
              className="drag"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                move(e);
              }}
              onPointerMove={(e) => e.buttons && move(e)}
            >
              {index.centres.map((_, i) => (
                <path
                  key={i}
                  d={cells.renderCell(i)}
                  style={{
                    fill: r.opened.includes(i) ? 'var(--soft)' : 'var(--bg)',
                    stroke: 'var(--rule)',
                    strokeWidth: 1.5,
                  }}
                />
              ))}
              {index.points.map((p, i) => {
                const open = r.opened.includes(p.cluster);
                return (
                  <circle
                    key={i}
                    cx={x(p.at[0])}
                    cy={y(p.at[1])}
                    r="4"
                    style={{ fill: open ? 'var(--line)' : 'var(--muted)', opacity: open ? 0.55 : 0.4 }}
                  />
                );
              })}
              {index.centres.map((c, i) => (
                <text
                  key={i}
                  x={x(c[0])}
                  y={y(c[1])}
                  textAnchor="middle"
                  style={{
                    fontWeight: 700,
                    paintOrder: 'stroke',
                    stroke: r.opened.includes(i) ? 'var(--soft)' : 'var(--bg)',
                    strokeWidth: 5,
                    strokeLinejoin: 'round',
                  }}
                >
                  {TOPICS[i]}
                </text>
              ))}
              {r.found.map((i) => (
                <line
                  key={i}
                  x1={x(query[0])}
                  y1={y(query[1])}
                  x2={x(index.points[i].at[0])}
                  y2={y(index.points[i].at[1])}
                  style={{ stroke: 'var(--ink)', strokeWidth: 1.5 }}
                />
              ))}
              {r.found.map((i) => (
                <circle
                  key={i}
                  cx={x(index.points[i].at[0])}
                  cy={y(index.points[i].at[1])}
                  r="6"
                  style={{ fill: 'var(--line)', stroke: 'var(--ink)', strokeWidth: 2 }}
                />
              ))}
              {missed.map((i) => (
                <circle
                  key={i}
                  cx={x(index.points[i].at[0])}
                  cy={y(index.points[i].at[1])}
                  r="8"
                  style={{ fill: 'none', stroke: 'var(--c2)', strokeWidth: 3 }}
                />
              ))}
              <circle
                className="pt"
                role="slider"
                tabIndex={0}
                aria-label="Query. Move it with the arrow keys"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(query[0] * 100)}
                aria-valuetext={`${Math.round(query[0] * 100)} across, ${Math.round(query[1] * 100)} down`}
                cx={x(query[0])}
                cy={y(query[1])}
                r="13"
                onKeyDown={(e) => {
                  const d = keys[e.key];
                  if (!d) return;
                  e.preventDefault();
                  setQuery(([a, b]) => [clamp(a + d[0] * 0.02), clamp(b + d[1] * 0.02)]);
                }}
              />
            </g>
          );
        }}
      </Stage>
      <p className="aside">
        Drag the yellow query, or click anywhere. Shaded groups are searched. An orange ring marks a true
        neighbour that the search missed.
      </p>
      <Say>
        Compared {r.compared} of {index.points.length} texts and found {K - missed.length} of the true {K}.
        {missed.length
          ? ` ${count(missed.length, 'neighbour')} ${missed.length === 1 ? 'sits' : 'sit'} in a group that stayed closed.`
          : probes === index.centres.length
            ? ' With every group open this is exact search, and no work is saved.'
            : ''}
      </Say>
    </>
  );
}
