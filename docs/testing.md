# Testing & Coverage

## Tooling

- **Vitest** — the test runner (config in `vitest.config.ts`). Default environment is `node`;
  component/hook tests opt into **jsdom** with a `// @vitest-environment jsdom` pragma at the top of
  the file.
- **React Testing Library** (+ `@testing-library/jest-dom`) — component and hook tests.
- **supertest** — HTTP assertions against the Express static app.
- **Real Socket.IO integration** — an in-process `http.Server` + `socket.io` + `socket.io-client`
  drive true end-to-end socket tests.

Tests live in `__tests__/` folders next to the code they cover.

## Running

```bash
npm test            # run once
npm run test:watch  # watch mode
npm run coverage    # run with a coverage report; thresholds are enforced (build fails if unmet)
```

## Coverage gate

`vitest.config.ts` enforces the subject's bar:

```
statements ≥ 70%   functions ≥ 70%   lines ≥ 70%   branches ≥ 50%
```

Current results comfortably clear it:

| Metric | Result |
|---|---|
| Statements | ~90% |
| Branches | ~76% |
| Functions | ~91% |
| Lines | ~92% |

Pure wiring/entry files (`main.tsx`, `App.tsx`, `store.ts`, `server/index.ts`, type-only files) are
excluded from the report, as is conventional.

## What each layer tests

### Engine — `src/shared/engine/__tests__` (the backbone)

The biggest, cheapest coverage — pure functions, zero mocking:

- **tetriminoes**: all 7 types exist; every piece has 4 rotations of exactly 4 cells; distinct colors;
  `getPieceCells` offsets; O is rotation-invariant; spawn positions; I spans 4 columns.
- **board**: empty-board shape; `collides` at the left/right walls, the floor, the pile, and the
  spawn buffer; `mergePiece` writes color without mutating; `computeSpectrum` heights (incl. penalty
  cells); `isTopOut`.
- **lines**: `clearLines` for none/one/many; **a full `'X'` row never clears**; a color row above a
  penalty row clears while the penalty stays; partial rows don't clear; `addPenaltyLines` count
  0/n with stack push-up; `isStackOverflowing`.
- **moves**: `move` (blocked vs free), `softDrop`, `hardDropPiece` (floor and onto a pile),
  `isGrounded`, `rotate` (CW/CCW wrap, a wall kick, and a fully-blocked rotation returning the
  original), `lockPiece` (merge + multi-line clear).
- **immutability**: every operation run against a deep-frozen board without throwing.

### Server — `src/server/**/__tests__`

- **rng/SevenBag**: deterministic streams per seed; each bag is a permutation of all 7 pieces.
- **Game**: host assignment; `NAME_TAKEN` / `GAME_IN_PROGRESS` rejections; host migration;
  determinism (`pieceAt` identical for two cursors; two games with one seed match); restart yields a
  fresh sequence and resets players; penalty math (`n−1`, clamp at 0, targets exclude clearer);
  winner detection (multiplayer 3→2→1, solo 1→0); spectrum/mode.
- **Player / Piece / GameManager / ScoreStore**: defaults & resets; canonical color/shape/spawn;
  room create/reuse/remove and socket→player resolution; score persistence (record best, `top(n)`,
  and **persist-then-reload from disk**).
- **socket integration** (`net/__tests__`): host/lobby on join; non-host start blocked + identical
  `firstPieces` on host start; join refused mid-game; deterministic `getPieces`; **penalty fan-out to
  opponents only**; spectrum relay; winner declared; host migration on disconnect.
- **static** (`http/__tests__`, supertest): `/` and a deep link both return `index.html`.

### Client — `src/client/**/__tests__`

- **gameSlice**: start/queue; movement; the **lock-delay grace** sequence; penalty + top-out;
  a full multi-line clear that increments score/lines and sets `pendingClear`; mode/reset; ignores
  input when not playing.
- **roomSlice**: join, host migration via `lobby`, opponent spectrum, player died, lifecycle,
  connect/error flags.
- **socketMiddleware** (mocked `socket.io-client`): connect + join; inbound events → actions;
  spectrum emitted on board change; `gameOver` on top-out; disconnect.
- **displayBoard**: active piece + ghost overlay; invisible mode hides them; bare board with no piece.
- **hooks**: `useKeyboard` dispatches on arrows/space (and ignores keys when idle); `useGameLoop`
  ticks on the interval (fake timers); `useSocketConnect` connect-on-mount / disconnect-on-unmount.
- **components / views** (RTL): `Cell`/`Board` classes and the 200-cell grid; `OpponentSpectrum` fill;
  `PlayersList` host badge; `HostControls` dispatches start; `GameOver` winner + leaderboard;
  `JoinForm` navigation; `Lobby`, `OpponentsPanel`, `NextPreview`, `GameView`, `GameRoute` states.

## Notes

- Socket integration tests use ephemeral ports and tear down the server in `afterEach`, so they're
  isolated and don't leak.
- The `ScoreStore` persistence test writes to a temp file and removes it afterward.
