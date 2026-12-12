// Lantern Deep: explore a dark maze by lantern light. Gather every rune
// to unseal the exit gate, keep the lantern fed with oil, and chalk your
// wrong turns. Each descent is a bigger maze; the clock and your step
// count judge the run, and the minimap fills in as you explore.

import {
  levelFor, PLAYER_SPEED, PLAYER_RADIUS, LANTERN_FULL, LANTERN_EMPTY,
  OIL_SECONDS, OIL_FLASK, REVEAL_RADIUS, SPRINT_MULTIPLIER, SPRINT_OIL_COST,
  PALETTE,
} from "./config.js";
import { makeRng, generateMaze, distancesFrom, solutionPath, placePickups } from "./maze.js";
import { createInput } from "./input.js";
import { ensureAudio, startDrone, sfx } from "./audio.js";
import {
  computeLayout, drawMaze, drawMinimap, drawHud, drawBanner, formatTime,
} from "./render.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const status = document.getElementById("status");
const input = createInput(canvas);
const params = new URLSearchParams(location.search);
const shot = params.get("shot");
const baseSeed = Number(params.get("seed") || 20261212);

const game = {
  state: "title", // title | playing | levelDone | won
  level: 0,
  levelName: "",
  maze: null,
  gate: null,
  runes: [],
  flasks: [],
  chalk: [],
  particles: [],
  player: { x: 0.5, y: 0.5, faceX: 1, faceY: 0, moving: false },
  oil: 1,
  lanternRadius: LANTERN_FULL,
  leanX: 0,
  leanY: 0,
  elapsed: 0,
  totalElapsed: 0,
  steps: 0,
  score: 0,
  seenCount: 0,
  runesLeft: 0,
  message: "",
  messageUntil: 0,
  stepDistance: 0,
  bumpCooldown: 0,
};

function startLevel(level, seed) {
  const spec = levelFor(level);
  const rng = makeRng(seed + level * 7919);
  const maze = generateMaze(spec.cols, spec.rows, spec.braid, rng);
  const start = maze.at(0, spec.rows - 1);
  // The gate sits at the far end of the maze from where you enter.
  const dist = distancesFrom(maze, start);
  let gate = start;
  for (const cell of maze.cells) {
    if (dist[cell.y * maze.cols + cell.x] > dist[gate.y * maze.cols + gate.x]) gate = cell;
  }
  const { runes, flasks } = placePickups(maze, start, gate, spec.runes, spec.oilFlasks, rng);

  game.level = level;
  game.levelName = spec.name;
  game.maze = maze;
  game.gate = gate;
  game.runes = runes.map((cell) => ({ cell, taken: false }));
  game.flasks = flasks.map((cell) => ({ cell, taken: false }));
  game.runesLeft = runes.length;
  game.chalk = [];
  game.particles = [];
  game.player.x = start.x + 0.5;
  game.player.y = start.y + 0.5;
  game.player.faceX = 1;
  game.player.faceY = 0;
  game.oil = 1;
  game.elapsed = 0;
  game.steps = 0;
  game.seenCount = 0;
  game.state = "playing";
  revealAround();
  say(`Level ${level + 1}: ${spec.name}. Find ${spec.runes} runes, then reach the EXIT.`);
}

function say(text) {
  game.message = text;
  game.messageUntil = performance.now() + 4200;
  status.textContent = text;
}

function revealAround() {
  const { maze, player } = game;
  for (const cell of maze.cells) {
    if (cell.seen) continue;
    const d = Math.hypot(cell.x + 0.5 - player.x, cell.y + 0.5 - player.y);
    if (d <= REVEAL_RADIUS) {
      cell.seen = true;
      game.seenCount++;
    }
  }
}

function collides(x, y) {
  // Circle against the walls of the cells it overlaps.
  const r = PLAYER_RADIUS;
  const minCx = Math.floor(x - r);
  const maxCx = Math.floor(x + r);
  const minCy = Math.floor(y - r);
  const maxCy = Math.floor(y + r);
  for (let cy = minCy; cy <= maxCy; cy++) {
    for (let cx = minCx; cx <= maxCx; cx++) {
      const cell = game.maze.at(cx, cy);
      if (!cell) return true;
      if (cell.walls.n && y - r < cy && x > cx - r && x < cx + 1 + r) return true;
      if (cell.walls.s && y + r > cy + 1 && x > cx - r && x < cx + 1 + r) return true;
      if (cell.walls.w && x - r < cx && y > cy - r && y < cy + 1 + r) return true;
      if (cell.walls.e && x + r > cx + 1 && y > cy - r && y < cy + 1 + r) return true;
    }
  }
  return false;
}

function burst(x, y, color, count) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 0.6 + Math.random() * 1.8;
    game.particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 0.5,
      life: 0.7 + Math.random() * 0.5,
      maxLife: 1.1,
      size: 2 + Math.random() * 3,
      color,
    });
  }
}

function update(dt, now) {
  if (game.state !== "playing") return;
  game.elapsed += dt;
  game.totalElapsed += dt;

  const axis = input.axis();
  const sprint = input.sprinting() && (axis.x || axis.y);
  const speed = PLAYER_SPEED * (sprint ? SPRINT_MULTIPLIER : 1);
  const dx = axis.x * speed * dt;
  const dy = axis.y * speed * dt;
  const beforeX = game.player.x;
  const beforeY = game.player.y;
  if (dx && !collides(game.player.x + dx, game.player.y)) game.player.x += dx;
  if (dy && !collides(game.player.x, game.player.y + dy)) game.player.y += dy;
  const moved = Math.hypot(game.player.x - beforeX, game.player.y - beforeY);
  game.player.moving = moved > 0.0001;
  if (axis.x || axis.y) {
    game.player.faceX = axis.x || game.player.faceX * 0.9;
    game.player.faceY = axis.y;
  }
  if ((dx || dy) && !game.player.moving && now > game.bumpCooldown) {
    sfx.bump();
    game.bumpCooldown = now + 350;
  }
  game.stepDistance += moved;
  if (game.stepDistance >= 1) {
    game.stepDistance -= 1;
    game.steps++;
    if (!shot) sfx.step();
  }

  // Oil burns down; hurrying burns it faster. An empty lantern still
  // glows a little — you are slowed, never stranded.
  game.oil = Math.max(0, game.oil - (dt / OIL_SECONDS) * (sprint ? SPRINT_OIL_COST : 1));
  const flicker = Math.sin(now / 130) * 0.05 + Math.sin(now / 47) * 0.03;
  game.lanternRadius =
    LANTERN_EMPTY + (LANTERN_FULL - LANTERN_EMPTY) * Math.pow(game.oil, 0.6) + flicker;

  revealAround();
  checkPickups();
  checkGate();

  if (input.clicked) {
    const layout = computeLayout(canvas.width, canvas.height, game.maze);
    const cx = (input.mouseX - layout.originX) / layout.tile;
    const cy = (input.mouseY - layout.originY) / layout.tile;
    if (cx >= 0 && cy >= 0 && cx < game.maze.cols && cy < game.maze.rows) {
      const existing = game.chalk.findIndex(
        (m) => Math.floor(m.x) === Math.floor(cx) && Math.floor(m.y) === Math.floor(cy),
      );
      if (existing >= 0) game.chalk.splice(existing, 1);
      else game.chalk.push({ x: Math.floor(cx) + 0.5, y: Math.floor(cy) + 0.5 });
      sfx.chalk();
    }
  }

  // Lantern lean toward the mouse.
  const layout = computeLayout(canvas.width, canvas.height, game.maze);
  const px = layout.originX + game.player.x * layout.tile;
  const py = layout.originY + game.player.y * layout.tile;
  game.leanX = Math.max(-0.8, Math.min(0.8, (input.mouseX - px) / (layout.tile * 6)));
  game.leanY = Math.max(-0.8, Math.min(0.8, (input.mouseY - py) / (layout.tile * 6)));

  for (const p of game.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 1.6 * dt;
    p.life -= dt;
  }
  game.particles = game.particles.filter((p) => p.life > 0);
}

function checkPickups() {
  for (const rune of game.runes) {
    if (rune.taken) continue;
    if (Math.hypot(rune.cell.x + 0.5 - game.player.x, rune.cell.y + 0.5 - game.player.y) < 0.55) {
      rune.taken = true;
      game.runesLeft--;
      game.score += 250;
      burst(rune.cell.x + 0.5, rune.cell.y + 0.5, PALETTE.rune, 26);
      sfx.rune(game.runes.length - game.runesLeft);
      if (game.runesLeft === 0) {
        sfx.gateOpen();
        say("All runes gathered — the EXIT gate is open. Follow the green glow!");
      } else {
        say(`Rune gathered. ${game.runesLeft} to go.`);
      }
    }
  }
  for (const flask of game.flasks) {
    if (flask.taken) continue;
    if (Math.hypot(flask.cell.x + 0.5 - game.player.x, flask.cell.y + 0.5 - game.player.y) < 0.55) {
      flask.taken = true;
      game.oil = Math.min(1, game.oil + OIL_FLASK);
      game.score += 40;
      burst(flask.cell.x + 0.5, flask.cell.y + 0.5, PALETTE.oil, 16);
      sfx.oil();
      say("Oil flask — the lantern brightens.");
    }
  }
}

function checkGate() {
  const d = Math.hypot(game.gate.x + 0.5 - game.player.x, game.gate.y + 0.5 - game.player.y);
  if (d > 0.55) return;
  if (game.runesLeft > 0) {
    if (performance.now() > game.bumpCooldown) {
      sfx.gateLocked();
      game.bumpCooldown = performance.now() + 1200;
      say(`The gate is sealed. ${game.runesLeft} rune${game.runesLeft > 1 ? "s" : ""} still lost in the dark.`);
    }
    return;
  }
  const timeBonus = Math.max(0, 600 - Math.floor(game.elapsed) * 2);
  const stepBonus = Math.max(0, 400 - game.steps);
  game.score += 500 + timeBonus + stepBonus;
  burst(game.gate.x + 0.5, game.gate.y + 0.5, PALETTE.gate, 60);
  sfx.win();
  game.state = "levelDone";
  say(`Escaped in ${formatTime(game.elapsed)} with ${game.steps} steps.`);
}

function draw(now) {
  const layout = computeLayout(canvas.width, canvas.height, game.maze);
  drawMaze(ctx, game, layout, now);
  drawHud(ctx, game, layout);
  drawMinimap(ctx, game, layout);

  if (game.message && now < game.messageUntil && game.state === "playing") {
    ctx.textAlign = "center";
    ctx.font = "700 17px system-ui, sans-serif";
    const w = ctx.measureText(game.message).width + 36;
    ctx.fillStyle = PALETTE.panel;
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.beginPath();
    ctx.roundRect((canvas.width - w) / 2, canvas.height - 52, w, 34, 9);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = PALETTE.ink;
    ctx.fillText(game.message, canvas.width / 2, canvas.height - 30);
  }

  if (game.state === "title") {
    drawBanner(ctx, "LANTERN DEEP", [
      "A maze you light as you go. Gather every rune to unseal the EXIT gate.",
      "WASD / arrows walk · Shift hurries (burns oil) · click chalks a mark",
      "Oil flasks keep the lantern bright. Wrong turns cost light.",
      "Press Enter or click to descend",
    ], PALETTE.lantern);
  } else if (game.state === "levelDone") {
    drawBanner(ctx, "YOU ESCAPED!", [
      `Level ${game.level + 1} cleared in ${formatTime(game.elapsed)} · ${game.steps} steps`,
      `Score ${game.score} · map ${Math.round((game.seenCount / game.maze.cells.length) * 100)}% explored`,
      "The next maze is bigger, and darker.",
      "Press Enter or click to descend deeper",
    ], PALETTE.gate);
  }
}

function handleMetaInput() {
  const advance = input.pressed.has("enter") || input.pressed.has(" ") || input.clicked;
  if (!advance) return;
  ensureAudio();
  startDrone();
  if (game.state === "title") {
    startLevel(0, baseSeed);
    sfx.levelStart();
  } else if (game.state === "levelDone") {
    startLevel(game.level + 1, baseSeed);
    sfx.levelStart();
  }
}

function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener("resize", resize);
resize();

// Screenshot staging: ?shot=start|play|deep|win&seed=N puts the keeper in
// a real mid-run state — walked path revealed on the map, runes gathered,
// clock and steps counted — so screenshots show the game as it plays.
function stageShot(kind) {
  startLevel(kind === "deep" ? 2 : 0, baseSeed);
  const start = game.maze.at(0, game.maze.rows - 1);
  const path = solutionPath(game.maze, start, game.gate);
  const walkTo = (fraction) => {
    const upto = Math.max(1, Math.floor(path.length * fraction));
    for (let i = 0; i < upto; i++) {
      game.player.x = path[i].x + 0.5;
      game.player.y = path[i].y + 0.5;
      revealAround();
    }
    game.steps = upto + Math.floor(upto * 0.35);
    game.elapsed = upto * 1.35;
  };
  if (kind === "start") {
    game.state = "title";
    walkTo(0.30);
    game.state = "title";
    game.elapsed = 0;
    game.steps = 0;
  } else if (kind === "play") {
    walkTo(0.45);
    game.runes[0].taken = true;
    game.runesLeft--;
    game.score = 290;
    game.oil = 0.72;
    say("Rune gathered. 2 to go.");
  } else if (kind === "deep") {
    walkTo(0.62);
    game.runes[0].taken = true;
    game.runes[1].taken = true;
    game.runesLeft -= 2;
    game.score = 1240;
    game.oil = 0.46;
    game.chalk.push(
      { x: path[3].x + 0.5, y: path[3].y + 0.5 },
      { x: path[9].x + 0.5, y: path[9].y + 0.5 },
    );
    say("Oil is low — a flask glints somewhere east.");
  } else if (kind === "win") {
    walkTo(0.97);
    for (const rune of game.runes) rune.taken = true;
    game.runesLeft = 0;
    game.player.x = game.gate.x + 0.5;
    game.player.y = game.gate.y + 0.5;
    revealAround();
    game.score = 1870;
    game.oil = 0.38;
    game.state = "levelDone";
    burst(game.gate.x + 0.5, game.gate.y + 0.5, PALETTE.gate, 60);
  }
  game.lanternRadius = LANTERN_EMPTY + (LANTERN_FULL - LANTERN_EMPTY) * Math.pow(game.oil, 0.6);
}

if (shot) {
  stageShot(shot);
} else {
  startLevel(0, baseSeed);
  game.state = "title";
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shot) {
    handleMetaInput();
    update(dt, now);
  } else {
    for (const p of game.particles) p.life -= dt * 0.25;
  }
  draw(now);
  input.consume();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
