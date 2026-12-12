// Drawing the vault: stone corridors under a lantern's glow, the map filling
// in on the right-hand panel, and every overlay a run can end on.

import { DIRS, cellIndex, hasWall } from './maze.js';
import { hash2 } from './rng.js';

export const VIEW = { w: 1280, h: 720, panelX: 948, top: 64 };
const CELL = 46;

export function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align = 'left', weight = 'bold') {
  ctx.font = `${weight} ${size}px Georgia, serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

export function cameraFor(state) {
  const maze = state.maze;
  const viewW = VIEW.panelX, viewH = VIEW.h - VIEW.top;
  const worldW = maze.cols * CELL, worldH = maze.rows * CELL;
  const px = (state.player.px + 0.5) * CELL, py = (state.player.py + 0.5) * CELL;
  // Centre a vault smaller than the viewport; follow the bearer in a bigger one.
  const clampAxis = (want, world, view) =>
    world <= view ? (world - view) / 2 : Math.max(0, Math.min(world - view, want));
  return {
    x: clampAxis(px - viewW / 2, worldW, viewW),
    y: clampAxis(py - viewH / 2, worldH, viewH),
    cell: CELL,
  };
}

function drawFloorAndWalls(ctx, state, cam) {
  const maze = state.maze;
  const x0 = Math.max(0, Math.floor(cam.x / CELL) - 1);
  const y0 = Math.max(0, Math.floor(cam.y / CELL) - 1);
  const x1 = Math.min(maze.cols - 1, Math.ceil((cam.x + VIEW.panelX) / CELL) + 1);
  const y1 = Math.min(maze.rows - 1, Math.ceil((cam.y + VIEW.h) / CELL) + 1);
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const sx = x * CELL - cam.x, sy = VIEW.top + y * CELL - cam.y;
      const grain = hash2(x, y, maze.seed);
      const visited = state.visited[cellIndex(maze, x, y)];
      ctx.fillStyle = visited ? (grain > 0.5 ? '#1f4552' : '#1c404c') : '#16333e';
      ctx.fillRect(sx, sy, CELL, CELL);
      if (grain > 0.82) { // a crack or a puddle catching the light
        ctx.fillStyle = 'rgba(120,200,210,0.13)';
        ctx.beginPath();
        ctx.ellipse(sx + CELL * (0.3 + grain * 0.4), sy + CELL * 0.62, 9, 4, 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
      if (grain < 0.12) { // moss in the corner
        ctx.fillStyle = 'rgba(90,160,110,0.35)';
        ctx.beginPath();
        ctx.arc(sx + 7, sy + CELL - 7, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  // Walls as raised stone: dark body, lit top edge, so corridors read at once.
  const T = 9;
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const sx = x * CELL - cam.x, sy = VIEW.top + y * CELL - cam.y;
      for (const dir of DIRS) {
        if (!hasWall(maze, x, y, dir)) continue;
        if (dir.name === 'south' || dir.name === 'west') continue; // drawn by the neighbour
        ctx.fillStyle = '#3a7182';
        if (dir.name === 'north') ctx.fillRect(sx - T / 2, sy - T / 2, CELL + T, T);
        if (dir.name === 'east') ctx.fillRect(sx + CELL - T / 2, sy - T / 2, T, CELL + T);
        ctx.fillStyle = '#74aebc';
        if (dir.name === 'north') ctx.fillRect(sx - T / 2, sy - T / 2, CELL + T, 3);
        if (dir.name === 'east') ctx.fillRect(sx + CELL - T / 2, sy - T / 2, 3, CELL + T);
      }
      // South and west rims of the outer border.
      if (y === maze.rows - 1) { ctx.fillStyle = '#3a7182'; ctx.fillRect(sx - T / 2, sy + CELL - T / 2, CELL + T, T); }
      if (x === 0) { ctx.fillStyle = '#3a7182'; ctx.fillRect(sx - T / 2, sy - T / 2, T, CELL + T); }
    }
  }
}

function drawExit(ctx, state, cam, now) {
  const { exit } = state;
  const sx = exit.x * CELL - cam.x, sy = VIEW.top + exit.y * CELL - cam.y;
  const locked = state.level.key && !state.hasKey;
  const pulse = 0.75 + 0.25 * Math.sin(now / 320);
  const glow = ctx.createRadialGradient(sx + CELL / 2, sy + CELL / 2, 4, sx + CELL / 2, sy + CELL / 2, CELL * 1.5);
  glow.addColorStop(0, locked ? 'rgba(255,170,60,0.35)' : `rgba(255,214,110,${0.55 * pulse})`);
  glow.addColorStop(1, 'rgba(255,214,110,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sx - CELL, sy - CELL, CELL * 3, CELL * 3);
  // The golden arch.
  ctx.fillStyle = locked ? '#8a6a34' : '#c99b3f';
  roundRect(ctx, sx + 7, sy + 4, CELL - 14, CELL - 4, 14); ctx.fill();
  ctx.fillStyle = locked ? '#3a2c14' : '#ffe9a8';
  roundRect(ctx, sx + 13, sy + 11, CELL - 26, CELL - 11, 10); ctx.fill();
  if (locked) {
    ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(sx + CELL / 2, sy + CELL / 2 - 4, 6, Math.PI, 0); ctx.stroke();
    ctx.fillStyle = '#e8dcc0';
    roundRect(ctx, sx + CELL / 2 - 8, sy + CELL / 2 - 4, 16, 14, 3); ctx.fill();
    ctx.fillStyle = '#3a2c14';
    ctx.beginPath(); ctx.arc(sx + CELL / 2, sy + CELL / 2 + 3, 3, 0, Math.PI * 2); ctx.fill();
  }
  text(ctx, 'EXIT', sx + CELL / 2, sy - 12, 15, locked ? '#d8b878' : '#ffe9a8', 'center');
}

function drawPickups(ctx, state, cam, now) {
  for (const item of state.pickups) {
    if (item.taken) continue;
    const sx = (item.x + 0.5) * CELL - cam.x, sy = VIEW.top + (item.y + 0.5) * CELL - cam.y;
    const bob = Math.sin(now / 380 + item.x * 1.7 + item.y) * 2.5;
    if (item.kind === 'gem') {
      ctx.fillStyle = '#57e6d9';
      ctx.beginPath();
      ctx.moveTo(sx, sy - 10 + bob); ctx.lineTo(sx + 7, sy + bob);
      ctx.lineTo(sx, sy + 11 + bob); ctx.lineTo(sx - 7, sy + bob);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath(); ctx.arc(sx - 2, sy - 3 + bob, 2, 0, Math.PI * 2); ctx.fill();
    } else if (item.kind === 'key') {
      ctx.strokeStyle = '#ffd75e'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(sx - 6, sy + bob, 7, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(sx, sy + bob); ctx.lineTo(sx + 14, sy + bob);
      ctx.moveTo(sx + 9, sy + bob); ctx.lineTo(sx + 9, sy + 7 + bob);
      ctx.moveTo(sx + 14, sy + bob); ctx.lineTo(sx + 14, sy + 8 + bob);
      ctx.stroke();
      text(ctx, 'KEY', sx, sy - 20 + bob, 12, '#ffd75e', 'center');
    } else if (item.kind === 'torch') {
      ctx.fillStyle = '#7a4a21';
      ctx.fillRect(sx - 3, sy + bob, 6, 14);
      const flame = ctx.createRadialGradient(sx, sy - 6 + bob, 1, sx, sy - 6 + bob, 16);
      flame.addColorStop(0, 'rgba(255,230,160,0.95)');
      flame.addColorStop(0.5, 'rgba(255,150,50,0.8)');
      flame.addColorStop(1, 'rgba(255,120,40,0)');
      ctx.fillStyle = flame;
      ctx.beginPath(); ctx.arc(sx, sy - 6 + bob, 16, 0, Math.PI * 2); ctx.fill();
    } else if (item.kind === 'heart') {
      ctx.fillStyle = '#ff6b81';
      ctx.beginPath();
      ctx.moveTo(sx, sy + 10 + bob);
      ctx.bezierCurveTo(sx - 14, sy - 2 + bob, sx - 7, sy - 13 + bob, sx, sy - 5 + bob);
      ctx.bezierCurveTo(sx + 7, sy - 13 + bob, sx + 14, sy - 2 + bob, sx, sy + 10 + bob);
      ctx.fill();
    }
  }
}

function drawSentry(ctx, sentry, cam, now) {
  const sx = (sentry.px + 0.5) * CELL - cam.x, sy = VIEW.top + (sentry.py + 0.5) * CELL - cam.y;
  const wob = Math.sin(now / 260 + sentry.phase) * 3;
  const aura = ctx.createRadialGradient(sx, sy + wob, 2, sx, sy + wob, 30);
  aura.addColorStop(0, 'rgba(255,80,90,0.4)');
  aura.addColorStop(1, 'rgba(255,80,90,0)');
  ctx.fillStyle = aura;
  ctx.beginPath(); ctx.arc(sx, sy + wob, 30, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#40202e';
  ctx.beginPath();
  ctx.moveTo(sx - 13, sy + 12 + wob);
  ctx.quadraticCurveTo(sx - 15, sy - 14 + wob, sx, sy - 16 + wob);
  ctx.quadraticCurveTo(sx + 15, sy - 14 + wob, sx + 13, sy + 12 + wob);
  ctx.lineTo(sx + 7, sy + 7 + wob); ctx.lineTo(sx + 2, sy + 13 + wob);
  ctx.lineTo(sx - 3, sy + 7 + wob); ctx.lineTo(sx - 8, sy + 13 + wob);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ff5560';
  ctx.beginPath(); ctx.arc(sx - 5, sy - 4 + wob, 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(sx + 5, sy - 4 + wob, 2.6, 0, Math.PI * 2); ctx.fill();
}

function drawPlayer(ctx, state, cam, now) {
  const p = state.player;
  const sx = (p.px + 0.5) * CELL - cam.x, sy = VIEW.top + (p.py + 0.5) * CELL - cam.y;
  const blink = state.invuln > 0 && Math.floor(now / 110) % 2 === 0;
  ctx.save();
  if (blink) ctx.globalAlpha = 0.35;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(sx, sy + 15, 13, 5, 0, 0, Math.PI * 2); ctx.fill();
  // Cloak.
  ctx.fillStyle = '#2e7d6b';
  ctx.beginPath();
  ctx.moveTo(sx - 12, sy + 15);
  ctx.quadraticCurveTo(sx - 13, sy - 8, sx, sy - 15);
  ctx.quadraticCurveTo(sx + 13, sy - 8, sx + 12, sy + 15);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f2c894';
  ctx.beginPath(); ctx.arc(sx, sy - 8, 7.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1d5a4c';
  ctx.beginPath(); ctx.arc(sx, sy - 11, 8, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
  // The lantern, held toward the way the bearer faces.
  const lx = sx + p.faceX * 15, ly = sy + 4 + p.faceY * 8;
  const lamp = ctx.createRadialGradient(lx, ly, 1, lx, ly, 26);
  lamp.addColorStop(0, 'rgba(255,240,190,0.95)');
  lamp.addColorStop(1, 'rgba(255,190,80,0)');
  ctx.fillStyle = lamp;
  ctx.beginPath(); ctx.arc(lx, ly, 26, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd75e';
  roundRect(ctx, lx - 4, ly - 6, 8, 12, 2); ctx.fill();
  ctx.strokeStyle = '#8a6a34'; ctx.lineWidth = 2;
  roundRect(ctx, lx - 4, ly - 6, 8, 12, 2); ctx.stroke();
  ctx.restore();
}

function drawFog(ctx, state, cam) {
  const p = state.player;
  const sx = (p.px + 0.5) * CELL - cam.x, sy = VIEW.top + (p.py + 0.5) * CELL - cam.y;
  const radius = state.lanternRadius * CELL;
  const fog = ctx.createRadialGradient(sx, sy, radius * 0.35, sx, sy, radius);
  fog.addColorStop(0, 'rgba(3,12,17,0)');
  fog.addColorStop(0.62, 'rgba(3,12,17,0.18)');
  fog.addColorStop(1, 'rgba(2,9,13,0.58)');
  ctx.fillStyle = fog;
  ctx.fillRect(0, VIEW.top, VIEW.panelX, VIEW.h - VIEW.top);
  // A warm heart to the light.
  const warm = ctx.createRadialGradient(sx, sy, 4, sx, sy, radius * 0.55);
  warm.addColorStop(0, 'rgba(255,205,110,0.20)');
  warm.addColorStop(1, 'rgba(255,205,110,0)');
  ctx.fillStyle = warm;
  ctx.fillRect(0, VIEW.top, VIEW.panelX, VIEW.h - VIEW.top);
}

// The door's light spills through the dark: the way out stays findable
// across the vault, a gold shimmer you navigate toward.
function drawExitBeacon(ctx, state, cam, now) {
  const sx = (state.exit.x + 0.5) * CELL - cam.x;
  const sy = VIEW.top + (state.exit.y + 0.5) * CELL - cam.y;
  if (sx < -40 || sx > VIEW.panelX + 40 || sy < VIEW.top - 40 || sy > VIEW.h + 40) return;
  const pulse = 0.6 + 0.4 * Math.sin(now / 300);
  const beam = ctx.createRadialGradient(sx, sy, 2, sx, sy, 64);
  beam.addColorStop(0, `rgba(255,220,130,${0.5 * pulse})`);
  beam.addColorStop(1, 'rgba(255,220,130,0)');
  ctx.fillStyle = beam;
  ctx.beginPath(); ctx.arc(sx, sy, 64, 0, Math.PI * 2); ctx.fill();
  text(ctx, 'EXIT', sx, sy - CELL / 2 - 10, 16, '#ffe9a8', 'center');
}

function drawPathPreview(ctx, state, cam) {
  const path = state.hoverPath;
  if (!path || path.length < 2) return;
  ctx.fillStyle = 'rgba(255,215,94,0.8)';
  for (const step of path) {
    const sx = (step.x + 0.5) * CELL - cam.x, sy = VIEW.top + (step.y + 0.5) * CELL - cam.y;
    ctx.beginPath(); ctx.arc(sx, sy, 3.4, 0, Math.PI * 2); ctx.fill();
  }
}

function drawMinimap(ctx, state) {
  const maze = state.maze;
  const boxX = VIEW.panelX + 22, boxY = VIEW.top + 96, boxW = VIEW.w - VIEW.panelX - 44, boxH = 196;
  text(ctx, 'MAP — fills as you walk', boxX, boxY - 14, 15, '#9fc3c9');
  ctx.fillStyle = '#0a2029';
  roundRect(ctx, boxX, boxY, boxW, boxH, 8); ctx.fill();
  ctx.strokeStyle = '#2e5a66'; ctx.lineWidth = 2;
  roundRect(ctx, boxX, boxY, boxW, boxH, 8); ctx.stroke();
  const cw = boxW / maze.cols, ch = boxH / maze.rows;
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      if (!state.visited[cellIndex(maze, x, y)]) continue;
      ctx.fillStyle = '#2b5563';
      ctx.fillRect(boxX + x * cw + 0.5, boxY + y * ch + 0.5, cw - 1, ch - 1);
      ctx.strokeStyle = '#7fb3bf'; ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (const dir of DIRS) {
        if (!hasWall(maze, x, y, dir)) continue;
        const px = boxX + x * cw, py = boxY + y * ch;
        if (dir.name === 'north') { ctx.moveTo(px, py); ctx.lineTo(px + cw, py); }
        if (dir.name === 'south') { ctx.moveTo(px, py + ch); ctx.lineTo(px + cw, py + ch); }
        if (dir.name === 'west') { ctx.moveTo(px, py); ctx.lineTo(px, py + ch); }
        if (dir.name === 'east') { ctx.moveTo(px + cw, py); ctx.lineTo(px + cw, py + ch); }
      }
      ctx.stroke();
    }
  }
  // The exit is always marked: the way out is worth finding, not a secret.
  const ex = boxX + (state.exit.x + 0.5) * cw, ey = boxY + (state.exit.y + 0.5) * ch;
  ctx.fillStyle = '#ffd75e';
  ctx.beginPath();
  ctx.moveTo(ex, ey - 7); ctx.lineTo(ex + 6, ey + 5); ctx.lineTo(ex - 6, ey + 5);
  ctx.closePath(); ctx.fill();
  if (state.keyCell && !state.hasKey) {
    const kx = boxX + (state.keyCell.x + 0.5) * cw, ky = boxY + (state.keyCell.y + 0.5) * ch;
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath(); ctx.arc(kx, ky, 3.6, 0, Math.PI * 2); ctx.fill();
  }
  const px = boxX + (state.player.px + 0.5) * cw, py = boxY + (state.player.py + 0.5) * ch;
  ctx.fillStyle = '#57e6d9';
  ctx.beginPath(); ctx.arc(px, py, 4.6, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#e8fffb'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(px, py, 4.6, 0, Math.PI * 2); ctx.stroke();
}

function drawPanel(ctx, state) {
  const x = VIEW.panelX;
  ctx.fillStyle = '#0a2029';
  ctx.fillRect(x, VIEW.top, VIEW.w - x, VIEW.h - VIEW.top);
  ctx.fillStyle = '#2e5a66';
  ctx.fillRect(x, VIEW.top, 3, VIEW.h - VIEW.top);
  const lx = x + 22;
  text(ctx, `VAULT ${state.levelIndex + 1} / 8`, lx, VIEW.top + 26, 17, '#9fc3c9');
  text(ctx, state.level.name, lx, VIEW.top + 54, 25, '#ffe9a8');
  drawMinimap(ctx, state);
  const rows = [
    ['Time', `${formatTime(state.elapsed)}  (par ${formatTime(state.level.par)})`],
    ['Steps', String(state.steps)],
    ['Explored', `${Math.round((state.visitedCount / (state.maze.cols * state.maze.rows)) * 100)}%`],
    ['Gems', `${state.gemsGot} / ${state.level.gems}`],
    ['Key', state.level.key ? (state.hasKey ? 'in hand — door open' : 'still hidden') : 'no lock here'],
    ['Score', String(state.score)],
    ['Best', state.best ? formatTime(state.best) : '—'],
  ];
  let ry = VIEW.top + 330;
  for (const [label, value] of rows) {
    text(ctx, label, lx, ry, 17, '#9fc3c9');
    text(ctx, value, VIEW.w - 22, ry, 19, '#e8dcc0', 'right');
    ry += 34;
  }
  // Hearts.
  for (let i = 0; i < 3; i++) {
    const hx = lx + 14 + i * 34, hy = ry + 8;
    ctx.fillStyle = i < state.hearts ? '#ff6b81' : '#33525c';
    ctx.beginPath();
    ctx.moveTo(hx, hy + 11);
    ctx.bezierCurveTo(hx - 15, hy - 2, hx - 7, hy - 14, hx, hy - 5);
    ctx.bezierCurveTo(hx + 7, hy - 14, hx + 15, hy - 2, hx, hy + 11);
    ctx.fill();
  }
  text(ctx, state.torchLeft > 0 ? `Torch burning ${Math.ceil(state.torchLeft)}s` : 'Lantern lit', VIEW.w - 22, ry + 8, 16, '#ffd75e', 'right');
  text(ctx, 'Click a corridor to walk there.', lx, VIEW.h - 58, 15, '#7fa6ae', 'left', 'normal');
  text(ctx, 'Sentries cost a heart and 5s.', lx, VIEW.h - 34, 15, '#7fa6ae', 'left', 'normal');
}

function drawHeader(ctx, state) {
  ctx.fillStyle = '#081c24';
  ctx.fillRect(0, 0, VIEW.w, VIEW.top);
  ctx.fillStyle = '#2e5a66';
  ctx.fillRect(0, VIEW.top - 3, VIEW.w, 3);
  text(ctx, 'LANTERN OF THE SUNKEN VAULT', 22, VIEW.top / 2, 27, '#ffe9a8');
  const objective = !state.level.key || state.hasKey
    ? 'Reach the golden EXIT door'
    : 'Find the golden KEY, then the EXIT';
  text(ctx, objective, VIEW.panelX - 22, VIEW.top / 2, 20, '#57e6d9', 'right');
  text(ctx, formatTime(state.elapsed), VIEW.w - 22, VIEW.top / 2, 30, '#e8dcc0', 'right');
}

function overlay(ctx, title, lines, accent = '#ffe9a8') {
  ctx.fillStyle = 'rgba(4,14,19,0.78)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const w = 640, h = 120 + lines.length * 38, x = (VIEW.w - w) / 2, y = (VIEW.h - h) / 2;
  ctx.fillStyle = '#0d2b36';
  roundRect(ctx, x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = '#c99b3f'; ctx.lineWidth = 3;
  roundRect(ctx, x, y, w, h, 16); ctx.stroke();
  text(ctx, title, VIEW.w / 2, y + 52, 40, accent, 'center');
  lines.forEach((line, i) => text(ctx, line, VIEW.w / 2, y + 108 + i * 38, 21, '#e8dcc0', 'center', 'normal'));
}

export function drawGame(ctx, state, now) {
  ctx.fillStyle = '#081c24';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const cam = cameraFor(state);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, VIEW.top, VIEW.panelX, VIEW.h - VIEW.top);
  ctx.clip();
  drawFloorAndWalls(ctx, state, cam);
  drawPathPreview(ctx, state, cam);
  drawExit(ctx, state, cam, now);
  drawPickups(ctx, state, cam, now);
  for (const sentry of state.sentries) drawSentry(ctx, sentry, cam, now);
  drawPlayer(ctx, state, cam, now);
  drawFog(ctx, state, cam);
  drawExitBeacon(ctx, state, cam, now);
  ctx.restore();
  drawPanel(ctx, state);
  drawHeader(ctx, state);
  if (state.flash > 0) {
    ctx.fillStyle = `rgba(255,70,80,${Math.min(0.35, state.flash)})`;
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  }
  if (state.toast && state.toastLeft > 0) {
    const w = ctx.measureText(state.toast).width;
    ctx.fillStyle = 'rgba(8,28,36,0.9)';
    roundRect(ctx, VIEW.panelX / 2 - Math.max(190, w / 2 + 30), VIEW.h - 76, Math.max(380, w + 60), 46, 10);
    ctx.fill();
    ctx.strokeStyle = '#c99b3f'; ctx.lineWidth = 2;
    roundRect(ctx, VIEW.panelX / 2 - Math.max(190, w / 2 + 30), VIEW.h - 76, Math.max(380, w + 60), 46, 10);
    ctx.stroke();
    text(ctx, state.toast, VIEW.panelX / 2, VIEW.h - 53, 20, '#ffe9a8', 'center');
  }
  if (state.mode === 'title') {
    overlay(ctx, 'Lantern of the Sunken Vault', [
      'Eight drowned vaults. One lantern. Every map drawn by walking it.',
      'Find the golden key, dodge the sentries, reach the EXIT door.',
      'WASD / arrows — or click a corridor and the bearer walks there.',
      '',
      'Press ENTER or click to descend',
    ]);
  } else if (state.mode === 'paused') {
    overlay(ctx, 'Paused', ['The lantern waits.', '', 'P or ENTER to keep walking · R to restart the vault']);
  } else if (state.mode === 'levelComplete') {
    overlay(ctx, `${state.level.name} — cleared!`, [
      `Time ${formatTime(state.elapsed)}   ·   Steps ${state.steps}   ·   Gems ${state.gemsGot}/${state.level.gems}`,
      `Explored ${Math.round((state.visitedCount / (state.maze.cols * state.maze.rows)) * 100)}%   ·   Score ${state.score}`,
      state.newBest ? 'A new best time for this vault!' : `Best time ${state.best ? formatTime(state.best) : '—'}`,
      '',
      state.levelIndex >= 7 ? 'ENTER — claim the Heart of the Vault' : 'ENTER — descend to the next vault',
    ], '#57e6d9');
  } else if (state.mode === 'gameOver') {
    overlay(ctx, 'The lantern goes out', [
      `The sentries caught you in ${state.level.name}.`,
      `Score ${state.score} · explored ${Math.round((state.visitedCount / (state.maze.cols * state.maze.rows)) * 100)}%`,
      '',
      'ENTER — try this vault again',
    ], '#ff8a94');
  } else if (state.mode === 'campaignWin') {
    overlay(ctx, 'Heart of the Vault — yours!', [
      'All eight vaults mapped, every door opened by lantern-light.',
      `Final score ${state.score} · total steps ${state.totalSteps}`,
      '',
      'ENTER — walk the vaults again',
    ], '#ffd75e');
  }
}
