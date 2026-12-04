// LETTERSTORM — sound effects, synthesized live with WebAudio.
// No audio files, no network, no samples, no external references.
// Everything here is an original oscillator envelope; there is no music
// loop, only short SFX, so the game stays quiet by default and never
// annoys the player.
//
// Usage (Programming wires the calls; see AUDIO.md):
//   import { audio } from './audio.js';
//   audio.ensure();            // call inside a user gesture (click / keydown)
//   audio.catch(trayLength);   // a letter is caught into the tray
//   audio.valid(combo);        // a word banks (combo = consecutive valid words)
//   audio.invalid();           // the tray is not a word
//   audio.levelUp();           // every 5 banked words
//   audio.gameOver();          // the storm wins
//   audio.click();             // UI buttons
//   audio.setMuted(true);      // mute toggle; audio.muted reads the state

let ctx = null; // created lazily by ensure(), never before a user gesture
let master = null;
let muted = false;

/** Create (or resume) the shared AudioContext. Safe to call any time. */
function ensure() {
  try {
    if (typeof window === 'undefined') return false;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    if (!ctx) {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.15; // modest master level
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx.state === 'running';
  } catch {
    return false;
  }
}

/** True only when sound can actually be heard right now. */
function ready() {
  return !muted && ctx !== null && master !== null && ctx.state === 'running';
}

/**
 * One short oscillator note with a fast attack and an exponential decay.
 * `when` is an offset in seconds from now; `slideTo` glides the pitch.
 */
function tone(freq, { type = 'sine', dur = 0.12, vol = 0.5, attack = 0.005, when = 0, slideTo = null } = {}) {
  if (!ready()) return;
  try {
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(30, freq), t0);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, vol), t0 + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  } catch {
    // A failed note must never break the game loop.
  }
}

/** Catch blip: bright triangle ping, a semitone-ish step higher per tray letter. */
function catchSound(trayLength = 0) {
  const step = Math.max(0, Math.min(8, trayLength | 0));
  const base = 620 * Math.pow(2, step / 12);
  tone(base, { type: 'triangle', dur: 0.09, vol: 0.5, slideTo: base * 1.25 });
}

/** Valid-word chime: a rising 3-note arpeggio; higher and brighter with combo. */
function validSound(combo = 0) {
  const c = Math.max(0, Math.min(10, combo | 0));
  const root = 523.25 * Math.pow(2, Math.min(c, 6) / 12); // C5, up to ~a semitone per combo
  const notes = [1, 1.25, 1.5]; // root, major third, fifth — a plain major triad
  notes.forEach((ratio, i) => {
    tone(root * ratio, { type: 'sine', dur: 0.22, vol: 0.5, when: i * 0.07 });
    if (c >= 3) tone(root * ratio * 2, { type: 'triangle', dur: 0.14, vol: 0.18, when: i * 0.07 });
  });
}

/** Invalid-word buzz: soft low square-ish thud, deliberately dull, never harsh. */
function invalidSound() {
  tone(140, { type: 'sawtooth', dur: 0.18, vol: 0.22, slideTo: 90 });
  tone(70, { type: 'sine', dur: 0.2, vol: 0.35 });
}

/** Level-up fanfare: four quick rising notes, ending on a bright sparkle. */
function levelUpSound() {
  const seq = [523.25, 659.25, 783.99, 1046.5]; // C5 E5 G5 C6
  seq.forEach((freq, i) => {
    tone(freq, { type: 'triangle', dur: 0.16, vol: 0.5, when: i * 0.08 });
  });
  tone(1568, { type: 'sine', dur: 0.3, vol: 0.25, when: seq.length * 0.08 });
}

/** Game over: three short descending notes, low and quiet. */
function gameOverSound() {
  const seq = [392, 311.13, 233.08]; // G4 Eb4 Bb3
  seq.forEach((freq, i) => {
    tone(freq, { type: 'sine', dur: 0.28, vol: 0.45, when: i * 0.16 });
  });
}

/** UI click: a tiny 2 ms blip — felt, not heard. */
function clickSound() {
  tone(900, { type: 'sine', dur: 0.04, vol: 0.25 });
}

export const audio = {
  /** Create/resume the AudioContext. Call from a user gesture first. */
  ensure,

  /** A letter is caught. Optional trayLength (0-8) raises the pitch slightly. */
  catch(trayLength = 0) {
    catchSound(trayLength);
  },

  /** A word banks. Optional combo (consecutive valid words) brightens the chime. */
  valid(combo = 0) {
    validSound(combo);
  },

  /** The tray is not a valid word. */
  invalid() {
    invalidSound();
  },

  /** Every 5 banked words. */
  levelUp() {
    levelUpSound();
  },

  /** The storm wins. */
  gameOver() {
    gameOverSound();
  },

  /** UI button click. */
  click() {
    clickSound();
  },

  /** Mute on/off. In-memory only; nothing is persisted. */
  setMuted(m) {
    muted = !!m;
  },

  get muted() {
    return muted;
  },
};
