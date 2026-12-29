// Average time in an M/M/c queue: random arrivals, one line, c workers (Erlang C).

export function chanceOfWaiting(workers, load) {
  const a = workers * load; // work arriving, in workers' worth
  let term = 1;
  let sum = 1;
  for (let k = 1; k < workers; k++) {
    term *= a / k;
    sum += term;
  }
  const last = (term * a) / workers / (1 - load);
  return last / (sum + last);
}

/** Average response time for a job that takes `service` ms, at a load from 0 to 1. */
export function responseTime(workers, load, service) {
  if (load >= 1) return Infinity;
  return service + (chanceOfWaiting(workers, load) * service) / (workers * (1 - load));
}
