import test from 'node:test';
import assert from 'node:assert/strict';
import { BLUE, RED, HexGame, chooseHexMove } from '../src/hex-engine.js';

test('detects Red Top-to-Bottom connection win', () => {
  const g = new HexGame(5);
  for (let r = 0; r < 5; r++) {
    assert.equal(g.play(r, 2), true);
    if (r < 4) g.play(r, 0); // Blue elsewhere
  }
  assert.equal(g.winner, RED);
  assert.equal(g.winningPath.length, 5);
});

test('supports Swap (Pie) rule on turn 2 only', () => {
  const g = new HexGame(5);
  assert.equal(g.canSwap(), false);
  g.play(2, 1); // Red
  assert.equal(g.canSwap(), true);
  assert.equal(g.swap(), true);
  assert.equal(g.board[1][2], BLUE);
  assert.equal(g.board[2][1], 0);
  assert.equal(g.canSwap(), false);
});

test('AI chooses a valid move and finds immediate wins', () => {
  const g = new HexGame(5);
  for (let c = 0; c < 4; c++) g.board[2][c] = BLUE;
  g.turn = BLUE;
  const mv = chooseHexMove(g, BLUE);
  assert.equal(g.play(mv.r, mv.c), true);
  assert.equal(g.winner, BLUE);
});
