import { useState } from 'react';
import { binarySearch, slidingWindow } from '../logic/steps.js';
import { Player, Range, Say, useSteps } from '../parts.jsx';

const NUMBERS = [3, 7, 12, 15, 21, 26, 30, 34, 41, 45, 52, 58, 63, 70, 77, 84];

export function BinarySearch() {
  const [target, setTarget] = useState(45);
  const steps = binarySearch(NUMBERS, target);
  const player = useSteps(steps.length, target);
  const now = steps[player.at];
  return (
    <>
      <div className="bar">
        <Range label="Number to look for" value={target} set={setTarget} min={1} max={90} />
        <Player steps={player} />
      </div>
      <div className="stage">
        <div className="cells" style={{ '--n': 17 }} aria-hidden="true">
          {NUMBERS.map((n, i) => (
            <span
              key={n}
              className={
                now.answer === i ? 'hit-it' : now.mid === i ? 'look' : i < now.lo || i >= now.hi ? 'out' : ''
              }
            >
              {n}
            </span>
          ))}
          <span className={now.answer === 16 ? 'hit-it none' : 'none'} />
          <div className="ptr low" style={{ '--at': now.lo }}>
            lo
          </div>
          <div className="ptr high" style={{ '--at': now.hi }}>
            hi
          </div>
        </div>
      </div>
      <Say>{now.say}</Say>
    </>
  );
}

export function SlidingWindow() {
  const [text, setText] = useState('programming');
  const letters = [...text];
  const steps = slidingWindow(text);
  const player = useSteps(steps.length, text);
  const now = steps[player.at];
  return (
    <>
      <div className="bar">
        <label className="txt">
          A word, up to 16 letters
          <input
            value={text}
            maxLength={16}
            spellCheck={false}
            autoComplete="off"
            autoCapitalize="off"
            onChange={(e) => setText(e.target.value.toLowerCase().replace(/\s/g, ''))}
          />
        </label>
        <Player steps={player} />
      </div>
      <div className="stage">
        <div className="cells" style={{ '--n': Math.max(letters.length, 8) }} aria-hidden="true">
          {letters.map((letter, i) => (
            <span key={i} className={now.clash === i ? 'clash' : i < now.l ? 'out' : ''}>
              {letter}
            </span>
          ))}
          <div
            className="win"
            data-empty={now.r === now.l || undefined}
            style={{ '--l': now.l, '--w': now.r - now.l }}
          />
          {now.best.r > 0 && (
            <div className="best" style={{ '--l': now.best.l, '--w': now.best.r - now.best.l }} />
          )}
        </div>
      </div>
      <Say>{now.say}</Say>
    </>
  );
}
