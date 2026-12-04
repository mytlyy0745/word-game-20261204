// LETTERSTORM — every tuning number and colour in one place.
// The storm field is 5 columns wide and 8 row-steps tall (DESIGN §7): a tile
// spawns at row 0 and lands when it steps past row 7. The renderer measures
// the field's real size and divides it into 5 columns × 8 rows, so no rule
// below depends on the screen size.

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Five columns; a tile falls in exactly one column. */
export const COLUMNS = 5;

/** Row-steps from spawn (row 0) to the ground: a tile lands after this many steps. */
export const ROWS = 8;

/** Hearts: invalid words cost one; the storm wins at zero. */
export const HEARTS = 3;

/** Flood: a tile landing uncaught adds one; banking a word removes one. */
export const FLOOD_MAX = 10;

/** The word tray holds at most this many caught letters. */
export const TRAY_MAX = 8;

/** A banked word needs at least this many letters. */
export const MIN_WORD = 3;

/** How many falling tiles can exist at once; the pool is allocated once, at boot. */
export const POOL_SIZE = 32;

/** Chance a spawned letter comes from a real word (so words stay spellable). */
export const WORD_LETTER_CHANCE = 0.7;

/** Letters the spawn logic treats as rare: never 3+ of these falling at once. */
export const RARE_LETTERS = new Set(['J', 'Q', 'X', 'Z']);

/** Vowels, for the ~40% vowel target in the spawn stream. */
export const VOWELS = new Set(['A', 'E', 'I', 'O', 'U']);

/** First spawns are scripted from this friendly set, so the first bank is easy
 * (DESIGN §7 onboarding): the letters of CAT, DOG, SUN and RAIN, in order. */
export const ONBOARD_LETTERS = ['C', 'A', 'T', 'D', 'O', 'G', 'S', 'U', 'N', 'R', 'A', 'I', 'N'];

/** Level-up flavour lines, by level (DESIGN §7). */
export const LEVEL_LINES = {
  2: 'THE STORM QUICKENS',
  3: 'RAIN TURNS TO HAIL',
  4: 'THE SKY IS FALLING',
};
export const LEVEL_LINE_DEFAULT = 'FULL LETTERSTORM';

export const PALETTE = {
  backdrop: '#0d1226',
  sky: '#141a33',
  field: '#1a2140',
  panel: '#232c52',
  tile: '#f2c94c',
  tileVowel: '#4fc3f7',
  tileCaught: '#7ee787',
  text: '#eef1f5',
  muted: '#9aa3b8',
  danger: '#e5534b',
  flood: '#3b82f6',
  heart: '#ff6b81',
  accent: '#ffd166',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'letterstorm.best';
