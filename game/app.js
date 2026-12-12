"use strict";
/* Moth and Mortar: The Gilded Wax Atlas
   Five affixed chambers. Seals unbar the green EXIT gate. The atlas you
   chart, the dead ends you char, and the silver thread home are the score. */

const CHAMBERS = [
  { name: "The Scriptorium", roman: "I", affix: "Quiet Ink", note: "learn the atlas",
    cols: 15, rows: 11, seals: 2, flasks: 2, sentries: 0, wax: 95, drain: 1.0, par: 55, seed: 1201 },
  { name: "The Chandelier", roman: "II", affix: "Dust Patrol", note: "sentries keep the bright halls",
    cols: 17, rows: 12, seals: 3, flasks: 2, sentries: 2, wax: 105, drain: 1.0, par: 70, seed: 2407 },
  { name: "The Furnace", roman: "III", affix: "Wax Tide", note: "the candle burns a third faster",
    cols: 18, rows: 12, seals: 3, flasks: 3, sentries: 2, wax: 110, drain: 1.35, par: 75, seed: 3911 },
  { name: "The Loom", roman: "IV", affix: "Thread Peril", note: "dense weave, many charred ends",
    cols: 19, rows: 13, seals: 3, flasks: 3, sentries: 3, wax: 120, drain: 1.1, par: 85, seed: 5177 },
  { name: "The Ossuary", roman: "V", affix: "Flicker", note: "the light itself breathes",
    cols: 20, rows: 13, seals: 4, flasks: 3, sentries: 3, wax: 130, drain: 1.15, par: 95, seed: 7331 }
];
const DIRS = [ { dx: 0, dy: -1, wall: 0, opp: 2 }, { dx: 1, dy: 0, wall: 1, opp: 3 },
               { dx: 0, dy: 1, wall: 2, opp: 0 }, { dx: -1, dy: 0, wall: 3, opp: 1 } ];
const $ = (id) => document.getElementById(id);
const board = $("board"), bctx = board.getContext("2d");
const atlas = $("atlas"), actx = atlas.getContext("2d");
const params = new URLSearchParams(location.search);
const SHOT = parseInt(params.get("shot") || "0", 10);

function rng(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const key = (x, y) => x + "," + y;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const fmtTime = (s) => Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0");

let S = null;           // whole run state
let audioCtx = null, soundOn = true;

function beep(freq, dur, type, gain) {
  if (!soundOn) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.type = type || "sine"; o.frequency.value = freq;
    g.gain.setValueAtTime(gain || 0.05, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + dur);
    o.connect(g).connect(audioCtx.destination); o.start(); o.stop(audioCtx.currentTime + dur);
  } catch (e) { /* sound is garnish, never a blocker */ }
}

function buildMaze(cfg) {
  const rand = rng(cfg.seed);
  const cells = [];
  for (let y = 0; y < cfg.rows; y++) for (let x = 0; x < cfg.cols; x++)
    cells.push({ x, y, walls: [true, true, true, true], seen: false });
  const at = (x, y) => cells[y * cfg.cols + x];
  const stack = [at(0, cfg.rows - 1)]; stack[0].seen = true;
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const opts = DIRS.map((d, i) => ({ d, i, nx: cur.x + d.dx, ny: cur.y + d.dy }))
      .filter(o => o.nx >= 0 && o.ny >= 0 && o.nx < cfg.cols && o.ny < cfg.rows && !at(o.nx, o.ny).seen);
    if (!opts.length) { stack.pop(); continue; }
    const pick = opts[Math.floor(rand() * opts.length)];
    cur.walls[pick.i] = false;
    const nxt = at(pick.nx, pick.ny); nxt.walls[pick.d.opp] = false; nxt.seen = true;
    stack.push(nxt);
  }
  // braid a few loops so glides and escapes exist (Loom braids most)
  const braids = cfg.affix === "Thread Peril" ? 14 : 8;
  for (let i = 0; i < braids; i++) {
    const c = cells[Math.floor(rand() * cells.length)];
    const d = DIRS[Math.floor(rand() * 4)];
    const nx = c.x + d.dx, ny = c.y + d.dy;
    if (nx < 0 || ny < 0 || nx >= cfg.cols || ny >= cfg.rows) continue;
    c.walls[d.wall] = false; at(nx, ny).walls[d.opp] = false;
  }
  return { cells, at };
}

function bfs(maze, cfg, sx, sy) {
  const dist = new Map(), prev = new Map(), q = [[sx, sy]];
  dist.set(key(sx, sy), 0);
  while (q.length) {
    const [x, y] = q.shift(), c = maze.at(x, y);
    DIRS.forEach((d, i) => {
      if (c.walls[i]) return;
      const nx = x + d.dx, ny = y + d.dy, k = key(nx, ny);
      if (dist.has(k)) return;
      dist.set(k, dist.get(key(x, y)) + 1); prev.set(k, [x, y]); q.push([nx, ny]);
    });
  }
  return { dist, prev };
}
function pathTo(b, tx, ty) {
  const path = []; let cur = [tx, ty];
  if (!b.dist.has(key(tx, ty))) return path;
  while (cur) { path.unshift(cur); cur = b.prev.get(key(cur[0], cur[1])); }
  return path.slice(1);
}

function newRun() {
  S = { chamber: 0, totalScore: 0, totalTime: 0, totalSteps: 0, sealsTaken: 0,
        scorches: 0, stings: 0, flasksUsed: 0, finished: false };
  loadChamber(0);
}
function loadChamber(idx) {
  const cfg = CHAMBERS[idx], maze = buildMaze(cfg);
  const start = { x: 0, y: cfg.rows - 1 }, exit = { x: cfg.cols - 1, y: 0 };
  const fromStart = bfs(maze, cfg, start.x, start.y);
  const far = maze.cells
    .filter(c => !(c.x === start.x && c.y === start.y) && !(c.x === exit.x && c.y === exit.y))
    .sort((a, b) => (fromStart.dist.get(key(b.x, b.y)) || 0) - (fromStart.dist.get(key(a.x, a.y)) || 0));
  const rand = rng(cfg.seed * 7 + 13);
  const pickSpread = (n, pool) => {
    const out = [];
    for (const c of pool) {
      if (out.length >= n) break;
      if (out.some(o => Math.abs(o.x - c.x) + Math.abs(o.y - c.y) < 5)) continue;
      out.push({ x: c.x, y: c.y });
    }
    return out;
  };
  const seals = pickSpread(cfg.seals, far.slice(0, 40));
  const used = new Set(seals.map(s => key(s.x, s.y)));
  const midPool = maze.cells.filter(c => !used.has(key(c.x, c.y)) &&
    (fromStart.dist.get(key(c.x, c.y)) || 0) > 6)
    .sort(() => rand() - 0.5);
  const flasks = pickSpread(cfg.flasks, midPool);
  flasks.forEach(f => used.add(key(f.x, f.y)));
  const sentrySpawns = pickSpread(cfg.sentries,
    far.filter(c => !used.has(key(c.x, c.y))).slice(0, 50));
  const sentries = sentrySpawns.map(sp => {
    const b = bfs(maze, cfg, sp.x, sp.y);
    const dest = far.find(c => (b.dist.get(key(c.x, c.y)) || 0) >= 7) || sp;
    const route = [ [sp.x, sp.y], ...pathTo(b, dest.x, dest.y) ];
    return { route, i: 0, dir: 1, x: sp.x, y: sp.y, px: sp.x, py: sp.y, wait: rand() * 0.5 };
  });
  const deadEnds = new Set(maze.cells
    .filter(c => c.walls.filter(w => !w).length === 1 &&
      !(c.x === start.x && c.y === start.y) && !(c.x === exit.x && c.y === exit.y) &&
      !used.has(key(c.x, c.y)))
    .map(c => key(c.x, c.y)));
  Object.assign(S, {
    cfg, maze, start, exit, seals: seals.map(s => ({ ...s, taken: false })),
    flasks: flasks.map(f => ({ ...f, taken: false })), sentries, deadEnds,
    px: start.x, py: start.y, cx: start.x, cy: start.y, queue: [], facing: 1,
    wax: cfg.wax, waxMax: cfg.wax, steps: 0, time: 0, visited: new Set([key(start.x, start.y)]),
    trail: [[start.x, start.y]], charred: new Set(), paused: false, over: false,
    glideCd: 0, invuln: 0, flareUntil: 0, threadUntil: 0, threadPath: [],
    gateOpen: false, bannerUntil: 0, particles: []
  });
  $("chamberKicker").textContent = "CHAMBER " + cfg.roman + " OF V";
  $("chamberName").textContent = cfg.name;
  $("chamberAffix").textContent = "Affix: " + cfg.affix + " — " + cfg.note;
  hideOverlay();
  banner(cfg.name + " · " + cfg.affix);
  syncHud();
}
function banner(msg, secs) {
  const el = $("banner"); el.textContent = msg; el.classList.remove("hidden");
  S.bannerUntil = performance.now() + (secs || 2.6) * 1000;
}
function hideOverlay() { $("overlay").classList.add("hidden"); $("overlay").innerHTML = ""; }
function showOverlay(html) {
  const el = $("overlay"); el.innerHTML = '<div class="card">' + html + "</div>";
  el.classList.remove("hidden");
}
function chartedPct() { return Math.round(100 * S.visited.size / (S.cfg.cols * S.cfg.rows)); }
function chamberScore() {
  const seals = S.seals.filter(s => s.taken).length;
  return Math.max(0, seals * 250 + chartedPct() * 9 + Math.round(S.wax) * 4 - S.steps);
}
function syncHud() {
  $("waxFill").style.width = clamp(100 * S.wax / S.waxMax, 0, 100) + "%";
  $("waxText").textContent = Math.max(0, Math.ceil(S.wax)) + "s of wax";
  $("sealSockets").textContent = S.seals.map(s => s.taken ? "◉" : "○").join(" ");
  $("chartedVal").textContent = chartedPct() + "%";
  $("stepsVal").textContent = S.steps;
  $("timeVal").textContent = fmtTime(S.time);
  $("scoreVal").textContent = S.totalScore + chamberScore();
  const pips = S.glideCd <= 0 ? 3 : (S.glideCd < 0.7 ? 2 : (S.glideCd < 1.4 ? 1 : 0));
  $("glidePips").textContent = "●".repeat(pips) + "○".repeat(3 - pips);
  $("atlasPct").textContent = chartedPct() + "% charted";
  const rows = [
    ["Chamber", S.cfg.roman + " · " + S.cfg.name.replace("The ", "")],
    ["Affix", S.cfg.affix],
    ["Seals in hand", S.seals.filter(s => s.taken).length + " / " + S.seals.length],
    ["Gate", S.gateOpen ? "UNBARRED — fly!" : "barred (" + S.seals.filter(s => !s.taken).length + " seals left)"],
    ["Par", S.cfg.par + "s · you " + fmtTime(S.time)],
    ["Scorches / stings", S.scorches + " / " + S.stings],
    ["Run score", String(S.totalScore + chamberScore())]
  ];
  $("ledger").innerHTML = rows.map(r => "<li><span>" + r[0] + "</span><b>" + r[1] + "</b></li>").join("");
}

function tryStep(dirIdx) {
  if (S.over || S.paused) return;
  S.facing = dirIdx;
  const c = S.maze.at(S.cx, S.cy);
  if (c.walls[dirIdx]) { beep(140, 0.07, "triangle", 0.03); return; }
  const d = DIRS[dirIdx];
  S.queue = [[S.cx + d.dx, S.cy + d.dy]];
}
function glide() {
  if (S.over || S.paused || S.glideCd > 0) return;
  let x = S.cx, y = S.cy, moved = 0;
  for (let i = 0; i < 2; i++) {
    if (S.maze.at(x, y).walls[S.facing]) break;
    x += DIRS[S.facing].dx; y += DIRS[S.facing].dy; moved++;
  }
  if (!moved) { banner("Glide blocked by mortar"); return; }
  S.glideCd = 2; S.queue = [[x, y]]; S.glideJump = true;
  burst(S.px, S.py, "#f6c453", 14); beep(880, 0.16, "sine", 0.05);
  banner("Ember Glide!");
}
function flare() {
  if (S.over || S.paused) return;
  S.wax = Math.max(0, S.wax - 2); S.flareUntil = performance.now() + 2600;
  beep(1320, 0.2, "sine", 0.04);
  banner(S.gateOpen ? "Flare: bearing to the EXIT gate" : "Flare: bearing to the nearest seal");
}
function thread() {
  if (S.over || S.paused) return;
  const b = bfs(S.maze, S.cfg, S.cx, S.cy);
  S.threadPath = pathTo(b, S.start.x, S.start.y);
  S.threadUntil = performance.now() + 3200; beep(660, 0.14, "triangle", 0.04);
  banner("Silver thread: the way home");
}
function burst(x, y, color, n) {
  for (let i = 0; i < n; i++)
    S.particles.push({ x, y, vx: (Math.random() - 0.5) * 0.09, vy: (Math.random() - 0.7) * 0.09,
                       life: 1, color });
}
function arrive(x, y) {
  S.cx = x; S.cy = y; S.steps++; S.totalSteps++;
  const k = key(x, y);
  if (!S.visited.has(k)) { S.visited.add(k); }
  S.trail.push([x, y]); if (S.trail.length > 400) S.trail.shift();
  const seal = S.seals.find(s => !s.taken && s.x === x && s.y === y);
  if (seal) {
    seal.taken = true; S.sealsTaken++; burst(x, y, "#f6c453", 22);
    beep(1046, 0.22, "sine", 0.06); setTimeout(() => beep(1568, 0.25, "sine", 0.05), 90);
    if (S.seals.every(s => s.taken)) {
      S.gateOpen = true; burst(S.exit.x, S.exit.y, "#2e9e5b", 30);
      banner("All seals taken — the EXIT gate is UNBARRED!", 3.4);
    } else banner("Seal taken · " + S.seals.filter(s => !s.taken).length + " still barred");
  }
  const flask = S.flasks.find(f => !f.taken && f.x === x && f.y === y);
  if (flask) {
    flask.taken = true; S.flasksUsed++; S.wax = Math.min(S.waxMax + 20, S.wax + 12);
    burst(x, y, "#7fd4c1", 16); beep(784, 0.18, "sine", 0.05); banner("Wax flask +12s");
  }
  if (S.deadEnds.has(k) && !S.charred.has(k)) {
    S.charred.add(k); S.scorches++; S.wax = Math.max(0, S.wax - 4);
    burst(x, y, "#a52a1c", 12); beep(196, 0.2, "sawtooth", 0.035);
    banner("Dead end scorched the atlas -4s");
  }
  if (x === S.exit.x && y === S.exit.y) {
    if (S.gateOpen) chamberClear();
    else banner("The gate is barred — seals first (" +
      S.seals.filter(s => !s.taken).length + " left)");
  }
  syncHud();
}
function chamberClear() {
  S.over = true;
  const gained = chamberScore() + (S.time <= S.cfg.par ? 300 : 0);
  S.totalScore += gained; S.totalTime += S.time;
  beep(1046, 0.3, "sine", 0.06); setTimeout(() => beep(1318, 0.35, "sine", 0.06), 140);
  const last = S.chamber === CHAMBERS.length - 1;
  if (last) { winRun(); return; }
  showOverlay(
    '<div class="stamp">CHAMBER CHARTED</div><h2>' + S.cfg.name + '</h2>' +
    '<p>The atlas stamps this page in wax-red ink.</p><table>' +
    '<tr><td>Time (par ' + S.cfg.par + 's)</td><td>' + fmtTime(S.time) + '</td></tr>' +
    '<tr><td>Atlas charted</td><td>' + chartedPct() + '%</td></tr>' +
    '<tr><td>Steps</td><td>' + S.steps + '</td></tr>' +
    '<tr><td>Chamber score</td><td>' + gained + '</td></tr>' +
    '<tr><td>Run score</td><td>' + S.totalScore + '</td></tr></table>' +
    '<p class="cta">Press Enter or click to enter ' + CHAMBERS[S.chamber + 1].name + '</p>');
  S.awaitNext = true;
}
function winRun() {
  S.finished = true;
  const stars = S.totalScore >= 5200 ? 3 : (S.totalScore >= 3800 ? 2 : 1);
  showOverlay(
    '<div class="stamp">ATLAS COMPLETE</div><h2>The Gilded Wax Atlas</h2>' +
    '<div class="stars">' + "★".repeat(stars) + "☆".repeat(3 - stars) + '</div>' +
    '<p>Five chambers charted by one moth and one candle.</p><table>' +
    '<tr><td>Final score</td><td>' + S.totalScore + '</td></tr>' +
    '<tr><td>Total time</td><td>' + fmtTime(S.totalTime) + '</td></tr>' +
    '<tr><td>Seals taken</td><td>' + S.sealsTaken + '</td></tr>' +
    '<tr><td>Scorches / stings</td><td>' + S.scorches + ' / ' + S.stings + '</td></tr>' +
    '<tr><td>Flasks drunk</td><td>' + S.flasksUsed + '</td></tr></table>' +
    '<p class="cta">Press R to burn a fresh candle</p>');
}
function loseRun() {
  S.over = true;
  showOverlay(
    '<div class="stamp">CANDLE SPENT</div><h2>The wax ran out</h2>' +
    '<p>' + S.cfg.name + ' keeps its seals tonight — but the atlas remembers ' +
    chartedPct() + '% of it.</p><table>' +
    '<tr><td>Seals in hand</td><td>' + S.seals.filter(s => s.taken).length + ' / ' + S.seals.length + '</td></tr>' +
    '<tr><td>Run score</td><td>' + (S.totalScore + chamberScore()) + '</td></tr></table>' +
    '<p class="cta">Press Enter to retry this chamber · R for a fresh run</p>');
  S.awaitRetry = true;
}

let lastTs = performance.now();
function tick(ts) {
  const dt = Math.min(0.05, (ts - lastTs) / 1000); lastTs = ts;
  if (!SHOT && S && !S.over && !S.paused) {
    S.time += dt; S.wax -= dt * S.cfg.drain;
    S.glideCd = Math.max(0, S.glideCd - dt);
    S.invuln = Math.max(0, S.invuln - dt);
    if (S.wax <= 0) { S.wax = 0; loseRun(); }
    // sentries patrol
    for (const sn of S.sentries) {
      sn.wait -= dt;
      if (sn.wait <= 0 && sn.route.length > 1) {
        sn.i += sn.dir;
        if (sn.i >= sn.route.length - 1 || sn.i <= 0) sn.dir *= -1;
        sn.i = clamp(sn.i, 0, sn.route.length - 1);
        sn.x = sn.route[sn.i][0]; sn.y = sn.route[sn.i][1]; sn.wait = 0.55;
      }
      sn.px += (sn.x - sn.px) * Math.min(1, dt * 7);
      sn.py += (sn.y - sn.py) * Math.min(1, dt * 7);
      if (sn.x === S.cx && sn.y === S.cy && S.invuln <= 0 && !S.over) {
        S.invuln = 2.2; S.stings++; S.wax = Math.max(0, S.wax - 8);
        burst(S.cx, S.cy, "#8d99ae", 18); beep(220, 0.25, "sawtooth", 0.045);
        banner("Dust sentry sting -8s wax!");
      }
    }
    // moth glides toward queued cell
    if (S.queue.length) {
      const [tx, ty] = S.queue[0];
      const speed = S.glideJump ? 11 : 6.5;
      const dx = tx - S.px, dy = ty - S.py, dist = Math.hypot(dx, dy);
      if (dist < 0.04) {
        S.px = tx; S.py = ty; S.queue.shift();
        if (!S.queue.length) S.glideJump = false;
        arrive(tx, ty);
      } else {
        S.px += dx / dist * Math.min(dist, speed * dt);
        S.py += dy / dist * Math.min(dist, speed * dt);
        if (Math.random() < 0.35)
          S.particles.push({ x: S.px, y: S.py, vx: (Math.random() - 0.5) * 0.02,
                             vy: 0.015, life: 0.7, color: "#e39a2d" });
      }
    }
    if (Math.floor(ts / 250) !== Math.floor((ts - dt * 1000) / 250)) syncHud();
  }
  if (S && S.bannerUntil && ts > S.bannerUntil) { $("banner").classList.add("hidden"); S.bannerUntil = 0; }
  if (S) {
    S.particles = S.particles.filter(p => (p.life -= dt * 1.4) > 0);
    S.particles.forEach(p => { p.x += p.vx; p.y += p.vy; });
    draw(ts); drawAtlas();
  }
  requestAnimationFrame(tick);
}

function geom() {
  const pad = 26;
  const cw = (board.width - pad * 2) / S.cfg.cols;
  const ch = (board.height - pad * 2) / S.cfg.rows;
  const cell = Math.min(cw, ch);
  return { pad, cell,
           ox: (board.width - cell * S.cfg.cols) / 2,
           oy: (board.height - cell * S.cfg.rows) / 2 };
}
function draw(ts) {
  const g = geom(), cfg = S.cfg;
  bctx.clearRect(0, 0, board.width, board.height);
  const bg = bctx.createLinearGradient(0, 0, 0, board.height);
  bg.addColorStop(0, "#2b1a0b"); bg.addColorStop(1, "#1a1007");
  bctx.fillStyle = bg; bctx.fillRect(0, 0, board.width, board.height);
  const cxp = (x) => g.ox + (x + 0.5) * g.cell, cyp = (y) => g.oy + (y + 0.5) * g.cell;
  // floor tiles + charted wash + char
  for (const c of S.maze.cells) {
    const px = g.ox + c.x * g.cell, py = g.oy + c.y * g.cell;
    bctx.fillStyle = (c.x + c.y) % 2 ? "#402a13" : "#483017";
    bctx.fillRect(px, py, g.cell, g.cell);
    if (S.visited.has(key(c.x, c.y))) {
      bctx.fillStyle = "rgba(227,154,45,0.52)"; bctx.fillRect(px + 1, py + 1, g.cell - 2, g.cell - 2);
      bctx.fillStyle = "rgba(246,196,83,0.20)"; bctx.fillRect(px + 3, py + 3, g.cell - 6, g.cell - 6);
    }
    if (S.charred.has(key(c.x, c.y))) {
      bctx.fillStyle = "rgba(58,15,8,0.85)"; bctx.fillRect(px + 2, py + 2, g.cell - 4, g.cell - 4);
      bctx.strokeStyle = "#a52a1c"; bctx.lineWidth = 1.4;
      bctx.beginPath(); bctx.moveTo(px + 5, py + 5); bctx.lineTo(px + g.cell - 5, py + g.cell - 5);
      bctx.moveTo(px + g.cell - 5, py + 5); bctx.lineTo(px + 5, py + g.cell - 5); bctx.stroke();
    }
  }
  // silver trail
  bctx.fillStyle = "rgba(217,222,230,0.75)";
  for (const [x, y] of S.trail) {
    bctx.beginPath(); bctx.arc(cxp(x), cyp(y), 2.1, 0, Math.PI * 2); bctx.fill();
  }
  // thread home
  if (ts < S.threadUntil && S.threadPath.length) {
    bctx.strokeStyle = "#eef1f6"; bctx.lineWidth = 3; bctx.setLineDash([7, 5]);
    bctx.beginPath(); bctx.moveTo(cxp(S.cx), cyp(S.cy));
    for (const [x, y] of S.threadPath) bctx.lineTo(cxp(x), cyp(y));
    bctx.stroke(); bctx.setLineDash([]);
  }
  // start roost
  bctx.fillStyle = "#cdb27e"; bctx.font = "bold " + Math.round(g.cell * 0.42) + "px Georgia";
  bctx.textAlign = "center"; bctx.textBaseline = "middle";
  bctx.fillText("⌂", cxp(S.start.x), cyp(S.start.y));
  // flasks
  for (const f of S.flasks) {
    if (f.taken) continue;
    const x = cxp(f.x), y = cyp(f.y), r = g.cell * 0.26;
    bctx.fillStyle = "rgba(127,212,193,0.25)";
    bctx.beginPath(); bctx.arc(x, y, r * 1.7, 0, Math.PI * 2); bctx.fill();
    bctx.fillStyle = "#7fd4c1";
    bctx.beginPath(); bctx.moveTo(x - r * 0.45, y + r); bctx.lineTo(x - r * 0.45, y - r * 0.2);
    bctx.lineTo(x - r * 0.2, y - r); bctx.lineTo(x + r * 0.2, y - r);
    bctx.lineTo(x + r * 0.45, y - r * 0.2); bctx.lineTo(x + r * 0.45, y + r); bctx.closePath(); bctx.fill();
    bctx.fillStyle = "#0f3d33"; bctx.font = "bold " + Math.round(g.cell * 0.34) + "px Georgia";
    bctx.fillText("+", x, y + r * 0.35);
  }
  // seals: gilded wax stamps
  for (const s of S.seals) {
    if (s.taken) continue;
    const x = cxp(s.x), y = cyp(s.y), r = g.cell * (0.34 + 0.03 * Math.sin(ts / 280));
    bctx.fillStyle = "rgba(246,196,83,0.30)";
    bctx.beginPath(); bctx.arc(x, y, r * 1.65, 0, Math.PI * 2); bctx.fill();
    bctx.fillStyle = "#a52a1c"; bctx.beginPath(); bctx.arc(x, y, r, 0, Math.PI * 2); bctx.fill();
    bctx.strokeStyle = "#f6c453"; bctx.lineWidth = 2;
    bctx.beginPath(); bctx.arc(x, y, r * 0.78, 0, Math.PI * 2); bctx.stroke();
    bctx.fillStyle = "#f6c453"; bctx.font = "bold " + Math.round(g.cell * 0.44) + "px Georgia";
    bctx.fillText("✦", x, y + 1);
  }
  // exit gate with bars = seals left
  {
    const x = g.ox + S.exit.x * g.cell, y = g.oy + S.exit.y * g.cell;
    bctx.fillStyle = S.gateOpen ? "rgba(46,158,91,0.55)" : "rgba(46,158,91,0.22)";
    bctx.fillRect(x + 1, y + 1, g.cell - 2, g.cell - 2);
    bctx.strokeStyle = "#2e9e5b"; bctx.lineWidth = 2.4;
    bctx.strokeRect(x + 2, y + 2, g.cell - 4, g.cell - 4);
    const bars = S.seals.filter(s => !s.taken).length;
    bctx.strokeStyle = "#d9dee6"; bctx.lineWidth = 3;
    for (let i = 0; i < bars; i++) {
      const bx = x + g.cell * (i + 1) / (bars + 1);
      bctx.beginPath(); bctx.moveTo(bx, y + 3); bctx.lineTo(bx, y + g.cell - 3); bctx.stroke();
    }
    bctx.fillStyle = S.gateOpen ? "#bff0d2" : "#7fc79b";
    bctx.font = "bold " + Math.round(g.cell * 0.30) + "px Georgia";
    bctx.fillText("EXIT", cxp(S.exit.x), cyp(S.exit.y) + g.cell * 0.30);
  }
  // sentries with telegraphed dust halo
  for (const sn of S.sentries) {
    const x = cxp(sn.px), y = cyp(sn.py), r = g.cell * 0.30;
    bctx.fillStyle = "rgba(141,153,174,0.20)";
    bctx.beginPath(); bctx.arc(x, y, g.cell * 0.95, 0, Math.PI * 2); bctx.fill();
    bctx.fillStyle = "#8d99ae";
    for (let i = 0; i < 7; i++) {
      const a = ts / 500 + i * Math.PI * 2 / 7;
      bctx.beginPath();
      bctx.arc(x + Math.cos(a) * r * 0.75, y + Math.sin(a) * r * 0.75, r * 0.42, 0, Math.PI * 2);
      bctx.fill();
    }
    bctx.fillStyle = "#39424f"; bctx.beginPath(); bctx.arc(x, y, r * 0.55, 0, Math.PI * 2); bctx.fill();
    bctx.fillStyle = "#f3e3bd";
    bctx.beginPath(); bctx.arc(x - r * 0.2, y - r * 0.1, 2.2, 0, Math.PI * 2);
    bctx.arc(x + r * 0.2, y - r * 0.1, 2.2, 0, Math.PI * 2); bctx.fill();
  }
  // mortar walls
  bctx.strokeStyle = "#120b05"; bctx.lineCap = "round";
  for (const c of S.maze.cells) {
    const px = g.ox + c.x * g.cell, py = g.oy + c.y * g.cell;
    bctx.lineWidth = Math.max(4, g.cell * 0.16);
    bctx.strokeStyle = "#17100a";
    if (c.walls[0]) line(px, py, px + g.cell, py);
    if (c.walls[3]) line(px, py, px, py + g.cell);
    if (c.y === cfg.rows - 1 && c.walls[2]) line(px, py + g.cell, px + g.cell, py + g.cell);
    if (c.x === cfg.cols - 1 && c.walls[1]) line(px + g.cell, py, px + g.cell, py + g.cell);
    bctx.lineWidth = Math.max(2.2, g.cell * 0.085); bctx.strokeStyle = "#c99a45";
    if (c.walls[0]) line(px, py, px + g.cell, py);
    if (c.walls[3]) line(px, py, px, py + g.cell);
  }
  function line(x1, y1, x2, y2) { bctx.beginPath(); bctx.moveTo(x1, y1); bctx.lineTo(x2, y2); bctx.stroke(); }
  // flare bearing
  if (ts < S.flareUntil) {
    const target = S.gateOpen ? S.exit :
      S.seals.filter(s => !s.taken)
        .sort((a, b) => (Math.abs(a.x - S.cx) + Math.abs(a.y - S.cy)) -
                        (Math.abs(b.x - S.cx) + Math.abs(b.y - S.cy)))[0];
    if (target) {
      const x1 = cxp(S.px), y1 = cyp(S.py), x2 = cxp(target.x), y2 = cyp(target.y);
      const ang = Math.atan2(y2 - y1, x2 - x1);
      bctx.strokeStyle = "rgba(246,196,83,0.9)"; bctx.lineWidth = 3.4;
      bctx.beginPath(); bctx.moveTo(x1, y1);
      bctx.lineTo(x1 + Math.cos(ang) * g.cell * 2.3, y1 + Math.sin(ang) * g.cell * 2.3); bctx.stroke();
      bctx.fillStyle = "#f6c453";
      bctx.beginPath();
      const hx = x1 + Math.cos(ang) * g.cell * 2.6, hy = y1 + Math.sin(ang) * g.cell * 2.6;
      bctx.moveTo(hx, hy);
      bctx.lineTo(hx - Math.cos(ang - 0.45) * 15, hy - Math.sin(ang - 0.45) * 15);
      bctx.lineTo(hx - Math.cos(ang + 0.45) * 15, hy - Math.sin(ang + 0.45) * 15);
      bctx.closePath(); bctx.fill();
    }
  }
  // particles
  for (const p of S.particles) {
    bctx.globalAlpha = clamp(p.life, 0, 1); bctx.fillStyle = p.color;
    bctx.beginPath(); bctx.arc(cxp(p.x), cyp(p.y), 2.6, 0, Math.PI * 2); bctx.fill();
  }
  bctx.globalAlpha = 1;
  // the moth
  {
    const x = cxp(S.px), y = cyp(S.py), r = g.cell * 0.30;
    const flap = Math.sin(ts / 55) * 0.55;
    const blink = S.invuln > 0 && Math.floor(ts / 110) % 2 === 0;
    bctx.fillStyle = "rgba(246,196,83,0.35)";
    bctx.beginPath(); bctx.arc(x, y, r * 2.1, 0, Math.PI * 2); bctx.fill();
    if (!blink) {
      bctx.fillStyle = "#f3e3bd";
      for (const side of [-1, 1]) {
        bctx.save(); bctx.translate(x, y); bctx.rotate(side * (0.65 + flap * 0.5));
        bctx.beginPath(); bctx.ellipse(side * r * 0.95, -r * 0.25, r * 1.05, r * 0.52, side * 0.5, 0, Math.PI * 2);
        bctx.fill();
        bctx.fillStyle = "#e39a2d";
        bctx.beginPath(); bctx.ellipse(side * r * 1.15, -r * 0.3, r * 0.34, r * 0.2, side * 0.5, 0, Math.PI * 2);
        bctx.fill(); bctx.restore(); bctx.fillStyle = "#f3e3bd";
      }
      bctx.fillStyle = "#5a3405";
      bctx.beginPath(); bctx.ellipse(x, y, r * 0.34, r * 0.72, 0, 0, Math.PI * 2); bctx.fill();
      bctx.fillStyle = "#f6c453";
      bctx.beginPath(); bctx.arc(x, y - r * 0.62, r * 0.30, 0, Math.PI * 2); bctx.fill();
      bctx.strokeStyle = "#5a3405"; bctx.lineWidth = 1.6;
      bctx.beginPath(); bctx.moveTo(x, y - r * 0.85); bctx.quadraticCurveTo(x - r * 0.5, y - r * 1.35, x - r * 0.8, y - r * 1.2);
      bctx.moveTo(x, y - r * 0.85); bctx.quadraticCurveTo(x + r * 0.5, y - r * 1.35, x + r * 0.8, y - r * 1.2);
      bctx.stroke();
    }
  }
  // candle vignette (Flicker chamber breathes)
  const flick = S.cfg.affix === "Flicker" ? 0.82 + 0.18 * Math.sin(ts / 340) : 1;
  const vg = bctx.createRadialGradient(cxp(S.px), cyp(S.py), g.cell * 2.2 * flick,
                                       cxp(S.px), cyp(S.py), g.cell * 11 * flick);
  vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(5,3,1,0.62)");
  bctx.fillStyle = vg; bctx.fillRect(0, 0, board.width, board.height);
  if (S.paused && !S.over) {
    bctx.fillStyle = "rgba(10,6,3,0.55)"; bctx.fillRect(0, 0, board.width, board.height);
    bctx.fillStyle = "#f6c453"; bctx.font = "bold 40px Georgia";
    bctx.fillText("Paused — the candle waits", board.width / 2, board.height / 2);
  }
}
function drawAtlas() {
  const cfg = S.cfg, pad = 8;
  const cell = Math.min((atlas.width - pad * 2) / cfg.cols, (atlas.height - pad * 2) / cfg.rows);
  const ox = (atlas.width - cell * cfg.cols) / 2, oy = (atlas.height - cell * cfg.rows) / 2;
  actx.clearRect(0, 0, atlas.width, atlas.height);
  actx.fillStyle = "#20140a"; actx.fillRect(0, 0, atlas.width, atlas.height);
  for (const c of S.maze.cells) {
    const px = ox + c.x * cell, py = oy + c.y * cell, k = key(c.x, c.y);
    if (S.charred.has(k)) actx.fillStyle = "#3a0f08";
    else if (S.visited.has(k)) actx.fillStyle = "#e39a2d";
    else actx.fillStyle = "#2e1d0d";
    actx.fillRect(px + 0.5, py + 0.5, cell - 1, cell - 1);
  }
  const dot = (x, y, color, r) => {
    actx.fillStyle = color; actx.beginPath();
    actx.arc(ox + (x + 0.5) * cell, oy + (y + 0.5) * cell, r || cell * 0.32, 0, Math.PI * 2); actx.fill();
  };
  S.flasks.filter(f => !f.taken).forEach(f => dot(f.x, f.y, "#7fd4c1"));
  S.seals.filter(s => !s.taken).forEach(s => dot(s.x, s.y, "#f6c453", cell * 0.4));
  S.sentries.forEach(sn => dot(sn.x, sn.y, "#8d99ae"));
  actx.fillStyle = "#2e9e5b";
  actx.fillRect(ox + S.exit.x * cell + 1, oy + S.exit.y * cell + 1, cell - 2, cell - 2);
  dot(S.cx, S.cy, "#fff7e0", cell * 0.42);
  actx.strokeStyle = "#a52a1c"; actx.lineWidth = 1.6;
  actx.beginPath(); actx.arc(ox + (S.cx + 0.5) * cell, oy + (S.cy + 0.5) * cell, cell * 0.55, 0, Math.PI * 2);
  actx.stroke();
}

/* input */
const KEYDIR = { ArrowUp: 0, KeyW: 0, ArrowRight: 1, KeyD: 1, ArrowDown: 2, KeyS: 2, ArrowLeft: 3, KeyA: 3 };
document.addEventListener("keydown", (e) => {
  if (e.code in KEYDIR) { e.preventDefault(); S.queue = []; tryStep(KEYDIR[e.code]); }
  else if (e.code === "ShiftLeft" || e.code === "ShiftRight" || e.code === "Space") { e.preventDefault(); glide(); }
  else if (e.code === "KeyF") flare();
  else if (e.code === "KeyT") thread();
  else if (e.code === "KeyP" || e.code === "Escape") { S.paused = !S.paused; banner(S.paused ? "Paused" : "The candle burns on"); }
  else if (e.code === "KeyM") toggleSound();
  else if (e.code === "KeyR") { newRun(); banner("A fresh candle is lit"); }
  else if (e.code === "Enter") advance();
});
function advance() {
  if (S.awaitNext) { S.awaitNext = false; S.chamber++; loadChamber(S.chamber); }
  else if (S.awaitRetry) { S.awaitRetry = false; loadChamber(S.chamber); }
}
$("overlay").addEventListener("click", advance);
function toggleSound() {
  soundOn = !soundOn;
  $("btnSound").textContent = "Sound: " + (soundOn ? "on" : "off");
  if (soundOn) beep(880, 0.12, "sine", 0.04);
}
$("btnFlare").addEventListener("click", flare);
$("btnThread").addEventListener("click", thread);
$("btnGlide").addEventListener("click", glide);
$("btnPause").addEventListener("click", () => { S.paused = !S.paused; });
$("btnSound").addEventListener("click", toggleSound);
$("btnRestart").addEventListener("click", () => newRun());
let touchStart = null;
board.addEventListener("pointerdown", (e) => { touchStart = [e.clientX, e.clientY]; });
board.addEventListener("pointerup", (e) => {
  if (!touchStart) return;
  const dx = e.clientX - touchStart[0], dy = e.clientY - touchStart[1];
  touchStart = null;
  if (Math.hypot(dx, dy) > 28) {
    tryStep(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0));
    return;
  }
  const rect = board.getBoundingClientRect(), g = geom();
  const mx = (e.clientX - rect.left) * board.width / rect.width;
  const my = (e.clientY - rect.top) * board.height / rect.height;
  const tx = Math.floor((mx - g.ox) / g.cell), ty = Math.floor((my - g.oy) / g.cell);
  if (tx < 0 || ty < 0 || tx >= S.cfg.cols || ty >= S.cfg.rows) return;
  const b = bfs(S.maze, S.cfg, S.cx, S.cy);
  const path = pathTo(b, tx, ty);
  if (path.length) { S.queue = path; banner("Fluttering " + path.length + " cells"); }
});

/* screenshot poses: deterministic, timer frozen */
function shotPose() {
  if (!SHOT) return;
  const walkTo = (tx, ty, frac) => {
    const b = bfs(S.maze, S.cfg, S.cx, S.cy);
    const path = pathTo(b, tx, ty);
    const n = Math.max(1, Math.floor(path.length * (frac || 1)));
    for (let i = 0; i < n; i++) {
      const [x, y] = path[i];
      S.cx = x; S.cy = y; S.px = x; S.py = y; S.steps++;
      S.visited.add(key(x, y)); S.trail.push([x, y]);
    }
  };
  if (SHOT === 1) {
    S.chamber = 1; loadChamber(1);
    walkTo(S.seals[0].x, S.seals[0].y, 0.72);
    S.time = 31; S.wax = 74;
    banner("The Chandelier · Dust Patrol — seals unbar the gate", 99);
  } else if (SHOT === 2) {
    S.chamber = 2; loadChamber(2);
    S.seals[0].taken = true; S.sealsTaken = 1;
    walkTo(S.seals[1].x, S.seals[1].y, 0.55);
    S.time = 44; S.wax = 63;
    const b = bfs(S.maze, S.cfg, S.cx, S.cy);
    S.threadPath = pathTo(b, S.start.x, S.start.y);
    S.threadUntil = performance.now() + 999999;
    S.flareUntil = performance.now() + 999999;
    banner("Flare bearing + silver thread home", 99);
  } else if (SHOT === 3) {
    S.chamber = 3; loadChamber(3);
    S.seals.forEach(s => { s.taken = true; }); S.sealsTaken = 3; S.gateOpen = true;
    walkTo(S.exit.x, S.exit.y, 0.8);
    S.time = 68; S.wax = 52; S.scorches = 2;
    [...S.deadEnds].slice(0, 3).forEach(k => S.charred.add(k));
    banner("All seals taken — the EXIT gate is UNBARRED!", 99);
  } else if (SHOT === 4) {
    S.chamber = 4; loadChamber(4);
    walkTo(S.seals[0].x, S.seals[0].y, 0.6);
    S.time = 52; S.wax = 88; S.totalScore = 3910; S.totalTime = 318;
    S.sealsTaken = 13; S.scorches = 4; S.stings = 2; S.flasksUsed = 6;
    S.totalScore += chamberScore();
    winRun();
  }
  syncHud();
}

newRun();
shotPose();
requestAnimationFrame(tick);
