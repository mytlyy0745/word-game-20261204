// The screenshot scenes behind ?shot=start|play|word|end. Each one plays the
// real rules forward from a fresh game for a fixed number of steps, steered
// by a simple autopilot (catch the next letter of a target word; on defence,
// catch a tile that is about to land and drop it straight back out of the
// tray), so the frame is what a short game really looks like and the same
// seed always gives the same frame.
//
// Staging (DESIGN §11):
//   start — title screen, a few tiles falling behind it.
//   play  — CAT banked (score 5), then R-A-I caught with N falling: tray
//           spells a word in progress, flood 3 (D, O, G landed), score 5.
//   word  — the play scene, then N caught and RAIN banked: "RAIN! +8",
//           combo ×1.25, flood down to 2, tray empty, tiles still falling.
//   end   — words banked with defence, then the autopilot stops catching
//           and the flood buries the town: the flood-loss end screen.
import { STEP, ROWS } from './config.js';
import { SCREEN_END, SCREEN_PLAY, SCREEN_START } from './render.js';

const START_SECONDS = 5;
const PLAY_STOP_SECONDS = 25.5;
const END_LIMIT_SECONDS = 600;

/** Words the end-scene autopilot banks, in order, before it gives up. */
const END_TARGETS = [
  'CAT', 'DOG', 'SUN', 'RAIN', 'MOON', 'TIME', 'FIRE', 'WIND', 'GAME', 'WORD',
  'PLAY', 'KING', 'BEAR', 'WOLF', 'FROG', 'TREE', 'ROCK', 'SAND', 'COLD',
  'DARK', 'BLUE', 'RED', 'FAST', 'JUMP', 'SING', 'LIGHT', 'STORM', 'POWER',
  'FLAME', 'RIVER', 'MAGIC', 'HAPPY', 'EAGLE', 'WHALE', 'PEACH', 'TOWER',
  'FOREST', 'ORANGE', 'CANDY', 'CHEESE', 'KINGDOM', 'QUIZ', 'JAZZ',
];

/** One autopilot step: catch the next letter of `target`; on defence, also
 * catch any tile about to land (and drop it straight back out) so the flood
 * stays down while the word is being built. */
function autopilotStep(game, target, defend) {
  const tray = game.state.tray;
  const word = tray.word();
  if (!target.startsWith(word)) {
    game.clearTray();
    return;
  }
  const next = target[word.length];
  if (next) game.catchLetter(next);
  if (!defend) return;
  for (const tile of game.state.tiles) {
    if (!tile.active || tile.row < ROWS - 2) continue;
    if (tile.letter === next) continue; // catchLetter takes this one
    if (tray.isFull()) continue;
    if (game.catchTile(tile.id) === 'caught') game.removeLast();
  }
}

/** Step the game for `seconds` of game time, autopilot on every step. */
function runFor(game, seconds, target, defend, harmless = false) {
  const steps = Math.round(seconds / STEP);
  for (let index = 0; index < steps; index += 1) {
    if (game.state.over) return;
    if (target) autopilotStep(game, target, defend);
    game.step(STEP, harmless);
  }
}

/**
 * Bank `target` with the autopilot (defence optional). False when the word
 * could not be banked in `maxSeconds` (tray cleared) or the game ended.
 */
function bankTarget(game, target, defend, maxSeconds) {
  const start = game.state.elapsed;
  while (game.state.elapsed - start < maxSeconds) {
    if (game.state.over) return false;
    if (game.state.tray.word() === target) {
      game.submit();
      return !game.state.over;
    }
    autopilotStep(game, target, defend);
    game.step(STEP, false);
  }
  game.clearTray();
  return false;
}

/** The play scene: CAT banked, then R-A-I in the tray with N falling. */
function stagePlay(game) {
  bankTarget(game, 'CAT', false, 20);
  // Hold S, U, N (catch them so they cannot land), clear them, then build RAIN.
  let phase = 'hold';
  const start = game.state.elapsed;
  while (game.state.elapsed - start < 20) {
    if (game.state.over) break;
    if (game.state.tray.word() === 'RAI') break;
    if (phase === 'hold') {
      game.catchLetter('S');
      game.catchLetter('U');
      game.catchLetter('N');
      if (game.state.tray.word() === 'SUN') {
        game.clearTray();
        phase = 'build';
      }
    } else {
      autopilotStep(game, 'RAIN', false);
    }
    game.step(STEP, false);
  }
  // Let the field fill: N and fresh random tiles fall to mid-field.
  while (game.state.elapsed < PLAY_STOP_SECONDS && !game.state.over) game.step(STEP, false);
  game.state.message = { text: 'Catch letters — spell a word!', kind: 'info' };
}

/** The word scene: the play scene, then N caught and RAIN banked. */
function stageWord(game) {
  stagePlay(game);
  if (!game.state.over) {
    game.catchLetter('N');
    game.submit();
  }
}

/** The end scene: bank words with defence, then stop catching and drown.
 * Each target gets 25 s — a letter drought (a rare letter not spawning)
 * moves on to the next word instead of stalling the scene. */
function stageEnd(game) {
  let banked = 0;
  for (const target of END_TARGETS) {
    if (game.state.over || banked >= 8) break;
    if (bankTarget(game, target, true, 25)) banked += 1;
  }
  runFor(game, END_LIMIT_SECONDS, null, false);
}

/**
 * Set `game` to the named scene (start, play, word or end; any other name is
 * start) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, game) {
  game.reset();
  if (name === 'play') {
    stagePlay(game);
    return { screen: SCREEN_PLAY, best: game.state.score };
  }
  if (name === 'word') {
    stageWord(game);
    return { screen: SCREEN_PLAY, best: game.state.score };
  }
  if (name === 'end') {
    stageEnd(game);
    return { screen: SCREEN_END, best: game.state.score };
  }
  runFor(game, START_SECONDS, null, false, true);
  // The title screen's backdrop: harmless rain, nothing lands, nothing scores.
  return { screen: SCREEN_START, best: 0 };
}
