# The Client (`src/client`)

A single-page React application: **React 19 + Redux Toolkit + React Router**, bundled by Vite.
Everything is **functional and `this`-free** — function components, Hooks, closures. There are no class
components and no `this` anywhere in `src/client` (ESLint enforces it). The only socket lives in a
Redux middleware, so components are pure dispatchers.

## State: two Redux Toolkit slices

### `gameSlice` — local play (`store/gameSlice.ts`)

State:

```ts
{
  board: Board;          // the locked pile
  current: Piece | null; // the active falling piece
  queue: PieceType[];    // upcoming pieces buffered from the server
  consumed: number;      // how many pieces taken from the shared sequence
  status: 'idle' | 'playing' | 'over';
  spectrum: Spectrum;    // our own outline (recomputed on board change)
  linesCleared: number;
  score: number;
  gravityMs: number;     // tick interval (mode-controlled)
  mode: GameMode;
  pendingClear: number;  // lines cleared in the last lock, awaiting emit
  clearing: number[];    // rows flashing before they collapse (animation phase)
  lastPlaced: Position[];// cells of the piece that just locked (placement "pop")
}
```

Reducers (all pure — they call the engine and let Immer produce the next state):

- `startGame({ firstPieces, mode })` — reset to an empty board, buffer the first pieces, spawn one.
- `enqueuePieces(types)` — append to the buffer.
- `tick()` — gravity: drop the piece one row while airborne; a grounded piece is left in place
  (locking is timer-driven — see lock delay below).
- `lockNow()` — commit the active piece if it's still grounded (the lock-delay timer dispatches this).
- `moveLeft` / `moveRight` / `rotateCW` / `softDropStep` — apply the matching engine move.
- `hardDrop()` — drop to the bottom and lock immediately (bypasses the lock delay).
- `finishClear()` — end the flash phase: collapse the cleared rows, score, flag the penalty, spawn next.
- `applyPenalty(count)` — add indestructible rows; top out if the stack overflows or the active piece
  now collides.
- `clearPending()` / `clearPlaced()` — reset the line-clear-emit / placement-"pop" markers.
- `setMode` / `resetGame`.

**Lock delay.** A landed piece doesn't lock on the next gravity tick (which could be ~800 ms away).
Instead `useLockDelay` starts a short `LOCK_DELAY_MS` (~150 ms) timer when the piece is grounded and
dispatches `lockNow`; moving restarts the timer (resettable). This keeps the last-moment adjustment
while feeling snappy. See [engine.md](./engine.md#mechanic-lock-delay-immobile-only-on-the-next-frame).

**Line-clear & placement animations.** Locking is two-phase: completed rows enter a `clearing` phase
(a CSS flash) and `useBoardAnimations` schedules `finishClear` after `LINE_CLEAR_MS` to collapse them;
the just-locked cells are tagged `lastPlaced` for a brief `LOCK_FLASH_MS` "pop". Both are pure CSS
keyframes — no canvas/SVG.

### `roomSlice` — lobby & multiplayer (`store/roomSlice.ts`)

State: `room`, `playerName`, `selfId`, `connected`, `isHost`, `players: PlayerView[]`,
`opponents: { id, name, spectrum, alive }[]`, `state` (WAITING/PLAYING/FINISHED), `winnerName`,
`error`, `mode`, `scores`. Reducers mirror the inbound server events: `joined`, `lobby`,
`gameStarted`, `opponentSpectrum`, `playerDied`, `gameEnded`, `connected`/`disconnected`,
`setError`/`clearError`.

## The socket middleware (`store/socketMiddleware.ts`)

This is where **all** socket I/O lives — one long-lived `io()` connection in a closure. It connects to
the same origin that served the page (`io()` with no URL), so it works both in dev (Vite proxies
`/socket.io` to the server) and in production (same origin).

- **Outbound intents** — it intercepts the action creators in `store/socketActions.ts`
  (`socketConnect`, `socketDisconnect`, `emitStart`, `emitRestart`) and performs the matching socket
  call (and the join ack populates `roomSlice`).
- **Inbound events** — each `server:*` event dispatches the matching slice action.
- **State-driven emits** — after every action it compares before/after state and emits as needed:
  - board reference changed → `client:spectrum { spectrum, score }`
  - `pendingClear > 0` → `client:lineClear { lines }`, then `clearPending()`
  - status became `over` → `client:gameOver`
  - buffer below `REFILL_THRESHOLD` while playing → `client:getPieces` and append the result

This keeps components dumb: they dispatch plain actions; the middleware turns state changes into the
right network traffic. It's also why the middleware is easy to unit-test with a fake socket.

## Hooks (`hooks/`)

| Hook | Role |
|---|---|
| `useGameLoop()` | Runs `setInterval(() => dispatch(tick()), gravityMs)` while playing. Re-keys on `gravityMs`, so increased-gravity mode just works. |
| `useKeyboard()` | Window `keydown` → dispatch (← → move, ↑ rotate, ↓ soft drop, space hard drop); `preventDefault` to stop page scroll. Only bound while playing. |
| `useSocketConnect(room, name)` | Dispatches `socketConnect` on mount and `socketDisconnect` on unmount. |
| `useLockDelay()` | Starts a `LOCK_DELAY_MS` timer once the piece is grounded → dispatches `lockNow` (resettable by moving). |
| `useBoardAnimations()` | Schedules `finishClear` after a line flashes, and `clearPlaced` after the lock "pop". |

## Selector (`selectors/displayBoard.ts`)

`selectDisplayBoard` (a memoized reselect selector) returns a grid of `{ value, fx }` cells: it
overlays the active piece (in its color) and a **ghost** of where it would hard-drop, and tags each
cell's animation flag (`fx`) — `'clearing'` for rows in the flash phase, `'placed'` for freshly-locked
cells. In **invisible mode** it returns just the locked pile (the active piece and ghost are omitted) —
that's the entire invisible-pieces bonus, as a render concern only.

## Components (`components/`)

```
App (BrowserRouter)
├── "/"                  JoinForm           — room + name → navigate to /:room/:playerName
├── "/:room/:playerName" GameRoute          — connects the socket; picks the view by room state
│   ├── Lobby            — players + host Start + mode toggles      (state WAITING)
│   │   ├── PlayersList
│   │   └── HostControls
│   ├── GameView         — the board + sidebar                       (state PLAYING)
│   │   ├── Board → Cell        (CSS-grid of <div>s)
│   │   ├── NextPreview
│   │   └── OpponentsPanel → OpponentSpectrum
│   └── GameOver         — winner + high scores + host Restart       (state FINISHED)
└── "*"                  NotFound
```

### Rendering without canvas/SVG/table

The `Board` is a `<div>` with `display: grid` and `repeat(10, 1fr)` × `repeat(20, 1fr)`, holding 200
`Cell` `<div>`s. `Cell` maps its value to a CSS class (`cell-empty`, `cell-1`…`cell-7`, `cell-penalty`,
`cell-ghost`). `OpponentSpectrum` uses the same grid technique at miniature size. No Canvas, SVG,
jQuery, or `<table>` anywhere — layout is grid/flex only (`styles/index.css`).

## Routing & connection flow

1. Load `/:room/:playerName` → `GameRoute` reads `useParams` and calls `useSocketConnect`.
2. The middleware connects and emits `client:join`; the ack populates identity + room state.
3. The view follows `room.state`: **WAITING → Lobby**, **PLAYING → GameView**, **FINISHED → GameOver**.
   A rejected join shows an error screen; before connection, a "Connecting…" screen.
4. Host **Start** → `server:gameStarted` → `gameSlice.startGame` + `roomSlice.gameStarted` → play.
5. Top-out → `gameOver` emitted; **GameOver** shows the winner and (bonus) the high-score board; the
   host can **Restart**.

Routing is **path-based** (`BrowserRouter`, `/:room/:playerName`) per the subject (v5.2), with a
server-side SPA fallback so deep links survive a refresh.
