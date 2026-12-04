// scoring.js — LETTERSTORM scoring, combos, and level speed.
//
// One job: turn a banked word into points, and turn a level into a rain speed.
// Single source of truth for the numbers in DESIGN.md sections 6-8. If this
// file and the design doc ever disagree, this file wins and the doc must be
// updated to match.
//
// Depends only on words.js (for letter values). No DOM, no game state —
// main.js / tray.js call these pure functions and render the results.
//
// NOTE TO PROGRAMMING: scoreWord() returns { points, parts } (an object),
// NOT a bare number. Use `scoreWord(word, combo).points` for the score and
// `scoreWord(word, combo).parts` for the on-screen breakdown. This replaces
// the earlier placeholder, which returned a bare number.

import { LETTER_VALUES } from "./words.js";

// Every 5 banked words the storm levels up: faster rain, level-up banner.
export const WORDS_PER_LEVEL = 5;

// Fall interval (ms) for a tile to drop one row step, by level. Level 1 is a
// gentle 950 ms/step (8 rows to the ground = ~7.6 s to react); each level
// multiplies by 0.88, floored at 380 ms/step (~3.0 s to the ground — still
// fair, but you must already be spelling). Board geometry (5 columns,
// 8 rows) lives in config.js; this file only owns the clock.
export const LEVEL_FALL_MS = [950, 836, 736, 647, 570, 501, 441, 388, 380];

export function fallIntervalMs(level) {
  const l = Math.max(1, Math.floor(level) || 1);
  if (l <= LEVEL_FALL_MS.length) return LEVEL_FALL_MS[l - 1];
  return 380; // floor: the storm never falls faster than 380 ms/step
}

// Milliseconds between spawns, by level: ~1.6 s at level 1 down to ~1.0 s
// at level 9+ (DESIGN.md section 7 table).
export function spawnIntervalMs(level) {
  return Math.max(1000, Math.round(1600 * 0.93 ** (Math.max(1, level) - 1)));
}

// Level reached after banking this many words (0 words -> level 1).
export function levelForWordsBanked(wordsBanked) {
  return 1 + Math.floor(Math.max(0, wordsBanked) / WORDS_PER_LEVEL);
}

// --- Letter points ---------------------------------------------------------
// Value of one letter, by rarity (1-10). Unknown characters are worth 0
// rather than throwing — the tray only ever holds A-Z, but scoring must
// never crash the game.
export function pointsForLetter(letter) {
  if (typeof letter !== "string" || letter.length === 0) return 0;
  return LETTER_VALUES[letter[0].toUpperCase()] ?? 0;
}

// Sum of the letter values in a word (no bonus, no combo).
export function letterSum(word) {
  return String(word || "")
    .toUpperCase()
    .split("")
    .reduce((sum, ch) => sum + pointsForLetter(ch), 0);
}

// --- Length bonus ----------------------------------------------------------
// Longer words occupy more of the 8-letter tray, so they pay more.
// 3 letters +0 · 4 +2 · 5 +5 · 6 +10 · 7 +15 · 8 +25.
export function lengthBonus(word) {
  const len = String(word || "").trim().length;
  if (len <= 3) return 0;
  if (len === 4) return 2;
  if (len === 5) return 5;
  if (len === 6) return 10;
  if (len === 7) return 15;
  return 25; // 8 letters (tray max); longer cannot be banked
}

// --- Combo multiplier ------------------------------------------------------
// combo = consecutive valid banked words, counting the current one.
// 1st valid word scores at combo 1 (x1.00); each further consecutive valid
// word adds x0.25, capped at x3.00 (reached at combo 9). Only an invalid
// bank resets the combo — a landed tile or a cleared tray does not.
// (Design decision, DESIGN.md section 8: flood pressure is punishment
// enough for a miss; the combo is about spelling, not catching.)
export function comboMultiplier(combo) {
  const c = Math.max(1, Math.floor(combo) || 1);
  return Math.min(1 + 0.25 * (c - 1), 3);
}

// --- Scoring a banked word -------------------------------------------------
// scoreWord(word, combo) -> { points, parts }
// parts explains the breakdown so the UI can show it ("STORM! +13" plus the
// maths underneath) and so the judge can see feedback is readable.
//   parts = { word, letters, letterSum, lengthBonus, base, combo,
//             multiplier, points }
//   points = round((letterSum + lengthBonus) * multiplier)
// Worked examples (also DESIGN.md section 6 — keep in sync):
//   CAT   combo 1 -> 5
//   STORM combo 1 -> 12, combo 2 -> 15
//   QUIZ  combo 1 -> 24, combo 5 -> 48
//   JAZZ  combo 3 -> 47
export function scoreWord(word, combo = 1) {
  const clean = String(word || "").trim().toUpperCase();
  const letters = letterSum(clean);
  const bonus = lengthBonus(clean);
  const base = letters + bonus;
  const multiplier = comboMultiplier(combo);
  const points = Math.round(base * multiplier);
  return {
    points,
    parts: {
      word: clean,
      letters: clean.length,
      letterSum: letters,
      lengthBonus: bonus,
      base,
      combo: Math.max(1, Math.floor(combo) || 1),
      multiplier,
      points,
    },
  };
}

// Human-readable breakdown for the bank celebration / HUD, e.g.
//   "STORM: letters 7 + length 5 = 12 x1.25 = 15"
export function describeScore(word, combo = 1) {
  const { parts } = scoreWord(word, combo);
  const mult = parts.multiplier.toFixed(2).replace(/\.?0+$/, "");
  return (
    `${parts.word}: letters ${parts.letterSum} + length ${parts.lengthBonus} ` +
    `= ${parts.base} x${mult} = ${parts.points}`
  );
}
