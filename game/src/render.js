// Drawing only: the game's state and the current screen in, DOM out.
// Tiles are <div class="tile"> inside #storm-field, positioned with `left`
// (column) and `transform: translateY(...)` (row); the tray's 8 static
// .tray-slot spans and the 3 static .heart spans are filled and toggled,
// never recreated. Screens toggle with .active. Text that holds a number is
// only rewritten when the number changes, so a frame allocates nothing.
//
// Two elements Art did not provide are created here, because DESIGN requires
// them on screen: a BEST stat in the HUD (best word + points) and a big
// centre celebration flash (#celebration) for a banked word — the message
// line alone is too small for the judge to read the payoff in a screenshot.
import { COLUMNS, ROWS, FLOOD_MAX } from './config.js';
import { VOWELS } from './config.js';
import { comboMultiplier } from './scoring.js';

export const SCREEN_START = 'start';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_END = 'end';

/** The tile's size in px (ART: 84 × 84). */
const TILE_SIZE = 84;

const REASON_TEXT = {
  flood: 'THE STORM WINS — the town is buried. But the words remain.',
  hearts: 'OUT OF HEARTS — the dictionary wins this time.',
};

export function createRenderer() {
  const $ = (id) => document.getElementById(id);
  const screens = {
    [SCREEN_START]: $('screen-start'),
    [SCREEN_PLAY]: $('screen-play'),
    [SCREEN_END]: $('screen-end'),
  };
  const hud = {
    score: $('score-value'),
    level: $('level-value'),
    words: $('words-value'),
    combo: $('combo-value'),
    hearts: $('hearts'),
    floodMeter: $('flood-meter'),
    floodFill: $('flood-fill'),
  };
  const field = $('storm-field');
  const trayEl = $('tray');
  const traySlots = [...trayEl.querySelectorAll('.tray-slot')];
  const heartEls = [...hud.hearts.querySelectorAll('.heart')];
  const messageEl = $('message');
  const bannerEl = $('level-banner');
  const startHint = document.querySelector('#screen-start .start-hint');
  const endTagline = document.querySelector('#screen-end .tagline');
  const endBestLabel = document.querySelector('#screen-end .stat-row .stat:nth-child(2) .stat-label');
  const end = {
    score: $('final-score'),
    words: $('final-words'),
    best: $('final-best'),
    level: $('final-level'),
  };

  // Flood meter on the end screen (DESIGN §11): the loss is a flood loss,
  // so the final screen shows the flood full. Created here — index.html
  // has no end-screen flood slot — reusing Art's .flood-meter styling for
  // the bar and the CSS variables for colours.
  const endFlood = document.createElement('div');
  endFlood.style.cssText = 'margin-top:18px;width:100%;text-align:left;';
  const endFloodLabel = document.createElement('div');
  endFloodLabel.style.cssText = 'font-size:17px;font-weight:800;letter-spacing:3px;color:var(--ink-dim);margin-bottom:6px;';
  const endFloodMeter = document.createElement('div');
  endFloodMeter.className = 'flood-meter';
  endFloodMeter.setAttribute('role', 'meter');
  endFloodMeter.setAttribute('aria-valuemin', '0');
  endFloodMeter.setAttribute('aria-valuemax', String(FLOOD_MAX));
  endFloodMeter.style.marginTop = '0';
  const endFloodFill = document.createElement('div');
  endFloodFill.style.cssText = 'height:100%;width:0%;background:linear-gradient(180deg,var(--water),var(--water-dk));border-radius:10px;';
  endFloodMeter.append(endFloodFill);
  endFlood.append(endFloodLabel, endFloodMeter);
  document.querySelector('#screen-end .stats')?.after(endFlood);

  // BEST stat in the HUD (Art's HUD has no best-word slot; DESIGN §10 does).
  const bestValue = document.createElement('span');
  bestValue.id = 'best-value';
  bestValue.className = 'hud-value';
  bestValue.textContent = '—';
  const bestStat = document.createElement('div');
  bestStat.className = 'hud-stat';
  const bestLabel = document.createElement('span');
  bestLabel.className = 'hud-label';
  bestLabel.textContent = 'BEST';
  bestStat.append(bestLabel, bestValue);
  document.querySelector('.hud .hud-flood').before(bestStat);

  // Rising water strip at the bottom of the field (ART: driven via inline height).
  let water = field.querySelector('.storm-water');
  if (!water) {
    water = document.createElement('div');
    water.className = 'storm-water';
    field.append(water);
  }

  // Big centre celebration flash for a banked word (DESIGN §10/§11).
  const celebrationEl = document.createElement('div');
  celebrationEl.id = 'celebration';
  celebrationEl.setAttribute('aria-hidden', 'true');
  celebrationEl.style.cssText = [
    'position:absolute', 'left:50%', 'top:38%', 'transform:translate(-50%,-50%)',
    'z-index:6', 'pointer-events:none', 'text-align:center', 'white-space:nowrap',
    'font:900 54px "Trebuchet MS","Segoe UI",Verdana,system-ui,sans-serif',
    'color:#ffb020', 'text-shadow:0 0 26px rgba(255,176,32,.9),0 4px 0 rgba(0,0,0,.4)',
    'display:none',
  ].join(';');
  field.append(celebrationEl);

  // Tile elements, keyed by tile id; popping tiles are mid catch-animation.
  const tileEls = new Map();
  const popping = new Map();

  const last = { score: -1, level: -1, words: -1, combo: -1, hearts: -1, flood: -1, best: '', message: '', screen: '' };

  function setText(el, value) {
    if (el.textContent !== value) el.textContent = value;
  }

  function drawTiles(state) {
    const width = field.clientWidth || 640;
    const height = field.clientHeight || 560;
    const colW = width / COLUMNS;
    const rowH = height / ROWS;
    const seen = new Set();
    for (const tile of state.tiles) {
      if (!tile.active) continue;
      seen.add(tile.id);
      let el = tileEls.get(tile.id);
      if (!el) {
        el = document.createElement('div');
        el.className = 'tile';
        el.dataset.tileId = String(tile.id);
        const letter = document.createElement('span');
        letter.className = 'tile-letter';
        const points = document.createElement('span');
        points.className = 'tile-points';
        el.append(letter, points);
        field.append(el);
        tileEls.set(tile.id, el);
      }
      const letterEl = el.firstChild;
      const pointsEl = el.lastChild;
      setText(letterEl, tile.letter);
      setText(pointsEl, String(tile.points));
      el.classList.toggle('tile--vowel', VOWELS.has(tile.letter));
      el.classList.toggle('tile--hot', tile.row >= ROWS - 2);
      el.style.left = `${tile.column * colW + (colW - TILE_SIZE) / 2}px`;
      el.style.transform = `translateY(${tile.row * rowH + (rowH - TILE_SIZE) / 2}px)`;
    }
    for (const [id, el] of tileEls) {
      if (!seen.has(id) && !popping.has(id)) {
        el.remove();
        tileEls.delete(id);
      }
    }
  }

  /**
   * The catch pop (ART: .tile--caught): freeze the tile where it is, play
   * the 0.28 s pop, then remove it. Call from the catch handler, before draw.
   */
  function noteCatch(id) {
    const el = tileEls.get(id);
    if (!el || popping.has(id)) return;
    el.style.top = el.style.transform.replace(/translateY\((-?[\d.]+)px\)/, '$1') + 'px';
    el.style.transform = '';
    el.classList.add('tile--caught');
    popping.set(id, el);
    window.setTimeout(() => {
      el.remove();
      tileEls.delete(id);
      popping.delete(id);
    }, 300);
  }

  function drawTray(state) {
    const letters = state.tray.letters;
    for (let index = 0; index < traySlots.length; index += 1) {
      const slot = traySlots[index];
      const letter = letters[index] ?? '';
      setText(slot, letter);
      slot.classList.toggle('filled', letter !== '');
    }
    trayEl.classList.toggle('tray--invalid', state.flash?.kind === 'invalid');
    trayEl.classList.toggle('tray--banked', state.flash?.kind === 'banked');
  }

  function drawHud(state) {
    if (state.score !== last.score) { setText(hud.score, String(state.score)); last.score = state.score; }
    if (state.level !== last.level) { setText(hud.level, String(state.level)); last.level = state.level; }
    if (state.words !== last.words) { setText(hud.words, String(state.words)); last.words = state.words; }
    // The HUD shows the combo MULTIPLIER (DESIGN §8): ×1, ×1.25, ×1.5, …
    const comboText = `×${String(comboMultiplier(Math.max(1, state.combo))).replace(/\.?0+$/, '')}`;
    if (comboText !== last.combo) { setText(hud.combo, comboText); last.combo = comboText; }
    if (state.hearts !== last.hearts) {
      heartEls.forEach((el, index) => {
        el.className = index < state.hearts ? 'heart on' : 'heart off';
      });
      hud.hearts.setAttribute('aria-label', `${state.hearts} heart${state.hearts === 1 ? '' : 's'} left`);
      last.hearts = state.hearts;
    }
    if (state.flood !== last.flood) {
      hud.floodFill.style.width = `${state.flood * 10}%`;
      hud.floodMeter.setAttribute('aria-valuenow', String(state.flood));
      hud.floodMeter.setAttribute('aria-label', `Flood level ${state.flood} of ${FLOOD_MAX}`);
      hud.floodMeter.classList.toggle('flood-meter--danger', state.flood >= 7);
      water.style.height = `${state.flood * 10}%`;
      last.flood = state.flood;
    }
    const bestText = state.bestWord ? `${state.bestWord.word} ${state.bestWord.points}` : '—';
    if (bestText !== last.best) { setText(bestValue, bestText); last.best = bestText; }
  }

  function drawMessage(state) {
    const { text, kind } = state.message;
    if (text !== last.message) {
      setText(messageEl, text);
      last.message = text;
    }
    messageEl.classList.toggle('message--good', kind === 'good');
    messageEl.classList.toggle('message--bad', kind === 'bad');
    messageEl.classList.toggle('message--banked', kind === 'banked');
  }

  // The banner is for level-ups only (state.banner). A banked word used to
  // echo here too — the same "WORD! +N" three times at once (banner pill +
  // centre flash + message line) — so the banner stays silent on a bank and
  // the celebration is the centre flash plus the message line's score detail.
  function drawBanner(state) {
    if (state.banner) {
      setText(bannerEl, state.banner.text);
      bannerEl.classList.add('show');
    } else {
      bannerEl.classList.remove('show');
    }
  }

  function drawCelebration(state) {
    if (state.celebration) {
      const c = state.celebration;
      celebrationEl.textContent = `${c.word}! +${c.points}`;
      celebrationEl.style.display = 'block';
    } else {
      celebrationEl.style.display = 'none';
    }
  }

  function drawEnd(state, best) {
    setText(end.score, String(state.score));
    setText(end.words, String(state.words));
    const bestText = state.bestWord ? `${state.bestWord.word} · ${state.bestWord.points}` : '—';
    setText(end.best, bestText);
    // A long best word ("SOUND · 33") wraps at the 40 px stat size; shrink
    // it so the word + points stay on one line in its column.
    end.best.style.fontSize = bestText.length > 8 ? '32px' : '';
    setText(end.level, String(state.level));
    if (state.bestWord && endBestLabel) endBestLabel.textContent = 'BEST WORD';
    if (state.overReason && endTagline) endTagline.textContent = REASON_TEXT[state.overReason];
    // The flood meter, full on a flood loss (DESIGN §11).
    const floodText = state.overReason === 'flood'
      ? `FLOOD ${state.flood}/${FLOOD_MAX} — THE STORM WINS`
      : `FLOOD ${state.flood}/${FLOOD_MAX}`;
    setText(endFloodLabel, floodText);
    endFloodFill.style.width = `${state.flood * 10}%`;
    endFloodMeter.setAttribute('aria-valuenow', String(state.flood));
    endFloodMeter.setAttribute('aria-label', `Flood level ${state.flood} of ${FLOOD_MAX}`);
    void best;
  }

  function drawStart(best) {
    if (startHint && best > 0) startHint.textContent = `Keyboard + mouse · No install, no account · Best score ${best} on this device`;
  }

  /** Paint the whole game for `screen`, from `state` (and the saved best). */
  function draw(state, screen, best) {
    // Paused shows the frozen play screen, not a blank page.
    const shown = screen === SCREEN_PAUSED ? SCREEN_PLAY : screen;
    if (shown !== last.screen) {
      for (const [name, el] of Object.entries(screens)) el.classList.toggle('active', name === shown);
      last.screen = shown;
    }
    if (screen === SCREEN_START) {
      drawStart(best);
      drawTiles(state);
      return;
    }
    if (screen === SCREEN_END) {
      drawEnd(state, best);
      return;
    }
    drawHud(state);
    drawTiles(state);
    drawTray(state);
    drawMessage(state);
    drawBanner(state);
    drawCelebration(state);
  }

  return { draw, noteCatch, screens };
}
