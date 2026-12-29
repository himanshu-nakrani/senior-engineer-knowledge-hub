import { useMemo, useState } from 'react';
import { range } from 'd3-array';
import { contours } from 'd3-contour';
import { scaleLinear } from 'd3-scale';
import { line } from 'd3-shape';
import { SURFACES, descend } from '../logic/descent.js';
import { FRAUD, GOOD, density, outcome } from '../logic/threshold.js';
import { TOKENS, attend } from '../logic/attention.js';
import { PROMPT, choose, sample } from '../logic/sampling.js';
import { Choice, Range, Say, Stage, count, percent, whole } from '../parts.jsx';

// ---------------------------------------------------------------- gradient descent
const [NX, NY] = [96, 48];
const LEVELS = [0.05, 0.2, 0.5, 1, 1.8, 3, 4.5, 6.5, 9, 12, 16, 21, 27];

/** Whether the path keeps crossing the middle of the valley near its end. */
const swings = (path) => {
  const end = path.slice(-60);
  return (
    end.filter((p, i) => i && Math.sign(p.x - path.at(-1).x) !== Math.sign(end[i - 1].x - path.at(-1).x))
      .length > 3
  );
};

export function GradientDescent() {
  const [name, setName] = useState('bowl');
  const [rate, setRate] = useState(0.05);
  const [momentum, setMomentum] = useState(0);
  const [start, setStart] = useState(SURFACES.bowl.start);
  const surface = SURFACES[name];
  const run = useMemo(() => descend(surface, start, rate, momentum), [surface, start, rate, momentum]);
  const rings = useMemo(() => {
    const values = range(NY).flatMap((j) =>
      range(NX).map((i) => surface.loss((i / (NX - 1)) * 8 - 4, 2 - (j / (NY - 1)) * 4)),
    );
    return contours().size([NX, NY]).thresholds(LEVELS)(values);
  }, [surface]);
  const last = run.path.at(-1);
  const pick = (key) => {
    setName(key);
    setStart(SURFACES[key].start);
  };
  return (
    <>
      <div className="bar">
        <Choice
          label="Surface"
          value={name}
          set={pick}
          options={Object.entries(SURFACES).map(([k, s]) => [k, s.name])}
        />
        <Range
          label="Learning rate"
          value={rate}
          set={setRate}
          min={0.005}
          max={0.2}
          step={0.005}
          show={(v) => v.toFixed(3)}
        />
        <Range
          label="Momentum"
          value={momentum}
          set={setMomentum}
          min={0}
          max={0.95}
          step={0.05}
          show={(v) => v.toFixed(2)}
        />
        <button type="button" onClick={() => setStart([Math.random() * 7 - 3.5, Math.random() * 3 - 1.5])}>
          Start somewhere else
        </button>
      </div>
      <Stage
        flush
        height={(w) => w / 2}
        label={`Loss surface seen from above, with the path of gradient descent. ${run.end}.`}
      >
        {(w, h) => {
          const x = scaleLinear([-4, 4], [0, w]);
          const y = scaleLinear([-2, 2], [h, 0]);
          const ring = (c) =>
            c.coordinates
              .map((poly) =>
                poly
                  .map(
                    (loop) =>
                      `M${loop.map(([a, b]) => `${(((a - 0.5) / (NX - 1)) * w).toFixed(1)},${(((b - 0.5) / (NY - 1)) * h).toFixed(1)}`).join('L')}Z`,
                  )
                  .join(''),
              )
              .join('');
          return (
            <g
              style={{ cursor: 'crosshair' }}
              onClick={(e) => {
                const box = e.currentTarget.ownerSVGElement.getBoundingClientRect();
                setStart([x.invert(e.clientX - box.left), y.invert(e.clientY - box.top)]);
              }}
            >
              <clipPath id="hill">
                <rect width={w} height={h} />
              </clipPath>
              <rect
                width={w}
                height={h}
                style={{ fill: 'color-mix(in oklab, var(--line), var(--bg) 92%)' }}
              />
              <g clipPath="url(#hill)">
                {rings.map((c, i) => (
                  <path
                    key={c.value}
                    d={ring(c)}
                    style={{
                      fill: `color-mix(in oklab, var(--line), var(--bg) ${88 - (70 * (i + 1)) / LEVELS.length}%)`,
                      stroke: 'var(--bg)',
                      strokeWidth: 0.6,
                      fillRule: 'evenodd',
                    }}
                  />
                ))}
                <path
                  d={line()(run.path.map((p) => [x(p.x), y(p.y)]))}
                  style={{ fill: 'none', stroke: 'var(--ink)', strokeWidth: 2 }}
                />
                {run.path.map((p, i) => (
                  <circle key={i} cx={x(p.x)} cy={y(p.y)} r="3.4" style={{ fill: 'var(--ink)' }} />
                ))}
              </g>
              <circle className="pt" cx={x(start[0])} cy={y(start[1])} r="8" />
              {run.end !== 'diverged' && (
                <circle
                  cx={x(last.x)}
                  cy={y(last.y)}
                  r="8"
                  style={{ fill: 'var(--bg)', stroke: 'var(--ink)', strokeWidth: 4 }}
                />
              )}
            </g>
          );
        }}
      </Stage>
      <Say>
        {run.end === 'diverged'
          ? `The loss blew up after ${count(run.at, 'step')}. Each step jumps over the bottom and lands higher on the other side.${name === 'bowl' ? ' On this bowl, without momentum, that happens above 2 ÷ 12 ≈ 0.167.' : ''}`
          : run.end === 'settled'
            ? `Settled after ${count(run.at, 'step')}, at a loss of ${last.loss.toFixed(2)}.${name === 'valleys' && last.x > 0 ? ' This is the higher valley. Another start, or more momentum, finds the lower one.' : ''}`
            : swings(run.path)
              ? `Still swinging after ${run.at} steps, at a loss of ${last.loss.toFixed(2)}. Less momentum or a lower rate lets it settle.`
              : `Not there yet after ${run.at} steps, at a loss of ${last.loss.toFixed(2)}. The rate is small, so it crawls along the flat direction.`}
      </Say>
    </>
  );
}

// ---------------------------------------------------------------- threshold
const TOTAL = 10000;

export function Threshold() {
  const [cut, setCut] = useState(0.5);
  const [share, setShare] = useState(0.01);
  const o = outcome(TOTAL, share, cut);
  const people = [...Array(100)].map((_, i) => i);
  const real = o.flagged ? Math.round((100 * o.caught) / o.flagged) : 0;
  return (
    <>
      <div className="bar">
        <Range
          label="Flag everything scored above"
          value={cut}
          set={setCut}
          min={0.05}
          max={0.95}
          step={0.01}
          show={(v) => v.toFixed(2)}
        />
        <Choice
          label="Frauds among 10,000 payments"
          value={share}
          set={setShare}
          options={[
            [0.001, '10'],
            [0.01, '100'],
            [0.05, '500'],
            [0.2, '2,000'],
          ]}
        />
      </div>
      <Stage
        height={(w) => (w < 480 ? 200 : 240)}
        label={`Two curves of model scores. Everything above ${cut.toFixed(2)} is flagged.`}
      >
        {(w, h) => {
          const x = scaleLinear([0, 1], [2, w - 2]);
          const y = scaleLinear([0, 3.5], [h - 26, 6]);
          const pts = range(0, 1.001, 0.01);
          const shape = (d, from = 0) =>
            `${line()(
              [...pts.filter((v) => v > from), 1]
                .sort((a, b) => a - b)
                .map((v) => [x(v), y(density(d, v))])
                .toSpliced(0, 0, [x(from), y(density(d, from))]),
            )}L${x(1)},${y(0)}L${x(from)},${y(0)}Z`;
          return (
            <>
              <path d={shape(GOOD)} style={{ fill: 'var(--c1)', opacity: 0.22 }} />
              <path d={shape(FRAUD)} style={{ fill: 'var(--c2)', opacity: 0.22 }} />
              <path d={shape(GOOD, cut)} style={{ fill: 'var(--c1)', opacity: 0.75 }} />
              <path d={shape(FRAUD, cut)} style={{ fill: 'var(--c2)', opacity: 0.75 }} />
              <text
                x={x(0.3)}
                y={y(3.4) - 1}
                textAnchor="middle"
                style={{ fill: 'var(--c1)', fontWeight: 600 }}
              >
                good payments
              </text>
              <text x={x(0.7)} y={y(3.0)} textAnchor="middle" style={{ fill: 'var(--c2)', fontWeight: 600 }}>
                frauds
              </text>
              <line className="axis" x1={x(0)} x2={x(1)} y1={y(0)} y2={y(0)} />
              <line
                x1={x(cut)}
                x2={x(cut)}
                y1="0"
                y2={y(0) + 6}
                style={{ stroke: 'var(--ink)', strokeWidth: 3 }}
              />
              <text className="dim" x={x(0)} y={h - 4}>
                score 0
              </text>
              <text className="dim" x={x(1)} y={h - 4} textAnchor="end">
                1
              </text>
            </>
          );
        }}
      </Stage>
      <p className="aside">
        Each curve is drawn to the same size. In truth there are {whole(o.good / o.frauds)} good payments for
        every fraud.
      </p>
      <ul className="nums">
        <li>
          <b>{whole(o.flagged)}</b>payments flagged
        </li>
        <li>
          <b>{o.recall === null ? '–' : percent(o.recall)}</b>recall: {whole(o.caught)} of {whole(o.frauds)}{' '}
          frauds caught
        </li>
        <li className={o.precision !== null && o.precision < 0.3 ? 'bad' : ''}>
          <b>{o.precision === null ? '–' : percent(o.precision, o.precision < 0.1 ? 1 : 0)}</b>precision:
          flags that are right
        </li>
        <li>
          <b>{percent(o.accuracy, 1)}</b>accuracy
        </li>
      </ul>
      <div style={{ padding: '0 18px 20px' }}>
        <p style={{ margin: '0 0 8px', fontSize: '1rem' }}>
          Of every 100 flags, {real} {real === 1 ? 'is' : 'are'} fraud:
        </p>
        <div aria-hidden="true" style={{ display: 'grid', gridTemplateColumns: 'repeat(50, 1fr)', gap: 2 }}>
          {people.map((i) => (
            <i
              key={i}
              style={{
                aspectRatio: 1,
                borderRadius: 2,
                background: i < real ? 'var(--c2)' : 'color-mix(in oklab, var(--c1), transparent 72%)',
              }}
            />
          ))}
        </div>
      </div>
      <Say>
        {!o.flagged
          ? 'Nothing is flagged, so every fraud gets through. Accuracy still looks excellent.'
          : `The team checks ${whole(o.flagged)} payments: ${count(o.caught, 'fraud')} and ${count(o.falseAlarms, 'false alarm')}. ${whole(o.missed)} ${o.missed === 1 ? 'fraud gets' : 'frauds get'} through.${o.accuracy > 0.98 && o.precision < 0.5 ? ` Accuracy is ${percent(o.accuracy, 1)} and hides all of it.` : ''}`}
      </Say>
    </>
  );
}

// ---------------------------------------------------------------- attention
export function Attention() {
  const [at, setAt] = useState(TOKENS.indexOf('it'));
  const [causal, setCausal] = useState(true);
  const [scaled, setScaled] = useState(true);
  const row = attend(at, { causal, scaled });
  const order = [...row].filter((r) => r.seen).sort((a, b) => b.weight - a.weight);
  return (
    <>
      <div className="bar">
        <div>
          <p style={{ margin: '0 0 6px', fontSize: '1rem' }}>Pick a word</p>
          <div className="pickw">
            {TOKENS.map((t, i) => (
              <button key={i} type="button" aria-pressed={i === at} onClick={() => setAt(i)}>
                {t}
              </button>
            ))}
          </div>
        </div>
      </div>
      <Stage
        height={(w) => (w < 560 ? 0 : 190)}
        label={`${TOKENS[at]} looks most at ${order[0].token}, ${percent(order[0].weight)}.`}
      >
        {(w, h) => {
          if (w < 560) return null;
          const size = Math.min(18, w / 40);
          const lengths = TOKENS.map((t) => t.length * size * 0.56 + size * 1.2);
          const total = lengths.reduce((a, b) => a + b, 0);
          let left = (w - total) / 2;
          const mid = lengths.map((l) => (left += l) - l / 2);
          return (
            <>
              {row.map((r, i) => {
                if (i === at || r.weight < 0.004) return null;
                const [a, b] = [mid[i], mid[at]];
                const lift = Math.min(h - 50, 34 + Math.abs(b - a) * 0.36);
                return (
                  <path
                    key={i}
                    d={`M${a},${h - 34}C${a},${h - 34 - lift} ${b},${h - 34 - lift} ${b},${h - 34}`}
                    style={{
                      fill: 'none',
                      stroke: 'var(--line)',
                      strokeWidth: 1 + r.weight * 26,
                      strokeOpacity: 0.25 + r.weight * 0.75,
                      strokeLinecap: 'round',
                    }}
                  />
                );
              })}
              {TOKENS.map((t, i) => (
                <text
                  key={i}
                  x={mid[i]}
                  y={h - 8}
                  textAnchor="middle"
                  style={{
                    fontSize: size,
                    fontWeight: i === at || i === TOKENS.indexOf(order[0].token) ? 700 : 400,
                    fill: row[i].seen ? 'var(--ink)' : 'var(--muted)',
                  }}
                >
                  {t}
                </text>
              ))}
            </>
          );
        }}
      </Stage>
      <div className="tw" style={{ margin: 0, padding: '6px 18px 14px' }}>
        <table className="maths">
          <thead>
            <tr>
              <th scope="col">Word</th>
              <th scope="col">q·k</th>
              <th scope="col">{scaled ? '÷ √4' : 'as is'}</th>
              <th scope="col">Weight after softmax</th>
            </tr>
          </thead>
          <tbody>
            {row.map((r, i) => (
              <tr key={i} className={r.seen ? '' : 'hid'}>
                <th scope="row">{r.token}</th>
                <td>{r.score.toFixed(2)}</td>
                <td>{r.seen ? r.scaled.toFixed(2) : 'hidden'}</td>
                <td>
                  <span
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '1fr 2.75rem',
                      gap: 10,
                      alignItems: 'center',
                    }}
                  >
                    <i
                      style={{
                        height: 14,
                        borderRadius: 3,
                        background: 'var(--line)',
                        transform: `scaleX(${r.weight})`,
                        transformOrigin: '0 0',
                        transition: 'transform .25s var(--out)',
                      }}
                    />
                    <span style={{ textAlign: 'right' }}>{percent(r.weight)}</span>
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="bar">
        <Choice
          label="Later words"
          value={causal}
          set={setCausal}
          options={[
            [true, 'Hidden'],
            [false, 'Visible'],
          ]}
        />
        <Choice
          label="Divide scores by √d"
          value={scaled}
          set={setScaled}
          options={[
            [true, 'Yes'],
            [false, 'No'],
          ]}
        />
      </div>
      <Say>
        “{TOKENS[at]}” takes most from “{order[0].token}” ({percent(order[0].weight)})
        {order[1] && `, then “${order[1].token}” (${percent(order[1].weight)})`}.
        {!scaled
          ? ' Without the division, the strongest word takes even more.'
          : causal
            ? ' It can only look at itself and the words before it.'
            : ' With later words visible, it reads both ways, as BERT does.'}
      </Say>
    </>
  );
}

// ---------------------------------------------------------------- sampling
export function Sampling() {
  const [temperature, setTemperature] = useState(1);
  const [topK, setTopK] = useState(10);
  const [topP, setTopP] = useState(1);
  const [drawn, setDrawn] = useState(null);
  const options = choose(temperature, topK, topP);
  const kept = options.filter((o) => o.kept);
  const change = (set) => (v) => {
    set(v);
    setDrawn(null);
  };
  const most = Math.max(...options.map((o) => Math.max(o.base, o.final)));
  const draw = () => {
    const n = {};
    for (let i = 0; i < 100; i++) {
      const t = sample(options);
      n[t] = (n[t] ?? 0) + 1;
    }
    setDrawn(n);
  };
  return (
    <>
      <div className="bar">
        <Range
          label="Temperature"
          value={temperature}
          set={change(setTemperature)}
          min={0}
          max={2}
          step={0.1}
          show={(v) => v.toFixed(1)}
        />
        <Range label="Top-k" value={topK} set={change(setTopK)} min={1} max={10} />
        <Range
          label="Top-p"
          value={topP}
          set={change(setTopP)}
          min={0.1}
          max={1}
          step={0.05}
          show={(v) => v.toFixed(2)}
        />
        <button type="button" className="main" onClick={draw}>
          Draw 100 words
        </button>
      </div>
      <div className="stage">
        <p style={{ margin: '0 0 14px', fontSize: '1.125rem' }}>
          “{PROMPT} <strong>…</strong>”
        </p>
        <ul className="bars">
          {options.map((o) => (
            <li key={o.token} className={o.kept ? '' : 'off'}>
              <span>{o.token}</span>
              <i style={{ '--v0': o.base / most, '--v': o.final / most }} />
              <em>
                {drawn ? `${drawn[o.token] ?? 0}×` : o.kept ? percent(o.final, o.final < 0.1 ? 1 : 0) : 'cut'}
              </em>
            </li>
          ))}
        </ul>
      </div>
      <p className="aside">
        The numbers are made up, but the sums are the real ones: divide by the temperature, softmax, cut, then
        share out what is left.
      </p>
      <Say>
        {temperature === 0
          ? 'At temperature 0 it always takes the likeliest word. That is greedy decoding.'
          : kept.length === 1
            ? 'Only one word is left, so the answer is always the same.'
            : `${kept.length} words are still possible. “${options[0].token}” comes up ${percent(options[0].final)} of the time${temperature < 1 ? ', more than the model said, because a low temperature sharpens the odds' : temperature > 1 ? ', because a high temperature flattens the odds' : ''}.`}
      </Say>
    </>
  );
}
