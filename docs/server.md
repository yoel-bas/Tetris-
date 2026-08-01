# The Server (`src/server`)

The server is **object-oriented** (a subject requirement) and split into two layers:

- **`src/server/game/`** — transport-agnostic classes that hold all game logic. They never import
  Socket.IO, which is exactly what makes them unit-testable without a network.
- **`src/server/net/` + `src/server/http/`** — the thin I/O layer that owns the sockets and the HTTP
  server, and simply calls into the game classes. **No game logic lives here.**

`src/server/index.ts` wires it together: it reads env (`process.loadEnvFile()`), creates the HTTP
server (Express static app), attaches Socket.IO, creates a `GameManager` and a `ScoreStore`, and
listens on one port.

## Class model

```mermaid
classDiagram
  class GameManager {
    -Map games
    -Map socketIndex
    +getOrCreateGame(room) Game
    +getGame(room) Game?
    +removeGame(room)
    +indexSocket(socketId, room, playerId)
    +dropSocket(socketId)
    +findPlayerBySocket(socketId)
  }
  class Game {
    +room
    +state  WAITING|PLAYING|FINISHED
    +mode
    +hostId
    +seed
    +addPlayer(player) AddResult
    +removePlayer(id) RemoveResult
    +start(by) bool
    +restart(by) bool
    +pieceAt(i) PieceType
    +pieces(from, n) PieceType[]
    +applyLineClear(by, lines) PenaltyPlan
    +updateSpectrum(id, s)
    +setScore(id, n)
    +scores() ScoreEntry[]
    +markDead(id) GameOverResult
    +checkEnd() GameOverResult
  }
  class Player {
    +id +name +socketId
    +isHost +isAlive
    +pieceIndex +score +spectrum
    +reset()
    +consumeNextIndex()
    +toView()
  }
  class Piece {
    +type
    +colorId
    +shape(rot)
    +spawn()
  }
  class SevenBag { +next() PieceType }
  class ScoreStore { +record() +recordMany() +top(n) }
  GameManager "1" o-- "*" Game
  Game "1" o-- "*" Player
  Game "1" *-- "1" SevenBag
```

### `GameManager` — `game/GameManager.ts`

Registry of all rooms (`Map<room, Game>`) plus a `Map<socketId, {room, playerId}>` so a `disconnect`
event (which only gives a socket id) resolves to its game/player in O(1).

- `getOrCreateGame(room)` — create on first join, reuse afterward.
- `findPlayerBySocket(socketId)` — `{ game, player } | undefined`.
- `indexSocket` / `dropSocket` — maintain the reverse index on join/leave.
- `removeGame(room)` — called when a room empties.

### `Game` — `game/Game.ts`

Owns the players (in join order), the host, the lifecycle `state`, the `mode`, and the round's
**shared sequence + `SevenBag`**.

- **Membership**: `addPlayer` (first joiner becomes host; rejects `GAME_IN_PROGRESS` / `NAME_TAKEN`),
  `removePlayer` (promotes the oldest remaining player if the host left; reports when the room is
  empty), `listPlayers`, `getPlayer`, `canJoin` (`state !== 'PLAYING'`).
- **Lifecycle**: `start`/`restart` (host-only; both run `tryBegin`, which generates a fresh seed,
  resets the sequence and every player, captures the round's player count, and flips to `PLAYING`).
  `setMode` merges mode flags.
- **Shared sequence**: `pieceAt(i)` (lazily extends the bag, deterministic & idempotent),
  `pieces(from, count)`.
- **Effects**: `applyLineClear(by, lines)` → `{ penaltyLines: max(0, lines-1), targets: opponents }`;
  `updateSpectrum`, `setScore`, `scores()`.
- **End**: `markDead(id)` flips alive then calls `checkEnd()`; `checkEnd()` decides game over —
  multiplayer ends at ≤1 alive (the survivor wins), solo ends at 0 alive (no winner), and sets
  `FINISHED`.

### `Player` — `game/Player.ts`

Identity (`id`, `name`, `socketId`), `isHost`, `isAlive`, the per-player `pieceIndex` cursor into the
shared sequence, the bonus `score`, and the last-known `spectrum`. `reset()` restores per-round state;
`toView()` produces the serializable `PlayerView` sent to clients.

### `Piece` — `game/Piece.ts`

Wraps a `PieceType` and exposes its canonical `colorId`, `shape(rotation)`, and `spawn()` from the
shared engine tables, so the server and every client agree on geometry.

### `SevenBag` + `rng` — `game/SevenBag.ts`, `game/rng.ts`

`SevenBag(seed)` yields each of the 7 pieces once per bag in a shuffled order, refilling when empty.
It's driven by a seeded `mulberry32` PRNG and a Fisher–Yates `shuffle`, so the stream is reproducible
(same seed ⇒ same sequence) — the basis of the determinism guarantee.

### `ScoreStore` — `game/ScoreStore.ts` (bonus)

Persists the best score per player name to a JSON file (`data/scores.json`, gitignored) so scores
survive restarts; behaves as an in-memory store when constructed without a path (used in tests).
`record` / `recordMany` keep personal bests; `top(n)` returns the all-time leaderboard.

## Determinism & restart

One append-only `sequence` per round + one seeded bag + a per-player cursor. `pieceAt(k)` extends the
array only as far as needed and the bag advances only when the array grows, so index `k` is fixed for
everyone. `start`/`restart` replace the bag and sequence and zero every cursor in one step, so no stale
piece can leak between rounds. (See [architecture.md](./architecture.md#determinism-how-everyone-gets-the-same-pieces).)

## Lifecycle state machine

```mermaid
stateDiagram-v2
  [*] --> WAITING: first player joins
  WAITING --> PLAYING: host starts
  PLAYING --> FINISHED: one player left (multi) / topped out (solo)
  FINISHED --> PLAYING: host restarts
  WAITING --> [*]: room empties
  FINISHED --> [*]: room empties
```

New players may join while `WAITING` or `FINISHED`, never while `PLAYING`.

## Edge cases (handled in `net/handlers.ts`)

| Situation | Handling |
|---|---|
| Host disconnects mid-game | `removePlayer` promotes the oldest remaining player; the room broadcasts the new host; the round continues, and the win-check runs (a lost board may end it). |
| A player disconnects mid-game | Removed; if that leaves one alive in a multiplayer game, the survivor wins. Both "left" and "died" funnel through `checkEnd()`. |
| Two clears on the "same tick" | Socket.IO processes events one at a time on a single thread; each `lineClear` independently fans out its own penalty. No shared mutable board to corrupt. |
| Joining a game in progress | Rejected with `GAME_IN_PROGRESS`. |
| Duplicate name | Rejected with `NAME_TAKEN`. |
| Empty room | `removePlayer` reports it; `GameManager.removeGame` drops it. |
| Late `lineClear`/`spectrum` after the round ended | Ignored (guarded by `state === 'PLAYING'`). |
| Reconnect | Out of scope — a disconnect is terminal (no persistence is required). |

## Static serving & SPA deep links — `http/staticServer.ts`

Express serves the Vite build from `dist/` (`index.html`, `bundle.js`, `/assets/*`). A catch-all
route returns `index.html` for any non-asset, non-`/socket.io` path, so a hard refresh on
`/myroom/alice` works. Socket.IO attaches to the **same** HTTP server, so HTTP and WebSocket share one
port.

## Environment

Read from a gitignored `.env` via `process.loadEnvFile()` (Node 20.12+ / 22):

| Var | Default | Purpose |
|---|---|---|
| `PORT` | 3000 | Port for HTTP + socket.io |
| `HOST` | 0.0.0.0 | Bind interface |
| `NODE_ENV` | (unset → dev) | `production` disables dev CORS (same-origin) |
| `CLIENT_ORIGIN` | http://localhost:5173 | Allowed CORS origin in dev (the Vite dev server) |
