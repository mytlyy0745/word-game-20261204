// LETTERSTORM — the storm itself: falling tiles, spawning, catching,
// banking, flood, hearts, levels and game over. No drawing and no browser
// in it: step() advances one fixed step and returns what happened as bit
// flags, so the caller can react (sound, announcements) without the storm
// knowing about screens. Nothing here allocates after createGame returns.
import {
  COLUMNS, ROWS, HEARTS, FLOOD_MAX, MIN_WORD, POOL_SIZE,
  WORD_LETTER_CHANCE, RARE_LETTERS, VOWELS, ONBOARD_LETTERS,
  LEVEL_LINES, LEVEL_LINE_DEFAULT,
} from './config.js';
import { WORDS } from './words.js';
import {
  scoreWord, pointsForLetter, fallIntervalMs, spawnIntervalMs,
  levelForWordsBanked, comboMultiplier,
} from './scoring.js';
import { createTray, bankWord } from './tray.js';

export const EVENT_CAUGHT = 1;
export const EVENT_LAND = 2;
export const EVENT_VALID = 4;
export const EVENT_INVALID = 8;
export const EVENT_LEVELUP = 16;
export const EVENT_OVER = 32;

/** How long, in game seconds, a bank celebration / tray flash / banner stays up. */
const CELEBRATION_SECONDS = 2.0;
const FLASH_SECONDS = 0.6;
const BANNER_SECONDS = 1.6;

/** A tile is "about to land" this many rows above the ground. */
const HOT_ROWS = 2;

const VOWEL_LIST = 'AEIOU';
/** Common letters, for the fallback draw when a rare letter is capped. */
const COMMON_LETTERS = 'ETAOINSHRDLU';

export function createGame(random) {
  const tray = createTray();
  const tiles = [];
  for (let index = 0; index < POOL_SIZE; index += 1) {
    tiles.push({ active: false, id: 0, letter: 'A', points: 1, column: 0, row: 0, timer: 0 });
  }
  let nextId = 1;

  const state = {
    tiles, tray,
    score: 0, level: 1, words: 0, combo: 0, hearts: HEARTS, flood: 0,
    bestWord: null, // { word, points }
    elapsed: 0, over: false, overReason: null, // 'flood' | 'hearts'
    spawnTimer: 0, onboardIndex: 0,
    message: { text: 'Catch letters — spell a word!', kind: 'info' },
    celebration: null, // { word, points, combo, multiplier, isBest, parts }
    flash: null, // { kind: 'invalid' | 'banked', until }
    banner: null, // { text, until }
  };

  function reset() {
    for (const tile of tiles) tile.active = false;
    tray.clear();
    state.score = 0;
    state.level = 1;
    state.words = 0;
    state.combo = 0;
    state.hearts = HEARTS;
    state.flood = 0;
    state.bestWord = null;
    state.elapsed = 0;
    state.over = false;
    state.overReason = null;
    state.spawnTimer = 0;
    state.onboardIndex = 0;
    state.message = { text: 'Catch letters — spell a word!', kind: 'info' };
    state.celebration = null;
    state.flash = null;
    state.banner = null;
  }

  function freeTile() {
    for (let index = 0; index < tiles.length; index += 1) if (!tiles[index].active) return tiles[index];
    return null;
  }

  /** How many rare letters (J/Q/X/Z) are falling right now. */
  function rareFalling() {
    let count = 0;
    for (const tile of tiles) if (tile.active && RARE_LETTERS.has(tile.letter)) count += 1;
    return count;
  }

  /**
   * The next spawned letter. The first spawns are scripted (ONBOARD_LETTERS:
   * CAT, DOG, SUN, RAIN) so the first bank is easy; after that ~40% vowels,
   * and most letters come from real words so a word is almost always
   * formable. Never 3+ rare letters falling at once.
   */
  function pickLetter() {
    if (state.onboardIndex < ONBOARD_LETTERS.length) return ONBOARD_LETTERS[state.onboardIndex++];
    let letter;
    const roll = random();
    if (roll < 0.12) {
      letter = VOWEL_LIST[Math.floor(random() * VOWEL_LIST.length)];
    } else if (roll < 0.12 + WORD_LETTER_CHANCE) {
      const word = WORDS[Math.floor(random() * WORDS.length)];
      letter = word[Math.floor(random() * word.length)].toUpperCase();
    } else {
      letter = COMMON_LETTERS[Math.floor(random() * COMMON_LETTERS.length)];
    }
    if (RARE_LETTERS.has(letter) && rareFalling() >= 2) {
      letter = COMMON_LETTERS[Math.floor(random() * COMMON_LETTERS.length)];
    }
    return letter;
  }

  /** Spawn one tile in a random column whose top row is free. */
  function spawnTile() {
    const freeColumns = [];
    for (let column = 0; column < COLUMNS; column += 1) {
      let blocked = false;
      for (const tile of tiles) {
        if (tile.active && tile.column === column && tile.row === 0) { blocked = true; break; }
      }
      if (!blocked) freeColumns.push(column);
    }
    if (freeColumns.length === 0) return;
    const tile = freeTile();
    if (tile === null) return;
    const letter = pickLetter();
    tile.active = true;
    tile.id = nextId++;
    tile.letter = letter;
    tile.points = pointsForLetter(letter);
    tile.column = freeColumns[Math.floor(random() * freeColumns.length)];
    tile.row = 0;
    tile.timer = 0;
  }

  /** Catch one active tile into the tray: 'caught', 'full' or 'none'. */
  function catchTileObject(tile) {
    if (!tile || !tile.active) return 'none';
    if (tray.isFull()) return 'full';
    tile.active = false;
    tray.add(tile.letter);
    return 'caught';
  }

  /** Catch a tile by its id (a click on it). */
  function catchTile(id) {
    for (const tile of tiles) {
      if (tile.active && tile.id === id) return catchTileObject(tile);
    }
    return 'none';
  }

  /**
   * Catch a letter key: the lowest falling tile showing that letter (nearest
   * the ground first; leftmost on a tie). Returns 'caught', 'full' or 'none'.
   */
  function catchLetter(letter) {
    const upper = letter.toUpperCase();
    let best = null;
    for (const tile of tiles) {
      if (!tile.active || tile.letter !== upper) continue;
      if (best === null || tile.row > best.row || (tile.row === best.row && tile.column < best.column)) best = tile;
    }
    return catchTileObject(best);
  }

  /** Empty the tray; the letters are lost (CLEAR). No penalty. */
  function clearTray() {
    tray.clear();
  }

  /** Drop the last caught letter (BACKSPACE). */
  function removeLast() {
    return tray.removeLast();
  }

  /** Drop the tray letter at `index` (click a tray letter). */
  function removeTrayAt(index) {
    return tray.removeAt(index);
  }

  /**
   * Bank the tray (ENTER / BANK WORD). Returns the bankWord result plus the
   * applied effects. Valid: points, combo+1, flood −1, maybe level-up.
   * Invalid: −1 heart, combo reset, tray cleared. Short: no penalty, tray kept.
   */
  function submit() {
    const result = bankWord(tray, state.combo + 1);
    if (result.status === 'empty') {
      state.message = { text: 'Catch some letters first!', kind: 'info' };
      return result;
    }
    if (result.status === 'short') {
      state.message = { text: `"${result.word}" is too short — words need ${MIN_WORD}+ letters`, kind: 'bad' };
      state.flash = { kind: 'invalid', until: state.elapsed + FLASH_SECONDS };
      return result;
    }
    if (result.status === 'invalid') {
      state.hearts -= 1;
      state.combo = 0;
      tray.clear();
      state.celebration = null;
      state.flash = { kind: 'invalid', until: state.elapsed + FLASH_SECONDS };
      state.message = { text: `"${result.word}" is NOT A WORD — minus 1 heart!`, kind: 'bad' };
      if (state.hearts <= 0) {
        state.hearts = 0;
        state.over = true;
        state.overReason = 'hearts';
        return { ...result, over: true, reason: 'hearts' };
      }
      return result;
    }
    // Valid word: score it at the new combo, then apply the bank.
    const scoring = result.scoring;
    state.combo += 1;
    state.score += scoring.points;
    state.words += 1;
    state.flood = Math.max(0, state.flood - 1);
    const isBest = state.bestWord === null || scoring.points > state.bestWord.points;
    if (isBest) state.bestWord = { word: scoring.parts.word, points: scoring.points };
    tray.clear();
    state.celebration = {
      word: scoring.parts.word, points: scoring.points,
      combo: state.combo, multiplier: scoring.parts.multiplier,
      isBest, parts: scoring.parts, at: state.elapsed,
    };
    state.flash = { kind: 'banked', until: state.elapsed + FLASH_SECONDS };
    state.message = {
      text: `${scoring.parts.word}! +${scoring.points} points — combo ×${formatMultiplier(state.combo)}${isBest ? ' — NEW BEST WORD!' : ''}`,
      kind: 'banked',
    };
    const newLevel = levelForWordsBanked(state.words);
    if (newLevel > state.level) {
      state.level = newLevel;
      const line = LEVEL_LINES[newLevel] ?? LEVEL_LINE_DEFAULT;
      state.banner = { text: `LEVEL ${newLevel} — ${line}`, until: state.elapsed + BANNER_SECONDS };
      return { ...result, levelUp: true, level: newLevel };
    }
    return result;
  }

  /** Combo multiplier as shown in the HUD: ×1, ×1.25, ×1.5, … */
  function formatMultiplier(combo) {
    return String(comboMultiplier(combo)).replace(/\.?0+$/, '');
  }

  /**
   * One fixed step. Tiles fall one row per fall interval; a tile that steps
   * past the last row lands (flood +1, or just vanishes when `harmless` —
   * the title screen's backdrop). Returns what happened as EVENT_* flags.
   */
  function step(dt, harmless) {
    let events = 0;
    if (state.over) return events;
    state.elapsed += dt;

    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      spawnTile();
      state.spawnTimer += spawnIntervalMs(state.level) / 1000;
    }

    const fallSeconds = fallIntervalMs(state.level) / 1000;
    for (const tile of tiles) {
      if (!tile.active) continue;
      tile.timer += dt;
      while (tile.timer >= fallSeconds) {
        tile.timer -= fallSeconds;
        tile.row += 1;
        if (tile.row >= ROWS) {
          tile.active = false;
          if (!harmless) {
            state.flood += 1;
            events |= EVENT_LAND;
            if (state.flood >= FLOOD_MAX) {
              state.flood = FLOOD_MAX;
              state.over = true;
              state.overReason = 'flood';
              events |= EVENT_OVER;
            }
          }
          break;
        }
      }
      if (events & EVENT_OVER) break;
    }

    if (state.flash && state.elapsed > state.flash.until) state.flash = null;
    if (state.banner && state.elapsed > state.banner.until) state.banner = null;
    if (state.celebration && state.elapsed > state.celebration.at + CELEBRATION_SECONDS) state.celebration = null;
    return events;
  }

  reset();
  return {
    state, reset, step, submit,
    catchTile, catchLetter, clearTray, removeLast, removeTrayAt,
    /** True when the tile is two rows from the ground (ART's .tile--hot). */
    isHot(tile) {
      return tile.row >= ROWS - HOT_ROWS;
    },
    formatMultiplier,
  };
}
