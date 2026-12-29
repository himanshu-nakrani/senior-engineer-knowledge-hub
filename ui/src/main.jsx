// Adds the interactive parts to the page. Everything else works without this file.
import { StrictMode, useEffect, useMemo, useState } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { colour } from './code.js';
import { Deck, dueNow } from './deck.jsx';
import { LABS } from './labs/index.jsx';
import { Palette } from './palette.jsx';
import { StationCards } from './stations.jsx';
import { Thumb } from './thumbs.jsx';

const hub = window.hub;
const $ = (s) => document.querySelector(s);

// A demo lives as long as its lesson is on screen. It is drawn at once, so the text below never jumps.
let running = [];
function showLesson(lesson) {
  for (const root of running) root.unmount();
  running = [];
  if (!lesson) return;
  colour(lesson);
  for (const box of lesson.querySelectorAll('[data-lab]')) {
    const Lab = LABS[box.dataset.lab];
    box.replaceChildren();
    const root = createRoot(box);
    flushSync(() => root.render(<Lab />));
    running.push(root);
  }
}

function App() {
  const [open, setOpen] = useState(hub.wantsSearch ? 'search' : null);
  useEffect(() => {
    const find = $('#find');
    const deck = $('#deck');
    const search = () => setOpen('search');
    const cards = () => setOpen('deck');
    const press = (e) => {
      const typing = e.target.closest?.('input, select, textarea, [contenteditable]');
      if (
        (e.key === 'k' && (e.metaKey || e.ctrlKey)) ||
        (e.key === '/' && !typing && !e.metaKey && !e.ctrlKey)
      ) {
        e.preventDefault();
        setOpen('search');
      }
    };
    find.addEventListener('click', search);
    deck.addEventListener('click', cards);
    addEventListener('keydown', press);
    return () => {
      find.removeEventListener('click', search);
      deck.removeEventListener('click', cards);
      removeEventListener('keydown', press);
    };
  }, []);
  const actions = useMemo(
    () => [
      {
        title: 'Practise with flashcards',
        about: 'Ten interview questions from your route',
        run: () => setOpen('deck'),
      },
      {
        title: 'Reading settings',
        about: 'Dark or light, text size, spacing, high contrast and clearer letters',
        body:
          'Dark mode or a light theme, bigger text size, a clearer font, more spacing and high contrast.' +
          ' For accessibility and dyslexia.',
        weight: 20,
        run: () => $('#read').showPopover(),
      },
      {
        title: 'Take a timed mock interview',
        about: 'With a clock and follow-up questions',
        run: () => (location.hash = 'timed-mock-interviews'),
      },
    ],
    [],
  );
  const close = () => {
    setOpen(null);
    showDue();
  };
  return (
    <>
      <Palette open={open === 'search'} close={close} actions={actions} />
      <Deck open={open === 'deck'} close={close} />
      <StationCards map={$('.plan svg')} />
    </>
  );
}

function showDue() {
  const due = dueNow();
  const text = $('#deck small');
  text.dataset.first ??= text.textContent;
  text.textContent = due
    ? `${due} ${due === 1 ? 'card is' : 'cards are'} due today. New ones fill the rest of the round.`
    : text.dataset.first;
}

const box = document.createElement('div');
document.body.append(box);
createRoot(box).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
document.addEventListener('hub:show', (e) => showLesson(e.detail.lesson));
showLesson(hub.lesson);
for (const spot of document.querySelectorAll('[data-thumb]'))
  createRoot(spot).render(<Thumb name={spot.dataset.thumb} />);
showDue();
