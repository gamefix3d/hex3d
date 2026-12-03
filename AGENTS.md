# Hex 3D — Agent Guide
- Stack: Three.js, Tailwind CSS v4, Vite, Node test runner (`npm test`).
- Files: `src/hex-engine.js`, `src/renderer.js`, `src/themes.js`, `src/main.js`.
- Keep `FEATURES.md` and `BACKLOG.md` updated when implementing new features.

## Online (P2P) mode
- Files: `src/p2p-core.js` (shared session/heartbeat/room codes) and `src/p2p-ui.js` (shared panel + QR modal), `src/p2p-lan.js`/`src/qr.js`/`src/p2p-scan.js` (same-network mode, QR, camera scan), `qrcode-generator`+`jsqr` dependencies are identical across GameFix3D games and game-agnostic; `src/online.js` holds the Hex-specific pure helpers (role mapping, `parseSetup`, `parseRemoteMove`, `canApplyRemoteMove`, `canApplyRemoteSwap`, `snapshotGame`); wiring is in `src/main.js` (`mode === 'online'`). Dependency: `peerjs`.
- Roles: host = Red (moves first), guest = Blue. `renderer.setPerspective(true)` flips the guest's camera.
- Authority: the host owns the setup (board size). Hex has no randomness.
- Protocol (`P2PSession.send(type, data)`; `hello`/`ping` are handled by the core):

| type | direction | data | effect |
| --- | --- | --- | --- |
| `init` | host → guest, on connect | `{size}` | guest resets with the host's size |
| `newgame` | host → guest | `{size}` | guest resets with the size |
| `newgame` | guest → host | `null` (request) | host resets with its own size and answers with `newgame {size}` |
| `move` | either | `{r, c}` | applied only if it is the sender's turn and the cell is empty and in range |
| `swap` | guest → host | `null` | pie rule: accepted only when `game.canSwap()` (after Red's first stone, Blue to move) |

- Local input requires `p2p.connected` and `game.turn === mySide`. Remote actions run through `doPlay`/`doSwap` with `remote: true` so they are not echoed. Undo is disabled online; the Swap button is only shown to the player whose turn it is.
- Test hook: with `?e2e` in the URL `window.__gf3d = { p2p, game, playMove(r,c), swap(), snapshot(), getMode(), getMySide() }`.
- Tests: `tests/p2p-core.test.js` (fake network), `tests/online.test.js`. Two-browser check: `VITE_BASE=/hex3d/ npm run build && VITE_BASE=/hex3d/ npx vite preview --port 5622 --strictPort`, then from the shell repo `node e2e/p2p/hex3d.mjs http://localhost:5622/hex3d/` (needs `npm i` in `gamefix3d.github.io/e2e/p2p`).

## Online (P2P) mode
- Files: `src/p2p-core.js` (shared session/heartbeat/room codes) and `src/p2p-ui.js` (shared panel + QR modal), `src/p2p-lan.js`/`src/qr.js`/`src/p2p-scan.js` (same-network mode, QR, camera scan), `qrcode-generator`+`jsqr` dependencies are identical across GameFix3D games and game-agnostic; `src/online.js` holds the Hex-specific pure helpers (role mapping, `parseSetup`, `parseRemoteMove`, `canApplyRemoteMove`, `canApplyRemoteSwap`, `snapshotGame`); wiring is in `src/main.js` (`mode === 'online'`). Dependency: `peerjs`.
- Roles: host = Red (moves first), guest = Blue. `renderer.setPerspective(true)` flips the guest's camera.
- Authority: the host owns the setup (board size). Hex has no randomness.
- Protocol (`P2PSession.send(type, data)`; `hello`/`ping` are handled by the core):

| type | direction | data | effect |
| --- | --- | --- | --- |
| `init` | host → guest, on connect | `{size}` | guest resets with the host's size |
| `newgame` | host → guest | `{size}` | guest resets with the size |
| `newgame` | guest → host | `null` (request) | host resets with its own size and answers with `newgame {size}` |
| `move` | either | `{r, c}` | applied only if it is the sender's turn and the cell is empty and in range |
| `swap` | guest → host | `null` | pie rule: accepted only when `game.canSwap()` (after Red's first stone, Blue to move) |

- Local input requires `p2p.connected` and `game.turn === mySide`. Remote actions run through `doPlay`/`doSwap` with `remote: true` so they are not echoed. Undo is disabled online; the Swap button is only shown to the player whose turn it is.
- Test hook: with `?e2e` in the URL `window.__gf3d = { p2p, game, playMove(r,c), swap(), snapshot(), getMode(), getMySide() }`.
- Tests: `tests/p2p-core.test.js` (fake network), `tests/online.test.js`. Two-browser check: `VITE_BASE=/hex3d/ npm run build && VITE_BASE=/hex3d/ npx vite preview --port 5622 --strictPort`, then from the shell repo `node e2e/p2p/hex3d.mjs http://localhost:5622/hex3d/` (needs `npm i` in `gamefix3d.github.io/e2e/p2p`).

- **Same-network (LAN) mode + QR**: serverless WebRTC with `iceServers: []` (host candidates only) and a manual two-code exchange. `src/p2p-lan.js` (code format `GFO|GFA` + `z|r` + base64url of `gameId\n` + slimmed SDP, `LanLink`), `src/qr.js` (QR matrix/SVG/RGBA via `qrcode-generator`), `src/p2p-scan.js` (camera scanner; `jsqr` loaded lazily). `P2PSession` gained `hostLan()`, `joinLan(code)`, `submitLanAnswer(code)` → `{ok, error?}`, and snapshot fields `transport` (`internet|lan`), `lanStep`, `lanCode`; `join()` auto-routes LAN codes, and `readJoinCodeFromUrl` also reads `?lan=` so each game's existing `?join=` handler works unchanged. These files are identical across games; keep them game-agnostic.
- UI hooks (`data-p2p`): `tab-net`, `tab-lan`, `host-lan`, `lan-qr`, `lan-copy-link`, `lan-copy-code`, `lan-answer-input`, `lan-scan-answer`, `lan-connect`, `lan-error`, `lan-join-input`, `lan-scan-join`, `lan-join`, `qr-net`, plus `qr-modal` (with `data-qr-payload`) / `qr-svg`. The QR modal closes on connect/leave/ESC and never blocks the board.
- Tests: `tests/qr.test.js`, `tests/p2p-lan.test.js` (fake RTCPeerConnection pair). Browser check: `node e2e/p2p/lan.mjs <id> http://localhost:<port>/<id>/` from the shell repo (real Chrome pair, faked camera).
