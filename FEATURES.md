# Hex 3D — Implemented Features
- 9×9 and 11×11 3D hexagonal tile board with colored edge markers and winning-path elevation.
- Full Hex rules: 6-neighbor BFS connection detection, Swap (Pie) rule on turn 2, Undo/Reset.
- Shortest-path (0-1 BFS) AI opponent, Local 2P mode, and Board Theme customization.

## Online (P2P) play
- Pick **Online** in the Match Setup mode selector. One player clicks **Host a game** and shares the 6-character room code or the invite link (`?join=CODE`); the other pastes the code (or opens the link) and joins. Moves travel browser-to-browser over WebRTC; the PeerJS cloud broker is only used for the handshake.
- Host plays Red (Top↔Bottom) and moves first, the guest plays Blue (Left↔Right) with a flipped camera.
- Synced: stone placement, the **Swap (pie rule)** (only Blue, right after Red's first stone), the win, new games.
- The host's board size is authoritative: it is sent on connect and on every new game; the guest's size selector becomes read-only and mirrors it.
- Either player can start a new game with Reset / Play again: the guest sends a request, the host applies its setup and broadcasts it.
- Undo is disabled in online play. Illegal, malformed or out-of-turn remote payloads are ignored. On disconnect a toast appears, the board becomes read-only and the panel offers Host/Join again. Switching to vs AI / Local 2P closes the session.
- The end-of-game overlay is shown from the local player's perspective (win / defeat).

## Online (P2P) play
- Pick **Online** in the Match Setup mode selector. One player clicks **Host a game** and shares the 6-character room code or the invite link (`?join=CODE`); the other pastes the code (or opens the link) and joins. Moves travel browser-to-browser over WebRTC; the PeerJS cloud broker is only used for the handshake.
- Host plays Red (Top↔Bottom) and moves first, the guest plays Blue (Left↔Right) with a flipped camera.
- Synced: stone placement, the **Swap (pie rule)** (only Blue, right after Red's first stone), the win, new games.
- The host's board size is authoritative: it is sent on connect and on every new game; the guest's size selector becomes read-only and mirrors it.
- Either player can start a new game with Reset / Play again: the guest sends a request, the host applies its setup and broadcasts it.
- Undo is disabled in online play. Illegal, malformed or out-of-turn remote payloads are ignored. On disconnect a toast appears, the board becomes read-only and the panel offers Host/Join again. Switching to vs AI / Local 2P closes the session.
- The end-of-game overlay is shown from the local player's perspective (win / defeat).
