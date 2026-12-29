'use strict';
/* Ember & Ice Bonspiel — stone physics.
   Sheet coordinates are canvas pixels. The house button is at (BUTTON_X, BUTTON_Y),
   the hack at (BUTTON_X, HACK_Y). Stones are equal-mass discs: collisions exchange
   the normal component of velocity (momentum conservation with a small restitution
   loss), friction is a constant deceleration scaled by weather and sweeping, and
   curl is a lateral acceleration proportional to spin that grows as the stone
   slows — the classic curling bend in the last metres. */

const SHEET = {
  left: 360, right: 920, top: 34, bottom: 766,
  buttonX: 640, buttonY: 196, hackY: 706,
  houseR: 118, ring8: 84, ring4: 50, buttonR: 17,
  hogNearY: 596, hogFarY: 330, backLineY: 62, teeY: 196,
  stoneR: 15
};
const PHYS = {
  baseFriction: 46,        // px/s^2 deceleration on clear ice
  sweepFrictionMul: 0.42,  // friction while the crew is on it
  curlAccel: 26,           // px/s^2 lateral at full spin, slow stone
  restitution: 0.94,
  stopSpeed: 4,
  maxPowerSpeed: 620       // px/s at full drag
};

let stoneSeq = 0;
function makeStone(team, x, y) {
  return {
    id: ++stoneSeq, team, x, y, vx: 0, vy: 0, spin: 0,
    moving: false, delivered: false, removed: false,
    trail: [], brush: [], bornAt: 0
  };
}
function stoneSpeed(s) { return Math.hypot(s.vx, s.vy); }
function distToButton(s) { return Math.hypot(s.x - SHEET.buttonX, s.y - SHEET.buttonY); }
function inHouse(s) { return distToButton(s) <= SHEET.houseR + SHEET.stoneR * 0.4; }
function inPlay(s) {
  return !s.removed && s.x > SHEET.left - 6 && s.x < SHEET.right + 6 &&
         s.y > SHEET.top - 10 && s.y < SHEET.bottom + 10;
}

/* One physics step. env: {weather, sweeping:boolean, sweepPower:0..1,
   onCollide(a,b,impact), onTrail(stone)} — callbacks keep audio/particles out. */
function stepPhysics(stones, dt, env) {
  const sub = 3, h = dt / sub;
  for (let k = 0; k < sub; k++) {
    for (const s of stones) {
      if (!s.moving || s.removed) continue;
      const sp = stoneSpeed(s);
      if (sp <= 0) { s.moving = false; continue; }
      const ux = s.vx / sp, uy = s.vy / sp;
      // Curl: lateral acceleration, stronger as speed falls, bent by wind.
      const curlFactor = Math.max(0, 1 - sp / 430);
      const lat = (s.spin * PHYS.curlAccel * curlFactor) + env.weather.wind * 7 * curlFactor;
      s.vx += (-uy * lat) * h;
      s.vy += (ux * lat) * h;
      // Friction: weather-scaled, cut hard while sweeping this stone.
      let fric = PHYS.baseFriction * env.weather.frictionMul;
      if (env.sweeping && env.sweepStone === s) fric *= (1 - (1 - PHYS.sweepFrictionMul) * env.sweepPower);
      const nsp = Math.max(0, sp - fric * h);
      const cur = stoneSpeed(s) || 1;
      s.vx *= nsp / cur; s.vy *= nsp / cur;
      s.x += s.vx * h; s.y += s.vy * h;
      if (nsp <= PHYS.stopSpeed && sp < 26) { s.vx = 0; s.vy = 0; s.moving = false; }
      // Side boards / back line: stones leaving play are removed.
      if (s.x < SHEET.left - 22 || s.x > SHEET.right + 22 || s.y < SHEET.top - 26 || s.y > SHEET.bottom + 26) {
        s.removed = true; s.moving = false; s.vx = 0; s.vy = 0;
      }
    }
    // Collisions: equal mass, exchange normal velocity components.
    for (let i = 0; i < stones.length; i++) {
      const a = stones[i]; if (a.removed) continue;
      for (let j = i + 1; j < stones.length; j++) {
        const b = stones[j]; if (b.removed) continue;
        const dx = b.x - a.x, dy = b.y - a.y;
        const d2 = dx * dx + dy * dy, min = SHEET.stoneR * 2;
        if (d2 >= min * min || d2 === 0) continue;
        const d = Math.sqrt(d2), nx = dx / d, ny = dy / d;
        const overlap = (min - d) / 2;
        a.x -= nx * overlap; a.y -= ny * overlap;
        b.x += nx * overlap; b.y += ny * overlap;
        const avn = a.vx * nx + a.vy * ny, bvn = b.vx * nx + b.vy * ny;
        const rel = avn - bvn;
        if (rel <= 0) continue;
        const e = PHYS.restitution;
        const aNew = (avn * (1 - e) + bvn * (1 + e)) / 2;
        const bNew = (bvn * (1 - e) + avn * (1 + e)) / 2;
        a.vx += (aNew - avn) * nx; a.vy += (aNew - avn) * ny;
        b.vx += (bNew - bvn) * nx; b.vy += (bNew - bvn) * ny;
        // Tangential spin transfer: a glancing hit spins both stones.
        const tx = -ny, ty = nx;
        const tang = (a.vx - b.vx) * tx + (a.vy - b.vy) * ty;
        a.spin = clampSpin(a.spin + tang * 0.004);
        b.spin = clampSpin(b.spin - tang * 0.004);
        if (stoneSpeed(a) > PHYS.stopSpeed) a.moving = true;
        if (stoneSpeed(b) > PHYS.stopSpeed) b.moving = true;
        if (env.onCollide) env.onCollide(a, b, rel);
      }
    }
  }
  for (const s of stones) {
    if (s.moving && !s.removed) {
      s.trail.push({ x: s.x, y: s.y });
      if (s.trail.length > 220) s.trail.shift();
      if (env.sweeping && env.sweepStone === s) {
        s.brush.push({ x: s.x, y: s.y - 20, life: 1 });
        if (s.brush.length > 90) s.brush.shift();
      }
    }
    for (const p of s.brush) p.life -= dt * 0.55;
    s.brush = s.brush.filter(p => p.life > 0);
  }
}
function clampSpin(v) { return Math.max(-1.6, Math.min(1.6, v)); }
function anyMoving(stones) { return stones.some(s => s.moving && !s.removed); }

/* Hog-line rule: a delivered stone that stops short of the far hog line
   without touching another stone is removed. */
function hogViolation(stone, touched) {
  return stone.delivered && !touched && stone.y > SHEET.hogFarY && !stone.removed;
}

/* End scoring: the team owning the closest stone scores one per stone closer
   than the rival's best. Returns {team, points, counting:[ids]}. */
function scoreEnd(stones) {
  const live = stones.filter(s => inPlay(s) && inHouse(s))
    .sort((a, b) => distToButton(a) - distToButton(b));
  if (!live.length) return { team: null, points: 0, counting: [] };
  const team = live[0].team;
  const counting = [];
  for (const s of live) {
    if (s.team !== team) break;
    counting.push(s.id);
  }
  return { team, points: counting.length, counting };
}

/* Predict where a draw-weight stone finishes, for the aim guide dots.
   Integrates the same friction/curl model without collisions. */
function predictPath(x, y, vx, vy, spin, weather) {
  const pts = []; let px = x, py = y, pvx = vx, pvy = vy;
  const h = 1 / 60;
  for (let i = 0; i < 60 * 14; i++) {
    const sp = Math.hypot(pvx, pvy);
    if (sp < 8) break;
    const ux = pvx / sp, uy = pvy / sp;
    const curlFactor = Math.max(0, 1 - sp / 430);
    const lat = spin * PHYS.curlAccel * curlFactor + weather.wind * 7 * curlFactor;
    pvx += (-uy * lat) * h; pvy += (ux * lat) * h;
    const fric = PHYS.baseFriction * weather.frictionMul;
    const nsp = Math.max(0, sp - fric * h), cur = Math.hypot(pvx, pvy) || 1;
    pvx *= nsp / cur; pvy *= nsp / cur;
    px += pvx * h; py += pvy * h;
    if (i % 7 === 0) pts.push({ x: px, y: py });
    if (px < SHEET.left || px > SHEET.right || py < SHEET.top) break;
  }
  pts.push({ x: px, y: py });
  return pts;
}

/* AI shot planner: pick a shot type from the rival's style, then solve
   direction/power for the target with the rival's error sigmas applied.
   Returns {shot, angle, power(0..1), spin, target:{x,y}}. */
function planAiShot(rival, stones, aiTeam, rng) {
  const foes = stones.filter(s => s.team !== aiTeam && inPlay(s));
  const friends = stones.filter(s => s.team === aiTeam && inPlay(s));
  const foeInHouse = foes.filter(inHouse).sort((a, b) => distToButton(a) - distToButton(b));
  const weights = { ...rival.style };
  if (!foeInHouse.length) { weights.takeout = 0; weights.freeze = 0; weights.split = 0; }
  if (!friends.some(s => !inHouse(s) && s.y > SHEET.buttonY + 90)) weights.raise = 0;
  if (foeInHouse.length && distToButton(foeInHouse[0]) < 40) { weights.draw += 2; weights.freeze += 2; }
  let total = 0; for (const k in weights) total += weights[k];
  let roll = rng() * total, shotId = 'draw';
  for (const k in weights) { roll -= weights[k]; if (roll <= 0) { shotId = k; break; } }
  const shot = SHOT_TYPES.find(s => s.id === shotId);
  let target = { x: SHEET.buttonX, y: SHEET.buttonY };
  let travel = 0; // desired stopping distance past target for hit shots
  if (shotId === 'guard') target = { x: SHEET.buttonX + (rng() - 0.5) * 70, y: SHEET.buttonY + 205 };
  else if ((shotId === 'takeout' || shotId === 'split') && foeInHouse.length) { target = { x: foeInHouse[0].x, y: foeInHouse[0].y }; travel = shotId === 'takeout' ? 150 : 70; }
  else if (shotId === 'freeze' && foeInHouse.length) target = { x: foeInHouse[0].x, y: foeInHouse[0].y + SHEET.stoneR * 2 + 2 };
  else if (shotId === 'raise') {
    const g = friends.filter(s => !inHouse(s)).sort((a, b) => a.y - b.y)[0];
    if (g) { target = { x: g.x, y: g.y }; travel = 60; }
  } else if (shotId === 'draw' && foeInHouse.length) {
    target = { x: SHEET.buttonX + (rng() - 0.5) * 46, y: SHEET.buttonY + (rng() - 0.5) * 40 };
  }
  const sx = SHEET.buttonX, sy = SHEET.hackY;
  const dist = Math.hypot(target.x - sx, target.y - sy) + travel;
  // v^2 = 2*a*d for constant friction; add a little for curl losses.
  const speed = Math.sqrt(2 * PHYS.baseFriction * dist) * 1.015;
  const spin = (rng() < 0.5 ? -1 : 1) * (0.55 + rng() * 0.5);
  // Aim off to compensate curl: offset target opposite the bend.
  const bend = spin * 34;
  const aimX = target.x - bend + gauss(rng) * rival.aimError;
  const angle = Math.atan2(aimX - sx, -(target.y - sy));
  const power = Math.min(1, Math.max(0.12, (speed / PHYS.maxPowerSpeed) * (1 + gauss(rng) * rival.powerError)));
  return { shot, angle, power, spin, target };
}
