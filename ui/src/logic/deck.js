// Flashcards in five boxes. A right answer moves a card up a box, and it comes back later.
export const WAIT = [0, 1, 3, 7, 21]; // days before a card in box 0 to 4 is due again
const DAY = 86_400_000;

export function rate(card, answer, now) {
  const box = card?.box ?? 0;
  // a new card you already know skips the first box
  const up = card ? box + 1 : 2;
  const next = answer === 'again' ? 0 : answer === 'hard' ? Math.max(1, box) : Math.min(WAIT.length - 1, up);
  return { box: next, due: now + WAIT[next] * DAY };
}

export const isDue = (card, now) => !!card && card.due <= now;

/** Cards that are due first, oldest first, then new ones in the order of the hub. */
export function pickCards(ids, saved, size, now) {
  const due = ids.filter((id) => isDue(saved[id], now)).sort((a, b) => saved[a].due - saved[b].due);
  const fresh = ids.filter((id) => !saved[id]);
  return [...due, ...fresh].slice(0, size);
}
