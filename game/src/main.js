// Boot and the one loop: input is read every frame, the storm advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between four screens:
// start, play, paused and end.
//
// ?seed=N fixes the falling pattern. ?shot=start|play|word|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createGame, EVENT_OVER } from './storm.js';
import { createInput } from './input.js';
import { createRenderer, SCREEN_END, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_START } from './render.js';
import { stageShot } from './shots.js';
import { audio } from './audio.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

/** Guarded sound calls: audio is synthesized WebAudio, and a failed note must never break the loop. */
const sound = {
  ensure() { try { audio?.ensure?.(); } catch { /* sound is optional */ } },
  catch(length) { try { audio?.catch?.(length); } catch { /* sound is optional */ } },
  valid(combo) { try { audio?.valid?.(combo); } catch { /* sound is optional */ } },
  invalid() { try { audio?.invalid?.(); } catch { /* sound is optional */ } },
  levelUp() { try { audio?.levelUp?.(); } catch { /* sound is optional */ } },
  gameOver() { try { audio?.gameOver?.(); } catch { /* sound is optional */ } },
  click() { try { audio?.click?.(); } catch { /* sound is optional */ } },
};

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const field = document.getElementById('storm-field');
const trayEl = document.getElementById('tray');
const game = createGame(createRandom(seed));
const renderer = createRenderer();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, game);
  let painted = 0;
  function paint() {
    renderer.draw(game.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(field, trayEl);
  let screen = SCREEN_START;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let muted = false;

  function startGame() {
    sound.ensure();
    sound.click();
    game.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
  }

  function endGame() {
    screen = SCREEN_END;
    sound.gameOver();
    if (game.state.score > best) {
      best = game.state.score;
      saveBest(best);
    }
  }

  function setMuted(next) {
    muted = next;
    try { audio?.setMuted?.(muted); } catch { /* sound is optional */ }
    const button = document.getElementById('mute-button');
    if (button) {
      button.textContent = muted ? 'SOUND: OFF' : 'SOUND: ON';
      button.setAttribute('aria-pressed', String(!muted));
    }
  }

  /** Bank the tray (ENTER / BANK WORD): score it, sound it, end the game if it ended. */
  function bank() {
    sound.ensure();
    const result = game.submit();
    if (result.status === 'valid') sound.valid(game.state.combo);
    else if (result.status === 'invalid') sound.invalid();
    if (result.levelUp) sound.levelUp();
    if (game.state.over) endGame();
  }

  function react(events) {
    // step() can only end the game (a landing filling the flood); banking is
    // handled by bank() above, with its own sounds.
    if (events & EVENT_OVER) endGame();
  }

  function handleActions() {
    const actions = input.takeActions();
    if (screen === SCREEN_START) {
      if (actions.mute) setMuted(!muted);
      if (actions.confirm || actions.submit) startGame();
      return;
    }
    if (screen === SCREEN_END) {
      if (actions.mute) setMuted(!muted);
      if (actions.confirm || actions.submit || actions.restart) startGame();
      return;
    }
    if (screen === SCREEN_PAUSED) {
      if (actions.mute) setMuted(!muted);
      if (actions.pause || actions.confirm) {
        screen = SCREEN_PLAY;
        game.state.message = { text: 'Catch letters — spell a word!', kind: 'info' };
      }
      return;
    }
    // SCREEN_PLAY. P pauses (and is not also caught as a letter); M mutes
    // (and is not also caught); R stays a letter here — it only restarts
    // from the end screen. ESC clears the tray; C catches the letter C.
    if (actions.pause) {
      screen = SCREEN_PAUSED;
      game.state.message = { text: 'PAUSED — press P to resume.', kind: 'info' };
      return;
    }
    if (actions.mute) setMuted(!muted);
    const letters = actions.mute ? actions.letters.filter((letter) => letter !== 'M') : actions.letters;
    for (const letter of letters) {
      const caught = game.catchLetter(letter);
      if (caught === 'caught') {
        sound.ensure();
        sound.catch(game.state.tray.size());
      } else if (caught === 'full') {
        game.state.message = { text: 'Tray is full (8 letters) — bank it or clear it!', kind: 'bad' };
      }
    }
    for (const id of actions.catches) {
      const caught = game.catchTile(id);
      if (caught === 'caught') {
        sound.ensure();
        sound.catch(game.state.tray.size());
      } else if (caught === 'full') {
        game.state.message = { text: 'Tray is full (8 letters) — bank it or clear it!', kind: 'bad' };
      }
    }
    for (const index of actions.removals) game.removeTrayAt(index);
    if (actions.backspace) game.removeLast();
    if (actions.clear) {
      game.clearTray();
      game.state.message = { text: 'Tray cleared — catch some letters!', kind: 'info' };
    }
    if (actions.submit) bank();
  }

  function step() {
    if (screen === SCREEN_START) {
      // Attract mode: rain falls behind the title, nothing lands, nothing scores.
      game.step(STEP, true);
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    const events = game.step(STEP, false);
    react(events);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_START || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_START || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(game.state, screen, best);
  }

  // Buttons (one-shot, direct listeners): start, bank, clear, restart, mute.
  document.getElementById('start-button')?.addEventListener('click', () => {
    if (screen === SCREEN_START) startGame();
  });
  document.getElementById('submit-button')?.addEventListener('click', () => {
    if (screen !== SCREEN_PLAY) return;
    bank();
  });
  document.getElementById('clear-button')?.addEventListener('click', () => {
    if (screen !== SCREEN_PLAY) return;
    sound.click();
    game.clearTray();
    game.state.message = { text: 'Tray cleared — catch some letters!', kind: 'info' };
  });
  document.getElementById('restart-button')?.addEventListener('click', () => {
    if (screen === SCREEN_END) startGame();
  });
  document.getElementById('mute-button')?.addEventListener('click', () => {
    sound.ensure();
    setMuted(!muted);
  });

  // Leaving the tab pauses a running game rather than letting letters fall unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      game.state.message = { text: 'PAUSED — press P to resume.', kind: 'info' };
    }
  });

  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
