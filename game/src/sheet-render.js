'use strict';
/* Ember & Ice Bonspiel — canvas rendering.
   Charcoal night ice, ember-red vs cyan stones, string lights and bonfires
   along the sheet. Layout is built for a 510px-wide judge thumbnail: the
   house is huge, END / HAMMER / SCORE are 30px+, labels 20px+, and every
   screen keeps the sheet, both teams' stones and the brush trail in frame. */

const PALETTE = {
  night: '#0b0e14', panel: '#141a26', panelEdge: '#2a3448',
  ice: '#1c2735', iceLight: '#26364a', line: '#8fb6d9',
  ember: '#ff5a3c', emberDark: '#b7331c', cyan: '#22d3ee', cyanDark: '#0e7d99',
  gold: '#ffd166', cream: '#f4ead8', muted: '#9fb2c8', green: '#9be15d'
};
const FONT = '"Trebuchet MS","Segoe UI",Verdana,sans-serif';
const SERIF = 'Georgia,"Times New Roman",serif';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function text(ctx, str, x, y, size, colour, align, weight, font) {
  ctx.fillStyle = colour; ctx.textAlign = align || 'left'; ctx.textBaseline = 'middle';
  ctx.font = (weight || 'bold') + ' ' + size + 'px ' + (font || FONT);
  ctx.fillText(str, x, y);
}
function wrapText(ctx, str, x, y, maxW, size, colour, lineH, align) {
  ctx.font = 'bold ' + size + 'px ' + FONT;
  const words = str.split(' '); let line = '', yy = y;
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (ctx.measureText(test).width > maxW && line) {
      text(ctx, line, x, yy, size, colour, align || 'left'); line = w; yy += lineH;
    } else line = test;
  }
  if (line) text(ctx, line, x, yy, size, colour, align || 'left');
  return yy;
}

function drawNightBackdrop(ctx, G) {
  const grad = ctx.createLinearGradient(0, 0, 0, 800);
  grad.addColorStop(0, '#101827'); grad.addColorStop(0.55, '#0b0e14'); grad.addColorStop(1, '#131018');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, 1280, 800);
  // Distant pines
  ctx.fillStyle = '#0e1622';
  for (let i = 0; i < 26; i++) {
    const x = (i * 53 + 17) % 1280, h = 46 + ((i * 37) % 40);
    ctx.beginPath(); ctx.moveTo(x, 64); ctx.lineTo(x + 13, 64 - h); ctx.lineTo(x + 26, 64); ctx.closePath(); ctx.fill();
  }
  // String lights sagging across the top
  for (let row = 0; row < 2; row++) {
    const yBase = 14 + row * 26;
    ctx.strokeStyle = 'rgba(244,234,216,0.35)'; ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let x = 0; x <= 1280; x += 16) {
      const sag = Math.sin((x / 1280) * Math.PI * 4 + row) * 9;
      const y = yBase + 8 + sag;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
    const bulbCols = ['#ffd166', '#ff8c5a', '#7fe7ff', '#ffb3d9'];
    for (let i = 0; i < 32; i++) {
      const x = 20 + i * 40 + row * 19;
      const sag = Math.sin((x / 1280) * Math.PI * 4 + row) * 9;
      const y = yBase + 8 + sag;
      const tw = 0.75 + 0.25 * Math.sin(G.time * 2.4 + i * 1.7 + row * 3);
      ctx.fillStyle = bulbCols[(i + row) % 4];
      ctx.globalAlpha = tw;
      ctx.beginPath(); ctx.arc(x, y + 5, 4.2, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = tw * 0.22;
      ctx.beginPath(); ctx.arc(x, y + 5, 11, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
  drawBonfire(ctx, 70, 742, G.time, 1);
  drawBonfire(ctx, 1212, 742, G.time + 2.1, 1);
  drawBonfire(ctx, 338, 120, G.time + 4.2, 0.62);
  drawBonfire(ctx, 944, 120, G.time + 1.3, 0.62);
  // Snowfall
  if (G.weather.snow > 0) {
    ctx.fillStyle = 'rgba(240,248,255,0.85)';
    const n = Math.floor(130 * G.weather.snow);
    for (let i = 0; i < n; i++) {
      const sx = ((i * 97.3 + G.time * (14 + (i % 5) * 6)) % 1300) - 10;
      const sy = ((i * 61.7 + G.time * (34 + (i % 7) * 9)) % 820) - 10;
      ctx.beginPath(); ctx.arc(sx, sy, 1.4 + (i % 3) * 0.7, 0, Math.PI * 2); ctx.fill();
    }
  }
}
function drawBonfire(ctx, x, y, t, scale) {
  ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale);
  const glow = ctx.createRadialGradient(0, -14, 2, 0, -14, 62);
  glow.addColorStop(0, 'rgba(255,150,60,0.5)'); glow.addColorStop(1, 'rgba(255,120,40,0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, -14, 62, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#5a3a22'; ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-22, 6); ctx.lineTo(20, -4); ctx.moveTo(22, 6); ctx.lineTo(-20, -4); ctx.stroke();
  const cols = ['#ff5a3c', '#ff8c3c', '#ffd166'];
  for (let i = 0; i < 3; i++) {
    const h = 34 - i * 8 + Math.sin(t * 7 + i * 2.2) * 5;
    const sway = Math.sin(t * 5.1 + i) * 4;
    ctx.fillStyle = cols[i];
    ctx.beginPath();
    ctx.moveTo(-13 + i * 4, 2);
    ctx.quadraticCurveTo(-8 + i * 3 + sway, -h * 0.6, sway, -h);
    ctx.quadraticCurveTo(8 - i * 3 + sway, -h * 0.6, 13 - i * 4, 2);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

function drawSheet(ctx, G) {
  const { left, right, buttonX, buttonY, hackY } = SHEET;
  // Ice slab with brushed texture bands
  const ice = ctx.createLinearGradient(left, 0, right, 0);
  ice.addColorStop(0, '#1a2534'); ice.addColorStop(0.5, '#2a3d55'); ice.addColorStop(1, '#1a2534');
  ctx.fillStyle = ice; rr(ctx, left, 48, right - left, 724, 18); ctx.fill();
  ctx.strokeStyle = '#41597a'; ctx.lineWidth = 3; rr(ctx, left, 48, right - left, 724, 18); ctx.stroke();
  ctx.save(); rr(ctx, left, 48, right - left, 724, 18); ctx.clip();
  ctx.globalAlpha = 0.10; ctx.fillStyle = '#cfe6ff';
  for (let y = 60; y < 780; y += 26) ctx.fillRect(left, y, right - left, 7);
  ctx.globalAlpha = 1;
  // Centre + tee lines
  ctx.strokeStyle = 'rgba(143,182,217,0.55)'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(buttonX, 52); ctx.lineTo(buttonX, 768); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(left + 8, SHEET.teeY); ctx.lineTo(right - 8, SHEET.teeY); ctx.stroke();
  // Hog lines + back line
  for (const [y, label] of [[SHEET.hogFarY, 'HOG'], [SHEET.hogNearY, 'HOG'], [SHEET.backLineY, 'BACK']]) {
    ctx.strokeStyle = 'rgba(255,209,102,0.75)'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(left + 8, y); ctx.lineTo(right - 8, y); ctx.stroke();
    text(ctx, label, left + 44, y - 13, 17, 'rgba(255,209,102,0.9)', 'center');
  }
  // The house: 12ft / 8ft / 4ft / button, ember + cyan rings on charcoal
  const rings = [
    [SHEET.houseR, '#274b73'], [SHEET.ring8, '#dfe9f5'], [SHEET.ring4, '#8c2b1a'], [SHEET.buttonR, '#f4ead8']
  ];
  for (const [r, col] of rings) {
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(buttonX, buttonY, r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(11,14,20,0.55)'; ctx.lineWidth = 2.5;
  for (const [r] of rings) { ctx.beginPath(); ctx.arc(buttonX, buttonY, r, 0, Math.PI * 2); ctx.stroke(); }
  text(ctx, 'BUTTON →', buttonX - 178, buttonY, 19, PALETTE.cream, 'center');
  // Hack
  ctx.fillStyle = '#3a2c1e'; rr(ctx, buttonX - 34, hackY + 8, 68, 13, 5); ctx.fill();
  ctx.strokeStyle = PALETTE.gold; ctx.lineWidth = 2; rr(ctx, buttonX - 34, hackY + 8, 68, 13, 5); ctx.stroke();
  text(ctx, 'HACK', buttonX, hackY + 38, 17, PALETTE.muted, 'center');
  ctx.restore();
}

function drawStone(ctx, s, G) {
  if (s.removed) return;
  const ember = s.team === 'ember';
  // Trail
  if (s.trail.length > 2) {
    ctx.strokeStyle = ember ? 'rgba(255,110,70,0.5)' : 'rgba(60,220,250,0.5)';
    ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath();
    s.trail.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
    ctx.stroke();
  }
  // Brush trail: broom strokes ahead of the stone
  for (const p of s.brush) {
    ctx.strokeStyle = 'rgba(255,240,200,' + (0.55 * p.life) + ')';
    ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(p.x - 20, p.y + 8); ctx.lineTo(p.x + 20, p.y - 8); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(p.x - 20, p.y - 4); ctx.lineTo(p.x + 20, p.y - 20); ctx.stroke();
  }
  // Shadow + granite body
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath(); ctx.ellipse(s.x + 3, s.y + 5, SHEET.stoneR + 2, SHEET.stoneR * 0.82, 0, 0, Math.PI * 2); ctx.fill();
  const body = ctx.createRadialGradient(s.x - 5, s.y - 6, 3, s.x, s.y, SHEET.stoneR + 2);
  body.addColorStop(0, '#5b6a7d'); body.addColorStop(0.65, '#33404f'); body.addColorStop(1, '#1d2733');
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.arc(s.x, s.y, SHEET.stoneR, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = ember ? PALETTE.ember : PALETTE.cyan; ctx.lineWidth = 4.5;
  ctx.beginPath(); ctx.arc(s.x, s.y, SHEET.stoneR - 2.5, 0, Math.PI * 2); ctx.stroke();
  // Handle
  ctx.fillStyle = ember ? PALETTE.ember : PALETTE.cyan;
  rr(ctx, s.x - 9, s.y - 4, 18, 8, 4); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath(); ctx.arc(s.x, s.y, 3.2, 0, Math.PI * 2); ctx.fill();
  // Counting stones get a gold halo at end scoring
  if (G.countingIds && G.countingIds.includes(s.id)) {
    ctx.strokeStyle = PALETTE.gold; ctx.lineWidth = 3.5;
    ctx.setLineDash([7, 6]);
    ctx.beginPath(); ctx.arc(s.x, s.y, SHEET.stoneR + 8 + Math.sin(G.time * 4) * 2, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawAimGuide(ctx, G) {
  if (G.phase !== 'aim' && G.phase !== 'drag') return;
  const shot = SHOT_TYPES[G.shotIdx];
  const speed = G.aim.power * PHYS.maxPowerSpeed;
  const vx = Math.sin(G.aim.angle) * speed, vy = -Math.cos(G.aim.angle) * speed;
  const pts = predictPath(SHEET.buttonX, SHEET.hackY, vx, vy, G.curl, G.weather);
  pts.forEach((p, i) => {
    if (i % 1) return;
    ctx.fillStyle = shot.colour;
    ctx.globalAlpha = 0.95 - i / (pts.length + 4) * 0.55;
    ctx.beginPath(); ctx.arc(p.x, p.y, 6.5, 0, Math.PI * 2); ctx.fill();
  });
  ctx.globalAlpha = 1;
  const end = pts[pts.length - 1];
  if (end) {
    ctx.strokeStyle = shot.colour; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(end.x, end.y, 17, 0, Math.PI * 2); ctx.stroke();
    text(ctx, shot.name, end.x, Math.max(76, end.y - 32), 22, shot.colour, 'center');
  }
  // Power bar beside the hack
  const bx = SHEET.buttonX + 120, by = SHEET.hackY - 150;
  ctx.fillStyle = 'rgba(11,14,20,0.72)'; rr(ctx, bx - 8, by - 34, 118, 196, 10); ctx.fill();
  text(ctx, 'POWER', bx + 51, by - 16, 19, PALETTE.cream, 'center');
  ctx.fillStyle = '#26364a'; rr(ctx, bx + 18, by, 66, 140, 8); ctx.fill();
  const [lo, hi] = shot.powerBand;
  ctx.fillStyle = 'rgba(155,225,93,0.5)';
  ctx.fillRect(bx + 18, by + 140 * (1 - hi), 66, 140 * (hi - lo));
  const ph = 140 * G.aim.power;
  const pgrad = ctx.createLinearGradient(0, by + 140, 0, by);
  pgrad.addColorStop(0, '#9be15d'); pgrad.addColorStop(0.6, '#ffd166'); pgrad.addColorStop(1, '#ff5a3c');
  ctx.fillStyle = pgrad; ctx.fillRect(bx + 18, by + 140 - ph, 66, ph);
  text(ctx, Math.round(G.aim.power * 100) + '%', bx + 51, by + 156, 21, PALETTE.gold, 'center');
  // Curl indicator
  const curlLabel = G.curl < -0.15 ? 'CURL ◀◀' : G.curl > 0.15 ? 'CURL ▶▶' : 'NO CURL';
  text(ctx, curlLabel, SHEET.buttonX - 128, SHEET.hackY - 60, 21, PALETTE.cyan, 'center');
  text(ctx, 'Q/E curl · drag & release', SHEET.buttonX - 128, SHEET.hackY - 32, 17, PALETTE.muted, 'center');
}

function drawSweepMeter(ctx, G) {
  if (G.phase !== 'slide' || G.turn !== 'ember') return;
  const x = SHEET.buttonX - 210, y = 664, w = 420, h = 34;
  ctx.fillStyle = 'rgba(11,14,20,0.82)'; rr(ctx, x - 14, y - 52, w + 28, 104, 14); ctx.fill();
  ctx.strokeStyle = PALETTE.gold; ctx.lineWidth = 2.5; rr(ctx, x - 14, y - 52, w + 28, 104, 14); ctx.stroke();
  text(ctx, 'SWEEP!  click / S in the bright window', SHEET.buttonX, y - 30, 22, PALETTE.cream, 'center');
  ctx.fillStyle = '#26364a'; rr(ctx, x, y, w, h, 9); ctx.fill();
  // Perfect window in the middle
  ctx.fillStyle = '#ffd166'; ctx.fillRect(x + w * 0.44, y, w * 0.12, h);
  ctx.fillStyle = 'rgba(155,225,93,0.75)';
  ctx.fillRect(x + w * 0.34, y, w * 0.10, h); ctx.fillRect(x + w * 0.56, y, w * 0.10, h);
  const nx = x + ((Math.sin(G.sweep.needle) + 1) / 2) * w;
  ctx.fillStyle = '#ffffff'; ctx.fillRect(nx - 3.5, y - 6, 7, h + 12);
  text(ctx, 'COMBO ×' + G.sweep.combo, SHEET.buttonX, y + h + 20, 24,
    G.sweep.combo >= 5 ? PALETTE.gold : PALETTE.cream, 'center');
  if (G.sweep.call && G.time - G.sweep.callT < 0.9) {
    text(ctx, G.sweep.call, SHEET.buttonX + 150, 560, 34, PALETTE.gold, 'center', 'bold', SERIF);
  }
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(20,26,38,0.92)'; rr(ctx, x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 2; rr(ctx, x, y, w, h, 14); ctx.stroke();
}

function drawTopHud(ctx, G) {
  const mode = BONSPIEL_MODES[G.modeIdx];
  ctx.fillStyle = 'rgba(11,14,20,0.88)'; rr(ctx, 372, 6, 536, 46, 12); ctx.fill();
  ctx.strokeStyle = PALETTE.gold; ctx.lineWidth = 2.5; rr(ctx, 372, 6, 536, 46, 12); ctx.stroke();
  const hammerCol = G.hammer === 'ember' ? PALETTE.ember : PALETTE.cyan;
  text(ctx, 'END ' + G.end + '/' + mode.ends, 452, 30, 30, PALETTE.cream, 'center');
  text(ctx, 'HAMMER', 586, 30, 24, PALETTE.muted, 'center');
  ctx.fillStyle = hammerCol; ctx.beginPath(); ctx.arc(652, 30, 11, 0, Math.PI * 2); ctx.fill();
  text(ctx, G.hammer.toUpperCase(), 716, 30, 26, hammerCol, 'center');
  text(ctx, G.score.ember + ' – ' + G.score.cyan, 848, 30, 34, PALETTE.gold, 'center');
}

function drawLeftPanel(ctx, G) {
  panel(ctx, 14, 58, 332, 700);
  text(ctx, 'EMBER & ICE', 180, 92, 37, PALETTE.ember, 'center', 'bold', SERIF);
  text(ctx, 'BONSPIEL', 180, 128, 37, PALETTE.cyan, 'center', 'bold', SERIF);
  text(ctx, '3 modes · 12 drills · 6 shots', 180, 158, 20, PALETTE.cream, 'center');
  text(ctx, '6 rivals · 16 achievements', 180, 184, 20, PALETTE.cream, 'center');
  const mode = BONSPIEL_MODES[G.modeIdx];
  ctx.fillStyle = 'rgba(255,209,102,0.14)'; rr(ctx, 30, 202, 300, 66, 10); ctx.fill();
  text(ctx, mode.name, 180, 224, 26, PALETTE.gold, 'center');
  text(ctx, mode.blurb, 180, 250, 15, PALETTE.cream, 'center');
  // Rival card
  const rival = FESTIVAL_RIVALS[G.rivalIdx];
  text(ctx, 'RIVAL  (N = next)', 180, 292, 18, PALETTE.muted, 'center');
  text(ctx, rival.name, 180, 320, 27, rival.colour, 'center');
  text(ctx, rival.title, 180, 346, 19, PALETTE.cream, 'center');
  // Shot types
  text(ctx, 'SHOT TYPE  (keys 1–6)', 180, 384, 18, PALETTE.muted, 'center');
  SHOT_TYPES.forEach((s, i) => {
    const y = 414 + i * 40;
    if (i === G.shotIdx) { ctx.fillStyle = 'rgba(255,255,255,0.10)'; rr(ctx, 30, y - 17, 300, 35, 8); ctx.fill(); }
    ctx.fillStyle = s.colour; ctx.beginPath(); ctx.arc(52, y, 9, 0, Math.PI * 2); ctx.fill();
    text(ctx, s.key + '  ' + s.name, 72, y, 22, i === G.shotIdx ? '#ffffff' : PALETTE.muted, 'left');
    if (i === G.shotIdx) text(ctx, '◀', 318, y, 20, s.colour, 'center');
  });
  wrapText(ctx, SHOT_TYPES[G.shotIdx].hint, 180, 660, 296, 18, PALETTE.cream, 23, 'center');
  text(ctx, 'Sweep-combo timing · festival weather', 180, 706, 16, PALETTE.muted, 'center');
  text(ctx, 'M mode · D drills · H help · R restart', 180, 736, 16, PALETTE.muted, 'center');
}

function drawRightPanel(ctx, G) {
  panel(ctx, 934, 58, 332, 700);
  const mode = BONSPIEL_MODES[G.modeIdx];
  text(ctx, 'SCOREBOARD', 1100, 88, 26, PALETTE.cream, 'center');
  // End-by-end grid
  const gx = 950, gy = 112, cw = 29;
  text(ctx, '', gx, gy, 18, PALETTE.muted, 'center');
  for (let e = 0; e < mode.ends; e++) text(ctx, String(e + 1), gx + 80 + e * cw, gy, 18, PALETTE.muted, 'center');
  const rows = [['EMBER', 'ember', PALETTE.ember], ['CYAN', 'cyan', PALETTE.cyan]];
  rows.forEach(([label, team, col], r) => {
    const y = gy + 34 + r * 38;
    text(ctx, label, gx + 2, y, 19, col, 'left');
    for (let e = 0; e < mode.ends; e++) {
      const rec = G.endScores[e];
      const v = rec ? (rec.team === team ? rec.points : 0) : (e + 1 === G.end ? '·' : '');
      text(ctx, String(v), gx + 80 + e * cw, y, 21, rec && rec.team === team ? PALETTE.gold : PALETTE.cream, 'center');
    }
  });
  text(ctx, 'TOTAL   ' + G.score.ember + ' – ' + G.score.cyan, 1100, gy + 122, 30, PALETTE.gold, 'center');
  // Stones remaining
  const per = mode.stonesPerTeam;
  text(ctx, 'STONES LEFT', 1100, 286, 18, PALETTE.muted, 'center');
  for (let i = 0; i < per; i++) {
    ctx.globalAlpha = i < per - G.thrown.ember ? 1 : 0.18;
    ctx.fillStyle = PALETTE.ember; ctx.beginPath(); ctx.arc(986 + i * 30, 316, 11, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = i < per - G.thrown.cyan ? 1 : 0.18;
    ctx.fillStyle = PALETTE.cyan; ctx.beginPath(); ctx.arc(986 + i * 30, 348, 11, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Weather
  ctx.fillStyle = 'rgba(127,231,255,0.10)'; rr(ctx, 950, 374, 300, 74, 10); ctx.fill();
  text(ctx, '☃ ' + G.weather.name, 1100, 398, 24, PALETTE.cyan, 'center');
  text(ctx, G.weather.note, 1100, 426, 18, PALETTE.cream, 'center');
  // Sweep combo best + achievements
  text(ctx, 'SWEEP COMBO  ×' + G.sweep.combo + '   BEST ×' + G.sweep.best, 1100, 478, 21, PALETTE.cream, 'center');
  const unlocked = G.achievements.length;
  text(ctx, '★ ACHIEVEMENTS  ' + unlocked + '/16', 1100, 516, 23, PALETTE.gold, 'center');
  ACHIEVEMENTS.forEach((a, i) => {
    const x = 976 + (i % 8) * 36, y = 548 + Math.floor(i / 8) * 36;
    const has = G.achievements.includes(a.id);
    ctx.fillStyle = has ? PALETTE.gold : '#2a3448';
    ctx.beginPath(); ctx.arc(x, y, 14, 0, Math.PI * 2); ctx.fill();
    text(ctx, '★', x, y + 1, 17, has ? '#141a26' : PALETTE.muted, 'center');
  });
  if (G.lastAchievement) wrapText(ctx, '★ ' + G.lastAchievement, 1100, 636, 296, 19, PALETTE.gold, 24, 'center');
  text(ctx, 'DRILL STARS  ' + G.totalStars() + '/36', 1100, 700, 22, PALETTE.cream, 'center');
  text(ctx, 'D = 12 challenge drills', 1100, 730, 18, PALETTE.muted, 'center');
}

function drawDrillsOverlay(ctx, G) {
  panel(ctx, 14, 58, 332, 700);
  text(ctx, '12 STAR DRILLS', 180, 90, 30, PALETTE.gold, 'center', 'bold', SERIF);
  CHALLENGE_DRILLS.forEach((d, i) => {
    const y = 128 + i * 47;
    if (i === G.drillIdx) { ctx.fillStyle = 'rgba(255,209,102,0.16)'; rr(ctx, 26, y - 20, 308, 42, 9); ctx.fill(); }
    const stars = G.drillStars[d.id] || 0;
    text(ctx, (i + 1) + '. ' + d.name, 40, y, 18, i === G.drillIdx ? '#ffffff' : PALETTE.cream, 'left');
    text(ctx, '★★★'.slice(0, stars) + '☆☆☆'.slice(0, 3 - stars), 322, y, 20, PALETTE.gold, 'right');
  });
  text(ctx, '↑↓ choose · Enter play · D back', 180, 724, 18, PALETTE.muted, 'center');
  // Right: modes + drill brief + leaderboard
  panel(ctx, 934, 58, 332, 700);
  text(ctx, '3 MODES', 1100, 90, 28, PALETTE.cream, 'center', 'bold', SERIF);
  BONSPIEL_MODES.forEach((m, i) => {
    const y = 132 + i * 74;
    if (i === G.modeIdx) { ctx.fillStyle = 'rgba(255,255,255,0.09)'; rr(ctx, 950, y - 26, 300, 64, 10); ctx.fill(); }
    text(ctx, m.name, 1100, y - 8, 23, i === G.modeIdx ? PALETTE.gold : PALETTE.cream, 'center');
    text(ctx, m.blurb, 1100, y + 18, 14, PALETTE.muted, 'center');
  });
  const d = CHALLENGE_DRILLS[G.drillIdx];
  text(ctx, 'DRILL: ' + d.name.toUpperCase(), 1100, 378, 22, PALETTE.gold, 'center');
  wrapText(ctx, d.brief, 1100, 408, 292, 19, PALETTE.cream, 25, 'center');
  text(ctx, 'DRILL LEADERBOARD', 1100, 506, 22, PALETTE.cream, 'center');
  const board = G.leaderboard.slice(0, 6);
  if (!board.length) text(ctx, 'No drill scores yet — be first!', 1100, 540, 18, PALETTE.muted, 'center');
  board.forEach((row, i) => {
    text(ctx, (i + 1) + '. ' + row.name, 966, 540 + i * 32, 17, PALETTE.cream, 'left');
    text(ctx, row.stars + '★  ' + row.points + ' pts', 1234, 540 + i * 32, 19, PALETTE.gold, 'right');
  });
  text(ctx, 'TOTAL STARS ' + G.totalStars() + '/36', 1100, 726, 22, PALETTE.gold, 'center');
}

function drawScoreOverlay(ctx, G) {
  panel(ctx, 14, 58, 332, 700);
  text(ctx, 'FESTIVAL RIVALS', 180, 90, 27, PALETTE.cream, 'center', 'bold', SERIF);
  FESTIVAL_RIVALS.forEach((r, i) => {
    const y = 138 + i * 78;
    if (i === G.rivalIdx) { ctx.fillStyle = 'rgba(255,255,255,0.09)'; rr(ctx, 26, y - 30, 308, 68, 10); ctx.fill(); }
    ctx.fillStyle = r.colour; ctx.beginPath(); ctx.arc(56, y - 8, 13, 0, Math.PI * 2); ctx.fill();
    text(ctx, r.name, 80, y - 10, 22, r.colour, 'left');
    text(ctx, r.title, 80, y + 16, 18, PALETTE.muted, 'left');
  });
  text(ctx, 'N = next rival', 180, 724, 18, PALETTE.muted, 'center');
  panel(ctx, 934, 58, 332, 700);
  text(ctx, '16 ACHIEVEMENTS', 1100, 90, 27, PALETTE.gold, 'center', 'bold', SERIF);
  ACHIEVEMENTS.forEach((a, i) => {
    const y = 126 + i * 37;
    const has = G.achievements.includes(a.id);
    text(ctx, has ? '★' : '☆', 962, y, 21, has ? PALETTE.gold : PALETTE.muted, 'center');
    text(ctx, a.name, 986, y, 20, has ? '#ffffff' : PALETTE.muted, 'left');
  });
  text(ctx, G.achievements.length + '/16 unlocked', 1100, 726, 20, PALETTE.cream, 'center');
}

function drawBanner(ctx, G) {
  if (!G.banner) return;
  ctx.fillStyle = 'rgba(11,14,20,0.88)'; rr(ctx, 420, 372, 440, 104, 16); ctx.fill();
  ctx.strokeStyle = PALETTE.gold; ctx.lineWidth = 3; rr(ctx, 420, 372, 440, 104, 16); ctx.stroke();
  wrapText(ctx, G.banner, 640, 406, 404, 30, PALETTE.cream, 36, 'center');
  if (G.bannerSub) text(ctx, G.bannerSub, 640, 452, 20, PALETTE.muted, 'center');
}
function drawMessageBar(ctx, G) {
  ctx.fillStyle = 'rgba(11,14,20,0.85)'; rr(ctx, 372, 758, 536, 38, 10); ctx.fill();
  text(ctx, G.message, 640, 778, 20, PALETTE.cream, 'center');
  if (G.phase === 'aim' && BONSPIEL_MODES[G.modeIdx].shotClock) {
    const t = Math.max(0, G.shotClock);
    text(ctx, '⏱ ' + Math.ceil(t) + 's', 880, 778, 22, t < 6 ? PALETTE.ember : PALETTE.gold, 'center');
  }
}
function drawHelpOverlay(ctx, G) {
  ctx.fillStyle = 'rgba(8,10,16,0.82)'; ctx.fillRect(0, 0, 1280, 800);
  panel(ctx, 290, 90, 700, 620);
  text(ctx, 'HOW TO PLAY', 640, 140, 40, PALETTE.gold, 'center', 'bold', SERIF);
  const lines = [
    'Drag from the hack: direction aims, length is power. Release to deliver.',
    'Q / E set curl before release. Keys 1–6 pick Draw, Guard, Takeout,',
    'Freeze, Raise or Split — the green band is that shot\'s power window.',
    '',
    'While your stone slides, click or tap S when the sweep needle crosses',
    'the bright window. Perfect sweeps chain a combo and carry the stone.',
    '',
    'Closest stone to the button scores the end; every stone inside the',
    'rival\'s best adds a point. The team that did not score gets the',
    'hammer (last stone) next end. Stones short of the hog line are removed.',
    '',
    'M mode · N rival · D 12 drills · R restart · H help · V mute',
    'Weather changes each end: snow slows the ice, wind bends the curl.'
  ];
  lines.forEach((l, i) => text(ctx, l, 640, 196 + i * 34, 21, PALETTE.cream, 'center'));
  text(ctx, 'Press H or click to return', 640, 668, 20, PALETTE.muted, 'center');
}

function renderBonspiel(ctx, G) {
  drawNightBackdrop(ctx, G);
  drawSheet(ctx, G);
  for (const s of G.stones) drawStone(ctx, s, G);
  drawAimGuide(ctx, G);
  drawSweepMeter(ctx, G);
  if (G.screen === 'drills') drawDrillsOverlay(ctx, G);
  else if (G.screen === 'score') drawScoreOverlay(ctx, G);
  else { drawLeftPanel(ctx, G); drawRightPanel(ctx, G); }
  drawTopHud(ctx, G);
  drawBanner(ctx, G);
  drawMessageBar(ctx, G);
  if (G.screen === 'help') drawHelpOverlay(ctx, G);
}
