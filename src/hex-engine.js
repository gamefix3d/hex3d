export const EMPTY = 0;
export const RED = 1;  // Top (r=0) <-> Bottom (r=size-1)
export const BLUE = 2; // Left (c=0) <-> Right (c=size-1)

const DIRS = [[-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0]];

export class HexGame {
  constructor(size = 9) {
    this.size = size;
    this.reset(size);
  }

  reset(size = this.size) {
    this.size = size;
    this.board = Array.from({ length: size }, () => Array(size).fill(EMPTY));
    this.turn = RED;
    this.moveCount = 0;
    this.winner = null;
    this.winningPath = [];
    this.history = [];
    this.swapped = false;
  }

  neighbors(r, c) {
    const res = [];
    for (const [dr, dc] of DIRS) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < this.size && nc >= 0 && nc < this.size) res.push([nr, nc]);
    }
    return res;
  }

  canSwap() {
    return this.moveCount === 1 && !this.swapped && this.turn === BLUE && !this.winner;
  }

  swap() {
    if (!this.canSwap()) return false;
    this.history.push({
      board: this.board.map((row) => [...row]),
      turn: this.turn,
      moveCount: this.moveCount,
      swapped: this.swapped,
    });
    // Find the single RED stone and mirror-swap it to BLUE at (c, r)
    for (let r = 0; r < this.size; r++) {
      for (let c = 0; c < this.size; c++) {
        if (this.board[r][c] === RED) {
          this.board[r][c] = EMPTY;
          this.board[c][r] = BLUE;
          this.swapped = true;
          this.moveCount += 1;
          this.turn = RED;
          return true;
        }
      }
    }
    return false;
  }

  play(r, c) {
    if (this.winner || r < 0 || c < 0 || r >= this.size || c >= this.size) return false;
    if (this.board[r][c] !== EMPTY) return false;

    this.history.push({
      board: this.board.map((row) => [...row]),
      turn: this.turn,
      moveCount: this.moveCount,
      swapped: this.swapped,
    });

    const player = this.turn;
    this.board[r][c] = player;
    this.moveCount += 1;

    const path = this.findWinningPath(player);
    if (path) {
      this.winner = player;
      this.winningPath = path;
    } else {
      this.turn = player === RED ? BLUE : RED;
    }
    return true;
  }

  undo() {
    const prev = this.history.pop();
    if (!prev) return false;
    this.board = prev.board;
    this.turn = prev.turn;
    this.moveCount = prev.moveCount;
    this.swapped = prev.swapped;
    this.winner = null;
    this.winningPath = [];
    return true;
  }

  findWinningPath(player) {
    const visited = Array.from({ length: this.size }, () => Array(this.size).fill(false));
    const parent = new Map();
    const queue = [];

    if (player === RED) {
      for (let c = 0; c < this.size; c++) {
        if (this.board[0][c] === RED) {
          visited[0][c] = true;
          queue.push([0, c]);
        }
      }
    } else {
      for (let r = 0; r < this.size; r++) {
        if (this.board[r][0] === BLUE) {
          visited[r][0] = true;
          queue.push([r, 0]);
        }
      }
    }

    while (queue.length > 0) {
      const [r, c] = queue.shift();
      if ((player === RED && r === this.size - 1) || (player === BLUE && c === this.size - 1)) {
        const path = [];
        let cur = `${r},${c}`;
        while (cur) {
          const [pr, pc] = cur.split(',').map(Number);
          path.push([pr, pc]);
          cur = parent.get(cur);
        }
        return path;
      }
      for (const [nr, nc] of this.neighbors(r, c)) {
        if (!visited[nr][nc] && this.board[nr][nc] === player) {
          visited[nr][nc] = true;
          parent.set(`${nr},${nc}`, `${r},${c}`);
          queue.push([nr, nc]);
        }
      }
    }
    return null;
  }
}

function shortestDistance(game, player) {
  const INF = 1e6;
  const dist = Array.from({ length: game.size }, () => Array(game.size).fill(INF));
  const deque = [];

  for (let i = 0; i < game.size; i++) {
    const r = player === RED ? 0 : i;
    const c = player === RED ? i : 0;
    const cell = game.board[r][c];
    if (cell === player) { dist[r][c] = 0; deque.unshift([r, c]); }
    else if (cell === EMPTY) { dist[r][c] = 1; deque.push([r, c]); }
  }

  while (deque.length > 0) {
    const [r, c] = deque.shift();
    for (const [nr, nc] of game.neighbors(r, c)) {
      const cell = game.board[nr][nc];
      if (cell !== player && cell !== EMPTY) continue;
      const w = cell === player ? 0 : 1;
      if (dist[r][c] + w < dist[nr][nc]) {
        dist[nr][nc] = dist[r][c] + w;
        if (w === 0) deque.unshift([nr, nc]);
        else deque.push([nr, nc]);
      }
    }
  }

  let best = INF;
  for (let i = 0; i < game.size; i++) {
    const r = player === RED ? game.size - 1 : i;
    const c = player === RED ? i : game.size - 1;
    best = Math.min(best, dist[r][c]);
  }
  return best;
}

export function chooseHexMove(game, player = BLUE) {
  const opp = player === RED ? BLUE : RED;
  const candidates = [];
  for (let r = 0; r < game.size; r++) {
    for (let c = 0; c < game.size; c++) {
      if (game.board[r][c] !== EMPTY) continue;
      game.board[r][c] = player;
      const myDist = shortestDistance(game, player);
      const oppDist = shortestDistance(game, opp);
      game.board[r][c] = EMPTY;

      if (myDist === 0) return { r, c }; // immediate win
      const score = oppDist * 1.15 - myDist + Math.random() * 0.15;
      candidates.push({ r, c, score });
    }
  }
  candidates.sort((a, b) => b.score - a.score);
  return candidates[0] || null;
}
