// Golden Boot Rush — everything the eye sees, painted on one canvas in the
// fixed 1280x720 logical area: striped pitch, goals with nets, big readable
// players and ball, a chunky scoreboard, and the GOAL! and full-time overlays.

import { BALL, FIELD, FONT, GOAL, MATCH_SECONDS, PALETTE, PITCH, PLAYER } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = FIELD.width;
  canvas.height = FIELD.height;

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawPitch() {
    // Striped grass.
    const stripes = 12;
    for (let i = 0; i < stripes; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
      ctx.fillRect(PITCH.x + (PITCH.width / stripes) * i, PITCH.y, PITCH.width / stripes + 1, PITCH.height);
    }
    // Soft low-alpha grass tufts (fixed spots, no 1px detail, no shimmer risk).
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    for (const [gx, gy, gr] of [[180, 180, 46], [520, 560, 60], [900, 160, 52], [1080, 520, 58], [700, 340, 40], [320, 480, 44]]) {
      ctx.beginPath();
      ctx.ellipse(gx, gy, gr, gr * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = PALETTE.line;
    ctx.lineWidth = 4;
    ctx.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
    // Halfway line and centre circle.
    ctx.beginPath();
    ctx.moveTo(FIELD.width / 2, PITCH.y);
    ctx.lineTo(FIELD.width / 2, PITCH.y + PITCH.height);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(FIELD.width / 2, FIELD.height / 2, 74, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.line;
    ctx.beginPath();
    ctx.arc(FIELD.width / 2, FIELD.height / 2, 6, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes.
    ctx.strokeRect(PITCH.x, PITCH.y + 150, 150, 292);
    ctx.strokeRect(PITCH.x + PITCH.width - 150, PITCH.y + 150, 150, 292);
    ctx.strokeRect(PITCH.x, PITCH.y + 240, 62, 112);
    ctx.strokeRect(PITCH.x + PITCH.width - 62, PITCH.y + 240, 62, 112);
    // Penalty spots.
    ctx.beginPath();
    ctx.arc(PITCH.x + 108, FIELD.height / 2, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(PITCH.x + PITCH.width - 108, FIELD.height / 2, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawGoal(x, facing) {
    // Net box behind the line, white posts, mesh lines.
    const top = GOAL.mouthTop;
    const bottom = GOAL.mouthBottom;
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    if (facing === 1) ctx.fillRect(x, top, GOAL.depth, bottom - top);
    else ctx.fillRect(x - GOAL.depth, top, GOAL.depth, bottom - top);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1;
    for (let gy = top + 14; gy < bottom; gy += 14) {
      ctx.beginPath();
      if (facing === 1) {
        ctx.moveTo(x, gy);
        ctx.lineTo(x + GOAL.depth, gy);
      } else {
        ctx.moveTo(x, gy);
        ctx.lineTo(x - GOAL.depth, gy);
      }
      ctx.stroke();
    }
    ctx.fillStyle = PALETTE.post;
    ctx.fillRect(x - 4, top - 6, 8, 12);
    ctx.fillRect(x - 4, bottom - 6, 8, 12);
    ctx.fillStyle = PALETTE.net;
    ctx.fillRect(x - 2, top, 4, bottom - top);
  }

  function drawShadow(x, y, r) {
    ctx.fillStyle = PALETTE.shadow;
    ctx.beginPath();
    ctx.ellipse(x + 3, y + r * 0.75, r * 0.9, r * 0.38, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawPlayer(p, controlled) {
    drawShadow(p.x, p.y, PLAYER.radius);
    if (controlled) {
      ctx.strokeStyle = PALETTE.accent;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER.radius + 9, 0, Math.PI * 2);
      ctx.stroke();
      // Little arrow above the controlled player.
      ctx.fillStyle = PALETTE.accent;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - PLAYER.radius - 22);
      ctx.lineTo(p.x - 8, p.y - PLAYER.radius - 10);
      ctx.lineTo(p.x + 8, p.y - PLAYER.radius - 10);
      ctx.closePath();
      ctx.fill();
    }
    // Facing: from velocity when moving, else blue faces right, red left.
    const spd = Math.hypot(p.vx, p.vy);
    const facing = spd > 30 ? Math.atan2(p.vy, p.vx) : p.team === 'blue' ? 0 : Math.PI;
    const fx = Math.cos(facing);
    const fy = Math.sin(facing);
    // Running feet: two small dark ellipses, alternating forward/back.
    // Phase is a pure function of position, so screenshots stay identical.
    const run = Math.min(1, spd / PLAYER.speed);
    const phase = p.x * 0.11 + p.y * 0.07;
    const swing = 6 * run;
    const px = -fy; // perpendicular to facing
    const py = fx;
    ctx.fillStyle = 'rgba(20,26,22,0.85)';
    for (const s of [-1, 1]) {
      const along = Math.sin(phase) * swing * s;
      const across = s * 6.5;
      ctx.beginPath();
      ctx.ellipse(
        p.x + fx * (PLAYER.radius * 0.55 + along) + px * across,
        p.y + fy * (PLAYER.radius * 0.55 + along) + py * across,
        4.5, 3, facing, 0, Math.PI * 2,
      );
      ctx.fill();
    }
    // Jersey body, team colour (goalkeeper: bright yellow).
    const isGk = p.role === 'gk';
    const jersey = isGk ? '#ffd23f' : p.team === 'blue' ? PALETTE.blue : PALETTE.red;
    const jerseyDark = isGk ? '#c79a12' : p.team === 'blue' ? PALETTE.blueDark : PALETTE.redDark;
    ctx.fillStyle = jersey;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = jerseyDark;
    ctx.lineWidth = 3;
    ctx.stroke();
    // Shirt number, big and white.
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 17px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.num), p.x, p.y + 1);
    // Head: skin circle shifted toward facing, hair on the back side.
    const HAIR = ['#2b2118', '#5b3a1a', '#101010', '#8a5a2b', '#6e2f1d', '#3d3d3d'];
    const hx = p.x + fx * 11;
    const hy = p.y + fy * 11;
    ctx.fillStyle = '#f2c89b';
    ctx.beginPath();
    ctx.arc(hx, hy, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = HAIR[p.num % HAIR.length];
    ctx.beginPath();
    ctx.arc(hx - fx * 3.5, hy - fy * 3.5, 6.2, facing + Math.PI * 0.55, facing + Math.PI * 1.45);
    ctx.closePath();
    ctx.fill();
    if (isGk) {
      // White keeper gloves at the sides.
      ctx.fillStyle = '#ffffff';
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(p.x + px * (PLAYER.radius + 3) * s, p.y + py * (PLAYER.radius + 3) * s, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#ffffff';
      ctx.font = `bold 11px ${FONT}`;
      ctx.fillText('GK', p.x, p.y - PLAYER.radius - 12);
    }
  }

  function drawBall(ball) {
    drawShadow(ball.x, ball.y, BALL.radius);
    ctx.fillStyle = PALETTE.ball;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, BALL.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#c8ccd2';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Small white highlight so the ball pops.
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.arc(ball.x - 4.5, ball.y - 5, 2.6, 0, Math.PI * 2);
    ctx.fill();
    // Patches so it reads as a football at a glance.
    ctx.fillStyle = PALETTE.ballPatch;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, 4.5, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(ball.x + Math.cos(a) * 8.5, ball.y + Math.sin(a) * 8.5, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawConfetti(confetti) {
    for (const c of confetti) {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      ctx.fillStyle = c.colour;
      ctx.fillRect(-c.size / 2, -c.size / 4, c.size, c.size / 2);
      ctx.restore();
    }
  }

  function clockText(seconds) {
    const left = Math.max(0, Math.ceil(seconds));
    const m = Math.floor(left / 60);
    const s = left % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function drawHud(state) {
    const w = 460;
    const x = (FIELD.width - w) / 2;
    ctx.fillStyle = PALETTE.hud;
    roundRect(x, 6, w, 52, 12);
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // Score, huge.
    ctx.fillStyle = PALETTE.blue;
    ctx.font = `bold 30px ${FONT}`;
    ctx.fillText('BLUE', x + 66, 33);
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 34px ${FONT}`;
    ctx.fillText(`${state.scoreBlue} — ${state.scoreRed}`, x + w / 2, 33);
    ctx.fillStyle = PALETTE.red;
    ctx.font = `bold 30px ${FONT}`;
    ctx.fillText('RED', x + w - 66, 33);
    // Clock under the scoreboard: elapsed time, like a real football clock —
    // 00:00 at kick-off, running up to 01:30 at the final whistle. The world
    // keeps the countdown internally; only the display counts up.
    ctx.fillStyle = '#101820';
    roundRect(x + w / 2 - 58, 62, 116, 30, 9);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 21px ${FONT}`;
    ctx.fillText(clockText(MATCH_SECONDS - state.clock), x + w / 2, 78);
    // Streak badge, left; shots, right.
    if (state.streak >= 2) {
      ctx.fillStyle = PALETTE.accent;
      roundRect(14, 6, 150, 34, 10);
      ctx.fill();
      ctx.fillStyle = '#101820';
      ctx.font = `bold 19px ${FONT}`;
      ctx.textAlign = 'left';
      ctx.fillText(`🔥 STREAK x${state.streak}`, 26, 24);
      ctx.textAlign = 'center';
    }
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = `bold 15px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText(`Shots ${state.shotCount}`, FIELD.width - 16, 26);
    ctx.textAlign = 'center';
  }

  function banner(title, sub, colour) {
    ctx.fillStyle = 'rgba(10,16,20,0.62)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = colour;
    ctx.font = `900 92px ${FONT}`;
    ctx.fillText(title, FIELD.width / 2, FIELD.height / 2 - 20);
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 26px ${FONT}`;
    ctx.fillText(sub, FIELD.width / 2, FIELD.height / 2 + 44);
  }

  function drawWorld(state, screen) {
    // Surround.
    ctx.fillStyle = '#0e2413';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    drawPitch();
    drawGoal(PITCH.x, 1);
    drawGoal(PITCH.x + PITCH.width, -1);
    for (const p of state.players) drawPlayer(p, screen === SCREEN_PLAY && state.players.indexOf(p) === state.controlled);
    drawBall(state.ball);
    drawConfetti(state.confetti);
    drawHud(state);
  }

  return {
    draw(state, screen, best) {
      ctx.clearRect(0, 0, FIELD.width, FIELD.height);
      drawWorld(state, screen);
      if (screen === SCREEN_TITLE) {
        // Light dim so the formation stays readable behind the title.
        ctx.fillStyle = 'rgba(10,16,20,0.30)';
        ctx.fillRect(0, 0, FIELD.width, FIELD.height);
        ctx.textAlign = 'center';
        // One-line title in the gap between the formation rows (rows at
        // y=150 and y=290): it never sits on top of a player.
        ctx.fillStyle = PALETTE.accent;
        ctx.font = `900 60px ${FONT}`;
        ctx.fillText('GOLDEN BOOT RUSH', FIELD.width / 2, 243);
        // Subtitle and best result in the gap between the y=470 and y=570 rows.
        ctx.fillStyle = '#ffffff';
        ctx.font = `bold 24px ${FONT}`;
        ctx.fillText('11-a-side soccer — first to the final whistle wins', FIELD.width / 2, 508);
        if (best > 0) {
          ctx.fillStyle = 'rgba(255,255,255,0.85)';
          ctx.font = `bold 20px ${FONT}`;
          ctx.fillText(`Best result: ${best}`, FIELD.width / 2, 546);
        }
        // Controls in the strip below the y=570 row, above the pitch edge.
        ctx.fillStyle = PALETTE.accent;
        ctx.font = `bold 24px ${FONT}`;
        ctx.fillText('Click to kick off  •  WASD / arrows to run  •  SPACE or click to shoot', FIELD.width / 2, 628);
      } else if (screen === SCREEN_PAUSED) {
        banner('PAUSED', 'Press P or click to keep playing', '#ffffff');
      } else if (state.phase === 'goal') {
        const who = state.goalScorer === 'blue' ? 'GOAL!' : 'CONCEDED';
        const colour = state.goalScorer === 'blue' ? PALETTE.goalText : '#ff8a80';
        ctx.textAlign = 'center';
        ctx.fillStyle = colour;
        ctx.font = `900 110px ${FONT}`;
        ctx.strokeStyle = 'rgba(0,0,0,0.55)';
        ctx.lineWidth = 10;
        ctx.strokeText(who, FIELD.width / 2, 330);
        ctx.fillText(who, FIELD.width / 2, 330);
        ctx.fillStyle = '#ffffff';
        ctx.font = `bold 30px ${FONT}`;
        ctx.fillText(
          state.goalScorer === 'blue' ? `Blue scores! ${state.scoreBlue} — ${state.scoreRed}` : `Red scores. ${state.scoreBlue} — ${state.scoreRed}`,
          FIELD.width / 2, 392,
        );
      } else if (screen === SCREEN_OVER) {
        const won = state.scoreBlue > state.scoreRed;
        const drawn = state.scoreBlue === state.scoreRed;
        banner(
          won ? 'YOU WIN!' : drawn ? 'DRAW!' : 'FULL TIME',
          `Final score  Blue ${state.scoreBlue} — ${state.scoreRed} Red   •   Best streak x${Math.max(state.bestStreak, state.streak)}   •   Press SPACE to play again`,
          won ? PALETTE.accent : '#ffffff',
        );
      } else if (state.phase === 'kickoff') {
        ctx.textAlign = 'center';
        ctx.fillStyle = '#ffffff';
        ctx.font = `900 44px ${FONT}`;
        ctx.fillText(state.scoreBlue + state.scoreRed === 0 ? 'KICK OFF!' : 'KICK OFF', FIELD.width / 2, 200);
      }
    },
  };
}
