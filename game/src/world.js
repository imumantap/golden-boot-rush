// Golden Boot Rush — the match itself: 11-a-side on a top-down pitch, the player
// steering the blue player nearest the ball, a moving goalkeeper on each goal,
// a 90-second clock and a full-time whistle. All movement is fixed-step
// (1/60 s), so the same seed replays the same match.

import { BALL, DIFFICULTY, FIELD, GOAL, KICK, MATCH_SECONDS, PITCH, PLAYER, STEP } from './config.js';

export const EVENT_GOAL_BLUE = 1;
export const EVENT_GOAL_RED = 2;
export const EVENT_FULLTIME = 4;
export const EVENT_KICK = 8;

const CENTRE = { x: FIELD.width / 2, y: FIELD.height / 2 };
const GOAL_CENTRE_Y = (GOAL.mouthTop + GOAL.mouthBottom) / 2;

function formation(team) {
  // Blue attacks right, red attacks left. Home spots the team drifts back to.
  // 4-4-2: 1 keeper, 4 defenders, 4 midfielders, 2 strikers. Numbers follow
  // the shirt: 1 GK, 2-5 defence, 6-9 midfield, 10-11 attack.
  const spots = [
    { role: 'gk', x: PITCH.x + 34, y: CENTRE.y },
    { role: 'out', x: PITCH.x + 230, y: 150 },
    { role: 'out', x: PITCH.x + 230, y: 290 },
    { role: 'out', x: PITCH.x + 230, y: 430 },
    { role: 'out', x: PITCH.x + 230, y: 570 },
    { role: 'out', x: PITCH.x + 470, y: 150 },
    { role: 'out', x: PITCH.x + 470, y: 290 },
    { role: 'out', x: PITCH.x + 470, y: 430 },
    { role: 'out', x: PITCH.x + 470, y: 570 },
    { role: 'out', x: PITCH.x + 690, y: 270 },
    { role: 'out', x: PITCH.x + 690, y: 450 },
  ];
  return spots.map((s, i) => ({
    team,
    role: s.role,
    num: i + 1,
    home: team === 'blue'
      ? { x: s.x, y: s.y }
      : { x: PITCH.x + PITCH.width - (s.x - PITCH.x), y: s.y },
    x: 0, y: 0, vx: 0, vy: 0,
  }));
}

function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function createWorld(random) {
  const state = {
    players: [],
    ball: { x: CENTRE.x, y: CENTRE.y, vx: 0, vy: 0, lastTouch: 'blue' },
    scoreBlue: 0,
    scoreRed: 0,
    clock: MATCH_SECONDS,
    phase: 'kickoff',
    phaseTime: 1.0,
    streak: 0,
    bestStreak: 0,
    controlled: 9,
    kickCooldown: 0,
    confetti: [],
    goalScorer: 'blue',
    shotCount: 0,
  };

  function resetPositions(kickoffTeam) {
    state.players = [...formation('blue'), ...formation('red')];
    for (const p of state.players) {
      p.x = p.home.x;
      p.y = p.home.y;
      p.vx = 0;
      p.vy = 0;
    }
    state.ball.x = CENTRE.x;
    state.ball.y = CENTRE.y;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.ball.lastTouch = kickoffTeam;
    // The team kicking off starts a step behind the ball.
    const fw = state.players.find((p) => p.team === kickoffTeam && p.num === 10);
    if (fw) {
      fw.x = CENTRE.x + (kickoffTeam === 'blue' ? -46 : 46);
      fw.y = CENTRE.y;
    }
    state.controlled = state.players.findIndex((p) => p.team === 'blue' && p.num === 10);
  }

  function spawnConfetti(x, y) {
    const colours = ['#ffd23f', '#ff5d8f', '#4fc3f7', '#7CFC9A', '#ffffff'];
    state.confetti = [];
    for (let i = 0; i < 220; i += 1) {
      const a = random() * Math.PI * 2;
      const speed = 120 + random() * 420;
      state.confetti.push({
        // Spread at birth so the burst reads at once, not as one dot.
        x: x + (random() - 0.5) * 140,
        y: y + (random() - 0.5) * 120,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed - 200,
        colour: colours[i % colours.length],
        size: 10 + random() * 9,
        rot: random() * Math.PI,
        spin: (random() - 0.5) * 12,
      });
    }
  }

  function startGoal(team) {
    if (team === 'blue') {
      state.scoreBlue += 1;
      state.streak += 1;
      state.bestStreak = Math.max(state.bestStreak, state.streak);
    } else {
      state.scoreRed += 1;
      state.streak = 0;
    }
    state.goalScorer = team;
    state.phase = 'goal';
    state.phaseTime = 2.6;
    spawnConfetti(team === 'blue' ? PITCH.x + PITCH.width - 40 : PITCH.x + 40, GOAL_CENTRE_Y);
  }

  function startKickoff(team) {
    resetPositions(team);
    state.phase = 'kickoff';
    state.phaseTime = 1.0;
  }

  function movePlayer(p, tx, ty, speed, dt) {
    const dx = tx - p.x;
    const dy = ty - p.y;
    const d = Math.hypot(dx, dy);
    if (d < 4) {
      p.vx *= 0.8;
      p.vy *= 0.8;
    } else {
      p.vx = (dx / d) * speed;
      p.vy = (dy / d) * speed;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.x = Math.min(PITCH.x + PITCH.width - PLAYER.radius, Math.max(PITCH.x + PLAYER.radius, p.x));
    p.y = Math.min(PITCH.y + PITCH.height - PLAYER.radius, Math.max(PITCH.y + PLAYER.radius, p.y));
  }

  function nearestOutfield(team, to) {
    let best = null;
    let bestD = Infinity;
    for (const p of state.players) {
      if (p.team !== team || p.role !== 'out') continue;
      const d = dist(p, to);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  function aiTarget(p, dt) {
    const ball = state.ball;
    const redSpeed = 278 + Math.min(DIFFICULTY.maxBonus, state.scoreBlue * DIFFICULTY.speedPerGoal);
    const speed = p.team === 'red' ? redSpeed : 292;
    if (p.role === 'gk') {
      // Shuffle along the goal line tracking the ball — but with a lag: the
      // keeper follows where the ball *was*, so a hard shot to the far corner
      // can beat them. They lunge fast only when the ball is right on them.
      if (p.gkTargetY === undefined) p.gkTargetY = ball.y;
      p.gkTargetY += (ball.y - p.gkTargetY) * Math.min(1, dt * 7);
      const goalX = p.team === 'blue' ? PITCH.x + 38 : PITCH.x + PITCH.width - 38;
      const targetY = Math.min(GOAL.mouthBottom + 30, Math.max(GOAL.mouthTop - 30, p.gkTargetY));
      const closing = dist(p, ball) < DIFFICULTY.gkReach && Math.abs(ball.vx) > 240;
      movePlayer(p, goalX, closing ? ball.y : targetY, closing ? 560 : 320, dt);
      return;
    }
    const chaser = nearestOutfield(p.team, ball);
    const myGoalX = p.team === 'blue' ? PITCH.x : PITCH.x + PITCH.width;
    const theirGoalX = p.team === 'blue' ? PITCH.x + PITCH.width : PITCH.x;
    if (p === chaser) {
      // Chase the ball; a red chaser with the ball drives at the blue goal.
      if (p.team === 'red' && dist(p, ball) < 40) {
        movePlayer(p, myGoalX, GOAL_CENTRE_Y + (random() - 0.5) * 40, speed, dt);
      } else {
        movePlayer(p, ball.x, ball.y, speed, dt);
      }
      return;
    }
    // Support: drift from home toward the ball, and push up when the ball is forward.
    const push = p.team === 'blue' ? 0.22 : -0.22;
    const tx = p.home.x + (ball.x - CENTRE.x) * 0.18 + push * Math.abs(ball.x - CENTRE.x) * 0.3;
    const ty = p.home.y + (ball.y - CENTRE.y) * 0.28;
    movePlayer(p, tx, ty, speed * 0.85, dt);
  }

  function touchBall(p, power) {
    const ball = state.ball;
    const dx = ball.x - p.x;
    const dy = ball.y - p.y;
    const d = Math.hypot(dx, dy) || 1;
    const overlap = PLAYER.radius + BALL.radius - d;
    if (overlap <= 0) return false;
    // Push the ball out of the player and hand it the player's momentum.
    ball.x += (dx / d) * overlap;
    ball.y += (dy / d) * overlap;
    const push = power ?? (KICK.dribble * Math.max(60, Math.hypot(p.vx, p.vy)));
    ball.vx = p.vx * 0.9 + (dx / d) * push;
    ball.vy = p.vy * 0.9 + (dy / d) * push;
    const sp = Math.hypot(ball.vx, ball.vy);
    if (sp > BALL.maxSpeed) {
      ball.vx = (ball.vx / sp) * BALL.maxSpeed;
      ball.vy = (ball.vy / sp) * BALL.maxSpeed;
    }
    ball.lastTouch = p.team;
    return true;
  }

  function shoot(from, aim) {
    const ball = state.ball;
    if (state.kickCooldown > 0 || dist(from, ball) > 64) return false;
    const theirGoalX = from.team === 'blue' ? PITCH.x + PITCH.width : PITCH.x;
    const target = aim ?? { x: theirGoalX, y: GOAL_CENTRE_Y + (random() - 0.5) * 90 };
    const dx = target.x - ball.x;
    const dy = target.y - ball.y;
    const d = Math.hypot(dx, dy) || 1;
    ball.vx = (dx / d) * KICK.power;
    ball.vy = (dy / d) * KICK.power;
    ball.lastTouch = from.team;
    state.kickCooldown = KICK.cooldown;
    state.shotCount += 1;
    return true;
  }

  function stepBall(dt) {
    const ball = state.ball;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    const damp = Math.pow(BALL.friction, dt * 60);
    ball.vx *= damp;
    ball.vy *= damp;
    // Top and bottom boards.
    if (ball.y < PITCH.y + BALL.radius) {
      ball.y = PITCH.y + BALL.radius;
      ball.vy = Math.abs(ball.vy) * 0.7;
    }
    if (ball.y > PITCH.y + PITCH.height - BALL.radius) {
      ball.y = PITCH.y + PITCH.height - BALL.radius;
      ball.vy = -Math.abs(ball.vy) * 0.7;
    }
    // Goals: the ball crosses a goal line inside the mouth.
    if (ball.x < PITCH.x - BALL.radius) {
      if (ball.y > GOAL.mouthTop && ball.y < GOAL.mouthBottom) return 'red';
      ball.x = PITCH.x - BALL.radius;
      ball.vx = Math.abs(ball.vx) * 0.7;
    }
    if (ball.x > PITCH.x + PITCH.width + BALL.radius) {
      if (ball.y > GOAL.mouthTop && ball.y < GOAL.mouthBottom) return 'blue';
      ball.x = PITCH.x + PITCH.width + BALL.radius;
      ball.vx = -Math.abs(ball.vx) * 0.7;
    }
    // Corners pin the ball: two walls and a chasing pack hold it there, so a
    // slow ball in a corner gets kicked back toward the middle of the pitch.
    const inCornerX = ball.x < PITCH.x + 46 || ball.x > PITCH.x + PITCH.width - 46;
    const inCornerY = ball.y < PITCH.y + 46 || ball.y > PITCH.y + PITCH.height - 46;
    if (inCornerX && inCornerY && Math.hypot(ball.vx, ball.vy) < 260) {
      const dx = CENTRE.x - ball.x;
      const dy = CENTRE.y - ball.y;
      const d = Math.hypot(dx, dy) || 1;
      ball.vx = (dx / d) * 260;
      ball.vy = (dy / d) * 260;
    }
    return null;
  }

  function updateConfetti(dt) {
    for (const c of state.confetti) {
      c.vy += 520 * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.rot += c.spin * dt;
    }
    state.confetti = state.confetti.filter((c) => c.y < FIELD.height + 20);
  }

  function pickControlled() {
    let best = -1;
    let bestD = Infinity;
    state.players.forEach((p, i) => {
      if (p.team !== 'blue' || p.role !== 'out') return;
      const d = dist(p, state.ball);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    });
    state.controlled = best;
  }

  resetPositions('blue');

  return {
    state,

    /** Force a goal celebration (used by the screenshot staging when the autopilot is shut out). */
    forceGoal(team) {
      startGoal(team);
    },

    reset() {
      state.scoreBlue = 0;
      state.scoreRed = 0;
      state.clock = MATCH_SECONDS;
      state.streak = 0;
      state.bestStreak = 0;
      state.shotCount = 0;
      state.confetti = [];
      startKickoff('blue');
    },

    /** One fixed step. `dir` is the player's steering, `aim` the mouse point, `shoot` a shot request. */
    step(dt, dir, aim, wantShoot) {
      let events = 0;
      if (state.kickCooldown > 0) state.kickCooldown -= dt;

      if (state.phase === 'kickoff') {
        state.phaseTime -= dt;
        if (state.phaseTime <= 0) state.phase = 'play';
        return events;
      }
      if (state.phase === 'goal') {
        updateConfetti(dt);
        state.phaseTime -= dt;
        if (state.phaseTime <= 0) startKickoff(state.goalScorer === 'blue' ? 'red' : 'blue');
        return events;
      }
      if (state.phase === 'fulltime') return events;

      // Play.
      state.clock -= dt;
      if (state.clock <= 0) {
        state.clock = 0;
        state.phase = 'fulltime';
        return EVENT_FULLTIME;
      }

      pickControlled();
      const controlled = state.players[state.controlled];
      if (controlled) {
        const speed = PLAYER.speed;
        controlled.vx += dir.x * PLAYER.accel * dt;
        controlled.vy += dir.y * PLAYER.accel * dt;
        const sp = Math.hypot(controlled.vx, controlled.vy);
        if (sp > speed) {
          controlled.vx = (controlled.vx / sp) * speed;
          controlled.vy = (controlled.vy / sp) * speed;
        }
        controlled.x += controlled.vx * dt;
        controlled.y += controlled.vy * dt;
        controlled.x = Math.min(PITCH.x + PITCH.width - PLAYER.radius, Math.max(PITCH.x + PLAYER.radius, controlled.x));
        controlled.y = Math.min(PITCH.y + PITCH.height - PLAYER.radius, Math.max(PITCH.y + PLAYER.radius, controlled.y));
        if (dir.x === 0 && dir.y === 0) {
          controlled.vx *= 0.82;
          controlled.vy *= 0.82;
        }
        if (wantShoot && shoot(controlled, aim)) events |= EVENT_KICK;
      }

      for (const p of state.players) {
        if (p === controlled) continue;
        aiTarget(p, dt);
      }

      // Red chaser shoots when close to the blue goal with the ball.
      const redChaser = nearestOutfield('red', state.ball);
      if (redChaser && dist(redChaser, state.ball) < 46) {
        const dGoal = Math.hypot(state.ball.x - PITCH.x, state.ball.y - GOAL_CENTRE_Y);
        if (dGoal < 330 && random() < 0.06) {
          shoot(redChaser, { x: PITCH.x, y: GOAL_CENTRE_Y + (random() - 0.5) * 110 });
        }
      }

      for (const p of state.players) {
        // Goalkeepers deflect hard; outfield touches dribble.
        if (p.role === 'gk') {
          if (touchBall(p, 520)) {
            // A save sends the ball back out into play.
          }
        } else {
          touchBall(p);
        }
      }

      const goal = stepBall(dt);
      if (goal === 'blue') {
        startGoal('blue');
        events |= EVENT_GOAL_BLUE;
      } else if (goal === 'red') {
        startGoal('red');
        events |= EVENT_GOAL_RED;
      }
      return events;
    },
  };
}
