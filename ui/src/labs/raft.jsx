import { useEffect, useState } from 'react';
import { leader, newCluster, step, toggle, write } from '../logic/raft.js';
import { Say, Stage } from '../parts.jsx';

const WIRE = {
  beat: 'var(--muted)',
  entry: 'var(--line)',
  ask: 'var(--c4)',
  yes: 'var(--c3)',
  no: 'var(--c2)',
};

function Node({ n, x, y, r, act }) {
  const role = n.alive ? n.role : 'down';
  return (
    <g
      className={`node ${role}`}
      role="button"
      tabIndex={0}
      aria-label={`Node ${n.id + 1}, ${role}, term ${n.term}, ${n.log.length} writes stored, ${n.committed} committed. ${n.alive ? 'Crash it' : 'Restart it'}`}
      transform={`translate(${x} ${y})`}
      onClick={act}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          act();
        }
      }}
    >
      <circle r={r} />
      <text className="id" y="7">
        {n.id + 1}
      </text>
      <text y={r + 20}>{role === 'leader' ? 'leader' : role}</text>
      {/* the last six writes: filled once committed */}
      {n.log.slice(-6).map((entry, i, list) => (
        <rect
          key={entry.value}
          x={(i - list.length / 2) * 15 + 1.5}
          y={r + 29}
          width="12"
          height="12"
          rx="2.5"
          style={
            n.log.length - list.length + i < n.committed
              ? { fill: 'var(--line)', stroke: 'var(--line)', strokeWidth: 2 }
              : { fill: 'var(--bg)', stroke: 'var(--line)', strokeWidth: 2 }
          }
        />
      ))}
    </g>
  );
}

export function Raft() {
  const [state, setState] = useState(() => newCluster());
  const [turn, setTurn] = useState(0);
  const [playing, setPlaying] = useState(false);
  const act = (fn) => {
    setState(fn);
    setTurn((t) => t + 1);
  };
  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => act(step), 1500);
    return () => clearInterval(timer);
  }, [playing]);
  const boss = leader(state);
  return (
    <>
      <div className="bar">
        <div className="row">
          <button type="button" className="main" onClick={() => act(step)}>
            Next step
          </button>
          <button type="button" aria-pressed={playing} onClick={() => setPlaying(!playing)}>
            {playing ? 'Pause' : 'Play'}
          </button>
        </div>
        <div className="row">
          <button type="button" onClick={() => act(write)}>
            Write something
          </button>
          <button type="button" disabled={!boss} onClick={() => act((s) => toggle(s, boss.id))}>
            Crash the leader
          </button>
          <button
            type="button"
            onClick={() => {
              setPlaying(false);
              act(() => newCluster(Date.now() % 9973));
            }}
          >
            Start again
          </button>
        </div>
      </div>
      <Stage
        group
        height={(w) => (w < 480 ? 400 : 380)}
        label="Five nodes. Click a node to crash or restart it."
      >
        {(w, h) => {
          const r = w < 480 ? 25 : 30;
          const [cx, cy, rx, ry] = [w / 2, h / 2 - 12, Math.min(230, w / 2 - 44), h / 2 - 62];
          const at = state.nodes.map((_, i) => {
            const a = (i / 5) * 2 * Math.PI - Math.PI / 2;
            return [cx + rx * Math.cos(a), cy + ry * Math.sin(a) + 6];
          });
          return (
            <>
              {at.flatMap((a, i) =>
                at
                  .slice(i + 1)
                  .map((b, j) => (
                    <line key={`${i}${j}`} className="wire" x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />
                  )),
              )}
              {state.wires.map(({ from, to, kind }) => (
                <g
                  key={`${turn}${from}${to}`}
                  className="msg"
                  style={{
                    '--x0': `${at[from][0]}px`,
                    '--y0': `${at[from][1]}px`,
                    '--x1': `${at[to][0]}px`,
                    '--y1': `${at[to][1]}px`,
                  }}
                >
                  <circle r="8" style={{ fill: WIRE[kind] }} />
                </g>
              ))}
              {state.nodes.map((n, i) => (
                <Node
                  key={n.id}
                  n={n}
                  x={at[i][0]}
                  y={at[i][1]}
                  r={r}
                  act={() => act((s) => toggle(s, n.id))}
                />
              ))}
            </>
          );
        }}
      </Stage>
      <p className="aside">
        Term {Math.max(...state.nodes.map((n) => n.term))}. Click a node to crash or restart it. Squares are
        writes: hollow when only stored, filled once committed.
      </p>
      <Say>{state.say}</Say>
    </>
  );
}
