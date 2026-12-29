// Search over lessons, questions, problems, terms and companies.
export const normal = (text) =>
  text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '');

export const escaped = (w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function countWords(text, w) {
  let starts = 0;
  let inside = 0;
  for (let at = text.indexOf(w); at >= 0; at = text.indexOf(w, at + w.length)) {
    if (at === 0 || !/[a-z0-9]/.test(text[at - 1])) starts += 1;
    else inside += 1;
  }
  return { starts, inside };
}

/** Every word must be there. Words in the title count most, and more so at the start of a word. */
export function score(item, words) {
  let total = 0;
  let weak = 1; // a word found only in the middle of others, as “rate” in “separate”
  for (const w of words) {
    const at = item.titleText.indexOf(w);
    if (at >= 0) {
      const starts = at === 0 || !/[a-z0-9]/.test(item.titleText[at - 1]);
      total += (starts ? 90 : 40) + (item.titleText === w ? 80 : 0) + (at === 0 ? 15 : 0);
    } else {
      const { starts, inside } = countWords(item.bodyText ?? '', w);
      if (!starts && !inside) return 0;
      total += starts ? 8 + Math.min(24, starts * 2) : 2;
      if (!starts) weak = 0.3; // “raft” should find Raft before “draft”
    }
  }
  return total * weak + (item.weight ?? 0);
}

export function find(items, query, limits) {
  const words = normal(query).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const ranked = items
    .map((item) => ({ item, points: score(item, words) }))
    .filter((r) => r.points > 0)
    .sort((a, b) => b.points - a.points);
  const groups = new Map();
  for (const { item, points } of ranked) {
    const g = groups.get(item.kind) ?? { kind: item.kind, best: points, total: 0, items: [] };
    g.total += 1;
    if (g.items.length < (limits[item.kind] ?? 5)) g.items.push(item);
    groups.set(item.kind, g);
  }
  return [...groups.values()].sort((a, b) => b.best - a.best);
}

/** A short piece of the text around the first match. */
export function snippet(item, query, length = 120) {
  if (!item.body) return '';
  const words = normal(query)
    .split(/\s+/)
    .filter((w) => w && !item.titleText.includes(w));
  // the first place where one of the words begins
  const starts = words.map((w) => item.bodyText.search(new RegExp(`(?<![a-z0-9])${escaped(w)}`)));
  const at = Math.max(0, ...starts);
  const from = at > 40 ? item.body.indexOf(' ', at - 40) + 1 : 0;
  const cut = item.body.slice(from, from + length);
  return (
    (from ? '… ' : '') + cut.slice(0, cut.lastIndexOf(' ') > 60 ? cut.lastIndexOf(' ') : undefined) + ' …'
  );
}
