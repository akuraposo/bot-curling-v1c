'use strict';
/* Ember & Ice Bonspiel — game state, turn flow, input, drills, achievements.
   Turn order follows the hammer: the non-hammer team throws first each end,
   teams alternate until both are out of stones, then the end is scored.
   Mixed Doubles starts each end with pre-placed stones; Blitz runs a shot
   clock. Drills are single-stone challenges graded 0–3 stars. */

const params = new URLSearchParams(location.search);
const seedParam = parseInt(params.get('seed') || '20261229', 10);
let rng = mulberry32(seedParam);
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const store = {
  load(key, fallback) {
    try { const v = localStorage.getItem('ember-ice-' + key); return v ? JSON.parse(v) : fallback; }
    catch (e) { return fallback; }
  },
  save(key, value) { try { localStorage.setItem('ember-ice-' + key, JSON.stringify(value)); } catch (e) { /* private mode */ } }
};

const G = {
  screen: 'play', time: 0,
  modeIdx: 0, rivalIdx: 0, end: 1, hammer: 'ember',
  score: { ember: 0, cyan: 0 }, endScores: [],
  stones: [], turn: 'ember', thrown: { ember: 0, cyan: 0 },
  phase: 'aim', shotIdx: 0, curl: 0.7,
  aim: { angle: 0, power: 0.58 },
  sweep: { combo: 0, best: store.load('bestCombo', 0), needle: 0, call: '', callT: -9, lastTap: -9 },
  weather: FESTIVAL_WEATHER[0],
  message: 'Drag from the hack to aim — release to deliver!',
  banner: '', bannerSub: '', bannerUntil: 0,
  drillIdx: 0, drillStars: store.load('drillStars', {}),
  achievements: store.load('achievements', []), lastAchievement: '',
  leaderboard: store.load('leaderboard', []),
  shotClock: 0, countingIds: [], lastEndResult: null,
  activeStone: null, touchedThisShot: false, removedThisShot: 0,
  aiTimer: 0, endTimer: 0, drillActive: false, drillSnapshot: null,
  dragStart: null, matchOver: false,
  totalStars() { return Object.values(this.drillStars).reduce((a, b) => a + b, 0); }
};

function mode() { return BONSPIEL_MODES[G.modeIdx]; }
function rival() { return FESTIVAL_RIVALS[G.rivalIdx]; }
function setBanner(main, sub, seconds) {
  G.banner = main; G.bannerSub = sub || ''; G.bannerUntil = G.time + (seconds || 2.4);
}
function unlock(id) {
  if (G.achievements.includes(id)) return;
  G.achievements.push(id); store.save('achievements', G.achievements);
  const a = ACHIEVEMENTS.find(x => x.id === id);
  G.lastAchievement = a.name + ' — ' + a.desc;
  BonfireAudio.achievement();
  if (G.totalStars() > 0 && CHALLENGE_DRILLS.every(d => (G.drillStars[d.id] || 0) > 0)) unlock('a15');
}

function newMatch(keepMessage) {
  G.end = 1; G.hammer = 'ember';
  G.score = { ember: 0, cyan: 0 }; G.endScores = [];
  G.matchOver = false; G.drillActive = false;
  startEnd();
  if (!keepMessage) G.message = mode().name + ' vs ' + rival().name + ' — you throw ' +
    (G.turn === 'ember' ? 'first' : 'second') + '. Drag & release!';
}
function startEnd() {
  G.stones = []; G.thrown = { ember: 0, cyan: 0 };
  G.countingIds = []; G.lastEndResult = null; G.activeStone = null;
  G.weather = FESTIVAL_WEATHER[Math.floor(rng() * FESTIVAL_WEATHER.length)];
  for (const pre of mode().prePlaced) {
    const s = makeStone(pre.team, SHEET.buttonX + pre.x, SHEET.buttonY + pre.y);
    s.delivered = true; G.stones.push(s);
  }
  G.turn = G.hammer === 'ember' ? 'cyan' : 'ember';
  G.phase = 'aim'; G.shotClock = mode().shotClock || 0;
  resetAim();
  if (G.turn === 'cyan') { G.phase = 'aiWait'; G.aiTimer = 1.1; }
}
function resetAim() {
  const shot = SHOT_TYPES[G.shotIdx];
  G.aim.angle = 0;
  G.aim.power = (shot.powerBand[0] + shot.powerBand[1]) / 2;
  G.curl = shot.curlBias ? 0.9 : 0.7;
}
function stonesLeft(team) { return mode().stonesPerTeam - G.thrown[team]; }

function deliver(team, angle, power, spin) {
  const s = makeStone(team, SHEET.buttonX, SHEET.hackY);
  const speed = Math.max(90, power * PHYS.maxPowerSpeed);
  s.vx = Math.sin(angle) * speed; s.vy = -Math.cos(angle) * speed;
  s.spin = spin; s.moving = true; s.delivered = true; s.bornAt = G.time;
  G.stones.push(s); G.activeStone = s;
  G.touchedThisShot = false; G.removedThisShot = 0;
  G.sweep.combo = 0; G.sweep.needle = 0;
  G.phase = 'slide';
  BonfireAudio.deliver();
  if (team === 'ember') unlock('a01');
  return s;
}
function aiDeliver() {
  const plan = planAiShot(rival(), G.stones, 'cyan', rng);
  G.thrown.cyan++;
  G.message = rival().name + ' plays a ' + plan.shot.name + '…';
  deliver('cyan', plan.angle, plan.power, plan.spin);
}
function playerDeliver() {
  G.thrown.ember++;
  const shot = SHOT_TYPES[G.shotIdx];
  G.message = 'Your ' + shot.name + ' is away — sweep with clicks / S!';
  deliver('ember', G.aim.angle, G.aim.power, G.curl);
}

/* Sweep timing: the needle sweeps sinusoidally; tapping near centre is
   PERFECT (combo++, strong friction cut), near the green is GOOD, else MISS
   breaks the combo. Sweep power decays between taps. */
let sweepPower = 0;
function sweepTap() {
  if (G.phase !== 'slide' || G.turn !== 'ember' || !G.activeStone || !G.activeStone.moving) return;
  const pos = (Math.sin(G.sweep.needle) + 1) / 2; // 0..1, centre 0.5
  const off = Math.abs(pos - 0.5);
  if (off <= 0.06) {
    G.sweep.combo++; sweepPower = 1;
    G.sweep.best = Math.max(G.sweep.best, G.sweep.combo);
    store.save('bestCombo', G.sweep.best);
    G.sweep.call = SWEEP_CREW_CALLS[G.sweep.combo % SWEEP_CREW_CALLS.length];
    G.sweep.callT = G.time;
    BonfireAudio.sweepPerfect(G.sweep.combo); BonfireAudio.crewCall();
    unlock('a08');
    if (G.sweep.combo >= 5) unlock('a09');
    if (G.sweep.combo >= 10) unlock('a10');
    G.message = 'PERFECT sweep! Combo ×' + G.sweep.combo;
  } else if (off <= 0.16) {
    sweepPower = Math.max(sweepPower, 0.62);
    BonfireAudio.sweepPerfect(0);
    G.message = 'Good sweep — stone carries.';
  } else {
    G.sweep.combo = 0; sweepPower = Math.max(sweepPower, 0.25);
    BonfireAudio.sweepMiss();
    G.message = 'Mistimed sweep — combo lost.';
  }
  G.sweep.lastTap = G.time;
}

function onCollide(a, b, impact) {
  BonfireAudio.collide(impact);
  if (G.activeStone && (a === G.activeStone || b === G.activeStone)) G.touchedThisShot = true;
  const other = a === G.activeStone ? b : b === G.activeStone ? a : null;
  if (other && G.turn === 'ember' && other.team === 'cyan') G.foeHitThisShot = true;
}

function finishShot() {
  const s = G.activeStone;
  BonfireAudio.stopRumble();
  if (s && hogViolation(s, G.touchedThisShot)) {
    s.removed = true;
    G.message = (G.turn === 'ember' ? 'Your stone' : rival().name + "'s stone") +
      ' stopped short of the hog line — removed!';
  }
  if (G.turn === 'ember' && s && !s.removed) gradePlayerShot(s);
  G.activeStone = null; sweepPower = 0;
  if (G.drillActive) return finishDrill(s);
  const other = G.turn === 'ember' ? 'cyan' : 'ember';
  if (stonesLeft('ember') <= 0 && stonesLeft('cyan') <= 0) return finishEnd();
  G.turn = stonesLeft(other) > 0 ? other : G.turn;
  G.phase = 'aim'; G.shotClock = mode().shotClock || 0; resetAim();
  if (G.turn === 'cyan') { G.phase = 'aiWait'; G.aiTimer = 1.0; G.message = rival().taunt; }
  else G.message = 'Your stone — ' + stonesLeft('ember') + ' left this end. Drag & release!';
}
function gradePlayerShot(s) {
  const shot = SHOT_TYPES[G.shotIdx].id;
  if (inHouse(s) && distToButton(s) <= SHEET.buttonR + 6) unlock('a02');
  const foesOut = G.stones.filter(x => x.team === 'cyan' && x.removed).length;
  if (shot === 'takeout' && G.foeHitThisShot && inHouse(s)) unlock('a03');
  if (foesOut >= 2 && G.foeHitThisShot) unlock('a04');
  if (shot === 'freeze') {
    const near = G.stones.some(x => x.team === 'cyan' && inPlay(x) &&
      Math.hypot(x.x - s.x, x.y - s.y) < SHEET.stoneR * 2 + 7);
    if (near) unlock('a05');
  }
  if (shot === 'raise' && G.stones.some(x => x.team === 'ember' && x !== s && inHouse(x))) unlock('a06');
  if (shot === 'split' && inHouse(s) && G.touchedThisShot) unlock('a07');
  G.foeHitThisShot = false;
}
function finishEnd() {
  const result = scoreEnd(G.stones);
  G.lastEndResult = result; G.countingIds = result.counting;
  G.endScores[G.end - 1] = result;
  if (result.team) {
    G.score[result.team] += result.points;
    if (result.team === 'ember') {
      BonfireAudio.score(result.points);
      if (result.points >= 3) unlock('a13');
      if (G.hammer === 'ember' && G.end === mode().ends) unlock('a11');
    } else BonfireAudio.concede();
    G.hammer = result.team === 'ember' ? 'cyan' : 'ember';
    setBanner((result.team === 'ember' ? 'EMBER' : 'CYAN') + ' SCORES ' + result.points,
      'End ' + G.end + ' · hammer to ' + G.hammer.toUpperCase(), 3.2);
  } else {
    unlock('a12');
    setBanner('BLANK END', 'No score — ' + G.hammer.toUpperCase() + ' keeps the hammer', 3.2);
  }
  G.phase = 'endDone'; G.endTimer = 3.4;
  G.message = 'End ' + G.end + ' done. Score ' + G.score.ember + ' – ' + G.score.cyan + '.';
}
function nextEndOrMatch() {
  if (G.end >= mode().ends) {
    G.matchOver = true; G.phase = 'matchDone'; G.screen = 'score';
    if (G.score.ember > G.score.cyan) {
      unlock('a16');
      setBanner('🏆 BONSPIEL WINNER!', 'Ember ' + G.score.ember + ' – ' + G.score.cyan + ' Cyan · R for a rematch', 6);
    } else if (G.score.ember === G.score.cyan) {
      setBanner('TIED BONSPIEL', G.score.ember + ' – ' + G.score.cyan + ' · R for a rematch', 6);
    } else {
      setBanner(rival().name + ' WINS', 'Ember ' + G.score.ember + ' – ' + G.score.cyan + ' Cyan · R for a rematch', 6);
    }
    G.message = 'Match over — R rematch, M mode, N rival, D drills.';
    return;
  }
  G.end++; startEnd();
  setBanner('END ' + G.end + ' · ' + G.weather.name, G.weather.note + ' · hammer ' + G.hammer.toUpperCase(), 2.2);
  G.message = G.turn === 'ember' ? 'Your stone first this end.' : rival().name + ' throws first.';
}

/* ---- Drills ---- */
function startDrill(idx) {
  const d = CHALLENGE_DRILLS[idx];
  G.drillActive = true; G.screen = 'play'; G.rivalIdx = d.rival;
  G.stones = d.setup.map(p => {
    const s = makeStone(p.team, SHEET.buttonX + p.x, SHEET.buttonY + p.y);
    s.delivered = true; return s;
  });
  G.thrown = { ember: 0, cyan: 0 }; G.turn = 'ember'; G.hammer = 'ember';
  G.shotIdx = SHOT_TYPES.findIndex(s => s.id === d.shot);
  G.weather = FESTIVAL_WEATHER[0]; G.countingIds = [];
  G.phase = 'aim'; resetAim();
  setBanner('DRILL: ' + d.name.toUpperCase(), d.brief, 3.4);
  G.message = 'Drill ' + (idx + 1) + '/12 — one stone, ' + SHOT_TYPES[G.shotIdx].name + '. Drag & release!';
}
function gradeDrill(d, s) {
  if (!s || s.removed) return 0;
  const [s1, s2, s3] = d.goal.stars;
  if (d.goal.type === 'inHouse') {
    if (!inHouse(s)) return 0;
    const dist = distToButton(s);
    return dist <= s3 ? 3 : dist <= s2 ? 2 : dist <= s1 ? 1 : 0;
  }
  if (d.goal.type === 'guardZone') {
    const idealY = SHEET.buttonY + 205;
    const err = Math.hypot(s.x - SHEET.buttonX, (s.y - idealY) * 0.8);
    if (s.y < SHEET.buttonY + 110) return 0;
    return err <= s3 ? 3 : err <= s2 ? 2 : err <= s1 ? 1 : 0;
  }
  if (d.goal.type === 'remove') {
    const out = G.stones.filter(x => x.team === 'cyan' && (x.removed || !inHouse(x))).length;
    const total = d.setup.filter(p => p.team === 'cyan').length;
    if (out === 0) return 0;
    if (out >= total && inHouse(s)) return 3;
    if (out >= total || (out >= 1 && inHouse(s))) return 2;
    return 1;
  }
  if (d.goal.type === 'freeze') {
    const target = G.stones.find(x => x.team === 'cyan');
    if (!target || target.removed) return 0;
    const gap = Math.hypot(target.x - s.x, target.y - s.y);
    return gap <= s3 ? 3 : gap <= s2 ? 2 : gap <= s1 ? 1 : 0;
  }
  if (d.goal.type === 'raiseIn') {
    const raised = G.stones.filter(x => x.team === 'ember' && x !== s && inHouse(x))
      .sort((a, b) => distToButton(a) - distToButton(b))[0];
    if (!raised) return inHouse(s) ? 1 : 0;
    const dist = distToButton(raised);
    return dist <= s3 ? 3 : dist <= s2 ? 2 : 1;
  }
  return 0;
}
function finishDrill(s) {
  const d = CHALLENGE_DRILLS[G.drillIdx];
  const stars = gradeDrill(d, s);
  const prev = G.drillStars[d.id] || 0;
  if (stars > prev) { G.drillStars[d.id] = stars; store.save('drillStars', G.drillStars); }
  if (stars === 3) unlock('a14');
  if (CHALLENGE_DRILLS.every(x => (G.drillStars[x.id] || 0) > 0)) unlock('a15');
  const points = stars * 100 + Math.max(0, 120 - Math.round(s && !s.removed ? distToButton(s) : 120));
  G.leaderboard.push({ name: d.name, stars, points });
  G.leaderboard.sort((a, b) => b.points - a.points);
  G.leaderboard = G.leaderboard.slice(0, 10);
  store.save('leaderboard', G.leaderboard);
  setBanner('★'.repeat(stars) + '☆'.repeat(3 - stars) + '  ' + d.name.toUpperCase(),
    stars ? points + ' pts · Enter = retry · D = drill list' : 'No stars — Enter = retry · D = drill list', 4);
  G.message = 'Drill done: ' + stars + '/3 stars (' + points + ' pts). Enter retry, D list, R match.';
  G.phase = 'drillDone'; G.drillActive = false;
  if (stars > 0) BonfireAudio.score(stars);
}

/* ---- Input ---- */
function canvasPos(evt) {
  const r = canvas.getBoundingClientRect();
  return { x: (evt.clientX - r.left) * 1280 / r.width, y: (evt.clientY - r.top) * 800 / r.height };
}
canvas.addEventListener('pointerdown', evt => {
  BonfireAudio.unlock();
  const p = canvasPos(evt);
  if (G.screen === 'help') { G.screen = 'play'; return; }
  if (G.phase === 'slide') { sweepTap(); return; }
  if (G.phase === 'aim' && G.turn === 'ember' && G.screen === 'play') {
    G.dragStart = p; G.phase = 'drag';
  }
});
canvas.addEventListener('pointermove', evt => {
  if (G.phase !== 'drag' || !G.dragStart) return;
  const p = canvasPos(evt);
  // Drag back from the hack like a slingshot: aim opposite the pull.
  const dx = SHEET.buttonX - p.x, dy = SHEET.hackY - p.y;
  const pull = Math.hypot(p.x - SHEET.buttonX, p.y - SHEET.hackY);
  G.aim.angle = Math.atan2(-dx, Math.abs(dy) + 40) * 0.55 + Math.atan2(p.x - SHEET.buttonX, 520);
  G.aim.angle = Math.max(-0.32, Math.min(0.32, Math.atan2(p.x - SHEET.buttonX, 560)));
  G.aim.power = Math.max(0.08, Math.min(1, pull / 430));
});
canvas.addEventListener('pointerup', () => {
  if (G.phase === 'drag') { G.phase = 'aim'; G.dragStart = null; playerDeliver(); }
});
window.addEventListener('keydown', evt => {
  const k = evt.key.toLowerCase();
  BonfireAudio.unlock();
  if (k >= '1' && k <= '6') { G.shotIdx = Number(k) - 1; resetAim(); G.message = SHOT_TYPES[G.shotIdx].name + ' — ' + SHOT_TYPES[G.shotIdx].hint; }
  else if (k === 'q' || k === 'a') { G.curl = Math.max(-1.4, G.curl - 0.35); G.message = 'Curl ' + G.curl.toFixed(1) + ' (bends left)'; }
  else if (k === 'e') { G.curl = Math.min(1.4, G.curl + 0.35); G.message = 'Curl ' + G.curl.toFixed(1) + ' (bends right)'; }
  else if (k === 's' || k === ' ') { if (G.phase === 'slide') sweepTap(); else if (k === ' ' && G.phase === 'aim' && G.turn === 'ember') playerDeliver(); evt.preventDefault(); }
  else if (k === 'm') { G.modeIdx = (G.modeIdx + 1) % BONSPIEL_MODES.length; newMatch(); setBanner(mode().name, mode().blurb, 2.2); }
  else if (k === 'n') { G.rivalIdx = (G.rivalIdx + 1) % FESTIVAL_RIVALS.length; newMatch(); setBanner(rival().name, rival().title + ' · ' + rival().taunt, 2.6); }
  else if (k === 'd') { G.screen = G.screen === 'drills' ? 'play' : 'drills'; BonfireAudio.uiClick(); }
  else if (k === 'h') { G.screen = G.screen === 'help' ? 'play' : 'help'; }
  else if (k === 'r') { G.screen = 'play'; newMatch(); setBanner('NEW MATCH', mode().name + ' vs ' + rival().name, 2); }
  else if (k === 'v') { G.message = BonfireAudio.toggleMute() ? 'Sound off' : 'Sound on'; }
  else if (k === 'arrowdown' && G.screen === 'drills') { G.drillIdx = (G.drillIdx + 1) % 12; evt.preventDefault(); }
  else if (k === 'arrowup' && G.screen === 'drills') { G.drillIdx = (G.drillIdx + 11) % 12; evt.preventDefault(); }
  else if (k === 'enter') {
    if (G.screen === 'drills' || G.phase === 'drillDone') startDrill(G.drillIdx);
  }
  else if (k === 'arrowleft') { G.aim.angle = Math.max(-0.32, G.aim.angle - 0.012); }
  else if (k === 'arrowright') { G.aim.angle = Math.min(0.32, G.aim.angle + 0.012); }
  else if (k === 'arrowup' && G.screen !== 'drills') { G.aim.power = Math.min(1, G.aim.power + 0.02); }
  else if (k === 'arrowdown' && G.screen !== 'drills') { G.aim.power = Math.max(0.08, G.aim.power - 0.02); }
});

/* ---- Main loop ---- */
let lastTs = 0;
function frame(ts) {
  const dt = Math.min(0.05, (ts - lastTs) / 1000 || 0.016);
  lastTs = ts; G.time += dt;
  update(dt);
  renderBonspiel(ctx, G);
  requestAnimationFrame(frame);
}
function update(dt) {
  if (G.banner && G.time > G.bannerUntil) G.banner = '';
  G.sweep.needle += dt * 5.2;
  sweepPower = Math.max(0, sweepPower - dt * 0.55);
  if (G.phase === 'slide') {
    const aiSweep = G.turn === 'cyan' && G.activeStone && G.activeStone.moving &&
      stoneSpeed(G.activeStone) < 300;
    stepPhysics(G.stones, dt, {
      weather: G.weather,
      sweeping: (G.turn === 'ember' && sweepPower > 0.03) || aiSweep,
      sweepStone: G.activeStone,
      sweepPower: G.turn === 'ember' ? sweepPower : rival().sweepSkill,
      onCollide
    });
    const fastest = Math.max(0, ...G.stones.map(s => s.removed ? 0 : stoneSpeed(s)));
    BonfireAudio.setRumble(fastest);
    if (!anyMoving(G.stones)) finishShot();
  } else if (G.phase === 'aiWait') {
    G.aiTimer -= dt;
    if (G.aiTimer <= 0) aiDeliver();
  } else if (G.phase === 'endDone') {
    G.endTimer -= dt;
    if (G.endTimer <= 0) nextEndOrMatch();
  } else if (G.phase === 'aim' && mode().shotClock && G.turn === 'ember' && !G.drillActive) {
    G.shotClock -= dt;
    if (G.shotClock <= 0) { G.message = 'Shot clock! The crowd delivers for you.'; playerDeliver(); }
  }
  // Decay brush trails even when stones rest (screenshot scenes rely on it).
  for (const s of G.stones) {
    for (const p of s.brush) p.life -= dt * 0.12;
    s.brush = s.brush.filter(p => p.life > 0);
  }
}

/* ---- Deterministic screenshot scenes (?shot=1..4&seed=N) ---- */
function placeStone(team, x, y, withTrail, withBrush) {
  const s = makeStone(team, x, y); s.delivered = true;
  if (withTrail) {
    for (let i = 0; i <= 26; i++) {
      const t = i / 26;
      s.trail.push({ x: SHEET.buttonX + (x - SHEET.buttonX) * t + Math.sin(t * 2.4) * 16 * (1 - t),
                     y: SHEET.hackY + (y - SHEET.hackY) * t });
    }
  }
  if (withBrush) {
    for (let i = 0; i < 26; i++) {
      s.brush.push({ x: x + Math.sin(i * 0.9) * 9, y: y + 24 + i * 9, life: 1 - i / 34 });
    }
  }
  G.stones.push(s); return s;
}
function setupShotScene(n) {
  rng = mulberry32(seedParam + n * 7919);
  G.modeIdx = 0; G.rivalIdx = 5; G.end = 6; G.hammer = 'ember';
  G.score = { ember: 4, cyan: 3 };
  G.endScores = [
    { team: 'ember', points: 2 }, { team: 'cyan', points: 1 }, { team: 'ember', points: 1 },
    { team: 'cyan', points: 2 }, { team: 'ember', points: 1 }
  ];
  G.weather = FESTIVAL_WEATHER[2]; // snowfall
  G.thrown = { ember: 5, cyan: 5 };
  G.achievements = ACHIEVEMENTS.slice(0, 9).map(a => a.id);
  G.lastAchievement = 'Combo x5 — Chain five perfect sweeps';
  G.drillStars = { d01: 3, d02: 2, d03: 3, d04: 1, d05: 2, d06: 2, d07: 1, d08: 3, d09: 2, d10: 1, d11: 2, d12: 0 };
  G.leaderboard = [
    { name: 'Open Takeout', stars: 3, points: 402 }, { name: 'First Draw', stars: 3, points: 388 },
    { name: 'Double Trouble', stars: 3, points: 371 }, { name: 'Raise the Guard', stars: 2, points: 244 },
    { name: 'Split the Pair', stars: 2, points: 231 }
  ];
  G.stones = []; G.countingIds = [];
  const B = SHEET.buttonX, H = SHEET.buttonY;
  if (n === 1) {
    G.screen = 'play'; G.phase = 'aim'; G.turn = 'ember'; G.shotIdx = 0;
    G.aim = { angle: 0.02, power: 0.60 }; G.curl = 0.8;
    placeStone('cyan', B + 26, H - 30);
    placeStone('ember', B - 44, H + 38);
    placeStone('cyan', B - 78, H - 66);
    placeStone('ember', B + 88, H + 66);
    placeStone('cyan', B + 96, H + 118);
    const hero = placeStone('ember', B - 16, H + 176, true, true);
    G.countingIds = [];
    G.message = 'END 6 · hammer EMBER · drag & release, then sweep the combo!';
    setBanner('', '', 0); G.banner = '';
    void hero;
  } else if (n === 2) {
    G.screen = 'play'; G.phase = 'slide'; G.turn = 'ember'; G.shotIdx = 2;
    G.sweep.combo = 7; G.sweep.best = 9; G.sweep.needle = 0; // sin=0 -> needle centred in perfect window
    G.sweep.call = 'HURRY HARD!'; G.sweep.callT = 0; G.time = 0.2;
    placeStone('cyan', B + 18, H - 14);
    placeStone('cyan', B - 62, H + 52);
    placeStone('ember', B + 74, H + 84);
    const hero = placeStone('ember', B - 20, H + 238, true, true);
    hero.moving = false; G.activeStone = hero;
    G.message = 'TAKEOUT away — perfect-window sweep combo ×7!';
    G.banner = '';
  } else if (n === 3) {
    G.screen = 'drills'; G.phase = 'aim'; G.turn = 'ember'; G.drillIdx = 9; G.shotIdx = 0;
    G.aim = { angle: -0.01, power: 0.58 }; G.curl = 0.7;
    placeStone('cyan', B - 44, H + 118); // port guards
    placeStone('cyan', B + 44, H + 118);
    placeStone('cyan', B, H + 12);
    placeStone('ember', B - 70, H + 70);
    placeStone('ember', B + 30, H + 210, true, true);
    G.message = '12 star drills · 3 modes · Enter to play Through the Port';
    G.banner = '';
  } else {
    G.screen = 'score'; G.phase = 'aim'; G.turn = 'ember'; G.shotIdx = 3;
    G.aim = { angle: 0.015, power: 0.55 }; G.curl = -0.7;
    const c1 = placeStone('ember', B + 14, H - 10);
    const c2 = placeStone('ember', B - 52, H + 44);
    placeStone('cyan', B + 70, H - 58);
    placeStone('cyan', B - 96, H - 20);
    placeStone('ember', B + 4, H + 202, true, true);
    G.countingIds = [c1.id, c2.id];
    G.message = 'EMBER scores 2 · 6 rivals · 16 achievements · hammer stays ember';
    G.banner = '';
  }
  renderBonspiel(ctx, G);
}

/* ---- Headless autotest (?autotest=1): throw + sweep + AI + scoring ---- */
function runAutotest() {
  const log = [];
  try {
    rng = mulberry32(424242);
    G.modeIdx = 0; G.rivalIdx = 0; newMatch(true);
    G.weather = FESTIVAL_WEATHER[0];
    // Player draw with sweep taps.
    G.shotIdx = 0; G.aim = { angle: 0.01, power: 0.60 }; G.curl = 0.8; G.turn = 'ember';
    playerDeliver();
    let steps = 0;
    while (G.phase === 'slide' && steps++ < 60 * 30) {
      G.time += 1 / 60; G.sweep.needle += (1 / 60) * 5.2;
      if (steps % 18 === 0) { G.sweep.needle = Math.PI / 2; sweepTap(); }
      update(1 / 60);
    }
    log.push('player stone stopped, phase=' + G.phase + ' comboBest=' + G.sweep.best);
    // AI replies until end completes (fast-forward timers).
    steps = 0;
    while (G.phase !== 'endDone' && steps++ < 60 * 240) {
      G.time += 1 / 60;
      if (G.phase === 'aiWait') G.aiTimer = 0;
      if (G.phase === 'aim' && G.turn === 'ember') { G.aim = { angle: 0, power: 0.62 }; playerDeliver(); }
      update(1 / 60);
    }
    log.push('end done phase=' + G.phase + ' score=' + G.score.ember + '-' + G.score.cyan +
      ' result=' + JSON.stringify(G.lastEndResult));
    // Drill grading sanity.
    startDrill(0);
    G.aim = { angle: 0, power: 0.60 }; playerDeliver();
    steps = 0;
    while (G.phase === 'slide' && steps++ < 60 * 30) { G.time += 1 / 60; update(1 / 60); }
    log.push('drill phase=' + G.phase + ' stars=' + JSON.stringify(G.drillStars));
    const ok = G.phase === 'drillDone';
    window.__autotest = { ok, log };
    document.title = ok ? 'AUTOTEST PASS' : 'AUTOTEST FAIL';
    G.message = 'AUTOTEST ' + (ok ? 'PASS' : 'FAIL') + ' — ' + log.join(' | ');
    renderBonspiel(ctx, G);
  } catch (err) {
    window.__autotest = { ok: false, log, error: String(err && err.stack || err) };
    document.title = 'AUTOTEST FAIL';
    G.message = 'AUTOTEST FAIL ' + err;
    renderBonspiel(ctx, G);
  }
}

/* ---- Boot ---- */
if (params.get('shot')) {
  setupShotScene(Math.max(1, Math.min(4, parseInt(params.get('shot'), 10) || 1)));
} else if (params.get('autotest')) {
  runAutotest();
} else {
  newMatch();
  requestAnimationFrame(frame);
}
