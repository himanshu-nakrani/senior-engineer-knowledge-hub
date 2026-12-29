// Fraud scores as two bell curves: good payments around 0.3, frauds around 0.62.
export const GOOD = { mean: 0.3, sd: 0.12 };
export const FRAUD = { mean: 0.62, sd: 0.14 };

const erf = (x) => {
  const t = 1 / (1 + 0.3275911 * Math.abs(x));
  const poly =
    ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t;
  return Math.sign(x) * (1 - poly * Math.exp(-x * x));
};
export const above = ({ mean, sd }, cut) => 0.5 * (1 - erf((cut - mean) / (sd * Math.SQRT2)));
export const density = ({ mean, sd }, x) =>
  Math.exp(-0.5 * ((x - mean) / sd) ** 2) / (sd * Math.sqrt(2 * Math.PI));

/** What happens to `total` payments when everything scored above `cut` is flagged. */
export function outcome(total, fraudShare, cut) {
  const frauds = Math.round(total * fraudShare);
  const good = total - frauds;
  const caught = Math.round(frauds * above(FRAUD, cut));
  const falseAlarms = Math.round(good * above(GOOD, cut));
  const flagged = caught + falseAlarms;
  return {
    frauds,
    good,
    caught,
    falseAlarms,
    missed: frauds - caught,
    flagged,
    precision: flagged ? caught / flagged : null,
    recall: frauds ? caught / frauds : null,
    accuracy: (caught + good - falseAlarms) / total,
  };
}
