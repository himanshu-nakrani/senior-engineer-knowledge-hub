// One attention head over a short sentence. The query and key vectors are made up by hand,
// so that the pronoun looks for the thing it stands for. A real model learns them.
export const TOKENS = ['The', 'robot', 'dropped', 'the', 'cup', 'because', 'it', 'was', 'wet'];

// each vector: [is a thing, is an action, can be wet, joins words]
export const KEYS = [
  [0.1, 0, 0, 0.6],
  [2.2, 0.1, 0.3, 0],
  [0.2, 2.3, 0, 0],
  [0.1, 0, 0, 0.6],
  [2.0, 0, 2.0, 0],
  [0, 0.2, 0, 1.9],
  [0.9, 0, 0.6, 0.2],
  [0, 1.0, 0, 0.8],
  [0.1, 0, 2.2, 0],
];
export const QUERIES = [
  [0.6, 0, 0, 0.6],
  [1.0, 0.8, 0, 0.2],
  [2.4, 0.4, 0, 0],
  [0.4, 1.0, 0, 0.6],
  [0.8, 2.2, 0, 0.2],
  [0.4, 2.0, 0, 0.8],
  [2.0, 0, 1.6, 0],
  [1.6, 0.2, 0.8, 0.4],
  [1.4, 0, 2.0, 0],
];

export const softmax = (scores) => {
  const top = Math.max(...scores);
  const powers = scores.map((s) => Math.exp(s - top));
  const sum = powers.reduce((a, b) => a + b, 0);
  return powers.map((p) => p / sum);
};

/** For token i: the score, the scaled score and the weight of every token it may look at. */
export function attend(i, { causal = true, scaled = true } = {}) {
  const width = KEYS[0].length;
  const seen = TOKENS.map((_, j) => !causal || j <= i);
  const scores = KEYS.map((k) => k.reduce((sum, v, d) => sum + v * QUERIES[i][d], 0));
  const used = scores.map((s) => (scaled ? s / Math.sqrt(width) : s));
  const weights = softmax(used.map((s, j) => (seen[j] ? s : -Infinity)));
  return TOKENS.map((token, j) => ({
    token,
    seen: seen[j],
    score: scores[j],
    scaled: used[j],
    weight: weights[j],
  }));
}
