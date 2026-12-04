// The screenshot scenes behind ?shot=start|play|word|end. Each one plays the
// real rules forward from a fresh game for a fixed number of steps, steered
// by a simple autopilot (catch the next letter of a target word; on defence,
// catch a tile that is about to land and drop it straight back out of the
// tray), so the frame is what a short game really looks like and the same
// seed always gives the same frame.
//
// Staging (DESIGN §11):
//   start — title screen, a few tiles falling behind it.
//   play  — CAT banked (score 5), then STORM caught and held in the tray
//           with 5 tiles falling across all 5 columns, flood 3, score 5.
//   word  — the play scene, then STORM banked: "STORM! +15", combo ×1.25,
//           flood down to 2, tray empty, tiles still falling.
//   end   — 12 words banked with defence (212 points, level 3), then the
//           autopilot stops catching and the flood buries the town.
import { COLUMNS, STEP, ROWS } from './config.js';
import { SCREEN_END, SCREEN_PLAY, SCREEN_START } from './render.js';

const START_SECONDS = 5;
const END_LIMIT_SECONDS = 600;
/** Budget per word while the end-scene autopilot banks: a specific letter
 * takes ~20-80 s to spawn after onboarding, so 25 s starved it (the old
 * run banked only 5 words, then failed 20 targets in a row). */
const END_BANK_SECONDS = 240;
/** Budget for building STORM in the play scene (M is a rare spawn). */
const PLAY_BUILD_SECONDS = 300;
/** The play scene's fill phase scans this long for a dense frame. */
const PLAY_FILL_SECONDS = 300;

/** Words the end-scene autopilot banks, in order, before it gives up.
 * All are in words.js and use common letters only, so every one banks
 * inside its budget on seed 1: 12 words, 212 points, level 3. */
const END_TARGETS = [
  'CAT', 'DOG', 'SUN', 'RAIN', 'SAND', 'LAND', 'STAR', 'TONE', 'STONE',
  'ALONE', 'SOUND', 'TRAIL',
];
/** How many words the end run banks before it gives up and drowns. */
const END_BANK_CAP = 12;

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
 * could not be banked in `maxSeconds` (tray cleared), the bank was not a
 * valid word, or the game ended.
 */
function bankTarget(game, target, defend, maxSeconds) {
  const start = game.state.elapsed;
  while (game.state.elapsed - start < maxSeconds) {
    if (game.state.over) return false;
    if (game.state.tray.word() === target) {
      const result = game.submit();
      return result.status === 'valid' && !game.state.over;
    }
    autopilotStep(game, target, defend);
    game.step(STEP, false);
  }
  game.clearTray();
  return false;
}

/** The play scene: CAT banked, then STORM caught and held in the tray with
 * a dense field — 5 tiles across all 5 columns, none clipped at the ground
 * line — flood 3, score 5. */
function stagePlay(game) {
  bankTarget(game, 'CAT', false, 20);
  // Build STORM with defence (the flood stays down while M, a rare spawn, arrives).
  const buildStart = game.state.elapsed;
  while (game.state.elapsed - buildStart < PLAY_BUILD_SECONDS) {
    if (game.state.over) break;
    if (game.state.tray.word() === 'STORM') break;
    autopilotStep(game, 'STORM', true);
    game.step(STEP, false);
  }
  // Fill the field: let tiles land until the flood reads 3, then defend only
  // the last row (about to land) so the flood holds at 3 while the field
  // refills. Stop at the first frame with 5+ tiles across all 5 columns and
  // none at row 7 — a tile at the ground line is clipped by the field edge
  // and reads as a glitch at thumbnail size. At level 1 at most ~5 tiles
  // can be falling at once, so 5 tiles is the dense frame.
  const fillStart = game.state.elapsed;
  while (game.state.elapsed - fillStart < PLAY_FILL_SECONDS && !game.state.over) {
    if (game.state.flood >= 3) {
      for (const tile of game.state.tiles) {
        if (!tile.active || tile.row < ROWS - 1) continue;
        if (game.state.tray.isFull()) continue;
        if (game.catchTile(tile.id) === 'caught') game.removeLast();
      }
    }
    game.step(STEP, false);
    const state = game.state;
    if (state.tray.word() !== 'STORM') break;
    const active = state.tiles.filter((tile) => tile.active);
    const columns = new Set(active.map((tile) => tile.column));
    const lowest = active.reduce((max, tile) => Math.max(max, tile.row), -1);
    if (state.flood === 3 && state.score === 5 && state.words === 1
      && active.length >= 5 && columns.size === COLUMNS && lowest <= ROWS - 2) break;
  }
  game.state.message = { text: 'STORM is ready — bank it!', kind: 'info' };
}

/** The word scene: the play scene, then STORM banked: "STORM! +15",
 * combo ×1.25, flood down to 2, tray empty, tiles still falling. */
function stageWord(game) {
  stagePlay(game);
  if (!game.state.over) game.submit();
}

/** The end scene: bank words with defence, then stop catching and drown.
 * Each target gets END_BANK_SECONDS — a letter drought (a rare letter not
 * spawning) moves on to the next word instead of stalling the scene. */
function stageEnd(game) {
  let banked = 0;
  for (const target of END_TARGETS) {
    if (game.state.over || banked >= END_BANK_CAP) break;
    if (bankTarget(game, target, true, END_BANK_SECONDS)) banked += 1;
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
