// Lantern of the Sunken Vault — game state, movement, sentries, and input.
// Keyboard walks cell to cell; a mouse click pathfinds and the bearer follows.

import { LEVELS, SCORE } from './levels.js';
import { DIRS, carveMaze, cellIndex, farthestCell, findPath, hasWall, scatter } from './maze.js';
import { VIEW, cameraFor, drawGame } from './render.js';
import { isMuted, setMuted, sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shotMode = params.get('shot');

const store = {
  read(key) { try { return localStorage.getItem(key); } catch { return null; } },
  write(key, value) { try { localStorage.setItem(key, value); } catch { /* private mode */ } },
};

const state = {
  mode: 'title',
  levelIndex: 0,
  level: LEVELS[0],
  maze: null,
  exit: { x: 0, y: 0 },
  keyCell: null,
  pickups: [],
  sentries: [],
  player: { x: 0, y: 0, px: 0, py: 0, faceX: 1, faceY: 0 },
  queue: [],
  hoverPath: null,
  visited: null,
  visitedCount: 0,
  elapsed: 0,
  steps: 0,
  totalSteps: 0,
  score: 0,
  hearts: 3,
  gemsGot: 0,
  hasKey: false,
  invuln: 0,
  torchLeft: 0,
  lanternRadius: 4.6,
  flash: 0,
  toast: '',
  toastLeft: 0,
  best: null,
  newBest: false,
};

function toast(message) { state.toast = message; state.toastLeft = 2.6; }

function markVisited(x, y) {
  // The lantern reveals the cell you stand in and the corridors it touches.
  const cells = [{ x, y }];
  for (const dir of DIRS) {
    if (!hasWall(state.maze, x, y, dir)) cells.push({ x: x + dir.dx, y: y + dir.dy });
  }
  for (const cell of cells) {
    const i = cellIndex(state.maze, cell.x, cell.y);
    if (!state.visited[i]) { state.visited[i] = 1; state.visitedCount++; }
  }
}

function setupLevel(index, keepScore = true) {
  const level = LEVELS[index];
  state.levelIndex = index;
  state.level = level;
  state.maze = carveMaze(level.cols, level.rows, level.seed);
  const start = { x: 0, y: level.rows - 1 };
  state.exit = farthestCell(state.maze, start.x, start.y);
  state.player = { x: start.x, y: start.y, px: start.x, py: start.y, faceX: 1, faceY: 0 };
  state.queue = [];
  state.hoverPath = null;
  state.visited = new Uint8Array(level.cols * level.rows);
  state.visitedCount = 0;
  state.elapsed = 0;
  state.steps = 0;
  if (!keepScore) { state.score = 0; state.totalSteps = 0; }
  state.hearts = 3;
  state.gemsGot = 0;
  state.hasKey = false;
  state.invuln = 0;
  state.torchLeft = 0;
  state.lanternRadius = level.lantern;
  state.flash = 0;
  state.newBest = false;
  const saved = store.read(`lantern-best-${index}`);
  state.best = saved ? Number(saved) : null;

  const banned = [start, state.exit];
  state.pickups = [];
  state.keyCell = null;
  if (level.key) {
    // The key hides off the direct route: far from both start and door.
    const spots = scatter(state.maze, 6, level.seed + 77, banned);
    const mid = spots.sort((a, b) =>
      (Math.abs(a.x - state.exit.x) + Math.abs(a.y - state.exit.y)) -
      (Math.abs(b.x - state.exit.x) + Math.abs(b.y - state.exit.y)))[2] || spots[0];
    state.keyCell = mid;
    state.pickups.push({ kind: 'key', x: mid.x, y: mid.y, taken: false });
    banned.push(mid);
  }
  for (const cell of scatter(state.maze, level.gems, level.seed + 11, banned)) {
    state.pickups.push({ kind: 'gem', x: cell.x, y: cell.y, taken: false });
    banned.push(cell);
  }
  for (const cell of scatter(state.maze, 2, level.seed + 23, banned)) {
    state.pickups.push({ kind: 'torch', x: cell.x, y: cell.y, taken: false });
    banned.push(cell);
  }
  for (const cell of scatter(state.maze, 1, level.seed + 37, banned)) {
    state.pickups.push({ kind: 'heart', x: cell.x, y: cell.y, taken: false });
    banned.push(cell);
  }
  // Sentries start far from the bearer and patrol by wandering the corridors.
  const sentrySpots = scatter(state.maze, level.sentries * 3, level.seed + 51, banned)
    .filter((c) => Math.abs(c.x - start.x) + Math.abs(c.y - start.y) > 6)
    .slice(0, level.sentries);
  state.sentries = sentrySpots.map((cell, i) => ({
    x: cell.x, y: cell.y, px: cell.x, py: cell.y,
    target: null, wait: i * 0.7, phase: i * 1.9, speed: 1.55 + index * 0.12,
  }));
  markVisited(start.x, start.y);
  state.mode = 'playing';
}

function collectAt(x, y) {
  for (const item of state.pickups) {
    if (item.taken || item.x !== x || item.y !== y) continue;
    item.taken = true;
    if (item.kind === 'gem') { state.gemsGot++; state.score += SCORE.gem; sfx.gem(); toast(`Gem +${SCORE.gem}`); }
    if (item.kind === 'key') { state.hasKey = true; state.score += SCORE.key; sfx.key(); toast('Golden key! The EXIT door is open.'); }
    if (item.kind === 'torch') { state.torchLeft = 20; state.score += SCORE.torch; sfx.torch(); toast('Torch lit — the lantern burns brighter.'); }
    if (item.kind === 'heart') {
      state.hearts = Math.min(3, state.hearts + 1);
      state.score += SCORE.heart; sfx.heart(); toast('A spare heart, warm in the dark.');
    }
  }
}

function finishLevel() {
  const parBonus = Math.max(0, Math.round(state.level.par - state.elapsed)) * SCORE.parSecond;
  state.score += SCORE.level + parBonus;
  if (!state.best || state.elapsed < state.best) {
    state.best = state.elapsed;
    state.newBest = true;
    store.write(`lantern-best-${state.levelIndex}`, String(state.elapsed));
  }
  state.mode = 'levelComplete';
  sfx.door();
  setTimeout(() => sfx.win(), 350);
}

function arriveAt(x, y) {
  state.player.x = x;
  state.player.y = y;
  state.steps++;
  state.totalSteps++;
  markVisited(x, y);
  collectAt(x, y);
  if (x === state.exit.x && y === state.exit.y) {
    if (state.level.key && !state.hasKey) {
      sfx.locked();
      toast('Locked. The golden key is still hidden in the vault.');
      state.queue = [];
    } else {
      finishLevel();
    }
  }
}

function tryStep(dir) {
  const p = state.player;
  if (state.queue.length) return;
  if (hasWall(state.maze, p.x, p.y, dir)) { sfx.bump(); return; }
  p.faceX = dir.dx; p.faceY = dir.dy;
  state.queue = [{ x: p.x + dir.dx, y: p.y + dir.dy }];
}

function walkTo(gx, gy) {
  const p = state.player;
  const path = findPath(state.maze, p.x, p.y, gx, gy);
  if (path && path.length) { state.queue = path; sfx.click(); }
}

function hurtPlayer() {
  if (state.invuln > 0 || state.mode !== 'playing') return;
  state.hearts--;
  state.elapsed += 5;
  state.flash = 0.9;
  state.invuln = 2.2;
  state.queue = [];
  sfx.hurt();
  if (state.hearts <= 0) {
    state.mode = 'gameOver';
    sfx.lose();
  } else {
    toast('A sentry catches you! −1 heart, +5 seconds.');
  }
}

function updatePlayer(dt) {
  const p = state.player;
  const speed = 5.2; // cells per second
  let budget = speed * dt;
  while (budget > 0 && state.queue.length) {
    const target = state.queue[0];
    const dx = target.x - p.px, dy = target.y - p.py;
    const dist = Math.hypot(dx, dy);
    if (dist <= budget) {
      p.px = target.x; p.py = target.y;
      budget -= dist;
      state.queue.shift();
      sfx.step();
      arriveAt(target.x, target.y);
      if (state.mode !== 'playing') return;
    } else {
      p.px += (dx / dist) * budget;
      p.py += (dy / dist) * budget;
      p.faceX = Math.sign(dx) || p.faceX;
      p.faceY = Math.sign(dy);
      budget = 0;
    }
  }
}

function updateSentries(dt) {
  for (const sentry of state.sentries) {
    if (sentry.wait > 0) { sentry.wait -= dt; continue; }
    if (!sentry.target) {
      // Patrol: pick a far corridor cell and drift there, then pick another.
      const gx = Math.floor(Math.random() * state.maze.cols);
      const gy = Math.floor(Math.random() * state.maze.rows);
      const path = findPath(state.maze, sentry.x, sentry.y, gx, gy);
      sentry.path = path && path.length > 3 ? path : null;
      sentry.target = sentry.path ? sentry.path[0] : null;
      if (!sentry.target) { sentry.wait = 0.4; continue; }
    }
    const dx = sentry.target.x - sentry.px, dy = sentry.target.y - sentry.py;
    const dist = Math.hypot(dx, dy);
    const step = sentry.speed * dt;
    if (dist <= step) {
      sentry.px = sentry.target.x; sentry.py = sentry.target.y;
      sentry.x = sentry.target.x; sentry.y = sentry.target.y;
      sentry.path.shift();
      sentry.target = sentry.path[0] || null;
      if (!sentry.target) sentry.wait = 0.5 + Math.random() * 0.8;
    } else {
      sentry.px += (dx / dist) * step;
      sentry.py += (dy / dist) * step;
    }
    const p = state.player;
    if (Math.hypot(sentry.px - p.px, sentry.py - p.py) < 0.55) hurtPlayer();
  }
}

function update(dt) {
  if (state.flash > 0) state.flash = Math.max(0, state.flash - dt * 1.6);
  if (state.toastLeft > 0) state.toastLeft -= dt;
  if (state.mode !== 'playing') return;
  state.elapsed += dt;
  if (state.invuln > 0) state.invuln -= dt;
  if (state.torchLeft > 0) state.torchLeft -= dt;
  const targetRadius = state.level.lantern + (state.torchLeft > 0 ? 1.7 : 0);
  state.lanternRadius += (targetRadius - state.lanternRadius) * Math.min(1, dt * 3);
  updatePlayer(dt);
  if (state.mode === 'playing') updateSentries(dt);
}

const KEY_DIRS = {
  ArrowUp: DIRS[0], KeyW: DIRS[0],
  ArrowRight: DIRS[1], KeyD: DIRS[1],
  ArrowDown: DIRS[2], KeyS: DIRS[2],
  ArrowLeft: DIRS[3], KeyA: DIRS[3],
};
const held = new Set();

function advance() {
  if (state.mode === 'title') { setupLevel(0, false); sfx.click(); }
  else if (state.mode === 'levelComplete') {
    if (state.levelIndex >= LEVELS.length - 1) { state.mode = 'campaignWin'; sfx.win(); }
    else setupLevel(state.levelIndex + 1);
  } else if (state.mode === 'gameOver') setupLevel(state.levelIndex);
  else if (state.mode === 'campaignWin') setupLevel(0, false);
  else if (state.mode === 'paused') state.mode = 'playing';
}

window.addEventListener('keydown', (event) => {
  if (KEY_DIRS[event.code]) {
    event.preventDefault();
    held.add(event.code);
    if (state.mode === 'playing' && !state.queue.length) tryStep(KEY_DIRS[event.code]);
    return;
  }
  if (event.code === 'Enter' || event.code === 'Space') { event.preventDefault(); advance(); }
  if (event.code === 'KeyP' || event.code === 'Escape') {
    if (state.mode === 'playing') state.mode = 'paused';
    else if (state.mode === 'paused') state.mode = 'playing';
  }
  if (event.code === 'KeyR' && (state.mode === 'playing' || state.mode === 'paused')) setupLevel(state.levelIndex);
  if (event.code === 'KeyM') { setMuted(!isMuted()); toast(isMuted() ? 'Sound off' : 'Sound on'); }
});
window.addEventListener('keyup', (event) => held.delete(event.code));

function canvasCell(event) {
  const rect = canvas.getBoundingClientRect();
  const mx = ((event.clientX - rect.left) / rect.width) * VIEW.w;
  const my = ((event.clientY - rect.top) / rect.height) * VIEW.h;
  if (mx >= VIEW.panelX || my < VIEW.top) return null;
  const cam = cameraFor(state);
  const gx = Math.floor((mx + cam.x) / cam.cell);
  const gy = Math.floor((my - VIEW.top + cam.y) / cam.cell);
  if (gx < 0 || gy < 0 || gx >= state.maze.cols || gy >= state.maze.rows) return null;
  return { x: gx, y: gy };
}

canvas.addEventListener('mousemove', (event) => {
  if (state.mode !== 'playing') { state.hoverPath = null; return; }
  const cell = canvasCell(event);
  state.hoverPath = cell ? findPath(state.maze, state.player.x, state.player.y, cell.x, cell.y) : null;
});
canvas.addEventListener('click', (event) => {
  if (state.mode !== 'playing') { advance(); return; }
  const cell = canvasCell(event);
  if (cell) walkTo(cell.x, cell.y);
});

// Held keys keep the bearer walking, corridor after corridor.
setInterval(() => {
  if (state.mode !== 'playing' || state.queue.length) return;
  for (const code of held) { tryStep(KEY_DIRS[code]); break; }
}, 90);

// Screenshot staging (?shot=cover|play|deep|win): real renders of the real
// game, posed mid-run so the cover shows maze, map, key, sentry and clock.
function stageShot(kind) {
  if (kind === 'play') {
    setupLevel(0, false);
    const path = findPath(state.maze, state.player.x, state.player.y, state.exit.x, state.exit.y);
    for (const step of path.slice(0, 7)) arriveAt(step.x, step.y);
    state.player.px = state.player.x; state.player.py = state.player.y;
    state.elapsed = 18; state.score = 200; state.gemsGot = 2;
    toast('Reach the golden EXIT door');
  } else if (kind === 'deep') {
    setupLevel(5, false);
    const path = findPath(state.maze, state.player.x, state.player.y, state.keyCell.x, state.keyCell.y);
    for (const step of path.slice(0, Math.floor(path.length * 0.55))) arriveAt(step.x, step.y);
    state.player.px = state.player.x; state.player.py = state.player.y;
    state.elapsed = 96; state.score = 1450; state.gemsGot = 7; state.torchLeft = 14;
    state.lanternRadius = state.level.lantern + 1.7;
    toast('Torch lit — the lantern burns brighter.');
  } else if (kind === 'win') {
    setupLevel(2, false);
    const path = findPath(state.maze, state.player.x, state.player.y, state.exit.x, state.exit.y);
    for (const step of path) { markVisited(step.x, step.y); }
    state.player.x = state.exit.x; state.player.y = state.exit.y;
    state.player.px = state.exit.x; state.player.py = state.exit.y;
    state.hasKey = true; state.elapsed = 74; state.steps = path.length;
    state.gemsGot = 6; state.score = 1900;
    finishLevel();
  } else { // cover: vault 3, mid-run, key in sight, sentry closing in
    setupLevel(2, false);
    const path = findPath(state.maze, state.player.x, state.player.y, state.keyCell.x, state.keyCell.y);
    for (const step of path.slice(0, Math.max(4, path.length - 3))) arriveAt(step.x, step.y);
    state.player.px = state.player.x; state.player.py = state.player.y;
    state.elapsed = 52; state.score = 850; state.gemsGot = 5;
    const near = findPath(state.maze, state.sentries[0].x, state.sentries[0].y, state.player.x, state.player.y);
    if (near && near.length > 4) {
      const spot = near[near.length - 4];
      state.sentries[0].x = spot.x; state.sentries[0].y = spot.y;
      state.sentries[0].px = spot.x; state.sentries[0].py = spot.y;
      state.sentries[0].wait = 999;
    }
    toast('The golden key is close — and something is hunting.');
  }
  state.mode = kind === 'win' ? 'levelComplete' : 'playing';
}

if (shotMode) stageShot(shotMode);
else setupLevel(0, false), state.mode = 'title';

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  drawGame(ctx, state, now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
