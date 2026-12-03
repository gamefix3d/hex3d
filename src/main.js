import './style.css';
import './focus.js';
import Peer from 'peerjs';
import { showEndgame, hideEndgame } from './endgame.js';
import { BLUE, RED, HexGame, chooseHexMove } from './hex-engine.js';
import { P2PSession, readJoinCodeFromUrl } from './p2p-core.js';
import { mountP2PPanel } from './p2p-ui.js';
import {
  buildSetup, canApplyRemoteMove, canApplyRemoteSwap, parseRemoteMove, parseSetup, sideForRole, sideName, snapshotGame,
} from './online.js';
import { HexRenderer } from './renderer.js';
import { sfx } from './sfx.js';
import { BOARD_THEMES, loadThemePrefs, saveThemePrefs } from './themes.js';

let prefs = loadThemePrefs();
const game = new HexGame(9);
let mode = 'ai'; // 'ai' | 'local' | 'online'
let aiBusy = false;
let aiToken = 0;
let endgameShown = false;
let mySide = RED; // online: host = Red (moves first), guest = Blue
let toastTimer = null;

const statusPill = document.getElementById('status-pill');
const movesPill = document.getElementById('moves-pill');
const btnSwap = document.getElementById('btn-swap');
const sizeSelect = document.getElementById('size-select');
const modeSelect = document.getElementById('mode-select');
const themeBoard = document.getElementById('theme-board');
const toastEl = document.getElementById('toast');
const resetBtn = document.getElementById('btn-reset');

function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2600);
}

const p2p = new P2PSession({ gameId: 'hex3d', PeerCtor: Peer });
const p2pPanel = mountP2PPanel(document.getElementById('p2p-panel'), p2p, {
  roleHint: (role) => (role === 'host' ? 'You play Red (Top↔Bottom, first)' : 'You play Blue (Left↔Right)'),
});

// Local input is allowed only on the local player's turn (online: also only while connected).
function canLocalAct() {
  if (aiBusy || game.winner) return false;
  if (mode === 'ai') return game.turn === RED;
  if (mode === 'online') return p2p.connected && game.turn === mySide;
  return true;
}

const renderer = new HexRenderer(document.getElementById('board'), 9, prefs, (r, c) => {
  if (!canLocalAct()) return;
  if (doPlay(r, c) && mode === 'ai' && !game.winner) triggerAI();
});
renderer.renderLoop();
window.addEventListener('resize', () => renderer.resize());

// `remote` actions arrive from the opponent and are never echoed back.
function doPlay(r, c, { remote = false } = {}) {
  const color = game.turn;
  if (!game.play(r, c)) {
    if (!remote) sfx.play('error', { vol: 0.6 });
    return false;
  }
  sfx.play('stone', { rate: color === RED ? 0.95 : 1.05 });
  render();
  if (mode === 'online' && !remote) p2p.send('move', { r, c });
  return true;
}

function doSwap({ remote = false } = {}) {
  if (!game.swap()) return false;
  sfx.play('whoosh');
  sfx.play('stone', { delay: 0.15, rate: 1.05 });
  render();
  if (mode === 'online' && !remote) p2p.send('swap', null);
  return true;
}

function triggerAI() {
  aiBusy = true;
  const token = aiToken;
  setTimeout(() => {
    if (token !== aiToken) return;
    const mv = chooseHexMove(game, BLUE);
    if (mv && game.play(mv.r, mv.c)) {
      sfx.play('stone', { rate: 1.05 });
      if (!game.winner) sfx.play('turn', { vol: 0.5, delay: 0.2 });
    }
    aiBusy = false;
    render();
  }, 240);
}

function render() {
  renderer.syncBoard(game.board, game.winningPath);
  movesPill.textContent = `Moves: ${game.moveCount}`;
  const swapAllowed = mode === 'online' ? p2p.connected && game.turn === mySide : mode !== 'ai';
  btnSwap.classList.toggle('hidden', !game.canSwap() || !swapAllowed);
  if (game.winner) {
    statusPill.textContent = game.winner === RED ? '🏆 Red connects Top↔Bottom!' : '🏆 Blue connects Left↔Right!';
    if (!endgameShown) {
      endgameShown = true;
      const winName = game.winner === RED ? 'Red' : 'Blue';
      const humanWon = mode === 'local' || (mode === 'online' ? game.winner === mySide : game.winner === RED);
      showEndgame({
        container: document.getElementById('board').parentElement,
        outcome: humanWon ? 'win' : 'loss',
        title: humanWon ? `${winName} Wins!` : 'Defeat',
        subtitle: game.winner === RED ? 'Connected Top ↔ Bottom!' : 'Connected Left ↔ Right!',
        stats: [{ label: 'Moves', value: String(game.moveCount) }],
        onPlayAgain: () => resetBtn.click(),
      });
    }
  } else {
    endgameShown = false;
    const turnLabel = game.turn === RED ? 'Red (Top↔Bot)' : 'Blue (Left↔Right)';
    if (mode !== 'online') statusPill.textContent = `${turnLabel} to play`;
    else if (!p2p.connected) statusPill.textContent = 'Online · not connected';
    else statusPill.textContent = game.turn === mySide ? `Your move — ${turnLabel}` : `Opponent's move — ${turnLabel}`;
  }
}

btnSwap.addEventListener('click', () => {
  if (!canLocalAct()) return;
  doSwap();
});
document.getElementById('btn-undo').addEventListener('click', () => {
  if (mode === 'online') { showToast('Undo is not available in online play'); return; }
  if (aiBusy) return;
  game.undo();
  if (mode === 'ai' && game.turn === BLUE) game.undo();
  sfx.play('slide');
  render();
});

// Single place that (re)starts a game; online board size comes from the host.
function startGame({ size = game.size, toast } = {}) {
  hideEndgame(document.getElementById('board').parentElement);
  endgameShown = false;
  aiBusy = false;
  aiToken += 1;
  game.reset(size);
  sfx.play('shuffle', { vol: 0.7 });
  sizeSelect.value = String(game.size);
  renderer.setSize(game.size);
  render();
  if (toast) showToast(toast);
}

function updateSizeLock() {
  // The host's board size is authoritative, so the guest's selector only mirrors it.
  sizeSelect.disabled = mode === 'online' && p2p.connected && p2p.role === 'guest';
}

function hostNewGame(toast) {
  startGame({ size: game.size, toast });
  p2p.send('newgame', buildSetup(game));
}

resetBtn.addEventListener('click', () => {
  if (mode === 'online' && p2p.connected) {
    if (p2p.role === 'host') hostNewGame();
    else { p2p.send('newgame', null); showToast('Asked the host to start a new game'); }
    return;
  }
  startGame({ size: Number(sizeSelect.value) });
});
sizeSelect.addEventListener('change', () => {
  if (mode === 'online' && p2p.connected) {
    if (p2p.role !== 'host') { sizeSelect.value = String(game.size); return; }
    startGame({ size: Number(sizeSelect.value) });
    p2p.send('newgame', buildSetup(game));
    return;
  }
  startGame({ size: Number(sizeSelect.value) });
});

function setMode(next, { toast } = {}) {
  if (mode === 'online' && next !== 'online' && p2p.active) p2p.close();
  mode = next;
  modeSelect.value = next;
  mySide = RED;
  renderer.setPerspective(false);
  p2pPanel.setVisible(next === 'online');
  updateSizeLock();
  startGame({ size: Number(sizeSelect.value), toast });
}
modeSelect.addEventListener('change', () => setMode(modeSelect.value));

// Online (P2P): the host (Red) decides the setup; every remote payload is validated before it is applied.
p2p.on('connect', ({ role }) => {
  if (mode !== 'online') return;
  mySide = sideForRole(role);
  renderer.setPerspective(mySide === BLUE);
  updateSizeLock();
  startGame({ size: game.size, toast: `Connected — you play ${sideName(mySide)}` });
  if (role === 'host') p2p.send('init', buildSetup(game));
});
p2p.on('message', ({ t, d }) => {
  if (mode !== 'online') return;
  try {
    if (t === 'init') {
      const setup = p2p.role === 'guest' ? parseSetup(d) : null;
      if (setup) startGame({ ...setup });
    } else if (t === 'newgame') {
      if (p2p.role === 'host') hostNewGame('Opponent started a new game');
      else {
        const setup = parseSetup(d);
        if (setup) startGame({ ...setup, toast: 'New game started' });
      }
    } else if (t === 'move') {
      const mv = parseRemoteMove(d, game.size);
      if (mv && canApplyRemoteMove(game, mySide, mv)) doPlay(mv.r, mv.c, { remote: true });
    } else if (t === 'swap') {
      if (canApplyRemoteSwap(game, mySide)) doSwap({ remote: true });
    }
  } catch (err) {
    console.error('[hex3d] bad remote message', err);
  }
});
p2p.on('state', () => { updateSizeLock(); render(); });
p2p.on('disconnect', ({ reason }) => {
  if (mode === 'online' && reason !== 'local') showToast('Opponent disconnected');
  updateSizeLock();
  render();
});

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

// Automation hook used by end-to-end tests (only active with ?e2e in the URL).
if (new URLSearchParams(window.location.search).has('e2e')) {
  window.__gf3d = {
    p2p,
    game,
    playMove: (r, c) => canLocalAct() && doPlay(r, c),
    swap: () => canLocalAct() && doSwap(),
    snapshot: () => snapshotGame(game),
    getMode: () => mode,
    getMySide: () => mySide,
  };
}

const initialJoinCode = readJoinCodeFromUrl(window.location.search);
if (initialJoinCode) {
  setMode('online');
  p2p.join(initialJoinCode);
}
