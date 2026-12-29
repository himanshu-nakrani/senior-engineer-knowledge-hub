// Array algorithms as lists of steps, so a demo can move forwards and back.

/** First index whose value is at least `target`, on the half-open range [lo, hi). */
export function binarySearch(values, target) {
  let lo = 0;
  let hi = values.length;
  const steps = [{ lo, hi, mid: null, say: `Look for the first number that is at least ${target}.` }];
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    const small = values[mid] < target;
    const before = { lo, hi };
    if (small) lo = mid + 1;
    else hi = mid;
    steps.push({
      ...before,
      mid,
      next: { lo, hi },
      say: small
        ? `${values[mid]} is less than ${target}, so the answer is to its right. lo = ${lo}.`
        : `${values[mid]} is at least ${target}, so the answer is here or to its left. hi = ${hi}.`,
    });
  }
  const found = lo < values.length;
  steps.push({
    lo,
    hi,
    mid: null,
    answer: lo,
    say: found
      ? `lo and hi meet at ${lo}, where the value is ${values[lo]}. It took ${steps.length - 1} comparisons, not ${lo + 1}.`
      : `lo and hi meet past the end: no number is at least ${target}.`,
  });
  return steps;
}

/** Longest stretch with no repeated character, one step per move of the window. */
export function slidingWindow(text) {
  const letters = [...text];
  const seen = new Set();
  let l = 0;
  let best = { l: 0, r: 0 };
  const steps = [
    { l: 0, r: 0, best, say: 'The window starts empty. Move the right edge one letter at a time.' },
  ];
  letters.forEach((letter, r) => {
    while (seen.has(letter)) {
      const out = letters[l];
      seen.delete(out);
      l += 1;
      steps.push({
        l,
        r,
        best,
        clash: r,
        say: `“${letter}” is already inside, so the left edge moves past “${out}”.`,
      });
    }
    seen.add(letter);
    const longer = r + 1 - l > best.r - best.l;
    if (longer) best = { l, r: r + 1 };
    steps.push({
      l,
      r: r + 1,
      best,
      say: `Take in “${letter}”. The window is ${r + 1 - l} long${longer ? ', the longest so far' : ''}.`,
    });
  });
  const word = letters.slice(best.l, best.r).join('');
  steps.push({
    l: best.l,
    r: best.r,
    best,
    done: true,
    say: letters.length
      ? `Longest: “${word}”, ${best.r - best.l} letters. Each letter entered once and left at most once.`
      : 'Type a word to start.',
  });
  return steps;
}
