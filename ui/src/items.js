// Everything the search covers, collected from the page the first time it opens.
import { normal } from './logic/search.js';

const hub = window.hub;
export const KINDS = {
  go: 'Go to',
  lesson: 'Lessons',
  question: 'Interview questions',
  problem: 'Practice problems',
  term: 'Glossary',
  company: 'Companies',
};

function words(node) {
  const walk = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
  const out = [];
  while (walk.nextNode()) out.push(walk.currentNode.data);
  return out.join(' ').replace(/\s+/g, ' ').trim();
}

const item = (kind, title, extra) => ({
  kind,
  title,
  titleText: normal(title),
  bodyText: extra.body?.toLowerCase(),
  ...extra,
});
const visit = (hash) => () => (location.hash = hash);

function openQuestion(lesson, k) {
  location.hash = lesson.id;
  document.addEventListener(
    'hub:show',
    () => {
      const q = lesson.querySelectorAll('.body > .qa > details')[k];
      q.open = true;
      requestAnimationFrame(() => q.scrollIntoView({ block: 'center' }));
    },
    { once: true },
  );
}

let items;
export function allItems(actions) {
  items ??= [
    ...hub.parts.map((p) =>
      item('go', `Part ${hub.num(p)}: ${hub.names.get(p.id)}`, { run: visit(p.id), weight: -30 }),
    ),
    ...hub.lessons.map((d) =>
      item('lesson', hub.title(d), {
        no: hub.num(hub.home(d)),
        about: hub.about(d),
        body: words(d.querySelector('.body')),
        run: visit(d.id),
        weight: 12,
      }),
    ),
    ...hub.core.flatMap((d) =>
      [...d.querySelectorAll('.body > .qa > details')].map((q, k) =>
        item('question', q.querySelector('summary').textContent, {
          no: hub.num(hub.home(d)),
          about: `From ${hub.title(d)}`,
          run: () => openQuestion(d, k),
        }),
      ),
    ),
    ...[...document.querySelectorAll('#plist li')].map((li) => {
      const a = li.querySelector('a');
      return item('problem', a.textContent, {
        about: `${li.lastElementChild.textContent}, on LeetCode`,
        run: () => window.open(a.href, '_blank', 'noopener'),
      });
    }),
    ...[...document.querySelectorAll('#glossary .gl > div')].map((row) => {
      const a = row.querySelector('a');
      return item('term', a.textContent, {
        about: row.querySelector('dd').textContent,
        run: visit(a.getAttribute('href').slice(1)),
      });
    }),
    ...[...document.querySelectorAll('#company-interview-index .gl > div')].map((row) => {
      const name = row.querySelector('dt').textContent;
      return item('company', name, {
        about: row.querySelector('dd').textContent.trim(),
        run: () => {
          location.hash = 'company-interview-index';
          const box = document.querySelector('#company-interview-index .find input');
          box.value = name;
          box.dispatchEvent(new Event('input', { bubbles: true }));
        },
      });
    }),
  ];
  return [...actions.map((a) => item('go', a.title, a)), ...items];
}
