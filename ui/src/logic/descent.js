// Gradient descent with momentum on two small loss surfaces.
export const SURFACES = {
  bowl: {
    name: 'A long, narrow bowl',
    loss: (x, y) => 0.5 * (x * x + 12 * y * y),
    grad: (x, y) => [x, 12 * y],
    start: [-3.4, 1.5],
    steepest: 12, // the largest curvature: a rate above 2 / 12 blows up
  },
  valleys: {
    name: 'Two valleys',
    loss: (x, y) => 0.12 * x ** 4 - 1.1 * x * x + 0.45 * x + 1.4 * y * y + 3.4,
    grad: (x, y) => [0.48 * x ** 3 - 2.2 * x + 0.45, 2.8 * y],
    start: [0.9, 1.6],
  },
};

export function descend({ loss, grad }, [x0, y0], rate, momentum, steps = 200) {
  let [x, y] = [x0, y0];
  let [vx, vy] = [0, 0];
  const path = [{ x, y, loss: loss(x, y) }];
  for (let k = 0; k < steps; k++) {
    const [gx, gy] = grad(x, y);
    vx = momentum * vx + gx;
    vy = momentum * vy + gy;
    x -= rate * vx;
    y -= rate * vy;
    const value = loss(x, y);
    path.push({ x, y, loss: value });
    if (!Number.isFinite(value) || value > 1e4) return { path, end: 'diverged', at: k + 1 };
    if (Math.hypot(...grad(x, y)) < 0.02 && Math.hypot(vx, vy) < 0.05)
      return { path, end: 'settled', at: k + 1 };
  }
  return { path, end: 'running', at: steps };
}
