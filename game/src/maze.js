// Maze carving and route-finding. A maze is a grid of cells; each cell keeps
// a bitmask of its standing walls (N=1, E=2, S=4, W=8).

import { mulberry32, shuffle } from './rng.js';

export const DIRS = [
  { dx: 0, dy: -1, wall: 1, opposite: 4, name: 'north' },
  { dx: 1, dy: 0, wall: 2, opposite: 8, name: 'east' },
  { dx: 0, dy: 1, wall: 4, opposite: 1, name: 'south' },
  { dx: -1, dy: 0, wall: 8, opposite: 2, name: 'west' },
];

export function cellIndex(maze, x, y) { return y * maze.cols + x; }
export function inBounds(maze, x, y) { return x >= 0 && y >= 0 && x < maze.cols && y < maze.rows; }
export function hasWall(maze, x, y, dir) { return (maze.walls[cellIndex(maze, x, y)] & dir.wall) !== 0; }

export function openNeighbours(maze, x, y) {
  const out = [];
  for (const dir of DIRS) {
    const nx = x + dir.dx, ny = y + dir.dy;
    if (inBounds(maze, nx, ny) && !hasWall(maze, x, y, dir)) out.push({ x: nx, y: ny, dir });
  }
  return out;
}

// Recursive-backtracker carve, then braid: knock out a few extra walls so the
// vault has loops — a wrong turn costs time, never a dead restart.
export function carveMaze(cols, rows, seed, braid = 0.14) {
  const rand = mulberry32(seed);
  const walls = new Uint8Array(cols * rows).fill(15);
  const seen = new Uint8Array(cols * rows);
  const maze = { cols, rows, walls, seed };
  const stack = [{ x: 0, y: rows - 1 }];
  seen[cellIndex(maze, 0, rows - 1)] = 1;
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const options = DIRS
      .map((dir) => ({ dir, x: cur.x + dir.dx, y: cur.y + dir.dy }))
      .filter((n) => inBounds(maze, n.x, n.y) && !seen[cellIndex(maze, n.x, n.y)]);
    if (!options.length) { stack.pop(); continue; }
    const pick = options[Math.floor(rand() * options.length)];
    walls[cellIndex(maze, cur.x, cur.y)] &= ~pick.dir.wall;
    walls[cellIndex(maze, pick.x, pick.y)] &= ~pick.dir.opposite;
    seen[cellIndex(maze, pick.x, pick.y)] = 1;
    stack.push({ x: pick.x, y: pick.y });
  }
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if (rand() > braid) continue;
      const closed = DIRS.filter((dir) => {
        const nx = x + dir.dx, ny = y + dir.dy;
        return inBounds(maze, nx, ny) && hasWall(maze, x, y, dir);
      });
      if (!closed.length) continue;
      const dir = closed[Math.floor(rand() * closed.length)];
      walls[cellIndex(maze, x, y)] &= ~dir.wall;
      walls[cellIndex(maze, x + dir.dx, y + dir.dy)] &= ~dir.opposite;
    }
  }
  return maze;
}

// Breadth-first distances from one cell; -1 where the walls say no.
export function distancesFrom(maze, sx, sy) {
  const dist = new Int32Array(maze.cols * maze.rows).fill(-1);
  const queue = [{ x: sx, y: sy }];
  dist[cellIndex(maze, sx, sy)] = 0;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    for (const n of openNeighbours(maze, cur.x, cur.y)) {
      const i = cellIndex(maze, n.x, n.y);
      if (dist[i] === -1) { dist[i] = dist[cellIndex(maze, cur.x, cur.y)] + 1; queue.push(n); }
    }
  }
  return dist;
}

// The shortest walking route between two cells, start excluded, goal included.
export function findPath(maze, sx, sy, gx, gy) {
  if (sx === gx && sy === gy) return [];
  const dist = distancesFrom(maze, gx, gy);
  if (dist[cellIndex(maze, sx, sy)] === -1) return null;
  const path = [];
  let x = sx, y = sy;
  while (x !== gx || y !== gy) {
    const here = dist[cellIndex(maze, x, y)];
    const step = openNeighbours(maze, x, y).find((n) => dist[cellIndex(maze, n.x, n.y)] === here - 1);
    if (!step) return null;
    x = step.x; y = step.y;
    path.push({ x, y });
  }
  return path;
}

export function deadEnds(maze) {
  const out = [];
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      if (openNeighbours(maze, x, y).length === 1) out.push({ x, y });
    }
  }
  return out;
}

// Scatter pickups where a detour is rewarded: dead ends first, then far cells,
// never on the start, the exit, or each other.
export function scatter(maze, count, seed, banned) {
  const rand = mulberry32(seed ^ 0x9e3779b9);
  const taken = new Set(banned.map((c) => cellIndex(maze, c.x, c.y)));
  const ends = shuffle(deadEnds(maze).filter((c) => !taken.has(cellIndex(maze, c.x, c.y))), rand);
  const rest = [];
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      if (!taken.has(cellIndex(maze, x, y))) rest.push({ x, y });
    }
  }
  shuffle(rest, rand);
  const out = [];
  for (const cell of [...ends, ...rest]) {
    if (out.length >= count) break;
    const i = cellIndex(maze, cell.x, cell.y);
    if (taken.has(i)) continue;
    taken.add(i);
    out.push(cell);
  }
  return out;
}

// The cell farthest (by walking) from the start: where the way out belongs.
export function farthestCell(maze, sx, sy) {
  const dist = distancesFrom(maze, sx, sy);
  let best = { x: sx, y: sy }, bestDist = -1;
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const d = dist[cellIndex(maze, x, y)];
      if (d > bestDist) { bestDist = d; best = { x, y }; }
    }
  }
  return { ...best, distance: bestDist };
}
