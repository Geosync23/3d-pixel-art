// Grid pathfinding for long walks (the guide's "take me there"). It knows nothing about the game: it is handed a function
// that says whether a point is free to stand on.
//
//   lineClear(free, a, b)                  true if the straight line from a to b is free all the way
//   findPath(free, bounds, from, to)       -> [[x, z], ...] ending at `to`, or null if there is no way
//
// Points are [x, z]. `bounds` is [x0, x1, z0, z1], the area worth searching.
const CELL = 0.4;         // size of a grid cell, in metres
const SAMPLE = 0.2;       // spacing of the samples along a line

export function lineClear(free, a, b) {
  const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const n = Math.max(1, Math.ceil(d / SAMPLE));
  for (let i = 1; i <= n; i++) {
    const k = i / n;
    if (!free(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k)) return false;
  }
  return true;
}

export function findPath(free, bounds, from, to) {
  const [x0, x1, z0, z1] = bounds;
  const nx = Math.ceil((x1 - x0) / CELL) + 1;
  const nz = Math.ceil((z1 - z0) / CELL) + 1;
  const cx = (i) => x0 + i * CELL;
  const cz = (j) => z0 + j * CELL;
  // whether each cell is free, worked out only when it is first asked for
  const known = new Int8Array(nx * nz);
  const open = (i, j) => {
    if (i < 0 || j < 0 || i >= nx || j >= nz) return false;
    const id = j * nx + i;
    if (!known[id]) known[id] = free(cx(i), cz(j)) ? 1 : 2;
    return known[id] === 1;
  };
  // the nearest free cell to a point (she may be standing against a wall, where her own cell counts as blocked)
  const cellNear = (p) => {
    const ci = Math.round((p[0] - x0) / CELL);
    const cj = Math.round((p[1] - z0) / CELL);
    for (let r = 0; r <= 4; r++) {
      let best = null;
      let bestD = Infinity;
      for (let j = cj - r; j <= cj + r; j++) {
        for (let i = ci - r; i <= ci + r; i++) {
          if (!open(i, j)) continue;
          const d = Math.hypot(cx(i) - p[0], cz(j) - p[1]);
          if (d < bestD) {
            bestD = d;
            best = [i, j];
          }
        }
      }
      if (best) return best;
    }
    return null;
  };
  const a = cellNear(from);
  const b = cellNear(to);
  if (!a || !b) return null;

  // A*, with a binary heap of cell ids ordered by cost so far plus straight-line distance to the goal
  const N = nx * nz;
  const g = new Float32Array(N).fill(Infinity);
  const f = new Float32Array(N);
  const prev = new Int32Array(N).fill(-1);
  const closed = new Uint8Array(N);
  const heap = [];
  const push = (id) => {
    heap.push(id);
    let k = heap.length - 1;
    while (k > 0) {
      const parent = (k - 1) >> 1;
      if (f[heap[parent]] <= f[heap[k]]) break;
      [heap[parent], heap[k]] = [heap[k], heap[parent]];
      k = parent;
    }
  };
  const pop = () => {
    const top = heap[0];
    const last = heap.pop();
    if (heap.length) {
      heap[0] = last;
      let k = 0;
      for (;;) {
        const l = k * 2 + 1;
        const r = l + 1;
        let m = k;
        if (l < heap.length && f[heap[l]] < f[heap[m]]) m = l;
        if (r < heap.length && f[heap[r]] < f[heap[m]]) m = r;
        if (m === k) break;
        [heap[m], heap[k]] = [heap[k], heap[m]];
        k = m;
      }
    }
    return top;
  };
  const goal = b[1] * nx + b[0];
  const start = a[1] * nx + a[0];
  g[start] = 0;
  f[start] = Math.hypot(b[0] - a[0], b[1] - a[1]);
  push(start);
  let found = false;
  while (heap.length) {
    const id = pop();
    if (closed[id]) continue;
    closed[id] = 1;
    if (id === goal) {
      found = true;
      break;
    }
    const i = id % nx;
    const j = (id - i) / nx;
    for (let dj = -1; dj <= 1; dj++) {
      for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        if (!open(i + di, j + dj)) continue;
        // no squeezing diagonally between two blocked cells
        if (di && dj && (!open(i + di, j) || !open(i, j + dj))) continue;
        const nid = (j + dj) * nx + i + di;
        if (closed[nid]) continue;
        const cost = g[id] + (di && dj ? 1.4142 : 1);
        if (cost >= g[nid]) continue;
        g[nid] = cost;
        f[nid] = cost + Math.hypot(b[0] - i - di, b[1] - j - dj);
        prev[nid] = id;
        push(nid);
      }
    }
  }
  if (!found) return null;

  // the cells walked back from the goal, then only the corners that are needed (each kept point can see the next)
  const cells = [];
  for (let id = goal; id !== -1; id = prev[id]) cells.push([cx(id % nx), cz(Math.floor(id / nx))]);
  cells.reverse();
  const pts = [];
  let at = from;
  let k = 0;
  while (k < cells.length) {
    let far = k;
    for (let m = cells.length - 1; m > k; m--) {
      if (lineClear(free, at, cells[m])) {
        far = m;
        break;
      }
    }
    pts.push(cells[far]);
    at = cells[far];
    k = far + 1;
  }
  // finish on the exact spot asked for when it can be reached, otherwise on the nearest cell
  if (lineClear(free, at, to)) pts.push(to);
  return pts;
}
