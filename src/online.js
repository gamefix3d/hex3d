// Pure helpers for Hex online (P2P) play: role mapping and validation of remote payloads.
import { BLUE, EMPTY, RED } from './hex-engine.js';

export const ONLINE_SIZES = [9, 11];

export function sideForRole(role) {
  if (role === 'host') return RED;
  if (role === 'guest') return BLUE;
  return null;
}

export function sideName(side) {
  return side === RED ? 'Red' : side === BLUE ? 'Blue' : '';
}

// Board size is decided by the host and sent with `init` / `newgame`.
export function parseSetup(d) {
  if (!d || typeof d !== 'object' || !ONLINE_SIZES.includes(d.size)) return null;
  return { size: d.size };
}

export function buildSetup(game) {
  return { size: game.size };
}

// Returns a normalised {r,c} or null when malformed / outside the current board.
export function parseRemoteMove(d, size) {
  if (!d || typeof d !== 'object') return null;
  const { r, c } = d;
  if (!Number.isInteger(r) || !Number.isInteger(c) || r < 0 || c < 0 || r >= size || c >= size) return null;
  return { r, c };
}

// A remote move is only acceptable on the remote side's turn onto an empty cell.
export function canApplyRemoteMove(game, mySide, move) {
  if (!move || game.winner || game.turn === mySide) return false;
  return game.board[move.r]?.[move.c] === EMPTY;
}

// The pie-rule swap is only legal for the player to move right after the first stone.
export function canApplyRemoteSwap(game, mySide) {
  return game.canSwap() && game.turn !== mySide;
}

// Plain-data summary used by tests and the e2e harness to check that both peers converged.
export function snapshotGame(game) {
  return {
    size: game.size,
    turn: game.turn,
    moveCount: game.moveCount,
    winner: game.winner,
    swapped: game.swapped,
    board: game.board.map((row) => row.join('')).join('/'),
  };
}
