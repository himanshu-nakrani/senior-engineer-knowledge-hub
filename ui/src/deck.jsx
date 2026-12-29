// Flashcards made from the interview questions in the lessons. Progress stays in this browser.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Dialog, DialogPanel, DialogTitle } from '@headlessui/react';
import { WAIT, isDue, pickCards, rate } from './logic/deck.js';
import { count } from './parts.jsx';

const hub = window.hub;
const SIZE = 10;
const KEY = 'sefg-cards';
const cards = () =>
  hub.core
    .filter((d) => hub.on(d))
    .flatMap((d) =>
      [...d.querySelectorAll('.body > .qa > details')].map((q, k) => ({ id: `${d.id}/${k}`, d, q })),
    );

export const dueNow = () => {
  const saved = hub.load(KEY, {});
  const now = Date.now();
  return cards().filter((c) => isDue(saved[c.id], now)).length;
};

const when = (days) => (days === 0 ? 'again today' : days === 1 ? 'tomorrow' : `in ${days} days`);
const ANSWERS = [
  ['again', 'Missed it', 'var(--c2)'],
  ['hard', 'Hard', 'var(--c7)'],
  ['good', 'Got it', 'var(--c3)'],
];

function Session({ part, close, header }) {
  const all = useMemo(() => new Map(cards().map((c) => [c.id, c])), []);
  const [round, setRound] = useState(0);
  const ids = useMemo(() => {
    const pool = [...all.values()].filter((c) => !part || hub.home(c.d).id === part).map((c) => c.id);
    return pickCards(pool, hub.load(KEY, {}), SIZE, Date.now());
  }, [all, part, round]);
  const [given, setGiven] = useState([]);
  const [open, setOpen] = useState(false);
  const show = useRef(null);
  const at = given.length;
  const card = all.get(ids[at]);
  const saved = hub.load(KEY, {});

  const reveal = () => setOpen(true);
  const answer = (a) => {
    hub.save(KEY, { ...hub.load(KEY, {}), [ids[at]]: rate(saved[ids[at]], a, Date.now()) });
    setGiven([...given, a]);
    setOpen(false);
  };
  const again = () => {
    setGiven([]);
    setRound(round + 1);
  };
  useEffect(() => {
    show.current?.focus({ preventScroll: true });
  }, [at, open]);
  useEffect(() => {
    const press = (e) => {
      if (!card || e.target.closest('select') || e.metaKey || e.ctrlKey || e.altKey) return;
      if (open && '123'.includes(e.key)) answer(ANSWERS[e.key - 1][0]);
    };
    addEventListener('keydown', press);
    return () => removeEventListener('keydown', press);
  });

  if (!card) {
    const n = (a) => given.filter((g) => g === a).length;
    return (
      <>
        {header(at ? 'Done' : '')}
        <div className="card">
          <DialogTitle>{at ? 'That’s the round.' : 'No cards here yet.'}</DialogTitle>
          {at > 0 ? (
            <>
              <ul className="score">
                <li>
                  <b>{n('good')}</b>got it
                </li>
                <li>
                  <b>{n('hard')}</b>hard
                </li>
                <li>
                  <b>{n('again')}</b>missed
                </li>
              </ul>
              <p>
                {n('again')
                  ? `The ${count(n('again'), 'card')} you missed will come first next time.`
                  : 'Nothing missed. These cards come back over the next days.'}
              </p>
            </>
          ) : (
            <p>
              This part has no interview questions on your route, or none are due. Pick another part above.
            </p>
          )}
        </div>
        <div className="deck-foot">
          {at > 0 && (
            <button type="button" className="show" ref={show} onClick={again}>
              Another round
            </button>
          )}
          <button type="button" onClick={close}>
            Close
          </button>
        </div>
      </>
    );
  }
  return (
    <>
      {header(`${at + 1} of ${ids.length}`)}
      <div className="dots" aria-hidden="true">
        {ids.map((id, i) => (
          <i key={id} className={given[i] ?? (i === at ? 'at' : '')} />
        ))}
      </div>
      <div className="card" key={card.id}>
        <DialogTitle>{card.q.querySelector('summary').textContent}</DialogTitle>
        <p className="from">
          {saved[card.id] ? 'Seen before. ' : ''}From{' '}
          <a href={`#${card.d.id}`} onClick={close}>
            {hub.title(card.d)}
          </a>
        </p>
        {/* the answer is the page's own markup */}
        {open && (
          <div
            className="ans"
            onClick={(e) => e.target.closest('a[href^="#"]') && close()}
            dangerouslySetInnerHTML={{ __html: card.q.lastElementChild.innerHTML }}
          />
        )}
      </div>
      <div className="deck-foot">
        {open ? (
          ANSWERS.map(([key, name, colour], i) => (
            <button
              key={key}
              type="button"
              style={{ '--b': colour }}
              ref={i === 2 ? show : null}
              onClick={() => answer(key)}
            >
              {name}
              <small>{when(WAIT[rate(saved[card.id], key, 0).box])}</small>
            </button>
          ))
        ) : (
          <button type="button" className="show" ref={show} onClick={reveal}>
            Show the answer
          </button>
        )}
      </div>
    </>
  );
}

export function Deck({ open, close }) {
  const [part, setPart] = useState('');
  const header = (text) => (
    <div className="deck-top">
      <select aria-label="Questions from" value={part} onChange={(e) => setPart(e.target.value)}>
        <option value="">Your whole route</option>
        {hub.parts
          .filter((p) => !['p1', 'p18'].includes(p.id))
          .map((p) => (
            <option key={p.id} value={p.id}>{`${hub.num(p)}. ${hub.names.get(p.id)}`}</option>
          ))}
      </select>
      <span role="status">{text}</span>
      <button type="button" className="icon" aria-label="Close" onClick={close}>
        <svg viewBox="0 0 20 20" aria-hidden="true">
          <path d="m5 5 10 10M15 5 5 15" />
        </svg>
      </button>
    </div>
  );
  return (
    <Dialog open={open} onClose={close}>
      <div className="veil" aria-hidden="true" />
      <div className="over high">
        <DialogPanel className="deck">
          <Session key={part} part={part} close={close} header={header} />
        </DialogPanel>
      </div>
    </Dialog>
  );
}
