const MAX_CELLS = 14000;

export function makeGrid(rects, width, height, cellSize = 24, maxCells = MAX_CELLS, clearance = 8) {
  const safeWidth = Math.max(1, Math.ceil(width));
  const safeHeight = Math.max(1, Math.ceil(height));
  let size = Math.max(cellSize, Math.ceil(Math.sqrt((safeWidth * safeHeight) / maxCells)));
  while (Math.ceil(safeWidth / size) * Math.ceil(safeHeight / size) > maxCells) size++;
  const cols = Math.max(1, Math.ceil(safeWidth / size));
  const rows = Math.max(1, Math.ceil(safeHeight / size));
  const blocked = new Uint8Array(cols * rows);
  for (const rect of rects) {
    if (rect.right + clearance <= 0 || rect.bottom + clearance <= 0 || rect.left - clearance >= safeWidth || rect.top - clearance >= safeHeight) continue;
    const left = Math.max(0, rect.left - clearance);
    const right = Math.min(safeWidth, rect.right + clearance);
    const top = Math.max(0, rect.top - clearance);
    const bottom = Math.min(safeHeight, rect.bottom + clearance);
    const x0 = Math.max(0, Math.floor(left / size));
    const x1 = Math.min(cols - 1, Math.floor(Math.max(left, right - 0.01) / size));
    const y0 = Math.max(0, Math.floor(top / size));
    const y1 = Math.min(rows - 1, Math.floor(Math.max(top, bottom - 0.01) / size));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) blocked[y * cols + x] = 1;
  }
  return { width: safeWidth, height: safeHeight, cellSize: size, cols, rows, blocked };
}

function cellFor(grid, point) {
  const x = Math.max(0, Math.min(grid.cols - 1, Math.floor(point.x / grid.cellSize)));
  const y = Math.max(0, Math.min(grid.rows - 1, Math.floor(point.y / grid.cellSize)));
  return y * grid.cols + x;
}

function center(grid, id) {
  return { x: Math.min(grid.width, (id % grid.cols + 0.5) * grid.cellSize), y: Math.min(grid.height, (Math.floor(id / grid.cols) + 0.5) * grid.cellSize) };
}

function nearestOpen(grid, origin) {
  const start = cellFor(grid, origin);
  if (!grid.blocked[start]) return start;
  const maxRadius = Math.max(grid.cols, grid.rows);
  for (let r = 1; r <= maxRadius; r++) {
    let best = -1;
    let bestDistance = Infinity;
    for (let y = Math.max(0, Math.floor(start / grid.cols) - r); y <= Math.min(grid.rows - 1, Math.floor(start / grid.cols) + r); y++) {
      for (let x = Math.max(0, start % grid.cols - r); x <= Math.min(grid.cols - 1, start % grid.cols + r); x++) {
        if (Math.max(Math.abs(x - start % grid.cols), Math.abs(y - Math.floor(start / grid.cols))) !== r) continue;
        const id = y * grid.cols + x;
        if (grid.blocked[id]) continue;
        const p = center(grid, id);
        const d = (p.x - origin.x) ** 2 + (p.y - origin.y) ** 2;
        if (d < bestDistance) { best = id; bestDistance = d; }
      }
    }
    if (best !== -1) return best;
  }
  return -1;
}

class MinHeap {
  items = [];
  push(item) {
    const a = this.items; a.push(item); let i = a.length - 1;
    while (i > 0) { const p = (i - 1) >> 1; if (a[p].score <= item.score) break; a[i] = a[p]; i = p; }
    a[i] = item;
  }
  pop() {
    const a = this.items; if (!a.length) return null;
    const root = a[0], tail = a.pop();
    if (a.length) { let i = 0; while (true) { let c = i * 2 + 1; if (c >= a.length) break; if (c + 1 < a.length && a[c + 1].score < a[c].score) c++; if (a[c].score >= tail.score) break; a[i] = a[c]; i = c; } a[i] = tail; }
    return root;
  }
  get length() { return this.items.length; }
}

export function findPath(grid, from, to) {
  const start = nearestOpen(grid, from);
  if (start < 0) return [];
  const target = cellFor(grid, to);
  const total = grid.cols * grid.rows;
  const previous = new Int32Array(total).fill(-1);
  const g = new Float64Array(total).fill(Infinity);
  const closed = new Uint8Array(total);
  const heap = new MinHeap();
  g[start] = 0;
  heap.push({ id: start, score: 0 });
  const neighbors = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  while (heap.length) {
    const current = heap.pop().id;
    if (closed[current]) continue;
    closed[current] = 1;
    if (current === target && !grid.blocked[target]) break;
    const x = current % grid.cols, y = Math.floor(current / grid.cols);
    for (const [dx, dy] of neighbors) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= grid.cols || ny >= grid.rows) continue;
      const next = ny * grid.cols + nx;
      if (grid.blocked[next] || closed[next]) continue;
      if (dx && dy && (grid.blocked[y * grid.cols + nx] || grid.blocked[ny * grid.cols + x])) continue;
      const step = dx && dy ? Math.SQRT2 : 1;
      const candidate = g[current] + step;
      if (candidate >= g[next]) continue;
      g[next] = candidate; previous[next] = current;
      const h = Math.hypot(nx - target % grid.cols, ny - Math.floor(target / grid.cols));
      heap.push({ id: next, score: candidate + h });
    }
  }
  let end = target;
  if (grid.blocked[end] || !Number.isFinite(g[end])) {
    let distance = Infinity; end = -1;
    for (let id = 0; id < total; id++) if (closed[id]) {
      const p = center(grid, id);
      const d = (p.x - to.x) ** 2 + (p.y - to.y) ** 2;
      if (d < distance) { distance = d; end = id; }
    }
  }
  if (end < 0 || !closed[end]) return [];
  const path = [];
  for (let id = end; id !== -1; id = previous[id]) path.push(center(grid, id));
  path.reverse();
  return path.slice(0, total);
}
