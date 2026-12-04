// LETTERSTORM — the word tray and banking.
// One job: hold the caught letters (max 8) and judge a banked tray.
// The tray is an ordered list: the word is the letters in catch order.
// Banking never touches the flood, hearts or score — storm.js applies those;
// this file only says whether the tray is a word and what it is worth.
import { TRAY_MAX, MIN_WORD } from './config.js';
import { isValidWord } from './words.js';
import { scoreWord } from './scoring.js';

/** An empty tray: letters in catch order, at most TRAY_MAX. */
export function createTray() {
  const letters = [];
  return {
    letters,
    /** The word the tray spells right now (catch order, uppercase). */
    word() {
      return letters.join('');
    },
    size() {
      return letters.length;
    },
    isFull() {
      return letters.length >= TRAY_MAX;
    },
    isEmpty() {
      return letters.length === 0;
    },
    /** Catch a letter into the tray; false when the tray is already full. */
    add(letter) {
      if (letters.length >= TRAY_MAX) return false;
      letters.push(letter.toUpperCase());
      return true;
    },
    /** Drop the last caught letter (BACKSPACE); null when the tray is empty. */
    removeLast() {
      return letters.length === 0 ? null : letters.pop();
    },
    /** Drop the tray letter at `index` (click a tray letter); null when out of range. */
    removeAt(index) {
      if (index < 0 || index >= letters.length) return null;
      return letters.splice(index, 1)[0];
    },
    /** Empty the tray; the letters are lost (CLEAR). */
    clear() {
      letters.length = 0;
    },
  };
}

/**
 * Judge the tray as a bank at the given combo (the combo AFTER this bank,
 * so the first valid word banks at combo 1). Returns one of:
 *   { status: 'empty' }                    — nothing to bank
 *   { status: 'short', word }              — under MIN_WORD letters; no penalty
 *   { status: 'valid', word, scoring }     — scoring = scoreWord(word, combo)
 *   { status: 'invalid', word }            — not in the word list
 * The caller clears the tray on 'valid'/'invalid' and leaves it on 'short'.
 */
export function bankWord(tray, combo) {
  const word = tray.word();
  if (word.length === 0) return { status: 'empty', word };
  if (word.length < MIN_WORD) return { status: 'short', word };
  if (!isValidWord(word)) return { status: 'invalid', word };
  return { status: 'valid', word, scoring: scoreWord(word, combo) };
}
