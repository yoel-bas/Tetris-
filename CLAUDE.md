# CLAUDE.md

Red Tetris — networked multiplayer Tetris (Full-Stack TypeScript). See `README.md` for the
player-facing overview. This file is guidance for working on the codebase.

## Commands

- `npm run dev` — Vite client (:5173, HMR) + Node server (:3000) together; Vite proxies `/socket.io`.
- `npm run build` — build the SPA into `dist/`.
- `npm start` — serve the built SPA + socket.io from the Node server (:3000).
- `npm test` / `npm run coverage` — Vitest; coverage thresholds are enforced (≥70% stmt/fn/line, ≥50% branch).
- `npm run lint` / `npm run typecheck` — ESLint (also enforces the no-`this` rule) / `tsc --noEmit`.

## Graded constraints — do not break these

- **Client/`src/client` and `src/shared` must be `this`-free.** Functional style only (function
  components, Hooks, closures). The ONLY allowed `this` is in `src/shared/errors.ts` (Error subclass).
  ESLint enforces this; keep it green.
- **Board & piece logic are pure functions** in `src/shared/engine/` — inputs in, new values out, no
  mutation, no side effects, no framework/transport imports (ESLint `no-restricted-imports` guards it).
- **Server (`src/server`) is object-oriented**: classes `Game`, `Player`, `Piece` (plus `GameManager`,
  `SevenBag`, `ScoreStore`). The game classes are transport-agnostic (never import socket.io) so they stay
  unit-testable; the socket layer lives in `src/server/net`.
- **Rendering** uses CSS grid/flexbox `<div>`s only — no Canvas, SVG, jQuery, or `<table>`.
- **Secrets** stay in a gitignored `.env` (loaded via `process.loadEnvFile`). Never commit secrets.

## Architecture (thin server, fat client)

Gravity/collision/line-clearing run client-side in the pure engine. The server only owns:
room lifecycle + host, the shared seeded **7-bag** piece sequence (clients pull by index), and
cross-player effects (penalty fan-out, spectrum relay, winner detection). The socket protocol is the
typed contract in `src/shared/protocol.ts`, imported by both halves.

- Client state: two RTK slices (`gameSlice`, `roomSlice`). All socket I/O is in `store/socketMiddleware.ts`
  (inbound events → actions; state transitions → outbound emits). Components just dispatch.
- Penalty lines are indestructible cells (`'X'`) that `clearLines` never removes.
- Lock delay = a short `LOCK_DELAY_MS` (~150 ms) timer in `useLockDelay` that dispatches `lockNow`
  once a piece is grounded (decoupled from gravity; resettable by moving). Hard drop locks instantly.
- Line clear is two-phase for animation: a `clearing` flash phase, then `useBoardAnimations` fires
  `finishClear` to collapse + score. Just-locked cells get a `lastPlaced` "pop". Pure CSS keyframes.

## Testing layout

Tests live in `__tests__/` next to sources. The pure engine + server classes are the coverage backbone;
there are real socket.io integration tests (`src/server/net/__tests__`) and RTL component tests.
After changes, run `npm run coverage` and keep it above the gate.
