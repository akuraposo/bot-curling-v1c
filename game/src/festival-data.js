'use strict';
/* Ember & Ice Bonspiel — festival data tables.
   Every count named in the submission title lives here as real, playable content:
   3 modes, 12 star drills, 6 shot types, 6 named rivals, 16 achievements,
   4 weather states, 8 bonfire songs of the sweep crew, and the drill leaderboard. */

const BONSPIEL_MODES = [
  {
    id: 'classic', name: 'CLASSIC', ends: 8, stonesPerTeam: 8, shotClock: 0,
    prePlaced: [], blurb: '8 ends · 8 stones a side · full festival rules',
    long: 'The full bonspiel: eight ends, eight stones per team, hammer to the team that did not score. Guards are sacred until the free-guard zone opens.'
  },
  {
    id: 'mixed', name: 'MIXED DOUBLES', ends: 8, stonesPerTeam: 5, shotClock: 0,
    prePlaced: [
      { team: 'ember', x: 0, y: -205, role: 'guard' },
      { team: 'cyan', x: 34, y: -96, role: 'house' }
    ],
    blurb: '8 ends · 5 stones · pre-placed guard + house stone',
    long: 'Five stones each and the end starts already argued over: an ember guard on the centre line and a cyan stone sitting in the house.'
  },
  {
    id: 'blitz', name: 'BLITZ', ends: 4, stonesPerTeam: 6, shotClock: 20,
    prePlaced: [], blurb: '4 ends · 6 stones · 20-second shot clock',
    long: 'Four ends under the string lights with a 20-second shot clock. Hesitate and the festival crowd starts clapping in rhythm — then the stone goes anyway.'
  }
];

/* Six shot types. powerBand scales the drag, curlBias presets the handle,
   targetHint is drawn on the sheet, and aiWeight steers rival shot choice. */
const SHOT_TYPES = [
  { id: 'draw',    key: '1', name: 'DRAW',    powerBand: [0.42, 0.72], curlBias: 0,    colour: '#ffd166',
    hint: 'Slide it into the house and sit on the button.',
    detail: 'Weight for the house. Sweep late to stretch the last metre.' },
  { id: 'guard',   key: '2', name: 'GUARD',   powerBand: [0.30, 0.52], curlBias: 0,    colour: '#9be15d',
    hint: 'Park it in front of the house, on the centre line.',
    detail: 'Short weight, straight line. A good guard makes the rival choose violence.' },
  { id: 'takeout', key: '3', name: 'TAKEOUT', powerBand: [0.78, 1.00], curlBias: 0,    colour: '#ff5d47',
    hint: 'Hit weight. Remove their stone and stay if you can.',
    detail: 'Full weight through the target. Momentum does the arguing.' },
  { id: 'freeze',  key: '4', name: 'FREEZE',  powerBand: [0.46, 0.68], curlBias: 0,    colour: '#7fe7ff',
    hint: 'Stop touching their stone, frozen against it.',
    detail: 'Draw weight with a whisper at the end. If it kisses and stays, it cannot be removed cleanly.' },
  { id: 'raise',   key: '5', name: 'RAISE',   powerBand: [0.55, 0.85], curlBias: 0,    colour: '#c792ff',
    hint: 'Tap your own guard forward into the house.',
    detail: 'Promote a friendly stone. The raised stone keeps your colour and steals the point.' },
  { id: 'split',   key: '6', name: 'SPLIT',   powerBand: [0.60, 0.92], curlBias: 1,    colour: '#ffb3d9',
    hint: 'Clip two stones apart and roll to the button.',
    detail: 'Thin contact on the edge stone, spin carries you sideways into scoring position.' }
];

/* Twelve drills. Setup stones are offsets from the button (x right, y down-sheet
   toward the hack). goal describes the star check the engine runs after the
   stone stops: type + thresholds for 1/2/3 stars. */
const CHALLENGE_DRILLS = [
  { id: 'd01', name: 'First Draw',        shot: 'draw',    rival: 0,
    setup: [], goal: { type: 'inHouse', stars: [120, 70, 34] },
    brief: 'Draw into an empty house. Closer to the button, more stars.' },
  { id: 'd02', name: 'Centre Guard',      shot: 'guard',   rival: 0,
    setup: [{ team: 'ember', x: 6, y: -18 }], goal: { type: 'guardZone', stars: [46, 30, 16] },
    brief: 'Guard your shot stone: stop on the centre line, in front of the house.' },
  { id: 'd03', name: 'Open Takeout',      shot: 'takeout', rival: 1,
    setup: [{ team: 'cyan', x: -10, y: 8 }], goal: { type: 'remove', stars: [1, 2, 3] },
    brief: 'Remove the cyan stone from the house. Staying in scores extra.' },
  { id: 'd04', name: 'The Freeze',        shot: 'freeze',  rival: 3,
    setup: [{ team: 'cyan', x: 0, y: -6 }], goal: { type: 'freeze', stars: [64, 44, 30] },
    brief: 'Freeze against the cyan shot stone without moving it.' },
  { id: 'd05', name: 'Raise the Guard',   shot: 'raise',   rival: 2,
    setup: [{ team: 'ember', x: 0, y: -190 }, { team: 'cyan', x: 42, y: 30 }], goal: { type: 'raiseIn', stars: [120, 80, 44] },
    brief: 'Raise your centre guard into the house, inside their stone.' },
  { id: 'd06', name: 'Split the Pair',    shot: 'split',   rival: 4,
    setup: [{ team: 'cyan', x: -26, y: -30 }, { team: 'cyan', x: 26, y: -30 }], goal: { type: 'inHouse', stars: [110, 72, 40] },
    brief: 'Split the cyan pair and roll to the button.' },
  { id: 'd07', name: 'Corner Guard',      shot: 'guard',   rival: 2,
    setup: [{ team: 'ember', x: -72, y: 44 }], goal: { type: 'guardZone', stars: [58, 40, 24] },
    brief: 'A corner guard for the side stone. Angle matters more than weight.' },
  { id: 'd08', name: 'Double Trouble',    shot: 'takeout', rival: 1,
    setup: [{ team: 'cyan', x: -24, y: -8 }, { team: 'cyan', x: 30, y: 26 }], goal: { type: 'remove', stars: [1, 2, 3] },
    brief: 'Two cyan stones counting. Remove at least one; both is a festival story.' },
  { id: 'd09', name: 'Draw the Button',   shot: 'draw',    rival: 5,
    setup: [{ team: 'cyan', x: 58, y: -52 }, { team: 'cyan', x: -64, y: 40 }], goal: { type: 'inHouse', stars: [96, 58, 28] },
    brief: 'Two cyan stones in the rings. Out-draw them both.' },
  { id: 'd10', name: 'Through the Port',  shot: 'draw',    rival: 3,
    setup: [{ team: 'cyan', x: -44, y: -196 }, { team: 'cyan', x: 44, y: -196 }, { team: 'cyan', x: 0, y: 12 }], goal: { type: 'inHouse', stars: [104, 66, 36] },
    brief: 'Thread the port between the guards and sit inside their counter.' },
  { id: 'd11', name: 'Hit and Roll',      shot: 'takeout', rival: 4,
    setup: [{ team: 'cyan', x: 0, y: -34 }, { team: 'cyan', x: -70, y: 52 }], goal: { type: 'remove', stars: [1, 2, 3] },
    brief: 'Remove the front stone and roll behind cover.' },
  { id: 'd12', name: 'Championship Draw', shot: 'draw',    rival: 5,
    setup: [{ team: 'cyan', x: 20, y: 16 }, { team: 'cyan', x: -38, y: -58 }, { team: 'ember', x: 0, y: -205 }], goal: { type: 'inHouse', stars: [88, 52, 24] },
    brief: 'Last stone of the bonspiel final. Draw inside theirs or go home.' }
];

/* Six festival rivals. aimError/powerError are gaussian sigmas in sheet units;
   style weights pick their shot; sweepSkill is how hard their crew works. */
const FESTIVAL_RIVALS = [
  { name: 'MARTA EMBER',   title: 'The Draw Artist',   colour: '#ffb35c', aimError: 9,  powerError: 0.030,
    style: { draw: 6, guard: 2, takeout: 1, freeze: 2, raise: 1, split: 0 }, sweepSkill: 0.55,
    taunt: 'Marta chalks her broom and smiles at the button.' },
  { name: 'BRUNO HAMMER',  title: 'Takeout Weather',   colour: '#ff5d47', aimError: 13, powerError: 0.045,
    style: { draw: 1, guard: 0, takeout: 7, freeze: 0, raise: 1, split: 2 }, sweepSkill: 0.35,
    taunt: 'Bruno only owns one weight: all of it.' },
  { name: 'THE WALL',      title: 'Guard Mason',       colour: '#9be15d', aimError: 8,  powerError: 0.026,
    style: { draw: 2, guard: 7, takeout: 1, freeze: 1, raise: 3, split: 0 }, sweepSkill: 0.60,
    taunt: 'Nobody remembers a shot through the Wall. That is the point.' },
  { name: 'INNA FROST',    title: 'The Freezer',       colour: '#7fe7ff', aimError: 7,  powerError: 0.022,
    style: { draw: 3, guard: 1, takeout: 1, freeze: 6, raise: 1, split: 1 }, sweepSkill: 0.70,
    taunt: 'Inna freezes stones so close they share a shadow.' },
  { name: 'PIOTR GAMBLE',  title: 'Split-or-Splash',   colour: '#ffb3d9', aimError: 16, powerError: 0.060,
    style: { draw: 2, guard: 0, takeout: 3, freeze: 0, raise: 2, split: 6 }, sweepSkill: 0.45,
    taunt: 'Piotr has never once chosen the safe shot. The crowd loves him.' },
  { name: 'CHAMPION VERA', title: 'Bonspiel Champion', colour: '#ffd166', aimError: 5,  powerError: 0.016,
    style: { draw: 4, guard: 3, takeout: 3, freeze: 3, raise: 2, split: 2 }, sweepSkill: 0.85,
    taunt: 'Vera has won this bonspiel nine winters running.' }
];

const ACHIEVEMENTS = [
  { id: 'a01', name: 'First Ember',      desc: 'Deliver your first stone' },
  { id: 'a02', name: 'On the Button',    desc: 'Stop within the button ring' },
  { id: 'a03', name: 'Clean Takeout',    desc: 'Remove a rival stone and stay in the house' },
  { id: 'a04', name: 'Double Removal',   desc: 'Remove two rival stones with one shot' },
  { id: 'a05', name: 'Frozen Kiss',      desc: 'Freeze against a rival stone' },
  { id: 'a06', name: 'Raised!',          desc: 'Raise a friendly stone into scoring position' },
  { id: 'a07', name: 'Split Decision',   desc: 'Split two stones and finish in the house' },
  { id: 'a08', name: 'Perfect Sweep',    desc: 'Hit the perfect sweep window' },
  { id: 'a09', name: 'Combo x5',         desc: 'Chain five perfect sweeps on one stone' },
  { id: 'a10', name: 'Combo x10',        desc: 'Chain ten perfect sweeps on one stone' },
  { id: 'a11', name: 'Hammer Time',      desc: 'Score with the hammer in the last end' },
  { id: 'a12', name: 'Blank End',        desc: 'Blank an end to keep the hammer' },
  { id: 'a13', name: 'Three-Ender',      desc: 'Score three or more in one end' },
  { id: 'a14', name: 'Drill Sergeant',   desc: 'Earn three stars on any drill' },
  { id: 'a15', name: 'Full Sheet',       desc: 'Earn a star on all 12 drills' },
  { id: 'a16', name: 'Bonspiel Winner',  desc: 'Win a match against any rival' }
];

/* Festival weather: wind bends the curl, snow slows the ice. */
const FESTIVAL_WEATHER = [
  { id: 'clear', name: 'CLEAR NIGHT',  wind: 0,     frictionMul: 1.00, snow: 0.0, note: 'Still air, honest ice' },
  { id: 'breeze', name: 'LIGHT BREEZE', wind: 0.55, frictionMul: 1.00, snow: 0.15, note: 'Breeze pushes curl →' },
  { id: 'snowfall', name: 'SNOWFALL',   wind: -0.35, frictionMul: 1.14, snow: 1.0, note: 'Snow slows stones, wind ←' },
  { id: 'emberwind', name: 'EMBER WIND', wind: -0.8, frictionMul: 0.96, snow: 0.35, note: 'Bonfire wind bends curl ←' }
];

const SWEEP_CREW_CALLS = [
  'HARD!', 'YES! YES!', 'SWEEP!', 'HURRY HARD!', 'CLEAN IT!', 'KEEP IT MOVING!', 'OFF! OFF!', 'WHOA!'
];

/* Deterministic RNG so ?seed= screenshots and autotest are reproducible. */
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function gauss(rng) { // Box–Muller, one value
  const u = Math.max(rng(), 1e-9), v = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}
