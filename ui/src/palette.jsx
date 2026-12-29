// Search over the whole hub: Ctrl+K, / or the button in the top bar.
import { useDeferredValue, useMemo, useState } from 'react';
import {
  Combobox,
  ComboboxInput,
  ComboboxOption,
  ComboboxOptions,
  Dialog,
  DialogPanel,
} from '@headlessui/react';
import { KINDS, allItems } from './items.js';
import { escaped, find, normal, snippet } from './logic/search.js';

const LIMITS = { lesson: 6, question: 5, problem: 4, term: 3, company: 4, go: 3 };

const ICONS = {
  go: <path d="M4 10h12M11 5l5 5-5 5" />,
  problem: <path d="M7 6 3 10l4 4M13 6l4 4-4 4" />,
  term: <path d="M4 4h9a3 3 0 0 1 3 3v9H7a3 3 0 0 1-3-3zM7.5 8h5M7.5 11h5" />,
  company: <path d="M4 17V4h7v13M11 8h5v9M2 17h16M6.5 7.5h2M6.5 11h2" />,
};

function Marked({ text, query }) {
  const words = normal(query).split(/\s+/).filter(Boolean).map(escaped);
  if (!words.length) return text;
  return text
    .split(new RegExp(`(?<![a-z0-9])(${words.join('|')})`, 'gi'))
    .map((piece, i) => (i % 2 ? <mark key={i}>{piece}</mark> : piece));
}

function Results({ query, actions }) {
  const items = useMemo(() => allItems(actions), [actions]);
  const groups = useMemo(() => {
    if (query.trim()) return find(items, query, LIMITS);
    const next = window.hub.core
      .filter((d) => window.hub.on(d) && !window.hub.done.has(d.id))
      .slice(0, 4)
      .map((d) => d.id);
    const lessons = items.filter((i) => i.kind === 'lesson');
    const at = new Map(window.hub.lessons.map((d, k) => [d.id, lessons[k]]));
    return [
      { kind: 'lesson', name: 'Next on your route', items: next.map((id) => at.get(id)) },
      { kind: 'go', name: 'Do', items: items.slice(0, actions.length) },
    ];
  }, [items, query, actions]);
  if (!groups.length)
    return (
      <p className="none">
        Nothing matches “{query.trim()}”. Try a shorter word, such as “cache” or “index”.
      </p>
    );
  return groups.map((g) => (
    <section key={g.name ?? g.kind} role="group" aria-label={g.name ?? KINDS[g.kind]}>
      <h3>
        {g.name ?? KINDS[g.kind]}
        {g.total > g.items.length && ` (${g.items.length} of ${g.total})`}
      </h3>
      {g.items.map((i) => (
        <ComboboxOption key={`${i.title}${i.about ?? ''}`} value={i} className="hit">
          {i.no ? (
            <span className="no">{i.no}</span>
          ) : (
            <svg viewBox="0 0 20 20" aria-hidden="true">
              {ICONS[i.kind]}
            </svg>
          )}
          <b>
            <Marked text={i.title} query={query} />
          </b>
          {(i.about || i.body) && (
            <small>
              <Marked
                text={
                  query.trim() &&
                  i.body &&
                  !normal(query)
                    .split(/\s+/)
                    .every((w) => i.titleText.includes(w))
                    ? snippet(i, query)
                    : i.about
                }
                query={query}
              />
            </small>
          )}
        </ComboboxOption>
      ))}
    </section>
  ));
}

export function Palette({ open, close, actions }) {
  const [query, setQuery] = useState('');
  const slow = useDeferredValue(query);
  const shut = () => {
    close();
    setQuery('');
  };
  return (
    <Dialog open={open} onClose={shut} aria-label="Search">
      <div className="veil" aria-hidden="true" />
      <div className="over">
        <DialogPanel className="pal" onKeyDownCapture={(e) => e.key === 'Escape' && shut()}>
          <Combobox
            value={null}
            onChange={(i) => {
              if (!i) return;
              shut();
              i.run();
            }}
          >
            <div className="pal-top">
              <svg viewBox="0 0 20 20" aria-hidden="true">
                <circle cx="8.5" cy="8.5" r="5.5" />
                <path d="M12.8 12.8 17.5 17.5" />
              </svg>
              <ComboboxInput
                autoFocus
                autoComplete="off"
                spellCheck={false}
                aria-label="Search everything"
                placeholder="Lessons, questions, problems, companies"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              <button type="button" className="icon" aria-label="Close" onClick={shut}>
                <svg viewBox="0 0 20 20" aria-hidden="true">
                  <path d="m5 5 10 10M15 5 5 15" />
                </svg>
              </button>
            </div>
            <ComboboxOptions static modal={false} as="div" className="pal-list">
              <Results query={slow} actions={actions} />
            </ComboboxOptions>
          </Combobox>
          <div className="pal-foot" aria-hidden="true">
            <span>
              <kbd>↑</kbd>
              <kbd>↓</kbd> move
            </span>
            <span>
              <kbd>Enter</kbd> open
            </span>
            <span>
              <kbd>Esc</kbd> close
            </span>
          </div>
        </DialogPanel>
      </div>
    </Dialog>
  );
}
