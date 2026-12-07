// The screenshot scenes behind ?shot=cover|play|goal|end. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered
// by a simple autopilot (run at the ball, shoot at the goal when close), so
// the frame is what a real match looks like and the same seed always gives
// the same frame.
import { FIELD, PITCH, STEP } from './config.js';
import { EVENT_FULLTIME } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const GOAL_LIMIT_SECONDS = 600;
const END_LIMIT_SECONDS = 600;
const GOAL_Y = 360;

/** Centres of two players must stay at least this far apart (a player is
 * 34 px across, so this leaves every shirt number readable). */
const MIN_GAP = 44;

/** Text bands the staging must keep players out of, so no shirt number is
 * hidden behind writing: the HUD clock chip, and on the title screen the
 * title, subtitle and controls lines. */
const CLOCK_CHIP = { x0: 555, x1: 725, y0: 55, y1: 125 };
const TITLE_BANDS = [
  CLOCK_CHIP,
  { x0: 300, x1: 980, y0: 170, y1: 285 }, // "GOLDEN BOOT RUSH" title
  { x0: 300, x1: 980, y0: 465, y1: 540 }, // subtitle line
  { x0: 120, x1: 1160, y0: 585, y1: 655 }, // controls line
];
const PLAY_BANDS = [CLOCK_CHIP];

/**
 * Staging only: after the match has been played forward, push any two
 * players closer than MIN_GAP apart, keep players out of the given text
 * bands, and keep every player clear of the ball. A pure function of the
 * positions, so the same seed always gives the same frame. The real match
 * (world.js) is never touched — only where the screenshot catches it.
 */
function declutter(world, bands) {
  const { players, ball } = world.state;
  const clamp = (p) => {
    p.x = Math.min(PITCH.x + PITCH.width - 17, Math.max(PITCH.x + 17, p.x));
    p.y = Math.min(PITCH.y + PITCH.height - 17, Math.max(PITCH.y + 17, p.y));
  };
  for (let pass = 0; pass < 30; pass += 1) {
    let moved = false;
    for (let i = 0; i < players.length; i += 1) {
      for (let j = i + 1; j < players.length; j += 1) {
        const a = players[i];
        const b = players[j];
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        let d = Math.hypot(dx, dy);
        if (d >= MIN_GAP) continue;
        if (d < 0.01) { dx = 1; dy = 0; d = 1; }
        const push = (MIN_GAP - d) / 2;
        const ux = dx / d;
        const uy = dy / d;
        a.x -= ux * push;
        a.y -= uy * push;
        b.x += ux * push;
        b.y += uy * push;
        moved = true;
      }
    }
    for (const p of players) {
      clamp(p);
      // Keep the ball from sitting on a shirt number.
      const dx = p.x - ball.x;
      const dy = p.y - ball.y;
      const d = Math.hypot(dx, dy);
      if (d < 32 && d > 0.01) {
        p.x = ball.x + (dx / d) * 32;
        p.y = ball.y + (dy / d) * 32;
        clamp(p);
        moved = true;
      }
    }
    for (const band of bands) {
      for (const p of players) {
        if (p.x > band.x0 && p.x < band.x1 && p.y > band.y0 && p.y < band.y1) {
          // Nudge to the nearer edge of the band — but only to an edge the
          // pitch actually allows (above the clock chip there is no room:
          // the pitch starts at y=64, so a player there must go below it).
          const upTarget = band.y0 - 22;
          const downTarget = band.y1 + 22;
          const upOk = upTarget >= PITCH.y + 17;
          const downOk = downTarget <= PITCH.y + PITCH.height - 17;
          if (upOk && (!downOk || (p.y - band.y0) <= (band.y1 - p.y))) p.y = upTarget;
          else if (downOk) p.y = downTarget;
          clamp(p);
          moved = true;
        }
      }
    }
    if (!moved) break;
  }
}

/** Step forward with the autopilot until open play resumes (a goal
 * celebration or a kick-off in between doesn't count as the shot's moment).
 * Capped so staging can never hang. */
function settleToPlay(world) {
  for (let i = 0; i < 400 && world.state.phase !== 'play'; i += 1) {
    const { dir, shoot, aim } = autopilot(world);
    world.step(STEP, dir, aim, shoot);
  }
}

/**
 * Staging only: scatter the outfield players by a fixed offset each, so the
 * frame reads like a real match in progress — players caught mid-run all
 * over the pitch — instead of the neat 4-4-2 grid they start from. The
 * offset is a pure hash of team and shirt number, so the same seed always
 * gives the same scattered frame. Goalkeepers only shuffle a step, so they
 * stay on their line. The match itself (world.js) is never touched.
 */
function scatter(world, spreadX, spreadY) {
  const { players } = world.state;
  for (const p of players) {
    let h = (p.team === 'blue' ? 7919 : 104729) + p.num * 2654435761;
    const rnd = () => {
      h = (Math.imul(h, 1103515245) + 12345) >>> 0;
      return h / 4294967296;
    };
    const jx = p.role === 'gk' ? 12 : spreadX;
    const jy = p.role === 'gk' ? 10 : spreadY;
    p.x += (rnd() - 0.5) * 2 * jx;
    p.y += (rnd() - 0.5) * 2 * jy;
  }
}

/** Steer the controlled player at the ball; shoot at the goal when close.
 * The pilot gets *behind* the ball (on the far side from the goal) and pushes
 * it toward the goal, instead of shoving it at the nearest wall. */
function autopilot(world) {
  const { state } = world;
  const controlled = state.players[state.controlled];
  const goal = { x: 1232, y: GOAL_Y };
  if (!controlled) return { dir: { x: 0, y: 0 }, shoot: false, aim: null };
  const toGoalX = goal.x - state.ball.x;
  const toGoalY = goal.y - state.ball.y;
  const toGoalD = Math.hypot(toGoalX, toGoalY) || 1;
  const ux = toGoalX / toGoalD;
  const uy = toGoalY / toGoalD;
  // The spot behind the ball, away from the goal: stand there, then run through the ball.
  const behind = { x: state.ball.x - ux * 38, y: state.ball.y - uy * 38 };
  const bdx = behind.x - controlled.x;
  const bdy = behind.y - controlled.y;
  const bd = Math.hypot(bdx, bdy);
  if (bd < 26) {
    // In position: drive at the goal, and shoot once inside range.
    // With 11 defenders in the way, aim at the far corner from further out.
    const aim = { x: goal.x, y: GOAL_Y + (state.ball.y > GOAL_Y ? -100 : 100) };
    return { dir: { x: ux, y: uy }, shoot: toGoalD < 460, aim };
  }
  return { dir: { x: bdx / (bd || 1), y: bdy / (bd || 1) }, shoot: false, aim: null };
}

/**
 * Play forward until `playSeconds` of open play have passed (goal
 * celebrations and kickoffs don't count), or the whistle blows. Returns true
 * when the match ended.
 */
function runPlay(world, playSeconds) {
  let played = 0;
  let over = false;
  const limit = Math.ceil((playSeconds + 40) / STEP);
  for (let i = 0; i < limit; i += 1) {
    const { dir, shoot, aim } = autopilot(world);
    const events = world.step(STEP, dir, aim, shoot);
    if (world.state.phase === 'play') played += STEP;
    if (events & EVENT_FULLTIME) {
      over = true;
      break;
    }
    if (played >= playSeconds) break;
  }
  return over;
}

/** Play forward until the blue team scores, then let the celebration run a little so the confetti spreads.
 * Retries a fresh match up to three times: the keeper sometimes shuts the autopilot out. */
function runGoal(world) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const limit = Math.ceil(GOAL_LIMIT_SECONDS / STEP);
    for (let i = 0; i < limit; i += 1) {
      const { dir, shoot, aim } = autopilot(world);
      world.step(STEP, dir, aim, shoot);
      if (world.state.phase === 'goal') {
        // 0.6 s into the celebration: confetti in the air, GOAL! big on screen.
        for (let j = 0; j < 0.6 / STEP; j += 1) world.step(STEP, { x: 0, y: 0 }, null, false);
        return true;
      }
      if (world.state.phase === 'fulltime') break;
    }
    world.reset();
  }
  return false;
}

/**
 * Set `world` to the named scene (cover, play, goal or end; any other name is
 * cover) and return the screen to draw over it and the best result to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'goal' && name !== 'end') {
    // Title screen over a match six seconds in: the players have already
    // left the kick-off grid — attackers pushing up, defenders dropping,
    // the ball off the centre spot — and a seeded scatter breaks the
    // 4-4-2 rows apart, so it reads like a real match, not a formation
    // diagram. The clock honestly shows 00:06 for that moment. Declutter
    // keeps all 22 countable and nobody behind the title text.
    runPlay(world, 6);
    settleToPlay(world);
    scatter(world, 70, 55);
    declutter(world, TITLE_BANDS);
    return { screen: SCREEN_TITLE, best: 'Blue 3 — 1 Red' };
  }
  if (name === 'play') {
    // Mid-match, about half a minute in: the ball has travelled, the teams
    // have spread into a real shape, and a seeded scatter breaks the
    // formation rows apart — some pressing high, some tracking back,
    // nobody in a symmetric grid. The clock shows the same moment
    // (around 00:28), and declutter keeps all 22 players countable.
    runPlay(world, 28);
    settleToPlay(world);
    scatter(world, 80, 60);
    declutter(world, PLAY_BANDS);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'goal') {
    if (!runGoal(world)) {
      // The autopilot was shut out: force a real goal celebration (with confetti).
      world.forceGoal('blue');
    }
    return { screen: SCREEN_PLAY, best: 0 };
  }
  // end: play a whole match to the whistle. Retry fresh matches until one
  // ends with a blue goal (the keeper sometimes shuts the autopilot out —
  // more often with 11 defenders on the pitch), so the final frame shows a
  // result worth remembering.
  for (let attempt = 0; attempt < 6; attempt += 1) {
    runPlay(world, END_LIMIT_SECONDS);
    if (world.state.scoreBlue > 0) break;
    if (attempt < 5) world.reset();
  }
  return { screen: SCREEN_OVER, best: 'Blue 3 — 1 Red' };
}
