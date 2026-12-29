import { useMemo, useRef, useState } from 'react';
import { findPath } from '../logic/paths.js';
import { Choice, Say, count, useWidth } from '../parts.jsx';

const METHODS = [
  ['bfs', 'BFS'],
  ['dijkstra', 'Dijkstra'],
  ['astar', 'A*'],
];
const NAMES = Object.fromEntries(METHODS);

// '#' is a wall, '~' is mud. The narrow map is for phones.
const WIDE = [
  '.....................',
  '......#..............',
  '......#....~~~~......',
  '......#...~~~~~~.....',
  '......#...~~~~~~.....',
  '..S...#...~~~~~~..G..',
  '......#...~~~~~~.....',
  '..........~~~~~~.....',
  '...........~~~~......',
  '.....................',
  '.....................',
];
const NARROW = [
  '...........',
  '....#......',
  '....#.~~~..',
  '....#.~~~..',
  '.S..#.~~~.G',
  '....#.~~~..',
  '......~~~..',
  '......~~~..',
  '...........',
];
const read = (map) => {
  const text = map.join('');
  return {
    cols: map[0].length,
    rows: map.length,
    start: text.indexOf('S'),
    goal: text.indexOf('G'),
    kinds: [...text].map((c) => (c === '#' ? 'wall' : c === '~' ? 'mud' : '')),
  };
};

function Grid({ map }) {
  const [kinds, setKinds] = useState(map.kinds);
  const [method, setMethod] = useState('bfs');
  const [tool, setTool] = useState('wall');
  const [wave, setWave] = useState(1); // 0 while drawing, so the search doesn't replay on every cell
  const [focus, setFocus] = useState(map.start);
  const drawing = useRef(false);
  const box = useRef(null);
  const grid = { ...map, kinds };
  const found = useMemo(() => findPath(grid, method), [kinds, method, map]);
  const seen = new Map(found.order.map((i, k) => [i, k]));
  const way = new Map(found.path.map((i, k) => [i, k]));

  const put = (i) => {
    if (i === map.start || i === map.goal) return;
    setWave(0);
    setKinds((old) => old.map((k, j) => (j === i ? (tool === 'clear' ? '' : tool) : k)));
  };
  const move = (e) => {
    const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: map.cols, ArrowUp: -map.cols }[e.key];
    if (!step) return;
    e.preventDefault();
    const to = focus + step;
    const wraps = Math.abs(step) === 1 && Math.floor(to / map.cols) !== Math.floor(focus / map.cols);
    if (to < 0 || to >= kinds.length || wraps) return;
    setFocus(to);
    box.current.children[to].focus();
  };
  const cellAt = (e) => Number(document.elementFromPoint(e.clientX, e.clientY)?.dataset.i ?? NaN);
  const name = (i) => {
    const what = i === map.start ? 'start' : i === map.goal ? 'goal' : kinds[i] || 'clear';
    return `Row ${Math.floor(i / map.cols) + 1}, column ${(i % map.cols) + 1}: ${what}${way.has(i) ? ', on the path' : ''}`;
  };

  return (
    <>
      <div className="bar">
        <Choice
          label="Method"
          value={method}
          set={(m) => {
            setMethod(m);
            setWave((w) => w + 1 || 1);
          }}
          options={METHODS}
        />
        <Choice
          label="Draw"
          value={tool}
          set={setTool}
          options={[
            ['wall', 'Wall'],
            ['mud', 'Mud'],
            ['clear', 'Clear'],
          ]}
        />
        <button
          type="button"
          onClick={() => {
            setKinds(map.kinds);
            setWave(Date.now());
          }}
        >
          Reset the map
        </button>
      </div>
      <div className="stage">
        <div
          key={`${method}${wave}`}
          ref={box}
          className="grid"
          data-wave={wave || undefined}
          style={{ '--cols': map.cols, '--all': found.order.length }}
          onKeyDown={move}
          onPointerDown={(e) => {
            const i = Number(e.target.dataset.i);
            if (Number.isNaN(i)) return;
            drawing.current = true;
            put(i);
          }}
          onPointerMove={(e) => {
            if (drawing.current && e.buttons) {
              const i = cellAt(e);
              if (!Number.isNaN(i) && kinds[i] !== (tool === 'clear' ? '' : tool)) put(i);
            }
          }}
          onPointerUp={() => (drawing.current = false)}
        >
          {kinds.map((kind, i) => {
            const end = i === map.start || i === map.goal;
            return (
              <button
                key={i}
                type="button"
                data-i={i}
                tabIndex={i === focus ? 0 : -1}
                aria-label={name(i)}
                className={[kind, seen.has(i) && 'seen', way.has(i) && 'way', end && 'stop']
                  .filter(Boolean)
                  .join(' ')}
                style={{ '--d': seen.get(i) ?? 0, '--p': way.get(i) ?? 0 }}
                onClick={(e) => e.detail === 0 && put(i)}
              >
                {i === map.start ? 'S' : i === map.goal ? 'G' : ''}
              </button>
            );
          })}
        </div>
      </div>
      <Say>
        {found.path.length
          ? `${NAMES[method]} checked ${count(found.order.length, 'cell')}. Its path is ${count(found.path.length - 1, 'step')} and costs ${found.cost}.${
              method === 'bfs'
                ? ' It counts steps and never looks at the cost of mud.'
                : method === 'astar'
                  ? ' It leans towards the goal, so it can skip cells that lead away.'
                  : ' It always goes on from the cheapest cell so far.'
            }`
          : `The goal is walled off. ${NAMES[method]} checked all ${count(found.order.length, 'cell')} it could reach before it could say so.`}
      </Say>
    </>
  );
}

export function PathFinding() {
  const [ref, width] = useWidth();
  const map = useMemo(() => read(width < 560 ? NARROW : WIDE), [width < 560]);
  return <div ref={ref}>{width > 0 && <Grid key={map.cols} map={map} />}</div>;
}
