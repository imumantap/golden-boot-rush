// Golden Boot Rush — every tuning number and colour in one place.
// The pitch is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The pitch rectangle, inside the canvas. Goals sit on its left/right edges. */
export const PITCH = { x: 48, y: 64, width: 1184, height: 592 };
export const GOAL = { mouthTop: 288, mouthBottom: 432, depth: 34 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A full match lasts this many real seconds; the HUD shows it as an elapsed
 * clock, 00:00 at kick-off running up to 01:30 at full time. */
export const MATCH_SECONDS = 90;

/** Player radius: big and readable at a glance, as the brief asks. */
export const PLAYER = { radius: 17, speed: 305, accel: 2600 };
export const BALL = { radius: 13, friction: 0.55, maxSpeed: 980 };
/** The kick impulse (Space / click) and the soft push of a dribble touch. */
export const KICK = { power: 760, cooldown: 0.35, dribble: 1.15 };

/** Opponents get a little faster after every goal the player scores. */
export const DIFFICULTY = { speedPerGoal: 14, maxBonus: 70, gkReach: 120 };

export const PALETTE = {
  grassA: '#2fae4e',
  grassB: '#2a9c46',
  line: '#f4f8f4',
  net: '#e8eef2',
  post: '#ffffff',
  blue: '#1f7ae0',
  blueDark: '#155cb0',
  red: '#e5484d',
  redDark: '#b02a2e',
  ball: '#ffffff',
  ballPatch: '#22252a',
  hud: '#101820',
  hudText: '#ffffff',
  accent: '#ffd23f',
  goalText: '#ffd23f',
  shadow: 'rgba(0,0,0,0.28)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best result is kept between visits (this browser only). */
export const BEST_KEY = 'golden-boot-rush.best';
