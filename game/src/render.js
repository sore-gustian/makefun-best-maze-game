// Rendering for Lantern Deep: the whole maze fits the screen, but only
// what the lantern touches is bright; explored corridors stay dim on the
// map, and the minimap in the corner fills in cell by cell as you walk.

import { PALETTE } from "./config.js";

export function computeLayout(width, height, maze) {
  const hudH = 64;
  const margin = 18;
  const tile = Math.floor(Math.min(
    (width - margin * 2) / maze.cols,
    (height - hudH - margin * 2) / maze.rows,
  ));
  const boardW = tile * maze.cols;
  const boardH = tile * maze.rows;
  return {
    tile,
    hudH,
    originX: Math.round((width - boardW) / 2),
    originY: Math.round(hudH + (height - hudH - boardH) / 2),
    boardW,
    boardH,
  };
}

function cellRect(layout, cell) {
  return {
    x: layout.originX + cell.x * layout.tile,
    y: layout.originY + cell.y * layout.tile,
    s: layout.tile,
  };
}

export function drawMaze(ctx, game, layout, now) {
  const { maze } = game;
  ctx.fillStyle = PALETTE.void;
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);

  // Floor: bright where the lantern is, dim where you have been, a faint
  // silhouette where you have not — the maze is always readable as a maze.
  for (const cell of maze.cells) {
    const { x, y, s } = cellRect(layout, cell);
    const d = Math.hypot(cell.x + 0.5 - game.player.x, cell.y + 0.5 - game.player.y);
    const lit = Math.max(0, 1 - d / game.lanternRadius);
    if (lit > 0.02) {
      ctx.fillStyle = (cell.x + cell.y) % 2 ? PALETTE.floor : PALETTE.floorAlt;
      ctx.globalAlpha = 0.25 + lit * 0.75;
    } else if (cell.seen) {
      ctx.fillStyle = "#252e52";
      ctx.globalAlpha = 1;
    } else {
      ctx.fillStyle = "#171e3a";
      ctx.globalAlpha = 1;
    }
    ctx.fillRect(x, y, s, s);
  }
  ctx.globalAlpha = 1;

  drawPickups(ctx, game, layout, now);
  drawGate(ctx, game, layout, now);
  drawChalkMarks(ctx, game, layout);
  drawWalls(ctx, game, layout);
  drawPlayer(ctx, game, layout, now);
  drawDarkness(ctx, game, layout);
  drawParticles(ctx, game, layout);
}

function drawWalls(ctx, game, layout) {
  const { maze } = game;
  const t = Math.max(3, layout.tile * 0.16);
  for (const cell of maze.cells) {
    const { x, y, s } = cellRect(layout, cell);
    const d = Math.hypot(cell.x + 0.5 - game.player.x, cell.y + 0.5 - game.player.y);
    const lit = Math.max(0, 1 - d / game.lanternRadius);
    ctx.fillStyle = lit > 0.05 ? PALETTE.wall : cell.seen ? "#3d4a80" : "#28325c";
    if (cell.walls.n) ctx.fillRect(x - t / 2, y - t / 2, s + t, t);
    if (cell.walls.w) ctx.fillRect(x - t / 2, y - t / 2, t, s + t);
    if (cell.y === maze.rows - 1 && cell.walls.s) ctx.fillRect(x - t / 2, y + s - t / 2, s + t, t);
    if (cell.x === maze.cols - 1 && cell.walls.e) ctx.fillRect(x + s - t / 2, y - t / 2, t, s + t);
    if (lit > 0.35) {
      // A lighter cap on lit walls so corridors read at a glance.
      ctx.fillStyle = PALETTE.wallTop;
      ctx.globalAlpha = (lit - 0.35) * 0.8;
      if (cell.walls.n) ctx.fillRect(x - t / 2, y - t / 2, s + t, 2);
      if (cell.walls.w) ctx.fillRect(x - t / 2, y - t / 2, 2, s + t);
      ctx.globalAlpha = 1;
    }
  }
}

function glowDot(ctx, x, y, radius, color, alpha) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
  g.addColorStop(0, color);
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.globalAlpha = alpha;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function drawPickups(ctx, game, layout, now) {
  for (const rune of game.runes) {
    if (rune.taken) continue;
    const { x, y, s } = cellRect(layout, rune.cell);
    const cx = x + s / 2;
    const cy = y + s / 2 + Math.sin(now / 420 + rune.cell.x) * s * 0.06;
    if (rune.cell.seen) glowDot(ctx, cx, cy, s * 0.95, PALETTE.rune, 0.35);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = PALETTE.rune;
    const r = s * 0.20;
    ctx.fillRect(-r, -r, r * 2, r * 2);
    ctx.fillStyle = "#e8fbff";
    ctx.fillRect(-r * 0.45, -r * 0.45, r * 0.9, r * 0.9);
    ctx.restore();
  }
  for (const flask of game.flasks) {
    if (flask.taken) continue;
    const { x, y, s } = cellRect(layout, flask.cell);
    const cx = x + s / 2;
    const cy = y + s / 2;
    if (flask.cell.seen) glowDot(ctx, cx, cy, s * 0.7, PALETTE.oil, 0.28);
    ctx.fillStyle = PALETTE.oil;
    ctx.beginPath();
    ctx.arc(cx, cy + s * 0.08, s * 0.17, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(cx - s * 0.06, cy - s * 0.24, s * 0.12, s * 0.16);
    ctx.fillStyle = "#fff3c4";
    ctx.beginPath();
    ctx.arc(cx - s * 0.05, cy + s * 0.02, s * 0.06, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawGate(ctx, game, layout, now) {
  const { x, y, s } = cellRect(layout, game.gate);
  const cx = x + s / 2;
  const cy = y + s / 2;
  const open = game.runesLeft === 0;
  const color = open ? PALETTE.gate : PALETTE.gateLocked;
  const pulse = 0.75 + Math.sin(now / 300) * 0.25;
  glowDot(ctx, cx, cy, s * (open ? 1.7 : 1.15), color, 0.5 * pulse);
  // Archway: two posts and a lintel, with a shimmering doorway when open.
  ctx.fillStyle = color;
  const post = s * 0.13;
  ctx.fillRect(x + s * 0.14, y + s * 0.18, post, s * 0.68);
  ctx.fillRect(x + s * 0.73, y + s * 0.18, post, s * 0.68);
  ctx.fillRect(x + s * 0.10, y + s * 0.10, s * 0.80, post);
  if (open) {
    ctx.globalAlpha = 0.35 + pulse * 0.3;
    ctx.fillStyle = "#d8ffe9";
    ctx.fillRect(x + s * 0.27, y + s * 0.23, s * 0.46, s * 0.63);
    ctx.globalAlpha = 1;
  } else {
    // Rune sockets on the lintel: lit for each rune already gathered.
    const total = game.runes.length;
    for (let i = 0; i < total; i++) {
      const sx = cx + (i - (total - 1) / 2) * s * 0.24;
      ctx.fillStyle = i < total - game.runesLeft ? PALETTE.rune : "#3a2b3d";
      ctx.beginPath();
      ctx.arc(sx, y + s * 0.165, s * 0.055, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = PALETTE.ink;
  ctx.font = `700 ${Math.max(11, s * 0.30)}px system-ui, sans-serif`;
  ctx.textAlign = "center";
  const labelY = game.gate.y === 0 ? y + s * 1.28 : y - s * 0.12;
  ctx.fillText(open ? "EXIT" : "EXIT ?", cx, labelY);
}

function drawChalkMarks(ctx, game, layout) {
  ctx.strokeStyle = "rgba(238,241,255,0.85)";
  ctx.lineWidth = 2.5;
  for (const mark of game.chalk) {
    const x = layout.originX + mark.x * layout.tile;
    const y = layout.originY + mark.y * layout.tile;
    const r = layout.tile * 0.16;
    ctx.beginPath();
    ctx.moveTo(x - r, y - r);
    ctx.lineTo(x + r, y + r);
    ctx.moveTo(x + r, y - r);
    ctx.lineTo(x - r, y + r);
    ctx.stroke();
  }
}

function drawPlayer(ctx, game, layout, now) {
  const x = layout.originX + game.player.x * layout.tile;
  const y = layout.originY + game.player.y * layout.tile;
  const s = layout.tile;
  const bob = game.player.moving ? Math.sin(now / 90) * s * 0.04 : 0;
  glowDot(ctx, x, y, s * 1.5, PALETTE.lantern, 0.55);
  // Cloaked keeper with a lantern held ahead.
  ctx.fillStyle = "#2b3a6e";
  ctx.beginPath();
  ctx.arc(x, y + bob, s * 0.30, Math.PI, 0);
  ctx.lineTo(x + s * 0.30, y + s * 0.34 + bob);
  ctx.lineTo(x - s * 0.30, y + s * 0.34 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#f2c99a";
  ctx.beginPath();
  ctx.arc(x, y - s * 0.10 + bob, s * 0.17, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#1d2750";
  ctx.beginPath();
  ctx.arc(x, y - s * 0.20 + bob, s * 0.19, Math.PI, 0);
  ctx.fill();
  const lx = x + game.player.faceX * s * 0.42;
  const ly = y + game.player.faceY * s * 0.30 + s * 0.10 + bob;
  glowDot(ctx, lx, ly, s * 0.55, PALETTE.lanternCore, 0.9);
  ctx.fillStyle = PALETTE.lantern;
  ctx.fillRect(lx - s * 0.09, ly - s * 0.12, s * 0.18, s * 0.24);
  ctx.fillStyle = "#fff7dd";
  ctx.fillRect(lx - s * 0.045, ly - s * 0.07, s * 0.09, s * 0.14);
}

function drawDarkness(ctx, game, layout) {
  // The lantern's falloff: a radial veil centred on the player, leaning
  // a little toward the mouse so looking around feels physical.
  const x = layout.originX + game.player.x * layout.tile + game.leanX * layout.tile;
  const y = layout.originY + game.player.y * layout.tile + game.leanY * layout.tile;
  const radius = game.lanternRadius * layout.tile;
  const g = ctx.createRadialGradient(x, y, radius * 0.25, x, y, radius);
  g.addColorStop(0, "rgba(4,6,16,0)");
  g.addColorStop(0.65, "rgba(4,6,16,0.16)");
  g.addColorStop(1, "rgba(4,6,16,0.52)");
  ctx.fillStyle = g;
  ctx.fillRect(layout.originX - 4, layout.originY - 4, layout.boardW + 8, layout.boardH + 8);
}

function drawParticles(ctx, game, layout) {
  for (const p of game.particles) {
    const x = layout.originX + p.x * layout.tile;
    const y = layout.originY + p.y * layout.tile;
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(x, y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function drawMinimap(ctx, game, layout) {
  // The map that fills as you go: explored cells light up, runes and the
  // gate appear once seen, and the keeper is the warm dot.
  const { maze } = game;
  const cellPx = Math.max(4, Math.floor(190 / maze.cols));
  const w = cellPx * maze.cols;
  const h = cellPx * maze.rows;
  const x0 = ctx.canvas.width - w - 16;
  const y0 = layout.hudH + 10;
  ctx.fillStyle = PALETTE.panel;
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1.5;
  roundRect(ctx, x0 - 8, y0 - 26, w + 16, h + 36, 10);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = PALETTE.dim;
  ctx.font = "700 11px system-ui, sans-serif";
  ctx.textAlign = "left";
  const pct = Math.round((game.seenCount / maze.cells.length) * 100);
  ctx.fillText(`MAP ${pct}% EXPLORED`, x0, y0 - 10);
  for (const cell of maze.cells) {
    const x = x0 + cell.x * cellPx;
    const y = y0 + cell.y * cellPx;
    ctx.fillStyle = cell.seen ? "#46548c" : "#161c36";
    ctx.fillRect(x, y, cellPx - 1, cellPx - 1);
    if (!cell.seen) continue;
    ctx.fillStyle = "#0d1126";
    if (cell.walls.n) ctx.fillRect(x, y, cellPx - 1, 1.6);
    if (cell.walls.w) ctx.fillRect(x, y, 1.6, cellPx - 1);
  }
  for (const rune of game.runes) {
    if (rune.taken || !rune.cell.seen) continue;
    ctx.fillStyle = PALETTE.rune;
    ctx.fillRect(x0 + rune.cell.x * cellPx + 1, y0 + rune.cell.y * cellPx + 1, cellPx - 3, cellPx - 3);
  }
  if (game.gate.seen) {
    ctx.fillStyle = game.runesLeft === 0 ? PALETTE.gate : PALETTE.gateLocked;
    ctx.fillRect(x0 + game.gate.x * cellPx, y0 + game.gate.y * cellPx, cellPx - 1, cellPx - 1);
  }
  ctx.fillStyle = PALETTE.lantern;
  ctx.beginPath();
  ctx.arc(x0 + game.player.x * cellPx, y0 + game.player.y * cellPx, Math.max(2.5, cellPx * 0.45), 0, Math.PI * 2);
  ctx.fill();
}

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function drawHud(ctx, game, layout) {
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(0, 0, ctx.canvas.width, layout.hudH);
  ctx.fillStyle = PALETTE.panelEdge;
  ctx.fillRect(0, layout.hudH - 2, ctx.canvas.width, 2);
  ctx.textAlign = "left";
  ctx.fillStyle = PALETTE.ink;
  ctx.font = "800 21px system-ui, sans-serif";
  ctx.fillText("LANTERN DEEP", 18, 30);
  ctx.fillStyle = PALETTE.dim;
  ctx.font = "600 13px system-ui, sans-serif";
  ctx.fillText(`Level ${game.level + 1} · ${game.levelName}`, 18, 50);

  const stats = [
    ["TIME", formatTime(game.elapsed)],
    ["STEPS", String(game.steps)],
    ["RUNES", `${game.runes.length - game.runesLeft}/${game.runes.length}`],
    ["SCORE", String(game.score)],
  ];
  let x = 300;
  for (const [label, value] of stats) {
    ctx.fillStyle = PALETTE.dim;
    ctx.font = "700 11px system-ui, sans-serif";
    ctx.fillText(label, x, 24);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = "800 22px system-ui, sans-serif";
    ctx.fillText(value, x, 50);
    x += 118;
  }

  // Lantern oil gauge.
  const gaugeX = x + 6;
  const gaugeW = 190;
  ctx.fillStyle = PALETTE.dim;
  ctx.font = "700 11px system-ui, sans-serif";
  ctx.fillText("LANTERN OIL", gaugeX, 24);
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.strokeRect(gaugeX, 32, gaugeW, 14);
  ctx.fillStyle = game.oil < 0.22 ? PALETTE.gateLocked : PALETTE.oil;
  ctx.fillRect(gaugeX + 2, 34, (gaugeW - 4) * Math.max(0, game.oil), 10);
  if (game.oil < 0.22) {
    ctx.fillStyle = PALETTE.gateLocked;
    ctx.font = "700 12px system-ui, sans-serif";
    ctx.fillText("FIND OIL!", gaugeX + gaugeW + 10, 45);
  }
}

export function drawBanner(ctx, title, lines, accent) {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  ctx.fillStyle = "rgba(5,7,18,0.72)";
  ctx.fillRect(0, 0, w, h);
  const boxW = Math.min(640, w - 60);
  const boxH = 120 + lines.length * 30;
  const x = (w - boxW) / 2;
  const y = (h - boxH) / 2;
  ctx.fillStyle = PALETTE.panel;
  ctx.strokeStyle = accent || PALETTE.panelEdge;
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, boxW, boxH, 16);
  ctx.fill();
  ctx.stroke();
  ctx.textAlign = "center";
  ctx.fillStyle = PALETTE.ink;
  ctx.font = "800 40px system-ui, sans-serif";
  ctx.fillText(title, w / 2, y + 58);
  ctx.font = "600 17px system-ui, sans-serif";
  lines.forEach((line, i) => {
    ctx.fillStyle = i === lines.length - 1 ? PALETTE.lantern : PALETTE.dim;
    ctx.fillText(line, w / 2, y + 98 + i * 30);
  });
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
