import './style.css';
import { showEndgame, hideEndgame } from './endgame.js';
import { BLUE, RED, HexGame, chooseHexMove } from './hex-engine.js';
import { HexRenderer } from './renderer.js';
import { BOARD_THEMES, loadThemePrefs, saveThemePrefs } from './themes.js';

let prefs = loadThemePrefs();
const game = new HexGame(9);
let mode = 'ai';
let aiBusy = false;
let endgameShown = false;

const statusPill = document.getElementById('status-pill');
const movesPill = document.getElementById('moves-pill');
const btnSwap = document.getElementById('btn-swap');
const sizeSelect = document.getElementById('size-select');
const modeSelect = document.getElementById('mode-select');
const themeBoard = document.getElementById('theme-board');

const renderer = new HexRenderer(document.getElementById('board'), 9, prefs, (r, c) => {
  if (aiBusy || game.winner) return;
  if (mode === 'ai' && game.turn !== RED) return;
  if (game.play(r, c)) {
    render();
    if (mode === 'ai' && !game.winner) triggerAI();
  }
});
renderer.renderLoop();
window.addEventListener('resize', () => renderer.resize());

function triggerAI() {
  aiBusy = true;
  setTimeout(() => {
    const mv = chooseHexMove(game, BLUE);
    if (mv) game.play(mv.r, mv.c);
    aiBusy = false;
    render();
  }, 240);
}

function render() {
  renderer.syncBoard(game.board, game.winningPath);
  movesPill.textContent = `Moves: ${game.moveCount}`;
  btnSwap.classList.toggle('hidden', !game.canSwap() || mode === 'ai');
  if (game.winner) {
    statusPill.textContent = game.winner === RED ? '🏆 Red connects Top↔Bottom!' : '🏆 Blue connects Left↔Right!';
    if (!endgameShown) {
      endgameShown = true;
      const winName = game.winner === RED ? 'Red' : 'Blue';
      const humanWon = mode === 'pvp' || game.winner === RED;
      showEndgame({
        container: document.getElementById('board').parentElement,
        outcome: humanWon ? 'win' : 'loss',
        title: humanWon ? `${winName} Wins!` : 'Defeat',
        subtitle: game.winner === RED ? 'Connected Top ↔ Bottom!' : 'Connected Left ↔ Right!',
        stats: [{ label: 'Moves', value: String(game.moveCount) }],
        onPlayAgain: () => document.getElementById('btn-reset').click(),
      });
    }
  } else {
    endgameShown = false;
    statusPill.textContent = game.turn === RED ? 'Red (Top↔Bot) to play' : 'Blue (Left↔Right) to play';
  }
}

btnSwap.addEventListener('click', () => { if (game.swap()) render(); });
document.getElementById('btn-undo').addEventListener('click', () => {
  if (aiBusy) return;
  game.undo();
  if (mode === 'ai' && game.turn === BLUE) game.undo();
  render();
});
document.getElementById('btn-reset').addEventListener('click', () => {
  hideEndgame(document.getElementById('board').parentElement);
  endgameShown = false;
  aiBusy = false;
  game.reset(Number(sizeSelect.value));
  renderer.setSize(game.size);
  render();
});
sizeSelect.addEventListener('change', () => document.getElementById('btn-reset').click());
modeSelect.addEventListener('change', () => { mode = modeSelect.value; document.getElementById('btn-reset').click(); });

for (const t of BOARD_THEMES) {
  const o = document.createElement('option'); o.value = t.id; o.textContent = t.name; if (t.id === prefs.boardId) o.selected = true; themeBoard.appendChild(o);
}
themeBoard.addEventListener('change', () => { prefs.boardId = themeBoard.value; saveThemePrefs(prefs); renderer.setTheme(prefs.boardId); render(); });

for (const tab of document.querySelectorAll('[data-tab]')) {
  tab.addEventListener('click', () => {
    const t = tab.dataset.tab;
    document.querySelectorAll('[data-tab]').forEach((x) => x.setAttribute('aria-selected', String(x === tab)));
    document.getElementById('panel-play').classList.toggle('hidden', t !== 'play');
    document.getElementById('panel-rules').classList.toggle('hidden', t !== 'rules');
    document.getElementById('panel-rules').classList.toggle('flex', t === 'rules');
  });
}

render();
