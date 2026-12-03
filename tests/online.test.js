import test from 'node:test';
import assert from 'node:assert/strict';
import { BLUE, RED, HexGame } from '../src/hex-engine.js';
import {
  buildSetup, canApplyRemoteMove, canApplyRemoteSwap, parseRemoteMove, parseSetup, sideForRole, sideName, snapshotGame,
} from '../src/online.js';

test('roles map to colours: host is Red (first), guest is Blue', () => {
  assert.equal(sideForRole('host'), RED);
  assert.equal(sideForRole('guest'), BLUE);
  assert.equal(sideForRole(null), null);
  assert.equal(sideName(RED), 'Red');
  assert.equal(sideName(BLUE), 'Blue');
  assert.equal(sideName(null), '');
});

test('parseSetup accepts supported sizes only', () => {
  assert.deepEqual(parseSetup({ size: 9 }), { size: 9 });
  assert.deepEqual(parseSetup({ size: 11, extra: 1 }), { size: 11 });
  assert.equal(parseSetup({ size: 13 }), null);
  assert.equal(parseSetup({ size: '9' }), null);
  assert.equal(parseSetup({}), null);
  assert.equal(parseSetup(null), null);
  assert.equal(parseSetup(9), null);
});

test('parseRemoteMove validates shape and board range', () => {
  assert.deepEqual(parseRemoteMove({ r: 0, c: 8 }, 9), { r: 0, c: 8 });
  assert.equal(parseRemoteMove({ r: 9, c: 0 }, 9), null);
  assert.deepEqual(parseRemoteMove({ r: 10, c: 10 }, 11), { r: 10, c: 10 });
  assert.equal(parseRemoteMove({ r: -1, c: 0 }, 9), null);
  assert.equal(parseRemoteMove({ r: 0.5, c: 0 }, 9), null);
  assert.equal(parseRemoteMove({ r: '0', c: 0 }, 9), null);
  assert.equal(parseRemoteMove({ r: 0 }, 9), null);
  assert.equal(parseRemoteMove(null, 9), null);
  assert.equal(parseRemoteMove('0,0', 9), null);
});

test('remote moves need the opponent turn, an empty cell and a running game', () => {
  const g = new HexGame(9);
  assert.equal(canApplyRemoteMove(g, RED, { r: 4, c: 4 }), false); // Red's own turn -> an echo
  assert.equal(canApplyRemoteMove(g, BLUE, { r: 4, c: 4 }), true);
  assert.equal(canApplyRemoteMove(g, BLUE, null), false);
  assert.equal(canApplyRemoteMove(g, BLUE, { r: 40, c: 4 }), false);
  g.play(4, 4);
  assert.equal(canApplyRemoteMove(g, RED, { r: 4, c: 4 }), false); // occupied
  assert.equal(canApplyRemoteMove(g, RED, { r: 0, c: 0 }), true);
});

test('swap is only accepted from Blue right after Red\'s first stone', () => {
  const g = new HexGame(9);
  assert.equal(canApplyRemoteSwap(g, RED), false); // nothing to swap yet
  assert.equal(canApplyRemoteSwap(g, BLUE), false);
  g.play(2, 5);
  assert.equal(canApplyRemoteSwap(g, RED), true); // Red receives Blue's swap
  assert.equal(canApplyRemoteSwap(g, BLUE), false); // Blue must not receive its own swap
  g.swap();
  assert.equal(g.board[5][2], BLUE);
  assert.equal(g.board[2][5], 0);
  assert.equal(g.turn, RED);
  assert.equal(canApplyRemoteSwap(g, RED), false); // once only
  assert.equal(canApplyRemoteSwap(g, BLUE), false);

  const h = new HexGame(9);
  h.play(0, 0);
  h.play(1, 1); // Blue declined to swap
  assert.equal(canApplyRemoteSwap(h, BLUE), false);
  assert.equal(canApplyRemoteSwap(h, RED), false);
});

// Mimics the two browser pages: each side applies local actions and the other's validated messages.
function peers(size = 9) {
  const host = { game: new HexGame(size), side: RED };
  const guest = { game: new HexGame(size), side: BLUE };
  const play = (from, to, r, c) => {
    if (!from.game.play(r, c)) return false;
    const mv = parseRemoteMove({ r, c }, to.game.size);
    if (mv && canApplyRemoteMove(to.game, to.side, mv)) to.game.play(mv.r, mv.c);
    return true;
  };
  const swap = (from, to) => {
    if (!from.game.swap()) return false;
    if (canApplyRemoteSwap(to.game, to.side)) to.game.swap();
    return true;
  };
  return { host, guest, play, swap };
}

test('both peers converge through the pie-rule swap', () => {
  const { host, guest, play, swap } = peers(9);
  assert.ok(play(host, guest, 2, 5));
  assert.deepEqual(snapshotGame(host.game), snapshotGame(guest.game));
  assert.ok(swap(guest, host));
  assert.deepEqual(snapshotGame(host.game), snapshotGame(guest.game));
  assert.equal(host.game.board[5][2], BLUE);
  assert.equal(host.game.turn, RED);
  assert.ok(play(host, guest, 4, 4));
  assert.ok(play(guest, host, 4, 5));
  assert.deepEqual(snapshotGame(host.game), snapshotGame(guest.game));
});

test('both peers agree on a winning Red chain and reject later moves', () => {
  const { host, guest, play } = peers(9);
  for (let i = 0; i < 9; i++) {
    assert.ok(play(host, guest, i, 0)); // Red column on c=0
    if (i < 8) assert.ok(play(guest, host, i, 4)); // Blue plays elsewhere
  }
  assert.equal(host.game.winner, RED);
  assert.equal(guest.game.winner, RED);
  assert.deepEqual(snapshotGame(host.game), snapshotGame(guest.game));
  assert.equal(canApplyRemoteMove(guest.game, BLUE, { r: 8, c: 8 }), false);
  assert.equal(canApplyRemoteMove(host.game, RED, { r: 8, c: 8 }), false);
});

test('snapshotGame and buildSetup describe the game as plain data', () => {
  const g = new HexGame(11);
  assert.deepEqual(buildSetup(g), { size: 11 });
  g.play(0, 0);
  const snap = snapshotGame(g);
  assert.equal(snap.size, 11);
  assert.equal(snap.turn, BLUE);
  assert.equal(snap.moveCount, 1);
  assert.deepEqual(JSON.parse(JSON.stringify(snap)), snap);
  const other = new HexGame(9);
  other.reset(parseSetup(buildSetup(new HexGame(11))).size);
  assert.deepEqual(snapshotGame(other), snapshotGame(new HexGame(11)));
});
