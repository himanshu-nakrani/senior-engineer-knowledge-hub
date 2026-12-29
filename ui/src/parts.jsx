// Small building blocks shared by the demos.
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';

/** The element's width in CSS pixels, kept up to date. */
export function useWidth() {
  const ref = useRef(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    // known before the first paint, so the drawing starts at its final size
    const css = getComputedStyle(ref.current);
    setWidth(Math.floor(ref.current.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight)));
    const watch = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    watch.observe(ref.current);
    return () => watch.disconnect();
  }, []);
  return [ref, width];
}

/** A drawing that is laid out again for every width, so its text never shrinks. */
export function Stage({ height, label, children, group, flush }) {
  const [ref, width] = useWidth();
  const h = typeof height === 'function' ? height(width || 640) : height;
  return (
    <div className={flush ? 'stage flush' : 'stage'}>
      <div ref={ref} style={{ height: h }}>
        {width > 0 && (
          <svg width={width} height={h} role={group ? 'group' : 'img'} aria-label={label}>
            {children(width, h)}
          </svg>
        )}
      </div>
    </div>
  );
}

export function Range({ label, value, set, min, max, step = 1, show = String }) {
  const id = useId();
  return (
    <div className="rng">
      <label htmlFor={id}>{label}</label>
      <output htmlFor={id}>{show(value)}</output>
      <input
        id={id}
        type="range"
        {...{ min, max, step, value }}
        aria-valuetext={show(value)}
        onChange={(e) => set(Number(e.target.value))}
      />
    </div>
  );
}

export function Choice({ label, value, set, options }) {
  const name = useId();
  return (
    <fieldset className="chs">
      <legend>{label}</legend>
      <div>
        {options.map(([key, text]) => (
          <label key={key}>
            <input type="radio" name={name} checked={key === value} onChange={() => set(key)} />
            {text}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** What just happened, in words. Screen readers hear it too. */
export const Say = ({ children }) => (
  <p className="tell" role="status">
    <span>{children}</span>
  </p>
);

/** Moves through a list of steps, and starts again when `about` changes. */
export function useSteps(count, about) {
  const [at, setAt] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [seen, setSeen] = useState(about);
  const last = count - 1;
  if (seen !== about) {
    setSeen(about);
    setAt(0);
    setPlaying(false);
  }
  useEffect(() => {
    if (!playing) return;
    if (at >= last) return setPlaying(false);
    const timer = setTimeout(() => setAt(at + 1), 1100);
    return () => clearTimeout(timer);
  }, [playing, at, last]);
  const go = (to) => {
    setPlaying(false);
    setAt(Math.max(0, Math.min(last, to)));
  };
  const play = () => {
    if (at >= last) setAt(0);
    setPlaying(!playing);
  };
  return { at: Math.min(at, last), last, go, play, playing };
}

export const Player = ({ steps: { at, last, go, play, playing } }) => (
  <div className="row" role="group" aria-label="Steps">
    <button type="button" className="main" onClick={() => go(at + 1)} disabled={at >= last}>
      Next step
    </button>
    <button type="button" onClick={() => go(at - 1)} disabled={at === 0}>
      Back
    </button>
    <button type="button" onClick={play}>
      {playing ? 'Pause' : at >= last ? 'Play again' : 'Play'}
    </button>
  </div>
);

export const percent = (v, digits = 0) =>
  new Intl.NumberFormat('en-GB', { style: 'percent', maximumFractionDigits: digits }).format(v);
export const whole = (v) => new Intl.NumberFormat('en-GB', { maximumFractionDigits: 0 }).format(v);
export const count = (n, one, many = `${one}s`) => `${whole(n)} ${n === 1 ? one : many}`;
export const COLOURS = [1, 2, 3, 4, 5, 6, 7].map((n) => `var(--c${n})`);
