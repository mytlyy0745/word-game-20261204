// Keyboard and pointer input. One-shot presses and catches are queued and
// taken once by the loop, so a press between two frames is never lost and
// never counted twice. Letter keys only mean anything on the play screen —
// the loop decides that; this file just reports what happened.
//
//  Click a tile      catch that letter into the tray
//  Type A–Z          catch the lowest falling tile showing that letter
//  ENTER             bank the tray (or start / restart, off the play screen)
//  BACKSPACE         drop the last tray letter
//  Click a tray slot drop that tray letter
//  ESC               clear the tray (C is a letter key: it catches C)
//  SPACE             start / restart
//  R                 restart from the end screen
//  P                 pause / resume
//  M                 mute / unmute
export function createInput(field, tray) {
  let letters = [];
  let catches = []; // tile ids, clicked in the field
  let removals = []; // tray slot indexes, clicked in the tray
  let submit = false;
  let confirm = false;
  let backspace = false;
  let clear = false;
  let pause = false;
  let mute = false;
  let restart = false;

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const key = event.key;
    if (/^[a-zA-Z]$/.test(key)) {
      // A letter key catches that letter — and P / M / R double as commands
      // (pause / mute / restart); the loop decides by screen which one wins.
      const upper = key.toUpperCase();
      letters.push(upper);
      if (upper === 'P') pause = true;
      else if (upper === 'M') mute = true;
      else if (upper === 'R') restart = true;
    } else if (key === 'Enter') {
      submit = true;
    } else if (key === ' ') {
      confirm = true;
    } else if (key === 'Backspace') {
      backspace = true;
    } else if (key === 'Escape') {
      clear = true;
    } else {
      return;
    }
    event.preventDefault();
  });

  // A key released while the tab is hidden never sends keyup: nothing held
  // here needs releasing, but a blur still drops any queued catch safely.
  window.addEventListener('blur', () => {
    letters = [];
    catches = [];
    removals = [];
  });

  field.addEventListener('pointerdown', (event) => {
    const tile = event.target.closest('.tile');
    if (!tile || !tile.dataset.tileId) return;
    catches.push(Number(tile.dataset.tileId));
  });
  tray.addEventListener('pointerdown', (event) => {
    const slot = event.target.closest('.tray-slot');
    if (!slot) return;
    removals.push([...tray.querySelectorAll('.tray-slot')].indexOf(slot));
  });

  return {
    /** Everything queued since the last call, then cleared. */
    takeActions() {
      const taken = { letters, catches, removals, submit, confirm, backspace, clear, pause, mute, restart };
      letters = [];
      catches = [];
      removals = [];
      submit = false;
      confirm = false;
      backspace = false;
      clear = false;
      pause = false;
      mute = false;
      restart = false;
      return taken;
    },
  };
}
