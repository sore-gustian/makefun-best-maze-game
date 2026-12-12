// Maze generation for Lantern Deep: a seeded recursive-backtracker maze,
// lightly braided so wrong turns loop instead of dead-ending every time,
// with runes and oil placed far from the start by breadth-first distance.

export function makeRng(seed) {
  // mulberry32: tiny, fast, and identical on every machine for a given seed.
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const DIRS = [
  { dx: 0, dy: -1, wall: "n", opposite: "s" },
  { dx: 1, dy: 0, wall: "e", opposite: "w" },
  { dx: 0, dy: 1, wall: "s", opposite: "n" },
  { dx: -1, dy: 0, wall: "w", opposite: "e" },
];

export function generateMaze(cols, rows, braid, rng) {
  const cells = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      cells.push({ x, y, walls: { n: true, e: true, s: true, w: true }, seen: false });
    }
  }
  const at = (x, y) => (x < 0 || y < 0 || x >= cols || y >= rows ? null : cells[y * cols + x]);

  // Recursive backtracker, iterative so big mazes cannot blow the stack.
  const stack = [at(0, 0)];
  const visited = new Set([0]);
  while (stack.length) {
    const current = stack[stack.length - 1];
    const options = DIRS
      .map((d) => ({ d, cell: at(current.x + d.dx, current.y + d.dy) }))
      .filter(({ cell }) => cell && !visited.has(cell.y * cols + cell.x));
    if (!options.length) { stack.pop(); continue; }
    const { d, cell } = options[Math.floor(rng() * options.length)];
    current.walls[d.wall] = false;
    cell.walls[d.opposite] = false;
    visited.add(cell.y * cols + cell.x);
    stack.push(cell);
  }

  // Braiding: knock out a few extra walls so the maze has loops. A wrong
  // turn then costs time and oil, not a full backtrack every time.
  for (const cell of cells) {
    if (rng() > braid) continue;
    const closed = DIRS.filter((d) => cell.walls[d.wall] && at(cell.x + d.dx, cell.y + d.dy));
    if (!closed.length) continue;
    const d = closed[Math.floor(rng() * closed.length)];
    cell.walls[d.wall] = false;
    at(cell.x + d.dx, cell.y + d.dy).walls[d.opposite] = false;
  }

  return { cols, rows, cells, at };
}

export function distancesFrom(maze, start) {
  // Breadth-first distances through open walls; -1 where unreachable.
  const dist = new Array(maze.cols * maze.rows).fill(-1);
  const queue = [start];
  dist[start.y * maze.cols + start.x] = 0;
  for (let head = 0; head < queue.length; head++) {
    const cell = queue[head];
    for (const d of DIRS) {
      if (cell.walls[d.wall]) continue;
      const next = maze.at(cell.x + d.dx, cell.y + d.dy);
      if (!next || dist[next.y * maze.cols + next.x] !== -1) continue;
      dist[next.y * maze.cols + next.x] = dist[cell.y * maze.cols + cell.x] + 1;
      queue.push(next);
    }
  }
  return dist;
}

export function solutionPath(maze, start, goal) {
  // Shortest open-wall path, used for the hint spark and screenshot staging.
  const prev = new Map();
  const queue = [start];
  prev.set(start.y * maze.cols + start.x, null);
  for (let head = 0; head < queue.length; head++) {
    const cell = queue[head];
    if (cell === goal) break;
    for (const d of DIRS) {
      if (cell.walls[d.wall]) continue;
      const next = maze.at(cell.x + d.dx, cell.y + d.dy);
      if (!next || prev.has(next.y * maze.cols + next.x)) continue;
      prev.set(next.y * maze.cols + next.x, cell);
      queue.push(next);
    }
  }
  const path = [];
  let cursor = goal;
  while (cursor) {
    path.push(cursor);
    cursor = prev.get(cursor.y * maze.cols + cursor.x);
  }
  return path.reverse();
}

export function placePickups(maze, start, gate, runeCount, flaskCount, rng) {
  // Runes go to the far corners of the maze, spread apart; oil flasks sit
  // at mid-range so a detour for light is a real route decision.
  const dist = distancesFrom(maze, start);
  const ranked = maze.cells
    .filter((c) => c !== start && c !== gate)
    .map((c) => ({ cell: c, d: dist[c.y * maze.cols + c.x] }))
    .sort((a, b) => b.d - a.d);

  const runes = [];
  for (const { cell } of ranked) {
    if (runes.length >= runeCount) break;
    const farFromOthers = runes.every(
      (r) => Math.abs(r.x - cell.x) + Math.abs(r.y - cell.y) >= Math.floor(maze.cols / 3),
    );
    if (farFromOthers) runes.push(cell);
  }
  while (runes.length < runeCount && ranked.length) {
    const cell = ranked.shift().cell;
    if (!runes.includes(cell)) runes.push(cell);
  }

  const taken = new Set(runes.map((c) => c.y * maze.cols + c.x));
  const mid = ranked.filter(({ cell, d }) => d > 4 && !taken.has(cell.y * maze.cols + cell.x));
  const flasks = [];
  for (let i = 0; i < flaskCount && mid.length; i++) {
    const pick = mid.splice(Math.floor(rng() * mid.length), 1)[0];
    flasks.push(pick.cell);
  }
  return { runes, flasks };
}
