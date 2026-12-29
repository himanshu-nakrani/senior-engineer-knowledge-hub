// Choosing the next token: temperature first, then top-k, then top-p.
import { softmax } from './attention.js';

export const PROMPT = 'The deploy failed because the';
export const LOGITS = [
  ['database', 4.1],
  ['server', 3.8],
  ['tests', 3.5],
  ['build', 3.1],
  ['disk', 2.4],
  ['network', 2.3],
  ['config', 2.2],
  ['intern', 0.9],
  ['cat', -0.6],
  ['moon', -2.2],
];

export function choose(temperature, topK, topP) {
  const base = softmax(LOGITS.map(([, l]) => l));
  const zero = temperature === 0;
  const heated = zero
    ? base.map((_, i) => (i === 0 ? 1 : 0))
    : softmax(LOGITS.map(([, l]) => l / temperature));
  let sum = 0;
  const kept = heated.map((p, i) => {
    const keep = i < topK && (i === 0 || sum < topP - 1e-12) && p > 0;
    if (keep) sum += p;
    return keep;
  });
  return LOGITS.map(([token], i) => ({
    token,
    base: base[i],
    heated: heated[i],
    kept: kept[i],
    final: kept[i] ? heated[i] / sum : 0,
  }));
}

export function sample(options, random = Math.random) {
  let r = random();
  for (const o of options) {
    r -= o.final;
    if (r < 0) return o.token;
  }
  return options.findLast((o) => o.kept).token;
}
